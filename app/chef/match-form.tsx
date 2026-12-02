"use client";

import { useActionState, useState } from "react";
import { matchList, type MatchState } from "./actions";
import { Notice, inputClass, labelClass, primaryButton } from "@/components/ui";

const EXAMPLE = "40 lb roma tomatoes\n10 bunches cilantro\ncase of eggs\n20 lb sweet potatoes";

export function MatchForm({ initialText, initialName }: { initialText: string; initialName: string }) {
  const [state, action, pending] = useActionState<MatchState, FormData>(matchList, {});
  const [text, setText] = useState(initialText);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="text" className="sr-only">Prep list</label>
        <textarea
          id="text"
          name="text"
          rows={10}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={EXAMPLE}
          className={`${inputClass} font-mono text-base leading-relaxed`}
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-bark/70">
          <span>One item per line. Or upload a CSV with item, qty, unit columns.</span>
          <input
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            aria-label="Upload a list"
            className="text-sm file:mr-2 file:min-h-11 file:rounded-lg file:border file:border-sand file:bg-white file:px-3"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) setText(await file.text());
            }}
          />
        </div>
      </div>
      <div>
        <label htmlFor="name" className={labelClass}>List name (optional)</label>
        <input id="name" name="name" defaultValue={initialName} placeholder="Weekend dinner prep" className={inputClass} />
      </div>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <button type="submit" disabled={pending || !text.trim()} className={`${primaryButton} sm:min-w-48 text-lg`}>
        {pending ? "Matching…" : "Match"}
      </button>
    </form>
  );
}
