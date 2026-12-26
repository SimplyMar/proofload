import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ANTHROPIC, ReviewError, reviewDesign, type ReviewProvider } from '@proofload/ai-review';
import type { Solution } from '@proofload/challenge-schema';
import { componentName, formatMetric, type EvidenceItem } from '@proofload/domain';
import { buildEvidenceRegistry, designCost } from '@proofload/evaluator';
import type { ReviewReport, ReviewResponse } from '@proofload/review-contracts';
import { evaluateDesign } from './compare.ts';
import { reviewSession } from './review-session.ts';
import { Verdict } from './Test.tsx';
import { isStale, useWorkspace, useWorkspaceApi } from './workspace.ts';

export function Review() {
  const result = useWorkspace((w) => w.result);
  const stale = useWorkspace(isStale);
  const setStep = useWorkspace((w) => w.setStep);
  if (!result || stale) {
    return (
      <>
        <h2>Review</h2>
        <p>
          {result
            ? 'Your design has changed since the last test. Test it again to get a review of the current version.'
            : 'Test your design first. The review is based on the results.'}
        </p>
        <button type="button" className="primary" onClick={() => setStep('test')}>
          Go to the tests
        </button>
      </>
    );
  }
  return (
    <>
      <h2>Review</h2>
      <Verdict />
      <SelfCheck />
      <AiReview />
      <Solutions />
    </>
  );
}

/** Works without AI: the learner compares their own answers with the rubric. */
function SelfCheck() {
  const { rubric, challenge } = useWorkspace((w) => w.pack);
  const answers = useWorkspace((w) => w.answers);
  const setStep = useWorkspace((w) => w.setStep);
  const missing = challenge.questions.filter((q) => !answers[q.id]?.trim());
  return (
    <section>
      <h3>Check your reasoning</h3>
      {missing.length > 0 ? (
        <>
          <p>
            Answer {missing.length === 1 ? 'the last question' : `${missing.length} more questions`}{' '}
            to compare your reasoning and unlock the example solutions.
          </p>
          <button type="button" onClick={() => setStep('explain')}>
            Answer the questions
          </button>
        </>
      ) : (
        <>
          <p>Compare what you wrote with what a strong answer shows.</p>
          {rubric.items.map((item) => {
            const questions = challenge.questions.filter((q) => q.rubricItemIds.includes(item.id));
            return (
              <details key={item.id}>
                <summary>{item.title}</summary>
                {questions.map((q) => (
                  <blockquote key={q.id}>{answers[q.id]}</blockquote>
                ))}
                <p>
                  <strong>A strong answer:</strong> {item.strongAnswer}
                </p>
                <p>
                  <strong>Watch out for:</strong> {item.watchFor}
                </p>
              </details>
            );
          })}
        </>
      )}
    </section>
  );
}

