"use client";

// App navigation, matching the design's shared sidebar. On phones it becomes a
// bottom tab bar (Home · Learn · Tutor · Projects · Settings), like the mobile boards.

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Bot,
  Briefcase,
  Compass,
  FlaskConical,
  FolderCode,
  Globe,
  House,
  MessagesSquare,
  Settings,
  Workflow,
} from "lucide-react";
import { useT, type TextKey } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import { Logo } from "./logo";
import { useTutor } from "./tutor";

type Item = { href: string; label: TextKey; icon: typeof House };

const groups: { name: TextKey; items: Item[] }[] = [
  {
    name: "nav.learn",
    items: [
      { href: "/dashboard", label: "nav.home", icon: House },
      { href: "/plan", label: "nav.plan", icon: Compass },
      { href: "/lessons", label: "nav.lessons", icon: BookOpen },
    ],
  },
  {
    name: "nav.build",
    items: [
      { href: "/build", label: "nav.build-ai", icon: Workflow },
      { href: "/ai-lab", label: "nav.ai-lab", icon: FlaskConical },
      { href: "/projects", label: "nav.projects", icon: FolderCode },
    ],
  },
  {
    name: "nav.grow",
    items: [
      { href: "/career", label: "nav.career", icon: Briefcase },
      { href: "/community", label: "nav.community", icon: MessagesSquare },
    ],
  },
];

function isActive(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`);
}

export function Sidebar() {
  const path = usePathname();
  const tutor = useTutor();
  const t = useT();
  const [settings, update] = useSettings();

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-[18px] overflow-y-auto border-r border-separator bg-surface px-4 py-5 md:flex">
        <div className="px-2">
          <Logo short />
        </div>
        <nav aria-label="App" className="flex flex-col gap-3.5">
          {groups.map((g) => (
            <div key={g.name} className="flex flex-col gap-0.5">
              <span className="px-3 pb-1 text-xs font-semibold text-muted">{t(g.name)}</span>
              {g.items.map(({ href, label, icon: Icon }) => {
                const active = isActive(path, href);
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium ${
                      active ? "bg-accent-soft text-accent-soft-foreground" : "hover:bg-default/60"
                    }`}
                  >
                    <Icon className="size-5" aria-hidden />
                    {t(label)}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => tutor.open()}
          className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-accent text-[15px] font-semibold text-accent-foreground hover:bg-accent-hover"
        >
          <Bot className="size-[18px]" aria-hidden />
          {t("nav.ask")}
        </button>
        <div className="flex flex-col gap-1.5 px-2 text-[13px] text-muted">
          <Link
            href="/settings"
            aria-current={isActive(path, "/settings") ? "page" : undefined}
            className={`flex min-h-8 items-center gap-2 ${isActive(path, "/settings") ? "font-semibold text-accent" : "text-foreground"}`}
          >
            <Settings className="size-4" aria-hidden />
            {t("nav.comfort")}
          </Link>
          <div className="flex min-h-8 items-center gap-2" role="group" aria-label="Language">
            <Globe className="size-4" aria-hidden />
            <button
              type="button"
              aria-pressed={settings.language === "en"}
              onClick={() => update({ language: "en" })}
              className={settings.language === "en" ? "font-semibold text-foreground" : "hover:text-foreground"}
            >
              English
            </button>
            <span aria-hidden>·</span>
            <button
              type="button"
              lang="km"
              aria-pressed={settings.language === "km"}
              onClick={() => update({ language: "km" })}
              className={settings.language === "km" ? "font-semibold text-foreground" : "hover:text-foreground"}
            >
              ខ្មែរ
            </button>
          </div>
        </div>
      </aside>

      <MobileTabBar />
    </>
  );
}

function MobileTabBar() {
  const path = usePathname();
  const tutor = useTutor();
  const t = useT();
  const tabs: { key: TextKey; href?: string; icon: typeof House; match: string[] }[] = [
    { key: "tab.home", href: "/dashboard", icon: House, match: ["/dashboard", "/plan"] },
    { key: "tab.learn", href: "/lessons", icon: BookOpen, match: ["/lessons", "/flashcards", "/challenge"] },
    { key: "tab.tutor", icon: Bot, match: [] },
    { key: "tab.projects", href: "/projects", icon: FolderCode, match: ["/projects", "/build", "/ai-lab"] },
    { key: "tab.settings", href: "/settings", icon: Settings, match: ["/settings"] },
  ];
  const cls = (active: boolean) =>
    `flex min-w-14 flex-1 flex-col items-center gap-1 pt-2 text-[11px] font-medium ${active ? "text-accent" : "text-muted"}`;
  return (
    <nav
      aria-label="Tabs"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-separator bg-surface/95 pb-[max(env(safe-area-inset-bottom),8px)] backdrop-blur md:hidden"
    >
      {tabs.map(({ key, href, icon: Icon, match }) => {
        const active = match.some((m) => isActive(path, m));
        return href ? (
          <Link key={key} href={href} aria-current={active ? "page" : undefined} className={cls(active)}>
            <Icon className="size-[22px]" aria-hidden />
            {t(key)}
          </Link>
        ) : (
          <button key={key} type="button" onClick={() => tutor.open()} className={cls(false)}>
            <Icon className="size-[22px]" aria-hidden />
            {t(key)}
          </button>
        );
      })}
    </nav>
  );
}
