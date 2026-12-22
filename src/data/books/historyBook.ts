import { HISTORY_PART1_TOPICS } from './historyPart1';
import { HISTORY_PART2_TOPICS } from './historyPart2';
import { StudyTopic } from '../studyTypes';

/**
 * Всеобщая история. История Древнего мира. 5 класс (В. Р. Мединский, А. О. Чубарьян, 2026)
 * Полное содержание: Введение, § 1–55.
 */
export const HISTORY_BOOK_TOPICS: StudyTopic[] = [
  ...HISTORY_PART1_TOPICS,
  ...HISTORY_PART2_TOPICS,
];
