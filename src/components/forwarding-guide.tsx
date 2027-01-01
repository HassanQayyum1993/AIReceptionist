"use client";

import { useState } from "react";

/**
 * Call-forwarding codes. Jazz, Zong, Telenor and Ufone use the standard GSM codes below.
 * PTCL landlines need forwarding switched on by PTCL first.
 */
const MOBILE = ["Jazz", "Zong", "Telenor", "Ufone"] as const;

function local(number: string) {
  // Forwarding codes want the number as it would be dialled, e.g. 0423xxxxxxx for +92 42 3xxxxxxx.
  const digits = number.replace(/[^\d+]/g, "");
  return digits.startsWith("+92") ? `0${digits.slice(3)}` : digits;
}

export function ForwardingGuide({ number }: { number?: string | null }) {
  const [carrier, setCarrier] = useState<string>("Jazz");
  const n = number ? local(number) : "<AI number>";
  const code = (c: string) => <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm">{c}</code>;
  return (
    <div className="space-y-4 text-sm">
      <p className="text-muted-foreground">
        Send your calls to the AI receptionist. Choose <strong>all calls</strong> to let the AI answer everything, or{" "}
        <strong>only missed calls</strong> so it picks up when you&apos;re busy or don&apos;t answer.
      </p>
      <div className="flex flex-wrap gap-1">
        {[...MOBILE, "PTCL"].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCarrier(c)}
            className={`rounded-full border px-3 py-1 ${carrier === c ? "bg-foreground text-background" : "bg-background"}`}
          >
            {c}
          </button>
        ))}
      </div>
      {carrier === "PTCL" ? (
        <ol className="list-decimal space-y-2 pl-5">
          <li>Call PTCL on 1218 and ask them to turn on <strong>Call Forwarding</strong> for your landline.</li>
          <li>Ask them to forward either all calls, or only calls that are busy or not answered, to {code(n)}.</li>
          <li>Call your landline from another phone to check that the AI receptionist answers.</li>
        </ol>
      ) : (
        <div className="space-y-3">
          <p>From the {carrier} SIM that gets your business calls, dial one of these and press call:</p>
          <ul className="space-y-2">
            <li><strong>All calls:</strong> {code(`**21*${n}#`)}</li>
            <li><strong>Only missed calls</strong> (busy, not answered or phone off): {code(`**004*${n}#`)}</li>
          </ul>
          <p>To stop forwarding later, dial {code("##002#")}.</p>
          <p className="text-xs text-muted-foreground">
            Your phone shows a confirmation message. Forwarded calls are charged by {carrier} at normal call rates. Some
            phones also offer this under Settings → Phone → Call forwarding.
          </p>
        </div>
      )}
    </div>
  );
}
