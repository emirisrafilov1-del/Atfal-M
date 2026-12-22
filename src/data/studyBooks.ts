export * from './studyTypes';
export * from './studySubjectsMeta';

import { RUSSIAN_PART1_TOPICS } from './books/russianPart1';
import { RUSSIAN_PART2_TOPICS } from './books/russianPart2';
import { MATH_BOOK_TOPICS } from './books/mathBook';
import { LITERATURE_BOOK_TOPICS } from './books/literatureBook';
import { ENGLISH_BOOK_TOPICS } from './books/englishBook';
import { HISTORY_BOOK_TOPICS } from './books/historyBook';
import { GEOGRAPHY_BOOK_TOPICS } from './books/geographyBook';
import { BIOLOGY_BOOK_TOPICS } from './books/biologyBook';
import { StudySubjectKey, StudyTopic } from './studyTypes';

/**
 * Complete collection of all 10 separate 5th-grade books
 * strictly grounded in the 15 uploaded textbook covers.
 * Multi-part textbooks (Russian, Math, Literature) have Part 1 and Part 2 completely separated.
 */
export const BUILTIN_STUDY_TOPICS: StudyTopic[] = [
  ...RUSSIAN_PART1_TOPICS,
  ...RUSSIAN_PART2_TOPICS,
  ...MATH_BOOK_TOPICS,
  ...LITERATURE_BOOK_TOPICS,
  ...ENGLISH_BOOK_TOPICS,
  ...HISTORY_BOOK_TOPICS,
  ...GEOGRAPHY_BOOK_TOPICS,
  ...BIOLOGY_BOOK_TOPICS,
];

export function getTopicsBySubject(
  subject: StudySubjectKey,
  customTopics: StudyTopic[] = []
): StudyTopic[] {
  return [...BUILTIN_STUDY_TOPICS, ...customTopics].filter(
    (t) => t.subject === subject
  );
}

export function groupTopicsByChapter(
  topics: StudyTopic[]
): Array<{ chapter: string; items: StudyTopic[] }> {
  const groups: Array<{ chapter: string; items: StudyTopic[] }> = [];
  const indexMap = new Map<string, number>();

  for (const topic of topics) {
    const existingIdx = indexMap.get(topic.chapter);
    if (existingIdx !== undefined) {
      groups[existingIdx].items.push(topic);
    } else {
      indexMap.set(topic.chapter, groups.length);
      groups.push({ chapter: topic.chapter, items: [topic] });
    }
  }
  return groups;
}
