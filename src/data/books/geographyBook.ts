import { GEOGRAPHY_PART1_TOPICS } from './geographyPart1';
import { GEOGRAPHY_PART2_TOPICS } from './geographyPart2';
import { StudyTopic } from '../studyTypes';

/**
 * География. Полярная звезда. 5–6 класс (А. И. Алексеев и др., ФГОС)
 * Все параграфы § 1–51 от начала до конца.
 */
export const GEOGRAPHY_BOOK_TOPICS: StudyTopic[] = [
  ...GEOGRAPHY_PART1_TOPICS,
  ...GEOGRAPHY_PART2_TOPICS,
];
