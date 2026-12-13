// Small weekly build challenges for the community board. One is picked from the ISO week number,
// so everyone sees the same challenge all week and it changes every Monday.

export type Challenge = { title: string; detail: string; tip: string };

export const CHALLENGES: Challenge[] = [
  {
    title: "Add a voice input button to any screen",
    detail: "Let users speak instead of type: tap a mic button, and the words appear in a text field.",
    tip: "Use the platform's speech-to-text (Speech on iOS, SpeechRecognizer on Android, or a Flutter/RN plugin). Ask for microphone permission only when the button is tapped.",
  },
  {
    title: "Stream an AI answer word by word",
    detail: "Make a chat reply appear as it is written, with a Stop button that cancels it.",
    tip: "Append each chunk to the last message in your state. Keep the API key on a small backend, never in the app.",
  },
  {
    title: "Read text from a photo, on the device",
    detail: "Take or pick a photo and show the text inside it — without sending the photo to a server.",
    tip: "Try Vision on iOS or ML Kit text recognition on Android (both have Flutter and React Native wrappers).",
  },
  {
    title: "Build a friendly error and offline screen",
    detail: "Turn on airplane mode and make every screen in your app show a clear message and a Retry button.",
    tip: "Write the message in plain words: what happened and what the user can do. Test every screen once.",
  },
  {
    title: "Summarise a long note into 3 bullet points",
    detail: "Add a 'Summarise' button to any long text. Show loading, the result, and an error state.",
    tip: "Ask the model for exactly 3 bullets and a JSON shape, then check the reply before showing it.",
  },
  {
    title: "Make one screen work with huge text and dark mode",
    detail: "Set the phone to the largest font size and dark mode. Fix everything that breaks on one screen.",
    tip: "Look for cut-off text, fixed heights and hard-coded colours. Use your platform's dynamic type / text scale support.",
  },
  {
    title: "Add smart reply chips",
    detail: "Under a message, show 3 short suggested replies the user can tap to send.",
    tip: "Keep suggestions under 5 words each. Show nothing (not an error) if the AI call fails — it's a bonus feature.",
  },
  {
    title: "Write your first 3 unit tests",
    detail: "Pick one function in your app — a formatter, a validator, a parser — and test the normal case and two edge cases.",
    tip: "Good edge cases: empty input, very long input, and unexpected characters or emoji.",
  },
  {
    title: "Show the last AI answer when offline",
    detail: "Save the most recent AI result on the device and show it (marked 'saved') when there's no network.",
    tip: "Store it with a timestamp so you can show 'saved 2 hours ago'.",
  },
  {
    title: "Describe images for screen reader users",
    detail: "Give every image in one screen a useful accessibility label. Bonus: suggest labels with AI, and let the user edit them.",
    tip: "Turn on VoiceOver or TalkBack and use the screen with your eyes closed for one minute.",
  },
];

/** ISO-8601 week number and its year (weeks start on Monday; week 1 contains the first Thursday). */
export function isoWeek(d = new Date()) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((date.getTime() - yearStart) / 86_400_000 + 1) / 7);
  return { year: date.getUTCFullYear(), week };
}

export function challengeOfWeek(d = new Date()) {
  const { year, week } = isoWeek(d);
  return { year, week, challenge: CHALLENGES[(year * 53 + week) % CHALLENGES.length] };
}

/** "2026-W50": the id the server uses for this week's challenge participants. */
export function challengeWeekId(d = new Date()) {
  const { year, week } = isoWeek(d);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/** The challenge ends on Sunday at 23:59 local time (the ISO week ends on Sunday). */
export function challengeEndsAt(d = new Date()) {
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  end.setDate(end.getDate() + ((7 - end.getDay()) % 7));
  return end;
}

/** Short rules shown with the challenge. No prizes: it's for practice and feedback. */
export const CHALLENGE_RULES =
  "Any platform. Build it this week, then share a short write-up with a screenshot, video or repo link. Others upvote and reply with feedback.";
