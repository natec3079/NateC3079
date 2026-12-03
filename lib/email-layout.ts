/**
 * Branded email frame (inline styles and tables, which is what email clients reliably render).
 * `body` must already be HTML-escaped where it contains user text.
 */
import { appUrl } from "@/lib/app-url";

const C = { cream: "#fbf7ef", sand: "#e8dcc4", bark: "#3b2f24", leaf: "#3f6b3a", muted: "#7a6a5a" };

export function emailLayout(opts: {
  heading: string;
  body: string;
  button?: { label: string; url: string };
  footer?: string;
  preheader?: string;
}): string {
  const button = opts.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td style="border-radius:12px;background:${C.leaf}">
         <a href="${opts.button.url}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:12px">${opts.button.label}</a>
       </td></tr></table>`
    : "";
  return `<!doctype html><html><body style="margin:0;padding:0;background:${C.cream}">
<span style="display:none;max-height:0;overflow:hidden">${opts.preheader ?? ""}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.cream};padding:24px 12px">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${C.bark}">
    <tr><td style="padding:0 4px 16px">
      <img src="${appUrl("/email-logo.png")}" width="32" height="32" alt="" style="vertical-align:middle;border:0">
      <span style="font-size:22px;font-weight:700;color:${C.leaf};vertical-align:middle;margin-left:6px">Rootlist</span>
    </td></tr>
    <tr><td style="background:#ffffff;border:1px solid ${C.sand};border-radius:16px;padding:28px 24px;font-size:16px;line-height:1.5">
      <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:${C.bark}">${opts.heading}</h1>
      ${opts.body}
      ${button}
    </td></tr>
    <tr><td style="padding:16px 4px;font-size:12px;line-height:1.5;color:${C.muted}">
      ${opts.footer ?? "Rootlist connects Baltimore chefs with local farms and food hubs."}
    </td></tr>
  </table>
</td></tr></table></body></html>`;
}
