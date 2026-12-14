import { BuildView, type BuildTab } from "./build-view";

export const metadata = { title: "Build with AI · AppMind Academy" };

const TABS: BuildTab[] = ["agent", "code", "plan", "review"];

export default async function BuildPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; project?: string; file?: string; line?: string }>;
}) {
  const { tab, project, file, line } = await searchParams;
  const n = Number.parseInt(typeof line === "string" ? line : "", 10);
  return (
    <BuildView
      initialTab={TABS.includes(tab as BuildTab) ? (tab as BuildTab) : "agent"}
      projectId={typeof project === "string" ? project.slice(0, 60) : undefined}
      file={typeof file === "string" ? file.slice(0, 200) : undefined}
      line={Number.isFinite(n) && n > 0 ? n : undefined}
    />
  );
}
