import { redirect } from "next/navigation";
import { Nav } from "@/components/nav";
import { LiveRefresh } from "@/components/live-refresh";
import { getBusinessData } from "@/lib/data";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { business } = await getBusinessData();
  if (!business.setup_completed) redirect("/setup");
  return (
    <div className="min-h-screen bg-muted/30">
      <Nav businessName={business.name} />
      <LiveRefresh businessId={business.id} />
      <main className="p-4 pb-24 md:ml-56 md:p-8 md:pb-8">
        <div className="mx-auto max-w-3xl">{children}</div>
      </main>
    </div>
  );
}
