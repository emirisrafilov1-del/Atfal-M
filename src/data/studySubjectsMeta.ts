import { StudySubjectKey, StudySubjectMeta } from './studyTypes';

/**
 * STRICTLY compiled from the 15 uploaded 5th-grade textbook covers only.
 * Part 1 and Part 2 of multi-part textbooks are listed as separate books.
 */
export const STUDY_SUBJECTS: StudySubjectMeta[] = [
  {
    key: 'russian-1',
    title: 'Русский язык · Часть 1',
    shortTitle: 'Русский, ч. 1',
    partLabel: 'Часть 1',
    authors: 'Т. А. Ладыженская, М. Т. Баранов, Л. А. Тростенцова и др.',
    editionNote: 'ФГОС · Просвещение · Введение, повторение, синтаксис, фонетика (§ 1–50)',
    accentHex: '#1D4ED8',
    softBg: 'bg-blue-50 dark:bg-blue-950/35',
    covers: [
      { title: 'Русский язык. 5 класс. Часть 1', src: '/assets/aistudio/IMG_5872_c2ff3d0e.jpeg', label: 'Часть 1' },
    ],
  },
  {
    key: 'russian-2',
    title: 'Русский язык · Часть 2',
    shortTitle: 'Русский, ч. 2',
    partLabel: 'Часть 2',
    authors: 'Т. А. Ладыженская, М. Т. Баранов, Л. А. Тростенцова и др.',
    editionNote: 'ФГОС · Просвещение · Лексикология, словообразование, морфология (§ 51–114)',
    accentHex: '#2563EB',
    softBg: 'bg-blue-50 dark:bg-blue-950/35',
    covers: [
      { title: 'Русский язык. 5 класс. Часть 2', src: '/assets/aistudio/IMG_5871_054a7327.jpeg', label: 'Часть 2' },
    ],
  },
  {
    key: 'math-1',
    title: 'Математика · Часть 1',
    shortTitle: 'Математика, ч. 1',
    partLabel: 'Часть 1',
    authors: 'Н. Я. Виленкин, В. И. Жохов, А. С. Чесноков и др.',
    editionNote: 'ФГОС · Базовый уровень · Глава I. Натуральные числа (п. 1–22)',
    accentHex: '#BE185D',
    softBg: 'bg-pink-50 dark:bg-pink-950/35',
    covers: [
      { title: 'Математика. 5 класс. Часть 1', src: '/assets/aistudio/IMG_5865_0dcc1b64.jpeg', label: 'Часть 1' },
    ],
  },
  {
    key: 'math-2',
    title: 'Математика · Часть 2',
    shortTitle: 'Математика, ч. 2',
    partLabel: 'Часть 2',
    authors: 'Н. Я. Виленкин, В. И. Жохов, А. С. Чесноков и др.',
    editionNote: 'ФГОС · Базовый уровень · Глава II. Дробные числа (п. 23–39)',
    accentHex: '#DB2777',
    softBg: 'bg-pink-50 dark:bg-pink-950/35',
    covers: [
      { title: 'Математика. 5 класс. Часть 2', src: '/assets/aistudio/IMG_5864_c69269e9.jpeg', label: 'Часть 2' },
    ],
  },
  {
    key: 'literature-1',
    title: 'Литература · Часть 1',
    shortTitle: 'Литература, ч. 1',
    partLabel: 'Часть 1',
    authors: 'В. Я. Коровина, В. П. Журавлёв, В. И. Коровин',
    editionNote: 'ФГОС · Просвещение · Фольклор, Древняя Русь, XVIII–XIX вв.',
    accentHex: '#0F766E',
    softBg: 'bg-teal-50 dark:bg-teal-950/35',
    covers: [
      { title: 'Литература. 5 класс. Часть 1', src: '/assets/aistudio/IMG_5867_29175cf7.jpeg', label: 'Часть 1' },
    ],
  },
  {
    key: 'literature-2',
    title: 'Литература · Часть 2',
    shortTitle: 'Литература, ч. 2',
    partLabel: 'Часть 2',
    authors: 'В. Я. Коровина, В. П. Журавлёв, В. И. Коровин',
    editionNote: 'ФГОС · Просвещение · XX век, зарубежная литература, теория',
    accentHex: '#0D9488',
    softBg: 'bg-teal-50 dark:bg-teal-950/35',
    covers: [
      { title: 'Литература. 5 класс. Часть 2', src: '/assets/aistudio/IMG_5866_2074a445.jpeg', label: 'Часть 2' },
    ],
  },
  {
    key: 'english',
    title: 'Английский язык (Spotlight 5)',
    shortTitle: 'Английский',
    authors: 'V. Evans, J. Dooley, O. Podolyako, J. Vaulina',
    editionNote: '15-е изд., перераб. · 2023 · Student’s Book + Workbook',
    accentHex: '#B45309',
    softBg: 'bg-amber-50 dark:bg-amber-950/35',
    covers: [
      { title: 'Spotlight 5. Student’s Book (2023)', src: '/assets/aistudio/IMG_5870_936f2341.jpeg', label: 'Учебник' },
      { title: 'Spotlight 5. Workbook', src: '/assets/aistudio/IMG_5875_181dcb4c.jpeg', label: 'Тетрадь' },
    ],
  },
  {
    key: 'history',
    title: 'История Древнего мира',
    shortTitle: 'История',
    authors: 'В. Р. Мединский, А. О. Чубарьян',
    editionNote: '2-е изд., обновл. · 2026 + Атлас и контурные карты 2025',
    accentHex: '#991B1B',
    softBg: 'bg-red-50 dark:bg-red-950/35',
    covers: [
      { title: 'Всеобщая история. История Древнего мира. 5 класс (2026)', src: '/assets/aistudio/IMG_5863_86c8a35e.jpeg', label: 'Учебник' },
      { title: 'Атлас. История Древнего мира. 5 класс (2025)', src: '/assets/aistudio/IMG_5877_b714fc73.jpeg', label: 'Атлас' },
      { title: 'Контурные карты. История Древнего мира. 5 класс (2025)', src: '/assets/aistudio/IMG_5876_9228e192.jpeg', label: 'Карты' },
    ],
  },
  {
    key: 'geography',
    title: 'География (Полярная звезда)',
    shortTitle: 'География',
    authors: 'А. И. Алексеев, В. В. Николина, Е. К. Липкина и др.',
    editionNote: 'ФГОС · Просвещение · 5–6 класс + Контурные карты 2023',
    accentHex: '#047857',
    softBg: 'bg-emerald-50 dark:bg-emerald-950/35',
    covers: [
      { title: 'География. Полярная звезда. 5–6 класс', src: '/assets/aistudio/IMG_5873_2d6f7adf.jpeg', label: '5–6 класс' },
      { title: 'География. Контурные карты. 5 класс (2023)', src: '/assets/aistudio/IMG_5878_c70c8cff.jpeg', label: 'Карты' },
    ],
  },
  {
    key: 'biology',
    title: 'Биология (Линия жизни)',
    shortTitle: 'Биология',
    authors: 'В. В. Пасечник и др.',
    editionNote: 'ФГОС · Базовый уровень · Учебник и Рабочая тетрадь',
    accentHex: '#C2410C',
    softBg: 'bg-orange-50 dark:bg-orange-950/35',
    covers: [
      { title: 'Биология. 5 класс. Линия жизни', src: '/assets/aistudio/IMG_5868_4fa2aa58.jpeg', label: 'Учебник' },
      { title: 'Биология. 5 класс. Рабочая тетрадь', src: '/assets/aistudio/IMG_5869_113b10e1.jpeg', label: 'Тетрадь' },
    ],
  },
];

export const STUDY_SUBJECT_MAP = new Map<StudySubjectKey, StudySubjectMeta>(
  STUDY_SUBJECTS.map((s) => [s.key, s])
);
