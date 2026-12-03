/** Public base URL of the app, used for links and images in emails. */
export function appUrl(path = ""): string {
  const base = (process.env.APP_URL || process.env.AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}
