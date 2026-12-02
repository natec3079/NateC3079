import type { Unit } from "@/lib/units";

export type ParsedLine = {
  raw: string;
  /** Item description with quantity, unit, notes, and preferences removed. */
  itemText: string;
  quantity: number | null;
  unit: Unit | null;
  notes: string | null;
  /** Buyer preferences found in the line, e.g. ["Organic"]. */
  preferences: string[];
  /** 0..1 confidence in the quantity/unit/item split. */
  confidence: number;
  method: "REGEX" | "LLM";
  /** Set when an LLM was asked and failed; kept for the admin parse log. */
  llmError?: string;
};

/** What an LLM returns for one line. */
export type LlmLine = {
  item: string;
  quantity: number | null;
  unit: Unit | null;
  notes: string | null;
};

/**
 * Provider-agnostic parser interface. Implementations take raw lines and return one result per
 * line, in order, or throw. Selected by the LLM_PROVIDER environment variable.
 */
export interface LlmParserProvider {
  readonly name: string;
  parseLines(lines: string[]): Promise<LlmLine[]>;
}
