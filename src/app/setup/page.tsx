import { redirect } from "next/navigation";
import { SetupWizard } from "@/components/setup-wizard";
import { getBusinessData } from "@/lib/data";

export default async function SetupPage() {
  const { business, services, faqs } = await getBusinessData();
  if (business.setup_completed) redirect("/");
  return <SetupWizard business={business} services={services} faqs={faqs} />;
}
