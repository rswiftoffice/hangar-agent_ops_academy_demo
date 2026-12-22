// The learner's sandbox choices: shapes, defaults, presets and labels.
import { z } from 'zod';

export const ARCHETYPES = ['support', 'analyst', 'workflow'] as const;
export const STORAGES = ['ephemeral', 'pgvector'] as const;
export const ISOLATIONS = ['direct', 'sandboxed'] as const;
export const TOOL_IDS = ['search', 'db_query', 'code_exec'] as const;
export const TARGETS = ['compose', 'k8s', 'serverless'] as const;

export const LOOP_OPTIONS = [2, 3, 5, 10, 25, 50] as const;
export const TIMEOUT_OPTIONS_MS = [2000, 5000, 15000, 30000, 60000, 120000] as const;

export type Archetype = (typeof ARCHETYPES)[number];
export type Storage = (typeof STORAGES)[number];
export type Isolation = (typeof ISOLATIONS)[number];
export type ToolId = (typeof TOOL_IDS)[number];
export type Target = (typeof TARGETS)[number];

export const SandboxConfigSchema = z.object({
  archetype: z.enum(ARCHETYPES),
  maxLoops: z.number().int().min(1).max(100),
  timeoutMs: z.number().int().min(1000).max(300000),
  storage: z.enum(STORAGES),
  isolation: z.enum(ISOLATIONS),
  tools: z.array(z.enum(TOOL_IDS)).max(TOOL_IDS.length),
  target: z.enum(TARGETS),
});
export type SandboxConfig = z.infer<typeof SandboxConfigSchema>;

export interface ArchetypeInfo {
  label: string;
  description: string;
  preset: Pick<SandboxConfig, 'maxLoops' | 'timeoutMs' | 'tools'>;
}

export const ARCHETYPE_INFO: Record<Archetype, ArchetypeInfo> = {
  support: {
    label: 'Support',
    description: 'Answers customer questions from documents and order data. Short runs, few tool calls.',
    preset: { maxLoops: 5, timeoutMs: 15000, tools: ['search', 'db_query'] },
  },
  analyst: {
    label: 'Code / Analyst',
    description: 'Queries data and runs code to produce an answer. Medium runs that execute untrusted code.',
    preset: { maxLoops: 10, timeoutMs: 30000, tools: ['db_query', 'code_exec'] },
  },
  workflow: {
    label: 'Autonomous Workflow',
    description: 'Works through a long task on its own with many steps. Long runs, the highest risk.',
    preset: { maxLoops: 25, timeoutMs: 120000, tools: ['search', 'db_query', 'code_exec'] },
  },
};

export const STORAGE_LABEL: Record<Storage, string> = {
  ephemeral: 'Ephemeral (lost on restart)',
  pgvector: 'pgvector (durable)',
};
export const ISOLATION_LABEL: Record<Isolation, string> = {
  direct: 'Direct (same container)',
  sandboxed: 'Sandboxed (separate microVM or container)',
};
export const TOOL_LABEL: Record<ToolId, string> = {
  search: 'Search',
  db_query: 'DB Query',
  code_exec: 'Code Exec',
};
export const TARGET_LABEL: Record<Target, string> = {
  compose: 'Docker Compose',
  k8s: 'Kubernetes manifest',
  serverless: 'Serverless container',
};

export const DEFAULT_CONFIG: SandboxConfig = {
  archetype: 'support',
  ...ARCHETYPE_INFO.support.preset,
  storage: 'pgvector',
  isolation: 'sandboxed',
  target: 'compose',
};

export function formatSeconds(ms: number): string {
  return `${ms / 1000} s`;
}
