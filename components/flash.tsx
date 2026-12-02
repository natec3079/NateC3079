import { Notice } from "@/components/ui";

/** Shows ?ok= / ?error= messages set by server actions that redirect back. */
export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (error) return <Notice tone="error">{error}</Notice>;
  if (ok) return <Notice tone="ok">{ok}</Notice>;
  return null;
}
