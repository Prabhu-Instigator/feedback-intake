import { BadGatewayException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { EXTRACTOR, Extractor } from './extractor';
import { FeedbackRepository, REPOSITORY } from './feedback.repository';
import {
  FeedbackRecord,
  FeedbackRecordSchema,
  ModelExtraction,
  ModelExtractionSchema,
  StatusValue,
} from './feedback.schema';

export const MAX_ATTEMPTS = 2; // first try + one retry

@Injectable()
export class FeedbackService {
  private readonly log = new Logger(FeedbackService.name);
  constructor(
    @Inject(EXTRACTOR) private readonly extractor: Extractor,
    @Inject(REPOSITORY) private readonly repo: FeedbackRepository,
  ) {}

  async submit(text: string): Promise<FeedbackRecord> {
    const content = await this.extractValidated(text);
    // Code owns identity/time/status. Spread content FIRST so nothing can override them.
    const record = FeedbackRecordSchema.parse({
      ...content,
      id: `fb_${randomUUID()}`,
      submittedAt: new Date().toISOString(),
      status: 'new',
      text,
    });
    await this.repo.save(record);
    return record;
  }

  /** The invalid-model-output gate: validate, retry once, then fail closed (nothing stored). */
  private async extractValidated(text: string): Promise<ModelExtraction> {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const parsed = ModelExtractionSchema.safeParse(await this.extractor.extract(text));
        if (parsed.success) return parsed.data;
        this.log.warn(`model output violated contract (attempt ${attempt}): ${JSON.stringify(parsed.error.issues.map((i) => i.path.join('.') + ': ' + i.message))}`);
      } catch (err) {
        this.log.warn(`extractor call failed (attempt ${attempt}): ${(err as Error).message}`);
      }
    }
    throw new BadGatewayException({
      code: 'MODEL_OUTPUT_INVALID',
      message: 'Could not produce a valid summary for this feedback. Nothing was stored; please retry.',
    });
  }

  list() {
    return this.repo.list();
  }

  async get(id: string) {
    const r = await this.repo.get(id);
    if (!r) throw new NotFoundException({ code: 'NOT_FOUND', message: `No feedback ${id}` });
    return r;
  }

  async setStatus(id: string, status: StatusValue) {
    const updated = FeedbackRecordSchema.parse({ ...(await this.get(id)), status });
    await this.repo.save(updated);
    return updated;
  }

  async stats() {
    const all = await this.repo.list();
    const count = <K extends keyof FeedbackRecord>(k: K) =>
      all.reduce<Record<string, number>>((acc, r) => ((acc[String(r[k])] = (acc[String(r[k])] ?? 0) + 1), acc), {});
    const resolved = all.filter((r) => r.status === 'resolved').length;
    return {
      total: all.length,
      byCategory: count('category'),
      bySeverity: count('severity'),
      bySentiment: count('sentiment'),
      byStatus: count('status'),
      resolvedRatio: all.length ? resolved / all.length : 0,
    };
  }
}
