// Hangar platform file: rewritten on every change, never edit it.
// Build the app's own components under src/components/ instead.
import { Badge } from '@/components/ui/badge';

/** The tag on rows seeded as sample data, so nobody takes them for real records. */
export function SampleBadge({ label = 'Sample' }: { label?: string }) {
  return <Badge variant="muted">{label}</Badge>;
}
