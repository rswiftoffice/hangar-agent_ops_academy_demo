import { useState } from 'react';
import { CheckIcon, CopyIcon, DownloadIcon } from 'lucide-react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

interface Props {
  code: string;
  fileName: string;
  /** Names the file for assistive technology, for example "docker-compose.yml". */
  label: string;
}

function download(fileName: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/yaml;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** A file shown as text that scrolls sideways, with Copy and Download. */
export function CodeBlock({ code, fileName, label }: Props) {
  const [copied, setCopied] = useState(false);
  const [copyBlocked, setCopyBlocked] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setCopyBlocked(false);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyBlocked(true);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
        <Button className="w-full sm:w-auto" onClick={() => void copy()}>
          {copied ? <CheckIcon /> : <CopyIcon />} {copied ? 'Copied' : `Copy ${fileName}`}
        </Button>
        <Button className="w-full sm:w-auto" variant="outline" onClick={() => download(fileName, code)}>
          <DownloadIcon /> Download
        </Button>
      </div>
      {copyBlocked ? (
        <Alert variant="warning">
          <AlertDescription>Your browser blocked copying. Select the text below by hand and copy it.</AlertDescription>
        </Alert>
      ) : null}
      <pre
        tabIndex={0}
        aria-label={label}
        className="max-h-[32rem] overflow-auto rounded-lg border bg-background p-4 font-mono text-xs leading-relaxed whitespace-pre focus-visible:outline-2 focus-visible:outline-ring"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}
