// Pitfalls and provider comparison for each layer. Loaded on demand (src/api/layers.ts)
// because only the open drawer needs it. Cloud services get renamed often: check the
// provider's own documentation before relying on a name here.
import type { LayerId } from './layers';

export type ProviderId = 'aws' | 'gcp' | 'azure' | 'self';

export const PROVIDERS: readonly { id: ProviderId; label: string }[] = [
  { id: 'aws', label: 'AWS' },
  { id: 'gcp', label: 'Google Cloud' },
  { id: 'azure', label: 'Azure' },
  { id: 'self', label: 'Self-hosted' },
];

export interface Pitfall {
  title: string;
  problem: string;
  fix: string;
}

export interface ProviderRow {
  service: string;
  note: string;
}

export interface LayerDetail {
  id: LayerId;
  portable: string;
  pitfalls: Pitfall[];
  providers: Record<ProviderId, ProviderRow>;
}

export const LAYER_DETAILS: readonly LayerDetail[] = [
  {
    id: 'runtime',
    portable: 'A plain container image that reads its limits from environment variables runs the same everywhere.',
    pitfalls: [
      {
        title: 'The loop never ends',
        problem: 'The model keeps calling tools because each answer raises a new question. Cost and latency grow until someone notices.',
        fix: 'Set a hard loop limit and a wall-clock timeout, and add a watchdog that aborts the run and records why.',
      },
      {
        title: 'State hidden in the process',
        problem: 'Conversation history lives in memory. A deploy or an out-of-memory kill wipes it, and replicas disagree about it.',
        fix: 'Keep the runtime stateless: load state at the start of a run, save it at the end, and let any replica pick up the next turn.',
      },
      {
        title: 'Secrets baked into the image',
        problem: 'An API key in the image or a compose file leaks to anyone who can pull the image or read the repository.',
        fix: 'Inject secrets at run time from the platform secret store, and refer to them only by name in configuration files.',
      },
    ],
    providers: {
      aws: { service: 'ECS on Fargate, or EKS', note: 'Fargate gives per-task isolation. Task roles replace long-lived keys.' },
      gcp: { service: 'Cloud Run, or GKE', note: 'Cloud Run scales to zero. Set a request timeout above your loop timeout.' },
      azure: { service: 'Container Apps, or AKS', note: 'Container Apps scales on HTTP or queue depth. Use managed identity for credentials.' },
      self: { service: 'Docker Compose, or Kubernetes', note: 'Full control and no vendor lock-in. You own patching, scaling and failover.' },
    },
  },
  {
    id: 'gateway',
    portable: 'MCP is an open protocol, so the same tool servers work behind any gateway you choose.',
    pitfalls: [
      {
        title: 'Every tool is callable by every agent',
        problem: 'A support agent can call the database delete tool because nothing says it may not.',
        fix: 'Give each agent an allow-list of tools at the gateway and log every denied call.',
      },
      {
        title: 'Unvalidated tool arguments',
        problem: 'The model writes the arguments. A crafted prompt can turn a search tool into a request to an internal address.',
        fix: 'Validate arguments against a schema at the gateway and block private network ranges for outbound tools.',
      },
      {
        title: 'No rate or cost limits',
        problem: 'One looping agent can exhaust a downstream API quota for every other user.',
        fix: 'Apply per-agent rate limits and budgets at the gateway, with clear errors the model can read.',
      },
    ],
    providers: {
      aws: { service: 'Application Load Balancer or API Gateway', note: 'Put MCP servers behind it with IAM or JWT authorisation.' },
      gcp: { service: 'API Gateway or Apigee', note: 'Cloud Run services can require IAM authentication between services.' },
      azure: { service: 'API Management', note: 'Policies handle authentication, rate limits and request validation.' },
      self: { service: 'Envoy, NGINX or Traefik', note: 'Add an authentication filter and rate limiting. You maintain the policies.' },
    },
  },
  {
    id: 'sandbox',
    portable: 'Run model-written code in a throwaway container or microVM with no secrets and no outbound network.',
    pitfalls: [
      {
        title: 'Code runs inside the agent container',
        problem: 'Model-written code can read environment variables, tokens and files that belong to the runtime.',
        fix: 'Execute code in a separate sandbox with no secrets, then return only its output.',
      },
      {
        title: 'A writable root filesystem',
        problem: 'Code can drop a binary or change a config file that survives into the next tool call.',
        fix: 'Use a read-only root filesystem, a small writable temp directory, a non-root user and no extra capabilities.',
      },
      {
        title: 'Open network access',
        problem: 'Code can send data out or reach internal services such as the metadata endpoint.',
        fix: 'Block outbound traffic by default and allow only the hosts a tool needs.',
      },
    ],
    providers: {
      aws: { service: 'Fargate tasks, or Lambda', note: 'Both run each workload in its own microVM. Pair with a restricted task role.' },
      gcp: { service: 'Cloud Run, or GKE Sandbox (gVisor)', note: 'gVisor adds a user-space kernel between the code and the host.' },
      azure: { service: 'Container Apps dynamic sessions', note: 'Short-lived sandboxes for running untrusted code.' },
      self: { service: 'gVisor, Kata Containers or Firecracker', note: 'Strong isolation, but you run the runtime and keep it patched.' },
    },
  },
  {
    id: 'memory',
    portable: 'PostgreSQL with pgvector and Redis are standard open-source services available on every platform.',
    pitfalls: [
      {
        title: 'Context grows without limit',
        problem: 'Every turn is appended to the prompt until it passes the model window and the request fails or silently loses its start.',
        fix: 'Summarise old turns into vector memory and retrieve only the few that matter.',
      },
      {
        title: 'Memory lost on restart',
        problem: 'Ephemeral storage is fine for a demo, but a restart erases what the agent learned.',
        fix: 'Store durable memory in PostgreSQL with pgvector, and keep Redis for short-lived session state.',
      },
      {
        title: 'One user sees another\'s memories',
        problem: 'A shared vector table with no owner column lets retrieval return another person\'s data.',
        fix: 'Store a tenant or user id with every row and filter on it inside the query.',
      },
    ],
    providers: {
      aws: { service: 'RDS or Aurora PostgreSQL, ElastiCache', note: 'pgvector is available as an extension on PostgreSQL.' },
      gcp: { service: 'Cloud SQL or AlloyDB, Memorystore', note: 'pgvector is supported on PostgreSQL based services.' },
      azure: { service: 'Database for PostgreSQL, Cache for Redis', note: 'Enable the vector extension on the server.' },
      self: { service: 'PostgreSQL with pgvector, Redis', note: 'The same images you use locally. You run backups and upgrades.' },
    },
  },
  {
    id: 'telemetry',
    portable: 'OpenTelemetry is vendor-neutral: change the exporter, not the instrumentation.',
    pitfalls: [
      {
        title: 'Only the final answer is logged',
        problem: 'When a run goes wrong you cannot tell which tool call, guardrail or plan step caused it.',
        fix: 'Emit one span per step, with the run id on every span, and keep the attributes small.',
      },
      {
        title: 'Prompts and personal data in traces',
        problem: 'Full prompts in span attributes copy user data into a system with weaker access controls.',
        fix: 'Record sizes, ids and hashes by default, and redact or sample content deliberately.',
      },
      {
        title: 'Telemetry blocks the agent',
        problem: 'A slow or down collector makes every run wait on exports.',
        fix: 'Export in batches in the background with a short timeout, and drop spans rather than stall.',
      },
    ],
    providers: {
      aws: { service: 'CloudWatch and X-Ray via an OTel collector', note: 'Use the AWS distribution of the collector or an OTLP endpoint.' },
      gcp: { service: 'Cloud Trace and Cloud Monitoring', note: 'Send OTLP through a collector with the Google exporter.' },
      azure: { service: 'Azure Monitor and Application Insights', note: 'OpenTelemetry exporters are available for Azure Monitor.' },
      self: { service: 'OTel Collector, Jaeger or Tempo, Grafana', note: 'Everything open source. You run storage and retention.' },
    },
  },
];
