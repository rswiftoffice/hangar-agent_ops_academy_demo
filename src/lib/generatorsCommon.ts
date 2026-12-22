// Values both generated files share: pinned images, resource limits and the agent's settings.
// Secrets are never written here as literals: files refer to them by name only.
import type { Archetype, SandboxConfig } from '@/lib/sandboxConfig';

export const IMAGES = {
  // Replace with the image you build from your own agent code.
  agent: 'registry.example.com/agent-runtime:1.0.0',
  sandbox: 'registry.example.com/tool-sandbox:1.0.0',
  pgvector: 'pgvector/pgvector:0.8.0-pg17',
  redis: 'redis:7.4.2-alpine',
  otel: 'otel/opentelemetry-collector-contrib:0.116.1',
} as const;

export interface Limits {
  cpu: string;
  memory: string;
}

export const AGENT_LIMITS: Record<Archetype, Limits> = {
  support: { cpu: '0.5', memory: '512Mi' },
  analyst: { cpu: '1', memory: '1Gi' },
  workflow: { cpu: '1', memory: '2Gi' },
};

export const RUN_AS_ID = 10001;
export const AGENT_PORT = 8080;

/** Non-secret settings for the agent container, as name/value pairs. */
export function agentSettings(config: SandboxConfig): [string, string][] {
  return [
    ['AGENT_ARCHETYPE', config.archetype],
    ['AGENT_MAX_LOOPS', String(config.maxLoops)],
    ['AGENT_TIMEOUT_MS', String(config.timeoutMs)],
    ['AGENT_TOOLS', config.tools.join(',') || 'none'],
    ['AGENT_TOOL_ISOLATION', config.isolation],
    ['AGENT_MEMORY', config.storage],
    ['OTEL_EXPORTER_OTLP_ENDPOINT', 'http://otel-collector:4318'],
    ['OTEL_SERVICE_NAME', 'agent-runtime'],
  ];
}

export function toDockerLimit(memory: string): string {
  return memory.replace('Mi', 'm').replace('Gi', 'g');
}

export const OTEL_COLLECTOR_CONFIG = [
  'receivers:',
  '  otlp:',
  '    protocols:',
  '      http:',
  '        endpoint: 0.0.0.0:4318',
  'processors:',
  '  batch: {}',
  'exporters:',
  '  debug: {}',
  'service:',
  '  pipelines:',
  '    traces:',
  '      receivers: [otlp]',
  '      processors: [batch]',
  '      exporters: [debug]',
];
