"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Business, Faq, Service } from "@/lib/business";
import { TestCall } from "@/components/test-call";
import { AiNumber } from "@/components/ai-number";
import { ForwardingGuide } from "@/components/forwarding-guide";
import { DetailsSection, ExtrasSection, FaqsSection, GreetingSection, HoursSection, ServicesSection } from "@/components/sections";

export function SettingsView({ business, services, faqs }: { business: Business; services: Service[]; faqs: Faq[] }) {
  const router = useRouter();
  const [saved, setSaved] = useState<string>();
  const done = (name: string) => () => {
    setSaved(name);
    router.refresh();
    setTimeout(() => setSaved(undefined), 3000);
  };
  const common = (name: string) => ({ submitLabel: "Save", onSaved: done(name) });
  const sections: { name: string; body: React.ReactNode }[] = [
    { name: "Business details", body: <DetailsSection business={business} {...common("Business details")} /> },
    { name: "Opening hours", body: <HoursSection business={business} {...common("Opening hours")} /> },
    { name: "Services", body: <ServicesSection services={services} {...common("Services")} /> },
    { name: "Common questions", body: <FaqsSection faqs={faqs} businessType={business.business_type} prefill={false} {...common("Common questions")} /> },
    { name: "Greeting & instructions", body: <GreetingSection business={business} {...common("Greeting & instructions")} /> },
    { name: "Test your receptionist", body: <TestCall /> },
    {
      name: "Phone number & call forwarding",
      body: (
        <div className="space-y-4">
          <AiNumber number={business.ai_phone_number} />
          <ForwardingGuide number={business.ai_phone_number} />
        </div>
      ),
    },
    { name: "Alerts & capacity", body: <ExtrasSection business={business} onSaved={done("Alerts & capacity")} /> },
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Settings</h1>
      {saved && (
        <p role="status" className="fixed right-4 top-16 z-20 rounded-md bg-emerald-600 px-4 py-2 text-sm text-white shadow md:top-4">
          {saved} saved
        </p>
      )}
      {sections.map((s) => (
        <Card key={s.name}>
          <CardHeader>
            <CardTitle className="text-lg">{s.name}</CardTitle>
          </CardHeader>
          <CardContent>{s.body}</CardContent>
        </Card>
      ))}
    </div>
  );
}
