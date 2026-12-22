import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, FeedbackRecord, Stats, StatusValue } from './api';

function Breakdown({ title, data }: { title: string; data: Record<string, number> }) {
  const max = Math.max(1, ...Object.values(data));
  return (
    <article>
      <header>{title}</header>
      {Object.keys(data).length === 0 && <small>No data</small>}
      {Object.entries(data).map(([k, v]) => (
        <div key={k}>
          <small>
            {k}: {v}
          </small>
          <progress value={v} max={max} />
        </div>
      ))}
    </article>
  );
}

export function App() {
  const [records, setRecords] = useState<FeedbackRecord[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [r, s] = await Promise.all([api.list(), api.stats()]);
      setRecords(r);
      setStats(s);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => void refresh(), [refresh]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.submit(text);
      setText('');
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function onStatus(id: string, status: StatusValue) {
    try {
      await api.setStatus(id, status);
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <main className="container">
      <h1>Feedback Intake</h1>

      <form onSubmit={onSubmit}>
        <textarea
          placeholder="Paste or type some feedback…"
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          required
        />
        <button disabled={busy || !text.trim()} aria-busy={busy}>
          Submit
        </button>
        {error && <small role="alert" style={{ color: 'var(--pico-del-color)' }}>{error}</small>}
      </form>

      {stats && (
        <section>
          <h2>
            Overview <small>({stats.total} total · {Math.round(stats.resolvedRatio * 100)}% resolved)</small>
          </h2>
          <div className="grid">
            <Breakdown title="By category" data={stats.byCategory} />
            <Breakdown title="By severity" data={stats.bySeverity} />
            <Breakdown title="By status" data={stats.byStatus} />
          </div>
        </section>
      )}

      <section>
        <h2>Records</h2>
        <figure>
          <table role="grid">
            <thead>
              <tr>
                <th>Submitted</th>
                <th>Category</th>
                <th>Sentiment</th>
                <th>Severity</th>
                <th>Summary</th>
                <th>Suggested action</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id}>
                  <td>{new Date(r.submittedAt).toLocaleString()}</td>
                  <td>{r.category}</td>
                  <td>{r.sentiment}</td>
                  <td>{r.severity}</td>
                  <td>{r.summary}</td>
                  <td>{r.suggestedAction}</td>
                  <td>
                    <select value={r.status} onChange={(e) => onStatus(r.id, e.target.value as StatusValue)}>
                      <option>new</option>
                      <option>triaged</option>
                      <option>resolved</option>
                    </select>
                  </td>
                </tr>
              ))}
              {records.length === 0 && (
                <tr>
                  <td colSpan={7}>No feedback yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </figure>
      </section>
    </main>
  );
}
