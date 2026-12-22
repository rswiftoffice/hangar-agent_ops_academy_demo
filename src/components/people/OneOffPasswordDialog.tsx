import { useState } from 'react';
import { CheckIcon, CopyIcon } from 'lucide-react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { OneOffPassword } from '@shared/users';

interface Props {
  result: OneOffPassword | null;
  onClose: () => void;
}

/** Shows a one-off password once. The server keeps only its hash, so it cannot be shown again. */
export function OneOffPasswordDialog({ result, onClose }: Props) {
  const [copied, setCopied] = useState(false);
  const [copyBlocked, setCopyBlocked] = useState(false);

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.password);
      setCopied(true);
      setCopyBlocked(false);
    } catch {
      setCopyBlocked(true);
    }
  }

  function close() {
    setCopied(false);
    setCopyBlocked(false);
    onClose();
  }

  return (
    <Dialog open={result !== null} onOpenChange={(open) => (open ? undefined : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>One-off password for {result?.user.username}</DialogTitle>
          <DialogDescription>
            Give this to the learner now. It is shown only once, and they must choose their own password when they first
            sign in.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 select-all overflow-x-auto whitespace-nowrap rounded-md border bg-muted px-3 py-2 font-mono text-sm">
            {result?.password}
          </code>
          <Button type="button" variant="outline" onClick={() => void copy()}>
            {copied ? <CheckIcon /> : <CopyIcon />} {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
        {copyBlocked ? (
          <Alert variant="warning">
            <AlertDescription>Your browser blocked copying. Select the password above and copy it by hand.</AlertDescription>
          </Alert>
        ) : null}
        <DialogFooter>
          <Button onClick={close}>I have passed it on</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
