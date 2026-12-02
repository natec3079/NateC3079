import { requireUser } from "@/lib/session";
import { chooseRole } from "./actions";
import { Card, primaryButton } from "@/components/ui";

export default async function OnboardingPage() {
  await requireUser();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-bold">Who are you?</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="I'm a chef or buyer">
          <p className="mb-4 text-sm text-bark/70">Paste a prep list and see who can supply it this week.</p>
          <form action={chooseRole}>
            <input type="hidden" name="role" value="CHEF" />
            <button type="submit" className={primaryButton}>
              Continue as chef
            </button>
          </form>
        </Card>
        <Card title="I'm a farm or food hub">
          <p className="mb-4 text-sm text-bark/70">Post your weekly availability for Baltimore-area restaurants.</p>
          <form action={chooseRole}>
            <input type="hidden" name="role" value="SUPPLIER" />
            <button type="submit" className={primaryButton}>
              Continue as supplier
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
