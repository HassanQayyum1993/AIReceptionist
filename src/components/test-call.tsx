"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getTestCallConfig } from "@/app/actions/vapi";

type Status = "idle" | "connecting" | "live" | "ended";
type Line = { role: string; text: string };

export function TestCall() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string>();
  const [lines, setLines] = useState<Line[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const vapiRef = useRef<any>(null);
  const [saved, setSaved] = useState(false);

  async function start() {
    setError(undefined);
    setLines([]);
    setStatus("connecting");
    const cfg = await getTestCallConfig();
    if (!cfg.ok) {
      setError(cfg.error);
      setStatus("idle");
      return;
    }
    setSaved("server" in cfg.assistant);
    try {
      const { default: Vapi } = await import("@vapi-ai/web");
      const vapi = new Vapi(cfg.publicKey);
      vapiRef.current = vapi;
      vapi.on("call-start", () => setStatus("live"));
      vapi.on("call-end", () => setStatus("ended"));
      vapi.on("error", (e: unknown) => {
        console.error("Vapi error", e);
        setError("The call had a problem. Check your microphone permission and try again.");
        setStatus("idle");
      });
      vapi.on("message", (m: { type?: string; role?: string; transcript?: string; transcriptType?: string }) => {
        if (m.type === "transcript" && m.transcriptType === "final" && m.transcript) {
          setLines((l) => [...l, { role: m.role ?? "assistant", text: m.transcript! }]);
        }
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await vapi.start(cfg.assistant as any);
    } catch (e) {
      console.error(e);
      setError("Couldn't start the call. Allow microphone access and try again.");
      setStatus("idle");
    }
  }

  function stop() {
    vapiRef.current?.stop();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Talk to your receptionist using your computer&apos;s microphone, just like a customer would. Try asking about your hours,
        prices or location, in Urdu, English or both.
      </p>
      {status === "idle" || status === "ended" ? (
        <Button type="button" onClick={start}>
          {status === "ended" ? "Test again" : "Test your receptionist"}
        </Button>
      ) : (
        <Button type="button" variant="outline" onClick={stop} disabled={status === "connecting"}>
          {status === "connecting" ? "Connecting…" : "End call"}
        </Button>
      )}
      {status === "live" && <p className="text-sm text-emerald-700">Call in progress, you can speak now.</p>}
      {status === "ended" && (
        <p className="text-sm text-muted-foreground">
          Call ended.{" "}
          {saved ? (
            <>
              It will appear on the <Link href="/calls" className="underline">Calls</Link> page in a few seconds.
            </>
          ) : (
            "Test calls aren't saved to the Calls page until the app is online."
          )}
        </p>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {lines.length > 0 && (
        <div className="max-h-64 space-y-2 overflow-y-auto rounded-md border bg-muted/30 p-3 text-sm">
          {lines.map((l, i) => (
            <p key={i}>
              <span className="font-medium">{l.role === "user" ? "You" : "Receptionist"}:</span> {l.text}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
