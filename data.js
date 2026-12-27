/* ==========================================================================
   Экономический тренажёр РБ · v6.1 — данные (цели, действия, события)
   ========================================================================== */

/* ---------- Ориентиры расходов по стране (Беларусь, 2026) ----------
   Белстат, III кв. 2026: расходы на потребление — 2084,7 BYN/мес
   на домашнее хозяйство (~2,9 чел.): продукты 35,4%, непродовольственные
   товары 36,2%, услуги 26,2%. Средняя зарплата (начисленная) — 3083,5 BYN.
   Значения по умолчанию и пресеты ниже приведены к этим ориентирам:
   ЖКХ ~180, аренда 1-к. ~1000, продукты 95/нед (семья 2+1),
   транспорт 18/нед, развлечения 30/нед, аптека 60, связь 55,
   спортзал 25, одежда взрослая 80 (+60 супругу), детская 50/70/90,
   бытовая химия 40, страховка здоровья 40, имущества 25.
   Редкие события (SITUATIONS, LIFE_EVENTS, ремонты) — разовые суммы РБ 2026. */

/* ---------- Цели ---------- */
const GOALS = [
  { key: 'phone', name: 'Телефон', cost: 3000, emoji: '📱',
    story: 'iPhone 15 для мамы — она давно мечтает, но стесняется просить.' },
  { key: 'vacation', name: 'Отпуск', cost: 6000, emoji: '🏖️',
    story: 'Поездка в Турцию с семьёй — дети ещё не видели моря.' },
  { key: 'car', name: 'Машина', cost: 22000, emoji: '🚗',
    story: 'Первый автомобиль — свобода ехать куда угодно, когда угодно.' },
  { key: 'apartment', name: 'Квартира', cost: 80000, emoji: '🏠', mode: 'down',
    story: 'Первый взнос 20% — своё жильё, куда никто не выселит. Дальше — ипотека.' }
];
const GOAL_OPTIONS = GOALS.concat([{
  key: 'emergency', name: 'Подушка безопасности', emoji: '🛡️', cost: 0, dynamic: true,
  story: 'Резерв на 3 месяца — чтобы не брать микрозайм в трудную минуту.'
}]);

/* ---------- Черты характера (v7) ---------- */
const TRAITS = [
  { id: 'workaholic', icon: '💼', name: 'Трудоголик', desc: 'Сверхурочные +20% дохода, но стресс растёт на 20% быстрее.',
    mods: { overtimeIncome: 1.2, stress: 1.2 } },
  { id: 'spender', icon: '🛍️', name: 'Транжира', desc: 'Кафе и кино +8 к настроению, но импульсивные покупки дороже на 20%.',
    mods: { leisureMood: 1.3, impulseMul: 1.2 } },
  { id: 'thrifty', icon: '🪙', name: 'Скряга', desc: 'Накопления растут на 5% быстрее, но каждый отдых даёт на 3 настроения меньше.',
    mods: { savingsBonus: 1.05, restMood: 0.7 } },
  { id: 'family', icon: '👨‍👩‍👧', name: 'Семьянин', desc: 'Семейные действия +30% к настроению, но вне дома грустнее.',
    mods: { familyMood: 1.3 } },
  { id: 'health', icon: '🧘', name: 'ЗОЖник', desc: 'Здоровье восстанавливается на 25% сильнее, аптека бесплатна.',
    mods: { healthBonus: 1.25 } },
  { id: 'dreamer', icon: '😊', name: 'Мечтатель', desc: 'Благополучие даёт +2 к настроению каждую неделю, но стресс хуже переносится.',
    mods: { wellbeingMood: 2, stress: 1.1 } }
];

/* ---------- Навыки (v7) ---------- */
const SKILLS = [
  { id: 'fin', icon: '📊', name: 'Финансовая грамотность', max: 5,
    levels: [
      { lvl: 1, bonus: 'Ставка по вкладу +0,5 п.п.' },
      { lvl: 2, bonus: 'Ставка по вкладу +1 п.п.' },
      { lvl: 3, bonus: 'Ставка по вкладу +1,5 п.п.' },
      { lvl: 4, bonus: 'Ставка по вкладу +2 п.п.' },
      { lvl: 5, bonus: 'Ставка по вкладу +2,5 п.п.' }
    ] },
  { id: 'healthS', icon: '💪', name: 'Здоровье', max: 5,
    levels: [
      { lvl: 1, bonus: 'Болезнь −10% стоимости' },
      { lvl: 2, bonus: 'Болезнь −20% стоимости' },
      { lvl: 3, bonus: 'Болезнь −30% стоимости' },
      { lvl: 4, bonus: 'Болезнь −40% стоимости' },
      { lvl: 5, bonus: 'Болезнь −50% стоимости' }
    ] },
  { id: 'emo', icon: '💬', name: 'Эмоции', max: 5,
    levels: [
      { lvl: 1, bonus: 'Стресс растёт на 8% медленнее' },
      { lvl: 2, bonus: 'Стресс растёт на 16% медленнее' },
      { lvl: 3, bonus: 'Стресс растёт на 24% медленнее' },
      { lvl: 4, bonus: 'Стресс растёт на 32% медленнее' },
      { lvl: 5, bonus: 'Стресс растёт на 40% медленнее' }
    ] }
];

/* ---------- Желания и страхи недели (v7) ---------- */
const WISHES = [
  { id: 'save_wish', icon: '💾', title: 'Отложить деньги', desc: 'Переведи хотя бы часть дохода в накопления.',
    check: (g) => (g._transferredThisWeek || 0) > 0,
    reward: (g) => { g.mood = clamp(g.mood + 4, 0, 100); },
    fear: (g) => { g.mood = clamp(g.mood - 4, 0, 100); },
    rewardText: '+4 настроение', fearText: '−4 настроение' },
  { id: 'rest_wish', icon: '🏖️', title: 'Отдохнуть', desc: 'Выбери отдых или прогулку на этой неделе.',
    check: (g) => g.selectedActions.includes('rest') || g.selectedActions.includes('walk'),
    reward: (g) => { g.mood = clamp(g.mood + 5, 0, 100); },
    fear: (g) => { g.stress = clamp((g.stress || 0) + 4, 0, 100); },
    rewardText: '+5 настроение', fearText: '+4 стресс' },
  { id: 'family_wish', icon: '👨‍👩‍👧', title: 'Побыть с семьёй', desc: 'Проведи время с близкими.',
    check: (g) => g.selectedActions.includes('family_out') || g.selectedActions.includes('spouse_date') || g.selectedActions.includes('kids_act'),
    reward: (g) => { g.wellbeing = clamp((g.wellbeing ?? 60) + 4, 0, 100); },
    fear: (g) => { g.family.kidsHappiness = clamp(g.family.kidsHappiness - 5, 0, 100); },
    rewardText: '+4 благополучие', fearText: '−5 счастье детей' },
  { id: 'sport_wish', icon: '💪', title: 'Позаботиться о здоровье', desc: 'Выбери аптеку или отдых.',
    check: (g) => g.selectedActions.includes('pharmacyW') || g.selectedActions.includes('rest'),
    reward: (g) => { g.health = clamp(g.health + 6, 0, 100); },
    fear: (g) => { g.health = clamp(g.health - 3, 0, 100); },
    rewardText: '+6 здоровье', fearText: '−3 здоровье' },
  { id: 'work_wish', icon: '💼', title: 'Подзаработать', desc: 'Возьми подработку или сверхурочные.',
    check: (g) => g.selectedActions.includes('overtime') || g.selectedActions.includes('side') || g.selectedActions.includes('side_offer'),
    reward: (g) => { g.cash += 40; },
    fear: (g) => { g.mood = clamp(g.mood - 3, 0, 100); },
    rewardText: '+40 BYN к кошельку', fearText: '−3 настроение' }
];

