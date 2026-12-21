"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { FormState } from "@/app/auth/actions";

type Field = { name: string; label: string; type: string; autoComplete?: string };

export function AuthForm({
  action,
  title,
  description,
  fields,
  submitLabel,
  footer,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  title: string;
  description: string;
  fields: Field[];
  submitLabel: string;
  footer?: { text: string; href: string; label: string }[];
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-xl">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          {fields.map((f) => (
            <div key={f.name} className="space-y-1.5">
              <Label htmlFor={f.name}>{f.label}</Label>
              <Input id={f.name} name={f.name} type={f.type} autoComplete={f.autoComplete} required />
            </div>
          ))}
          {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
          {state?.message && <p className="text-sm text-emerald-700">{state.message}</p>}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Please wait…" : submitLabel}
          </Button>
        </form>
        {footer && (
          <div className="mt-4 space-y-1 text-center text-sm text-muted-foreground">
            {footer.map((f) => (
              <p key={f.href}>
                {f.text} <Link href={f.href} className="font-medium text-foreground underline">{f.label}</Link>
              </p>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
