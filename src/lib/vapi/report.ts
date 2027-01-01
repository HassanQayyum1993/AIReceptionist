/* eslint-disable @typescript-eslint/no-explicit-any */

export type TranscriptLine = { role: "assistant" | "user"; text: string; at: number };

export function detectLanguage(text: string): "urdu" | "english" | "mixed" | "" {
  if (!text.trim()) return "";
  const arabic = /[\u0600-\u06FF]/.test(text);
  const latin = /[A-Za-z]{3,}/.test(text);
  if (arabic && latin) return "mixed";
  return arabic ? "urdu" : "english";
}

/** Turns a Vapi `end-of-call-report` message into a row for our `calls` table. Field paths are read defensively. */
export function parseEndOfCallReport(message: any) {
  const call = message?.call ?? {};
  const artifact = message?.artifact ?? {};
  const rawMessages: any[] = Array.isArray(artifact.messages) ? artifact.messages : [];

  const transcript: TranscriptLine[] = rawMessages
    .filter((m) => ["user", "bot", "assistant"].includes(m?.role) && (m?.message ?? m?.content))
    .map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      text: String(m.message ?? m.content),
      at: Math.round(Number(m.secondsFromStart ?? 0)),
    }));

  const startedAt: string = message?.startedAt ?? call?.startedAt ?? new Date().toISOString();
  const endedAt: string | undefined = message?.endedAt ?? call?.endedAt;
  const duration = endedAt
    ? Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 1000))
    : 0;

  const userText = transcript.filter((t) => t.role === "user").map((t) => t.text).join(" ");

  return {
    vapi_call_id: String(call?.id ?? message?.callId ?? ""),
    caller_number: String(message?.customer?.number ?? call?.customer?.number ?? ""),
    source: call?.type === "webCall" ? ("web" as const) : ("phone" as const),
    started_at: new Date(startedAt).toISOString(),
    duration_seconds: duration,
    language: detectLanguage(userText || transcript.map((t) => t.text).join(" ")),
    summary: String(message?.analysis?.summary ?? message?.summary ?? ""),
    transcript,
    recording_url:
      (artifact.recordingUrl as string | undefined) ??
      artifact.recording?.mono?.combinedUrl ??
      artifact.stereoRecordingUrl ??
      null,
    outcome: userText.trim() ? "answered" : "hung_up",
    ended_reason: String(message?.endedReason ?? ""),
    businessIdFromMetadata: (message?.assistant?.metadata?.businessId ??
      call?.assistant?.metadata?.businessId ??
      call?.metadata?.businessId ??
      null) as string | null,
  };
}

export function dialedNumber(message: any): string {
  return String(message?.phoneNumber?.number ?? message?.call?.phoneNumber?.number ?? "");
}

/** The number the caller is ringing from (empty for browser calls). */
export function callerNumber(message: any): string {
  return String(message?.customer?.number ?? message?.call?.customer?.number ?? "");
}
