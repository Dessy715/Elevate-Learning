import { describe, expect, it } from "vitest";
import { lessonContentSchemas } from "@/lib/lesson-content";

describe("structured lesson content", () => {
  it("requires non-empty text for text lessons", () => {
    expect(lessonContentSchemas.text.safeParse({ body: "A useful lesson." }).success).toBe(true);
    expect(lessonContentSchemas.text.safeParse({ body: "  " }).success).toBe(false);
  });

  it("only accepts web links for videos and linked resources", () => {
    expect(
      lessonContentSchemas.video.safeParse({ videoUrl: "https://example.com/lesson.mp4" }).success,
    ).toBe(true);
    expect(lessonContentSchemas.video.safeParse({ videoUrl: "javascript:alert(1)" }).success).toBe(
      false,
    );
    expect(
      lessonContentSchemas.resource.safeParse({
        resourceName: "Worksheet",
        resourceUrl: "https://example.com/worksheet.pdf",
      }).success,
    ).toBe(true);
    expect(lessonContentSchemas.resource.safeParse({ resourceName: "Worksheet" }).success).toBe(
      false,
    );
  });

  it("requires at least two quiz answers and a valid correct-answer index", () => {
    const validQuestion = { question: "Which is correct?", options: ["A", "B"], answer: 1 };
    expect(lessonContentSchemas.quiz.safeParse({ questions: [validQuestion] }).success).toBe(true);
    expect(
      lessonContentSchemas.quiz.safeParse({
        questions: [{ ...validQuestion, options: ["Only one"] }],
      }).success,
    ).toBe(false);
    expect(
      lessonContentSchemas.quiz.safeParse({
        questions: [{ ...validQuestion, answer: 2 }],
      }).success,
    ).toBe(false);
  });
});
