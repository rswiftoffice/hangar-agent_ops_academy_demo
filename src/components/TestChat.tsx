import { useState, type FormEvent } from 'react';
import { SendIcon } from 'lucide-react';

import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { RunResult } from '@/lib/simulation';

export interface ChatMessage {
  id: number;
  role: 'user' | 'agent';
  text: string;
  run?: RunResult;
}

interface Props {
  messages: ChatMessage[];
  typing: boolean;
  suggestions: string[];
  onSend: (prompt: string) => void;
}

const MAX_PROMPT_CHARS = 200;

function TypingIndicator() {
  return (
    <div role="status" className="flex w-fit items-center gap-1 rounded-lg bg-muted px-3 py-2">
      <span className="sr-only">The agent is typing</span>
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          className="size-1.5 animate-pulse rounded-full bg-muted-foreground"
          style={{ animationDelay: `${dot * 150}ms` }}
        />
      ))}
    </div>
  );
}

export function TestChat({ messages, typing, suggestions, onSend }: Props) {
  const [draft, setDraft] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = draft.trim();
    if (!prompt || typing) return;
    onSend(prompt);
    setDraft('');
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex max-h-96 min-h-48 flex-col gap-2 overflow-y-auto rounded-lg border bg-background p-3" aria-live="polite">
        {messages.length === 0 && !typing ? (
          <p className="text-sm text-muted-foreground">Say hello to your agent, or pick a suggestion below.</p>
        ) : null}
        {messages.map((message) => (
          <div
            key={message.id}
            className={
              message.role === 'user'
                ? 'ml-auto max-w-[85%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground'
                : 'mr-auto flex max-w-[85%] flex-col gap-1 rounded-lg bg-muted px-3 py-2 text-sm'
            }
          >
            {message.run && message.run.status !== 'ok' ? <StatusBadge status="failed" label="Run failed" /> : null}
            <span>{message.text}</span>
            {message.run?.failureReason ? (
              <span className="text-xs text-muted-foreground">{message.run.failureReason}</span>
            ) : null}
          </div>
        ))}
        {typing ? <TypingIndicator /> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {suggestions.map((suggestion) => (
          <Button key={suggestion} type="button" variant="outline" size="sm" disabled={typing} onClick={() => onSend(suggestion)}>
            {suggestion}
          </Button>
        ))}
      </div>
      <form onSubmit={submit} className="flex flex-col gap-2">
        <Label htmlFor="chat-prompt">Message to the agent</Label>
        <div className="flex gap-2">
          <Input
            id="chat-prompt"
            value={draft}
            maxLength={MAX_PROMPT_CHARS}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask something…"
            autoComplete="off"
          />
          <Button type="submit" disabled={typing || draft.trim() === ''}>
            <SendIcon /> Send
          </Button>
        </div>
      </form>
    </div>
  );
}
