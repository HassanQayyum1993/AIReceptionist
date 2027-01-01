/* eslint-disable @typescript-eslint/no-explicit-any */

export type TranscriptLine = { role: "assistant" | "user"; text: string; at: number };

export function detectLanguage(text: string): "urdu" | "english" | "mixed" | "" {
  if (!text.trim()) return "";
  const arabic = /[\u0600-\u06FF]/.test(text);
  const latin = /[A-Za-z]{3,}/.test(text);
  if (arabic && latin) return "mixed";
  return arabic ? "urdu" : "english";
}

/** Uplift's summary can be plain text or a headline with bullets; read it defensively. */
function summaryText(detail: any): string {
  const s = detail?.summary ?? detail?.analysis?.summary ?? detail?.callSummary;
  if (!s) return "";
  if (typeof s === "string") return s;
  const parts = [s.headline, ...(Array.isArray(s.bullets) ? s.bullets : [])].filter((x) => typeof x === "string" && x);
  return parts.join(" ");
}

/**
 * Turns Uplift's session detail (transcript and outcomes) and session status into a row for our `calls` table.
 * Field names follow Uplift's docs; anything missing falls back to a safe default.
 */
export function parseSession(callId: string, detail: any, status: any, route: { caller_number?: string } | null) {
  const raw: any[] = Array.isArray(detail?.transcript) ? detail.transcript : [];
  const transcript: TranscriptLine[] = raw
    .filter((m) => m && (m.text ?? m.content))
    .map((m) => ({
      role: m.speaker === "caller" || m.role === "user" ? "user" : "assistant",
      text: String(m.text ?? m.content),
      at: Math.round(Number(m.atSec ?? m.secondsFromStart ?? 0)),
    }));

  const startedAt: string =
    status?.startedAt ?? detail?.answeredAt ?? status?.answeredAt ?? status?.createdAt ?? new Date().toISOString();
  const duration = Math.max(0, Math.round(Number(detail?.durationSec ?? status?.durationSec ?? 0)));
  const callerNumber = String(route?.caller_number || status?.fromNumber || detail?.fromNumber || "");
  const userText = transcript.filter((t) => t.role === "user").map((t) => t.text).join(" ");

  return {
    vapi_call_id: callId,
    caller_number: callerNumber,
    // Phone calls are routed through the inbound webhook; anything else is a browser test call.
    source: route || status?.fromNumber ? ("phone" as const) : ("web" as const),
    started_at: new Date(startedAt).toISOString(),
    duration_seconds: duration,
    language: detectLanguage(userText || transcript.map((t) => t.text).join(" ")),
    summary: summaryText(detail),
    transcript,
    // Uplift's recording links expire after an hour, so the call page fetches a fresh one instead.
    recording_url: null,
    outcome: userText.trim() ? "answered" : "hung_up",
    ended_reason: String(detail?.endedBy ?? status?.failureReason ?? status?.state ?? ""),
  };
}
