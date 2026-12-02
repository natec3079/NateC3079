"use client";

import { useActionState } from "react";
import { saveRestaurant, type ProfileState } from "./actions";
import { Notice } from "@/components/ui";

type Props = {
  defaults: { name: string; address: string; zip: string; phone: string; deliveryDays: string[] };
  days: { value: string; label: string }[];
  labelClass: string;
  inputClass: string;
  buttonClass: string;
};

export function ProfileForm({ defaults, days, labelClass, inputClass, buttonClass }: Props) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveRestaurant, {});
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className={labelClass} htmlFor="name">Restaurant name</label>
        <input id="name" name="name" required defaultValue={defaults.name} className={inputClass} />
      </div>
      <div>
        <label className={labelClass} htmlFor="address">Street address (Baltimore)</label>
        <input id="address" name="address" required defaultValue={defaults.address} className={inputClass} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="zip">ZIP</label>
          <input id="zip" name="zip" inputMode="numeric" defaultValue={defaults.zip} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="phone">Phone</label>
          <input id="phone" name="phone" type="tel" defaultValue={defaults.phone} className={inputClass} />
        </div>
      </div>
      <fieldset>
        <legend className={labelClass}>Delivery days</legend>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {days.map((d) => (
            <label
              key={d.value}
              className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-sand bg-white text-base has-[:checked]:border-leaf has-[:checked]:bg-leaf/10"
            >
              <input
                type="checkbox"
                name="deliveryDays"
                value={d.value}
                defaultChecked={defaults.deliveryDays.includes(d.value)}
                className="sr-only"
              />
              {d.label}
            </label>
          ))}
        </div>
      </fieldset>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="ok">Saved.</Notice>}
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
