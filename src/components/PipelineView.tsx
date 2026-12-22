import { motion } from 'framer-motion';

import { StatusBadge, type Status } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import type { PipelineStage } from '@/lib/simulation';

interface Props {
  stages: PipelineStage[];
  /** How many stages have finished; the next one shows a spinner. */
  revealed: number;
  onFix: (step: number) => void;
  onRedeploy: () => void;
}

/** The rollout, one stage at a time: spinner while pending, then its result with a word and an icon. */
export function PipelineView({ stages, revealed, onFix, onRedeploy }: Props) {
  return (
    <ol className="flex flex-col gap-2" aria-label="Deployment pipeline" aria-live="polite">
      {stages.map((stage, index) => {
        if (index > revealed) return null;
        const running = index === revealed;
        const status: Status = running ? 'running' : stage.status;
        const failed = !running && stage.status === 'failed';
        return (
          <motion.li
            key={stage.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex flex-col gap-1 rounded-lg border p-3 ${failed ? 'border-destructive/40 bg-destructive-soft' : 'bg-card'}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">{stage.label}</span>
              <StatusBadge status={status} />
            </div>
            {running ? null : <p className="text-sm text-muted-foreground">{stage.detail}</p>}
            {failed ? (
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => onFix(stage.fixStep ?? 0)}>
                  Fix settings
                </Button>
                <Button size="sm" onClick={onRedeploy}>
                  Redeploy
                </Button>
              </div>
            ) : null}
          </motion.li>
        );
      })}
    </ol>
  );
}