const REL_TYPES = ['spouse', 'kids', 'friends'];

/* ---------- Периоды ---------- */
const PERIODS = [
  { key: '3m', label: '3 месяца', weeks: 13, hint: '13 недель' },
  { key: '6m', label: '6 месяцев', weeks: 26, hint: '26 недель' },
  { key: '12m', label: '12 месяцев', weeks: 52, hint: '52 недели' }
];
const START_CASH_PRESETS = [0, 500, 1000, 2000, 5000, 10000];

/* ---------- Константы ---------- */
const DEPOSIT_RATE_REV_WEEK = 0.08 / 52;
const DEPOSIT_RATE_NONREV_WEEK = 0.11 / 52;
// Реальный процент в неделю по 5-недельному «месяцу» тренажёра
const DEPOSIT_RATE_REV_MONTH = 0.08 / 12;
const DEPOSIT_RATE_NONREV_MONTH = 0.11 / 12;
const LOAN_RATE_WEEK = 0.123 / 52;
const MICRO_RATE_WEEK = 0.005;            // 0,5% в неделю ≈ 26% годовых
const MICRO_MIN_PAY_WEEK = 0.005;         // мин. платёж по микрозайму 0,5%/нед (% от остатка)
const LOAN_MIN_PAY_WEEK = 0.10 / 4.33;    // мин. платёж по кредиту ~10% в месяц
const USD_SPREAD = 0.015;
const USD_MONTH_VOLATILITY = 0.03;
const SICK_COST_BASE = 150;
const SICK_COST_INSURED = 60;
const MONTH_NAMES = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const HEATING_MONTHS = [10, 11, 12, 1, 2, 3, 4];
const LIFE_EVENT_CHANCE = 0.28;
const MISSED_PAYMENT_LIMIT = 3;           // столько просрочек подряд → реструктуризация долга

/* ---------- Режимы сложности ---------- */
const DIFFICULTIES = [
  { key: 'sandbox', label: 'Песочница', emoji: '🧸', desc: 'Без случайностей: спокойные недели, меньше болезней и событий.',
    inflationMul: 0.5, eventChance: 0.12, lifeEventChance: 0.15, sickChanceMul: 0.5, shockMonths: [], shockRate: 0 },
  { key: 'normal', label: 'Норма', emoji: '⚖️', desc: 'Баланс реальной жизни: инфляция 6%, события по вероятностям.',
    inflationMul: 1, eventChance: 1, lifeEventChance: LIFE_EVENT_CHANCE, sickChanceMul: 1, shockMonths: [], shockRate: 0 },
  { key: 'crisis', label: 'Кризис', emoji: '🌪️', desc: 'Каждый 6-й месяц — экономический кризис: счета +25%, ставки +3 п.п.',
    inflationMul: 1.5, eventChance: 1.25, lifeEventChance: 0.4, sickChanceMul: 1.3, shockMonths: [3, 6, 9, 12], shockRate: 0.03 }
];

/* ---------- Пресеты персонажа (быстрый старт) ---------- */
const CHARACTERS = [
  { key: 'student', emoji: '🎓', name: 'Студент', desc: 'Живёшь с родителями, подработка, минимум расходов. Учись копить.',
    goals: ['phone'], period: '3m', difficulty: 'sandbox',
    values: { startCash: 500, salary: 1200, salaryMode: 'net', housingType: 'own', rent: 750,
      hasSpouse: '0', spouseIncome: 0, kidsYoung: 0, kidsMid: 0, kidsAdult: 0, catsStart: 0, dogsStart: 0,
      utilitiesMonth: 40, pharmacyMonth: 20, connectMonth: 25, gymMonth: 0, fuelMonth: 0,
      foodWeek: 60, transportWeek: 8, entertainmentWeek: 20, insHealth: true, insProperty: false,
      inflationYear: 6, mortgageDown: 20, mortgageRateDiff: 10.9, mortgageRateAnn: 14.5, usdRate: 3.3, startMonth: null } },
  { key: 'family', emoji: '👨‍👩‍👧', name: 'Молодая семья', desc: 'Супруг(а) и ребёнок, съёмное жильё. Цель — отпуск и подушка.',
    goals: ['vacation', 'emergency'], period: '12m', difficulty: 'normal',
    values: { startCash: 1000, salary: 2800, salaryMode: 'net', housingType: 'rent', rent: 1000,
      hasSpouse: '1', spouseIncome: 1600, kidsYoung: 1, kidsMid: 0, kidsAdult: 0, catsStart: 0, dogsStart: 0,
      utilitiesMonth: 160, pharmacyMonth: 60, connectMonth: 55, gymMonth: 30, fuelMonth: 0,
      foodWeek: 95, transportWeek: 12, entertainmentWeek: 30, insHealth: true, insProperty: false,
      inflationYear: 6, mortgageDown: 20, mortgageRateDiff: 10.9, mortgageRateAnn: 14.5, usdRate: 3.3, startMonth: null } },
  { key: 'pro', emoji: '💼', name: 'Опытный копитель', desc: 'Стабильный доход, своё жильё, питомец. Цель — машина и квартира.',
    goals: ['car', 'apartment'], period: '12m', difficulty: 'crisis',
    values: { startCash: 3000, salary: 4200, salaryMode: 'gross', housingType: 'own', rent: 750,
      hasSpouse: '1', spouseIncome: 2200, kidsYoung: 0, kidsMid: 1, kidsAdult: 0, catsStart: 1, dogsStart: 0,
      utilitiesMonth: 180, pharmacyMonth: 70, connectMonth: 60, gymMonth: 35, fuelMonth: 180,
      foodWeek: 100, transportWeek: 15, entertainmentWeek: 35, insHealth: true, insProperty: true,
      inflationYear: 6, mortgageDown: 20, mortgageRateDiff: 10.9, mortgageRateAnn: 14.5, usdRate: 3.3, startMonth: null } }
];

