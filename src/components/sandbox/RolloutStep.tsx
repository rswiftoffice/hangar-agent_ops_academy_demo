import { useEffect, useState } from 'react';
import { RocketIcon } from 'lucide-react';
import { Link } from 'react-router';

import { LiveAgent } from '@/components/LiveAgent';
import { PipelineView } from '@/components/PipelineView';
import { EmptyState } from '@/components/hangar/empty-state';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useSandbox } from '@/lib/sandboxStore';
import { runDeployment, type PipelineStage } from '@/lib/simulation';

const STAGE_MS = 650;

interface Props {
  /** Jump back to a step to fix a setting. */
  onFix: (step: number) => void;
}

export function RolloutStep({ onFix }: Props) {
  const { config, isDeployed, markDeployed } = useSandbox();
  const [stages, setStages] = useState<PipelineStage[] | null>(null);
  const [revealed, setRevealed] = useState(0);

  const failedIndex = stages ? stages.findIndex((stage) => stage.status === 'failed') : -1;
  // After a failure the stages behind it are shown as skipped straight away.
  const shown = stages && failedIndex >= 0 && revealed > failedIndex ? stages.length : revealed;
  const finished = stages !== null && shown >= stages.length;
  const succeeded = finished && failedIndex < 0;

  useEffect(() => {
    if (!stages || finished) return;
    const timer = setTimeout(() => setRevealed((count) => count + 1), STAGE_MS);
    return () => clearTimeout(timer);
  }, [stages, revealed, finished]);

  useEffect(() => {
    if (succeeded) markDeployed();
  }, [succeeded, markDeployed]);

  function deploy() {
    setStages(runDeployment(config));
    setRevealed(0);
  }

  const inProgress = stages !== null && !finished;
  // Settings changed after a deploy mean the old rollout no longer describes this agent.
  const live = isDeployed && !inProgress;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <CardTitle>Rollout</CardTitle>
          {live ? <StatusBadge status="ok" label="Live" /> : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {stages === null && !live ? (
            <EmptyState
              title="Nothing running yet"
              description="Deploy your agent to try it."
              icon={RocketIcon}
              action={<Button onClick={deploy}>Deploy</Button>}
            />
          ) : null}
          {stages === null && live ? (
            <p className="text-sm text-muted-foreground">Your agent is deployed with these settings. Chat with it below.</p>
          ) : null}
          {stages !== null ? <PipelineView stages={stages} revealed={shown} onFix={onFix} onRedeploy={deploy} /> : null}
          {live ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={deploy}>
                Redeploy
              </Button>
              <Button asChild variant="outline">
                <Link to="/chaos">Break it in the Chaos Lab</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/export">Export the files</Link>
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
      {live ? <LiveAgent config={config} /> : null}
    </div>
  );
}
