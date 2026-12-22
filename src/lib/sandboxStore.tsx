// The sandbox choices, shared by every screen and remembered in this browser.
// The Chaos Lab and the Export Center read the same config the sandbox edits.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { z } from 'zod';

import { DEFAULT_CONFIG, SandboxConfigSchema, type SandboxConfig } from '@/lib/sandboxConfig';

const STORAGE_KEY = 'agentops-academy.sandbox.v1';

const StoredState = z.object({
  config: SandboxConfigSchema,
  customised: z.boolean(),
  deployedKey: z.string().nullable(),
});
type StoredState = z.infer<typeof StoredState>;

const INITIAL: StoredState = { config: DEFAULT_CONFIG, customised: false, deployedKey: null };

function configKey(config: SandboxConfig): string {
  return JSON.stringify(config);
}

function load(): StoredState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL;
    const parsed = StoredState.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : INITIAL;
  } catch {
    return INITIAL;
  }
}

interface SandboxContextValue {
  config: SandboxConfig;
  /** False until the learner changes something: the exports then show the default setup. */
  customised: boolean;
  /** The current settings are the ones that were last deployed successfully. */
  isDeployed: boolean;
  update: (patch: Partial<SandboxConfig>) => void;
  markDeployed: () => void;
  reset: () => void;
}

const SandboxContext = createContext<SandboxContextValue | null>(null);

export function SandboxProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoredState>(load);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage is blocked or full: the choices still work for this visit.
    }
  }, [state]);

  const update = useCallback((patch: Partial<SandboxConfig>) => {
    setState((prev) => ({ ...prev, config: { ...prev.config, ...patch }, customised: true }));
  }, []);
  const markDeployed = useCallback(() => {
    setState((prev) => ({ ...prev, deployedKey: configKey(prev.config) }));
  }, []);
  const reset = useCallback(() => setState(INITIAL), []);

  const value = useMemo<SandboxContextValue>(
    () => ({
      config: state.config,
      customised: state.customised,
      isDeployed: state.deployedKey === configKey(state.config),
      update,
      markDeployed,
      reset,
    }),
    [state, update, markDeployed, reset],
  );

  return <SandboxContext.Provider value={value}>{children}</SandboxContext.Provider>;
}

export function useSandbox(): SandboxContextValue {
  const value = useContext(SandboxContext);
  if (!value) throw new Error('useSandbox must be used inside SandboxProvider');
  return value;
}
