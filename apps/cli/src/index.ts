#!/usr/bin/env node
import { Command } from 'commander';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { TicketService, defaultAgentConfiguration } from '@cerberus/core';
import { FakeProvider, CodexExecAdapter } from '@cerberus/providers';
import { openStore } from '@cerberus/storage';

const program = new Command();
program
  .name('cerberus')
  .description('Local-first agent orchestration')
  .version('0.1.0');
function service() {
  const path =
    process.env.CERBERUS_DB_PATH ??
    join(homedir(), '.cerberus', 'cerberus.sqlite');
  const store = openStore(path);
  return { store, tickets: new TicketService(store) };
}
program
  .command('doctor')
  .description('Check local runtime and providers')
  .action(async () => {
    console.log(
      `Node ${process.version} (${Number(process.versions.node.split('.')[0]) >= 24 ? 'supported' : 'unsupported; require Node 24.x'})`,
    );
    for (const provider of [new FakeProvider(), new CodexExecAdapter()]) {
      const d = await provider.detect();
      console.log(
        `${provider.id}: ${d.available ? 'available' : 'missing'}; authentication ${d.authenticated === null ? 'unknown' : d.authenticated ? 'available' : 'not authenticated'}`,
      );
    }
  });
const providers = program.command('providers').description('Provider tools');
providers.command('list').action(() => {
  console.log('fake\tavailable\tdeterministic synthetic provider');
  console.log(
    'codex-exec\tdetected only\tblocked pending read-only fixture validation',
  );
});
const tickets = program.command('tickets').description('Manage local tickets');
tickets
  .command('create')
  .requiredOption('--title <title>')
  .requiredOption('--objective <objective>')
  .option('--reference <url>', 'Reference URL')
  .action((opts: { title: string; objective: string; reference?: string }) => {
    const { store, tickets: svc } = service();
    try {
      const ticket = svc.create({
        ...opts,
        references: opts.reference ? [opts.reference] : [],
      });
      console.log(JSON.stringify(ticket, null, 2));
    } finally {
      store.close();
    }
  });
tickets.command('list').action(() => {
  const { store, tickets: svc } = service();
  try {
    console.table(
      svc.list().map(({ ticketId, status, title, agentId, updatedAt }) => ({
        ticketId,
        status,
        title,
        agentId,
        updatedAt,
      })),
    );
  } finally {
    store.close();
  }
});
tickets.command('show <id>').action((id: string) => {
  const { store, tickets: svc } = service();
  try {
    const ticket = svc.get(id);
    if (!ticket) throw new Error(`Ticket not found: ${id}`);
    console.log(JSON.stringify(ticket, null, 2));
  } finally {
    store.close();
  }
});
tickets
  .command('run <id>')
  .option('--provider <provider>', 'Provider id', 'fake')
  .option('--confirm', 'Explicitly authorize starting an agent')
  .action(async (id: string, opts: { provider: string; confirm?: boolean }) => {
    if (!opts.confirm)
      throw new Error('Execution requires explicit --confirm authorization.');
    const provider =
      opts.provider === 'fake'
        ? new FakeProvider()
        : opts.provider === 'codex-exec'
          ? new CodexExecAdapter()
          : null;
    if (!provider) throw new Error(`Unknown provider: ${opts.provider}`);
    const { store, tickets: svc } = service();
    try {
      const ticket = await svc.run(id, provider, {
        ...defaultAgentConfiguration,
        providerId: provider.id,
      });
      console.log(JSON.stringify(ticket, null, 2));
    } finally {
      store.close();
    }
  });
void program.parseAsync(process.argv).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
