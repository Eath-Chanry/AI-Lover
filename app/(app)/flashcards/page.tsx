import { FlashcardsView } from "./flashcards-view";

export const metadata = { title: "Flashcards · AppMind Academy" };

type Props = { searchParams: Promise<{ lesson?: string | string[] }> };

export default async function FlashcardsPage({ searchParams }: Props) {
  const { lesson } = await searchParams;
  const id = typeof lesson === "string" ? lesson.slice(0, 10) : null;
  return <FlashcardsView key={id ?? "due"} lessonId={id} />;
}
