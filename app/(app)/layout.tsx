import { redirect } from "next/navigation";
import { Sidebar } from "@/components/features/sidebar";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Main app shell — RTL sidebar + content area.
 * Server-side auth guard (defense-in-depth alongside middleware.ts).
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row bg-[var(--background)]">
      <Sidebar />
      <main className="flex-1 min-w-0 overflow-y-auto p-3 sm:p-5 lg:p-7">
        {children}
      </main>
    </div>
  );
}
