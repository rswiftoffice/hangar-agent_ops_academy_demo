// A deterministic simulator: the same settings and prompt always give the same
// pipeline and trace, so a learner can change one setting and see exactly what it did.
import {
  ARCHETYPE_INFO,
  TARGET_LABEL,
  TOOL_LABEL,
  formatSeconds,
  type Archetype,
  type SandboxConfig,
  type ToolId,
} from '@/lib/sandboxConfig';

export type SpanKind = 'prompt' | 'guardrail' | 'plan' | 'tool' | 'synthesis' | 'safeguard';
export type SpanStatus = 'ok' | 'error';

export interface Span {
  id: string;
  name: string;
  kind: SpanKind;
  startMs: number;
  durationMs: number;
  status: SpanStatus;
  attributes: Record<string, string>;
}

export type RunStatus = 'ok' | 'timeout' | 'loop_limit';

export interface RunResult {
  id: string;
  prompt: string;
  reply: string;
  status: RunStatus;
  spans: Span[];
  totalMs: number;
  /** Plain-words cause when the run did not finish. */
  failureReason?: string;
}

interface Profile {
  steps: number;
  planMs: number;
  toolMs: number;
  synthMs: number;
  replies: string[];
}

const PROFILES: Record<Archetype, Profile> = {
  support: {
    steps: 3,
    planMs: 700,
    toolMs: 900,
    synthMs: 800,
    replies: [
      'Your order shipped yesterday and should arrive within 3 working days. I have added the tracking link to your account.',
      'I found the refund policy: returns are accepted for 30 days with a receipt. I can start the return for you now.',
      'The outage was fixed at 14:05. Your service should be working again; tell me if you still see errors.',
    ],
  },
  analyst: {
    steps: 5,
    planMs: 900,
    toolMs: 1500,
    synthMs: 1000,
    replies: [
      'Weekly active users grew 6.4% over the last four weeks. Most of the growth came from the mobile cohort.',
      'I queried the orders table and ran a quick regression: 70% of late deliveries come from two warehouses.',
      'The data has 212 duplicate rows. After removing them the average basket size is 41.20.',
    ],
  },
  workflow: {
    steps: 9,
    planMs: 1100,
    toolMs: 2000,
    synthMs: 1200,
    replies: [
      'The migration plan is complete: 14 tables copied, 3 views rebuilt, and the checks passed. A summary report is attached.',
      'I reviewed the 9 open tickets, merged 2 duplicates, drafted replies for 5 and flagged 2 for a person to decide.',
      'The weekly report is ready. I gathered the figures, compared them with last week and noted three anomalies.',
    ],
  },
};

export const SUGGESTED_PROMPTS: Record<Archetype, string[]> = {
  support: ['Where is my order 1042?', 'What is your refund policy?', 'Is the service down right now?'],
  analyst: ['How did weekly active users change?', 'Why are deliveries late?', 'Clean up the sales data and report the average basket.'],
  workflow: ['Plan and run the database migration.', 'Triage all open support tickets.', 'Prepare the weekly operations report.'],
};

const PROMPT_MS = 12;
const GUARDRAIL_MS = 100;
const SANDBOX_COLD_START_MS = 180;
const JITTER_BASE = 0.92;
const JITTER_RANGE = 0.16;
const SMOKE_PROMPT = 'Smoke test: summarise the status of order 1042.';

