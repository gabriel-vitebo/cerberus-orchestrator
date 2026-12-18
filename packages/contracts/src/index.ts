import { z } from 'zod';

export const TicketStatusSchema = z.enum([
  'pending',
  'assigned',
  'in_progress',
  'blocked',
  'completed',
  'cancelled',
]);
export type TicketStatus = z.infer<typeof TicketStatusSchema>;
export const ExecutionOutcomeSchema = z.enum([
  'succeeded',
  'failed',
  'cancelled',
  'timed_out',
  'interrupted',
]);
export type ExecutionOutcome = z.infer<typeof ExecutionOutcomeSchema>;
export const EvaluationDecisionSchema = z.enum([
  'approved',
  'changes_requested',
  'blocked',
  'needs_human_input',
  'not_applicable',
]);
export type EvaluationDecision = z.infer<typeof EvaluationDecisionSchema>;

export const ContextBundleSchema = z.object({
  schemaVersion: z.literal('1.0'),
  snapshotId: z.string().uuid(),
  hash: z.string().min(1),
  sections: z.array(z.object({ title: z.string(), content: z.string() })),
});
export const AgentDefinitionSchema = z.object({
  schemaVersion: z.literal('1.0'),
  agentId: z.string().min(1),
  displayName: z.string(),
  role: z.enum(['product_manager']),
  version: z.string(),
  purpose: z.string(),
  instructions: z.string(),
  outputSchemaVersion: z.literal('1.0'),
});
export const AgentConfigurationSchema = z.object({
  schemaVersion: z.literal('1.0'),
  agentId: z.string(),
  providerId: z.string(),
  model: z.string().optional(),
  reasoningEffort: z.string().optional(),
  timeoutMs: z.number().int().positive().default(120000),
});
export const AgentResultSchema = z.object({
  schemaVersion: z.literal('1.0'),
  resultId: z.string().uuid(),
  ticketId: z.string().uuid(),
  requirementRevision: z.number().int().positive(),
  contextSnapshotId: z.string().uuid(),
  executionOutcome: ExecutionOutcomeSchema,
  evaluation: z.object({
    decision: EvaluationDecisionSchema,
    rationale: z.string(),
  }),
  summary: z.string(),
  requirements: z
    .array(
      z.object({
        id: z.string(),
        statement: z.string(),
        priority: z.enum(['must', 'should', 'could']),
      }),
    )
    .default([]),
  criterionEvidence: z
    .array(
      z.object({
        criterionId: z.string(),
        evidence: z.string(),
        passed: z.boolean(),
      }),
    )
    .default([]),
  findings: z
    .array(
      z.object({
        id: z.string(),
        severity: z.enum(['low', 'medium', 'high', 'critical']),
        evidence: z.string(),
        action: z.string(),
      }),
    )
    .default([]),
  acceptanceCriteria: z.array(z.string()).default([]),
  deliverables: z
    .array(
      z.object({
        type: z.string(),
        uri: z.string(),
        digest: z.string().optional(),
      }),
    )
    .default([]),
  delegationRequests: z.array(z.unknown()).default([]),
  assumptions: z.array(z.string()).default([]),
  questions: z.array(z.string()).default([]),
  limitations: z.array(z.string()).default([]),
});
export const AgentResultJsonSchema = z.toJSONSchema(AgentResultSchema);
export const ExecutionAttemptSchema = z.object({
  attemptId: z.string().uuid(),
  ticketId: z.string().uuid(),
  providerId: z.string(),
  startedAt: z.string().datetime(),
  finishedAt: z.string().datetime().optional(),
  outcome: ExecutionOutcomeSchema.optional(),
  error: z.string().optional(),
});
export const TicketSchema = z.object({
  schemaVersion: z.literal('1.0'),
  ticketId: z.string().uuid(),
  revision: z.number().int().positive(),
  title: z.string().min(1),
  objective: z.string().min(1),
  status: TicketStatusSchema,
  agentId: z.string(),
  requirementRevision: z.number().int().positive(),
  context: ContextBundleSchema,
  dependencies: z.array(z.string().uuid()),
  references: z.array(z.string().url()),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  result: AgentResultSchema.optional(),
});
export const HumanApprovalSchema = z.object({
  schemaVersion: z.literal('1.0'),
  approvalId: z.string().uuid(),
  subjectHash: z.string(),
  actor: z.string(),
  decision: z.enum(['approved', 'rejected', 'changes_requested']),
  rationale: z.string(),
  createdAt: z.string().datetime(),
});
export const UsageSnapshotSchema = z.object({
  inputTokens: z.number().int().nonnegative().optional(),
  outputTokens: z.number().int().nonnegative().optional(),
  cachedTokens: z.number().int().nonnegative().optional(),
  reasoningTokens: z.number().int().nonnegative().optional(),
  contextWindow: z.number().int().positive().optional(),
  providerScope: z.string().optional(),
});
export const ProviderCapabilitiesSchema = z.object({
  nonInteractive: z.enum(['supported', 'unsupported', 'unknown']),
  authenticationStatus: z.enum(['supported', 'unsupported', 'unknown']),
  streaming: z.enum(['supported', 'unsupported', 'unknown']),
  structuredOutput: z.enum(['supported', 'unsupported', 'unknown']),
  cancellation: z.enum(['supported', 'unsupported', 'unknown']),
  timeout: z.enum(['supported', 'unsupported', 'unknown']),
  modelSelection: z.enum(['supported', 'unsupported', 'unknown']),
  reasoningEffort: z.enum(['supported', 'unsupported', 'unknown']),
});
export const ProviderExecutionRequestSchema = z.object({
  ticket: TicketSchema,
  agent: AgentDefinitionSchema,
  configuration: AgentConfigurationSchema,
  context: ContextBundleSchema,
  timeoutMs: z.number().int().positive(),
});
export const ProviderExecutionResultSchema = z.object({
  outcome: ExecutionOutcomeSchema,
  result: z.unknown().optional(),
  error: z.string().optional(),
  usage: UsageSnapshotSchema.optional(),
  sessionId: z.string().optional(),
});
export type Ticket = z.infer<typeof TicketSchema>;
export type AgentDefinition = z.infer<typeof AgentDefinitionSchema>;
export type AgentConfiguration = z.infer<typeof AgentConfigurationSchema>;
export type AgentResult = z.infer<typeof AgentResultSchema>;
export type ContextBundle = z.infer<typeof ContextBundleSchema>;
export type ProviderCapabilities = z.infer<typeof ProviderCapabilitiesSchema>;
export type ProviderExecutionRequest = z.infer<
  typeof ProviderExecutionRequestSchema
>;
export type ProviderExecutionResult = z.infer<
  typeof ProviderExecutionResultSchema
>;
export type UsageSnapshot = z.infer<typeof UsageSnapshotSchema>;
