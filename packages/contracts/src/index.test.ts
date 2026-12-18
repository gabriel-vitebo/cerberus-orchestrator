import { describe, expect, it } from 'vitest';
import {
  AgentResultSchema,
  TicketStatusSchema,
  ProviderCapabilitiesSchema,
} from './index.js';

describe('versioned shared contracts', () => {
  it('keeps operational ticket states separate and rejects unknown states', () => {
    expect(TicketStatusSchema.parse('completed')).toBe('completed');
    expect(TicketStatusSchema.safeParse('succeeded').success).toBe(false);
  });
  it('permits provider capability uncertainty', () => {
    expect(
      ProviderCapabilitiesSchema.parse({
        nonInteractive: 'unknown',
        authenticationStatus: 'unknown',
        streaming: 'unknown',
        structuredOutput: 'unknown',
        cancellation: 'unknown',
        timeout: 'unknown',
        modelSelection: 'unknown',
        reasoningEffort: 'unknown',
      }),
    ).toBeTruthy();
  });
  it('rejects result schema versions that are not supported', () => {
    expect(AgentResultSchema.safeParse({ schemaVersion: '2.0' }).success).toBe(
      false,
    );
  });
});
