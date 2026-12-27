import { use } from "react";
import { ProjectStoreProvider } from "@/lib/project-store";

export default function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ key: string }>;
}) {
  const { key } = use(params);

  return (
    <ProjectStoreProvider projectKey={key}>
      <div className="w-full max-w-[1480px] mx-auto fd-page-in">{children}</div>
    </ProjectStoreProvider>
  );
}
