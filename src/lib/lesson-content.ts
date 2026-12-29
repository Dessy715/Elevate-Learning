import { z } from "zod";

export function isHttpUrl(value: string) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

const httpUrlSchema = z.string().trim().url().refine(isHttpUrl, {
  message: "Use an http or https URL.",
});

const quizQuestionSchema = z
  .object({
    question: z.string().trim().min(1).max(800),
    options: z.array(z.string().trim().min(1).max(300)).min(2).max(6),
    answer: z.number().int().min(0),
  })
  .superRefine((question, context) => {
    if (question.answer >= question.options.length) {
      context.addIssue({
        code: "custom",
        path: ["answer"],
        message: "Select one of the available answers as correct.",
      });
    }
  });

const optionalBodySchema = z.string().max(20000).optional();

export const lessonContentSchemas = {
  text: z.object({
    body: z.string().trim().min(1, "Add the lesson text.").max(20000),
  }),
  video: z.object({
    videoUrl: httpUrlSchema,
    body: optionalBodySchema,
  }),
  resource: z
    .object({
      resourceName: z.string().trim().min(1, "Add a resource title.").max(200),
      resourceUrl: httpUrlSchema.optional(),
      body: optionalBodySchema,
    })
    .refine(
      (content) => Boolean(content.resourceUrl || content.body?.trim()),
      "Add a web link or text content for this resource.",
    ),
  exercise: z.object({
    prompt: z.string().trim().min(1, "Add exercise instructions.").max(5000),
    placeholder: z.string().max(300).optional(),
    graded: z.boolean().optional(),
  }),
  quiz: z.object({
    questions: z.array(quizQuestionSchema).min(1, "Add at least one quiz question.").max(50),
  }),
};

export type LessonKind = keyof typeof lessonContentSchemas;
