export type StudySubjectKey =
  | 'russian-1'
  | 'russian-2'
  | 'math-1'
  | 'math-2'
  | 'literature-1'
  | 'literature-2'
  | 'english'
  | 'history'
  | 'geography'
  | 'biology';

export interface BookCoverInfo {
  title: string;
  src: string;
  label: string;
}

export interface StudySubjectMeta {
  key: StudySubjectKey;
  title: string;
  shortTitle: string;
  partLabel?: string;
  authors: string;
  editionNote: string;
  accentHex: string;
  softBg: string;
  covers: BookCoverInfo[];
}

export interface StudyRule {
  heading: string;
  text: string;
}

export interface StudyFlashcard {
  front: string;
  back: string;
}

export interface StudyQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface StudyPair {
  left: string;
  right: string;
}

export interface StudyFillBlank {
  prompt: string;
  answer: string;
  hint: string;
  accept?: string[];
}

export interface StudyTopic {
  id: string;
  subject: StudySubjectKey;
  chapter: string;
  ref: string;
  title: string;
  minutes: number;
  summary: string;
  rules: StudyRule[];
  examples: string[];
  tip: string;
  flashcards: StudyFlashcard[];
  quiz: StudyQuizQuestion[];
  pairs: StudyPair[];
  fillBlanks: StudyFillBlank[];
  isCustom?: boolean;
}