/* ---------- Недельные вызовы ---------- */
const WEEKLY_CHALLENGES = [
  { id: 'no_cafe', icon: '🍜', title: 'Неделя без кафе',
    desc: 'Не выбирай кафе, кино и хобби на этой неделе.',
    check: (g) => !g.selectedActions.includes('cafe') && !g.selectedActions.includes('cinema') && !g.selectedActions.includes('hobby'),
    reward: (g) => { g.mood = clamp(g.mood + 5, 0, 100); g.cash += 50; },
    rewardText: '+5 настроение, +50 BYN' },
  { id: 'sport_week', icon: '💪', title: 'Спорт-неделя',
    desc: 'Выбери отдых и аптеку (доп.) на этой неделе.',
    check: (g) => g.selectedActions.includes('rest') && g.selectedActions.includes('pharmacyW'),
    reward: (g) => { g.health = clamp(g.health + 10, 0, 100); },
    rewardText: '+10 здоровье' },
  { id: 'work_horse', icon: '💼', title: 'Рабочая лошадка',
    desc: 'Возьми сверхурочные и подработку на этой неделе.',
    check: (g) => g.selectedActions.includes('overtime') && g.selectedActions.includes('side'),
    reward: (g) => { g.cash += 100; },
    rewardText: '+100 BYN премия' },
  { id: 'save_30', icon: '🛡️', title: 'Финансовая дисциплина',
    desc: 'Переведи в накопления ≥30% дохода этой недели.',
    check: (g) => g._transferredThisWeek >= g._incomeThisWeek * 0.3 && g._incomeThisWeek > 0,
    reward: (g) => { g.depositRev += 50; },
    rewardText: '+50 BYN на вклад' },
  { id: 'family_week', icon: '👨‍👩‍👧', title: 'Семейная неделя',
    desc: 'Выход с семьёй + свидание (если есть семья).',
    check: (g) => g.selectedActions.includes('family_out') && (!g.family.spouse || g.selectedActions.includes('spouse_date')),
    reward: (g) => { g.family.kidsHappiness = clamp(g.family.kidsHappiness + 15, 0, 100); g.mood = clamp(g.mood + 8, 0, 100); },
    rewardText: '+15 детское счастье, +8 настроение' },
  { id: 'no_impulse', icon: '🧘', title: 'Дзен',
    desc: 'Не получи ни одного штрафа за пропуск обязательных.',
    check: (g) => (g._penaltiesThisWeek || 0) === 0,
    reward: (g) => { g.mood = clamp(g.mood + 10, 0, 100); },
    rewardText: '+10 настроение' },
  { id: 'frugal', icon: '💰', title: 'Экономная неделя',
    desc: 'Потрать на необязательные действия не более 10% недельного дохода.',
    check: (g) => {
      const optional = g.selectedActions.filter(id => ['cafe', 'cinema', 'hobby', 'family_out', 'spouse_date', 'kids_act'].includes(id));
      let sum = 0;
      if (optional.includes('cafe')) sum += g.weekExpenses.cafe;
      if (optional.includes('cinema')) sum += g.weekExpenses.cinema;
      if (optional.includes('hobby')) sum += g.weekExpenses.hobby;
      if (optional.includes('family_out')) sum += 80;
      if (optional.includes('spouse_date')) sum += 60;
      if (optional.includes('kids_act')) sum += 50;
      return sum <= Math.max(150, g._incomeThisWeek * 0.10);
    },
    reward: (g) => { g.cash += 80; },
    rewardText: '+80 BYN' },
  { id: 'side_offer_week', icon: '🛠️', title: 'Подработка по объявлению',
    desc: 'Прими предложение подработки на этой неделе.',
    check: (g) => g.selectedActions.includes('side_offer'),
    reward: (g) => { g.cash += 50; },
    rewardText: '+50 BYN бонус к подработке' },
  { id: 'pet_breed_week', icon: '🐱', title: 'Потомство',
    desc: 'Сведи питомцев на этой неделе.',
    check: (g) => g.selectedActions.includes('pet_breed'),
    reward: (g) => { g.mood = clamp(g.mood + 5, 0, 100); },
    rewardText: '+5 настроение' }
];

/* ---------- Достижения ---------- */
const ACHIEVEMENTS = [
  { id: 'first_1000', icon: '🥇', title: 'Первая тысяча', desc: 'Накопить 1000 BYN', check: (g) => getSavingsNet() >= 1000 },
  { id: 'no_debt', icon: '🏆', title: 'Без долгов', desc: 'Пройти игру без кредитов', check: (g) => g.phase === 'over' && g.won && !g._everHadDebt },
  { id: 'cushion', icon: '🛡️', title: 'Подушка готова', desc: 'Накопить 3 мес. расходов', check: (g) => getSavingsNet() >= g._emergencyCost && g._emergencyCost > 0 },
  { id: 'investor', icon: '💰', title: 'Инвестор', desc: 'Держать деньги в 3 инструментах одновременно',
    check: (g) => (g.depositRev > 0 ? 1 : 0) + (g.depositNonRev > 0 ? 1 : 0) + (g.usdCash > 0 ? 1 : 0) >= 3 },
  { id: 'speedrun', icon: '🚀', title: 'Скоростной', desc: 'Достичь цели за половину срока',
    check: (g) => g.won && g.week <= Math.ceil(g.maxWeeks / 2) },
  { id: 'zen', icon: '🧘', title: 'Дзен-здоровье', desc: 'Ни разу не заболеть за игру', check: (g) => g.phase === 'over' && g._sickCount === 0 },
  { id: 'zoo', icon: '🐾', title: 'Зоопарк', desc: '2 кошки + 2 собаки', check: (g) => g.pets.cat >= 2 && g.pets.dog >= 2 },
  { id: 'seller', icon: '🌾', title: 'Фермер', desc: 'Продать животное', check: (g) => (g._animalsSold || 0) >= 1 },
  { id: 'breeder', icon: '🐱', title: 'Заводчик', desc: 'Получить котят от вязки', check: (g) => (g._petBreeds || 0) >= 1 },
  { id: 'side_hustler', icon: '🛠️', title: 'Подработчик', desc: 'Принять 2 предложения подработки', check: (g) => (g._sideOffersTaken || 0) >= 2 },
  { id: 'big_family', icon: '👨‍👩‍👧‍👦', title: 'Многодетный', desc: '3+ детей и не обанкротиться', check: (g) => totalKids() >= 3 && !g.bankrupt },
  { id: 'first_week_challenge', icon: '🎯', title: 'Первый вызов', desc: 'Выполнить недельный вызов', check: (g) => (g._challengesCompleted || 0) >= 1 },
  { id: 'challenge_master', icon: '🏅', title: 'Мастер вызовов', desc: 'Выполнить 5 вызовов', check: (g) => (g._challengesCompleted || 0) >= 5 },
  { id: 'saver_streak', icon: '🔥', title: 'Серия сбережений', desc: 'Откладывать 3 недели подряд', check: (g) => (g._savingsStreak || 0) >= 3 },
  { id: 'percent_50', icon: '📈', title: 'Половина пути', desc: 'Накопить 50% цели', check: (g) => getSavingsNet() >= g.totalGoalCost * 0.5 },
  { id: 'percent_90', icon: '🎯', title: 'Почти у цели', desc: 'Накопить 90% цели', check: (g) => getSavingsNet() >= g.totalGoalCost * 0.9 },
  { id: 'perfect_month', icon: '💎', title: 'Идеальный месяц', desc: 'Отложить за месяц ≥ цели', check: (g) => g.monthlySavings >= g.totalGoalCost && g.monthlySavings > 0 },
  { id: 'hard_win', icon: '👑', title: 'Победитель', desc: 'Достичь цели', check: (g) => g.won },
  { id: 'three_stars', icon: '⭐', title: 'Три звезды', desc: 'Выполнить все три цели недели', check: (g) => (g._goalsOfWeekHit || 0) >= 3 },
  { id: 'auto_saver', icon: '🤖', title: 'На автомате', desc: 'Десять недель подряд с автопереводом в накопления', check: (g) => (g._autoSaveStreak || 0) >= 10 }
];

/* ---------- Действия недели ---------- */
/* ---------- Животные: покупка и продажа ---------- */
const ANIMAL_PRICES = {
  cat:        { name: 'Кошка',     buy: 100, sell: 120 },
  dog:        { name: 'Собака',    buy: 200, sell: 220 },
  kindergarten: { name: 'Котёнок', buy: 0,   sell: 150 },
  cattle:     { name: 'Корова',    buy: 2500, sell: 2800 },
  sheep:      { name: 'Овца',      buy: 700, sell: 800 },
  poultry:    { name: 'Курица',    buy: 25, sell: 30 }
};

