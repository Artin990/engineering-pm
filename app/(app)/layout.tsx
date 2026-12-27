import { redirect } from "next/navigation";
import { Sidebar } from "@/components/features/sidebar";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Main app shell — sleek horizontal top navigation bar + full-width obsidian canvas.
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
    <div className="min-h-screen w-full bg-[var(--bg-shell)] flex flex-col">
      <Sidebar />
      <main className="fd-page-in flex-1 min-w-0 w-full px-4 py-5 sm:px-6 lg:px-9 lg:py-6">
        {children}
      </main>
    </div>
  );
}
