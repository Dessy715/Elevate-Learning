export type CourseCoverKey =
  "auto" | "photo-technology" | "photo-design" | "photo-business" | "photo-learning";

export type Course = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  duration_minutes: number;
  price_cents: number;
  instructor_name: string;
  instructor_role: string;
  instructor_id: string | null;
  art_key: "lime" | "violet" | "orange" | "blue" | "pink" | CourseCoverKey;
  skills: string[];
  enrollment_access: "open" | "approval" | "team";
  certificate_enabled: boolean;
  published: boolean;
};

export type LearningPath = {
  id: string;
  slug: string;
  title: string;
  eyebrow: string;
  description: string;
  outcome: string;
  level: Course["level"];
  art_key: Course["art_key"];
};

export type PathCourse = {
  path_id: string;
  course_id: string;
  position: number;
  required: boolean;
};

export type QuizQuestion = {
  question: string;
  options: string[];
  answer: number;
};

export type LessonContent = {
  body?: string;
  videoUrl?: string;
  resourceName?: string;
  resourceUrl?: string;
  prompt?: string;
  placeholder?: string;
  graded?: boolean;
  questions?: QuizQuestion[];
};

export type Lesson = {
  id: string;
  course_id: string;
  title: string;
  summary: string;
  kind: "text" | "video" | "resource" | "exercise" | "quiz";
  position: number;
  duration_minutes: number;
  is_preview: boolean;
  published: boolean;
  content: LessonContent;
};

export type LiveSession = {
  id: string;
  course_id: string | null;
  title: string;
  description: string;
  host_name: string;
  session_type: string;
  starts_at: string;
  duration_minutes: number;
  capacity: number;
  meeting_provider: string;
  meeting_url: string | null;
  published: boolean;
};

export type Badge = {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  art_key: Course["art_key"];
};

export type AcademyData = {
  courses: Course[];
  paths: LearningPath[];
  pathCourses: PathCourse[];
  sessions: LiveSession[];
  previewLessons: Lesson[];
  badges: Badge[];
};

export const artColors: Record<Course["art_key"], string> = {
  lime: "bg-art-lime",
  violet: "bg-art-violet",
  orange: "bg-art-orange",
  blue: "bg-art-blue",
  pink: "bg-art-pink",
  auto: "bg-art-lime",
  "photo-technology": "bg-art-blue",
  "photo-design": "bg-art-violet",
  "photo-business": "bg-art-orange",
  "photo-learning": "bg-art-lime",
};

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours}h${rest ? ` ${rest}m` : ""}` : `${rest}m`;
}

export function formatPrice(cents: number) {
  return cents === 0 ? "Free" : formatCurrency(cents, "GHS");
}

export function formatCurrency(amountMinor: number, currency: "GHS" | "USD" = "GHS") {
  return new Intl.NumberFormat(currency === "GHS" ? "en-GH" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amountMinor / 100);
}