/* ---------- Магазин вещей (инвентарь можно докупать) ---------- */
const INVENTORY_SHOP = [
  { id: 'phone',  icon: '📱', name: 'Смартфон',             price: 1600 },
  { id: 'bike',   icon: '🚲', name: 'Велосипед',            price: 850 },
  { id: 'tv',     icon: '📺', name: 'Телевизор',            price: 1300 },
  { id: 'laptop', icon: '💻', name: 'Ноутбук',              price: 2700 },
  { id: 'vacuum', icon: '🧹', name: 'Пылесос',              price: 450 },
  { id: 'fridge', icon: '🧊', name: 'Холодильник',          price: 1400 },
  { id: 'washer', icon: '🧺', name: 'Стиральная машина',    price: 1150 },
  { id: 'sofa',   icon: '🛋️', name: 'Диван',                price: 1500 },
  { id: 'coffee', icon: '☕', name: 'Кофемашина',           price: 700 }
];

const ACTIONS_POOL = [
  { id: 'overtime', icon: '⚡', name: 'Сверхурочные', desc: '+25% ставки (к ЗП), −10 настр., −4 здор.', type: 'income' },
  { id: 'side', icon: '💻', name: 'Подработка', desc: '+15% ставки (к ЗП), −2 здоровье', type: 'income' },
  { id: 'rest', icon: '🏖️', name: 'Отдых', desc: '+15 настроение, +5 здоровье, +3 благополучие', type: 'rest' },
  { id: 'food', icon: '🛒', name: 'Продукты (базово)', desc: 'Базовый набор на неделю: +35 к сытости. Без них: сытость −30, −5 здор., −10 настр.', type: 'essential', group: 'Обязательное' },
  { id: 'food_plus', icon: '🥗', name: 'Качественные продукты', desc: 'Мясо, рыба, овощи, фрукты: +50 к сытости, +3 здоровье, +3 настроение', type: 'essential', group: 'Обязательное' },
  { id: 'food_premium', icon: '🍣', name: 'Деликатесы и ресторан', desc: 'Праздничный стол и доставка: +60 к сытости, +6 здоровье, +8 настроение', type: 'essential', group: 'Обязательное' },
  { id: 'transport', icon: '🚌', name: 'Транспорт', desc: 'Проезд на неделю, если нет авто', type: 'essential', group: 'Обязательное', requires: () => !game.hasCar },
  { id: 'cafe', icon: '☕', name: 'Кафе', desc: 'Настроение +8, благополучие +2', type: 'leisure' },
  { id: 'cinema', icon: '🎬', name: 'Кино', desc: 'Настроение +10, благополучие +4', type: 'leisure' },
  { id: 'hobby', icon: '🎁', name: 'Хобби', desc: 'Настроение +7, благополучие +2', type: 'leisure' },
  { id: 'walk', icon: '🚶', name: 'Прогулка', desc: 'Бесплатно, +4 настроение, благополучие +3 (с семьёй +5)', type: 'leisure' },
  { id: 'clothes_new', icon: '👕', name: 'Обновить гардероб', desc: 'Новая одежда и обувь: −180 BYN, +5 настроение, +8 благополучие', type: 'leisure' },
  { id: 'pharmacyW', icon: '💊', name: 'Аптека (доп.)', desc: 'Здоровье +5', type: 'health' },
  { id: 'family_out', icon: '🎡', name: 'Выход с семьёй', desc: '−80 BYN, +15 настроение, +3 здоровье, +6 благополучие', type: 'family', requires: () => game.family.spouse || totalKids() > 0 },
  { id: 'kids_act', icon: '🎨', name: 'Кружок/секция', desc: 'Развитие детей: пропуск — −20 счастье', type: 'family', group: 'Обязательное', requires: () => totalKids() > 0 },
  { id: 'pet_time', icon: '🐾', name: 'Время с питомцем', desc: 'Бесплатно, +5 настроение', type: 'leisure', requires: () => totalPets() > 0 },
  { id: 'friends_meet', icon: '👫', name: 'Встреча с друзьями', desc: '−50 BYN, +8 настроение, +4 благополучие, отношения с друзьями +9', type: 'leisure' },
  { id: 'sport', icon: '🏃', name: 'Спортзал', desc: '−40 BYN, +6 здоровье, −5 стресс, опыт «Здоровье»', type: 'health' },
  { id: 'spouse_date', icon: '💑', name: 'Свидание', desc: '−60 BYN, +12 настроение, +5 благополучие', type: 'family', requires: () => game.family.spouse },
  { id: 'impulse_buy', icon: '🛍️', name: 'Неплановая покупка', desc: 'Вещь, которая не нужна, но хочется. −120 BYN, +12 настр.', type: 'leisure' },
  { id: 'home_workout', icon: '🤸', name: 'Домашняя тренировка', desc: 'Бесплатно: +3 здоровье, −3 стресс, +1 настроение', type: 'health' },
  { id: 'meditate', icon: '🧘', name: 'Медитация', desc: 'Бесплатно: −6 стресс, +3 настроение, +1 благополучие', type: 'leisure' },
  { id: 'read_book', icon: '📖', name: 'Чтение книги', desc: 'Бесплатно: +4 настроение, +2 благополучие, −2 стресс', type: 'leisure' },
  { id: 'home_cinema', icon: '🍿', name: 'Домашний киносеанс', desc: 'Бесплатно: +5 настроение, +2 благополучие, −2 стресс', type: 'leisure' },
  { id: 'call_friends', icon: '📱', name: 'Звонок друзьям', desc: 'Бесплатно: +4 настроение, +2 благополучие, отношения с друзьями +5', type: 'leisure' },
  { id: 'coffee_break', icon: '☕', name: 'Кофе с собой', desc: '−35 BYN, +4 настроение, −2 стресс', type: 'leisure' },
  { id: 'massage', icon: '💆', name: 'Массаж', desc: '−90 BYN, +6 здоровье, −10 стресс, +3 настроение', type: 'health' },
  { id: 'friends_dinner', icon: '🍽️', name: 'Ужин с друзьями', desc: '−70 BYN, +8 настроение, +3 благополучие, отношения с друзьями +8', type: 'leisure' },
  { id: 'delivery_food', icon: '🛵', name: 'Доставка еды', desc: '−55 BYN, +25 сытость, +5 настроение, +1 благополучие', type: 'leisure' },
  { id: 'museum', icon: '🖼️', name: 'Музей или выставка', desc: '−45 BYN, +6 настроение, +3 благополучие', type: 'leisure' }
];

