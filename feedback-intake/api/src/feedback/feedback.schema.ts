import { z } from 'zod';

// ---- Enums (single source of truth for API, model contract, and UI) ----
export const Category = z.enum(['bug', 'feature_request', 'praise', 'other']);
export const Sentiment = z.enum(['positive', 'neutral', 'negative']);
export const Severity = z.enum(['low', 'medium', 'high']);
export const Status = z.enum(['new', 'triaged', 'resolved']);

export const MAX_TEXT = 2000;

// ---- Boundary 1: what a client may send us ----
export const SubmitFeedbackSchema = z
  .object({ text: z.string().trim().min(1, 'text is required').max(MAX_TEXT) })
  .strict();

export const UpdateStatusSchema = z.object({ status: Status }).strict();

// ---- Boundary 2: what the MODEL may give us (content fields only) ----
// Unknown keys are stripped (not trusted, not stored). Identity, time and
// status are never read from the model.
const oneLine = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine((s) => !/[\r\n]/.test(s), 'must be a single line');

export const ModelExtractionSchema = z.object({
  category: Category,
  sentiment: Sentiment,
  severity: Severity,
  summary: oneLine,
  suggestedAction: z.string().trim().min(1).max(300),
});

// ---- The stored / returned record: code-owned fields + validated content ----
export const FeedbackRecordSchema = ModelExtractionSchema.extend({
  id: z.string().regex(/^fb_[0-9a-f-]{36}$/),
  submittedAt: z.string().datetime(),
  status: Status,
  text: z.string().min(1).max(MAX_TEXT), // original feedback, kept for triage context
});

export type SubmitFeedback = z.infer<typeof SubmitFeedbackSchema>;
export type ModelExtraction = z.infer<typeof ModelExtractionSchema>;
export type FeedbackRecord = z.infer<typeof FeedbackRecordSchema>;
export type StatusValue = z.infer<typeof Status>;
