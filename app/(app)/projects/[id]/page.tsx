import { ProjectDetail } from "./project-detail";

export const metadata = { title: "Project · AppMind Academy" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProjectDetail id={id.slice(0, 60)} />;
}
