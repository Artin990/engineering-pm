/**
 * Auth layout — full-bleed dark canvas supporting desktop split-screen & mobile bottom-sheet.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen w-full bg-[var(--bg-shell)]">
      {children}
    </div>
  );
}
