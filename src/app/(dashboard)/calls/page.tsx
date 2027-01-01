import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getBusinessData } from "@/lib/data";
import { OutcomeBadge } from "@/components/outcome-badge";

type Call = {
  id: string;
  caller_number: string;
  source: string;
  started_at: string;
  duration_seconds: number;
  language: string;
  summary: string;
  outcome: string;
};

const FILTERS = [
  { value: "", label: "All" },
  { value: "answered", label: "Answered" },
  { value: "booked", label: "Booked" },
  { value: "message", label: "Message" },
  { value: "hung_up", label: "Hung up" },
];

function formatDuration(s: number) {
  return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`;
}

export default async function CallsPage({ searchParams }: { searchParams: Promise<{ outcome?: string; q?: string }> }) {
  const { outcome = "", q = "" } = await searchParams;
  const { business } = await getBusinessData();
  const supabase = await createClient();

  let query = supabase
    .from("calls")
    .select("id,caller_number,source,started_at,duration_seconds,language,summary,outcome")
    .eq("business_id", business.id)
    .order("started_at", { ascending: false })
    .limit(100);
  if (outcome) query = query.eq("outcome", outcome);
  const phone = q.replace(/[^0-9+]/g, "");
  if (phone) query = query.ilike("caller_number", `%${phone}%`);
  const { data } = await query.returns<Call[]>();
  const calls = data ?? [];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Calls</h1>
      <form className="flex flex-wrap items-center gap-2" method="get">
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={{ pathname: "/calls", query: { ...(f.value ? { outcome: f.value } : {}), ...(q ? { q } : {}) } }}
              className={`rounded-full border px-3 py-1 text-sm ${outcome === f.value ? "bg-foreground text-background" : "bg-background"}`}
            >
              {f.label}
            </Link>
          ))}
        </div>
        {outcome && <input type="hidden" name="outcome" value={outcome} />}
        <input
          name="q"
          defaultValue={q}
          placeholder="Search phone number"
          className="h-9 flex-1 rounded-md border bg-background px-3 text-sm sm:max-w-xs"
          aria-label="Search by phone number"
        />
      </form>

      {calls.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-background p-10 text-center">
          <p className="font-medium">{outcome || q ? "No calls match" : "No calls yet"}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {outcome || q
              ? "Try a different filter or search."
              : "Use “Test your receptionist” in Settings to make your first call."}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {calls.map((c) => (
            <li key={c.id}>
              <Link href={`/calls/${c.id}`} className="block rounded-lg border bg-background p-4 hover:bg-muted/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{c.source === "web" ? "Browser test call" : c.caller_number || "Unknown number"}</p>
                  <OutcomeBadge outcome={c.outcome} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {new Date(c.started_at).toLocaleString("en-PK", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" })}
                  {" · "}
                  {formatDuration(c.duration_seconds)}
                  {c.language ? ` · ${c.language}` : ""}
                </p>
                {c.summary && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{c.summary}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