/* ---------- Случайные ситуации недели ---------- */
const SITUATIONS = [
  { text: '🎂 День рождения друга', cash: -80 },
  { text: '🤒 Болезнь', cash: -150, health: -15, insurance: 'health' },
  { text: '🔧 Ремонт техники', cash: -250, insurance: 'property' },
  { text: '🎁 Премия', cash: +200 },
  { text: '📱 Разбился телефон', cash: -180, insurance: 'property' },
  { text: '💰 Нашли деньги', cash: +60 },
  { text: '🎉 Свадьба родственника', cash: -200 },
  { text: '📚 Покупка книги/курса', cash: -70 },
  { text: '🎮 Новая игра', cash: -120, mood: +10 },
  { text: '🛋️ Замена мебели', cash: -300, insurance: 'property' },
  { text: '💼 Внеплановая подработка', cash: +120 },
  { text: '🎁 Подарок от родных', cash: +100, mood: +5 },
  { text: '🚗 Штраф ГАИ', cash: -60, requiresCar: true, insurance: 'property' },
  { text: '🩺 Медосмотр', cash: -50, health: +5 },
  { text: '💡 Выросли счета', cash: -40 },
  { text: '🍕 Пицца с друзьями', cash: -50, mood: +5 },
  { text: '🔧 Прокол колеса', cash: -70, requiresCar: true, insurance: 'property' },
  { text: '👕 Покупка одежды', cash: -150, mood: +8 },
  { text: '📦 Продали старую вещь', cash: +60 },
  { text: '🦷 Стоматолог', cash: -120, health: -5, insurance: 'health' },
  { text: '🐱 Кошка заболела', cash: -80, requiresPet: 'cat' },
  { text: '🐶 Собака погрызла мебель', cash: -100, requiresPet: 'dog' },
  { text: '🐾 Питомец принёс радость', cash: 0, mood: +5, requiresPet: 'any' },
  { text: '🐾 Питомец потерялся', cash: -30, mood: -15, requiresPet: 'any' },
  { text: '🐱 Котята на продажу', cash: +120, requiresPet: 'cat' },
  { text: '👶 Ребёнок заболел', cash: -100, mood: -5, requiresKids: true, insurance: 'health' },
  { text: '🎒 Ребёнок порвал рюкзак', cash: -70, requiresKids: true },
  { text: '🎓 Ребёнок получил пятёрку', cash: 0, mood: +8, requiresKids: true },
  { text: '🛍️ Импульсная покупка', cash: -80, mood: +8, requiresLowMood: true },
  { text: '🍫 Сорвался на сладкое', cash: -30, mood: +4, requiresLowMood: true },
  { text: '🌞 Солнечный день — гуляли в парке', cash: 0, mood: +5, wellbeing: +3 },
  { text: '🧾 Кэшбэк по карте', cash: +45 },
  { text: '🏅 Премия за перевыполнение плана', cash: +250 },
  { text: '🤝 Вернули старый долг', cash: +120 },
  { text: '🎁 Друзья подарили подарок', cash: +70, mood: +4, wellbeing: +2 },
  { text: '🎬 Выиграли билеты в кино', cash: 0, mood: +6, wellbeing: +4 },
  { text: '💡 Установили счётчики — экономия на ЖКУ', cash: +40, mood: +2 },
  { text: '🧹 Генеральная уборка: купили бытовую химию', cash: -50, wellbeing: +2 },
  { text: '🚿 Счёт за воду оказался выше', cash: -60 },
  { text: '🔑 Потеряли ключи — пришлось менять замок', cash: -85 },
  { text: '🚌 Штраф за безбилетный проезд', cash: -40 },
  { text: '📺 Сломался телевизор', cash: -180, insurance: 'property' },
  { text: '🦷 Разболелся зуб', cash: -90, health: -5, insurance: 'health' },
  { text: '💸 Ошибка в коммунальной платёжке', cash: -70 },
  { text: '🪪 Закончился срок паспорта — госпошлина', cash: -55 },
  { text: '🧊 Отключили горячую воду — купили нагреватель', cash: -120 },
  { text: '🎂 Коллеги собрали на подарок', cash: -45 },
  { text: '💡 Экономия на проезде: купили проездной', cash: +25 }
];

/* ---------- Предстоящие события ---------- */
const UPCOMING_POOL = [
  { id: 'birthday_friend', title: 'День рождения друга', icon: '🎂', desc: 'Вас пригласили на день рождения.', cond: () => true,
    options: [ { label: 'Хороший подарок', cash: -100, mood: 8 }, { label: 'Простой подарок', cash: -50, mood: 3 }, { label: 'Открытка', cash: -10, mood: -5 }, { label: 'Проигнорировать', cash: 0, mood: -12 } ] },
  { id: 'wedding', title: 'Свадьба родственника', icon: '💍', desc: 'Родственник женится.', cond: () => true,
    options: [ { label: 'Пойти с подарком', cash: -300, mood: 15 }, { label: 'Только подарок', cash: -150, mood: 0 }, { label: 'Отказаться', cash: 0, mood: -15 } ] },
  { id: 'restaurant', title: 'Приглашение в ресторан', icon: '🍽️', desc: 'Друзья зовут в ресторан.', cond: () => true,
    options: [ { label: 'Пойти', cash: -80, mood: 12 }, { label: 'Готовить дома', cash: -30, mood: 5 }, { label: 'Отказаться', cash: 0, mood: -3 } ] },
  { id: 'school_trip', title: 'Школьная поездка', icon: '🚌', desc: 'Ребёнка пригласили на экскурсию.', cond: () => game.family.kids.mid > 0,
    options: [ { label: 'Оплатить', cash: -50, mood: 5, kidsHappiness: 10 }, { label: 'Отказаться', cash: 0, mood: -8, kidsHappiness: -10 } ] },
  { id: 'relatives_visit', title: 'Визит родственников', icon: '🏠', desc: 'Родственники приезжают в гости.', cond: () => true,
    options: [ { label: 'Накрыть стол', cash: -80, mood: 10 }, { label: 'Чаепитие', cash: -30, mood: 5 }, { label: 'Отменить визит', cash: 0, mood: -10 } ] },
  { id: 'pet_vet', title: 'Плановый осмотр питомца', icon: '🐾', desc: 'Питомцу пора к ветеринару.', cond: () => totalPets() > 0,
    options: [ { label: 'К ветеринару', cash: -60, mood: 3 }, { label: 'Отложить', cash: 0, mood: -3 } ] },
  { id: 'car_service', title: 'Обслуживание авто', icon: '🔧', desc: 'Пора менять масло / пройти ТО.', cond: () => game.hasCar,
    options: [ { label: 'Полное ТО', cash: -150, mood: 5 }, { label: 'Только масло', cash: -60, mood: 0 }, { label: 'Отложить', cash: 0, mood: 0 } ] },
  { id: 'charity', title: 'Благотворительность', icon: '❤️', desc: 'Коллеги собирают на лечение.', cond: () => true,
    options: [ { label: 'Пожертвовать', cash: -50, mood: 8 }, { label: 'Отказаться', cash: 0, mood: -2 } ] },
  { id: 'coworker_gift', title: 'Уход коллеги', icon: '🎁', desc: 'Собирают на подарок коллеге.', cond: () => true,
    options: [ { label: 'Скинуться', cash: -40, mood: 5 }, { label: 'Пропустить', cash: 0, mood: -2 } ] },
  { id: 'kid_birthday', title: 'День рождения ребёнка', icon: '🎉', desc: 'У ребёнка день рождения.', cond: () => game.family.kids.young + game.family.kids.mid > 0,
    options: [ { label: 'Большой праздник', cash: -200, mood: 15, kidsHappiness: 20 }, { label: 'Скромный', cash: -80, mood: 8, kidsHappiness: 10 }, { label: 'Без праздника', cash: 0, mood: -10, kidsHappiness: -15 } ] },
  { id: 'cinema_night', title: 'Поход в кино', icon: '🎬', desc: 'Друзья зовут на премьеру.', cond: () => true,
    options: [ { label: 'Купить билеты', cash: -35, mood: 6, wellbeing: 4 }, { label: 'Посмотреть дома', cash: 0, mood: 2, wellbeing: 1 }, { label: 'Пропустить', cash: 0, mood: -2, wellbeing: -2 } ] },
  { id: 'family_walk', title: 'Семейная прогулка', icon: '🚶', desc: 'Можно выбраться всем вместе в парк.', cond: () => true,
    options: [ { label: 'Устроить пикник', cash: -40, mood: 8, wellbeing: 6 }, { label: 'Просто погулять', cash: 0, mood: 4, wellbeing: 4 }, { label: 'Остаться дома', cash: 0, mood: 0, wellbeing: -1 } ] },
  { id: 'clothes_sale', title: 'Распродажа одежды', icon: '👕', desc: 'В магазине сезонные скидки.', cond: () => true,
    options: [ { label: 'Обновить гардероб', cash: -120, mood: 6, wellbeing: 8 }, { label: 'Купить одну вещь', cash: -50, mood: 3, wellbeing: 4 }, { label: 'Пройти мимо', cash: 0, mood: -1, wellbeing: -2 } ] }
];

