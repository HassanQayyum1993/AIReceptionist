/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Small server-only wrapper around the Uplift AI voice agent API.
 * Docs: https://docs.upliftai.org/voice-agents/getting-started/overview
 */

const BASE = (process.env.UPLIFT_API_BASE || "https://api.upliftai.org/v1").replace(/\/$/, "");

export class UpliftError extends Error {
  constructor(
    public status: number,
    public body: string,
  ) {
    super(`Uplift API ${status}: ${body.slice(0, 300)}`);
  }
}

export function upliftConfigured() {
  const key = process.env.UPLIFT_API_KEY;
  return !!key && !key.startsWith("YOUR-");
}

async function api<T = any>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const key = process.env.UPLIFT_API_KEY;
  if (!key) throw new Error("UPLIFT_API_KEY is not set");
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) throw new UpliftError(res.status, text);
  return (text ? JSON.parse(text) : {}) as T;
}

export type AssistantBody = { name: string; description?: string; public?: boolean; config: Record<string, unknown> };

export const uplift = {
  createAssistant: (body: AssistantBody) =>
    api<{ realtimeAssistantId: string }>("POST", "/realtime-assistants", body),
  updateAssistant: (id: string, body: AssistantBody) => api("POST", `/realtime-assistants/${encodeURIComponent(id)}`, body),
  /** Calls and web sessions use the published ("prod") version, so publish after every save. */
  publish: (id: string) => api("POST", `/realtime-assistants/${encodeURIComponent(id)}/publish`, { version: "draft" }),
  webSession: (
    id: string,
    body: { participantName: string; additionalInstructions?: string; variables?: Record<string, string | number | boolean> },
  ) => api<{ token: string; wsUrl: string; roomName: string }>("POST", `/realtime-assistants/${encodeURIComponent(id)}/session`, body),
  sessionStatus: (sessionId: string) => api("GET", `/realtime-assistants/sessions/${encodeURIComponent(sessionId)}`),
  sessionDetail: (sessionId: string) =>
    api("GET", `/realtime-assistants/sessions/${encodeURIComponent(sessionId)}/detail?include_audio_url=true`),
};
