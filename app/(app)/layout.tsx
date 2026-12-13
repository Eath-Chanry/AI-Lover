import { ActivityTracker } from "@/components/activity-tracker";
import { Sidebar } from "@/components/sidebar";
import { TutorProvider } from "@/components/tutor";

// Every signed-in page (dashboard, lessons, projects…) shares the sidebar, the AI tutor panel
// and the minutes-learned tracker. On phones the sidebar is a bottom tab bar, so pages get
// extra bottom padding.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <TutorProvider>
      <ActivityTracker />
      <div className="flex min-h-screen flex-col pb-20 md:flex-row md:pb-0">
        <Sidebar />
        {children}
      </div>
    </TutorProvider>
  );
}
