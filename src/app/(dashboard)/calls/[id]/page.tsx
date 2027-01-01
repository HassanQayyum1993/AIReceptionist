import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OutcomeBadge } from "@/components/outcome-badge";
import type { TranscriptLine } from "@/lib/vapi/report";

type Call = {
  id: string;
  caller_number: string;
  source: string;
  started_at: string;
  duration_seconds: number;
  language: string;
  summary: string;
  transcript: TranscriptLine[];
  recording_url: string | null;
  outcome: string;
};

export default async function CallDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: call } = await supabase.from("calls").select("*").eq("id", id).maybeSingle<Call>();
  if (!call) notFound();
  const [{ data: appts }, { data: msgs }] = await Promise.all([
    supabase.from("appointments").select("id,service_name,customer_name,starts_at,status").eq("call_id", call.id).order("starts_at"),
    supabase.from("messages").select("id,caller_name,reason,urgent").eq("call_id", call.id),
  ]);

  return (
    <div className="space-y-6">
      <Link href="/calls" className="text-sm text-muted-foreground underline">← All calls</Link>
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{call.source === "web" ? "Browser test call" : call.caller_number || "Unknown number"}</h1>
          <OutcomeBadge outcome={call.outcome} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {new Date(call.started_at).toLocaleString("en-PK", { timeZone: "Asia/Karachi", dateStyle: "full", timeStyle: "short" })}
          {" · "}{call.duration_seconds}s{call.language ? ` · ${call.language}` : ""}
        </p>
      </div>

      <section className="rounded-lg border bg-background p-4">
        <h2 className="text-sm font-semibold">Summary</h2>
        <p className="mt-2 text-sm">{call.summary || "No summary available for this call."}</p>
      </section>

      {((appts ?? []).length > 0 || (msgs ?? []).length > 0) && (
        <section className="rounded-lg border bg-background p-4">
          <h2 className="text-sm font-semibold">On this call</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {(appts ?? []).map((a) => (
              <li key={a.id}>
                <Link href="/appointments" className="underline">
                  {a.status === "cancelled" ? "Cancelled" : "Appointment"}: {a.service_name} for {a.customer_name},{" "}
                  {new Date(a.starts_at).toLocaleString("en-PK", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" })}
                </Link>
              </li>
            ))}
            {(msgs ?? []).map((m) => (
              <li key={m.id}>
                <Link href="/messages" className="underline">
                  {m.urgent ? "Urgent message" : "Message"} from {m.caller_name || "caller"}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-lg border bg-background p-4">
        <h2 className="text-sm font-semibold">Recording</h2>
        {call.recording_url ? (
          <audio controls src={call.recording_url} className="mt-2 w-full" />
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No recording available.</p>
        )}
      </section>

      <section className="rounded-lg border bg-background p-4">
        <h2 className="text-sm font-semibold">Transcript</h2>
        {call.transcript.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No transcript available.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {call.transcript.map((t, i) => (
              <div key={i} className={`flex ${t.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  dir="auto"
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${t.role === "user" ? "bg-foreground text-background" : "bg-muted"}`}
                >
                  {t.text}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
