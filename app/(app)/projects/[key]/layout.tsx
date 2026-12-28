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
      <div className="w-full">{children}</div>
    </ProjectStoreProvider>
  );
}
