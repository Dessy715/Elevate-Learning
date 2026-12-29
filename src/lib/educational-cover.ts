import businessCover from "@/assets/course-covers/business.jpg";
import designCover from "@/assets/course-covers/design.jpg";
import learningCover from "@/assets/course-covers/learning.jpg";
import technologyCover from "@/assets/course-covers/technology.jpg";

const designTopics = /\b(design|creative|ux|ui|visual|brand|graphic|illustration)\b/;
const technologyTopics =
  /\b(software|coding|programming|developer|development|computer|web|data|ai|technology|tech|cyber)\b/;
const businessTopics =
  /\b(business|leadership|management|marketing|finance|strategy|product|entrepreneur|career|sales|communication)\b/;

export function getEducationalCover(category: string, topics: string[], coverKey?: string) {
  switch (coverKey) {
    case "photo-technology":
      return technologyCover;
    case "photo-design":
      return designCover;
    case "photo-business":
      return businessCover;
    case "photo-learning":
      return learningCover;
  }

  const normalizedCategory = category.toLowerCase();
  const normalizedTopics = topics.join(" ").toLowerCase();

  if (designTopics.test(normalizedCategory)) return designCover;
  if (technologyTopics.test(normalizedCategory)) return technologyCover;
  if (businessTopics.test(normalizedCategory)) return businessCover;
  if (designTopics.test(normalizedTopics)) return designCover;
  if (technologyTopics.test(normalizedTopics)) return technologyCover;
  if (businessTopics.test(normalizedTopics)) return businessCover;
  return learningCover;
}
