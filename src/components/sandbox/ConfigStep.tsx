import { OptionCard } from '@/components/sandbox/OptionCard';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  ARCHETYPES,
  ARCHETYPE_INFO,
  LOOP_OPTIONS,
  TIMEOUT_OPTIONS_MS,
  formatSeconds,
  type SandboxConfig,
} from '@/lib/sandboxConfig';

interface Props {
  config: SandboxConfig;
  onChange: (patch: Partial<SandboxConfig>) => void;
}

/** Numbers outside the preset list (from an older save) still show as a choice. */
function withCurrent(options: readonly number[], current: number): number[] {
  return options.includes(current) ? [...options] : [...options, current].sort((a, b) => a - b);
}

export function ConfigStep({ config, onChange }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-semibold">Archetype</legend>
        <div role="radiogroup" aria-label="Archetype" className="grid gap-3 md:grid-cols-3">
          {ARCHETYPES.map((id) => (
            <OptionCard
              key={id}
              selected={config.archetype === id}
              title={ARCHETYPE_INFO[id].label}
              description={ARCHETYPE_INFO[id].description}
              onSelect={() => onChange({ archetype: id, ...ARCHETYPE_INFO[id].preset })}
            />
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Picking an archetype fills in sensible loop, timeout and tool settings. You can change them afterwards.
        </p>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="max-loops">Loop limit</Label>
          <Select value={String(config.maxLoops)} onValueChange={(value) => onChange({ maxLoops: Number(value) })}>
            <SelectTrigger id="max-loops" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {withCurrent(LOOP_OPTIONS, config.maxLoops).map((value) => (
                <SelectItem key={value} value={String(value)}>
                  {value} loops
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">The most tool-and-think rounds one run may take.</p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="timeout">Timeout</Label>
          <Select value={String(config.timeoutMs)} onValueChange={(value) => onChange({ timeoutMs: Number(value) })}>
            <SelectTrigger id="timeout" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {withCurrent(TIMEOUT_OPTIONS_MS, config.timeoutMs).map((value) => (
                <SelectItem key={value} value={String(value)}>
                  {formatSeconds(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">How long one run may take before it is cancelled.</p>
        </div>
      </div>
    </div>
  );
}
