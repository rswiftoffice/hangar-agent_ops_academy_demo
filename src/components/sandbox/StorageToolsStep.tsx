import { OptionCard } from '@/components/sandbox/OptionCard';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  ISOLATIONS,
  ISOLATION_LABEL,
  STORAGES,
  STORAGE_LABEL,
  TOOL_IDS,
  TOOL_LABEL,
  type SandboxConfig,
  type ToolId,
} from '@/lib/sandboxConfig';

const STORAGE_HELP = {
  ephemeral: 'Memory lives in the agent container. Simple, but lost on every restart.',
  pgvector: 'PostgreSQL with pgvector (plus Redis for fast state) keeps memory across restarts.',
} as const;

const ISOLATION_HELP = {
  direct: 'Tools run inside the agent container. Fast, but model-written code can reach its secrets.',
  sandboxed: 'Tools run in a separate sandbox with no secrets and no outbound network.',
} as const;

const TOOL_HELP: Record<ToolId, string> = {
  search: 'Searches documents or the web through the MCP gateway.',
  db_query: 'Runs read-only database queries.',
  code_exec: 'Runs code the model wrote. The riskiest tool.',
};

interface Props {
  config: SandboxConfig;
  onChange: (patch: Partial<SandboxConfig>) => void;
}

export function StorageToolsStep({ config, onChange }: Props) {
  function setTool(tool: ToolId, enabled: boolean) {
    const tools = TOOL_IDS.filter((id) => (id === tool ? enabled : config.tools.includes(id)));
    onChange({ tools });
  }

  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-semibold">Memory</legend>
        <div role="radiogroup" aria-label="Memory" className="grid gap-3 md:grid-cols-2">
          {STORAGES.map((id) => (
            <OptionCard
              key={id}
              selected={config.storage === id}
              title={STORAGE_LABEL[id]}
              description={STORAGE_HELP[id]}
              onSelect={() => onChange({ storage: id })}
            />
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-semibold">Tool isolation</legend>
        <div role="radiogroup" aria-label="Tool isolation" className="grid gap-3 md:grid-cols-2">
          {ISOLATIONS.map((id) => (
            <OptionCard
              key={id}
              selected={config.isolation === id}
              title={ISOLATION_LABEL[id]}
              description={ISOLATION_HELP[id]}
              onSelect={() => onChange({ isolation: id })}
            />
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-semibold">MCP tools</legend>
        <ul className="grid gap-3 md:grid-cols-3">
          {TOOL_IDS.map((tool) => (
            <li key={tool} className="flex items-start justify-between gap-3 rounded-xl border bg-card p-4">
              <div className="flex min-w-0 flex-col gap-1">
                <Label htmlFor={`tool-${tool}`} className="text-sm font-medium">
                  {TOOL_LABEL[tool]}
                </Label>
                <span className="text-sm text-muted-foreground">{TOOL_HELP[tool]}</span>
              </div>
              <Switch
                id={`tool-${tool}`}
                checked={config.tools.includes(tool)}
                onCheckedChange={(checked) => setTool(tool, checked)}
              />
            </li>
          ))}
        </ul>
      </fieldset>
    </div>
  );
}
