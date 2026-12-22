// Adapted from shadcn/ui (https://ui.shadcn.com, new-york style), MIT License,
// Copyright (c) 2023 shadcn. Hangar platform file: rewritten on every change,
// never edit it. Hangar tokens only, no `dark:` classes (dark comes from the theme).
import * as React from 'react';

import { cn } from '@/lib/utils';

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="skeleton" className={cn('animate-pulse rounded-md bg-accent', className)} {...props} />;
}

export { Skeleton };
