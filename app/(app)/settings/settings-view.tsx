"use client";

// Comfort settings (design board 14): how the AI explains, text size, language, name,
// read-aloud, a daily reminder and dark mode. Every change is saved right away
// (useSettings) and applies to the whole app at once.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Spinner, Switch } from "@heroui/react";
import { Bot, ChevronLeft } from "lucide-react";
import { fieldClass } from "@/components/ui";
import { translate, useT, type TextKey } from "@/lib/i18n";
import { speak, stopSpeaking, useName, useSettings, type ExplainLevel, type Language, type TextSize } from "@/lib/settings";

const LEVELS: { id: ExplainLevel; key: TextKey }[] = [
  { id: "simple", key: "settings.simple" },
  { id: "normal", key: "settings.normal" },
  { id: "expert", key: "settings.expert" },
];

const SIZES: { id: TextSize; px: string; key: TextKey }[] = [
  { id: "sm", px: "13px", key: "settings.sizeSmall" },
  { id: "md", px: "16px", key: "settings.sizeMedium" },
  { id: "lg", px: "20px", key: "settings.sizeLarge" },
];

const LANGS: { id: Language; label: string }[] = [
  { id: "en", label: "English" },
  { id: "km", label: "ខ្មែរ Khmer" },
];

/** The same idea at each level, so learners can feel the difference. */
const SAMPLES: Record<ExplainLevel, Record<Language, string>> = {
  simple: {
    en: "An API is like a waiter. Your app asks for something, and the waiter brings it back from the kitchen.",
    km: "API ប្រៀបដូចជាអ្នករត់តុ។ កម្មវិធីរបស់អ្នកសុំអ្វីមួយ ហើយអ្នករត់តុយកវាមកពីផ្ទះបាយ។",
  },
  normal: {
    en: "An API is a set of rules that lets your app request data or actions from another service, usually over the internet.",
    km: "API គឺជាច្បាប់ដែលអនុញ្ញាតឱ្យកម្មវិធីរបស់អ្នកស្នើទិន្នន័យពីសេវាផ្សេង តាមអ៊ីនធឺណិត។",
  },
  expert: {
    en: "A REST API exposes resources over HTTP; your client sends a request and parses the JSON response asynchronously.",
    km: "REST API បង្ហាញធនធានតាម HTTP។ កម្មវិធីផ្ញើសំណើ ហើយអាន JSON ត្រឡប់មកវិញ។",
  },
};

const box = "flex flex-col gap-2.5 rounded-[20px] bg-surface px-4 py-3.5";
const lbl = "text-[15px] font-semibold";
const pill = "h-10 flex-1 rounded-full text-sm transition-colors";
const onOff = (on: boolean) => (on ? "bg-accent text-accent-foreground" : "bg-transparent text-foreground hover:bg-surface-secondary");

function Toggle({ isSelected, onChange, children }: { isSelected: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <Switch isSelected={isSelected} onChange={onChange}>
      <Switch.Content>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        {children}
      </Switch.Content>
    </Switch>
  );
}

