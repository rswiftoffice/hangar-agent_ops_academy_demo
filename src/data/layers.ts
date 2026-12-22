// The five layers of a production agent, in the order a request travels through them.
import { ActivityIcon, BoxIcon, CpuIcon, DatabaseIcon, NetworkIcon, type LucideIcon } from 'lucide-react';

export type LayerId = 'runtime' | 'gateway' | 'sandbox' | 'memory' | 'telemetry';

export interface LayerSummary {
  id: LayerId;
  name: string;
  /** Short technology line shown under the name. */
  tech: string;
  summary: string;
  icon: LucideIcon;
}

export const LAYERS: readonly LayerSummary[] = [
  {
    id: 'runtime',
    name: 'Agent Runtime',
    tech: 'Stateless loop in a container',
    summary: 'Runs the plan, act, observe loop. It keeps no state of its own, so any copy can be killed at any time.',
    icon: CpuIcon,
  },
  {
    id: 'gateway',
    name: 'Tool Gateway',
    tech: 'MCP protocol',
    summary: 'The one door between the model and its tools. It authenticates, validates arguments and decides who may call what.',
    icon: NetworkIcon,
  },
  {
    id: 'sandbox',
    name: 'Tool Execution Sandbox',
    tech: 'MicroVM or locked-down container',
    summary: 'Runs code and commands the model asks for, away from the runtime, its secrets and the network.',
    icon: BoxIcon,
  },
  {
    id: 'memory',
    name: 'State and Memory',
    tech: 'Redis and pgvector',
    summary: 'Holds conversation state and long-term memory outside the runtime, so a restart loses nothing important.',
    icon: DatabaseIcon,
  },
  {
    id: 'telemetry',
    name: 'Telemetry',
    tech: 'OpenTelemetry spans',
    summary: 'Records every prompt, guardrail, plan and tool call as a span, so you can see why a run went wrong.',
    icon: ActivityIcon,
  },
];

export function findLayer(id: LayerId | null): LayerSummary | undefined {
  return LAYERS.find((layer) => layer.id === id);
}
