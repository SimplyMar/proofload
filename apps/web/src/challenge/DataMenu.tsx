import { useRef, useState } from 'react';
import { localData, useWorkspace, useWorkspaceApi } from './workspace.ts';

function download(name: string, data: unknown): void {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DataMenu() {
  const api = useWorkspaceApi();
  const id = useWorkspace((w) => w.pack.challenge.id);
  const file = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'reset' | 'delete' | null>(null);
  const close = () => {
    setConfirm(null);
    if (menu.current) menu.current.open = false;
  };
  return (
    <details className="menu" ref={menu}>
      <summary>Your data</summary>
      <div className="menu-body">
        <p className="small">Your work is saved only in this browser.</p>
        <button
          type="button"
          onClick={() => download(`${id}-design.json`, api.getState().document)}
        >
          Export design
        </button>
        <button type="button" onClick={() => file.current?.click()}>
          Import design
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={async (e) => {
            const chosen = e.target.files?.[0];
            e.target.value = '';
            if (!chosen) return;
            // Check the size before reading, so a huge file never reaches memory.
            const problem =
              chosen.size > 200_000
                ? 'This file is too large to be a design.'
                : api.getState().importDocument(await chosen.text());
            setMessage(problem ?? 'Design imported. Use Undo to go back.');
          }}
        />
        <button
          type="button"
          onClick={() =>
            localData.exportAll().then(
              (data) => download('proofload-data.json', data),
              () => setMessage('This browser has no saved data to export.'),
            )
          }
        >
          Export everything
        </button>
        {confirm ? (
          <div className="confirm">
            <p>
              {confirm === 'reset'
                ? 'Start again? This clears your design, answers and review. Past attempts stay.'
                : 'Delete all saved work from this browser? This cannot be undone.'}
            </p>
            <button
              type="button"
              className="danger"
              onClick={async () => {
                if (confirm === 'delete') {
                  try {
                    await localData.deleteAll();
                  } catch {
                    setMessage(
                      'The saved data could not be deleted. Clear it in your browser settings.',
                    );
                    setConfirm(null);
                    return;
                  }
                  api.setState({ attempts: [] });
                }
                api.getState().reset();
                close();
              }}
            >
              {confirm === 'reset' ? 'Start again' : 'Delete everything'}
            </button>
            <button type="button" onClick={() => setConfirm(null)}>
              Keep my work
            </button>
          </div>
        ) : (
          <>
            <button type="button" onClick={() => setConfirm('reset')}>
              Start this challenge again
            </button>
            <button type="button" onClick={() => setConfirm('delete')}>
              Delete all saved work
            </button>
          </>
        )}
        <p role="status">{message}</p>
      </div>
    </details>
  );
}
