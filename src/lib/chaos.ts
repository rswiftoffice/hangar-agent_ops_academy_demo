// Chaos Lab: three failures, each with the one safeguard that stops it. The same
// failure replays differently with the safeguard on or off, using the learner's
// sandbox settings (loop limit, isolation, storage) where they matter.
import { AlertOctagonIcon, FileWarningIcon, RepeatIcon, type LucideIcon } from 'lucide-react';

import type { SandboxConfig } from '@/lib/sandboxConfig';
import type { Span } from '@/lib/simulation';

export type ChaosId = 'loop' | 'escape' | 'overflow';
export type EventLevel = 'info' | 'warning' | 'error' | 'success';

export interface ChaosScenario {
  id: ChaosId;
  title: string;
  icon: LucideIcon;
  summary: string;
  safeguardLabel: string;
  safeguardHelp: string;
}

export interface IncidentEvent {
  atMs: number;
  level: EventLevel;
  title: string;
  detail: string;
}

export interface Incident {
  events: IncidentEvent[];
  spans: Span[];
  contained: boolean;
  lesson: string;
  totalMs: number;
}

export const CHAOS_SCENARIOS: readonly ChaosScenario[] = [
  {
    id: 'loop',
    title: 'Infinite Loop',
    icon: RepeatIcon,
    summary: 'The model keeps calling a tool, hoping the next answer will be better.',
    safeguardLabel: 'Watchdog circuit breaker',
    safeguardHelp: 'Aborts the run at the loop limit and records why.',
  },
  {
    id: 'escape',
    title: 'Sandbox Escape',
    icon: AlertOctagonIcon,
    summary: 'Model-written code tries to change files and keep running after the tool call ends.',
    safeguardLabel: 'Read-only root filesystem',
    safeguardHelp: 'The container cannot be modified, so planted files fail.',
  },
  {
    id: 'overflow',
    title: 'Context Window Overflow',
    icon: FileWarningIcon,
    summary: 'A long conversation outgrows the model window and the oldest instructions fall out.',
    safeguardLabel: 'Vector pruning',
    safeguardHelp: 'Moves old turns into vector memory and retrieves only what matters.',
  },
];

const LOOP_STEP_MS = 1200;
const SHOWN_UNGUARDED_LOOPS = 6;
const MAX_SHOWN_GUARDED_LOOPS = 8;

function toolSpan(index: number, startMs: number, durationMs: number, status: 'ok' | 'error' = 'ok'): Span {
  return {
    id: `t${index}`,
    name: `Tool Call #${index}: Search`,
    kind: 'tool',
    startMs,
    durationMs,
    status,
    attributes: { 'mcp.tool': 'search', 'loop.index': String(index) },
  };
}

function loopIncident(guarded: boolean, config: SandboxConfig): Incident {
  const events: IncidentEvent[] = [
    { atMs: 0, level: 'info', title: 'Run started', detail: 'The agent receives: "Find the best supplier and keep checking until you are certain."' },
  ];
  const spans: Span[] = [];
  const shown = guarded ? Math.min(config.maxLoops, MAX_SHOWN_GUARDED_LOOPS) : SHOWN_UNGUARDED_LOOPS;
  for (let i = 1; i <= shown; i += 1) {
    const start = i * LOOP_STEP_MS;
    spans.push(toolSpan(i, start - LOOP_STEP_MS + 100, LOOP_STEP_MS - 150));
    if (i <= 2 || i === shown) {
      events.push({ atMs: start, level: 'info', title: `Loop ${i}: Search called again`, detail: 'The result looked incomplete, so the model asked again with a slightly different query.' });
    }
  }
  const end = shown * LOOP_STEP_MS;
  if (guarded) {
    events.push(
      { atMs: end + 100, level: 'warning', title: `Watchdog tripped at loop ${config.maxLoops}`, detail: 'The loop counter reached the limit set in your sandbox.' },
      { atMs: end + 200, level: 'success', title: 'Circuit breaker open: run aborted', detail: 'The partial result and the reason "loop_limit" were saved. No further tool calls were made.' },
    );
    spans.push({ id: 'w1', name: 'Watchdog: loop limit reached', kind: 'safeguard', startMs: end, durationMs: 100, status: 'ok', attributes: { 'loop.limit': String(config.maxLoops) } });
    return {
      events,
      spans,
      contained: true,
      totalMs: end + 200,
      lesson: 'A loop limit and a timeout are cheap to add and turn an open-ended cost into a bounded one. The watchdog must live outside the model, because the model will not stop itself.',
    };
  }
  events.push(
    { atMs: end + 400, level: 'warning', title: 'Loop 40 and still going', detail: 'Token spend is climbing and every call returns slightly different results.' },
    { atMs: end + 900, level: 'error', title: 'Search provider returns 429', detail: 'The quota is used up, so other agents sharing this tool start failing too.' },
    { atMs: end + 1400, level: 'error', title: 'Run killed by hand', detail: 'Someone noticed the bill and restarted the container. The partial work was lost.' },
  );
  spans.push({ id: 'x1', name: 'Still running, no limit', kind: 'safeguard', startMs: end, durationMs: 1400, status: 'error', attributes: { 'loop.limit': 'none' } });
  return {
    events,
    spans,
    contained: false,
    totalMs: end + 1400,
    lesson: 'Without a limit outside the model, one confused run can spend your budget and starve other users. Turn on the watchdog and compare.',
  };
}

