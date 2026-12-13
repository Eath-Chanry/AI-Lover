import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLesson, lessonNumber } from "@/lib/curriculum";
import { LessonView } from "./lesson-view";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const lesson = getLesson(id);
  return {
    title: lesson ? `${lessonNumber(lesson.id)} ${lesson.title} · AppMind Academy` : "Lesson not found · AppMind Academy",
    description: lesson?.summary,
  };
}

export default async function LessonPage({ params }: Props) {
  const { id } = await params;
  if (!getLesson(id)) notFound();
  return <LessonView id={id} />;
}