/* ---------- Жизненные события (с выбором) ---------- */
const LIFE_EVENTS = [
  { id: 'inheritance', title: 'Неожиданное наследство', icon: '💰', desc: 'Дальний родственник оставил вам наследство — 500 BYN. Как им распорядиться?',
    options: [ { label: '💵 В кошелёк (+500)', apply: (g) => { g.cash += 500; } }, { label: '🏦 Сразу в отзывный вклад (+500)', apply: (g) => { g.depositRev += 500; } } ] },
  { id: 'lottery_win', title: 'Выигрыш в лотерею', icon: '🎰', desc: 'Ваш билет оказался выигрышным! +300 BYN.',
    options: [ { label: '💵 Забрать в кошелёк (+300)', apply: (g) => { g.cash += 300; } }, { label: '🏦 Отложить в накопления (+300)', apply: (g) => { g.depositRev += 300; } } ] },
  { id: 'found_wallet', title: 'Находка', icon: '💵', desc: 'Вы нашли кошелёк с 100 BYN.',
    options: [ { label: '💵 Оставить себе (+100, настроение −5)', apply: (g) => { g.cash += 100; g.mood = clamp(g.mood - 5, 0, 100); } }, { label: '👮 Сдать в милицию (настроение +10)', apply: (g) => { g.mood = clamp(g.mood + 10, 0, 100); } } ] },
  { id: 'promotion', title: 'Повышение на работе', icon: '📈', desc: 'Начальник оценил вашу работу и предложил повышение (+15% к ЗП).',
    options: [ { label: '📈 Принять (+15% к ЗП)', apply: (g) => { g.salaryMonth = Math.round(g.salaryMonth * 1.15); g.salaryWeek = g.salaryMonth / 4.33; } }, { label: '✋ Отказаться (настроение +5)', apply: (g) => { g.mood = clamp(g.mood + 5, 0, 100); } } ] },
  { id: 'serious_sickness', title: 'Серьёзная болезнь', icon: '🤒', desc: 'Вам стало плохо. Нужно решить, как лечиться.',
    options: [ { label: '🏥 Платная клиника (−200, здоровье +10)', apply: (g) => { g.cash -= 200; g.health = clamp(g.health + 10, 0, 100); } }, { label: '💊 Терпеть (здоровье −20)', apply: (g) => { g.health = clamp(g.health - 20, 0, 100); } } ] },
  { id: 'friend_wedding', title: 'Свадьба друга', icon: '💍', desc: 'Лучший друг женится и зовёт на свадьбу.',
    options: [ { label: '🎉 Пойти с подарком (−150, настроение +10)', apply: (g) => { g.cash -= 150; g.mood = clamp(g.mood + 10, 0, 100); } }, { label: '🎁 Только подарок (−80)', apply: (g) => { g.cash -= 80; } }, { label: '🚫 Отказаться (настроение −10)', apply: (g) => { g.mood = clamp(g.mood - 10, 0, 100); } } ] },
  { id: 'pipe_burst', title: 'Прорвало трубу', icon: '🔧', desc: 'В квартире протекла труба. Сантехник просит 150 BYN.',
    options: [ { label: '🔧 Вызвать сантехника (−150)', apply: (g) => { g.cash -= 150; } }, { label: '🛠️ Починить самому (−60, высокий риск повторной поломки)', apply: (g) => { g.cash -= 60; g.health = clamp(g.health - 5, 0, 100); g.mood = clamp(g.mood - 10, 0, 100); if (Math.random() < 0.75) { g.pendingReplies = g.pendingReplies || []; g.pendingReplies.push({ week: g.week + 2, text: 'Протечка вернулась: дешёвый ремонт не выдержал', amount: 120, mood: 3, stress: 4 }); } } } ] },
  { id: 'friend_loan', title: 'Друг просит в долг', icon: '🤝', desc: 'Друг просит занять 200 BYN до зарплаты.',
    options: [ { label: '🤝 Дать в долг (−200, настроение +5)', apply: (g) => { g.cash -= 200; g.mood = clamp(g.mood + 5, 0, 100); } }, { label: '🚫 Отказаться (настроение −5)', apply: (g) => { g.mood = clamp(g.mood - 5, 0, 100); } } ] },
  { id: 'bonus', title: 'Внеплановая премия', icon: '🎁', desc: 'Начальство выдало премию 300 BYN.',
    options: [ { label: '💵 В кошелёк (+300)', apply: (g) => { g.cash += 300; } }, { label: '🏦 Сразу в накопления (+300)', apply: (g) => { g.depositRev += 300; } } ] },
  { id: 'car_breakdown', title: 'Поломка автомобиля', icon: '🚗', desc: 'Машина сломалась — нужен ремонт.', cond: () => game.hasCar,
    options: [ { label: '🔧 Починить (−200)', apply: (g) => { g.cash -= 200; } }, { label: '⏳ Отложить (настроение −10, здоровье −5)', apply: (g) => { g.mood = clamp(g.mood - 10, 0, 100); g.health = clamp(g.health - 5, 0, 100); } } ] },
  { id: 'pet_sick', title: 'Заболел питомец', icon: '🐾', desc: 'Вашему питомцу нужен ветеринар.', cond: () => totalPets() > 0,
    options: [ { label: '💉 К ветеринару (−100)', apply: (g) => { g.cash -= 100; } }, { label: '⏳ Отложить (настроение −10)', apply: (g) => { g.mood = clamp(g.mood - 10, 0, 100); } } ] },
  { id: 'moving_offer', title: 'Предложение переехать', icon: '🏠', desc: 'Друзья зовут переехать в другой город. Переезд 300 BYN, зарплата +10%.',
    options: [ { label: '🏠 Остаться', apply: (g) => { } }, { label: '✈️ Переехать (−300, +10% к ЗП)', apply: (g) => { g.cash -= 300; g.salaryMonth = Math.round(g.salaryMonth * 1.1); g.salaryWeek = g.salaryMonth / 4.33; } } ] },
  { id: 'baby_news', title: 'Пополнение в семье', icon: '👶', desc: 'Скоро в семье появится ребёнок!', cond: () => game.family.spouse && totalKids() < 4,
  options: [ { label: '👶 Подготовиться (−300, ребёнок)', apply: (g) => { g.cash -= 300; g.family.kids.young++; g.mood = clamp(g.mood + 10, 0, 100); } }, { label: '👶 Спонтанно (−500, ребёнок)', apply: (g) => { g.cash -= 500; g.family.kids.young++; g.mood = clamp(g.mood + 15, 0, 100); } } ] },
  { id: 'salary_cut', title: 'Сокращение зарплаты', icon: '📉', desc: 'Компания переживает трудные времена — предложили урезать оклад на 15%.',
    options: [ { label: '😔 Согласиться (−15% к ЗП)', apply: (g) => { g.salaryMonth = Math.round(g.salaryMonth * 0.85); g.salaryWeek = g.salaryMonth / 4.33; } }, { label: '🚪 Уволиться (ЗП −40%)', apply: (g) => { g.salaryMonth = Math.round(g.salaryMonth * 0.6); g.salaryWeek = g.salaryMonth / 4.33; g.mood = clamp(g.mood - 15, 0, 100); } } ] },
  { id: 'tax_refund', title: 'Налоговый вычет', icon: '🧾', desc: 'Пришёл налоговый вычет — 250 BYN. Что с ним делать?',
    options: [ { label: '💵 В кошелёк (+250)', apply: (g) => { g.cash += 250; } }, { label: '🏦 В отзывный вклад (+250)', apply: (g) => { g.depositRev += 250; } }, { label: '🎁 Потратить на себя (настроение +10, благополучие +6)', apply: (g) => { g.mood = clamp(g.mood + 10, 0, 100); g.wellbeing = clamp((g.wellbeing || 60) + 6, 0, 100); } } ] },
  { id: 'gift_clothes', title: 'Подарили одежду', icon: '👕', desc: 'Родственники подарили новый комплект одежды.',
    options: [ { label: '👕 Оставить себе (настроение +4, благополучие +6)', apply: (g) => { g.mood = clamp(g.mood + 4, 0, 100); g.wellbeing = clamp((g.wellbeing || 60) + 6, 0, 100); } }, { label: '💵 Продать (+90)', apply: (g) => { g.cash += 90; } } ] },
  { id: 'free_checkup', title: 'Бесплатная диспансеризация', icon: '🩺', desc: 'На работе предлагают пройти осмотр у врачей бесплатно.',
    options: [ { label: '🩺 Пройти (здоровье +8, благополучие +2)', apply: (g) => { g.health = clamp(g.health + 8, 0, 100); g.wellbeing = clamp((g.wellbeing || 60) + 2, 0, 100); } }, { label: '⏭️ Пропустить (настроение +2)', apply: (g) => { g.mood = clamp(g.mood + 2, 0, 100); } } ] },
  { id: 'weekend_gig', title: 'Подработка на выходных', icon: '🛠️', desc: 'Знакомые просят помочь с ремонтом за 180 BYN.',
    options: [ { label: '🛠️ Согласиться (+180, здоровье −5, настроение −3)', apply: (g) => { g.cash += 180; g.health = clamp(g.health - 5, 0, 100); g.mood = clamp(g.mood - 3, 0, 100); } }, { label: '🏖️ Отдохнуть (настроение +5, благополучие +3)', apply: (g) => { g.mood = clamp(g.mood + 5, 0, 100); g.wellbeing = clamp((g.wellbeing || 60) + 3, 0, 100); } } ] },
  { id: 'traffic_fine', title: 'Штраф и камера', icon: '🚦', desc: 'Пришло постановление о штрафе — 80 BYN. Можно обжаловать.',
    options: [ { label: '💸 Оплатить (−80)', apply: (g) => { g.cash -= 80; } }, { label: '⚖️ Обжаловать (50%: отменить, 50%: −120)', apply: (g) => { if (Math.random() < 0.5) { g.cash -= 0; g.mood = clamp(g.mood + 5, 0, 100); } else { g.cash -= 120; g.mood = clamp(g.mood - 5, 0, 100); } } } ] },
  { id: 'price_hike', title: 'Подорожали продукты', icon: '📈', desc: 'Магазин поднял цены на продукты на 5%.',
    options: [ { label: '😐 Пережить (продукты +5%)', apply: (g) => { g.baseWeekly.food *= 1.05; } }, { label: '🥗 Пересмотреть меню (настроение −3)', apply: (g) => { g.mood = clamp(g.mood - 3, 0, 100); } } ] },
  { id: 'friend_help', title: 'Друг выручил', icon: '🤝', desc: 'Друг вернул старый долг — 150 BYN.',
    options: [ { label: '💵 В кошелёк (+150)', apply: (g) => { g.cash += 150; } }, { label: '🏦 В накопления (+150)', apply: (g) => { g.depositRev += 150; } } ] }
];

