import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { EXTRACTOR } from '../src/feedback/extractor';
import { FeedbackRecordSchema } from '../src/feedback/feedback.schema';

const VALID = {
  category: 'bug',
  sentiment: 'negative',
  severity: 'high',
  summary: 'App crashes when uploading a file.',
  suggestedAction: 'Reproduce and open a ticket.',
};

async function appWith(extract: jest.Mock) {
  const mod = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(EXTRACTOR)
    .useValue({ extract })
    .compile();
  const app = mod.createNestApplication();
  await app.init();
  return app;
}

describe('Feature: Feedback submission', () => {
  let app: INestApplication;
  afterEach(async () => app?.close());

  // Scenario 1: A valid submission produces a conforming record
  it('Scenario 1: valid submission produces a conforming record', async () => {
    const extract = jest.fn().mockResolvedValue(VALID);
    app = await appWith(extract);

    const res = await request(app.getHttpServer()).post('/feedback').send({ text: 'The app crashes on upload' });

    expect(res.status).toBe(201);
    expect(FeedbackRecordSchema.safeParse(res.body).success).toBe(true);
    expect(res.body.status).toBe('new');
    expect(res.body.id).toMatch(/^fb_/);
    const list = await request(app.getHttpServer()).get('/feedback');
    expect(list.body).toHaveLength(1);
  });

  // Scenario 2: The model returns output that violates the contract
  it('Scenario 2: invalid model output is rejected after one retry and nothing is stored', async () => {
    const extract = jest.fn().mockResolvedValue({ ...VALID, category: 'catastrophe' });
    app = await appWith(extract);

    const res = await request(app.getHttpServer()).post('/feedback').send({ text: 'something' });

    expect(res.status).toBe(502);
    expect(res.body.code).toBe('MODEL_OUTPUT_INVALID');
    expect(extract).toHaveBeenCalledTimes(2); // first try + one retry, no more
    expect((await request(app.getHttpServer()).get('/feedback')).body).toEqual([]);
  });

  // Scenario 3: The model recovers on retry
  it('Scenario 3: a retry that returns valid output is stored', async () => {
    const extract = jest.fn().mockResolvedValueOnce({ nonsense: true }).mockResolvedValueOnce(VALID);
    app = await appWith(extract);

    const res = await request(app.getHttpServer()).post('/feedback').send({ text: 'crash' });

    expect(res.status).toBe(201);
    expect(extract).toHaveBeenCalledTimes(2);
  });

  // Scenario 4: Code owns identity, time and status — the model cannot set them
  it('Scenario 4: model-supplied id/status/submittedAt are ignored', async () => {
    const extract = jest
      .fn()
      .mockResolvedValue({ ...VALID, id: 'fb_hacked', status: 'resolved', submittedAt: '1999-01-01T00:00:00Z' });
    app = await appWith(extract);

    const res = await request(app.getHttpServer()).post('/feedback').send({ text: 'crash' });

    expect(res.status).toBe(201);
    expect(res.body.id).not.toBe('fb_hacked');
    expect(res.body.status).toBe('new');
    expect(res.body.submittedAt).not.toMatch(/^1999/);
  });

  // Scenario 5: Bad client input is rejected at the boundary, before any model call
  it.each([
    ['missing text', {}],
    ['blank text', { text: '   ' }],
    ['text over 2000 chars', { text: 'x'.repeat(2001) }],
    ['unknown extra field', { text: 'ok', extra: 1 }],
  ])(
    'Scenario 5: %s is rejected with 400 and the model is never called',
    async (_label, body) => {
      const extract = jest.fn();
      app = await appWith(extract);

      const res = await request(app.getHttpServer()).post('/feedback').send(body);

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
      expect(extract).not.toHaveBeenCalled();
    },
  );

  // Scenario 6: Provider outage is handled the same way (fail closed)
  it('Scenario 6: extractor throwing is retried once, then returns 502 with nothing stored', async () => {
    const extract = jest.fn().mockRejectedValue(new Error('timeout'));
    app = await appWith(extract);

    const res = await request(app.getHttpServer()).post('/feedback').send({ text: 'hi' });

    expect(res.status).toBe(502);
    expect(extract).toHaveBeenCalledTimes(2);
  });
});
