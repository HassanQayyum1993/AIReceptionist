import { ComingSoon } from "@/components/coming-soon";
import { getBusinessData } from "@/lib/data";

export default async function HomePage() {
  const { business } = await getBusinessData();
  return (
    <div className="space-y-6">
      <div className="rounded-lg border bg-background p-5">
        <p className="font-medium">Your business is set up, {business.owner_name}.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Next, your AI receptionist will learn to answer calls. You can review or change anything in Settings.
        </p>
      </div>
      <ComingSoon title="Home" text="Today's calls, bookings and messages will appear here." />
    </div>
  );
}
