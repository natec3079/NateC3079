"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveRestaurant, type ProfileState } from "./actions";
import { Notice, inputClass, labelClass, primaryButton } from "@/components/ui";
import { DayPicker } from "@/components/day-picker";

type Props = {
  defaults: {
    name: string;
    address: string;
    city: string;
    zip: string;
    phone: string;
    deliveryDays: string[];
    digestOptIn: boolean;
  };
  days: { value: string; label: string }[];
  isNew: boolean;
};

export function ProfileForm({ defaults, days, isNew }: Props) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveRestaurant, {});
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className={labelClass} htmlFor="name">Restaurant name</label>
        <input id="name" name="name" required defaultValue={defaults.name} className={inputClass} />
      </div>
      <div>
        <label className={labelClass} htmlFor="address">Street address</label>
        <input id="address" name="address" required autoComplete="street-address" defaultValue={defaults.address} className={inputClass} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className={labelClass} htmlFor="city">City</label>
          <input id="city" name="city" required defaultValue={defaults.city} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="zip">ZIP</label>
          <input id="zip" name="zip" inputMode="numeric" autoComplete="postal-code" defaultValue={defaults.zip} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="phone">Phone</label>
          <input id="phone" name="phone" type="tel" defaultValue={defaults.phone} className={inputClass} />
        </div>
      </div>
      <DayPicker legend="Days you can receive deliveries" days={days} selected={defaults.deliveryDays} />
      <label id="digest" className="flex min-h-12 items-center gap-3 text-base">
        <input type="checkbox" name="digestOptIn" defaultChecked={defaults.digestOptIn} className="h-5 w-5 accent-leaf" />
        Email me each Monday with what’s in season and available near me
      </label>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && (
        <Notice tone="ok">
          Saved.{" "}
          {isNew && (
            <Link href="/chef" className="font-semibold underline">
              Paste your first prep list →
            </Link>
          )}
        </Notice>
      )}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
