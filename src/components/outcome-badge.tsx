const STYLES: Record<string, string> = {
  answered: "bg-emerald-100 text-emerald-800",
  hung_up: "bg-zinc-200 text-zinc-700",
  booked: "bg-blue-100 text-blue-800",
  message: "bg-amber-100 text-amber-800",
};
const LABELS: Record<string, string> = {
  answered: "Answered",
  hung_up: "Hung up",
  booked: "Booked",
  message: "Message taken",
};

export function OutcomeBadge({ outcome }: { outcome: string }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[outcome] ?? "bg-zinc-100 text-zinc-700"}`}>
      {LABELS[outcome] ?? outcome}
    </span>
  );
}