/* ---------- Эпилог: выбор после победы ---------- */
const EPILOGUE_CHOICES = [
  { id: 'treat', label: '🎉 Отпраздновать', text: 'Семья и друзья собираются на ужин. Вы тратите 200 BYN из кошелька, но эмоции бесценны.' },
  { id: 'invest', label: '📈 Вложить остаток', text: 'Остаток средств отправляется на вклад: +5% к итоговому капиталу.' },
  { id: 'save', label: '🛡️ Оставить в резерве', text: 'Вы ничего не тратите — резерв остаётся на будущее.' }
];

/* ---------- Контракт / код ---------- */
const CODE_LINE = 'Код доступа к отчёту: RB6-' + Math.floor(1000 + Math.random() * 9000);

/* ==========================================================================
   v8: ДИНАМИКА И ВОВЛЕЧЁННОСТЬ
   ========================================================================== */

/* ---------- Мудлеты: временные эффекты с иконкой и сроком ---------- */
// Начисляются при действиях, желаниях, событиях. Эффект применяется сразу,
// а weeks — сколько недель мудлет висит на персонаже (для мотивации и отчёта).
const ACTION_MOODLETS = {
  cafe: { label: 'Вкусный кофе', icon: '☕', fx: { mood: 2 }, weeks: 2 },
  cinema: { label: 'Хорошее кино', icon: '🎬', fx: { mood: 3, stress: -2 }, weeks: 2 },
  hobby: { label: 'Любимое дело', icon: '🎨', fx: { wellbeing: 3 }, weeks: 2 },
  walk: { label: 'Свежий воздух', icon: '🌳', fx: { stress: -3 }, weeks: 2 },
  rest: { label: 'Хорошо отдохнул', icon: '😌', fx: { stress: -3, health: 1 }, weeks: 2 },
  sport: { label: 'Спортзал', icon: '💪', fx: { health: 2 }, weeks: 3 },
  family_out: { label: 'Время с семьёй', icon: '👨‍👩‍👧', fx: { wellbeing: 3 }, weeks: 2 },
  spouse_date: { label: 'Свидание', icon: '❤️', fx: { wellbeing: 3 }, weeks: 2 },
  friends_meet: { label: 'Встреча с друзьями', icon: '👫', fx: { wellbeing: 2 }, weeks: 2 },
  kids_act: { label: 'Радость ребёнка', icon: '🧸', fx: { wellbeing: 2 }, weeks: 1 },
  food_plus: { label: 'Полезная еда', icon: '🥗', fx: { health: 1 }, weeks: 1 },
  food_premium: { label: 'Деликатесы', icon: '🍣', fx: { mood: 2 }, weeks: 2 },
  clothes_new: { label: 'Обновка', icon: '👕', fx: { mood: 2 }, weeks: 2 },
  overtime: { label: 'Переработка', icon: '⚡', fx: { stress: 3 }, weeks: 1 },
  side: { label: 'Халтура', icon: '💻', fx: { stress: 2 }, weeks: 1 },
  pet_time: { label: 'Время с питомцем', icon: '🐾', fx: { mood: 2, stress: -2 }, weeks: 2 },
  impulse: { label: 'Импульсивная покупка', icon: '🛍️', fx: { mood: 3, stress: -1 }, weeks: 1 },
  home_workout: { label: 'Зарядка', icon: '🤸', fx: { health: 1, stress: -2 }, weeks: 2 },
  meditate: { label: 'Спокойный ум', icon: '🧘', fx: { stress: -3 }, weeks: 2 },
  read_book: { label: 'Прочитанная книга', icon: '📖', fx: { mood: 2, wellbeing: 1 }, weeks: 2 },
  home_cinema: { label: 'Киновечер дома', icon: '🍿', fx: { mood: 2, stress: -1 }, weeks: 2 },
  call_friends: { label: 'Разговор с друзьями', icon: '📱', fx: { mood: 1, wellbeing: 1 }, weeks: 2 },
  coffee_break: { label: 'Кофе с собой', icon: '☕', fx: { mood: 2 }, weeks: 2 },
  massage: { label: 'Массаж', icon: '💆', fx: { health: 2, stress: -3 }, weeks: 3 },
  friends_dinner: { label: 'Ужин с друзьями', icon: '🍽️', fx: { mood: 2, wellbeing: 2 }, weeks: 2 },
  delivery_food: { label: 'Вкусная доставка', icon: '🛵', fx: { mood: 2 }, weeks: 1 },
  museum: { label: 'Культурный вечер', icon: '🖼️', fx: { mood: 2, wellbeing: 2 }, weeks: 2 }
};

