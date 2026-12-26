import { useEffect, useRef, useState } from 'react';
import type { StoreApi } from 'zustand';
import type { ChallengePackage } from '@proofload/challenge-schema';
import { designCost } from '@proofload/evaluator';
import { challenges } from '../app/content.ts';
import { Canvas } from '../canvas/Canvas.tsx';
import { Brief } from './Brief.tsx';
import { Build } from './Build.tsx';
import { DataMenu } from './DataMenu.tsx';
import { Explain } from './Explain.tsx';
import { Review } from './Review.tsx';
import { reviewSession } from './review-session.ts';
import { Playback, Test } from './Test.tsx';
import {
  WorkspaceContext,
  isStale,
  openWorkspace,
  useWorkspace,
  type Step,
  type Workspace,
} from './workspace.ts';

const STEPS: { id: Step; label: string }[] = [
  { id: 'brief', label: 'Brief' },
  { id: 'design', label: 'Build' },
  { id: 'test', label: 'Test' },
  { id: 'explain', label: 'Explain' },
  { id: 'review', label: 'Review' },
];
const PANELS = { brief: Brief, design: Build, test: Test, explain: Explain, review: Review };

export default function ChallengePage({ id }: { id: string }) {
  const pack = challenges.find((c) => c.challenge.id === id);
  if (pack) return <Loaded pack={pack} />;
  return (
    <main id="main" className="page message">
      <h1>This challenge could not be opened</h1>
      <p>Its files have a problem. Please report it on GitHub.</p>
    </main>
  );
}

function Loaded({ pack }: { pack: ChallengePackage }) {
  const [api, setApi] = useState<StoreApi<Workspace> | null>(null);
  useEffect(() => {
    let current: StoreApi<Workspace> | null = null;
    let gone = false;
    void openWorkspace(pack).then((opened) => {
      if (gone) return;
      current = opened;
      setApi(opened);
    });
    return () => {
      gone = true;
      reviewSession.clear();
      current?.getState().cancel();
    };
  }, [pack]);

  if (!api) {
    return (
      <main id="main" className="page message" aria-busy="true">
        <p>Opening your workspace…</p>
      </main>
    );
  }
  return (
    <WorkspaceContext value={api}>
      <Lab />
    </WorkspaceContext>
  );
}

function Lab() {
  const step = useWorkspace((w) => w.step);
  const setStep = useWorkspace((w) => w.setStep);
  const { challenge } = useWorkspace((w) => w.pack);
  const panel = useRef<HTMLElement>(null);
  const Panel = PANELS[step];

  // Start each step at the top.
  useEffect(() => {
    panel.current?.scrollTo(0, 0);
  }, [step]);

  return (
    <main id="main" className="lab">
      <div className="lab-bar">
        <h1>{challenge.title}</h1>
        <nav aria-label="Steps">
          <ol className="steps">
            {STEPS.map(({ id, label }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-current={id === step ? 'step' : undefined}
                  onClick={() => setStep(id)}
                >
                  {label}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <DataMenu />
      </div>
      <section className="panel" ref={panel} aria-label={STEPS.find((s) => s.id === step)?.label}>
        <Panel />
      </section>
      <section className="stage" aria-label="Your design">
        <Toolbar />
        <Canvas />
        <Playback />
      </section>
    </main>
  );
}

function Toolbar() {
  const pack = useWorkspace((w) => w.pack);
  const design = useWorkspace((w) => w.document.design);
  const undo = useWorkspace((w) => w.undo);
  const redo = useWorkspace((w) => w.redo);
  const canUndo = useWorkspace((w) => w.past.length > 0);
  const canRedo = useWorkspace((w) => w.future.length > 0);
  const stale = useWorkspace(isStale);
  const unsaved = useWorkspace((w) => w.saveState === 'unavailable');
  const cost = designCost(pack.challenge, design);
  const budget = pack.challenge.requirements.budgetPoints;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof HTMLElement && event.target.closest('input, textarea, select');
      if (typing || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') return;
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  return (
    <div className="toolbar">
      <button type="button" onClick={undo} disabled={!canUndo}>
        Undo
      </button>
      <button type="button" onClick={redo} disabled={!canRedo}>
        Redo
      </button>
      <p className={cost > budget ? 'cost over' : 'cost'}>
        <strong>
          {cost} of {budget}
        </strong>{' '}
        points{cost > budget ? ', over budget' : ''}
      </p>
      <p className="notice" role="status">
        {stale && 'Design changed since the last test.'}
        {unsaved && ' Your browser is not saving this work.'}
      </p>
    </div>
  );
}
