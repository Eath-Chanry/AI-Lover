// Shared by client and server (no "use client"): used in API routes to match comfort settings.

/** Text the AI routes add to their system prompt so answers match the learner's comfort settings. */
export function aiStyleNote(explain?: string, language?: string) {
  const lvl =
    explain === "expert"
      ? "Explain like to an experienced developer: precise and technical."
      : explain === "normal"
        ? "Explain clearly for someone who knows the basics."
        : "Explain very simply, like to a beginner, with an everyday comparison when it helps.";
  const lang =
    language === "km"
      ? "Write explanations in Khmer (ខ្មែរ). Keep code, code names and technical terms in English."
      : "Write in plain English.";
  return `${lvl} ${lang}`;
}