/** FNV-1a hash of a string, as a number from 0 up to (not including) 1. */
function unitFromText(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

function stepsNeeded(config: SandboxConfig): number {
  return config.tools.length > 0 ? PROFILES[config.archetype].steps : 1;
}

/** The full run before any limit is applied. */
function planSpans(config: SandboxConfig, prompt: string): Span[] {
  const profile = PROFILES[config.archetype];
  const jitter = (label: string) => JITTER_BASE + unitFromText(`${prompt}|${label}`) * JITTER_RANGE;
  const sandboxed = config.isolation === 'sandboxed';
  const spans: Span[] = [];
  let clock = 0;
  const add = (name: string, kind: SpanKind, durationMs: number, attributes: Record<string, string>) => {
    const duration = Math.max(1, Math.round(durationMs));
    spans.push({ id: `s${spans.length + 1}`, name, kind, startMs: clock, durationMs: duration, status: 'ok', attributes });
    clock += duration;
  };

  add('User Prompt', 'prompt', PROMPT_MS, { 'prompt.chars': String(prompt.length) });
  add('Guardrail Check', 'guardrail', GUARDRAIL_MS * jitter('guardrail'), { 'guardrail.result': 'pass' });
  add('Plan', 'plan', profile.planMs * jitter('plan'), {
    'llm.step': 'plan',
    'memory.recall': config.storage === 'pgvector' ? 'pgvector top-k=4' : 'none (ephemeral)',
  });
  const toolCalls = stepsNeeded(config) - 1;
  for (let i = 0; i < toolCalls; i += 1) {
    const tool: ToolId = config.tools[i % config.tools.length];
    const cold = sandboxed ? SANDBOX_COLD_START_MS : 0;
    add(`${sandboxed ? 'Sandboxed' : 'Direct'} Tool Call: ${TOOL_LABEL[tool]}`, 'tool', profile.toolMs * jitter(`tool${i}`) + cold, {
      'mcp.tool': tool,
      'tool.isolation': config.isolation,
      'loop.index': String(i + 1),
    });
  }
  add('Synthesis', 'synthesis', profile.synthMs * jitter('synthesis'), { 'llm.step': 'synthesis' });
  return spans;
}

function replyFor(config: SandboxConfig, prompt: string): string {
  const { replies } = PROFILES[config.archetype];
  return replies[Math.floor(unitFromText(prompt) * replies.length)];
}

/** Runs one prompt through the configured agent, applying the loop limit and then the timeout. */
export function simulateRun(config: SandboxConfig, prompt: string): RunResult {
  const id = `run-${Math.floor(unitFromText(prompt + config.archetype) * 1e6).toString(16)}`;
  let spans = planSpans(config, prompt);
  const needed = stepsNeeded(config);
  let status: RunStatus = 'ok';
  let failureReason: string | undefined;

  if (needed > config.maxLoops) {
    const allowedTools = Math.max(0, config.maxLoops - 1);
    const head = spans.filter((s) => s.kind === 'prompt' || s.kind === 'guardrail' || s.kind === 'plan');
    const tools = spans.filter((s) => s.kind === 'tool').slice(0, allowedTools);
    spans = [...head, ...tools];
    const end = spans.reduce((max, s) => Math.max(max, s.startMs + s.durationMs), 0);
    spans.push({
      id: `s${spans.length + 1}`,
      name: 'Watchdog: loop limit reached',
      kind: 'safeguard',
      startMs: end,
      durationMs: 1,
      status: 'error',
      attributes: { 'loop.limit': String(config.maxLoops), 'loop.needed': String(needed) },
    });
    status = 'loop_limit';
    failureReason = `This run needs about ${needed} reasoning steps but the loop limit is ${config.maxLoops}. The watchdog stopped it before it could answer.`;
  }

  const lastEnd = spans.reduce((max, s) => Math.max(max, s.startMs + s.durationMs), 0);
  if (lastEnd > config.timeoutMs) {
    spans = spans
      .filter((s) => s.startMs < config.timeoutMs)
      .map((s) =>
        s.startMs + s.durationMs > config.timeoutMs
          ? { ...s, durationMs: config.timeoutMs - s.startMs, status: 'error' as const, attributes: { ...s.attributes, 'run.cancelled': 'timeout' } }
          : s,
      );
    status = 'timeout';
    failureReason = `This run needs about ${formatSeconds(Math.round(lastEnd / 100) * 100)} but the timeout is ${formatSeconds(config.timeoutMs)}. It was cancelled before it finished.`;
  }

  const totalMs = spans.reduce((max, s) => Math.max(max, s.startMs + s.durationMs), 0);
  const reply =
    status === 'ok'
      ? replyFor(config, prompt)
      : status === 'timeout'
        ? `The run was cancelled after ${formatSeconds(config.timeoutMs)} and produced no answer.`
        : `The run was stopped after ${config.maxLoops} loops and produced no answer.`;
  return { id, prompt, reply, status, spans, totalMs, failureReason };
}

export type StageStatus = 'ok' | 'warning' | 'failed' | 'skipped';

export interface PipelineStage {
  id: string;
  label: string;
  status: StageStatus;
  detail: string;
  /** Sandbox step (0 to 3) that holds the setting to change when the stage failed. */
  fixStep?: number;
}

const TARGET_DETAIL = {
  compose: 'docker compose up -d: services started and healthy.',
  k8s: 'kubectl apply: rolling update finished, 2 of 2 replicas ready.',
  serverless: 'Serverless container revision created and receiving traffic. It scales to zero when idle.',
} as const;

/** The rollout as a list of stages. Nothing after a failed stage runs. */
export function runDeployment(config: SandboxConfig): PipelineStage[] {
  const codeExec = config.tools.includes('code_exec');
  const smoke = simulateRun(config, SMOKE_PROMPT);
  const stages: PipelineStage[] = [
    {
      id: 'build',
      label: 'Build container image',
      status: 'ok',
      detail: 'agent-runtime:1.0.0 built with a non-root user and a read-only root filesystem.',
    },
    config.storage === 'pgvector'
      ? { id: 'memory', label: 'Provision memory', status: 'ok', detail: 'PostgreSQL with pgvector and Redis are up. Memory survives restarts.' }
      : {
          id: 'memory',
          label: 'Provision memory',
          status: config.archetype === 'workflow' ? 'warning' : 'ok',
          detail:
            config.archetype === 'workflow'
              ? 'Memory is kept inside the container and lost on every restart. A long workflow will lose its progress.'
              : 'Ephemeral memory inside the container. Fine for short chats, lost on restart.',
        },
    config.isolation === 'sandboxed'
      ? { id: 'isolation', label: 'Set up tool isolation', status: 'ok', detail: 'Tools run in a separate sandbox with no secrets and no outbound network.' }
      : {
          id: 'isolation',
          label: 'Set up tool isolation',
          status: codeExec ? 'warning' : 'ok',
          detail: codeExec
            ? 'Code Exec runs inside the agent container and can read its secrets. Try the Sandbox Escape failure in the Chaos Lab.'
            : 'Tools run next to the gateway. Acceptable while no tool runs untrusted code.',
        },
    config.tools.length === 0
      ? { id: 'tools', label: 'Register MCP tools', status: 'warning', detail: 'No tools enabled. The agent can only answer from the model.' }
      : {
          id: 'tools',
          label: 'Register MCP tools',
          status: config.archetype === 'analyst' && !codeExec ? 'warning' : 'ok',
          detail:
            config.archetype === 'analyst' && !codeExec
              ? `Registered ${config.tools.map((t) => TOOL_LABEL[t]).join(', ')}. A Code / Analyst agent usually needs Code Exec.`
              : `Registered ${config.tools.map((t) => TOOL_LABEL[t]).join(', ')} behind the gateway.`,
        },
    smoke.status === 'ok'
      ? {
          id: 'smoke',
          label: 'Smoke test',
          status: 'ok',
          detail: `Test run finished in ${(smoke.totalMs / 1000).toFixed(1)} s within ${config.maxLoops} loops and a ${formatSeconds(config.timeoutMs)} timeout.`,
        }
      : {
          id: 'smoke',
          label: 'Smoke test',
          status: 'failed',
          detail: `${smoke.failureReason ?? 'The test run did not finish.'} ${
            smoke.status === 'loop_limit' ? 'Raise the loop limit.' : 'Raise the timeout.'
          }`,
          fixStep: 0,
        },
    {
      id: 'traffic',
      label: `Route traffic (${TARGET_LABEL[config.target]})`,
      status: 'ok',
      detail: TARGET_DETAIL[config.target],
    },
  ];
  let failed = false;
  return stages.map((stage) => {
    if (failed) return { ...stage, status: 'skipped', detail: 'Not run because an earlier stage failed.' };
    if (stage.status === 'failed') failed = true;
    return stage;
  });
}

export function archetypeLabel(archetype: Archetype): string {
  return ARCHETYPE_INFO[archetype].label;
}
