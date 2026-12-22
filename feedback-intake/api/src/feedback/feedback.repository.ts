import { Injectable } from '@nestjs/common';
import { FeedbackRecord } from './feedback.schema';

/** The seam where DynamoDB would plug in. Async on purpose. */
export interface FeedbackRepository {
  save(record: FeedbackRecord): Promise<void>;
  list(): Promise<FeedbackRecord[]>;
  get(id: string): Promise<FeedbackRecord | undefined>;
}
export const REPOSITORY = Symbol('REPOSITORY');

@Injectable()
export class InMemoryFeedbackRepository implements FeedbackRepository {
  private readonly records = new Map<string, FeedbackRecord>();
  async save(r: FeedbackRecord) {
    this.records.set(r.id, r);
  }
  async list() {
    return [...this.records.values()].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }
  async get(id: string) {
    return this.records.get(id);
  }
}
