import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('CLI ticket commands', () => {
  it('requires explicit execution confirmation and persists a Fake Provider result', () => {
    const directory = mkdtempSync(join(tmpdir(), 'cerberus-cli-test-'));
    const database = join(directory, 'tickets.sqlite');
    const run = (...args: string[]) =>
      spawnSync(
        process.execPath,
        ['--import', 'tsx', 'src/index.ts', ...args],
        {
          cwd: process.cwd(),
          encoding: 'utf8',
          env: { ...process.env, CERBERUS_DB_PATH: database },
        },
      );
    try {
      const help = run('--help');
      expect(help.status).toBe(0);
      expect(help.stdout).toContain('tickets');

      const created = run(
        'tickets',
        'create',
        '--title',
        'CLI flow',
        '--objective',
        'Return requirements',
      );
      expect(created.status).toBe(0);
      const ticketId = (JSON.parse(created.stdout) as { ticketId: string })
        .ticketId;

      const unauthorizedRun = run('tickets', 'run', ticketId);
      expect(unauthorizedRun.status).toBe(1);
      expect(unauthorizedRun.stderr).toContain('--confirm');

      const authorizedRun = run('tickets', 'run', ticketId, '--confirm');
      expect(authorizedRun.status).toBe(0);
      expect(authorizedRun.stdout).toContain('Synthetic Product analysis');

      const shown = run('tickets', 'show', ticketId);
      expect(shown.status).toBe(0);
      expect(JSON.parse(shown.stdout)).toMatchObject({
        status: 'completed',
        result: { executionOutcome: 'succeeded' },
      });
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
