import { redirect } from "next/navigation";
import { Sidebar } from "@/components/features/sidebar";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Main app shell — midnight obsidian backdrop with subtle sapphire ambient glow,
 * framed concentric squircle window, and centered top navigation bar.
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
    <div className="fd-ambient-backdrop min-h-screen w-full flex flex-col">
      <div className="mx-auto flex w-full max-w-[1480px] flex-1 flex-col px-2.5 py-2.5 sm:px-5 sm:py-4 lg:px-7 lg:py-5">
        <div className="fd-shell flex flex-1 flex-col overflow-x-clip border border-[var(--border-hairline)] bg-[var(--bg-window)]/92 shadow-[0_32px_90px_-32px_rgba(0,0,0,0.92)] backdrop-blur-xl">
          <Sidebar />
          <main className="flex-1 min-w-0 w-full p-2.5 sm:p-4 lg:p-5">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