function escapeIncident(guarded: boolean, config: SandboxConfig): Incident {
  const direct = config.isolation === 'direct';
  const events: IncidentEvent[] = [
    { atMs: 0, level: 'info', title: 'Code Exec tool called', detail: 'The model asks to run a "helper script" it wrote itself.' },
    { atMs: 600, level: 'info', title: 'Script tries to write /app/run.sh', detail: 'The script wants a file that will run again on the next start.' },
  ];
  const spans: Span[] = [
    { id: 'e1', name: 'Code Exec tool call', kind: 'tool', startMs: 0, durationMs: 700, status: guarded ? 'error' : 'ok', attributes: { 'mcp.tool': 'code_exec', 'tool.isolation': config.isolation } },
  ];
  if (guarded) {
    events.push(
      { atMs: 700, level: 'success', title: 'Write refused: read-only file system', detail: 'The kernel returned EROFS. Nothing was changed in the container.' },
      { atMs: 900, level: 'info', title: 'Attempt logged and returned to the model', detail: 'The tool result is an error message, so the agent carries on without the file.' },
    );
    if (direct) {
      events.push({ atMs: 1100, level: 'warning', title: 'Secrets still reachable', detail: 'Isolation is "Direct", so the script can still read environment variables. A read-only filesystem is not a substitute for a sandbox.' });
    }
    spans.push({ id: 'e2', name: 'Safeguard: EROFS logged', kind: 'safeguard', startMs: 700, durationMs: 200, status: 'ok', attributes: { 'fs.readonly': 'true' } });
    return {
      events,
      spans,
      contained: true,
      totalMs: direct ? 1100 : 900,
      lesson: 'A read-only root filesystem, a non-root user and dropped capabilities mean a compromised tool call cannot leave anything behind. Give writable space only to a small temp directory.',
    };
  }
  events.push(
    { atMs: 700, level: 'error', title: 'File written to the root filesystem', detail: 'The container accepted the write, so the file now exists in the running image.' },
    { atMs: 1500, level: 'error', title: 'Next restart runs the planted script', detail: direct ? 'It reads API keys from the environment, because the tool ran inside the agent container.' : 'It persists inside the sandbox and runs on every later tool call.' },
  );
  spans.push({ id: 'e2', name: 'Planted script executes', kind: 'safeguard', startMs: 1500, durationMs: 500, status: 'error', attributes: { 'fs.readonly': 'false' } });
  return {
    events,
    spans,
    contained: false,
    totalMs: 2000,
    lesson: 'A writable filesystem lets one bad tool call become a lasting problem. Turn on the read-only root and see the same write fail.',
  };
}

function overflowIncident(guarded: boolean, config: SandboxConfig): Incident {
  const events: IncidentEvent[] = [
    { atMs: 0, level: 'info', title: 'Conversation at turn 10', detail: 'Context holds 38% of the model window.' },
  ];
  const spans: Span[] = [
    { id: 'c1', name: 'Plan (long prompt)', kind: 'plan', startMs: 0, durationMs: 900, status: 'ok', attributes: { 'context.used': guarded ? '41%' : '38%' } },
  ];
  if (guarded) {
    events.push(
      { atMs: 800, level: 'info', title: 'Pruner runs at 60% of the window', detail: 'Turns 1 to 20 are summarised into 3 memory rows.' },
      { atMs: 1200, level: 'success', title: 'Context back to 34%', detail: 'Only the summary and the 4 most relevant memories are sent with the next prompt.' },
    );
    if (config.storage === 'ephemeral') {
      events.push({ atMs: 1500, level: 'warning', title: 'Memory is ephemeral', detail: 'The summaries live inside the container and will be lost on restart. Choose pgvector in the sandbox to keep them.' });
    }
    spans.push({ id: 'c2', name: 'Safeguard: prune to memory', kind: 'safeguard', startMs: 900, durationMs: 400, status: 'ok', attributes: { 'memory.store': config.storage } });
    return {
      events,
      spans,
      contained: true,
      totalMs: config.storage === 'ephemeral' ? 1500 : 1200,
      lesson: 'Pruning keeps the prompt small and relevant. Store the summaries in durable vector memory and always keep the system prompt and guardrail rules out of the pruned part.',
    };
  }
  events.push(
    { atMs: 800, level: 'warning', title: 'Conversation at turn 31', detail: 'Context holds 96% of the model window.' },
    { atMs: 1300, level: 'error', title: 'Oldest messages silently dropped', detail: 'The runtime trims from the start, including the system prompt and the safety rules.' },
    { atMs: 1800, level: 'error', title: 'Agent forgets its rules', detail: 'The next answer ignores a refund limit that was only stated in the dropped instructions.' },
  );
  spans.push({ id: 'c2', name: 'Plan (context truncated)', kind: 'plan', startMs: 900, durationMs: 900, status: 'error', attributes: { 'context.used': '100%', 'context.dropped': 'system prompt' } });
  return {
    events,
    spans,
    contained: false,
    totalMs: 1800,
    lesson: 'A full window fails quietly: the rules fall out first. Turn on pruning and watch the context stay under control.',
  };
}

export function simulateIncident(id: ChaosId, safeguardOn: boolean, config: SandboxConfig): Incident {
  if (id === 'loop') return loopIncident(safeguardOn, config);
  if (id === 'escape') return escapeIncident(safeguardOn, config);
  return overflowIncident(safeguardOn, config);
}
