import { useCallback, useEffect, useRef, useState } from 'react';
import type { Item } from '@proj/api';
import { api } from '../api';
import { reportFailure } from '../diagnostics';
import type { Operation, FailureReport } from '../diagnostics';
import { DiagnosticDetails, FailureNotice } from '../FailureNotice';
export function HomePage() {
  const [items, setItems] = useState<Item[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState<FailureReport>(),
    [recent, setRecent] = useState<FailureReport[]>([]),
    [busy, setBusy] = useState(false),
    [name, setName] = useState(''),
    [editing, setEditing] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null),
    locked = useRef(false),
    mounted = useRef(true);
  const report = useCallback((operation: Operation, cause: unknown) => {
    const failure = reportFailure(operation, cause);
    setError(failure);
    setRecent((previous) => [failure, ...previous].slice(0, 5));
  }, []);
  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(undefined);
    try {
      const data = await api.items.list({ limit: 100 }, controller.signal);
      if (!controller.signal.aborted) setItems(data.items);
    } catch (e) {
      if (!controller.signal.aborted) report('list', e);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [report]);
  useEffect(() => {
    mounted.current = true;
    void load();
    return () => {
      mounted.current = false;
      request.current?.abort();
    };
  }, [load]);
  async function mutate(
    operation: 'create' | 'update' | 'delete',
    action: () => Promise<unknown>,
  ) {
    if (locked.current) return;
    request.current?.abort();
    setLoading(false);
    locked.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await action();
      if (!mounted.current) return;
      setName('');
      setEditing(null);
      await load();
    } catch (e) {
      if (mounted.current) report(operation, e);
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <section aria-labelledby="items-heading">
      <p className="eyebrow">YOUR APPLICATION</p>
      <h1 id="items-heading">Items</h1>
      <p className="muted">
        A small, complete starting point. Data is stored in memory and resets
        when the API restarts.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void mutate(editing ? 'update' : 'create', () =>
            editing ? api.items.update(editing, name) : api.items.create(name),
          );
        }}
      >
        <label htmlFor="item-name">{editing ? 'Edit item' : 'New item'}</label>
        <div className="actions">
          <input
            id="item-name"
            required
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={busy}
          />
          <button disabled={busy || !name.trim()}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Add item'}
          </button>
          {editing && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setEditing(null);
                setName('');
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
      {error && <FailureNotice report={error} onRefresh={() => void load()} />}
      {!error && recent.length > 0 && (
        <details className="diagnostics">
          <summary>Recent errors ({recent.length})</summary>
          {recent.map((failure, index) => (
            <DiagnosticDetails key={failure.text + index} report={failure} />
          ))}
        </details>
      )}
      {loading ? (
        <p role="status">Loading items…</p>
      ) : error && items.length === 0 ? null : items.length === 0 ? (
        <p className="empty">No items yet. Add your first item above.</p>
      ) : (
        <ul className="items">
          {items.map((item) => (
            <li key={item.id}>
              <span>{item.name}</span>
              <div className="actions">
                <button
                  disabled={busy}
                  onClick={() => {
                    setEditing(item.id);
                    setName(item.name);
                    document.getElementById('item-name')?.focus();
                  }}
                  aria-label={'Edit ' + item.name}
                >
                  Edit
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    void mutate('delete', () => api.items.delete(item.id))
                  }
                  aria-label={'Delete ' + item.name}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
