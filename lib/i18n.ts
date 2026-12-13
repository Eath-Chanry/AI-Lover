"use client";

// English / Khmer text for the app's menus and shared controls.
// Lesson content and code stay in English; the AI explains in the chosen language.
// Add more strings here as pages need them: t("key") falls back to English.

import { useCallback } from "react";
import { useSettings, type Language } from "./settings";

const STRINGS = {
  // Sidebar groups and pages
  "nav.learn": { en: "Learn", km: "រៀន" },
  "nav.build": { en: "Build", km: "បង្កើត" },
  "nav.grow": { en: "Grow", km: "រីកចម្រើន" },
  "nav.home": { en: "Home", km: "ទំព័រដើម" },
  "nav.plan": { en: "My plan", km: "ផែនការរបស់ខ្ញុំ" },
  "nav.lessons": { en: "Lessons", km: "មេរៀន" },
  "nav.build-ai": { en: "Build with AI", km: "បង្កើតជាមួយ AI" },
  "nav.ai-lab": { en: "Test AI features", km: "សាកល្បងមុខងារ AI" },
  "nav.projects": { en: "My projects", km: "គម្រោងរបស់ខ្ញុំ" },
  "nav.career": { en: "Jobs & interviews", km: "ការងារ និងសម្ភាសន៍" },
  "nav.community": { en: "Community", km: "សហគមន៍" },
  "nav.ask": { en: "Ask AI for help", km: "សួរ AI ឲ្យជួយ" },
  "nav.comfort": { en: "Comfort settings", km: "ការកំណត់ឲ្យងាយស្រួល" },
  // Phone tab bar
  "tab.home": { en: "Home", km: "ដើម" },
  "tab.learn": { en: "Learn", km: "រៀន" },
  "tab.tutor": { en: "Tutor", km: "គ្រូ AI" },
  "tab.projects": { en: "Projects", km: "គម្រោង" },
  "tab.settings": { en: "Settings", km: "ការកំណត់" },
  // Common
  "common.save": { en: "Save", km: "រក្សាទុក" },
  "common.cancel": { en: "Cancel", km: "បោះបង់" },
  "common.back": { en: "Back", km: "ថយក្រោយ" },
  "common.next": { en: "Next", km: "បន្ទាប់" },
  "common.done": { en: "Done", km: "រួចរាល់" },
  "common.loading": { en: "Loading…", km: "កំពុងផ្ទុក…" },
  "common.streak": { en: "streak", km: "ថ្ងៃជាប់គ្នា" },
  "common.xp": { en: "XP", km: "XP" },
  // Greetings
  "greet.morning": { en: "Good morning", km: "អរុណសួស្តី" },
  "greet.afternoon": { en: "Good afternoon", km: "ទិវាសួស្តី" },
  "greet.evening": { en: "Good evening", km: "សាយណ្ហសួស្តី" },
  "greet.welcome": { en: "Welcome back", km: "សូមស្វាគមន៍ការត្រឡប់មកវិញ" },
  // Comfort settings page
  "settings.title": { en: "Make it comfortable", km: "ធ្វើឲ្យងាយស្រួល" },
  "settings.subtitle": { en: "Change any time in Settings", km: "អាចប្ដូរបានគ្រប់ពេលក្នុងការកំណត់" },
  "settings.explain": { en: "How should AI explain things?", km: "តើ AI គួរពន្យល់យ៉ាងដូចម្ដេច?" },
  "settings.simple": { en: "Simple", km: "សាមញ្ញ" },
  "settings.normal": { en: "Normal", km: "ធម្មតា" },
  "settings.expert": { en: "Expert", km: "អ្នកជំនាញ" },
  "settings.textSize": { en: "Text size", km: "ទំហំអក្សរ" },
  "settings.language": { en: "Language", km: "ភាសា" },
  "settings.languageNote": {
    en: "Code stays in English. Explanations use your language.",
    km: "កូដនៅតែជាភាសាអង់គ្លេស។ ការពន្យល់ប្រើភាសារបស់អ្នក។",
  },
  "settings.readAloud": { en: "Read answers out loud", km: "អានចម្លើយឲ្យឮ" },
  "settings.reminder": { en: "Daily reminder", km: "ការរំលឹកប្រចាំថ្ងៃ" },
  "settings.dark": { en: "Dark mode", km: "ផ្ទៃងងឹត" },
  "settings.name": { en: "Your name", km: "ឈ្មោះរបស់អ្នក" },
  "settings.saveContinue": { en: "Save and continue", km: "រក្សាទុក ហើយបន្ត" },
  "settings.nameHelp": { en: "Home greets you by this name. Optional.", km: "ទំព័រដើមនឹងស្វាគមន៍អ្នកតាមឈ្មោះនេះ។ មិនចាំបាច់ក៏បាន។" },
  "settings.namePlaceholder": { en: "e.g. Dara", km: "ឧ. ដារ៉ា" },
  "settings.sampleLabel": { en: "Example answer", km: "ឧទាហរណ៍ចម្លើយ" },
  "settings.sizeSmall": { en: "Small text", km: "អក្សរតូច" },
  "settings.sizeMedium": { en: "Medium text", km: "អក្សរមធ្យម" },
  "settings.sizeLarge": { en: "Large text", km: "អក្សរធំ" },
  "settings.reminderAt": { en: "Daily reminder at", km: "រំលឹករៀងរាល់ថ្ងៃនៅម៉ោង" },
  "settings.reminderTime": { en: "Reminder time", km: "ម៉ោងរំលឹក" },
  "settings.reminderNote": {
    en: "The reminder pops up while AppMind is open in a browser tab, if you haven't studied yet that day. It can't reach you when the tab is closed.",
    km: "ការរំលឹកនឹងលោតឡើង ពេល AppMind បើកនៅក្នុងផ្ទាំងកម្មវិធីរុករក ប្រសិនបើអ្នកមិនទាន់រៀននៅថ្ងៃនោះ។ វាមិនអាចរំលឹកអ្នកបានទេ ពេលផ្ទាំងត្រូវបានបិទ។",
  },
  "settings.reminderBlocked": {
    en: "Notifications are blocked for this site. Allow them in your browser settings, then turn the reminder on again.",
    km: "ការជូនដំណឹងត្រូវបានបិទសម្រាប់គេហទំព័រនេះ។ សូមអនុញ្ញាតក្នុងការកំណត់កម្មវិធីរុករក រួចបើកការរំលឹកម្ដងទៀត។",
  },
  "settings.reminderUnsupported": {
    en: "This browser can't show notifications, so the reminder can't work here.",
    km: "កម្មវិធីរុករកនេះមិនអាចបង្ហាញការជូនដំណឹងបានទេ ដូច្នេះការរំលឹកមិនដំណើរការនៅទីនេះ។",
  },
  "settings.readAloudSample": {
    en: "Answers will be read out loud like this.",
    km: "ចម្លើយនឹងត្រូវបានអានឲ្យឮដូចនេះ។",
  },
  "settings.readAloudUnsupported": {
    en: "This browser can't read text out loud.",
    km: "កម្មវិធីរុករកនេះមិនអាចអានអត្ថបទឲ្យឮបានទេ។",
  },
  "settings.saved": { en: "Changes are saved as you go.", km: "ការផ្លាស់ប្ដូរត្រូវបានរក្សាទុកដោយស្វ័យប្រវត្តិ។" },
  // AI tutor panel
  "tutor.title": { en: "AI tutor", km: "គ្រូ AI" },
  "tutor.subtitle": { en: "Knows your lesson, code and level", km: "ស្គាល់មេរៀន កូដ និងកម្រិតរបស់អ្នក" },
  "tutor.mode": { en: "Answer style", km: "របៀបឆ្លើយ" },
  "tutor.hint": { en: "Hint", km: "ជំនួយ" },
  "tutor.explain": { en: "Explain", km: "ពន្យល់" },
  "tutor.full": { en: "Full code", km: "កូដពេញ" },
  "tutor.cloud": { en: "Cloud", km: "Cloud" },
  "tutor.demo": { en: "Demo", km: "សាកល្បង" },
  "tutor.nextHint": { en: "Next hint", km: "ជំនួយបន្ទាប់" },
  "tutor.simpler": { en: "Explain like I'm new", km: "ពន្យល់ដូចខ្ញុំទើបរៀន" },
  "tutor.showFull": { en: "Show full code", km: "បង្ហាញកូដពេញ" },
  "tutor.saveNote": { en: "Save to notes", km: "រក្សាទុកក្នុងកំណត់ចំណាំ" },
  "tutor.savedNote": { en: "Saved to notes", km: "បានរក្សាទុក" },
  "tutor.notes": { en: "Saved notes", km: "កំណត់ចំណាំដែលបានរក្សាទុក" },
  "tutor.quickCheck": { en: "Quick check", km: "សំណួរខ្លី" },
  "tutor.readAloud": { en: "Read out loud", km: "អានឲ្យឮ" },
  "tutor.attach": { en: "Attach a screenshot or error log", km: "ភ្ជាប់រូបថតអេក្រង់ ឬកំណត់ហេតុកំហុស" },
  "tutor.voice": { en: "Voice input", km: "និយាយជំនួសការវាយ" },
  "tutor.send": { en: "Send", km: "ផ្ញើ" },
  "tutor.placeholder": { en: "Ask about your code…", km: "សួរអំពីកូដរបស់អ្នក…" },
  "tutor.message": { en: "Message the tutor", km: "សរសេរទៅគ្រូ AI" },
  "tutor.newChat": { en: "New chat", km: "ការសន្ទនាថ្មី" },
  "tutor.close": { en: "Close tutor", km: "បិទគ្រូ AI" },
  "tutor.thinking": { en: "Thinking…", km: "កំពុងគិត…" },
} as const satisfies Record<string, Record<Language, string>>;

export type TextKey = keyof typeof STRINGS;

export function translate(key: TextKey, language: Language) {
  return STRINGS[key][language] ?? STRINGS[key].en;
}

/** const t = useT(); t("nav.home") */
export function useT() {
  const [settings] = useSettings();
  return useCallback((key: TextKey) => translate(key, settings.language), [settings.language]);
}

export function greetingKey(d = new Date()): TextKey {
  const h = d.getHours();
  return h < 12 ? "greet.morning" : h < 18 ? "greet.afternoon" : "greet.evening";
}
