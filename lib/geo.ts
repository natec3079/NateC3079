// Nominatim allows at most 1 request per second. Calls are chained so each one starts at least
// 1.1 s after the previous one (per server instance; geocoding only runs on profile saves).
let queue: Promise<unknown> = Promise.resolve();
let lastCall = 0;
function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastCall + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastCall = Date.now();
    return fn();
  });
  queue = run.catch(() => undefined);
  return run;
}

/**
 * Geocodes a US street address with OpenStreetMap Nominatim.
 * Usage policy: max 1 request/second and an identifying User-Agent.
 * Returns null on failure so a save never breaks because of geocoding.
 */
export async function geocodeAddress(
  address: string,
  city: string,
  state: string,
): Promise<{ lat: number; lng: number } | null> {
  const q = [address, city, state, "USA"].filter(Boolean).join(", ");
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");
  url.searchParams.set("countrycodes", "us");

  try {
    const res = await throttled(() => fetch(url, {
      headers: {
        "User-Agent": process.env.NOMINATIM_USER_AGENT ?? "PrepMatch-MVP/0.1",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8000),
    }));
    if (!res.ok) return null;
    const results = (await res.json()) as Array<{ lat: string; lon: string }>;
    if (!results.length) return null;
    return { lat: Number(results[0].lat), lng: Number(results[0].lon) };
  } catch {
    return null;
  }
}
