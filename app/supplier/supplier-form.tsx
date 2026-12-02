"use client";

import { useActionState } from "react";
import { saveSupplier, type ProfileState } from "./actions";
import { Notice } from "@/components/ui";

type Props = {
  defaults: {
    name: string;
    type: string;
    address: string;
    city: string;
    phone: string;
    certifications: string;
    deliveryRadiusMi: number;
    minOrderUsd: number;
    deliveryDays: string[];
  };
  days: { value: string; label: string }[];
  labelClass: string;
  inputClass: string;
  buttonClass: string;
};

export function SupplierForm({ defaults, days, labelClass, inputClass, buttonClass }: Props) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveSupplier, {});
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className={labelClass} htmlFor="name">Farm or hub name</label>
        <input id="name" name="name" required defaultValue={defaults.name} className={inputClass} />
      </div>
      <div>
        <label className={labelClass} htmlFor="type">Type</label>
        <select id="type" name="type" defaultValue={defaults.type} className={inputClass}>
          <option value="FARM">Farm (I grow it)</option>
          <option value="FOOD_HUB">Food hub (I aggregate)</option>
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="address">Street address</label>
          <input id="address" name="address" required defaultValue={defaults.address} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="city">City</label>
          <input id="city" name="city" required defaultValue={defaults.city} className={inputClass} />
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor="certifications">Certifications (comma separated)</label>
        <input
          id="certifications"
          name="certifications"
          placeholder="Organic, GAP Certified"
          defaultValue={defaults.certifications}
          className={inputClass}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className={labelClass} htmlFor="deliveryRadiusMi">Delivery radius (mi)</label>
          <input id="deliveryRadiusMi" name="deliveryRadiusMi" type="number" min="1" step="1" defaultValue={defaults.deliveryRadiusMi} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="minOrderUsd">Minimum order (USD)</label>
          <input id="minOrderUsd" name="minOrderUsd" type="number" min="0" step="1" defaultValue={defaults.minOrderUsd} className={inputClass} />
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
