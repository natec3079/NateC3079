import { Notice } from "@/components/ui";

export default function CheckEmailPage() {
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-3xl font-bold">Check your email</h1>
      <Notice tone="ok">A sign-in link is on its way. Open it on this device to continue.</Notice>
      <p className="text-sm text-bark/70">The link expires in 15 minutes.</p>
    </div>
  );
}
