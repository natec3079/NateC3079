import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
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

/** Claude via the official Anthropic SDK, with structured JSON output. */
export class AnthropicParser implements LlmParserProvider {
  readonly name = "anthropic";
  private client: Anthropic;
  private model: string;

  constructor(opts: { apiKey?: string; model?: string }) {
    // Without an explicit key the SDK resolves ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN itself.
    this.client = new Anthropic({ ...(opts.apiKey ? { apiKey: opts.apiKey } : {}), timeout: 30_000, maxRetries: 1 });
    this.model = opts.model || "claude-opus-5-5";
  }

  async parseLines(lines: string[]): Promise<LlmLine[]> {
    const response = await this.client.beta.messages.parse({
      model: this.model,
      max_tokens: 16000,
      // If a safety classifier declines, the API retries on a fallback model in the same call.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      // Simple extraction: low effort keeps latency and cost down.
      output_config: { effort: "low", format: betaZodOutputFormat(ResultSchema) },
      system: PARSE_INSTRUCTIONS,
      messages: [
        {
          role: "user",
          content: `Parse these ${lines.length} lines:\n${lines.map((l, i) => `${i + 1}. ${l}`).join("\n")}`,
        },
      ],
    });

    if (response.stop_reason === "refusal") throw new Error("model declined the request");
    if (response.stop_reason === "max_tokens") throw new Error("response was cut off");
    const parsed = response.parsed_output;
    if (!parsed) throw new Error("no structured output returned");
    if (parsed.lines.length !== lines.length) {
      throw new Error(`expected ${lines.length} results, got ${parsed.lines.length}`);
    }
    return parsed.lines;
  }
}
