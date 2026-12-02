import { handlers } from "@/lib/auth";
import { clientIp, consumeRateLimit } from "@/lib/rate-limit";

// Per-IP cap on magic-link requests: 10 per 15 minutes.
const IP_LIMIT = 10;
const IP_WINDOW_SEC = 15 * 60;

export const { GET } = handlers;

export async function POST(req: Request) {
  const { pathname } = new URL(req.url);
  if (pathname.endsWith("/signin/email")) {
    const allowed = await consumeRateLimit(`ip:${clientIp(req)}`, IP_LIMIT, IP_WINDOW_SEC);
    if (!allowed) {
      return Response.json({ error: "rate_limited" }, { status: 429 });
    }
  }
  return handlers.POST(req as Parameters<typeof handlers.POST>[0]);
}
