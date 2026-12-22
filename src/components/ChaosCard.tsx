import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { ChaosScenario } from '@/lib/chaos';

interface Props {
  scenario: ChaosScenario;
  active: boolean;
  safeguardOn: boolean;
  onToggleActive: (on: boolean) => void;
  onToggleSafeguard: (on: boolean) => void;
}

export function ChaosCard({ scenario, active, safeguardOn, onToggleActive, onToggleSafeguard }: Props) {
  const Icon = scenario.icon;
  return (
    <Card className={active ? 'border-primary' : undefined}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="size-5 text-primary" aria-hidden="true" />
          {scenario.title}
        </CardTitle>
        <CardDescription>{scenario.summary}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor={`failure-${scenario.id}`} className="text-sm font-medium">
            Trigger this failure
          </Label>
          <Switch id={`failure-${scenario.id}`} checked={active} onCheckedChange={onToggleActive} />
        </div>
        <div className="flex items-start justify-between gap-3 border-t pt-4">
          <div className="flex min-w-0 flex-col gap-1">
            <Label htmlFor={`safeguard-${scenario.id}`} className="text-sm font-medium">
              Safeguard: {scenario.safeguardLabel}
            </Label>
            <span className="text-xs text-muted-foreground">{scenario.safeguardHelp}</span>
          </div>
          <Switch id={`safeguard-${scenario.id}`} checked={safeguardOn} onCheckedChange={onToggleSafeguard} />
        </div>
      </CardContent>
    </Card>
  );
}
