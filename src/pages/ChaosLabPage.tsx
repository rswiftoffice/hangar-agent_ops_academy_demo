import { useMemo, useState } from 'react';
import { FlaskConicalIcon, ShieldCheckIcon } from 'lucide-react';
import { Link } from 'react-router';

import { ChaosCard } from '@/components/ChaosCard';
import { IncidentTimeline } from '@/components/IncidentTimeline';
import { EmptyState } from '@/components/hangar/empty-state';
import { PageHeader } from '@/components/hangar/page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CHAOS_SCENARIOS, simulateIncident, type ChaosId, type Incident } from '@/lib/chaos';
import { archetypeLabel } from '@/lib/simulation';
import { useSandbox } from '@/lib/sandboxStore';

const NO_SAFEGUARDS: Record<ChaosId, boolean> = { loop: false, escape: false, overflow: false };

type Run = { incident: Incident; error: null } | { incident: null; error: string };

export default function ChaosLabPage() {
  const { config, isDeployed } = useSandbox();
  const [active, setActive] = useState<ChaosId | null>(null);
  const [safeguards, setSafeguards] = useState(NO_SAFEGUARDS);
  const [attempt, setAttempt] = useState(0);

  const run = useMemo<Run | null>(() => {
    if (!active) return null;
    try {
      return { incident: simulateIncident(active, safeguards[active], config), error: null };
    } catch {
      return { incident: null, error: 'The failure could not be started with these settings.' };
    }
    // `attempt` re-runs the simulation when the learner presses Try again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, safeguards, config, attempt]);

  function reset() {
    setActive(null);
    setSafeguards(NO_SAFEGUARDS);
    setAttempt((count) => count + 1);
  }

  return (
    <>
      <PageHeader
        title="Chaos Lab"
        description="Trigger a failure on your agent and see which safeguard stops it."
        icon={FlaskConicalIcon}
        actions={
          <Button variant="outline" onClick={reset} disabled={active === null && !Object.values(safeguards).some(Boolean)}>
            Reset the lab
          </Button>
        }
      />
      {!isDeployed ? (
        <Alert variant="info">
          <AlertTitle>Using your current sandbox settings</AlertTitle>
          <AlertDescription>
            {archetypeLabel(config.archetype)} agent, {config.maxLoops} loops, {config.isolation} tools, {config.storage}{' '}
            memory. You have not deployed it yet, so this is a dry run.{' '}
            <Link to="/sandbox" className="font-medium underline underline-offset-4">
              Open the sandbox
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-4 md:grid-cols-3">
        {CHAOS_SCENARIOS.map((scenario) => (
          <ChaosCard
            key={scenario.id}
            scenario={scenario}
            active={active === scenario.id}
            safeguardOn={safeguards[scenario.id]}
            onToggleActive={(on) => setActive(on ? scenario.id : active === scenario.id ? null : active)}
            onToggleSafeguard={(on) => setSafeguards((prev) => ({ ...prev, [scenario.id]: on }))}
          />
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Incident</CardTitle>
        </CardHeader>
        <CardContent>
          {run === null ? (
            <EmptyState
              icon={ShieldCheckIcon}
              title="Everything is calm"
              description="Switch on a failure to see what it does."
            />
          ) : run.error !== null ? (
            <Alert variant="destructive">
              <AlertTitle>The run could not start</AlertTitle>
              <AlertDescription>
                <p>{run.error}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={reset}>
                    Reset the lab
                  </Button>
                  <Button size="sm" onClick={() => setAttempt((count) => count + 1)}>
                    Try again
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          ) : (
            <IncidentTimeline key={`${active}-${safeguards[active as ChaosId]}-${attempt}`} incident={run.incident} />
          )}
        </CardContent>
      </Card>
    </>
  );
}
