import type { Metadata } from "next";
import { Inter, Noto_Sans_Khmer, Roboto_Mono } from "next/font/google";
import { SettingsProvider } from "@/components/settings-provider";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const khmer = Noto_Sans_Khmer({ subsets: ["khmer"], variable: "--font-khmer", display: "swap" });
const mono = Roboto_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "AppMind Academy — Mobile development for the AI era",
  description:
    "Learn Swift, Kotlin, Flutter and React Native the way teams build now: direct AI agents, review every change, and test the AI features you ship.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Theme, text size and language are applied by SettingsProvider after the page loads.
    <html lang="en" data-theme="light" className={`${inter.variable} ${khmer.variable} ${mono.variable}`} suppressHydrationWarning>
      <body>
        <SettingsProvider>{children}</SettingsProvider>
      </body>
    </html>
  );
}
