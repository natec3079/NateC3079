/**
 * Parses a whole prep list. The regex parser always runs; lines it is unsure about
 * (confidence below LLM_THRESHOLD) are re-read by the configured LLM in one batch.
 * Any LLM failure falls back to the regex result, so parsing never blocks matching.
 */
import { regexParse } from "@/lib/parse/regex";
import { AnthropicParser } from "@/lib/parse/providers/anthropic";
import { OpenAiParser } from "@/lib/parse/providers/openai";
import type { LlmParserProvider, ParsedLine } from "@/lib/parse/types";

export const LLM_THRESHOLD = 0.8;
const MAX_LINES = 200;

export function getLlmProvider(env: NodeJS.ProcessEnv = process.env): LlmParserProvider | null {
  const provider = (env.LLM_PROVIDER ?? "none").toLowerCase();
  if (provider === "anthropic") return new AnthropicParser({ apiKey: env.LLM_API_KEY, model: env.LLM_MODEL });
  if (provider === "openai" && env.LLM_API_KEY) {
    return new OpenAiParser({ apiKey: env.LLM_API_KEY, model: env.LLM_MODEL ?? "", baseUrl: env.LLM_BASE_URL });
  }
  return null;
}

/** Splits pasted text or CSV into candidate lines. CSV rows "item,qty,unit" become "qty unit item". */
export function splitLines(text: string): string[] {
  const rows = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const header = rows[0]?.toLowerCase().replace(/\s/g, "");
  const isCsv = header && /^(item|name|product)(,|$)/.test(header) && header.includes(",");
  if (!isCsv) return rows.slice(0, MAX_LINES);
  const cols = header.split(",");
  const idx = (names: string[]) => cols.findIndex((c) => names.includes(c));
  const iItem = idx(["item", "name", "product"]);
  const iQty = idx(["qty", "quantity", "amount"]);
  const iUnit = idx(["unit", "units", "uom"]);
  return rows
    .slice(1, MAX_LINES + 1)
    .map((row) => {
      const cells = row.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      return [iQty >= 0 ? cells[iQty] : "", iUnit >= 0 ? cells[iUnit] : "", cells[iItem] ?? ""].filter(Boolean).join(" ");
    })
    .filter(Boolean);
}

export async function parseLines(
  lines: string[],
  provider: LlmParserProvider | null = getLlmProvider(),
): Promise<ParsedLine[]> {
  const parsed = lines.map((l) => regexParse(l)).filter((p): p is ParsedLine => p !== null);
  if (!provider) return parsed;

  const unsure = parsed.filter((p) => p.confidence < LLM_THRESHOLD);
  if (!unsure.length) return parsed;

  try {
    const results = await provider.parseLines(unsure.map((p) => p.raw));
    unsure.forEach((p, i) => {
      const r = results[i];
      if (!r?.item?.trim()) return;
      p.itemText = r.item.trim();
      p.quantity = r.quantity ?? p.quantity;
      p.unit = r.unit ?? p.unit;
      if (r.notes) p.notes = [p.notes, r.notes].filter(Boolean).join("; ");
      p.method = "LLM";
      p.confidence = p.quantity !== null && p.unit !== null ? 0.9 : p.quantity !== null ? 0.8 : 0.6;
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    for (const p of unsure) p.llmError = `${provider.name}: ${message}`;
  }
  return parsed;
}
