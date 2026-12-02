import { z } from "zod";
import { UNITS } from "@/lib/units";
import { PARSE_INSTRUCTIONS } from "@/lib/parse/prompt";
import type { LlmLine, LlmParserProvider } from "@/lib/parse/types";

const ResultSchema = z.object({
  lines: z.array(
    z.object({
      item: z.string(),
      quantity: z.number().nullable(),
      unit: z.enum(UNITS).nullable(),
      notes: z.string().nullable(),
    }),
  ),
});

/** OpenAI-compatible chat completions endpoint (JSON mode). LLM_MODEL is required. */
export class OpenAiParser implements LlmParserProvider {
  readonly name = "openai";

  constructor(private opts: { apiKey: string; model: string; baseUrl?: string }) {
    if (!opts.model) throw new Error("LLM_MODEL is required when LLM_PROVIDER=openai");
  }

  async parseLines(lines: string[]): Promise<LlmLine[]> {
    const res = await fetch(`${this.opts.baseUrl ?? "https://api.openai.com/v1"}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.opts.apiKey}` },
      body: JSON.stringify({
        model: this.opts.model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: `${PARSE_INSTRUCTIONS}\nRespond with JSON: {"lines": [...]}` },
          { role: "user", content: lines.map((l, i) => `${i + 1}. ${l}`).join("\n") },
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`OpenAI request failed: ${res.status}`);
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const parsed = ResultSchema.parse(JSON.parse(body.choices?.[0]?.message?.content ?? "{}"));
    if (parsed.lines.length !== lines.length) {
      throw new Error(`expected ${lines.length} results, got ${parsed.lines.length}`);
    }
    return parsed.lines;
  }
}
