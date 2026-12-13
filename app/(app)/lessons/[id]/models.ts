// "Models" tab in a lesson: which kind of AI model fits the feature you build in this module.
// Honest, general trade-offs (no made-up benchmark numbers).

import type { Platform } from "@/lib/profile";

export type ModelOption = {
  name: string;
  tag: string;
  color: "success" | "accent" | "warning" | "default";
  speed: string;
  cost: string;
  data: string;
  goodFor: string;
};

export type ModelGuide = { title: string; intro: string; options: ModelOption[]; pick: string };

const ON_DEVICE: ModelOption = {
  name: "On-device small model",
  tag: "Private",
  color: "success",
  speed: "No network wait",
  cost: "$0 per call",
  data: "Stays on phone",
  goodFor: "Short, simple tasks: sorting, summaries of a few lines, smart replies, text from photos. Works offline. Needs a newer phone and some storage.",
};
const CLOUD: ModelOption = {
  name: "Cloud large model",
  tag: "Smarter",
  color: "accent",
  speed: "Network + model time",
  cost: "Paid per token",
  data: "Sent to your server and the AI provider",
  goodFor: "Hard questions, long text, writing and chat. Always called through your own server, so the key never ships in the app.",
};
const HYBRID: ModelOption = {
  name: "Hybrid",
  tag: "Best of both",
  color: "warning",
  speed: "Fast first, smart when needed",
  cost: "Lower cloud bill",
  data: "Private data stays local",
  goodFor: "Try on the phone first; send to the cloud only when the user allowed it and the task needs a bigger model.",
};

export const ON_DEVICE_TOOLS: Record<Platform, string> = {
  ios: "Apple's Foundation Models framework (on recent iPhones) and Core ML for your own models.",
  android: "Gemini Nano through ML Kit's GenAI APIs on supported phones, and ML Kit / LiteRT (TensorFlow Lite) for your own models.",
  flutter: "Flutter plugins that wrap ML Kit or LiteRT (TensorFlow Lite); check each plugin supports both iOS and Android.",
  rn: "React Native libraries that wrap ML Kit or LiteRT (TensorFlow Lite); most need a development build, not Expo Go.",
};

export const MODEL_GUIDES: Record<number, ModelGuide> = {
  1: {
    title: "No model yet, but plan for one",
    intro: "This module builds the screens. They will host an AI feature later, so design for replies that take a moment and sometimes fail.",
    options: [ON_DEVICE, CLOUD],
    pick: "Any model works behind a good screen. Leave room for a loading state, an error message and text that grows as it arrives.",
  },
  2: {
    title: "Same prompt, two kinds of model",
    intro: "This module calls AI from your app: questions, streaming replies and JSON answers.",
    options: [CLOUD, ON_DEVICE, HYBRID],
    pick: "Best fit here: a cloud model through your own server. Streaming hides most of the wait, and your server keeps the key safe and can limit cost.",
  },
  3: {
    title: "Where should this feature run?",
    intro: "This module is about private data, offline use and testing. The right place to run the model matters most here.",
    options: [ON_DEVICE, HYBRID, CLOUD],
    pick: "Best fit here: on-device for anything private or offline, with the cloud only after the user allows it. Test both paths with the same example cases.",
  },
  4: {
    title: "Pick the model for your capstone",
    intro: "You'll ship one AI feature. Choose with three questions: is the data private? must it work offline? does it need a big model?",
    options: [HYBRID, ON_DEVICE, CLOUD],
    pick: "Most first apps ship best with one cloud model behind their server, plus an on-device fallback for the simplest task. Say which one you used in your README.",
  },
};
