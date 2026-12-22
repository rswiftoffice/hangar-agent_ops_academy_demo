import { useMemo, useState } from 'react';
import { PackageIcon, PencilIcon } from 'lucide-react';
import { Link } from 'react-router';

import { CodeBlock } from '@/components/CodeBlock';
import { ErrorState } from '@/components/hangar/data-states';
import { PageHeader } from '@/components/hangar/page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { generateFiles, targetNote, type GeneratedFiles } from '@/lib/generators';
import { useSandbox } from '@/lib/sandboxStore';
import { archetypeLabel } from '@/lib/simulation';
import { ISOLATION_LABEL, STORAGE_LABEL, TARGET_LABEL, TOOL_LABEL, type SandboxConfig } from '@/lib/sandboxConfig';

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{value}</dd>
    </div>
  );
}

function Summary({ config }: { config: SandboxConfig }) {
  return (
    <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5">
      <SummaryItem label="Archetype" value={archetypeLabel(config.archetype)} />
      <SummaryItem label="Memory" value={STORAGE_LABEL[config.storage]} />
      <SummaryItem label="Isolation" value={ISOLATION_LABEL[config.isolation]} />
      <SummaryItem label="Tools" value={config.tools.map((tool) => TOOL_LABEL[tool]).join(', ') || 'None'} />
      <SummaryItem label="Target" value={TARGET_LABEL[config.target]} />
    </dl>
  );
}

export default function ExportCenterPage() {
  const { config, customised } = useSandbox();
  const [tab, setTab] = useState<'compose' | 'kubernetes'>(config.target === 'compose' ? 'compose' : 'kubernetes');
  const [attempt, setAttempt] = useState(0);

  const generated = useMemo<{ files: GeneratedFiles; error: null } | { files: null; error: Error }>(() => {
    try {
      return { files: generateFiles(config), error: null };
    } catch (error) {
      return { files: null, error: error instanceof Error ? error : new Error('The files could not be generated.') };
    }
    // `attempt` lets Try again run the generator once more.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, attempt]);
  const note = targetNote(config);

  return (
    <>
      <PageHeader
        title="Export Center"
        description="Copy deployment files that match the choices you made in the sandbox."
        icon={PackageIcon}
      />
      {!customised ? (
        <Alert variant="info">
          <AlertTitle>Showing the default setup</AlertTitle>
          <AlertDescription>
            <p>You have not changed any sandbox choices yet, so these files describe the default agent.</p>
            <Button asChild size="sm" className="mt-3">
              <Link to="/sandbox">Configure your own agent</Link>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <CardTitle>Your choices</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link to="/sandbox">
              <PencilIcon /> Edit
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          <Summary config={config} />
        </CardContent>
      </Card>
      {generated.error ? (
        <ErrorState error={generated.error} title="The files could not be generated" onRetry={() => setAttempt((n) => n + 1)} />
      ) : (
        <Tabs value={tab} onValueChange={(value) => setTab(value as 'compose' | 'kubernetes')}>
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="compose" className="flex-1 sm:flex-none">
              Docker Compose
            </TabsTrigger>
            <TabsTrigger value="kubernetes" className="flex-1 sm:flex-none">
              Kubernetes
            </TabsTrigger>
          </TabsList>
          <TabsContent value="compose" className="mt-3">
            <CodeBlock code={generated.files.compose} fileName="docker-compose.yml" label="docker-compose.yml" />
          </TabsContent>
          <TabsContent value="kubernetes" className="mt-3 flex flex-col gap-3">
            {note ? (
              <Alert variant="info">
                <AlertDescription>{note}</AlertDescription>
              </Alert>
            ) : null}
            <CodeBlock code={generated.files.kubernetes} fileName="deployment.yaml" label="deployment.yaml" />
          </TabsContent>
        </Tabs>
      )}
      <p className="text-xs text-muted-foreground">
        <Badge variant="muted">Check first</Badge> These files are a starting point. Check them against your own cluster and
        security rules before you use them. Secrets are read from variables or a Kubernetes Secret; none are written in the files.
      </p>
    </>
  );
}
