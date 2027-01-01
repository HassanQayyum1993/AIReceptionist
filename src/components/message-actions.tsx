"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { setMessageHandled } from "@/app/actions/dashboard";

export function MessageActions({ id, handled }: { id: string; handled: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <div className="mt-3">
      <Button
        size="sm"
        variant={handled ? "ghost" : "outline"}
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(undefined);
            const res = await setMessageHandled(id, !handled);
            if (res.error) setError(res.error);
            else router.refresh();
          })
        }
      >
        {handled ? "Mark as new" : "Mark as handled"}
      </Button>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
