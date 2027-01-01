"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** Refreshes the page when this business's calls, appointments or messages change (Supabase Realtime). */
export function LiveRefresh({ businessId }: { businessId: string }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 300);
    };
    const filter = `business_id=eq.${businessId}`;
    const channel = supabase
      .channel(`business-${businessId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments", filter }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "calls", filter }, refresh)
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [businessId, router]);
  return null;
}
