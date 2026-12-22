import { useState } from 'react';
import { ArrowLeftIcon, ArrowRightIcon, RocketIcon } from 'lucide-react';

import { StepBar } from '@/components/StepBar';
import { ConfigStep } from '@/components/sandbox/ConfigStep';
import { RolloutStep } from '@/components/sandbox/RolloutStep';
import { StorageToolsStep } from '@/components/sandbox/StorageToolsStep';
import { TargetStep } from '@/components/sandbox/TargetStep';
import { PageHeader } from '@/components/hangar/page-header';
import { Button } from '@/components/ui/button';
import { useSandbox } from '@/lib/sandboxStore';

const STEPS = ['Config', 'Storage and Tools', 'Target', 'Rollout and Chat'] as const;
const LAST_STEP = STEPS.length - 1;

export default function DeploymentSandboxPage() {
  const { config, update } = useSandbox();
  const [step, setStep] = useState(0);

  return (
    <>
      <PageHeader
        title="Deployment Sandbox"
        description="Build a simulated agent in four steps, deploy it and test it. Nothing here touches a real cloud."
        icon={RocketIcon}
      />
      <div className="flex flex-col gap-6 pb-24 md:pb-0">
        <StepBar steps={STEPS} current={step} onSelect={setStep} />
        <section aria-label={STEPS[step]}>
          {step === 0 ? <ConfigStep config={config} onChange={update} /> : null}
          {step === 1 ? <StorageToolsStep config={config} onChange={update} /> : null}
          {step === 2 ? <TargetStep config={config} onChange={update} /> : null}
          {step === 3 ? <RolloutStep onFix={setStep} /> : null}
        </section>
        <div className="fixed inset-x-0 bottom-0 z-30 flex justify-between gap-3 border-t bg-background p-3 md:static md:border-0 md:p-0">
          <Button variant="outline" size="lg" className="flex-1 md:flex-none" disabled={step === 0} onClick={() => setStep(step - 1)}>
            <ArrowLeftIcon /> Back
          </Button>
          {step < LAST_STEP ? (
            <Button size="lg" className="flex-1 md:flex-none" onClick={() => setStep(step + 1)}>
              Continue <ArrowRightIcon />
            </Button>
          ) : null}
        </div>
      </div>
    </>
  );
}
