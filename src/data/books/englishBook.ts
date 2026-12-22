import { StudyTopic } from '../studyTypes';

const mk = (
  id: string,
  chapter: string,
  ref: string,
  title: string,
  summary: string,
  rules: Array<{ heading: string; text: string }>,
  examples: string[],
  tip: string,
  quiz: Array<{ question: string; options: string[]; correctIndex: number; explanation: string }>
): StudyTopic => ({
  id,
  subject: 'english',
  chapter,
  ref,
  title,
  minutes: 5,
  summary,
  rules,
  examples,
  tip,
  flashcards: [],
  quiz,
  pairs: [],
  fillBlanks: [],
});

/**
 * Spotlight 5. Student's Book (15th ed., 2023) & Workbook
 * Полные конспекты: Starter Unit + Modules 1–10 с разделом «Новые слова» в каждой теме.
 */
export const ENGLISH_BOOK_TOPICS: StudyTopic[] = [
  mk(
    'en-starter',
    'Starter Unit · Вводный раздел',
    'Starter',
    'Алфавит, приветствия, цвета и числа 1–20',
    'Знакомство, вежливые фразы на уроке, 26 букв алфавита, цвета и счёт до 20.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'hello / hi — привет\ngood morning / afternoon / evening — доброе утро / день / вечер\ngoodbye / bye — до свидания\nname — имя\nfriend — друг\ncolour — цвет\nred / blue / green / yellow / orange / purple / pink / black / white / brown / grey — красный, синий, зелёный, жёлтый, оранжевый, фиолетовый, розовый, чёрный, белый, коричневый, серый\none (1), two (2), three (3), four (4), five (5), six (6), seven (7), eight (8), nine (9), ten (10)\neleven (11), twelve (12), thirteen (13), fourteen (14), fifteen (15), sixteen (16), seventeen (17), eighteen (18), nineteen (19), twenty (20).',
      },
      {
        heading: 'Как знакомиться и понимать команды учителя',
        text: 'Чтобы познакомиться, скажи: «What’s your name?» (Как тебя зовут?) и ответь: «My name is…» или «I’m…». Вежливый вопрос: «How are you?» — «I’m fine, thanks!» (У меня всё хорошо, спасибо!). Команды в классе: Stand up (встаньте), Sit down (сядьте), Open/Close your books (откройте/закройте учебники), Listen and repeat (слушайте и повторяйте).',
      },
    ],
    [
      '— Hello! What’s your name? — Hi! I’m Kate. Nice to meet you!',
      '— Nice to meet you too! How are you? — I’m great, thank you.',
      'Spell your name, please! — K-A-T-E.',
    ],
    'Запомни хитрое написание чисел 13–19: все они заканчиваются на -teen (thirteen, fifteen, eighteen — с одной t!).',
    [
      { question: 'Как спросить по-английски «Как тебя зовут?»?', options: ['What’s your name?', 'How old are you?', 'Where are you from?'], correctIndex: 0, explanation: 'Для знакомства используется вопрос What’s your name?' },
      { question: 'Как переводится слово friend?', options: ['Друг', 'Цвет', 'Имя'], correctIndex: 0, explanation: 'friend — друг, friends — друзья.' },
      { question: 'Какой суффикс у английских чисел от 13 до 19?', options: ['-teen', '-ty', '-ing'], correctIndex: 0, explanation: 'Например: fourteen (14), seventeen (17), nineteen (19).' },
    ]
  ),
  mk(
    'en-1a',
    'Module 1 · School Days',
    '1a',
    'School! (Школьные предметы и дни недели)',
    'Все школьные предметы, принадлежности, дни недели и как рассказывать о расписании.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'school — школа\nsubject — учебный предмет\ntimetable — расписание уроков\nEnglish — английский язык\nMaths — математика\nScience — естествознание (природоведение)\nHistory — история\nGeography — география\nArt — ИЗО (рисование)\nMusic — музыка\nPE (Physical Education) — физкультура\nIT (Information Technology) — информатика\nfavourite — любимый\nMonday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday — пн, вт, ср, чт, пт, сб, вс.',
      },
      {
        heading: 'Правило предлогов и заглавной буквы',
        text: 'В английском языке ВСЕ дни недели пишутся С БОЛЬШОЙ БУКВЫ (Monday, Friday). Когда говорим, В какой день проходит урок, всегда ставим предлог ON: on Monday, on Tuesday. Слово Maths имеет букву -s на конце, но в английском считается единственным числом (Maths IS interesting!).',
      },
    ],
    [
      'My favourite subject is History. — Мой любимый предмет — история.',
      'We have English on Monday, Wednesday and Friday.',
      'Art is on Room C. Maths is my first lesson.',
    ],
    'Секрет предлога: с ДНЯМИ недели (Monday, Sunday) всегда стоит маленький дружок ON!',
    [
      { question: 'Какой предлог нужен с днём недели (___ Friday)?', options: ['on', 'in', 'at'], correctIndex: 0, explanation: 'С днями недели всегда используется предлог on.' },
      { question: 'Как переводится предмет Science?', options: ['Естествознание', 'Физкультура', 'Рисование'], correctIndex: 0, explanation: 'Science — наука о природе, физике, биологии.' },
      { question: 'Как правильно писать дни недели по-английски?', options: ['Всегда с заглавной буквы', 'Со строчной', 'В кавычках'], correctIndex: 0, explanation: 'Monday, Tuesday, Wednesday всегда пишутся с большой буквы.' },
    ]
  ),
  mk(
    'en-1b',
    'Module 1 · School Days',
    '1b',
    'First day! (Артикли a/an, личные местоимения и глагол to be)',
    'Школьные вещи, выбор артикля a/an по звуку и спряжение самого главного глагола to be.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'school bag — школьный рюкзак\npencil case — пенал\nruler — линейка\neraser / rubber — ластик\nsharpener — точилка\nnotebook — тетрадь\natlas — атлас\nblackboard — классная доска\ncrayon — цветной мелок\npen / pencil — ручка / карандаш\nstudent — ученик\nclassmate — одноклассник\ngrade / class — класс.',
      },
      {
        heading: 'Артикли a / an',
        text: 'Неопределённый артикль ставится только перед исчисляемыми существительными в единственном числе. Выбор идёт НЕ по букве, а ПО ЗВУКУ! Перед согласным звуком — a (a book, a ruler, a uniform [ju:]). Перед гласным звуком — an (an apple, an eraser, an orange, an hour [aʊə]).',
      },
      {
        heading: 'Глагол to be (am / is / are)',
        text: 'В русском мы говорим «Я ученик», а в английском обязательно нужен глагол-связка «быть»: I am (I’m), He/She/It is (’s), We/You/They are (’re). В отрицании добавляем not (am not, isn’t, aren’t). В вопросе глагол выходит вперёд (Are you in Class 5B?).',
      },
    ],
    [
      'It is an orange pencil case. This is a blue atlas.',
      'Tom and Ann ARE friends. — Are they classmates? — Yes, they are!',
      'She ISN’T 12 years old. She is 11.',
    ],
    'Запомни «волшебное правило»: всегда выбирай a/an по ПЕРВОМУ ЗВУКУ слова (an atlas, an hour, a uniform).',
    [
      { question: 'Выбери верный артикль: ___ eraser', options: ['an', 'a', 'никакой'], correctIndex: 0, explanation: 'eraser начинается с гласного звука [ɪ].' },
      { question: 'Вставь форму глагола to be: Mark and Kate ___ in Class 5A.', options: ['are', 'is', 'am'], correctIndex: 0, explanation: 'Mark and Kate = they → are.' },
      { question: 'Как переводится слово sharpener?', options: ['Точилка', 'Ластик', 'Линейка'], correctIndex: 0, explanation: 'sharp — острый; sharpener — точилка для карандашей.' },
    ]
  ),
  mk(
    'en-1c',
    'Module 1 · School Days',
    '1c–1d',
    'Favourite subjects & Schools in England',
    'Как устроены школы в Англии (Primary, Secondary, Sixth Form) и как рассказать о себе.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'primary school — начальная школа (5–11 лет)\nsecondary school — средняя школа (11–16 лет)\nsixth form — старшие классы (16–18 лет)\nuniversity — университет\nbreak — перемена\nage — возраст\nbecause — потому что\ninteresting — интересный\neasy / difficult — лёгкий / трудный\nbest friend — лучший друг.',
      },
      {
        heading: 'Короткий рассказ о себе и школе',
        text: 'Чтобы рассказать о возрасте, в английском используют глагол to be (НЕ have!): I am 11 years old. Когда хочешь объяснить, почему любишь предмет, используй союз because (потому что): My favourite subject is English because it is interesting.',
      },
    ],
    [
      'How old are you? — I’m eleven years old.',
      'In England, children start primary school at the age of five.',
    ],
    'Никогда не говори «I have 11 years» — правильно ТОЛЬКО «I am 11 years old»!',
    [
      { question: 'Как правильно сказать по-английски «Мне 11 лет»?', options: ['I am 11 years old.', 'I have 11 years.', 'I 11 years.'], correctIndex: 0, explanation: 'Возраст передаётся глаголом to be (am/is/are).' },
      { question: 'Как переводится слово break в школьной теме?', options: ['Перемена', 'Учебник', 'Оценка'], correctIndex: 0, explanation: 'break — перерыв между уроками.' },
      { question: 'Как называется средняя школа в Англии (11–16 лет)?', options: ['Secondary school', 'Primary school', 'University'], correctIndex: 0, explanation: 'Сначала Primary, потом Secondary, затем Sixth form.' },
    ]
  ),
  mk(
    'en-2a',
    'Module 2 · That’s Me!',
    '2a',
    'I’m from… (Страны, национальности и have got / has got)',
    'Названия стран и национальностей, а также как говорить о том, что у тебя есть (have got / has got).',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'Russia — Russian (Россия — русский)\nthe UK — British (Великобритания — британец)\nthe USA — American (США — американец)\nCanada — Canadian (Канада — канадец)\nAustralia — Australian (Австралия — австралиец)\nFrance — French (Франция — француз)\nJapan — Japanese (Япония — японец)\nNew Zealand — New Zealander\nfrom — из (откуда-то).',
      },
      {
        heading: 'Конструкция have got / has got (иметь)',
        text: 'Для I / we / you / they ставим HAVE GOT (haven’t got). Для he / she / it ставим HAS GOT (hasn’t got). В вопросе have/has выносим в начало: Has she got a guitar? — Yes, she has / No, she hasn’t.',
      },
    ],
    [
      'Where are you from? — I’m from Russia. I’m Russian.',
      'She has got a red bike. We haven’t got a skateboard.',
    ],
    'Перед названиями стран UK и USA всегда ставится артикль THE (the UK, the USA), а перед Russia и Canada — нет!',
    [
      { question: 'Вставь нужную форму: My brother ___ a new guitar.', options: ['has got', 'have got', 'is got'], correctIndex: 0, explanation: 'My brother = he → has got.' },
      { question: 'Какая национальность у жителя Японии (Japan)?', options: ['Japanese', 'Canadian', 'French'], correctIndex: 0, explanation: 'Japan — Japanese.' },
      { question: 'Перед какими странами обязателен артикль the?', options: ['the UK, the USA', 'the Russia, the France', 'the Canada, the Japan'], correctIndex: 0, explanation: 'Обычно артикль the стоит перед составными названиями стран.' },
    ]
  ),
  mk(
    'en-2b',
    'Module 2 · That’s Me!',
    '2b',
    'My things (Личные вещи и множественное число)',
    'Слова для игрушек и гаджетов и все правила образования множественного числа.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'helmet — шлем\nbicycle / bike — велосипед\nskateboard — скейтборд\nroller skates — роликовые коньки\ndigital camera — цифровой фотоаппарат\nguitar — гитара\nwatch — наручные часы\nhandbag — сумочка\ngloves — перчатки\nscarf — шарф\ntrainers — кроссовки\ncap — кепка\ncomic book — комикс.',
      },
      {
        heading: 'Правила множественного числа (Plurals)',
        text: 'Обычно добавляем -s (cap → caps). После -s, -ss, -sh, -ch, -x, -o добавляем -es (watch → watches, box → boxes). Если слово кончается на согласную + y, меняем y на -ies (lady → ladies). Если на -f/-fe, часто меняется на -ves (scarf → scarves). Исключения: child → children, man → men, woman → women, foot → feet, tooth → teeth, mouse → mice.',
      },
    ],
    [
      'one watch → two watches; one toy → two toys (перед y гласная o!).',
      'one scarf → two scarves; one child → three children.',
    ],
    'Запомни ловушку: пиши children, men, feet БЕЗ буквы -s на конце!',
    [
      { question: 'Как правильно перевести слово trainers?', options: ['Кроссовки', 'Перчатки', 'Шлем'], correctIndex: 0, explanation: 'trainers — спортивная обувь (кроссовки).' },
      { question: 'Какое множественное число у слова child?', options: ['children', 'childs', 'childes'], correctIndex: 0, explanation: 'child → children — важное исключение.' },
      { question: 'Выбери правильное множественное число: watch → ___', options: ['watches', 'watchs', 'watchies'], correctIndex: 0, explanation: 'После -ch добавляем -es.' },
    ]
  ),
  mk(
    'en-2c',
    'Module 2 · That’s Me!',
    '2c',
    'My collection (Числа 21–100 и this / that / these / those)',
    'Как считать до ста и уверенно различать близкие и далёкие предметы.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'collection — коллекция\nstamp — почтовая марка\ncoin — монета\nkey ring — брелок\nstuffed animal — мягкая игрушка\nmask — маска\nhat — шляпа\nproud of — гордиться (кем/чем)\ntwenty (20), thirty (30), forty (40), fifty (50), sixty (60), seventy (70), eighty (80), ninety (90), a hundred (100).',
      },
      {
        heading: 'Указательные местоимения',
        text: 'Если предмет БЛИЗКО: this (этот, ед. ч.), these (эти, мн. ч.). Если предмет ДАЛЕКО: that (тот, ед. ч.), those (те, мн. ч.).',
      },
    ],
    [
      'I’ve got a coin collection. I’m proud of it!',
      'This is my cap (в руках). Those are my friends (далеко).',
    ],
    'Коварное слово: forty (40) пишется БЕЗ буквы u, хотя four (4) и fourteen (14) — с буквой u!',
    [
      { question: 'Как сказать «те книги (далеко, мн. ч.)»?', options: ['those books', 'these books', 'this book'], correctIndex: 0, explanation: 'those = далеко + множественное число.' },
      { question: 'Как переводится слово coin?', options: ['Монета', 'Марка', 'Брелок'], correctIndex: 0, explanation: 'stamp — марка, coin — монета.' },
      { question: 'Какое написание числа 40 правильное?', options: ['forty', 'fourty', 'fortee'], correctIndex: 0, explanation: 'forty пишется без u.' },
    ]
  ),
  mk(
    'en-3a',
    'Module 3 · My Home, My Castle',
    '3a',
    'At home (Комнаты, этажи и порядковые числительные)',
    'Как называть части дома, свой этаж и правильно строить порядковые числа 1st–20th.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'block of flats — многоквартирный дом\nflat / apartment — квартира\nfloor — этаж / пол\nbedroom — спальня\nliving room — гостиная\nkitchen — кухня\nbathroom — ванная комната\ndining room — столовая\nhall — прихожая\ngarden — сад\ngarage — гараж\nbalcony — балкон\nstairs — лестница.',
      },
      {
        heading: 'Порядковые числительные',
        text: '1st — the first, 2nd — the second, 3rd — the third, 4th — the fourth, 5th — the fifth, 8th — the eighth, 9th — the ninth, 12th — the twelfth, 20th — the twentieth. Перед порядковым числительным почти всегда ставится артикль THE!',
      },
    ],
    [
      'We live on the third floor in a big block of flats.',
      'В Великобритании первый этаж называют the ground floor, а следующий за ним — the first floor!',
    ],
    'Слово floor (этаж) всегда дружит с предлогом ON: on the second floor.',
    [
      { question: 'Как переводится слово living room?', options: ['Гостиная', 'Спальня', 'Кухня'], correctIndex: 0, explanation: 'living room — общая комната для отдыха и гостей.' },
      { question: 'Как правильно сказать «на втором этаже»?', options: ['on the second floor', 'in the two floor', 'at the second floor'], correctIndex: 0, explanation: 'С этажом используется on + the + порядковое число.' },
      { question: 'Какое слово соответствует 3rd (третий)?', options: ['third', 'three', 'thirteenth'], correctIndex: 0, explanation: '1st first, 2nd second, 3rd third.' },
    ]
  ),
  mk(
    'en-3b',
    'Module 3 · My Home, My Castle',
    '3b',
    'Move in! (Мебель и конструкция there is / there are)',
    'Слова для мебели и бытовой техники, а также как сказать «в комнате есть…».',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'sofa — диван\narmchair — кресло\nbed — кровать\nwardrobe — шкаф для одежды\nbookcase — книжный шкаф\ndesk — письменный стол\nchair — стул\ncarpet — ковёр\ncurtains — шторы\ncooker — плита\nfridge — холодильник\nsink — раковина\nwashbasin — умывальник\nbath — ванна\nmirror — зеркало\nlamp — лампа.',
      },
      {
        heading: 'Оборот there is / there are',
        text: 'Когда называем, что где находится, начинаем с there is (для ОДНОГО предмета) или there are (для НЕСКОЛЬКИХ). Отрицание: there isn’t / there aren’t. Вопрос: Is there a…? / Are there any…?',
      },
    ],
    [
      'There is a carpet on the floor. There isn’t a TV in my bedroom.',
      'There are four chairs in the kitchen. Are there any books on the desk?',
    ],
    'Русский перевод такого предложения всегда начинай с КОНЦА (с места): «На полу есть ковёр»!',
    [
      { question: 'Как переводится слово wardrobe?', options: ['Шкаф для одежды', 'Холодильник', 'Ковёр'], correctIndex: 0, explanation: 'bookcase — книжный шкаф, wardrobe — платяной шкаф.' },
      { question: 'Выбери правильный оборот: ___ two armchairs in the living room.', options: ['There are', 'There is', 'They is'], correctIndex: 0, explanation: 'two armchairs — множественное число → There are.' },
      { question: 'Как переводится слово curtains?', options: ['Шторы', 'Зеркало', 'Плита'], correctIndex: 0, explanation: 'curtains висят на окне.' },
    ]
  ),
  mk(
    'en-3c',
    'Module 3 · My Home, My Castle',
    '3c',
    'My bedroom (Предлоги места)',
    'Точно описываем, где лежит каждый предмет в комнате с помощью предлогов места.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'in — в (внутри)\non — на (поверхности)\nunder — под\nbehind — сзади, за\nnext to — рядом с\nin front of — перед (спереди)\nbetween — между (двумя предметами)\nposter — плакат\nwindow — окно\nwall — стена\ncoffee table — журнальный столик.',
      },
      {
        heading: 'Как правильно строить фразу',
        text: 'Предмет + is/are + предлог + место: My desk is next to the window. My shoes are under the bed. Между двух предметов — обязательно between A and B.',
      },
    ],
    [
      'There is a big poster on the wall.',
      'The sofa is between the armchair and the window.',
    ],
    'Не путай пару противоположностей: in front of (ПЕРЕД) ↔ behind (ПОЗАДИ).',
    [
      { question: 'Как сказать «за дверью» (позади двери)?', options: ['behind the door', 'in front of the door', 'under the door'], correctIndex: 0, explanation: 'behind переводится «за, позади».' },
      { question: 'Какой предлог нужен: «между столом и кроватью»?', options: ['between', 'next to', 'on'], correctIndex: 0, explanation: 'between всегда означает положение между двумя объектами.' },
      { question: 'Как переводится выражение next to?', options: ['Рядом с', 'Внутри', 'Над'], correctIndex: 0, explanation: 'Например: next to the window — рядом с окном.' },
    ]
  ),
  mk(
    'en-4a',
    'Module 4 · Family Ties',
    '4a',
    'My family! (Семья, глагол can и объектные местоимения)',
    'Родственники, характер, глагол can (уметь) и местоимения me, him, her, us, them.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'parents — родители\nmother (mum) / father (dad) — мама / папа\nbrother / sister — брат / сестра\ngrandmother (grandma) / grandfather (grandpa) — бабушка / дедушка\nkind — добрый\nfunny — смешной, забавный\nclever — умный\nfriendly — дружелюбный\ncaring — заботливый\nnoisy — шумный\nnaughty — непослушный\nsweet — милый\ncool — классный.',
      },
      {
        heading: 'Глагол can / can’t и объектные местоимения',
        text: 'can выражает умение: I can swim. He can’t drive. После can НЕ ставят to и НЕ добавляют -s! Объектные местоимения (кого? кому?): I→me, you→you, he→him, she→her, it→it, we→us, they→them.',
      },
    ],
    [
      'My sister is very clever and kind. She can speak French.',
      'Look at him! Give us a pen, please.',
    ],
    'Запомни пару ошибок: НЕ говори «She cans» и НЕ говори «can to swim»!',
    [
      { question: 'Как переводится прилагательное caring?', options: ['Заботливый', 'Шумный', 'Непослушный'], correctIndex: 0, explanation: 'care — забота; caring — заботливый.' },
      { question: 'Выбери грамматически правильное предложение:', options: ['My dad can play chess.', 'My dad cans play chess.', 'My dad can to play chess.'], correctIndex: 0, explanation: 'После can всегда идёт чистая форма глагола.' },
      { question: 'Замени слово Tom на местоимение: I see ___ at school.', options: ['him', 'he', 'his'], correctIndex: 0, explanation: 'После глагола ставится объектное местоимение him.' },
    ]
  ),
  mk(
    'en-4b',
    'Module 4 · Family Ties',
    '4b–4c',
    'Who’s who? (Внешность и притяжательный падеж ’s)',
    'Как описать рост, волосы и глаза человека и сказать, кому принадлежит вещь.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'tall / short — высокий / невысокий\nslim / plump — стройный / полный\nfair / dark / red hair — светлые / тёмные / рыжие волосы\nlong / short hair — длинные / короткие волосы\nblue / green / brown eyes — голубые / зелёные / карие глаза\nmoustache — усы\nbeard — борода\nglasses — очки\npet — домашний питомец.',
      },
      {
        heading: 'Притяжательный падеж (’s и ’)',
        text: 'Чтобы сказать «чей?», к слову в ед. числе добавляем ’s (Ann’s bag — сумка Анны). К слову во мн. числе на -s добавляем только апостроф ’ (my parents’ car). К исключениям мн. числа без -s добавляем ’s (children’s room).',
      },
    ],
    [
      'She is slim with long fair hair and green eyes.',
      'Whose bike is this? — It’s my brother’s bike.',
    ],
    'Запомни разницу: hair (волосы) в английском всегда ЕДИНСТВЕННОГО числа: Her hair IS long!',
    [
      { question: 'Как переводится слово beard?', options: ['Борода', 'Усы', 'Очки'], correctIndex: 0, explanation: 'moustache — усы, beard — борода.' },
      { question: 'Выбери верную фразу «дом моих бабушки и дедушки (grandparents)»:', options: ['my grandparents’ house', 'my grandparents’s house', 'my grandparent house'], correctIndex: 0, explanation: 'К мн. числу на -s ставится только апостроф.' },
      { question: 'Какое слово означает «невысокий» (о росте)?', options: ['short', 'slim', 'tall'], correctIndex: 0, explanation: 'tall — высокий, short — невысокий.' },
    ]
  ),
  mk(
    'en-5a',
    'Module 5 · World Animals',
    '5a',
    'Amazing creatures (Животные и Present Simple)',
    'Названия диких животных со всего света и настоящее простое время (утверждения).',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'lion — лев\ntiger — тигр\nelephant — слон\ncobra — кобра\ndeer — олень\nrhino — носорог\ncrocodile — крокодил\nleopard — леопард\ncamel — верблюд\nbear — медведь\nkoala — коала\nkangaroo — кенгуру\npenguin — пингвин\nstripe — полоска\nhunt — охотиться\nweigh — весить\nleaf (мн. leaves) — лист.',
      },
      {
        heading: 'Present Simple (утверждения)',
        text: 'Используем для фактов природы и обычных привычек. С I / we / you / they глагол не меняется. С he / she / it (одно животное!) добавляем -s / -es: lives, eats, hunts, washes, flies.',
      },
    ],
    [
      'A tiger has got black stripes. It hunts at night.',
      'Koalas live in Australia and eat eucalyptus leaves.',
    ],
    'Всегда проверяй подлежащее: ОДИН зверь (a lion = it) → глагол с -S!',
    [
      { question: 'Как переводится слово rhino?', options: ['Носорог', 'Олень', 'Верблюд'], correctIndex: 0, explanation: 'rhino — сокращение от rhinoceros (носорог).' },
      { question: 'Выбери верную форму: A penguin ___ in Antarctica.', options: ['lives', 'live', 'living'], correctIndex: 0, explanation: 'A penguin = it → добавляем -s.' },
      { question: 'Как переводится глагол hunt?', options: ['Охотиться', 'Спать', 'Плавать'], correctIndex: 0, explanation: 'Lions hunt big animals.' },
    ]
  ),
  mk(
    'en-5b',
    'Module 5 · World Animals',
    '5b–5c',
    'At the zoo & My pet (Части тела, вопросы и отрицания Present Simple)',
    'Как устроены животные и как строить отрицания и вопросы с do / does.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'neck — шея\nwing — крыло\nfeathers — перья\nbeak — клюв\ntail — хвост\npaw — лапа\nfur — мех\ntusk — бивень\ntrunk — хобот\nmane — грива\nleg — нога\ntortoise — сухопутная черепаха\nguinea pig — морская свинка\nbudgie — волнистый попугайчик\ngoldfish — золотая рыбка.',
      },
      {
        heading: 'Do / Does и Don’t / Doesn’t',
        text: 'С I/we/you/they нужны do / don’t. С he/she/it нужны does / doesn’t. ВАЖНО: как только появился помощник does/doesn’t, окончание -s у главного глагола ИСЧЕЗАЕТ!',
      },
    ],
    [
      'Does a giraffe have a long neck? — Yes, it does.',
      'Elephants don’t eat meat. A snake doesn’t have legs.',
    ],
    'Запомни как правило «пылесоса»: слово does забирает букву -S себе — больше нигде -s не пиши!',
    [
      { question: 'Как переводится слово trunk у слона?', options: ['Хобот', 'Бивень', 'Хвост'], correctIndex: 0, explanation: 'trunk — хобот, tusks — бивни.' },
      { question: 'Выбери правильный вопрос:', options: ['Does a koala eat leaves?', 'Does a koala eats leaves?', 'Do a koala eat leaves?'], correctIndex: 0, explanation: 'С does основной глагол пишется без -s.' },
      { question: 'Какое животное называют guinea pig?', options: ['Морская свинка', 'Золотая рыбка', 'Черепаха'], correctIndex: 0, explanation: 'Частый домашний питомец.' },
    ]
  ),
  mk(
    'en-6a',
    'Module 6 · Round the Clock',
    '6a',
    'Wake up! (Распорядок дня, время и предлоги at/in/on)',
    'Как описывать свой день с утра до вечера и безошибочно называть время по часам.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'get up — вставать\nhave breakfast / lunch / dinner — завтракать / обедать / ужинать\ngo jogging — бегать трусцой\ngo to school — идти в школу\ndo homework — делать уроки\nwork on the computer — работать за компьютером\nwatch a DVD / TV — смотреть телевизор\ngo shopping — ходить за покупками\ngo to bed — ложиться спать\nquarter — четверть (15 минут)\nhalf past — половина (после часа).',
      },
      {
        heading: 'Предлоги времени at / in / on',
        text: 'AT — точное время, night, noon, the weekend (at 7:30, at night). IN — части дня, месяцы, сезоны, годы (in the morning, in summer, in 2026). ON — дни недели и даты (on Monday, on 1st September).',
      },
    ],
    [
      'I get up at seven o’clock in the morning.',
      'It’s half past eight (8:30). It’s quarter to nine (8:45). It’s quarter past nine (9:15).',
    ],
    'Запомни часы: PAST = прошло после часа (9:15 = quarter past 9), TO = осталось до следующего часа (8:45 = quarter to 9).',
    [
      { question: 'Какое время означает quarter past ten?', options: ['10:15', '9:45', '10:30'], correctIndex: 0, explanation: 'Четверть часа (15 минут) после десяти.' },
      { question: 'Вставь правильный предлог: ___ the afternoon', options: ['in', 'on', 'at'], correctIndex: 0, explanation: 'С частями дня (кроме night!) ставится in.' },
      { question: 'Как переводится фраза go jogging?', options: ['Бегать трусцой', 'Ужинать', 'Спать'], correctIndex: 0, explanation: 'Утренняя или вечерняя пробежка.' },
    ]
  ),
  mk(
    'en-6b',
    'Module 6 · Round the Clock',
    '6b–6c',
    'At work & Weekends (Профессии и Present Continuous)',
    'Кем работают взрослые и как рассказать, что человек делает прямо сейчас.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'baker — пекарь\ndoctor — врач\nmechanic — механик\npainter — художник / маляр\npostman — почтальон\ntaxi driver — водитель такси\nteacher — учитель\nwaiter — официант\nhospital — больница\ngarage — автосервис\nrepair — чинить\ndeliver letters — разносить письма\nplant flowers — сажать цветы\nmake phone calls — звонить по телефону.',
      },
      {
        heading: 'Present Continuous (прямо сейчас)',
        text: 'Слова-сигналы: now, right now, at the moment, Look!, Listen! Формула: am / is / are + глагол-ing. Если глагол кончается на -e (make), буква e выпадает → making. В коротких словах (run, swim, sit) последняя согласная удваивается → running, swimming.',
      },
    ],
    [
      'Look! The baker is making bread now.',
      'What are you doing? — I’m planting flowers in the garden.',
    ],
    'Всегда проверяй обе детали Present Continuous: помощник (am/is/are) + хвостик (-ing)!',
    [
      { question: 'Кто такой postman?', options: ['Почтальон', 'Официант', 'Пекарь'], correctIndex: 0, explanation: 'He delivers letters — он разносит письма.' },
      { question: 'Выбери правильную форму прямо сейчас: Listen! The birds ___.', options: ['are singing', 'singing', 'sings'], correctIndex: 0, explanation: 'Нужен вспомогательный глагол are + окончание -ing.' },
      { question: 'Как правильно добавить -ing к глаголу make?', options: ['making', 'makeing', 'makking'], correctIndex: 0, explanation: 'Немая буква -e на конце выпадает.' },
    ]
  ),
  mk(
    'en-7a',
    'Module 7 · In All Weathers',
    '7a',
    'Year after year (Погода, месяцы и времена года)',
    'Все 12 месяцев, сезоны и выражения, чтобы точно описать любую погоду.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'spring / summer / autumn / winter — весна / лето / осень / зима\nJanuary, February, March, April, May, June, July, August, September, October, November, December\nsunny — солнечно\nrainy — дождливо\nwindy — ветрено\ncloudy — облачно\nwarm — тепло\nhot — жарко\ncold — холодно\nfreezing — морозно\nfabulous — чудесный\npick flowers — рвать цветы\nrake leaves — сгребать листья\nmake a snowman — лепить снеговика.',
      },
      {
        heading: 'Как спросить о погоде',
        text: 'Вопрос: «What’s the weather like today?» (Какая сегодня погода?). Ответ начинай с «It’s…»: It’s warm and sunny. / It’s snowing. Все названия месяцев пишутся С БОЛЬШОЙ БУКВЫ и идут с предлогом IN (in July, in winter).',
      },
    ],
    [
      'In autumn it is windy and rainy. We rake leaves in the garden.',
      'In January it is freezing and snowy in Russia.',
    ],
    'Запомни разницу: It’s cloudy (облачно, прилагательное), It’s raining (прямо сейчас идёт дождь, глагол).',
    [
      { question: 'Как переводится слово freezing?', options: ['Очень холодно, морозно', 'Жарко', 'Солнечно'], correctIndex: 0, explanation: 'freeze — замерзать; freezing — лютый мороз.' },
      { question: 'Какой предлог нужен с месяцем (___ May)?', options: ['in', 'on', 'at'], correctIndex: 0, explanation: 'С месяцами и сезонами используется предлог in.' },
      { question: 'Как переводится фраза rake leaves?', options: ['Сгребать листья', 'Лепить снеговика', 'Плавать в море'], correctIndex: 0, explanation: 'Осеннее занятие в саду.' },
    ]
  ),
  mk(
    'en-7b',
    'Module 7 · In All Weathers',
    '7b–7c',
    'Dress right! (Одежда и сравнение Present Simple vs Continuous)',
    'Названия одежды и главное грамматическое правило: привычка против действия прямо сейчас.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'jacket — куртка\ncoat — пальто\njumpers / sweater — свитер\nshirt / T-shirt — рубашка / футболка\nblouse — блузка\nskirt — юбка\ndress — платье\ntrousers — брюки\njeans — джинсы\nshorts — шорты\nboots — сапоги\nshoes — туфли\numbrella — зонт\nsunglasses — солнечные очки\nlight / heavy — лёгкий / тяжёлый.',
      },
      {
        heading: 'Present Simple или Present Continuous?',
        text: 'Present Simple — регулярное действие (every day, usually, often, always, never). Present Continuous — действие прямо сейчас или временно сегодня (now, at the moment, today, Look!).',
      },
    ],
    [
      'I usually wear a sweater in winter, but today I’m wearing a T-shirt.',
      'Take your umbrella! It’s raining now.',
    ],
    'Слова trousers, jeans, shorts всегда во множественном числе: These jeans ARE blue!',
    [
      { question: 'Как переводится слово umbrella?', options: ['Зонт', 'Пальто', 'Сапоги'], correctIndex: 0, explanation: 'Нужен, когда идёт дождь.' },
      { question: 'Выбери верную форму: Look! Anna ___ a red coat today.', options: ['is wearing', 'wears', 'wear'], correctIndex: 0, explanation: 'Слова Look! и today показывают действие сейчас.' },
      { question: 'Выбери верную форму: He always ___ warm boots in winter.', options: ['wears', 'is wearing', 'wearing'], correctIndex: 0, explanation: 'always — сигнал Present Simple.' },
    ]
  ),
  mk(
    'en-8a',
    'Module 8 · Special Days',
    '8a–8b',
    'Celebrations & Master chef (Еда, some/any, much/many)',
    'Праздники, продукты питания и безошибочный выбор a/an/some/any и How much / How many.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'celebrate — праздновать\ndecorate — украшать\nharvest — урожай\nfireworks — фейерверк\nstreet parade — уличный парад\nrice — рис\npasta — макароны\nbread — хлеб\ncheese — сыр\nbutter — масло\nsugar — сахар\nchicken — курица\nfish — рыба\norange / lemon / apple / banana\nonion — лук\ntomato / potato\nbiscuits — печенье\nbottle / carton / packet / bowl / glass — бутылка / коробка / пачка / миска / стакан.',
      },
      {
        heading: 'Исчисляемые, неисчисляемые, some/any, much/many',
        text: 'То, что можно посчитать поштучно (apples, eggs, carrots), — исчисляемое → How MANY? То, что нельзя (milk, sugar, bread, cheese, rice, tea, water), — неисчисляемое → How MUCH? В утверждениях ставим SOME, в отрицаниях и обычных вопросах — ANY.',
      },
    ],
    [
      'How many tomatoes do we need? — How much cheese is there?',
      'There is some milk in the fridge. There isn’t any bread.',
    ],
    'Запомни ловушку: в английском bread, butter, rice, cheese, soup — НЕИСЧИСЛЯЕМЫЕ (никогда не добавляй -s)!',
    [
      { question: 'Какой вопрос правильный для слова rice (рис)?', options: ['How much rice?', 'How many rice?', 'How many rices?'], correctIndex: 0, explanation: 'rice — неисчисляемое существительное.' },
      { question: 'Вставь слово: There aren’t ___ biscuits on the plate.', options: ['any', 'some', 'a'], correctIndex: 0, explanation: 'В отрицательных предложениях используется any.' },
      { question: 'Как переводится слово celebrate?', options: ['Праздновать', 'Покупать', 'Украшать'], correctIndex: 0, explanation: 'decorate — украшать, celebrate — праздновать.' },
    ]
  ),
  mk(
    'en-8c',
    'Module 8 · Special Days',
    '8c',
    'It’s my birthday! (Праздники и вежливые предложения)',
    'Как поздравлять друзей, предлагать угощения и описывать традиции разных стран.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'birthday party — вечеринка по случаю дня рождения\npresent / gift — подарок\ncandles — свечи\nballoon — воздушный шар\ncake — торт\ninvite — приглашать\nwish — желание\nfun — веселье\ndelicious — очень вкусный\nenjoy — наслаждаться.',
      },
      {
        heading: 'Особое правило для Would you like…?',
        text: 'В обычных вопросах мы пишем any, но когда вежливо ПРЕДЛАГАЕМ что-то (Would you like…? — Не хотели бы вы…?) или ПРОСИМ (Can I have…?), всегда ставим SOME!',
      },
    ],
    [
      'Would you like some orange juice? — Yes, please! / No, thank you.',
      'Make a wish and blow out the candles! Happy Birthday!',
    ],
    'Вежливая просьба/предложение = всегда SOME (Would you like some cake?).',
    [
      { question: 'Вставь верное слово: Would you like ___ tea?', options: ['some', 'any', 'a'], correctIndex: 0, explanation: 'В вежливом предложении всегда используется some.' },
      { question: 'Как переводится слово delicious?', options: ['Очень вкусный', 'Сладкий', 'Дорогой'], correctIndex: 0, explanation: 'Этим словом хвалят вкусную еду.' },
      { question: 'Как вежливо принять угощение?', options: ['Yes, please!', 'No, I am not.', 'Here it is.'], correctIndex: 0, explanation: 'Вежливый ответ: Yes, please!' },
    ]
  ),
  mk(
    'en-9a',
    'Module 9 · Modern Living',
    '9a–9b',
    'Going shopping & Let’s go! (Магазины и Past Simple: was / were)',
    'Все магазины города, места отдыха и прошедшее время глагола to be.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'bakery — пекарня (булочная)\nbookshop — книжный магазин\nchemist’s — аптека\nclothes shop — магазин одежды\nflorist’s — цветочный магазин\ngreengrocer’s — овощной магазин\nnewsagent’s — газетный киоск\nshoe shop — обувной магазин\ntoy shop — магазин игрушек\ncinema — кинотеатр\ntheatre — театр\nart gallery — картинная галерея\nzoo — зоопарк\nticket — билет\nadventure film — приключенческий фильм.',
      },
      {
        heading: 'Глагол to be в прошедшем времени (was / were)',
        text: 'am / is → WAS (I, he, she, it). are → WERE (we, you, they). Отрицание: wasn’t / weren’t. Маркеры прошлого: yesterday (вчера), last week (на прошлой неделе), two days ago.',
      },
    ],
    [
      'I was at the bookshop yesterday. They were at the cinema last Sunday.',
      'We can buy fresh bread at the bakery and apples at the greengrocer’s.',
    ],
    'Запомни апостроф ’s в названиях магазинов: florist’s, chemist’s, greengrocer’s!',
    [
      { question: 'Где покупают свежие овощи и фрукты?', options: ['at the greengrocer’s', 'at the florist’s', 'at the chemist’s'], correctIndex: 0, explanation: 'greengrocer’s — овощной магазин.' },
      { question: 'Вставь форму глагола: My friends ___ at the zoo yesterday.', options: ['were', 'was', 'are'], correctIndex: 0, explanation: 'My friends = they → were.' },
      { question: 'Где покупают лекарства?', options: ['at the chemist’s', 'at the bakery', 'at the toy shop'], correctIndex: 0, explanation: 'chemist’s — аптека.' },
    ]
  ),
  mk(
    'en-9c',
    'Module 9 · Modern Living',
    '9c',
    'Don’t miss it! (Must / mustn’t — правила поведения)',
    'Как объяснять правила в музее, школе, библиотеке и кинотеатре.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'be quiet — соблюдать тишину\ntouch — трогать\nphotograph / take photos — фотографировать\nfeed the animals — кормить животных\ndrop litter — бросать мусор\nsign — табличка / знак\nrule — правило\nboring — скучный\nexciting — захватывающий\nscary — страшный.',
      },
      {
        heading: 'Must и Mustn’t',
        text: 'MUST означает строгое правило («обязан, нужно»): You must be quiet in the library. MUSTN’T означает строгий запрет («нельзя!»): You mustn’t touch the paintings in the gallery. После must / mustn’t НЕ ставится частица to!',
      },
    ],
    [
      'You must turn off your phone in the cinema.',
      'You mustn’t feed the animals at the zoo!',
    ],
    'После must и mustn’t глагол всегда «голенький» — без to и без окончаний!',
    [
      { question: 'Какое правило верно для музея?', options: ['You mustn’t touch the exhibits.', 'You must run fast.', 'You mustn’t look at art.'], correctIndex: 0, explanation: 'Экспонаты в музее трогать запрещено.' },
      { question: 'Как переводится выражение drop litter?', options: ['Бросать мусор', 'Делать фото', 'Быть тихим'], correctIndex: 0, explanation: 'litter — мелкий мусор.' },
      { question: 'Какое слово означает «захватывающий, очень интересный»?', options: ['exciting', 'boring', 'scary'], correctIndex: 0, explanation: 'boring — скучный, scary — страшный.' },
    ]
  ),
  mk(
    'en-10a',
    'Module 10 · Holidays',
    '10a',
    'Travel & leisure (Путешествия и виды отдыха)',
    'Лексика для описания отпуска, транспорта и интересных занятий на каникулах.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'beach holiday — пляжный отдых\ncruise — круиз (морское путешествие)\nsafari — сафари\nsightseeing tour — экскурсия по достопримечательностям\nactivity holiday — активный отдых\nplane / train / ship / coach / car — самолёт / поезд / корабль / автобус / машина\nstay at a hotel — жить в отеле\ngo camping — ходить в поход\nbuy souvenirs — покупать сувениры\ntake photos — фотографировать\npassport — паспорт\nsuitcase — чемодан.',
      },
      {
        heading: 'Устойчивые выражения со словом go',
        text: 'Для видов отдыха используем конструкцию GO + V-ing (БЕЗ предлога to!): go swimming, go fishing, go camping, go hiking, go sightseeing, go shopping.',
      },
    ],
    [
      'We are going to travel by plane and stay at a hotel near the sea.',
      'I love sightseeing tours because I like ancient castles.',
    ],
    'С транспортом используется предлог BY (by train, by plane, by car), НО пешком — ON foot!',
    [
      { question: 'Как переводится go sightseeing?', options: ['Осматривать достопримечательности', 'Плавать в бассейне', 'Покупать билеты'], correctIndex: 0, explanation: 'sightseeing — экскурсии по интересным местам.' },
      { question: 'Какой предлог нужен: «путешествовать на поезде»?', options: ['by train', 'on train', 'with train'], correctIndex: 0, explanation: 'С видами транспорта ставится предлог by.' },
      { question: 'Как переводится слово suitcase?', options: ['Чемодан', 'Билет', 'Паспорт'], correctIndex: 0, explanation: 'Вещь для упаковки одежды в поездку.' },
    ]
  ),
  mk(
    'en-10b',
    'Module 10 · Holidays',
    '10b–10c',
    'Summer fun & Just a note (Future Simple: will / won’t)',
    'Летние развлечения, короткие записки друзьям и будущее время will / won’t.',
    [
      {
        heading: 'Новые слова (Vocabulary)',
        text: 'sailing — парусный спорт\nwindsurfing — виндсёрфинг\njet skiing — катание на водном мотоцикле\nscuba diving — дайвинг (ныряние с аквалангом)\nsunbathing — загорание на солнце\nwhite water rafting — сплав по горной реке\ntiring — утомительный\ndangerous — опасный\nsunglasses — солнцезащитные очки\nsunscreen — солнцезащитный крем\npostcard — открытка\ntomorrow — завтра\nnext summer — следующим летом.',
      },
      {
        heading: 'Будущее время Future Simple (will / won’t)',
        text: 'Для обещаний, прогнозов погоды и спонтанных решений: подлежащее + WILL (’ll) + глагол. Отрицание: WON’T (= will not). Вопрос: Will you come to the beach? — Yes, I will / No, I won’t.',
      },
    ],
    [
      'Tomorrow it will be sunny and warm. I’ll take my sunglasses!',
      'I won’t forget to send you a postcard from Sochi.',
    ],
    'Запомни главное сокращение Future Simple: will not превращается в WON’T (а не willn’t)!',
    [
      { question: 'Как правильно сокращается will not?', options: ['won’t', 'willn’t', 'isn’t'], correctIndex: 0, explanation: 'will not = won’t — важное правило английского.' },
      { question: 'Как переводится слово dangerous?', options: ['Опасный', 'Утомительный', 'Весёлый'], correctIndex: 0, explanation: 'White water rafting can be dangerous.' },
      { question: 'Как переводится слово postcard?', options: ['Открытка', 'Чемодан', 'Солнцезащитный крем'], correctIndex: 0, explanation: 'Открытку часто отправляют друзьям из путешествия.' },
    ]
  ),
];
