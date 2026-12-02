"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addListing, copyPreviousWeek, importCsv, type ActionState } from "./listing-actions";
import { Notice, inputClass, labelClass, primaryButton, secondaryButton } from "@/components/ui";

type CatalogOption = { name: string; baseUnit: string; units: string[] };

const UNIT_NAMES: Record<string, string> = {
  LB: "lb", OZ: "oz", KG: "kg", G: "g", EACH: "each", DOZEN: "dozen", BUNCH: "bunch", CASE: "case", QUART: "quart",
};

export function QuickAdd({ catalog, week, days, defaultDay }: {
  catalog: CatalogOption[];
  week: string;
  days: { value: string; label: string }[];
  defaultDay: string;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(addListing, {});
  const formRef = useRef<HTMLFormElement>(null);
  const itemRef = useRef<HTMLInputElement>(null);
  const [units, setUnits] = useState<string[]>(Object.keys(UNIT_NAMES));
  const [unit, setUnit] = useState("LB");

  // After a successful add, clear the row and jump back to the item field for the next one.
  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      setUnits(Object.keys(UNIT_NAMES));
      setUnit("LB");
      itemRef.current?.focus();
    }
  }, [state]);

  function onItemChange(value: string) {
    const hit = catalog.find((c) => c.name.toLowerCase() === value.trim().toLowerCase());
    if (hit) {
      setUnits(hit.units);
      setUnit(hit.baseUnit);
    }
  }

  return (
    <form ref={formRef} action={action} className="space-y-3">
      <input type="hidden" name="week" value={week} />
      <div>
        <label className={labelClass} htmlFor="item">Item</label>
        <input
          ref={itemRef}
          id="item"
          name="item"
          list="catalog-items"
          required
          autoComplete="off"
          placeholder="Start typing: kale, roma tomato…"
          onChange={(e) => onItemChange(e.target.value)}
          className={inputClass}
        />
        <datalist id="catalog-items">
          {catalog.map((c) => (
            <option key={c.name} value={c.name} />
          ))}
        </datalist>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <label className={labelClass} htmlFor="quantity">Amount</label>
          <input id="quantity" name="quantity" required inputMode="decimal" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="unit">Unit</label>
          <select id="unit" name="unit" value={unit} onChange={(e) => setUnit(e.target.value)} className={inputClass}>
            {units.map((u) => (
              <option key={u} value={u}>{UNIT_NAMES[u]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="price">Price per unit ($)</label>
          <input id="price" name="price" required inputMode="decimal" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="ready">Ready</label>
          <select id="ready" name="ready" defaultValue={defaultDay} className={inputClass}>
            {days.map((d) => (
              <option key={d.value} value={d.value}>{d.label}</option>
            ))}
          </select>
        </div>
      </div>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Adding…" : "Add item"}
      </button>
    </form>
  );
}

export function CopyWeek({ week, label }: { week: string; label: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(copyPreviousWeek, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="week" value={week} />
      <button type="submit" disabled={pending} className={`${secondaryButton} w-full sm:w-auto`}>
        {pending ? "Copying…" : label}
      </button>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
    </form>
  );
}

export function CsvImport({ week }: { week: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(importCsv, {});
  const [text, setText] = useState("");
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="week" value={week} />
      <p className="text-sm text-bark/70">
        Columns: <code>item, quantity, unit, price, ready</code> (ready is a day like Tue). Optional: variety, notes, photo.
      </p>
      <input
        type="file"
        accept=".csv,text/csv"
        aria-label="CSV file"
        className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-sand file:bg-white file:px-3"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) setText(await file.text());
        }}
      />
      <textarea
        name="csv"
        rows={5}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"item,quantity,unit,price,ready\nkale,20,lb,3.25,Tue\ncilantro,15,bunch,2,Wed"}
        className={`${inputClass} font-mono text-sm`}
      />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
      {!!state.rowErrors?.length && (
        <Notice tone="error">
          <ul className="list-disc pl-5">
            {state.rowErrors.slice(0, 20).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Notice>
      )}
      <button type="submit" disabled={pending || !text.trim()} className={secondaryButton}>
        {pending ? "Importing…" : "Import CSV"}
      </button>
    </form>
  );
}
