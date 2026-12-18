import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '@cerberus/storage';
import { FakeProvider } from '@cerberus/providers';
import { TicketService } from './index.js';

describe('ticket vertical flow', () => {
  it('persists, runs, validates result, and recovers completed ticket', async () => {
    const store = openStore(':memory:');
    const service = new TicketService(store);
    const created = service.create({
      title: 'Draft feature',
      objective: 'Identify requirements',
    });
    expect(created.status).toBe('pending');
    const finished = await service.run(created.ticketId, new FakeProvider(), {
      schemaVersion: '1.0',
      agentId: 'product.initial',
      providerId: 'fake',
      model: 'test-model-v1',
      reasoningEffort: 'high',
      timeoutMs: 30000,
    });
    expect(finished.status).toBe('completed');
    expect(finished.result?.executionOutcome).toBe('succeeded');
    expect(finished.result?.evaluation.decision).toBe('not_applicable');
    expect(service.get(created.ticketId)?.result?.resultId).toBe(
      finished.result?.resultId,
    );
    expect(
      store.sqlite.prepare('SELECT model,reasoning_effort FROM attempts').get(),
    ).toMatchObject({ model: 'test-model-v1', reasoning_effort: 'high' });
    expect(
      store.sqlite.prepare('SELECT agent_id FROM agents').get(),
    ).toMatchObject({ agent_id: 'product.initial' });
    await expect(
      service.run(created.ticketId, new FakeProvider()),
    ).rejects.toThrow('Terminal ticket cannot run');
    expect(
      (
        store.sqlite.prepare('SELECT count(*) AS n FROM events').get() as {
          n: number;
        }
      ).n,
    ).toBeGreaterThanOrEqual(8);
    store.close();
  });

  it('blocks on provider failure and keeps failure separate from completion', async () => {
    const store = openStore(':memory:');
    const service = new TicketService(store);
    const ticket = service.create({
      title: 'failure',
      objective: 'test failure persistence',
    });
    const failed = {
      id: 'failed',
      capabilities: new FakeProvider().capabilities,
      detect: async () => ({ available: true, authenticated: null }),
      execute: async () => ({
        outcome: 'failed' as const,
        error: 'deliberate failure',
      }),
    };
    expect((await service.run(ticket.ticketId, failed)).status).toBe('blocked');
    expect(
      store.sqlite.prepare('SELECT outcome,error FROM attempts').get(),
    ).toMatchObject({ outcome: 'failed', error: 'deliberate failure' });
    store.close();
  });

  it('blocks malformed structured output and records the attempt as failed', async () => {
    const store = openStore(':memory:');
    const service = new TicketService(store);
    const ticket = service.create({
      title: 'invalid',
      objective: 'reject malformed output',
    });
    const invalid = {
      id: 'invalid-output',
      capabilities: new FakeProvider().capabilities,
      detect: async () => ({ available: true, authenticated: null }),
      execute: async () => ({
        outcome: 'succeeded' as const,
        result: { schemaVersion: '99' },
      }),
    };
    expect((await service.run(ticket.ticketId, invalid)).status).toBe(
      'blocked',
    );
    expect(
      store.sqlite.prepare('SELECT outcome,error FROM attempts').get(),
    ).toMatchObject({ outcome: 'failed' });
    expect(
      store.sqlite.prepare('SELECT count(*) AS n FROM results').get(),
    ).toMatchObject({ n: 0 });
    store.close();
  });

  it('records a simulated timeout as blocked rather than success', async () => {
    const store = openStore(':memory:');
    const service = new TicketService(store);
    const ticket = service.create({
      title: 'timeout',
      objective: 'simulate provider timeout',
    });
    const timedOut = {
      id: 'timeout-provider',
      capabilities: new FakeProvider().capabilities,
      detect: async () => ({ available: true, authenticated: null }),
      execute: async () => ({
        outcome: 'timed_out' as const,
        error: 'simulated timeout',
      }),
    };
    expect((await service.run(ticket.ticketId, timedOut)).status).toBe(
      'blocked',
    );
    expect(
      store.sqlite.prepare('SELECT outcome,error FROM attempts').get(),
    ).toMatchObject({ outcome: 'timed_out', error: 'simulated timeout' });
    store.close();
  });

  it('refuses invalid status transitions and preserves a terminal result', async () => {
    const store = openStore(':memory:');
    const service = new TicketService(store);
    const ticket = service.create({
      title: 'completed',
      objective: 'immutable completion',
    });
    const done = await service.run(ticket.ticketId, new FakeProvider());
    expect(done.status).toBe('completed');
    await expect(
      service.run(done.ticketId, new FakeProvider()),
    ).rejects.toThrow('Terminal ticket cannot run');
    expect(service.get(done.ticketId)?.result).toEqual(done.result);
    store.close();
  });

  it('recovers ticket and result after closing and reopening SQLite', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'cerberus-test-'));
    const path = join(dir, 'state.sqlite');
    const store = openStore(path);
    const service = new TicketService(store);
    const ticket = await service.run(
      service.create({
        title: 'restart recovery',
        objective: 'persist to disk',
      }).ticketId,
      new FakeProvider(),
    );
    store.close();
    const reopened = openStore(path);
    const recovered = new TicketService(reopened).get(ticket.ticketId);
    expect(recovered?.status).toBe('completed');
    expect(recovered?.result?.resultId).toBe(ticket.result?.resultId);
    reopened.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('records a cancelled attempt without a result', async () => {
    const store = openStore(':memory:');
    const service = new TicketService(store);
    const ticket = service.create({
      title: 'cancel',
      objective: 'cancel before work',
    });
    const controller = new AbortController();
    controller.abort();
    const cancelled = await service.run(
      ticket.ticketId,
      new FakeProvider(),
      undefined,
      controller.signal,
    );
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.result).toBeUndefined();
    expect(
      store.sqlite.prepare('SELECT outcome FROM attempts').get(),
    ).toMatchObject({ outcome: 'cancelled' });
    store.close();
  });
});
