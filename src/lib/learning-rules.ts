import type { QuizQuestion } from "@/lib/academy-types";

export function calculateCompletion(completedLessonIds: string[], allLessonIds: string[]) {
  if (allLessonIds.length === 0) return 0;
  const completed = new Set(completedLessonIds);
  const count = allLessonIds.filter((id) => completed.has(id)).length;
  return Math.round((count / allLessonIds.length) * 100);
}

export function scoreQuiz(questions: QuizQuestion[], answers: number[]) {
  if (questions.length === 0) return 0;
  const correct = questions.reduce((total, question, index) => total + (answers[index] === question.answer ? 1 : 0), 0);
  return Math.round((correct / questions.length) * 100);
}

export function discountedPrice(priceCents: number, couponCode: string) {
  const normalized = couponCode.trim().toUpperCase();
  if (!normalized) return { priceCents, discountPercent: 0, valid: true };
  if (normalized !== "WELCOME20") return { priceCents, discountPercent: 0, valid: false };
  return { priceCents: Math.round(priceCents * 0.8), discountPercent: 20, valid: true };
}

export function nextLessonIndex(lessons: { id: string }[], completedIds: string[]) {
  const completed = new Set(completedIds);
  const index = lessons.findIndex((lesson) => !completed.has(lesson.id));
  return index === -1 ? Math.max(lessons.length - 1, 0) : index;
}
