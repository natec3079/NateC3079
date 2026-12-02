"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveSupplier, type ProfileState } from "./actions";
import { Notice, inputClass, labelClass, primaryButton } from "@/components/ui";
import { DayPicker } from "@/components/day-picker";

type Props = {
  defaults: {
    name: string;
    type: string;
    address: string;
    city: string;
    phone: string;
    certifications: string;
    photos: string;
    deliveryRadiusMi: number;
    minOrderUsd: number;
    deliveryDays: string[];
  };
  days: { value: string; label: string }[];
  isNew: boolean;
};

export function SupplierForm({ defaults, days, isNew }: Props) {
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
        <input id="certifications" name="certifications" placeholder="Organic, GAP Certified" defaultValue={defaults.certifications} className={inputClass} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className={labelClass} htmlFor="deliveryRadiusMi">Delivery radius (mi)</label>
          <input id="deliveryRadiusMi" name="deliveryRadiusMi" type="number" min="1" step="1" inputMode="numeric" defaultValue={defaults.deliveryRadiusMi} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="minOrderUsd">Minimum order (USD)</label>
          <input id="minOrderUsd" name="minOrderUsd" type="number" min="0" step="1" inputMode="numeric" defaultValue={defaults.minOrderUsd} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="phone">Phone (for text alerts)</label>
          <input id="phone" name="phone" type="tel" defaultValue={defaults.phone} className={inputClass} />
        </div>
      </div>
      <DayPicker legend="Delivery days" days={days} selected={defaults.deliveryDays} />
      <div>
        <label className={labelClass} htmlFor="photos">Photo links (one per line, https://)</label>
        <textarea id="photos" name="photos" rows={3} defaultValue={defaults.photos} className={inputClass} placeholder="https://…" />
        <p className="mt-1 text-xs text-bark/60">Photo uploads are coming later; for now paste links to photos you host.</p>
      </div>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && (
        <Notice tone="ok">
          Saved.{" "}
          {isNew && (
            <Link href="/supplier" className="font-semibold underline">
              Post this week’s availability →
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