/* ---------- Желания: тексты мудлетов за исполнение ---------- */
const WISH_MOODLETS = {
  save_wish: { label: 'Отложил деньги', icon: '💾', fx: { mood: 2 }, weeks: 2 },
  rest_wish: { label: 'Отдых по душе', icon: '🏖️', fx: { mood: 2 }, weeks: 2 },
  family_wish: { label: 'Тёплое время с семьёй', icon: '👨‍👩‍👧', fx: { wellbeing: 2 }, weeks: 2 },
  sport_wish: { label: 'Забота о себе', icon: '💚', fx: { health: 2 }, weeks: 2 },
  work_wish: { label: 'Успешная подработка', icon: '💼', fx: { mood: 2 }, weeks: 2 }
};

/* ---------- Стремления: очки и перки ---------- */
// Очки стремления копятся за исполненные желания, вызовы, цели и повышения.
// Перки покупаются один раз и действуют всю игру.
const ASPIRATION_PERKS = [
  { id: 'salary', icon: '💼', title: 'Финансовый нюх', desc: '+8% к зарплате каждую выплату', cost: 6 },
  { id: 'calm', icon: '🧘', title: 'Самоконтроль', desc: '−2 стресса в конце каждой недели', cost: 5 },
  { id: 'healthy', icon: '🍏', title: 'Крепкое здоровье', desc: 'Шанс заболеть снижен на 30%', cost: 5 }
];

/* ---------- Карьера ---------- */
const CAREER_LEVELS = ['Стажёр', 'Специалист', 'Ведущий специалист', 'Главный специалист', 'Руководитель'];

/* ---------- Случайные сценки среди недели ---------- */
// Появляются в фазе выбора действий. Игрок решает сразу, эффект — мгновенный.
const INTERRUPTS = [
  { id: 'impulse_sale', icon: '🏷️', title: 'Большая распродажа', desc: 'Магазин рядом объявил скидки. Рядом с «скидкой» — вещь, которая вам не нужна.',
    options: [
      { label: 'Купить со скидкой (−120 BYN)', cash: -120, mood: 4, moodlet: { icon: '🛍️', label: 'Выгодная покупка', mood: 2, weeks: 1 }, log: '🏷️ Куплено на распродаже: −120 BYN' },
      { label: 'Пройти мимо', mood: -1, moodlet: { icon: '🧘', label: 'Устоял перед соблазном', mood: 2, weeks: 1 }, log: '🏷️ Прошли мимо распродажи' }
    ] },
  { id: 'friend_lunch', icon: '🍜', title: 'Друг зовёт на обед', desc: 'Старый друг предлагает встретиться в кафе. В кармане — деньги на обязательные расходы.',
    options: [
      { label: 'Пойти на обед (−60 BYN)', cash: -60, mood: 6, moodlet: { icon: '👫', label: 'Встреча с другом', wellbeing: 2, weeks: 2 }, log: '🍜 Обед с другом: −60 BYN' },
      { label: 'Отказаться', mood: -3, stress: 2, moodlet: { icon: '📵', label: 'Пропустил встречу', mood: -2, weeks: 1 }, log: '🍜 Отказались от встречи с другом' }
    ] },
  { id: 'broken_thing', icon: '🔧', title: 'Сломалось в доме', desc: 'Течёт кран. Можно вызвать мастера или починить самому.',
    options: [
      { label: 'Вызвать мастера (−80 BYN)', cash: -80, moodlet: { icon: '🔧', label: 'Всё починено', stress: -2, weeks: 1 }, log: '🔧 Вызван мастер: −80 BYN' },
      { label: 'Починить самому', stress: 3, health: -2, moodlet: { icon: '💪', label: 'Сделал своими руками', mood: 2, weeks: 1 }, log: '🔧 Починили кран сами' }
    ] },
  { id: 'free_concert', icon: '🎶', title: 'Бесплатный концерт', desc: 'Во дворе играет музыка. Можно сходить или поработать над делами.',
    options: [
      { label: 'Пойти на концерт', mood: 5, stress: -2, moodlet: { icon: '🎶', label: 'Живая музыка', mood: 2, weeks: 1 }, log: '🎶 Сходили на бесплатный концерт' },
      { label: 'Заняться делами', cash: 30, stress: 2, log: '🎶 Провели вечер за делами: +30 BYN' }
    ] },
  { id: 'good_day', icon: '☀️', title: 'Хороший день', desc: 'Вы проснулись в отличном настроении. Как провести свободный час?',
    options: [
      { label: 'Прогуляться', mood: 3, stress: -3, moodlet: { icon: '🌳', label: 'Удачная прогулка', stress: -1, weeks: 1 }, log: '☀️ Прогулка в хороший день' },
      { label: 'Сделать заначку', cash: 40, mood: -1, log: '☀️ Отложили сэкономленное: +40 BYN' }
    ] },
  { id: 'family_call', icon: '📞', title: 'Звонок родным', desc: 'Родители зовут на выходные. Дорога и угощения обойдутся в 50 BYN.',
    options: [
      { label: 'Поехать к родным (−50 BYN)', cash: -50, mood: 5, wellbeing: 3, moodlet: { icon: '🏡', label: 'Дома у родных', wellbeing: 2, weeks: 2 }, log: '📞 Поездка к родным: −50 BYN' },
      { label: 'Остаться дома', mood: -2, moodlet: { icon: '📞', label: 'Скучал по родным', mood: -2, weeks: 1 }, log: '📞 Остались дома вместо поездки к родным' }
    ] },
  { id: 'checkup', icon: '🩺', title: 'Диспансеризация', desc: 'В поликлинике бесплатный осмотр. Можно сходить или провести время иначе.',
    options: [
      { label: 'Пройти осмотр', health: 4, stress: 2, moodlet: { icon: '🩺', label: 'Прошёл диспансеризацию', health: 1, weeks: 2 }, log: '🩺 Прошли диспансеризацию' },
      { label: 'Пропустить', mood: 2, stress: -1, log: '🩺 Пропустили диспансеризацию' }
    ] }
];

/* ---------- Дом: уют от вещей в инвентаре ---------- */
const HOME_ITEMS_ROOMS = {
  'phone': { room: 'Гаджеты', icon: '📱', comfort: 1 },
  'laptop': { room: 'Гаджеты', icon: '💻', comfort: 2 },
  'fridge': { room: 'Кухня', icon: '🧊', comfort: 2 },
  'sofa': { room: 'Гостиная', icon: '🛋️', comfort: 2 },
  'tv': { room: 'Гостиная', icon: '📺', comfort: 2 },
  'bike': { room: 'Прихожая', icon: '🚲', comfort: 1 },
  'washing_machine': { room: 'Ванная', icon: '🧺', comfort: 2 },
  'kettle': { room: 'Кухня', icon: '☕', comfort: 1 },
  'desk': { room: 'Кабинет', icon: '🪑', comfort: 1 },
  'vacuum': { room: 'Хозяйство', icon: '🧹', comfort: 1 },
  'microwave': { room: 'Кухня', icon: '🍲', comfort: 1 },
  'wardrobe': { room: 'Спальня', icon: '🚪', comfort: 1 }
};
