import { UNITS } from "@/lib/units";

/** Shared instructions for every LLM provider, so results are comparable across providers. */
export const PARSE_INSTRUCTIONS = `You convert lines from a restaurant prep or order list into structured data.
For each input line, return one entry, in the same order, with:
- item: the ingredient name only, singular or plural as written, without quantity, unit, or notes (e.g. "roma tomatoes")
- quantity: the number to order as a decimal (use 1 when the line implies one, e.g. "case of eggs"); null if no amount is given
- unit: one of ${UNITS.join(", ")}, or null if no unit is given. Map lb/lbs/#/pounds to LB, heads/pieces/count to EACH, pints to QUART with half the quantity
- notes: anything else worth keeping (prep notes, ranges, brand), or null
Never invent items that are not in the line. Use US units.`;
