// Type-only import: the Zod contract in the API is the single source of truth.
import type { FeedbackRecord, StatusValue } from '../../api/src/feedback/feedback.schema';
export type { FeedbackRecord, StatusValue };

export interface Stats {
  total: number;
  byCategory: Record<string, number>;
  bySeverity: Record<string, number>;
  bySentiment: Record<string, number>;
  byStatus: Record<string, number>;
  resolvedRatio: number;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, { headers: { 'Content-Type': 'application/json' }, ...init });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.message ?? body.issues?.map((i: any) => i.message).join(', ') ?? `HTTP ${res.status}`);
  return body as T;
}

export const api = {
  list: () => call<FeedbackRecord[]>('/feedback'),
  stats: () => call<Stats>('/feedback/stats'),
  submit: (text: string) => call<FeedbackRecord>('/feedback', { method: 'POST', body: JSON.stringify({ text }) }),
  setStatus: (id: string, status: StatusValue) =>
    call<FeedbackRecord>(`/feedback/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};