export function SettingsView() {
  const t = useT();
  const router = useRouter();
  const [settings, update, loaded] = useSettings();
  const [name, setName] = useName();
  const [note, setNote] = useState<{ text: string; alert?: boolean } | null>(null);

  if (!loaded) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <Spinner />
      </main>
    );
  }

  const lang = settings.language;
  const sampleSize = SIZES.find((s) => s.id === settings.textSize)?.px ?? "16px";

  function setReadAloud(on: boolean) {
    update({ readAloud: on });
    setNote(null);
    if (!on) {
      stopSpeaking();
      return;
    }
    if (!speak(translate("settings.readAloudSample", lang), lang)) {
      setNote({ text: translate("settings.readAloudUnsupported", lang), alert: true });
    }
  }

  async function setReminder(on: boolean) {
    setNote(null);
    if (!on) {
      update({ reminder: false });
      return;
    }
    if (typeof Notification === "undefined") {
      setNote({ text: translate("settings.reminderUnsupported", lang), alert: true });
      return;
    }
    let permission = Notification.permission;
    if (permission === "default") {
      try {
        permission = await Notification.requestPermission();
      } catch {
        permission = "denied";
      }
    }
    if (permission !== "granted") {
      update({ reminder: false });
      setNote({ text: translate("settings.reminderBlocked", lang), alert: true });
      return;
    }
    update({ reminder: true });
  }

  return (
    <main className="flex min-w-0 flex-1 justify-center px-5 pb-8 pt-6 md:px-8 md:pt-10">
      <div className="flex w-full max-w-md flex-col gap-3.5">
        <div className="flex items-center gap-2.5">
          <Link
            href="/dashboard"
            aria-label={t("common.back")}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-surface text-foreground shadow-[var(--shadow-sm)]"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Link>
          <div>
            <h1 className="text-xl font-bold">{t("settings.title")}</h1>
            <p className="text-[13px] text-muted">{t("settings.subtitle")}</p>
          </div>
        </div>

        {/* How should AI explain things? */}
        <section className={box} aria-labelledby="set-explain">
          <h2 id="set-explain" className={lbl}>{t("settings.explain")}</h2>
          <div role="group" aria-labelledby="set-explain" className="flex gap-1.5 rounded-full bg-surface-secondary p-1">
            {LEVELS.map(({ id, key }) => {
              const on = settings.explain === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => update({ explain: id })}
                  className={`${pill} ${on ? "bg-surface font-semibold text-foreground shadow-[var(--shadow-sm)]" : "text-muted hover:text-foreground"}`}
                >
                  {t(key)}
                </button>
              );
            })}
          </div>
          <div className="flex items-start gap-2.5 rounded-[14px] bg-accent-soft p-3 text-accent-soft-foreground">
            <Bot className="size-5 shrink-0" aria-hidden />
            <p aria-live="polite" lang={lang} style={{ fontSize: sampleSize }} className="leading-normal">
              <span className="sr-only">{t("settings.sampleLabel")}: </span>
              {SAMPLES[settings.explain][lang]}
            </p>
          </div>
        </section>

        {/* Text size */}
        <section className={box} aria-labelledby="set-size">
          <h2 id="set-size" className={lbl}>{t("settings.textSize")}</h2>
          <div role="group" aria-labelledby="set-size" className="flex gap-1.5">
            {SIZES.map(({ id, px, key }) => (
              <button
                key={id}
                type="button"
                aria-pressed={settings.textSize === id}
                aria-label={t(key)}
                onClick={() => update({ textSize: id })}
                style={{ fontSize: px }}
                className={`${pill} ${onOff(settings.textSize === id)}`}
              >
                Aa
              </button>
            ))}
          </div>
        </section>

        {/* Language */}
        <section className={box} aria-labelledby="set-lang">
          <h2 id="set-lang" className={lbl}>{t("settings.language")}</h2>
          <div role="group" aria-labelledby="set-lang" className="flex gap-1.5">
            {LANGS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={lang === id}
                onClick={() => update({ language: id })}
                className={`${pill} ${onOff(lang === id)}`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-[13px] text-muted">{t("settings.languageNote")}</p>
        </section>

        {/* Name */}
        <section className={box}>
          <label htmlFor="set-name" className={lbl}>{t("settings.name")}</label>
          <input
            id="set-name"
            value={name}
            maxLength={40}
            autoComplete="given-name"
            placeholder={t("settings.namePlaceholder")}
            onChange={(e) => setName(e.target.value)}
            onBlur={(e) => setName(e.target.value.trim())}
            className={fieldClass}
          />
          <p className="text-[13px] text-muted">{t("settings.nameHelp")}</p>
        </section>

        {/* Switches */}
        <section className={`${box} gap-3.5`}>
          <Toggle isSelected={settings.readAloud} onChange={setReadAloud}>
            {t("settings.readAloud")}
          </Toggle>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1">
              <Toggle isSelected={settings.reminder} onChange={setReminder}>
                {t("settings.reminderAt")}
                <span className="sr-only"> {settings.reminderTime}</span>
              </Toggle>
            </div>
            <label htmlFor="set-time" className="sr-only">{t("settings.reminderTime")}</label>
            <input
              id="set-time"
              type="time"
              value={settings.reminderTime}
              onChange={(e) => e.target.value && update({ reminderTime: e.target.value })}
              className="h-11 rounded-xl border border-separator bg-background px-3 text-[15px] outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
            />
          </div>
          {settings.reminder && <p className="-mt-1.5 text-[13px] text-muted">{t("settings.reminderNote")}</p>}
          <Toggle isSelected={settings.dark} onChange={(v) => update({ dark: v })}>
            {t("settings.dark")}
          </Toggle>
          {note && (
            <p role={note.alert ? "alert" : "status"} className="rounded-xl bg-warning-soft px-3 py-2 text-[13px] text-warning-soft-foreground">
              {note.text}
            </p>
          )}
        </section>

        <p className="text-center text-[13px] text-muted">{t("settings.saved")}</p>
        <button
          type="button"
          onClick={() => {
            if (name !== name.trim()) setName(name.trim());
            router.push("/dashboard");
          }}
          className="mt-1 flex h-[52px] items-center justify-center rounded-full bg-accent text-base font-semibold text-accent-foreground hover:bg-accent-hover"
        >
          {t("settings.saveContinue")}
        </button>
      </div>
    </main>
  );
}
