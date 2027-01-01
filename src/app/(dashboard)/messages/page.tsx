import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getBusinessData } from "@/lib/data";
import { MessageActions } from "@/components/message-actions";

type Message = {
  id: string;
  caller_name: string;
  phone: string;
  reason: string;
  urgent: boolean;
  status: "new" | "handled";
  call_id: string | null;
  created_at: string;
};

const FILTERS = [
  { value: "", label: "All" },
  { value: "new", label: "New" },
  { value: "handled", label: "Handled" },
];

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = "" } = await searchParams;
  const { business } = await getBusinessData();
  const supabase = await createClient();
  let query = supabase
    .from("messages")
    .select("id,caller_name,phone,reason,urgent,status,call_id,created_at")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (status === "new" || status === "handled") query = query.eq("status", status);
  const { data } = await query.returns<Message[]>();
  const messages = data ?? [];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Messages</h1>
      <div className="flex gap-1">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={{ pathname: "/messages", query: f.value ? { status: f.value } : {} }}
            className={`rounded-full border px-3 py-1 text-sm ${status === f.value ? "bg-foreground text-background" : "bg-background"}`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {messages.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-background p-10 text-center">
          <p className="font-medium">{status ? "No messages match" : "No messages yet"}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            When your receptionist can&apos;t help a caller, it takes a message and it shows up here.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {messages.map((m) => {
            const tel = m.phone.replace(/[^\d+]/g, "");
            return (
              <li key={m.id} className={`rounded-lg border bg-background p-4 ${m.status === "handled" ? "opacity-70" : ""}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{m.caller_name || "Unknown caller"}</p>
                  {m.status === "new" && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">New</span>}
                  {m.urgent && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">Urgent</span>}
                </div>
                {tel && (
                  <a href={`tel:${tel}`} className="mt-1 block text-sm underline">{m.phone}</a>
                )}
                <p dir="auto" className="mt-2 text-sm">{m.reason}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {new Date(m.created_at).toLocaleString("en-PK", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" })}
                  {m.call_id && (
                    <>
                      {" · "}
                      <Link href={`/calls/${m.call_id}`} className="underline">View call</Link>
                    </>
                  )}
                </p>
                <MessageActions id={m.id} handled={m.status === "handled"} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
