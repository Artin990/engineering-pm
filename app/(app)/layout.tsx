import { redirect } from "next/navigation";
import { Sidebar } from "@/components/features/sidebar";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Main app shell — edge-to-edge full-width, fixed-viewport on desktop
 * so the outer window never scrolls and only the inner workspace scrolls.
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
    <div className="fd-ambient-backdrop flex min-h-screen w-full flex-col lg:h-screen lg:overflow-hidden">
      <div className="shrink-0">
        <Sidebar />
      </div>
      <main className="flex-1 min-h-0 min-w-0 w-full overflow-y-auto p-3 sm:p-4 lg:p-4">
        {children}
      </main>
    </div>
  );
}
