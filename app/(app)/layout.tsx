import { redirect } from "next/navigation";
import { Sidebar } from "@/components/features/sidebar";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Main app shell — fixed slim icon rail + independently scrolling warm-obsidian canvas.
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
    <div className="min-h-screen w-full bg-[var(--bg-shell)] lg:h-screen lg:overflow-hidden flex flex-col lg:flex-row">
      <Sidebar />
      <main className="fd-page-in flex-1 min-w-0 bg-[var(--bg-shell)] lg:h-full lg:overflow-y-auto px-3 py-3 sm:px-5 sm:py-4 lg:px-6 lg:py-4">
        {children}
      </main>
    </div>
  );
}
