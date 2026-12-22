import { OptionCard } from '@/components/sandbox/OptionCard';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { TARGETS, TARGET_LABEL, type SandboxConfig } from '@/lib/sandboxConfig';

const TARGET_HELP = {
  compose: 'One host, one file. Good for a laptop, a single server or a first trial.',
  k8s: 'Deployments, probes and network policies for a cluster on any provider.',
  serverless: 'A container that scales to zero. You export the Kubernetes file, which fits Knative and similar services.',
} as const;

interface Props {
  config: SandboxConfig;
  onChange: (patch: Partial<SandboxConfig>) => void;
}

export function TargetStep({ config, onChange }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-semibold">Where will it run?</legend>
        <div role="radiogroup" aria-label="Deployment target" className="grid gap-3 md:grid-cols-3">
          {TARGETS.map((id) => (
            <OptionCard
              key={id}
              selected={config.target === id}
              title={TARGET_LABEL[id]}
              description={TARGET_HELP[id]}
              onSelect={() => onChange({ target: id })}
            />
          ))}
        </div>
      </fieldset>
      {config.target === 'serverless' ? (
        <Alert variant="info">
          <AlertDescription>
            The Export Center opens the Kubernetes tab for this target, with a note on adapting it to your provider.
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
