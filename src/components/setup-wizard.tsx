"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SETUP_STEPS, type Business, type Faq, type Service } from "@/lib/business";
import { completeSetup } from "@/app/actions/business";
import { TestCall } from "@/components/test-call";
import { AiNumber } from "@/components/ai-number";
import { ForwardingGuide } from "@/components/forwarding-guide";
import { ReceptionistSwitch } from "@/components/receptionist-switch";
import { DetailsSection, FaqsSection, GreetingSection, HoursSection, ServicesSection } from "@/components/sections";

export function SetupWizard({ business, services, faqs }: { business: Business; services: Service[]; faqs: Faq[] }) {
  const router = useRouter();
  const [step, setStep] = useState(Math.min(Math.max(business.setup_step, 1), 6));
  const data = { business, services, faqs };
  const next = step + 1;
  const label = "Save and continue";
  const done = () => {
    setStep(next);
    router.refresh();
  };
  const [finishing, startFinish] = useTransition();
  const [finishError, setFinishError] = useState<string>();
  const finish = () =>
    startFinish(async () => {
      const res = await completeSetup();
      if (res.error) return setFinishError(res.error);
      router.replace("/");
      router.refresh();
    });
  const common = { submitLabel: label, nextStep: next, onSaved: done };

  return (
    <main className="mx-auto min-h-screen max-w-2xl space-y-6 p-4 sm:p-8">
      <div>
        <h1 className="text-2xl font-semibold">Set up your receptionist</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Step {step} of {SETUP_STEPS.length}: {SETUP_STEPS[step - 1]}
        </p>
        <div className="mt-3 flex gap-1.5" aria-hidden>
          {SETUP_STEPS.map((_, i) => (
            <div key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-foreground" : "bg-muted"}`} />
          ))}
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{SETUP_STEPS[step - 1]}</CardTitle>
        </CardHeader>
        <CardContent>
          {step === 1 && <DetailsSection key={`1-${JSON.stringify(data.business)}`} business={data.business} {...common} />}
          {step === 2 && <HoursSection key={`2-${JSON.stringify(data.business.opening_hours)}`} business={data.business} {...common} />}
          {step === 3 && <ServicesSection key={`3-${JSON.stringify(data.services)}`} services={data.services} {...common} />}
          {step === 4 && (
            <FaqsSection key={`4-${JSON.stringify(data.faqs)}`} faqs={data.faqs} businessType={data.business.business_type} prefill {...common} />
          )}
          {step === 5 && <GreetingSection key={`5-${data.business.greeting}${data.business.ai_instructions}`} business={data.business} {...common} />}
          {step === 6 && (
            <div className="space-y-6">
              <AiNumber number={business.ai_phone_number} />
              <TestCall />
              {business.ai_phone_number && (
                <p className="rounded-md bg-muted/50 p-3 text-sm">
                  Now call it from your phone: dial <strong>{business.ai_phone_number}</strong> and ask about your hours or
                  book an appointment. Switch the receptionist on first.
                </p>
              )}
              <ReceptionistSwitch on={!!business.receptionist_on} hasNumber={!!business.ai_phone_number} />
              <div className="space-y-2">
                <p className="font-medium">Forward your calls</p>
                <ForwardingGuide number={business.ai_phone_number} />
              </div>
              {finishError && <p role="alert" className="text-sm text-red-600">{finishError}</p>}
              <Button type="button" onClick={finish} disabled={finishing}>
                {finishing ? "Finishing…" : "Finish setup"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      {step > 1 && (
        <Button variant="ghost" onClick={() => setStep(step - 1)}>
          ← Back
        </Button>
      )}
    </main>
  );
}
