"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function AiNumber({ number }: { number?: string | null }) {
  const [copied, setCopied] = useState(false);
  if (!number) {
    return (
      <div className="rounded-lg border bg-background p-4">
        <p className="text-sm font-medium">Your AI phone number</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Not assigned yet. We&apos;ll set up your number and it will show here.
        </p>
      </div>
    );
  }
  return (
    <div className="rounded-lg border bg-background p-4">
      <p className="text-sm font-medium">Your AI phone number</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <a href={`tel:${number}`} className="text-xl font-semibold tracking-wide">{number}</a>
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(number);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Forward your business calls to this number.</p>
    </div>
  );
}
