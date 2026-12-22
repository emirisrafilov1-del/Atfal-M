import { MATH_PART1_TOPICS } from './mathPart1';
import { MATH_PART2_TOPICS } from './mathPart2';
import { StudyTopic } from '../studyTypes';

/**
 * Математика. 5 класс. Часть 1 и Часть 2 (Н. Я. Виленкин и др., ФГОС)
 * Отдельно: Часть 1 (п. 1–22) и Часть 2 (п. 23–39 + Итоговое повторение).
 */
export const MATH_BOOK_TOPICS: StudyTopic[] = [
  ...MATH_PART1_TOPICS,
  ...MATH_PART2_TOPICS,
];
