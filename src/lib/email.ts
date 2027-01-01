import type { createAdminClient } from "@/lib/supabase/admin";

/**
 * Owner alert emails, sent through Resend's HTTP API (no extra package).
 * Needs RESEND_API_KEY and EMAIL_FROM (an address on a domain verified in Resend).
 * If either is missing, emails are skipped and logged, and the call carries on normally.
 */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function appUrl(path: string) {
  const base = (process.env.APP_URL ?? "").replace(/\/$/, "");
  return base ? `${base}${path}` : "";
}

export async function sendEmail(to: string, subject: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from || !to) {
    console.warn("Email skipped: RESEND_API_KEY, EMAIL_FROM or the recipient is missing.");
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html }),
    });
    if (!res.ok) console.error("Resend error", res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error("Resend request failed", e);
    return false;
  }
}

/** The business's alert email, or the owner's login email when none is set. */
export async function alertRecipient(
  admin: ReturnType<typeof createAdminClient>,
  business: { alert_email?: string; owner_id?: string },
) {
  if (business.alert_email) return business.alert_email;
  if (!business.owner_id) return "";
  const { data } = await admin.auth.admin.getUserById(business.owner_id);
  return data.user?.email ?? "";
}

function layout(title: string, rows: [string, string][], link?: { href: string; label: string }) {
  const body = rows
    .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#666;vertical-align:top">${esc(k)}</td><td style="padding:4px 0">${v}</td></tr>`)
    .join("");
  const button = link?.href
    ? `<p style="margin-top:20px"><a href="${esc(link.href)}" style="background:#111;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">${esc(link.label)}</a></p>`
    : "";
  return `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111;max-width:520px"><h2 style="font-size:18px">${esc(title)}</h2><table>${body}</table>${button}</div>`;
}

export function messageEmail(m: { caller_name: string; phone: string; reason: string; urgent: boolean; business_name: string }) {
  const tel = m.phone.replace(/[^\d+]/g, "");
  const subject = `${m.urgent ? "URGENT: " : ""}New message from ${m.caller_name || "a caller"}`;
  const html = layout(
    `${m.urgent ? "Urgent message" : "New message"} for ${m.business_name}`,
    [
      ["Name", esc(m.caller_name || "Not given")],
      ["Phone", tel ? `<a href="tel:${esc(tel)}">${esc(m.phone)}</a>` : "Not given"],
      ["Reason", esc(m.reason || "Not given")],
      ...(m.urgent ? ([["Urgent", "<strong style=\"color:#b91c1c\">Yes</strong>"]] as [string, string][]) : []),
    ],
    { href: appUrl("/messages"), label: "Open messages" },
  );
  return { subject, html };
}

export function appointmentEmail(
  kind: "booked" | "moved" | "cancelled",
  a: { customer_name: string; customer_phone: string; service_name: string; when: string; previous?: string; business_name: string },
) {
  const verb = { booked: "New booking", moved: "Booking moved", cancelled: "Booking cancelled" }[kind];
  const subject = `${verb}: ${a.service_name}, ${a.when}`;
  const tel = a.customer_phone.replace(/[^\d+]/g, "");
  const html = layout(
    `${verb} at ${a.business_name}`,
    [
      ["Customer", esc(a.customer_name || "Not given")],
      ["Phone", tel ? `<a href="tel:${esc(tel)}">${esc(a.customer_phone)}</a>` : "Not given"],
      ["Service", esc(a.service_name)],
      [kind === "moved" ? "New time" : "Time", esc(a.when)],
      ...(a.previous ? ([["Was", esc(a.previous)]] as [string, string][]) : []),
      ["Made by", "Your AI receptionist, on a call"],
    ],
    { href: appUrl("/appointments"), label: "Open appointments" },
  );
  return { subject, html };
}
