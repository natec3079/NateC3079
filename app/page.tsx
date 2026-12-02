import Link from "next/link";
import { primaryButton } from "@/components/ui";
import { SproutMark } from "@/components/logo";

export default function Home() {
  return (
    <div className="mx-auto max-w-2xl space-y-8 py-8 text-center">
      <SproutMark size={72} className="mx-auto" />
      <h1 className="text-4xl font-bold leading-tight sm:text-5xl">
        Paste your prep list.
        <br />
        <span className="text-leaf">See who can supply it this week.</span>
      </h1>
      <p className="text-lg text-bark/80">
        Rootlist connects Baltimore-area chefs with the farms and food hubs that have produce, eggs, and herbs
        available right now, with price, distance, and harvest date for every item.
      </p>
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        <Link href="/sign-in" className={primaryButton}>
          Get started
        </Link>
      </div>
      <p className="text-sm text-bark/60">Demo data only during the MVP. Suppliers join by signing up.</p>
    </div>
  );
}
