"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Switch } from "@/components/ui/switch";
import { setReceptionistOn } from "@/app/actions/dashboard";

export function ReceptionistSwitch({ on, hasNumber }: { on: boolean; hasNumber: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(on);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const toggle = (next: boolean) =>
    start(async () => {
      setError(undefined);
      setValue(next);
      const res = await setReceptionistOn(next);
      if (res.error) {
        setValue(!next);
        setError(res.error);
      } else router.refresh();
    });
  return (
    <div className={`rounded-lg border p-5 ${value ? "border-emerald-300 bg-emerald-50" : "bg-background"}`}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-lg font-semibold">Receptionist is {value ? "ON" : "OFF"}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {value
              ? "Your AI receptionist is answering calls."
              : "Callers hear: \u201cWe\u2019re unavailable right now, please call back later.\u201d"}
          </p>
          {!hasNumber && (
            <p className="mt-1 text-xs text-muted-foreground">Calls start once your AI phone number is assigned.</p>
          )}
        </div>
        <Switch
          checked={value}
          onCheckedChange={toggle}
          disabled={pending}
          aria-label="Receptionist on or off"
          className="scale-150"
        />
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
