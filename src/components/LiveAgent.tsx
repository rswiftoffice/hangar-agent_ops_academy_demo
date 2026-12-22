// The deployed agent: a test chat beside its latest trace (tabs on a phone).
import { useEffect, useRef, useState } from 'react';
import { ActivityIcon } from 'lucide-react';

import { TestChat, type ChatMessage } from '@/components/TestChat';
import { TraceWaterfall } from '@/components/TraceWaterfall';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { SandboxConfig } from '@/lib/sandboxConfig';
import { SUGGESTED_PROMPTS, simulateRun, type RunResult } from '@/lib/simulation';

const REPLY_DELAY_MS = 900;

function TracePanel({ run }: { run: RunResult | null }) {
  if (!run) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <ActivityIcon className="size-4" aria-hidden="true" />
        Send a message and its trace appears here.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="truncate font-mono text-xs text-muted-foreground" title={run.id}>
        {run.id}
      </p>
      <TraceWaterfall key={run.id + run.prompt} spans={run.spans} totalMs={run.totalMs} />
    </div>
  );
}

export function LiveAgent({ config }: { config: SandboxConfig }) {
  const wide = useMediaQuery('(min-width: 1024px)');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const [latest, setLatest] = useState<RunResult | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(1);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function send(prompt: string) {
    if (typing) return;
    setMessages((prev) => [...prev, { id: nextId.current++, role: 'user', text: prompt }]);
    setTyping(true);
    timer.current = setTimeout(() => {
      const run = simulateRun(config, prompt);
      setMessages((prev) => [...prev, { id: nextId.current++, role: 'agent', text: run.reply, run }]);
      setLatest(run);
      setTyping(false);
    }, REPLY_DELAY_MS);
  }

  const chat = <TestChat messages={messages} typing={typing} suggestions={SUGGESTED_PROMPTS[config.archetype]} onSend={send} />;

  if (!wide) {
    return (
      <Tabs defaultValue="chat">
        <TabsList className="w-full">
          <TabsTrigger value="chat">Chat</TabsTrigger>
          <TabsTrigger value="trace">Trace</TabsTrigger>
        </TabsList>
        <TabsContent value="chat">{chat}</TabsContent>
        <TabsContent value="trace">
          <TracePanel run={latest} />
        </TabsContent>
      </Tabs>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Test chat</CardTitle>
        </CardHeader>
        <CardContent>{chat}</CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Trace</CardTitle>
        </CardHeader>
        <CardContent>
          <TracePanel run={latest} />
        </CardContent>
      </Card>
    </div>
  );
}
