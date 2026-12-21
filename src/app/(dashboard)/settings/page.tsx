import { SettingsView } from "@/components/settings-view";
import { getBusinessData } from "@/lib/data";

export default async function SettingsPage() {
  const { business, services, faqs } = await getBusinessData();
  return <SettingsView business={business} services={services} faqs={faqs} />;
}
