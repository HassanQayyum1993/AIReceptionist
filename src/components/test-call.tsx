"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Room } from "livekit-client";
import { Button } from "@/components/ui/button";
import { getTestCallSession } from "@/app/actions/uplift";

type Status = "idle" | "connecting" | "live" | "ended";
type Line = { id: string; role: "user" | "assistant"; text: string };

/** Browser test call: joins the Uplift assistant's LiveKit room with the microphone on. */
export function TestCall() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string>();
  const [lines, setLines] = useState<Line[]>([]);
  const [saved, setSaved] = useState(false);
  const roomRef = useRef<Room | null>(null);
  const audioRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => void roomRef.current?.disconnect(), []);

  async function start() {
    setError(undefined);
    setLines([]);
    setStatus("connecting");
    const session = await getTestCallSession();
    if (!session.ok) {
      setError(session.error);
      setStatus("idle");
      return;
    }
    setSaved(session.saved);
    try {
      const { Room, RoomEvent, Track } = await import("livekit-client");
      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;

      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === Track.Kind.Audio) audioRef.current?.appendChild(track.attach());
      });
      room.on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((el) => el.remove()));
      room.on(RoomEvent.Disconnected, () => setStatus("ended"));

      // Live captions, if the agent sends them (LiveKit's standard "lk.transcription" text streams).
      room.registerTextStreamHandler("lk.transcription", async (reader, participant) => {
        const text = (await reader.readAll()).trim();
        if (!text) return;
        const id = reader.info.attributes?.["lk.segment_id"] ?? reader.info.id;
        const role = participant.identity === room.localParticipant.identity ? "user" : "assistant";
        setLines((l) => {
          const i = l.findIndex((x) => x.id === id);
          if (i < 0) return [...l, { id, role, text }];
          const copy = l.slice();
          copy[i] = { id, role, text };
          return copy;
        });
      });

      await room.connect(session.wsUrl, session.token);
      await room.localParticipant.setMicrophoneEnabled(true);
      setStatus("live");
    } catch (e) {
      console.error(e);
      roomRef.current?.disconnect();
      setError("Couldn't start the call. Allow microphone access and try again.");
      setStatus("idle");
    }
  }

  function stop() {
    roomRef.current?.disconnect();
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
              It will appear on the <Link href="/calls" className="underline">Calls</Link> page in a minute or so.
            </>
          ) : (
            "Test calls aren't saved to the Calls page until the app is online and the Uplift webhooks are set up."
          )}
        </p>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div ref={audioRef} hidden />
      {lines.length > 0 && (
        <div className="max-h-64 space-y-2 overflow-y-auto rounded-md border bg-muted/30 p-3 text-sm">
          {lines.map((l) => (
            <p key={l.id} dir="auto">
              <span className="font-medium">{l.role === "user" ? "You" : "Receptionist"}:</span> {l.text}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