function AiReview() {
  const api = useWorkspaceApi();
  const pack = useWorkspace((w) => w.pack);
  const design = useWorkspace((w) => w.document.design);
  const result = useWorkspace((w) => w.result)!;
  const answers = useWorkspace((w) => w.answers);
  const review = useWorkspace((w) => w.review);
  const answered = pack.challenge.questions.some((q) => answers[q.id]?.trim());
  const [connected, setConnected] = useState(() => reviewSession.get() !== null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [example, setExample] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const evidence = useMemo(
    () => buildEvidenceRegistry({ pack, design, answers, ...result }),
    [pack, design, answers, result],
  );

  const start = async (provider: ReviewProvider) => {
    const mine = new AbortController();
    controller.current = mine;
    setBusy(true);
    setError(null);
    try {
      const { report } = await reviewDesign(
        provider,
        { pack, design, answers, evidence, outcome: result.outcome },
        { designHash: result.designHash, engineVersion: result.runs[0]?.engineVersion ?? '' },
        { signal: mine.signal },
      );
      // The learner may have changed the design while the review was being written.
      if (api.getState().result === result) {
        api.getState().setReview(report);
        requestAnimationFrame(() => heading.current?.focus());
      }
    } catch (failure) {
      if (!(failure instanceof ReviewError)) {
        setError('The review could not be completed. Your design and results are safe.');
      } else if (failure.code !== 'cancelled') {
        setError(failure.message);
        if (failure.code === 'invalid_key') {
          reviewSession.clear();
          setConnected(false);
        }
      }
    } finally {
      setBusy(false);
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem('api-key') as HTMLInputElement;
    const key = input.value.trim();
    input.value = '';
    if (!key) return;
    setConnected(true);
    setBusy(true);
    void reviewSession.start(key).then(start, () => {
      setBusy(false);
      setConnected(false);
      setError('The AI review could not be loaded. Check your connection and try again.');
    });
  };

  return (
    <section>
      <h3 ref={heading} tabIndex={-1}>
        AI review
      </h3>
      {review && <Report review={review} evidence={evidence} />}
      <p role="alert" className="error">
        {error}
      </p>
      {busy ? (
        <div className="running">
          <p role="status">Reviewing your design. This can take a minute.</p>
          <progress aria-label="Reviewing" />
          <button type="button" onClick={() => controller.current?.abort()}>
            Cancel
          </button>
        </div>
      ) : !answered ? (
        <p>Answer at least one question to get an AI review of your reasoning.</p>
      ) : connected ? (
        <div className="button-row">
          <button
            type="button"
            className={review ? '' : 'primary'}
            onClick={() => {
              const provider = reviewSession.get();
              if (provider) void start(provider);
              else setConnected(false);
            }}
          >
            {review ? 'Review again' : 'Get a review'}
          </button>
          <button
            type="button"
            onClick={() => {
              reviewSession.clear();
              setConnected(false);
            }}
          >
            Forget my key
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="key-form" autoComplete="off">
          <p>
            An AI reviewer can assess your answers against your results. It uses your own{' '}
            {ANTHROPIC.name} API key, and {ANTHROPIC.name} charges your account for each review.
          </p>
          <details open>
            <summary>What happens to your key and your work</summary>
            <ul>
              <li>
                Your design, test results, answers and the challenge rubric go straight from this
                browser to {ANTHROPIC.host}. Proofload has no server that sees them.
              </li>
              <li>
                Your key stays in this tab’s memory. It is not saved, and reloading the page forgets
                it. A malicious browser extension could still read it, so use a key with a low
                spending limit.
              </li>
              <li>Leave confidential information out of your answers.</li>
              <li>
                <a href={ANTHROPIC.privacyUrl}>How {ANTHROPIC.name} handles data</a>
              </li>
            </ul>
          </details>
          <label htmlFor="api-key">{ANTHROPIC.name} API key</label>
          <input
            id="api-key"
            name="api-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            required
          />
          <p className="small">
            <a href={ANTHROPIC.keysUrl}>Create a key</a>
          </p>
          <button type="submit" className="primary">
            Get a review
          </button>
        </form>
      )}
      {!review && (
        <button
          type="button"
          className="link"
          aria-expanded={example}
          onClick={() => setExample(!example)}
        >
          {example ? 'Hide the example review' : 'See an example review'}
        </button>
      )}
      {!review && example && <ExampleReview />}
    </section>
  );
}

function ExampleReview() {
  const { sampleReview, flawed, solutions } = useWorkspace((w) => w.pack);
  const about = [...flawed, ...solutions].find((d) => d.id === sampleReview.design);
  return (
    <div className="example">
      <p className="notice">
        <strong>Example.</strong> {sampleReview.note} The design: {about?.title.toLowerCase()}.
      </p>
      <Report review={sampleReview.review} />
    </div>
  );
}

const STATUS_TEXT = {
  addressed: 'Covered',
  partially_addressed: 'Partly covered',
  not_addressed: 'Not covered',
  unclear: 'Unclear',
} as const;

/** `evidence` is left out for the example, which is about a different design. */
function Report({
  review,
  evidence,
}: {
  review: ReviewResponse | ReviewReport;
  evidence?: EvidenceItem[];
}) {
  const pack = useWorkspace((w) => w.pack);
  const design = useWorkspace((w) => w.document.design);
  const highlight = useWorkspace((w) => w.highlight);
  const nameOf = (id: string) => {
    const node = design.nodes.find((n) => n.id === id);
    return node ? componentName(node) : id;
  };
  return (
    <div className="report">
      {review.summary && <p className="lead">{review.summary}</p>}
      {review.strengths.length > 0 && <h4>What works</h4>}
      {review.strengths.map((s) => (
        <article key={s.title}>
          <h5>{s.title}</h5>
          <p>{s.explanation}</p>
          <Evidence refs={s.evidenceRefs} evidence={evidence} />
        </article>
      ))}
      {review.findings.length > 0 && <h4>What to look at</h4>}
      {review.findings.map((f) => (
        <article key={f.title} className={`finding ${f.severity}`}>
          <h5>
            {f.title} <span className="tag">{f.severity}</span>
          </h5>
          <p>{f.explanation}</p>
          {f.suggestedImprovement && (
            <p>
              <strong>Try this:</strong> {f.suggestedImprovement}
            </p>
          )}
          {f.tradeoff && (
            <p>
              <strong>The trade-off:</strong> {f.tradeoff}
            </p>
          )}
          <Evidence refs={f.evidenceRefs} evidence={evidence} />
          {evidence && f.affectedComponentIds.length > 0 && (
            <button
              type="button"
              className="link"
              onClick={() => highlight(f.affectedComponentIds)}
            >
              Show {f.affectedComponentIds.map(nameOf).join(' and ')} on the diagram
            </button>
          )}
        </article>
      ))}
      {review.rubricAssessments.length > 0 && <h4>Your reasoning</h4>}
      <dl>
        {review.rubricAssessments.map((a) => (
          <div key={a.rubricItemId}>
            <dt>
              {pack.rubric.items.find((i) => i.id === a.rubricItemId)?.title}{' '}
              <span className="tag">{STATUS_TEXT[a.status]}</span>
            </dt>
            <dd>{a.explanation}</dd>
          </div>
        ))}
      </dl>
      {review.nextExperiment && (
        <p>
          <strong>Next experiment:</strong> {review.nextExperiment}
        </p>
      )}
      {review.nextQuestion && (
        <p>
          <strong>Think about this:</strong> {review.nextQuestion}
        </p>
      )}
      {'model' in review && (
        <p className="small">
          Written by {review.model}. AI can be wrong, and it does not decide whether your design
          passes.
          {review.removedCount > 0 &&
            ` ${review.removedCount} statement${review.removedCount > 1 ? 's were' : ' was'} left out because the evidence did not support ${review.removedCount > 1 ? 'them' : 'it'}.`}
        </p>
      )}
    </div>
  );
}

function Evidence({ refs, evidence }: { refs: string[]; evidence?: EvidenceItem[] }) {
  const items = refs.flatMap((id) => evidence?.find((e) => e.id === id) ?? []);
  if (items.length === 0) return null;
  return (
    <details className="evidence">
      <summary>Evidence</summary>
      <ul className="small">
        {items.map((e) => (
          <li key={e.id}>{e.kind === 'learner_answer' ? `You wrote: “${e.text}”` : e.text}</li>
        ))}
      </ul>
    </details>
  );
}

function Solutions() {
  const solutions = useWorkspace((w) => w.pack.solutions);
  const unlocked = useWorkspace((w) => w.solutionsUnlocked);
  return (
    <section>
      <h3>Example solutions</h3>
      {unlocked ? (
        <>
          <p>
            These are two designs that meet the targets. Yours can be different and still be right.
          </p>
          {solutions.map((s) => (
            <SolutionCard key={s.id} solution={s} />
          ))}
        </>
      ) : (
        <p>They open after you test a design and answer the questions.</p>
      )}
    </section>
  );
}

function SolutionCard({ solution }: { solution: Solution }) {
  const pack = useWorkspace((w) => w.pack);
  const design = useWorkspace((w) => w.document.design);
  const result = useWorkspace((w) => w.result)!;
  const replace = useWorkspace((w) => w.replaceDesign);
  const setStep = useWorkspace((w) => w.setStep);
  const [comparison, setComparison] = useState<Awaited<ReturnType<typeof evaluateDesign>> | null>(
    null,
  );
  const [state, setState] = useState<'idle' | 'running' | 'failed'>('idle');
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const compare = async () => {
    controller.current = new AbortController();
    setState('running');
    try {
      setComparison(await evaluateDesign(pack, solution.design, controller.current.signal));
      setState('idle');
    } catch {
      if (!controller.current.signal.aborted) setState('failed');
    }
  };

  return (
    <details className="solution">
      <summary>{solution.title}</summary>
      <p>{solution.summary}</p>
      {solution.explanation.map((p) => (
        <p key={p}>{p}</p>
      ))}
      <h4>Choose it when</h4>
      <ul>
        {solution.preferWhen.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <h4>What it costs you</h4>
      <ul>
        {solution.tradeoffs.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <h4>Not tested here</h4>
      <ul>
        {solution.notModelled.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {comparison && (
        <table>
          <caption>The same tests and random seeds on both designs</caption>
          <thead>
            <tr>
              <th scope="col">Target</th>
              <th scope="col">Yours</th>
              <th scope="col">This one</th>
            </tr>
          </thead>
          <tbody>
            {comparison.requirements.map((theirs) => {
              const yours = result.outcome.requirements.find(
                (r) =>
                  r.requirementId === theirs.requirementId && r.scenarioId === theirs.scenarioId,
              );
              const show = (r: typeof yours) =>
                r?.actual === undefined
                  ? r?.status === 'not_applicable'
                    ? 'Not needed'
                    : 'Nothing measured'
                  : `${formatMetric({ key: r.target.metric, value: r.actual })}${r.status === 'fail' ? ' (missed)' : ''}`;
              const scenario = pack.scenarios.find((s) => s.id === theirs.scenarioId);
              return (
                <tr key={`${theirs.requirementId}-${theirs.scenarioId}`}>
                  <th scope="row">
                    {theirs.label} <span className="small">{scenario?.title}</span>
                  </th>
                  <td>{show(yours)}</td>
                  <td>{show(theirs)}</td>
                </tr>
              );
            })}
            <tr>
              <th scope="row">Complexity points</th>
              <td>{designCost(pack.challenge, design)}</td>
              <td>{designCost(pack.challenge, solution.design)}</td>
            </tr>
          </tbody>
        </table>
      )}
      {state === 'failed' && <p className="error">The comparison did not finish. Try again.</p>}
      <div className="button-row">
        {!comparison && (
          <button type="button" onClick={() => void compare()} disabled={state === 'running'}>
            {state === 'running' ? 'Running the same tests…' : 'Compare with yours'}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            replace(solution.design);
            setStep('design');
          }}
        >
          Open on the canvas
        </button>
      </div>
    </details>
  );
}
