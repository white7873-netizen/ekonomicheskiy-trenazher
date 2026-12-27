/* ==========================================================================
   Экономический тренажёр РБ · v6.1 — игровой движок
   Деньги, цикл недель, фазы, отчёты.
   ========================================================================== */

let selectedGoals = ['phone'];
let selectedPeriod = null;
let game = null;
let logEntries = [];
let selectedDifficulty = 'normal';
let activeCharacter = null;
let _transferType = 'rev';
let selectedTrait = null;

/* ===== v7: ПЕРСОНАЖ — ЧЕРТЫ, НАВЫКИ, ОТНОШЕНИЯ, ЖЕЛАНИЯ ===== */
function getGameTrait() {
  return game && game.trait ? (TRAITS.find(t => t.id === game.trait) || null) : null;
}
function getTraitMod(name, def = 1) {
  const tr = getGameTrait();
  return tr && tr.mods && typeof tr.mods[name] === 'number' ? tr.mods[name] : def;
}
function addSkillXp(id, n) {
  if (!game || !game.skills) return;
  const sk = game.skills[id];
  if (!sk) return;
  const def = (typeof SKILLS !== 'undefined') ? SKILLS.find(s => s.id === id) : null;
  if (!def) return;
  sk.xp = (sk.xp || 0) + n;
  while (sk.lvl < def.max && sk.xp >= 100) {
    sk.xp -= 100;
    sk.lvl++;
    log(`📈 Навык «${def.name}» → уровень ${sk.lvl}`, 'win');
    if (typeof showToast === 'function') showToast(`📈 Навык «${def.name}» → ур. ${sk.lvl}`, 'income', false);
  }
  if (sk.lvl >= def.max) sk.xp = 0;
}
function getSkillLvl(id) {
  return (game && game.skills && game.skills[id]) ? game.skills[id].lvl : 0;
}
function initRelations() {
  const hasSpouse = !!(game && game.family && game.family.spouse);
  const hasKids = typeof totalKids === 'function' && totalKids() > 0;
  const hasPets = typeof totalPets === 'function' && totalPets() > 0;
  const r = game.relations = game.relations || {};
  for (const k of ['spouse', 'kids', 'friends']) {
    if (typeof r[k] !== 'number') r[k] = (k === 'spouse' && !hasSpouse) || (k === 'kids' && !hasKids) ? -1 : 65;
  }
  if (r.friends < 0 && hasPets) r.friends = 60;
  return r;
}
function adjustRelation(id, delta) {
  if (!game || !game.relations) return;
  if (typeof game.relations[id] !== 'number' || game.relations[id] < 0) return;
  game.relations[id] = clamp(game.relations[id] + delta, 0, 100);
}
function decayRelations() {
  const r = game.relations;
  if (!r) return;
  for (const k of ['spouse', 'kids', 'friends']) {
    if (typeof r[k] === 'number' && r[k] > 0) r[k] = clamp(r[k] - 2, 0, 100);
  }
}
function getRelationAvg() {
  const r = game.relations || {};
  const vals = ['spouse', 'kids', 'friends'].map(k => r[k]).filter(v => typeof v === 'number' && v >= 0);
  if (!vals.length) return 65;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}
function applyRelationEffects() {
  const avg = getRelationAvg();
  if (avg < 35) {
    game.mood = clamp(game.mood - 5, 0, 100);
    game.stress = clamp((game.stress || 0) + 6, 0, 100);
    log(`💔 Низкие отношения (${Math.round(avg)}): −5 настр., +6 стресс`, 'lose');
  } else if (avg > 75) {
    game.mood = clamp(game.mood + 3, 0, 100);
    game.wellbeing = clamp((game.wellbeing ?? 60) + 3, 0, 100);
    log(`❤️ Отношения в семье (${Math.round(avg)}): +3 настр., +3 благополучие`, 'income');
  }
}
function pickWishes() {
  if (!game) return;
  game.wishes = [];
  const pool = (typeof WISHES !== 'undefined') ? WISHES.slice() : [];
  if (!pool.length) { game.wishResult = null; return; }
  const count = Math.min(3, pool.length);
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const w = pool.splice(idx, 1)[0];
    game.wishes.push({ id: w.id, done: false });
  }
  game.wishResult = null;
}
function getWishDef(id) {
  return (typeof WISHES !== 'undefined') ? WISHES.find(w => w.id === id) : null;
}
function updateWishes() {
  if (!game || !Array.isArray(game.wishes)) return;
  for (const w of game.wishes) {
    const def = getWishDef(w.id);
    if (def && !w.done) {
      try { if (def.check(game)) w.done = true; } catch (e) {}
    }
  }
}
function resolveWishes() {
  if (!game || !Array.isArray(game.wishes)) { if (game) game.wishResult = null; return; }
  let life = 0, stress = 0, health = 0, mood = 0, cash = 0;
  let worst = 0, best = 0;
  for (const w of game.wishes) {
    const def = getWishDef(w.id);
    if (!def) continue;
    const before = { mood: game.mood, stress: game.stress || 0, health: game.health, wellbeing: game.wellbeing ?? 60 };
    try {
      if (w.done) {
        if (!w.claimed && typeof def.reward === 'function') def.reward(game);
        w.claimed = true;
        best++;
      } else {
        if (typeof def.fear === 'function') def.fear(game);
        worst++;
      }
    } catch (e) {}
    life += (game.wellbeing ?? 60) - before.wellbeing;
    stress += (game.stress || 0) - before.stress;
    health += game.health - before.health;
    mood += game.mood - before.mood;
    cash += (game.cash || 0) - 0;
  }
  game.wishResult = { done: best, total: game.wishes.length, life, stress, health, mood };
}

/* ==========================================================================
   v8: ДИНАМИКА — мудлеты, желания-пузыри, стремления, карьера, сценки
   ========================================================================== */
function ensureDynamics() {
  if (!game) return;
  if (!Array.isArray(game.moodlets)) game.moodlets = [];
  if (!game.aspiration || typeof game.aspiration !== 'object') game.aspiration = { points: 0, perks: [] };
  if (!Array.isArray(game.aspiration.perks)) game.aspiration.perks = [];
  if (typeof game.aspiration.points !== 'number') game.aspiration.points = 0;
  if (!game.career || typeof game.career !== 'object') game.career = { perf: 0, level: 0 };
  if (typeof game.career.perf !== 'number') game.career.perf = 0;
  if (typeof game.career.level !== 'number') game.career.level = 0;
  if (typeof game._autoRoutine !== 'boolean') game._autoRoutine = false;
  if (game._weekInterrupt === undefined) game._weekInterrupt = null;
  if (!Array.isArray(game._newMoodletsThisWeek)) game._newMoodletsThisWeek = [];
}
function applyStatFx(fx) {
  if (!game || !fx) return;
  if (fx.mood) game.mood = clamp(game.mood + fx.mood, 0, 100);
  if (fx.stress) game.stress = clamp((game.stress || 0) + fx.stress, 0, 100);
  if (fx.health) game.health = clamp(game.health + fx.health, 0, 100);
  if (fx.wellbeing) game.wellbeing = clamp((game.wellbeing ?? 60) + fx.wellbeing, 0, 100);
}
function addMoodlet(id, label, icon, fx, weeks) {
  if (!game || !label) return;
  ensureDynamics();
  fx = fx || {};
  game.moodlets = game.moodlets.filter(m => m.id !== id);
  const m = { id, label, icon: icon || '✨', fx: { ...fx }, weeksLeft: Math.max(1, weeks || 1), appliedWeek: game.week };
  game.moodlets.push(m);
  applyStatFx(fx);
  game._newMoodletsThisWeek.push({ id, label, icon: m.icon, fx: { ...fx }, weeks: m.weeksLeft });
  if (game.moodlets.length > 8) game.moodlets = game.moodlets.slice(-8);
}
function tickMoodlets() {
  if (!game || !Array.isArray(game.moodlets)) return;
  game.moodlets.forEach(m => { m.weeksLeft = (m.weeksLeft || 1) - 1; });
  game.moodlets = game.moodlets.filter(m => m.weeksLeft > 0);
}
function awardAspiration(n, reason) {
  if (!game || !n) return;
  ensureDynamics();
  game.aspiration.points = Math.max(0, (game.aspiration.points || 0) + n);
  if (n > 0) log(`✨ Стремление +${n}${reason ? ' (' + reason + ')' : ''}`, 'win');
}
function hasAspirationPerk(id) {
  return !!(game && game.aspiration && Array.isArray(game.aspiration.perks) && game.aspiration.perks.includes(id));
}
function buyAspirationPerk(id) {
  if (!game || game.phase === 'over') return;
  ensureDynamics();
  const perk = (typeof ASPIRATION_PERKS !== 'undefined' ? ASPIRATION_PERKS : []).find(p => p.id === id);
  if (!perk) return;
  if (hasAspirationPerk(id)) return;
  if ((game.aspiration.points || 0) < perk.cost) {
    showToast(`Нужно ${perk.cost} очков стремления (есть ${game.aspiration.points || 0})`, 'warn', true);
    return;
  }
  game.aspiration.points -= perk.cost;
  game.aspiration.perks.push(id);
  log(`✨ Перк «${perk.title}» открыт: ${perk.desc}`, 'win');
  showToast(`✨ Перк «${perk.title}» открыт!`, 'win', true);
  addMoodlet('perk_' + id, 'Новый перк: ' + perk.title, perk.icon, { mood: 3 }, 2);
  saveGame(); render();
}
function toggleAutoRoutine() {
  if (!game) return;
  ensureDynamics();
  game._autoRoutine = !game._autoRoutine;
  log(game._autoRoutine ? '🤖 Автономия рутины включена: обязательные действия выбираются сами' : '🤖 Автономия рутины выключена');
  showToast(game._autoRoutine ? '🤖 Рутина автоматизирована' : '🤖 Рутина снова вручную', 'info', false);
  if (game.phase === 'select') {
    if (game._autoRoutine) {
      const avail = getAvailableActions().map(a => a.id);
      const ess = getEssentialActions().filter(id => avail.includes(id));
      game.selectedActions = game.selectedActions.filter(id => !ess.includes(id) && !FOOD_TIERS.includes(id));
      for (const id of ess) if (game.selectedActions.length < game.maxPicks) game.selectedActions.push(id);
    }
  }
  saveGame(); render();
}
function getCareerTitle() {
  const lvl = (game && game.career && game.career.level) || 0;
  const arr = (typeof CAREER_LEVELS !== 'undefined' ? CAREER_LEVELS : ['Специалист']);
  return arr[Math.min(lvl, arr.length - 1)];
}
function addCareerPerf(n) {
  if (!game || !n) return;
  ensureDynamics();
  game.career.perf = clamp((game.career.perf || 0) + n, 0, 100);
  if (game.career.perf >= 100) {
    game.career.level++;
    game.career.perf = 0;
    const raise = Math.max(1, Math.round(game.salaryMonth * 0.08));
    game.salaryMonth += raise;
    game.salaryWeek = game.salaryMonth / 4.33;
    log(`📈 Повышение! Должность: ${getCareerTitle()}. Зарплата +${raise} BYN/мес (${game.salaryMonth})`, 'win');
    showToast(`📈 Повышение! Зарплата +${raise} BYN`, 'win', true);
    addMoodlet('promo_' + game.career.level, 'Повышение по службе', '📈', { mood: 6, wellbeing: 4 }, 3);
    awardAspiration(2, 'повышение');
  }
}
function pickInterrupt() {
  if (!game || typeof INTERRUPTS === 'undefined' || !INTERRUPTS.length) return;
  const diff = getDifficulty();
  const chance = 0.55 * (diff.eventChance || 1);
  if (Math.random() >= chance) { game._weekInterrupt = null; return; }
  let pool = INTERRUPTS.slice();
  if (game._lastInterruptId && pool.length > 1) pool = pool.filter(x => x.id !== game._lastInterruptId);
  const t = pool[Math.floor(Math.random() * pool.length)];
  game._lastInterruptId = t.id;
  game._weekInterrupt = { id: t.id, resolved: false };
}
function getInterruptTemplate() {
  if (!game || !game._weekInterrupt) return null;
  return (typeof INTERRUPTS !== 'undefined' ? INTERRUPTS : []).find(x => x.id === game._weekInterrupt.id) || null;
}
function resolveInterrupt(idx) {
  const tpl = getInterruptTemplate();
  if (!tpl || !game._weekInterrupt || game._weekInterrupt.resolved !== false) return;
  const opt = tpl.options[idx];
  if (!opt) return;
  if (opt.cash) game.cash += opt.cash;
  applyStatFx({ mood: opt.mood, stress: opt.stress, health: opt.health, wellbeing: opt.wellbeing });
  if (opt.kidsHappiness) game.family.kidsHappiness = clamp(game.family.kidsHappiness + opt.kidsHappiness, 0, 100);
  if (opt.moodlet) {
    const m = opt.moodlet;
    addMoodlet((m.id || (tpl.id + '_' + idx)), m.label, m.icon, m, m.weeks);
  }
  game._weekInterrupt.resolved = idx;
  game._weekInterrupt.result = opt.label;
  log(opt.log || `${tpl.icon} ${tpl.title}: ${opt.label}`, opt.cash < 0 ? 'expense' : 'event');
  showToast(`${tpl.icon} ${tpl.title}: ${opt.label}`, 'info', false);
  saveGame(); render();
}
function newWishFor(usedIds) {
  const pool = (typeof WISHES !== 'undefined' ? WISHES : []).filter(w => !usedIds.includes(w.id));
  if (!pool.length) return null;
  const w = pool[Math.floor(Math.random() * pool.length)];
  return { id: w.id, done: false };
}
function checkWishesLive() {
  if (!game || !Array.isArray(game.wishes)) return;
  const snapshot = game.wishes.slice();
  for (const w of snapshot) {
    const def = getWishDef(w.id);
    if (!def || w.done) continue;
    let ok = false;
    try { ok = def.check(game); } catch (e) {}
    if (!ok) continue;
    w.done = true; w.claimed = true;
    try { if (typeof def.reward === 'function') def.reward(game); } catch (e) {}
    const m = (typeof WISH_MOODLETS !== 'undefined' && WISH_MOODLETS[w.id]) || null;
    if (m) addMoodlet('wish_' + w.id, m.label, m.icon, m.fx, m.weeks);
    awardAspiration(2, 'желание');
    log(`✨ Желание исполнено: ${def.icon} ${def.title} (${def.rewardText})`, 'win');
    showToast(`✨ Желание исполнено: ${def.icon} ${def.title}`, 'win', true);
    const i = game.wishes.indexOf(w);
    if (i >= 0) {
      const next = newWishFor(game.wishes.map(x => x.id));
      if (next) game.wishes[i] = next;
    }
  }
}
function adjustSavingsByPercent(amt, sign) {
  // sign: 'add' | 'sub'
  if (!game || !amt || !game.depositRev) return 0;
  const bonus = getTraitMod('savingsBonus', 1) - 1;
  if (!bonus) return 0;
  const extra = Math.round(amt * bonus);
  if (sign === 'add') game.depositRev += extra; else game.depositRev = Math.max(0, game.depositRev - extra);
  return extra;
}
function applySkillBonus(name) {
  const emo = getSkillLvl('emo');
  if (name === 'stress' && emo > 0) return 1 - 0.08 * emo;
  return 1;
}
function getHealthSkillMul() {
  return 1 - 0.1 * getSkillLvl('healthS');
}
let _cancelArmed = false;

const SAVE_KEY = 'eco_sim_rb_save_v61';
const SETTINGS_KEY = 'eco_sim_rb_settings_v61';

function log(text, cls) {
  logEntries.push({ text, cls: cls || '' });
  // Живой журнал: каждое значимое изменение → запись с неделей и знаком
  if (game && Array.isArray(game.journal)) {
    if (cls === 'income' || cls === 'expense' || cls === 'win' || cls === 'lose') {
      const sign = cls === 'income' || cls === 'win' ? 'add' : 'minus';
      const icon = cls === 'win' ? '⭐' : '';
      game.journal.push({ week: game.week, text: String(text), cls, sign, icon, mood: Math.round(game.mood || 0), stress: Math.round(game.stress || 0) });
      if (game.journal.length > 60) game.journal = game.journal.slice(-60);
    }
  }
}
function totalKids() { return game.family.kids.young + game.family.kids.mid + game.family.kids.adult; }
function totalPets() { return game.pets.cat + game.pets.dog; }

function countSellableAnimals() {
  return (game.pets.cat || 0) + (game.pets.dog || 0) + (game.pets.kindergarten || 0) +
    (game.pets.cattle || 0) + (game.pets.sheep || 0) + (game.pets.poultry || 0);
}
function getAnimalPrice(type) { return ANIMAL_PRICES[type] ? ANIMAL_PRICES[type].sell : 100; }
function getAnimalName(type) { return ANIMAL_PRICES[type] ? ANIMAL_PRICES[type].name : 'Животное'; }
function getAnimalFoodCost() {
  return 50 * (game.pets.cattle || 0) + 25 * (game.pets.sheep || 0) + 3 * (game.pets.poultry || 0) + 6 * (game.pets.kindergarten || 0);
}

function resolveWeekMilestones() {
  // Долг перед родственниками: возврат автоматически, когда есть деньги
  if ((game.familyDebt || 0) > 0 && game.cash > game.familyDebt * 2) {
    const pay = Math.min(game.familyDebt, Math.round(game.cash * 0.5));
    if (pay > 0) {
      game.cash -= pay; game.familyDebt -= pay;
      log(`👨‍👩‍👧 Возврат долга родным: −${pay} (осталось ${Math.round(game.familyDebt)})`, 'expense');
    }
  }
  // Котята через 4 недели
  if (game._petBreedWeek === game.week) {
    const kittens = 2;
    game.pets.kindergarten = (game.pets.kindergarten || 0) + kittens;
    game._kittyBornThisWeek = (game._kittyBornThisWeek || 0) + kittens;
    log(`🐱 Родились котята: +${kittens} (можно продать)`, 'event');
  }
  // Отложенные последствия «дешёвых» ремонтов
  if (Array.isArray(game.pendingReplies) && game.pendingReplies.length) {
    game.pendingReplies.forEach(p => {
      if (p.week <= game.week) {
        log(`⚠️ ${p.text}`, 'lose');
        game.cash -= p.amount;
        game._delayedExpenses = (game._delayedExpenses || 0) + p.amount;
        game.mood = clamp(game.mood - (p.mood || 0), 0, 100);
        if (p.stress) game.stress = clamp((game.stress || 0) + p.stress, 0, 100);
      }
    });
    game.pendingReplies = game.pendingReplies.filter(p => p.week > game.week);
  }
  // Если продал вещь — нужно купить новую взамен. Просрочка бьёт по состоянию
  if (Array.isArray(game.replaceNeeded)) {
    game.replaceNeeded.forEach(r => {
      if (!r._notified && r.deadline && game.week > r.deadline) {
        r._notified = true;
        game.mood = clamp(game.mood - 5, 0, 100);
        game.stress = clamp((game.stress || 0) + 5, 0, 100);
        log(`⚠️ Нет замены проданной вещи: ${r.name} — −5 настр., +5 стресс`, 'lose');
      }
    });
  }
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

/* v6.1: инвентарь вещей (можно продать б/у или сломанное) */
function defaultInventory(cfg) {
  return [
    { id: 'phone', name: '📱 Смартфон', value: 500, buyPrice: 1600, age: 2, broken: false },
    { id: 'bike', name: '🚲 Велосипед', value: 350, buyPrice: 850, age: 3, broken: false },
    { id: 'tv', name: '📺 Телевизор', value: 350, buyPrice: 1300, age: 4, broken: false },
    { id: 'laptop', name: '💻 Ноутбук', value: 900, buyPrice: 2700, age: 2, broken: false }
  ];
}
function sellItem(idx) {
  if (!game || !Array.isArray(game.inventory)) return;
  const it = game.inventory[idx];
  if (!it) return;
  const price = Math.max(10, Math.round(it.value * (it.broken ? 0.2 : 0.45)));
  game.cash += price;
  game.inventory.splice(idx, 1);
  const buyPrice = it.buyPrice || Math.max(price * 2, Math.round((it.value || 200) * 4));
  game.replaceNeeded = game.replaceNeeded || [];
  game.replaceNeeded.push({ id: it.id, name: it.name, price: buyPrice, value: it.value, week: game.week, deadline: game.week + 2 });
  log(`📦 Продано: ${it.name}${it.broken ? ' (сломано)' : ''} → +${price}. Взамен нужно купить новую за ${buyPrice} BYN`, 'income');
  showToast(`📦 Продано: ${it.name} → +${price}. Нужно купить новую за ${buyPrice} BYN`, 'income', true);
  if (typeof render === 'function') render();
}
function buyReplacement(idx) {
  if (!game || !Array.isArray(game.replaceNeeded)) return;
  const r = game.replaceNeeded[idx];
  if (!r) return;
  if (game.phase === 'over') return;
  if (game.cash + 0.01 < r.price) { alert(`Нужно ${r.price} BYN, в кошельке ${Math.round(game.cash)} BYN`); return; }
  game.cash -= r.price;
  game.inventory = game.inventory || [];
  game.inventory.push({ id: r.id, name: r.name, value: r.value || Math.round(r.price * 0.4), buyPrice: r.price, age: 0, broken: false });
  game.replaceNeeded.splice(idx, 1);
  log(`🛒 Куплено взамен: ${r.name} за ${r.price} BYN`, 'expense');
  showToast(`🛒 Куплено новое: ${r.name}`, 'expense', false);
  if (typeof render === 'function') render();
}

/* Покупка вещей в инвентарь */
function buyItem(id) {
  if (!game || game.phase === 'over') return;
  const shop = (typeof INVENTORY_SHOP !== 'undefined' ? INVENTORY_SHOP : []).find(s => s.id === id);
  if (!shop) return;
  game.inventory = game.inventory || [];
  const already = game.inventory.find(it => it.id === shop.id);
  if (already) {
    showToast(`В инвентаре уже есть: ${shop.name}`, 'warn', false);
    return;
  }
  if (game.phase === 'emergency') {
    showToast('Сначала закройте кассовый разрыв', 'warn', false);
    return;
  }
  if (game.cash + 0.01 < shop.price) {
    showToast(`Недостаточно средств: нужно ${shop.price} BYN`, 'warn', true);
    return;
  }
  game.cash -= shop.price;
  const item = { id: shop.id, name: `${shop.icon} ${shop.name}`, value: Math.round(shop.price * 0.5), buyPrice: shop.price, age: 0, broken: false };
  game.inventory.push(item);
  game.wellbeing = clamp((game.wellbeing ?? 60) + 4, 0, 100);
  addMoodlet('home_' + shop.id, 'Новая вещь: ' + shop.name, shop.icon || '🛋️', { wellbeing: 2, mood: 1 }, 3);
  log(`🛒 Куплено: ${item.name} −${shop.price} BYN`, 'expense');
  showToast(`🛒 Куплено: ${shop.name}`, 'expense', false);
  if (typeof render === 'function') render();
}

/* Отложить произвольную сумму из кошелька в отзывный вклад */
function quickSaveAmount() {
  if (!game || game.phase === 'over') return;
  const input = document.getElementById('quickSaveAmount');
  const raw = input ? input.value : '';
  const amt = Math.floor(Number(String(raw).replace(',', '.')));
  if (!Number.isFinite(amt) || amt <= 0) {
    showToast('Укажите сумму больше нуля', 'warn', false);
    return;
  }
  if (amt > game.cash + 0.01) {
    showToast(`В кошельке только ${Math.round(game.cash)} BYN`, 'warn', false);
    return;
  }
  game.cash -= amt;
  game.depositRev += amt;
  game._transferredThisWeek = (game._transferredThisWeek || 0) + amt;
  log(`🏦 Отложено: ${amt} BYN → отзывный вклад`, 'income');
  showToast(`🏦 Отложено ${amt} BYN`, 'income', false);
  if (input) input.value = '';
  if (typeof render === 'function') render();
}

/* Быстро отложить процент от суммы в кошельке в отзывный вклад */
function quickSavePercent(pct) {
  if (!game || game.phase === 'over') return;
  const amt = Math.floor((game.cash || 0) * pct / 100);
  if (!Number.isFinite(amt) || amt <= 0) {
    showToast('В кошельке недостаточно денег', 'warn', false);
    return;
  }
  game.cash -= amt;
  game.depositRev += amt;
  game._transferredThisWeek = (game._transferredThisWeek || 0) + amt;
  log(`🏦 Отложено: ${amt} BYN → отзывный вклад`, 'income');
  showToast(`🏦 Отложено ${amt} BYN`, 'income', false);
  if (typeof render === 'function') render();
}

function getDifficulty() {
  return DIFFICULTIES.find(d => d.key === (game.difficulty || 'normal')) || DIFFICULTIES[1];
}
function getDepositTotal() { return (game.depositRev || 0) + (game.depositNonRev || 0); }
function getSavingsTotal() { return getDepositTotal() + game.usdCash * game.usdRate; }
function getTotalDebt() { return (game.microDebt || 0) + (game.creditDebt || 0) + (game.familyDebt || 0); }
function getSavingsNet() { return getSavingsTotal() - getTotalDebt() - (game.mortgage.active ? game.mortgage.remaining : 0); }
function getNetCapital() { return game.cash + getSavingsNet(); }

function getRequiredSavings() { return game.totalGoalCost; }

function getGoalCost(goal) {
  if (!goal) return 0;
  if (goal.key === 'emergency') return goal.cost || 0;
  if (goal.mode === 'down') return goal.cost * (game.mortgage?.downPct ?? goal.downPct ?? 0.2);
  return goal.cost || 0;
}
/* Единая формула месячных трат семьи для прогнозов (совпадает с prepareWeek) */
function getHouseholdMonthlyPlan() {
  const spouse = game.family.spouse ? 1 : 0;
  const kids = totalKids();
  return {
    food: game.baseWeekly.food * 4.33 * (1 + 0.3 * spouse + 0.5 * kids),
    transport: game.baseWeekly.transport * 4.33 * (1 + 0.2 * spouse + 0.4 * kids),
    entertainment: game.baseWeekly.entertainment * 4.33 * (1 + 0.5 * spouse + 0.5 * kids)
  };
}
function getEmergencyTarget() {
  const cl = getClothingMonthlyCosts();
  const m = game.baseMonthly;
  const plan = getHouseholdMonthlyPlan();
  return Math.round((m.utilities + m.pharmacy + m.connect + m.gym + m.fuel + (game.rentMonth || 0) + cl.adult + cl.kids + cl.chem + plan.food + plan.transport) * 3);
}

/* Обязательные расходы на одежду и бытовую химию (месяц, BYN) */
function getClothingMonthlyCosts() {
  const inf = (game && game._clothesInfl) || 1;
  const adultBase = 80 + (game.family.spouse ? 60 : 0);
  const kidsBase = 50 * game.family.kids.young + 70 * game.family.kids.mid + 90 * game.family.kids.adult;
  return { adult: Math.round(adultBase * inf), kids: Math.round(kidsBase * inf), chem: Math.round(40 * inf) };
}
function getTotalGoalCost() {
  if (!game || !game.goals) return 0;
  return game.goals.reduce((s, g) => s + getGoalCost(g), 0);
}
function getGoalForecast() {
  const target = game.totalGoalCost || 1;
  const cur = getSavingsNet();
  const inc = (game.salaryMonth + game.spouseIncome) / 4.33;
  const m = game.baseMonthly;
  const cl = getClothingMonthlyCosts();
  const plan = getHouseholdMonthlyPlan();
  const exp = (m.utilities + m.pharmacy + m.connect + m.gym + m.fuel + (game.rentMonth || 0) + cl.adult + cl.kids + cl.chem + plan.food + plan.transport + plan.entertainment) / 4.33;
  const perWeek = Math.max(0, inc - exp);
  if (cur >= target) return { perWeek: 0, weeksLeft: 0, etaText: 'Цель достигнута' };
  if (perWeek <= 0) return { perWeek: 0, weeksLeft: null, etaText: 'Накопления не растут' };
  const weeksLeft = Math.ceil((target - cur) / perWeek);
  return { perWeek: Math.round(perWeek), weeksLeft, etaText: `≈ ${weeksLeft} нед. до цели` };
}
function allGoalsAchieved() { return (game.goalsCompleted || []).length >= (game.goals || []).length; }

function unlockAchievement(id) {
  if (!Array.isArray(game.unlockedAchievements)) game.unlockedAchievements = [];
  if (!game.unlockedAchievements.includes(id)) {
    game.unlockedAchievements.push(id);
    log(`🏆 Достижение: ${(ACHIEVEMENTS.find(a => a.id === id) || {}).title || id}`, 'win');
    if (typeof confettiBurst === 'function') confettiBurst();
  }
}
function checkAchievements() {
  ACHIEVEMENTS.forEach(a => {
    const fn = a.check || a.cond;
    if (typeof fn !== 'function') return;
    try {
      if (fn(game) && !(game.unlockedAchievements || []).includes(a.id)) unlockAchievement(a.id);
    } catch (e) {}
  });
}
function pickWeeklyChallenge() {
  const pool = WEEKLY_CHALLENGES.slice();
  if (game.currentChallenge && pool.length > 1) {
    const i = pool.findIndex(c => c.id === game.currentChallenge.id);
    if (i >= 0) pool.splice(i, 1);
  }
  game.currentChallenge = pool[Math.floor(Math.random() * pool.length)] || null;
  game.currentChallengeCompleted = false;
}
function getChallenge() {
  if (!game || !game.currentChallenge) return null;
  return WEEKLY_CHALLENGES.find(c => c.id === game.currentChallenge.id) || null;
}
function checkWeeklyChallenge() {
  const ch = getChallenge();
  if (!ch || game.currentChallengeCompleted) return;
  let ok = false;
  try { ok = ch.check(game); } catch (e) {}
  if (ok) {
    game.currentChallengeCompleted = true;
    game._challengesCompleted = (game._challengesCompleted || 0) + 1;
    let rewardNote = '';
    try {
      if (typeof ch.reward === 'function') { ch.reward(game); rewardNote = ch.rewardText || ''; }
      else if (ch.reward && ch.reward.type === 'cash') { game.cash += ch.reward.v; rewardNote = '+' + ch.reward.v + ' BYN'; }
      else if (ch.reward && ch.reward.type === 'mood') { game.mood = clamp(game.mood + ch.reward.v, 0, 100); rewardNote = '+' + ch.reward.v + ' настроение'; }
    } catch (e) {}
    awardAspiration(3, 'вызов');
    addMoodlet('challenge_' + ch.id, 'Вызов выполнен: ' + ch.title, ch.icon || '🎯', { mood: 3 }, 2);
    log(`🎯 Вызов «${ch.title}» выполнен`, 'win');
    showToast(`🎯 Вызов выполнен${rewardNote ? ': ' + rewardNote : ''}`, 'income', false);
  }
}
function getWeekGoals() {
  return game.goalsOfWeek || [];
}
function buildWeekGoals() {
  game.goalsOfWeek = [];
  game._goalsOfWeekHit = 0;
  game.goalsOfWeek.push({ id: 'transfer', icon: '💾', text: 'Отложить хотя бы 10% от кошелька' });
  game.goalsOfWeek.push({ id: 'noDebt', icon: '🚫', text: 'Не брать новых долгов' });
  if (game.cash < 500) game.goalsOfWeek.push({ id: 'cash', icon: '💵', text: 'Держать в кошельке ≥ 500 BYN' });
}
function checkWeekGoals() {
  return { goals: getWeekGoals(), done: game._goalsOfWeekHit || 0, total: getWeekGoals().length };
}
function checkGoalMilestones() {
  if (!Array.isArray(game.goals)) return;
  for (const g of game.goals) {
    const cost = getGoalCost(g);
    if (cost > 0 && getSavingsNet() >= cost && !(game.goalsCompleted || []).includes(g.key)) {
      game.goalsCompleted = game.goalsCompleted || [];
      game.goalsCompleted.push(g.key);
      awardAspiration(5, 'цель');
      addMoodlet('goal_' + g.key, 'Цель достигнута: ' + g.name, g.emoji || '🏆', { mood: 5, wellbeing: 3 }, 3);
      log(`🎉 Цель «${g.name}» достигнута!`, 'win');
      showToast(`🎉 Цель «${g.name}» достигнута!`, 'income', true);
    }
  }
}

function readSetupValues() {
  const $ = (id) => document.getElementById(id);
  const num = (id, d) => { const el = $(id); return el ? (parseFloat(el.value) || 0) : d; };
  const chk = (id) => !!($(id) && $(id).checked);
  return {
    startCash: num('startCash', 0),
    salary: num('salary', 0), salaryMode: $('#salaryMode')?.value || 'net',
    startMonth: parseInt($('#startMonth')?.value || '1', 10),
    housingType: $('#housingType')?.value || 'own', rent: num('rent', 0),
    hasSpouse: chk('hasSpouse'), spouseIncome: num('spouseIncome', 0),
    kidsYoung: num('kidsYoung', 0), kidsMid: num('kidsMid', 0), kidsAdult: num('kidsAdult', 0),
    catsStart: num('catsStart', 0), dogsStart: num('dogsStart', 0),
    utilitiesMonth: num('utilitiesMonth', 0), pharmacyMonth: num('pharmacyMonth', 0),
    connectMonth: num('connectMonth', 0), gymMonth: num('gymMonth', 0), fuelMonth: num('fuelMonth', 0),
    foodWeek: num('foodWeek', 0), transportWeek: num('transportWeek', 0), entertainmentWeek: num('entertainmentWeek', 0),
    insHealth: chk('insHealth'), insProperty: chk('insProperty'),
    inflationYear: num('inflationYear', 5), mortgageDown: num('mortgageDown', 20),
    mortgageRateDiff: num('mortgageRateDiff', 10.9), mortgageRateAnn: num('mortgageRateAnn', 14.5),
    usdRate: num('usdRate', 3.3)
  };
}

function startGame() {
  if (!selectedGoals.length) { alert('Выберите хотя бы одну цель'); return; }
  if (!selectedPeriod) { alert('Выберите период'); return; }

  const cfg = readSetupValues();
  let salaryMonth = cfg.salary;
  if (cfg.salaryMode === 'gross') salaryMonth = Math.round(cfg.salary * 0.86);

  const kidsTotal = cfg.kidsYoung + cfg.kidsMid + cfg.kidsAdult;
  const childMonth = 80 * cfg.kidsYoung + 130 * cfg.kidsMid + 180 * cfg.kidsAdult;
  const petVet = 25 * cfg.catsStart + 40 * cfg.dogsStart;
  const insCost = (cfg.insHealth ? 40 : 0) + (cfg.insProperty ? 25 : 0);
  const utilAvg = cfg.utilitiesMonth * (cfg.hasSpouse ? 1.2 : 1);
  const clothesAdultMonth = 80 + (cfg.hasSpouse ? 60 : 0);
  const clothesKidsMonth = 50 * cfg.kidsYoung + 70 * cfg.kidsMid + 90 * cfg.kidsAdult;
  const chemMonth = 40;
  const monthlyMandatory = (cfg.housingType === 'rent' ? cfg.rent : 0) + utilAvg + cfg.pharmacyMonth + cfg.connectMonth + cfg.gymMonth + cfg.fuelMonth + childMonth + petVet + insCost + clothesAdultMonth + clothesKidsMonth + chemMonth;
  const spouse = cfg.hasSpouse ? 1 : 0;
  const foodMonth = cfg.foodWeek * 4.33 * (1 + 0.3 * spouse + 0.5 * kidsTotal);
  const transportMonth = cfg.transportWeek * 4.33 * (1 + 0.2 * spouse + 0.4 * kidsTotal);
  const entMonth = cfg.entertainmentWeek * 4.33 * (1 + 0.5 * spouse + 0.5 * kidsTotal);
  const emergencyCost = Math.round((monthlyMandatory + foodMonth + transportMonth + entMonth) * 3);

  const availableGoals = GOALS.map(g => ({ ...g }));
  availableGoals.push({ key: 'emergency', name: 'Подушка безопасности', emoji: '🛡️', cost: emergencyCost,
    story: 'Резерв на 3 месяца — чтобы не брать микрозайм в трудную минуту.' });
  const chosenGoals = selectedGoals.map(k => availableGoals.find(g => g.key === k)).filter(Boolean);
  if (!chosenGoals.length) { alert('Выберите хотя бы одну цель'); return; }

  game = {
    week: 1, maxWeeks: selectedPeriod.weeks,
    goals: chosenGoals, goal: chosenGoals[0], totalGoalCost: 0,
    character: activeCharacter,
    salaryMonth, spouseIncome: cfg.spouseIncome, salaryWeek: salaryMonth / 4.33,
    hasCar: cfg.fuelMonth > 0, housingType: cfg.housingType, startMonth: cfg.startMonth,
    rentMonth: cfg.housingType === 'rent' ? cfg.rent : 0,
    family: { spouse: cfg.hasSpouse, kids: { young: cfg.kidsYoung, mid: cfg.kidsMid, adult: cfg.kidsAdult }, kidsHappiness: 70 },
    pets: { cat: cfg.catsStart, dog: cfg.dogsStart, kindergarten: 0, cattle: 0, sheep: 0, poultry: 0 },
    baseMonthly: { utilities: utilAvg, pharmacy: cfg.pharmacyMonth, connect: cfg.connectMonth, gym: cfg.gymMonth, fuel: cfg.fuelMonth },
    baseWeekly: { food: cfg.foodWeek, transport: cfg.transportWeek, entertainment: cfg.entertainmentWeek },
    insurance: { health: cfg.insHealth, property: cfg.insProperty },
    inflationMonth: cfg.inflationYear / 100 / 12,
    mortgage: { downPct: cfg.mortgageDown / 100, rateDiff: cfg.mortgageRateDiff / 100, rateAnn: cfg.mortgageRateAnn / 100,
      active: false, principal: 0, remaining: 0, termMonths: 240, type: null, monthsPaid: 0 },
    cash: cfg.startCash, depositRev: 0, depositNonRev: 0, microDebt: 0, creditDebt: 0, familyDebt: 0, bankDebt: 0, usdCash: 0, usdRate: cfg.usdRate,
    depositRateRev: DEPOSIT_RATE_REV_MONTH, depositRateNonRev: DEPOSIT_RATE_NONREV_MONTH,
    mood: 70, health: 80, stress: 30, hunger: 70, wellbeing: 60, _clothesInfl: 1, maxPicks: 10,
    phase: 'select', weekExpenses: null, selectedActions: [],
    weekSummary: null, won: false, bankrupt: false, restructured: false,
    capitalHistory: [], goalReached: false, goalsCompleted: [],
    pendingUpcoming: [], upcomingChoices: {},
    monthlyIncome: 0, monthlyExpense: 0, monthlySavings: 0, monthlyHistory: [], monthStartSavings: 0,
    pendingIncome: 0, sickThisWeek: false, sickWeeks: 0, lowMoodStreak: 0, lastMoodDelta: 0,
    _lastSickWeek: 0, _lastRandomSickWeek: -99, replaceNeeded: [],
    currentLifeEvent: null, lifeEventRolledThisWeek: false,
    currentChallenge: null, currentChallengeCompleted: false,
    unlockedAchievements: [], goalMilestones: {},
    _everHadDebt: false, _sickCount: 0, _challengesCompleted: 0,
    _savingsStreak: 0, _emergencyCost: emergencyCost,
    _incomeThisWeek: 0, _transferredThisWeek: 0, _penaltiesThisWeek: 0,
    bredThisWeek: false, _petBreeds: 0, _animalsSold: 0, _sideOffersTaken: 0,
    _lastWeekData: null, _lastWeekSituation: null,
    _weekStartSavings: 0, _weekStartMood: 70, _weekStartHealth: 80, _weekStartStress: 30,
    _missedPayments: 0, _monthInCrisis: false, _monthIdx: 0,
    _autoSavePercent: 0, _autoSaveStreak: 0, restructured: false,
    inventory: (cfg.inventory && cfg.inventory.length) ? cfg.inventory : defaultInventory(cfg),
    difficulty: selectedDifficulty, autoContinue: true, introTourDone: false,
    goalsOfWeek: [], _goalsOfWeekHit: 0,
    mode: 'classic', createdAt: Date.now(),
    trait: selectedTrait || null,
    selectedNeedsFilter: null,
    skills: { fin: { xp: 0, lvl: 0 }, healthS: { xp: 0, lvl: 0 }, emo: { xp: 0, lvl: 0 } },
    relations: {}, wishes: [], wishResult: null,
    moodlets: [], aspiration: { points: 0, perks: [] }, career: { perf: 0, level: 0 },
    _autoRoutine: false, _weekInterrupt: null, _newMoodletsThisWeek: [], _lastInterruptId: null
  };
  game.totalGoalCost = getTotalGoalCost();
  initRelations();
  pickWishes();
  if (game.trait) { const tr = TRAITS.find(t => t.id === game.trait); if (tr) log('🎭 Черта: ' + tr.name + ' — ' + tr.desc); }

  logEntries = [];
  log(`🎯 Цели: ${game.goals.map(g => g.emoji + ' ' + g.name + ' (' + getGoalCost(g) + ')').join(', ')} — всего ${game.totalGoalCost} BYN`);
  log(`💰 Зарплата ${salaryMonth} BYN/мес. Старт: ${MONTH_NAMES[game.startMonth - 1]}.`);
  if (cfg.housingType === 'rent') log(`🏠 Аренда: ${cfg.rent} BYN/мес.`);
  log(`💵 Кошелёк: ${cfg.startCash} BYN`);

  const petStartCost = cfg.catsStart * 100 + cfg.dogsStart * 200;
  if (petStartCost > 0 && game.cash >= petStartCost) { game.cash -= petStartCost; log(`🐾 Питомцы: −${petStartCost} BYN`); }

  document.getElementById('setup-screen').classList.remove('active');
  document.getElementById('game-screen').classList.add('active');
  saveGame();
  prepareWeek();
  if (!game.introTourDone) { game.introTourDone = true; startTour(); }
}

/* ===== ЦИКЛ НЕДЕЛЬ ===== */
// Зарплата приходит начиная со 2-й недели: 2-я и 4-я недели каждого месяца.
function isSalaryWeek() { return isSalaryFirstHalf() || isSalarySecondHalf(); }
function isSalaryFirstHalf() { return game.week % 4 === 2; }
function isSalarySecondHalf() { return game.week % 4 === 0; }
function isMonthStart() { return game.week % 4 === 1; }
function monthNumber() { return Math.floor((game.week - 1) / 4) + 1; }
/* Обязательные платежи списываются 1 раз в месяц на 3-й неделе месяца. */
function isMonthlyBillsWeek() { return game.week % 4 === 3; }
/* Поп-ап принудительных расходов: выстраиваются в очередь и показываются по одному. */
function enqueuePopup(kind, payload) {
  if (!Array.isArray(game._popups)) game._popups = [];
  game._popups.push({ kind, ...payload });
}
function showNextMiscPopup() {
  if (game._modalShowing || !game._popups || !game._popups.length) return false;
  if (typeof renderMiscPopup !== 'function') return false;
  const p = game._popups[0];
  renderMiscPopup(p);
  return true;
}
/* Принудительные разовые расходы: поломка, акция, помощь родителям, подарок, похороны, свадьба. */
function spendAndPopup(kind, title, desc, amount, options) {
  game.cash -= amount;
  game.miscThisWeek = (game.miscThisWeek || 0) + amount;
  game._weekMisc = game._weekMisc || [];
  game._weekMisc.push({ kind, title, desc, amount });
  log(`${kind}: −${amount}`, 'expense');
  enqueuePopup(kind, { title, desc, amount, options: options || null, required: true });
}
function maybeTriggerMiscPayments() {
  const r = () => Math.random();
  // 💡 Приятное: акция на продукт недели
  if (r() < 0.35) {
    const accDeals = [
      ['🍗 Куриные бёдра по акции', 50, 30],
      ['🧴 Стиральный порошок «2 = 3»', 40, 22],
      ['☕ Кофе по акции 2+1', 30, 12]
    ];
    const acc = accDeals[Math.floor(r() * accDeals.length)];
    const accTotal = acc[1];
    const discount = Math.round(accTotal * acc[2] / 100);
    if (game.cash >= accTotal) {
      game.cash -= accTotal;
      game._weekMisc = game._weekMisc || [];
      game._weekMisc.push({ kind: '🎉 Акция', title: acc[0], desc: 'Выгодное предложение — купить по акции', amount: accTotal, discount });
      log(`🎉 Акция: ${acc[0]} −${accTotal}`, 'expense');
      enqueuePopup('🎉 Акция', { title: acc[0], desc: 'Выгодное предложение в магазине.', amount: accTotal, discount, minus: acc[2] });
    }
  }
  // 🔧 Поломка техники — три ценовых решения (цены РБ 2026)
  if (r() < 0.22) {
    const broke = [
      ['Холодильник сломался', 350, 1400, 60, 'Ремонт требуется срочно, иначе испортится еда'],
      ['Стиральная машина вышла из строя', 300, 1150, 60, 'Ремонт или новая техника — срочный расход'],
      ['Телефон разбился', 250, 900, 70, 'Нужен ремонт или новый телефон'],
      ['Протечка на кухне', 200, 400, 50, 'Сантехник или самостоятельный ремонт']
    ];
    const b = broke[Math.floor(r() * broke.length)];
    enqueuePriceChoice('unexpected', b[0], b[1], b[4], [
      { label: `🛠️ Починить самому (−${b[3]}, высокий риск повторной поломки)`, cash: b[3], mood: -6, stress: 4, selfRepair: true, repeatChance: 0.75, note: 'дёшево, но высокий риск, что сломается снова' },
      { label: `🔧 Мастер (−${b[1]})`, cash: b[1], mood: 0, stress: 0, note: 'ремонт с гарантией' },
      { label: `🛒 Новое / капитальный сервис (−${b[2]})`, cash: b[2], mood: 4, stress: -5, note: 'дорого, но надолго' }
    ]);
  }
  // 💛 Дети: расходы на ребёнка
  if (totalKids() > 0 && r() < 0.30) {
    const kidItems = [
      ['Экскурсия в школу', 40, 'Класс идёт в музей — нужны деньги'],
      ['Канцелярия', 35, 'Тетради, ручки, альбомы'],
      ['Кроссовки на смену', 90, 'Старые уже малы'],
      ['Лагерь / секция', 120, 'Оплата кружка за месяц']
    ];
    const k = kidItems[Math.floor(r() * kidItems.length)];
    if (game.cash >= k[1]) {
      game.cash -= k[1];
      game.miscThisWeek = (game.miscThisWeek || 0) + k[1];
      game.family.kidsHappiness = clamp(game.family.kidsHappiness + 4, 0, 100);
      game._weekMisc = game._weekMisc || [];
      game._weekMisc.push({ kind: '👶 Дети', title: k[0], desc: k[2], amount: k[1] });
      log(`👶 Дети: ${k[0]} −${k[1]}`, 'expense');
      enqueuePopup('👶 Дети', { title: k[0], desc: k[2], amount: k[1], required: true });
    }
  }
  // 👪 Родители: помощь
  if (r() < 0.18) {
    const parentItems = [
      ['Лекарства родителям', 70, 'Родителям нужны лекарства'],
      ['Помощь с ремонтом', 120, 'Родителям нужна помощь'],
      ['Подарок на юбилей', 100, 'У родителей юбилей']
    ];
    const p = parentItems[Math.floor(r() * parentItems.length)];
    const amount = Math.min(p[1], Math.max(20, Math.round(game.cash * 0.2)));
    if (amount > 0) {
      game.cash -= amount;
      game.miscThisWeek = (game.miscThisWeek || 0) + amount;
      game._weekMisc = game._weekMisc || [];
      game._weekMisc.push({ kind: '👪 Родители', title: p[0], desc: p[2], amount });
      log(`👪 Родители: ${p[0]} −${amount}`, 'expense');
      enqueuePopup('👪 Родители', { title: p[0], desc: p[2], amount, required: true });
    }
  }
  // 🎉 События
  if (r() < 0.06) {
    const lifeItems = [
      ['Свадьба друга', 150, 'Друг женится — нужно идти'],
      ['Похороны', 120, 'Печальное известие'],
      ['Новоселье', 80, 'Знакомые пригласили на новоселье']
    ];
    const l = lifeItems[Math.floor(r() * lifeItems.length)];
    const amount = Math.min(l[1], Math.max(30, Math.round(game.cash * 0.25)));
    if (amount > 0) {
      game.cash -= amount;
      game.miscThisWeek = (game.miscThisWeek || 0) + amount;
      game.mood = clamp(game.mood - 4, 0, 100);
      game._weekMisc = game._weekMisc || [];
      game._weekMisc.push({ kind: '🎭 Событие', title: l[0], desc: l[2], amount });
      log(`🎭 ${l[0]}: −${amount}`, 'expense');
      enqueuePopup('🎭 Событие', { title: l[0], desc: l[2], amount, required: true });
    }
  }
  // 🌦️ Сезонные расходы
  const month = getCurrentMonth();
  if ((month === 12 || month === 1) && r() < 0.25) {
    const amount = Math.min(140, Math.max(40, Math.round(game.cash * 0.15)));
    if (amount > 0) {
      game.cash -= amount;
      game._weekMisc = game._weekMisc || [];
      game._weekMisc.push({ kind: '🌦️ Сезон', title: 'Новогодние подарки', desc: 'Праздники требуют бюджета', amount });
      log(`🌦️ Новогодние подарки: −${amount}`, 'expense');
      enqueuePopup('🌦️ Сезон', { title: 'Новогодние подарки', desc: 'Праздники требуют бюджета.', amount, required: true });
    }
  }
  // 📅 Предстоящее событие недели (анонс на следующую неделю)
  if (!game._upcomingEvent && r() < 0.3) {
    const pool = UPCOMING_POOL.filter(s => !s.cond || s.cond());
    if (pool.length) {
      const sit = pool[Math.floor(r() * pool.length)];
      game._upcomingEvent = { id: sit.id, title: sit.title, week: game.week + 1, announcedWeek: game.week };
      log(`📅 Анонс: на следующей неделе — ${sit.title}`, 'event');
    }
  }
  // 🛍️ Импульсивные покупки при семье/детях
  if ((game.family.spouse || totalKids() > 0) && r() < 0.22) {
    const imp = [
      { title: 'Супруг(а) хочет новое платье', amount: 120, mood: 5 },
      { title: 'Ребёнку очень нужна игрушка', amount: 60, mood: 4 },
      { title: 'Видел(а) скидку на технику', amount: 200, mood: 6 },
      { title: 'Захотелось заказать пиццу всем', amount: 45, mood: 3 }
    ];
    const it = imp[Math.floor(r() * imp.length)];
    game._weekImpulse = it; // решение примет игрок в фазе выбора
  }
}

/* ==== ЦЕНОВЫЕ РЕШЕНИЯ (события с 3 вариантами) ==== */
function clearShownPopup() {
  if (Array.isArray(game._popups) && game._popups.length) game._popups.shift();
  game._modalShowing = false;
  const body = document.getElementById('scene-body');
  if (body) body.innerHTML = '';
  if (typeof maybeAutoShowNextPopup === 'function') maybeAutoShowNextPopup();
}
function enqueuePriceChoice(kind, title, base, desc, options) {
  enqueuePopup(kind, { title, desc, amount: base, priceChoice: true, options, required: true });
}
function choosePrice(optionIdx) {
  const p = game._popups && game._popups[0];
  if (!p || !p.options) return;
  const opt = p.options[optionIdx];
  if (!opt) return;
  game.cash -= opt.cash;
  game.miscThisWeek = (game.miscThisWeek || 0) + opt.cash;
  game.mood = clamp(game.mood + (opt.mood || 0), 0, 100);
  game.stress = clamp((game.stress || 0) + (opt.stress || 0), 0, 100);
  if (opt.health) game.health = clamp(game.health + opt.health, 0, 100);
  game._weekMisc = game._weekMisc || [];
  game._weekMisc.push({ kind: p.kind, title: p.title, desc: opt.label, amount: opt.cash });
  log(`${p.kind}: ${p.title} — ${opt.label} (−${opt.cash})`, 'expense');
  // отложенное последствие «дешёвого» решения: у самостоятельного ремонта высокий риск повторной поломки
  const repeatChance = opt.repeatChance != null ? opt.repeatChance : (opt.cash < p.amount * 0.6 ? 0.35 : 0);
  if (repeatChance > 0 && Math.random() < repeatChance) {
    game.pendingReplies = game.pendingReplies || [];
    game.pendingReplies.push({
      week: game.week + 2,
      text: opt.selfRepair ? `${p.title}: повторная поломка после самостоятельного ремонта` : `${p.title}: дешёвый ремонт дал о себе знать`,
      amount: opt.selfRepair ? Math.round(p.amount * 0.8) : Math.round(opt.cash * 0.5),
      mood: 3, stress: 4
    });
  }
  clearShownPopup();
  if (typeof render === 'function') render();
}

function getSalaryPortion() {
  let s = (game.salaryMonth + game.spouseIncome) / 2;
  if (hasAspirationPerk('salary')) s *= 1.08;
  return s;
}
function getCurrentMonth() { const mIndex = Math.floor((game.week - 1) / 4); return ((game.startMonth - 1 + mIndex) % 12) + 1; }
function isHeatingSeason(month) { return HEATING_MONTHS.includes(month); }

function estimateMortgagePayment() {
  const m = game.mortgage;
  if (!m.active || m.remaining <= 0) return 0;
  const monthsLeft = Math.max(1, m.termMonths - (m.monthsPaid || 0));
  const monthlyRate = (m.type === 'diff' ? m.rateDiff : m.rateAnn) / 12;
  if (monthlyRate === 0) return m.remaining / monthsLeft;
  const factor = Math.pow(1 + monthlyRate, monthsLeft);
  return m.remaining * monthlyRate * factor / (factor - 1);
}

function getMonthlyBills() {
  const m = game.baseMonthly;
  const bills = [];
  if (m.utilities > 0) bills.push({ label: '🏠 ЖКХ', amount: Math.round(m.utilities) });
  if (m.pharmacy > 0) bills.push({ label: '💊 Аптека', amount: Math.round(m.pharmacy) });
  if (m.connect > 0) bills.push({ label: '📶 Связь/интернет', amount: Math.round(m.connect) });
  if (m.gym > 0) bills.push({ label: '🏋️ Спортзал', amount: Math.round(m.gym) });
  if (m.fuel > 0) bills.push({ label: '⛽ Бензин', amount: Math.round(m.fuel) });
  if (game.rentMonth > 0) bills.push({ label: '🏠 Аренда', amount: Math.round(game.rentMonth) });
  const kids = totalKids();
    if (kids > 0) bills.push({ label: '👶 Дети', amount: Math.round(80 * game.family.kids.young + 130 * game.family.kids.mid + 180 * game.family.kids.adult) });
  const pets = totalPets();
    if (pets > 0) bills.push({ label: '🐾 Питомцы', amount: 25 * game.pets.cat + 40 * game.pets.dog });
    if (game.insurance.health) bills.push({ label: '💊 Страховка здоровья', amount: 40 });
    if (game.insurance.property) bills.push({ label: '🏠 Страховка имущества', amount: 25 });
    const cl = getClothingMonthlyCosts();
    if (cl.adult > 0) bills.push({ label: '👕 Одежда (взрослая)', amount: cl.adult });
    if (cl.kids > 0) bills.push({ label: '🧒 Детская одежда', amount: cl.kids });
    if (cl.chem > 0) bills.push({ label: '🧴 Бытовая химия', amount: cl.chem });
  return bills;
}
function getMinDebtPayment() {
  const micro = Math.round((game.microDebt || 0) * MICRO_MIN_PAY_WEEK);
  const credit = Math.round((game.creditDebt || 0) * LOAN_MIN_PAY_WEEK);
  return micro + credit;
}

function checkVictory() {
  if (game.phase === 'over') return true;
  if (allGoalsAchieved()) {
    game.phase = 'over'; game.won = true;
    log(`🎉 ВСЕ ЦЕЛИ ДОСТИГНУТЫ!`, 'win');
    saveGame(); render(); return true;
  }
  return false;
}

function prepareWeek() {
  if (checkVictory()) { render(); return; }
  const diff = getDifficulty();
  if (isMonthStart()) {
    game.monthlyIncome = 0; game.monthlyExpense = 0;
    game.monthStartSavings = getSavingsNet();
    game._monthInCrisis = diff.shockMonths.includes(monthNumber());
    const m = getCurrentMonth();
    log(`📅 Месяц ${MONTH_NAMES[m - 1]}${isHeatingSeason(m) ? ' (отопительный сезон)' : ''}${game._monthInCrisis ? ' · 🌪️ КРИЗИС' : ''}`);
  }
  game.sickThisWeek = false;
  game.lifeEventRolledThisWeek = false;
  game.currentLifeEvent = null;
  // Если на эту неделю был анонс предстоящего события — тост-напоминание
  if (game._upcomingEvent && game._upcomingEvent.week === game.week) {
    showToast(`📅 ${game._upcomingEvent.title} — событие этой недели!`, 'info', true);
  }
  game._incomeThisWeek = 0;
  game._transferredThisWeek = 0;
  game._penaltiesThisWeek = 0;
  game.bredThisWeek = false;
  game._weekMisc = [];
  game.miscThisWeek = 0;
  game._monthBills = null;
  game._weekStartSavings = getSavingsNet();
  game._weekStartMood = game.mood;
  game._weekStartHealth = game.health;
  game._weekStartStress = game.stress || 0;
  game._weekStartHunger = game.hunger ?? 70;
  game._weekStartWellbeing = game.wellbeing ?? 60;
  pickWeeklyChallenge();
  buildWeekGoals();
  pickWishes();
  game._weekStartWishes = (game.wishes || []).map(w => ({ id: w.id, done: false }));
  ensureDynamics();
  tickMoodlets();
  game._newMoodletsThisWeek = [];
  pickInterrupt();

  const kids = totalKids(), spouse = game.family.spouse ? 1 : 0, pets = totalPets();
  const farmAnimals = (game.pets.cattle || 0) + (game.pets.sheep || 0) + (game.pets.poultry || 0) + (game.pets.kindergarten || 0);
  const foodBase = game.baseWeekly.food * (1 + 0.3 * spouse + 0.5 * kids);
  const animalFood = 50 * (game.pets.cattle || 0) + 25 * (game.pets.sheep || 0) + 3 * (game.pets.poultry || 0) + 6 * (game.pets.kindergarten || 0);
  const transportBase = game.baseWeekly.transport * (1 + 0.2 * spouse + 0.4 * kids);
  const entBase = game.baseWeekly.entertainment * (1 + 0.5 * spouse + 0.5 * kids) + 18 * pets + 0.15 * farmAnimals;
  const rand = (b) => Math.round(b * (0.85 + Math.random() * 0.30));
  game.weekExpenses = { food: rand(foodBase), foodPlus: rand(foodBase * 1.7), foodPremium: rand(foodBase * 2.8),
    transport: rand(transportBase), cafe: rand(entBase * 0.4),
    cinema: rand(entBase * 0.3), hobby: rand(entBase * 0.3), walk: 0, pharmacyW: 15,
    clothesNew: 180, animalFood: animalFood };
  game.selectedActions = [];
  buildWeeklyActionIds();
  const availIds = getAvailableActions().map(a => a.id);
  const ess = getEssentialActions().filter(id => availIds.includes(id));
  for (const id of ess) if (game.selectedActions.length < game.maxPicks) game.selectedActions.push(id);
  game.phase = 'select';
  render();
}

function getAvailableActionsRaw() {
  const base = ACTIONS_POOL.filter(a => !a.requires || a.requires());
  const extra = [];
  if ((game.pets.cat || 0) >= 2 && !game.bredThisWeek) {
    extra.push({ id: 'pet_breed', icon: '🐱', name: 'Вязка питомцев', desc: 'Через 4 недели родятся котята, их можно продать (или оставить)', type: 'family', group: 'Семья и питомцы' });
  }
  if (game._sideOffer) {
    extra.push({ id: 'side_offer', icon: '🛠️', name: 'Подработка: ' + game._sideOffer.title, desc: game._sideOffer.desc, type: 'income', group: 'Доход' });
  }
  if (game._weekImpulse) {
    extra.push({ id: 'impulse', icon: '🛍️', name: 'Импульсивная покупка', desc: game._weekImpulse.title + ' (−' + game._weekImpulse.amount + ' BYN)', type: 'leisure', group: 'Досуг и здоровье' });
  }
  return base.concat(extra);
}
const WEEKLY_ACTION_LIMIT = 20;
const NEW_ACTION_IDS = ['home_workout', 'meditate', 'read_book', 'home_cinema', 'call_friends', 'coffee_break', 'massage', 'friends_dinner', 'delivery_food', 'museum'];
function seededShuffleIds(list, seed) {
  let s = seed || 1;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function buildWeeklyActionIds() {
  const all = getAvailableActionsRaw();
  const avail = all.map(a => a.id);
  const chosen = [];
  const add = (id) => { if (id && avail.includes(id) && !chosen.includes(id)) chosen.push(id); };
  NEW_ACTION_IDS.forEach(add);
  ['food', 'food_plus', 'food_premium', 'transport', 'kids_act'].forEach(add);
  all.filter(a => !ACTIONS_POOL.some(p => p.id === a.id)).forEach(a => add(a.id));
  ['family_out', 'spouse_date', 'pet_time', 'rest', 'walk'].forEach(add);
  const rest = seededShuffleIds(avail.filter(id => !chosen.includes(id)), (game.week || 1) * 7919 + 17);
  for (const id of rest) {
    if (chosen.length >= WEEKLY_ACTION_LIMIT) break;
    chosen.push(id);
  }
  game._weekActionIds = chosen.slice(0, WEEKLY_ACTION_LIMIT);
}
function getAvailableActions() {
  const all = getAvailableActionsRaw();
  if (!game) return all;
  if (!Array.isArray(game._weekActionIds) || !game._weekActionIds.length) buildWeeklyActionIds();
  const set = new Set(game._weekActionIds || []);
  const filtered = all.filter(a => set.has(a.id));
  return filtered.length ? filtered : all;
}
function getActionPreview(action) {
  const w = game.weekExpenses;
  const base = {
    overtime: `+${Math.round(game.salaryWeek * 0.5)} BYN к зарплате`, side: `+${Math.round(game.salaryWeek * 0.3)} BYN к зарплате`, rest: '0 BYN',
    side_offer: `+${game._sideOffer ? game._sideOffer.pay : 0} BYN к зарплате`,
    pet_breed: 'котята через 4 нед.', impulse: `−${game._weekImpulse ? game._weekImpulse.amount : 0} BYN`,
    food: `−${w.food} BYN / нед`, food_plus: `−${w.foodPlus} BYN / нед`, food_premium: `−${w.foodPremium} BYN / нед`,
    transport: `−${w.transport} BYN / нед`, cafe: `−${w.cafe} BYN / нед`, cinema: `−${w.cinema} BYN / нед`, hobby: `−${w.hobby} BYN / нед`,
    walk: '0 BYN', clothes_new: '−180 BYN', pharmacyW: `−${w.pharmacyW} BYN / нед`, family_out: '−80 BYN', kids_act: '−50 BYN', pet_time: '0 BYN', spouse_date: '−60 BYN', friends_meet: '−50 BYN', sport: '−40 BYN',
    home_workout: '0 BYN', meditate: '0 BYN', read_book: '0 BYN', home_cinema: '0 BYN', call_friends: '0 BYN',
    coffee_break: '−35 BYN', massage: '−90 BYN', friends_dinner: '−70 BYN', delivery_food: '−55 BYN', museum: '−45 BYN'
  };
  return base[action.id] || '';
}
function getActionEffects(action) {
  const w = game.weekExpenses;
  const eff = [];
  switch (action.id) {
    case 'overtime': eff.push(`+${Math.round(game.salaryWeek * 0.5)} BYN к ЗП`, 'настр. −10', 'здор. −5', 'стресс +8'); break;
    case 'side': eff.push(`+${Math.round(game.salaryWeek * 0.3)} BYN к ЗП`, 'здор. −3', 'стресс +3'); break;
    case 'side_offer': eff.push(`+${game._sideOffer ? game._sideOffer.pay : 0} BYN к ЗП`, 'здор. −3', 'стресс +2'); break;
    case 'pet_breed': eff.push('котята через 4 нед.'); break;
    case 'impulse': eff.push(`−${game._weekImpulse ? game._weekImpulse.amount : 0} BYN`, 'настр. +6'); break;
    case 'rest': eff.push('настр. +15', 'здор. +5', 'стресс −10', 'благоп. +3'); break;
    case 'food': eff.push(`−${w.food} BYN`, 'сытость +35'); break;
    case 'food_plus': eff.push(`−${w.foodPlus} BYN`, 'сытость +50', 'здор. +3', 'настр. +3'); break;
    case 'food_premium': eff.push(`−${w.foodPremium} BYN`, 'сытость +60', 'здор. +6', 'настр. +8'); break;
    case 'transport': eff.push(`−${w.transport} BYN`); break;
    case 'cafe': eff.push(`−${w.cafe} BYN`, 'настр. +8', 'благоп. +2'); break;
    case 'cinema': eff.push(`−${w.cinema} BYN`, 'настр. +10', 'благоп. +4'); break;
    case 'hobby': eff.push(`−${w.hobby} BYN`, 'настр. +7', 'благоп. +2'); break;
    case 'walk': eff.push('бесплатно', 'настр. +4', game.family.spouse || totalKids() > 0 ? 'благоп. +5' : 'благоп. +3'); break;
    case 'clothes_new': eff.push('−180 BYN', 'настр. +5', 'благоп. +8'); break;
    case 'pharmacyW': eff.push(`−${w.pharmacyW} BYN`, 'здор. +5'); break;
    case 'family_out': eff.push('−80 BYN', 'настр. +15', 'здор. +3', 'благоп. +6'); break;
    case 'kids_act': eff.push('−50 BYN', 'настр. +8', 'счастье детей +10'); break;
    case 'pet_time': eff.push('бесплатно', 'настр. +5'); break;
    case 'spouse_date': eff.push('−60 BYN', 'настр. +12', 'благоп. +5'); break;
    case 'friends_meet': game.cash -= 50; game.mood += Math.round(8 * getTraitMod('leisureMood')); game.wellbeing = clamp((game.wellbeing ?? 60) + 4, 0, 100); adjustRelation('friends', 9); break;
    case 'sport': game.cash -= 40; game.health += Math.round(6 * getTraitMod('healthBonus')); game.stress = clamp((game.stress || 0) - 5, 0, 100); addSkillXp('healthS', 20); break;    case 'impulse_buy': eff.push('−120 BYN', 'настр. +12', 'не в копилку'); break;
    case 'home_workout': eff.push('бесплатно', 'здор. +3', 'стресс −3', 'настр. +1'); break;
    case 'meditate': eff.push('бесплатно', 'стресс −6', 'настр. +3', 'благоп. +1'); break;
    case 'read_book': eff.push('бесплатно', 'настр. +4', 'благоп. +2', 'стресс −2'); break;
    case 'home_cinema': eff.push('бесплатно', 'настр. +5', 'благоп. +2', 'стресс −2'); break;
    case 'call_friends': eff.push('бесплатно', 'настр. +4', 'благоп. +2', 'друзья +5'); break;
    case 'coffee_break': eff.push('−35 BYN', 'настр. +4', 'стресс −2'); break;
    case 'massage': eff.push('−90 BYN', 'здор. +6', 'стресс −10', 'настр. +3'); break;
    case 'friends_dinner': eff.push('−70 BYN', 'настр. +8', 'благоп. +3', 'друзья +8'); break;
    case 'delivery_food': eff.push('−55 BYN', 'сытость +25', 'настр. +5', 'благоп. +1'); break;
    case 'museum': eff.push('−45 BYN', 'настр. +6', 'благоп. +3'); break;
  }
  return eff;
}

const FOOD_TIERS = ['food', 'food_plus', 'food_premium'];
/* ===== v7: ВСТРАИВАЕМЫЕ ЭЛЕМЕНТЫ ===== */
function getNeeds() {
  if (!game) return [];
  return [
    { id: 'mood', icon: '😊', label: 'Настроение', value: Math.round(game.mood || 0) },
    { id: 'health', icon: '❤️', label: 'Здоровье', value: Math.round(game.health || 0) },
    { id: 'stress', icon: '😰', label: 'Стресс', value: Math.round(game.stress || 0), invert: true },
    { id: 'hunger', icon: '🍽️', label: 'Сытость', value: Math.round(game.hunger ?? 70), invert: false },
    { id: 'wellbeing', icon: '😊', label: 'Благополучие', value: Math.round(game.wellbeing ?? 60) }
  ];
}
function getWorstNeed() {
  const needs = getNeeds();
  let worst = null, worstScore = 101;
  for (const n of needs) {
    const score = n.invert ? 100 - n.value : n.value;
    if (score < worstScore) { worstScore = score; worst = n; }
  }
  return { need: worst, score: worstScore };
}
function setNeedsFilter(needId) {
  if (!game) return;
  game.selectedNeedsFilter = game.selectedNeedsFilter === needId ? null : needId;
  if (typeof render === 'function') render();
}
function actionMatchesNeed(a, needId) {
  if (!needId) return true;
  const map = {
    mood: ['rest', 'cafe', 'cinema', 'hobby', 'family_out', 'spouse_date', 'clothes_new', 'friends_meet', 'home_cinema', 'read_book', 'call_friends', 'coffee_break', 'massage', 'friends_dinner', 'museum'],
    health: ['rest', 'pharmacyW', 'sport', 'food_plus', 'food_premium', 'home_workout', 'massage'],
    stress: ['rest', 'sport', 'walk', 'cinema', 'home_workout', 'meditate', 'read_book', 'home_cinema', 'coffee_break', 'massage'],
    hunger: ['food', 'food_plus', 'food_premium', 'delivery_food'],
    wellbeing: ['walk', 'family_out', 'clothes_new', 'friends_meet', 'spouse_date', 'read_book', 'home_cinema', 'call_friends', 'friends_dinner', 'museum']
  };
  return (map[needId] || []).includes(a.id);
}
function toggleAction(actionId) {
  if (game.phase !== 'select') return;
  const idx = game.selectedActions.indexOf(actionId);
  if (FOOD_TIERS.includes(actionId)) {
    if (idx >= 0) game.selectedActions.splice(idx, 1);
    else {
      const other = game.selectedActions.find(id => FOOD_TIERS.includes(id) && id !== actionId);
      if (other) game.selectedActions[game.selectedActions.indexOf(other)] = actionId;
      else if (game.selectedActions.length < game.maxPicks) game.selectedActions.push(actionId);
    }
    checkWishesLive();
    render();
    if (typeof pulseActionFeedback === 'function') pulseActionFeedback(actionId, idx < 0);
    return;
  }
  if (idx >= 0) game.selectedActions.splice(idx, 1);
  else if (game.selectedActions.length < game.maxPicks) game.selectedActions.push(actionId);
  checkWishesLive();
  render();
  if (typeof pulseActionFeedback === 'function') pulseActionFeedback(actionId, idx < 0);
}

/* Обязательные действия по умолчанию */
function getEssentialActions() {
  const list = ['food'];
  if (!game.hasCar) list.push('transport');
  if (totalKids() > 0) list.push('kids_act');
  return list.filter(id => ACTIONS_POOL.some(a => a.id === id && (!a.requires || a.requires())));
}
function prefillEssentials() {
  if (game.phase !== 'select') return;
  const avail = getAvailableActions().map(a => a.id);
  const essentials = getEssentialActions().filter(id => avail.includes(id));
  const kept = game.selectedActions.filter(id => !essentials.includes(id));
  game.selectedActions = [];
  const hasFoodTier = kept.some(id => FOOD_TIERS.includes(id));
  for (const id of essentials) {
    if (id === 'food' && hasFoodTier) continue;
    if (game.selectedActions.length < game.maxPicks) game.selectedActions.push(id);
  }
  for (const id of kept) if (game.selectedActions.length < game.maxPicks) game.selectedActions.push(id);
  render();
}

/* Сбросить необязательный выбор, оставив обязательные действия */
function resetOptionalActions() {
  if (!game || game.phase !== 'select') return;
  const avail = getAvailableActions().map(a => a.id);
  const essentials = getEssentialActions().filter(id => avail.includes(id));
  game.selectedActions = essentials.slice(0, game.maxPicks);
  checkWishesLive();
  render();
}

function applyAction(a) {
  const w = game.weekExpenses;
  switch (a.id) {
    case 'overtime': { const g = Math.round(game.salaryWeek * 0.25 * getTraitMod('overtimeIncome')); addSkillXp('fin', 8); game.pendingIncome += g; game.mood -= 10; game.health -= 4; game.stress = clamp((game.stress || 0) + 8, 0, 100); log(`⚡ Сверхурочные: +${g} (к ЗП)`, 'income'); break; }
    case 'side': { const g = Math.round(game.salaryWeek * 0.15); game.pendingIncome += g; game.health -= 2; game.stress = clamp((game.stress || 0) + 3, 0, 100); log(`💻 Подработка: +${g} (к ЗП)`, 'income'); break; }
    case 'side_offer': { const offer = game._sideOffer || { title: 'Подработка', pay: 100 }; game.pendingIncome += offer.pay; game.health -= 3; game.mood -= 2; game.stress = clamp((game.stress || 0) + 2, 0, 100); log(`🛠️ Подработка «${offer.title}»: +${offer.pay} (к ЗП)`, 'income'); game._lastSideTitle = offer.title; game._lastSidePay = offer.pay; game._sideOffersTaken = (game._sideOffersTaken || 0) + 1; game._sideOffer = null; break; }
    case 'pet_breed': { game.bredThisWeek = true; game._petBreedWeek = game.week + 4; game._petBreeds = (game._petBreeds || 0) + 1; log(`🐱 Вязка питомцев: котята появятся через 4 недели`, 'event'); break; }
    case 'impulse': { const it = game._weekImpulse; if (it) { game.cash -= Math.round(it.amount * getTraitMod('impulseMul')); game.mood = clamp(game.mood + 6, 0, 100); game.family.kidsHappiness = clamp((game.family.kidsHappiness || 0) + 3, 0, 100); log(`🛍️ ${it.title}: −${it.amount}`, 'expense'); } break; }
    case 'rest': game.mood += Math.round(15 * getTraitMod('restMood')); game.health += Math.round(5 * getTraitMod('healthBonus')); addSkillXp('healthS', 15); game.stress = clamp((game.stress || 0) - 10, 0, 100); game.wellbeing = clamp((game.wellbeing ?? 60) + 3, 0, 100); break;
    case 'food': game.cash -= w.food; break;
    case 'food_plus': game.cash -= w.foodPlus; break;
    case 'food_premium': game.cash -= w.foodPremium; break;
    case 'transport': game.cash -= w.transport; break;
    case 'cafe': game.cash -= w.cafe; game.mood += Math.round(8 * getTraitMod('leisureMood')); game.wellbeing = clamp((game.wellbeing ?? 60) + 2, 0, 100); break;
    case 'cinema': game.cash -= w.cinema; game.mood += Math.round(10 * getTraitMod('leisureMood')); game.wellbeing = clamp((game.wellbeing ?? 60) + 4, 0, 100); break;
    case 'hobby': game.cash -= w.hobby; game.mood += 7; adjustRelation('friends', 3); game.wellbeing = clamp((game.wellbeing ?? 60) + 2, 0, 100); break;
    case 'walk': game.wellbeing = clamp((game.wellbeing ?? 60) + (game.family.spouse || totalKids() > 0 ? 5 : 3), 0, 100); adjustRelation('kids', 3); adjustRelation('spouse', 3); break;
    case 'clothes_new': game.cash -= 180; game.mood += 5; game.wellbeing = clamp((game.wellbeing ?? 60) + 8, 0, 100); break;
    case 'pharmacyW': game.cash -= Math.round(w.pharmacyW * getTraitMod('healthBonus')); game.health += Math.round(5 * getTraitMod('healthBonus')); addSkillXp('healthS', 18); break;
    case 'family_out': game.cash -= 80; game.mood += Math.round(15 * getTraitMod('familyMood')); game.health += 3; game.wellbeing = clamp((game.wellbeing ?? 60) + 6, 0, 100); game.family.kidsHappiness = clamp((game.family.kidsHappiness || 0) + 6, 0, 100); adjustRelation('kids', 6); adjustRelation('spouse', 5); break;
    case 'kids_act': game.cash -= 50; game.mood += Math.round(8 * getTraitMod('familyMood')); game.family.kidsHappiness = clamp((game.family.kidsHappiness || 0) + 10, 0, 100); adjustRelation('kids', 8); break;
    case 'spouse_date': game.cash -= 60; game.mood += Math.round(12 * getTraitMod('familyMood')); game.wellbeing = clamp((game.wellbeing ?? 60) + 5, 0, 100); adjustRelation('spouse', 8); break;
    case 'friends_meet': game.cash -= 50; game.mood += Math.round(8 * getTraitMod('leisureMood')); game.wellbeing = clamp((game.wellbeing ?? 60) + 4, 0, 100); adjustRelation('friends', 9); break;
    case 'sport': game.cash -= 40; game.health += Math.round(6 * getTraitMod('healthBonus')); game.stress = clamp((game.stress || 0) - 5, 0, 100); addSkillXp('healthS', 20); break;    case 'impulse_buy': game.cash -= Math.round(120 * getTraitMod('impulseMul')); game.mood += 12; game._goalsOfWeekHit = (game._goalsOfWeekHit || 0); break;
    case 'home_workout': game.health = clamp(game.health + Math.round(3 * getTraitMod('healthBonus')), 0, 100); game.stress = clamp((game.stress || 0) - 3, 0, 100); game.mood += 1; addSkillXp('healthS', 12); break;
    case 'meditate': game.stress = clamp((game.stress || 0) - 6, 0, 100); game.mood += 3; game.wellbeing = clamp((game.wellbeing ?? 60) + 1, 0, 100); break;
    case 'read_book': game.mood += 4; game.wellbeing = clamp((game.wellbeing ?? 60) + 2, 0, 100); game.stress = clamp((game.stress || 0) - 2, 0, 100); break;
    case 'home_cinema': game.mood += 5; game.wellbeing = clamp((game.wellbeing ?? 60) + 2, 0, 100); game.stress = clamp((game.stress || 0) - 2, 0, 100); break;
    case 'call_friends': game.mood += 4; game.wellbeing = clamp((game.wellbeing ?? 60) + 2, 0, 100); adjustRelation('friends', 5); break;
    case 'coffee_break': game.cash -= 35; game.mood += 4; game.stress = clamp((game.stress || 0) - 2, 0, 100); break;
    case 'massage': game.cash -= 90; game.health = clamp(game.health + Math.round(6 * getTraitMod('healthBonus')), 0, 100); game.stress = clamp((game.stress || 0) - 10, 0, 100); game.mood += 3; break;
    case 'friends_dinner': game.cash -= 70; game.mood += Math.round(8 * getTraitMod('leisureMood')); game.wellbeing = clamp((game.wellbeing ?? 60) + 3, 0, 100); adjustRelation('friends', 8); break;
    case 'delivery_food': game.cash -= 55; game.hunger = clamp((game.hunger ?? 70) + 25, 0, 100); game.mood += 5; game.wellbeing = clamp((game.wellbeing ?? 60) + 1, 0, 100); break;
    case 'museum': game.cash -= 45; game.mood += 6; game.wellbeing = clamp((game.wellbeing ?? 60) + 3, 0, 100); break;
  }
}

function estimateSelectedActionsCost() {
  const w = game.weekExpenses || {};
  let sum = 0;
  for (const id of game.selectedActions || []) {
    if (id === 'food') sum += w.food || 0;
    else if (id === 'food_plus') sum += w.foodPlus || 0;
    else if (id === 'food_premium') sum += w.foodPremium || 0;
    else if (id === 'transport') sum += w.transport || 0;
    else if (id === 'cafe') sum += w.cafe || 0;
    else if (id === 'cinema') sum += w.cinema || 0;
    else if (id === 'hobby') sum += w.hobby || 0;
    else if (id === 'pharmacyW') sum += w.pharmacyW || 0;
    else if (id === 'family_out') sum += 80;
    else if (id === 'kids_act') sum += 50;
    else if (id === 'spouse_date') sum += 60;
    else if (id === 'friends_meet') sum += 50;
    else if (id === 'sport') sum += 40;
    else if (id === 'clothes_new') sum += 180;
    else if (id === 'impulse_buy') sum += 120;
    else if (id === 'impulse') sum += game._weekImpulse ? game._weekImpulse.amount : 0;
    else if (id === 'coffee_break') sum += 35;
    else if (id === 'massage') sum += 90;
    else if (id === 'friends_dinner') sum += 70;
    else if (id === 'delivery_food') sum += 55;
    else if (id === 'museum') sum += 45;
  }
  return sum;
}
function coverShortfallFromSavings(need) {
  if (!game || need <= 0) return 0;
  let taken = 0;
  const fromRev = Math.min(game.depositRev || 0, need);
  if (fromRev > 0) {
    game.depositRev -= fromRev; game.cash += fromRev; taken += fromRev;
    log(`🏦 Из отзывного вклада на расходы: +${Math.round(fromRev)} BYN`, 'income');
  }
  need -= fromRev;
  if (need > 0.5 && (game.usdCash || 0) > 0) {
    const sp = game.usdRate * (1 - USD_SPREAD);
    const usdNeeded = Math.min(game.usdCash, need / sp);
    const bb = usdNeeded * sp;
    game.usdCash -= usdNeeded; game.cash += bb; taken += bb;
    log(`💱 Продан $${usdNeeded.toFixed(2)} на расходы → +${Math.round(bb)} BYN`, 'income');
  }
  return taken;
}

function confirmSelection() {
  if (game.phase !== 'select') return;
  if (game.selectedActions.length > game.maxPicks) return;
  // Первые 2 недели: расходы не могут превышать накопления, чтобы игра не закончилась досрочно
  if (game.week <= 2) {
    const planned = estimateSelectedActionsCost();
    const available = Math.max(0, game.cash) + (game.depositRev || 0) + (game.usdCash || 0) * game.usdRate * (1 - USD_SPREAD);
    if (planned > available + 0.01) {
      showToast(`Первые 2 недели: расходы не могут превышать накопления (доступно ${Math.round(available)} BYN)`, 'warn', true);
      return;
    }
  }
  const diff = getDifficulty();
  game._lastSideTitle = null; game._lastSidePay = 0; game._kittyBornThisWeek = 0;
  let weekIncome = 0, weekExpense = 0, sickCostThisWeek = 0, debtPaymentThisWeek = 0;
  const moodStart = game.mood;
  const stressStart = game.stress || 0;
  decayRelations();
  const tag = isSalaryFirstHalf() ? '1/2' : '2/2';
  log(`── Неделя ${game.week}${isSalaryWeek() ? ' · 💰 ЗАРПЛАТА ' + tag : ''}${isMonthlyBillsWeek() ? ' · 🧾 СЧЕТА' : ''}${isMonthlyBillsWeek() && getTotalDebt() > 0 ? ' · 💳 ДОЛГ' : ''} ──`);

  if (isSalaryWeek()) {
    const portion = getSalaryPortion();
    const pending = game.pendingIncome || 0;
    const total = portion + pending;
    game.cash += total; weekIncome += total; game.pendingIncome = 0;
    let msg = `💰 Зарплата (${tag}): +${Math.round(portion)} BYN`;
    if (pending > 0) msg += ` + накопленное ${Math.round(pending)}`;
    log(msg, 'income');
    showToast(`💰 Зарплата (${tag}): +${Math.round(total)} BYN`, 'income', true);
  } else if ((game.pendingIncome || 0) > 0) {
    log(`⏳ К выплате: ${Math.round(game.pendingIncome)} BYN (придёт с зарплатой)`, 'event');
  }

  // Автоперевод в накопления
  if ((game._autoSavePercent || 0) > 0 && game.cash > 0) {
    const amt = Math.floor(game.cash * game._autoSavePercent / 100);
    if (amt > 0) {
      game.cash -= amt;
      game.depositRev += amt;
      game._transferredThisWeek += amt;
      game._autoSaveStreak = (game._autoSaveStreak || 0) + 1;
      log(`🤖 Автоперевод: ${amt} BYN → отзывный вклад`, 'income');
      addSkillXp('fin', 12);
    }
  } else {
    game._autoSaveStreak = 0;
  }

  const petFood = 18 * game.pets.cat + 35 * game.pets.dog;
  if (petFood > 0) { game.cash -= petFood; weekExpense += petFood; log(`🐾 Корм: −${petFood}`, 'expense'); }

  // Забота о здоровье/настроении при пропуске обязательных действий
  const animalFood = getAnimalFoodCost();
  if (animalFood > 0) { game.cash -= animalFood; weekExpense += animalFood; log(`🐾 Корм для животных: −${animalFood}`, 'expense'); }
  // Шкала голода: разные продукты дают разную сытость и бонусы, без продуктов падает на 30
  if (game.selectedActions.includes('food_premium')) {
    game.hunger = clamp((game.hunger ?? 70) + 60, 0, 100);
    game.health = clamp(game.health + 6, 0, 100);
    game.mood = clamp(game.mood + 8, 0, 100);
    log(`🍣 Деликатесы: сытость ${Math.round(game.hunger)}, +6 здор., +8 настр.`, 'income');
  } else if (game.selectedActions.includes('food_plus')) {
    game.hunger = clamp((game.hunger ?? 70) + 50, 0, 100);
    game.health = clamp(game.health + 3, 0, 100);
    game.mood = clamp(game.mood + 3, 0, 100);
    log(`🥗 Качественные продукты: сытость ${Math.round(game.hunger)}, +3 здор., +3 настр.`, 'income');
  } else if (game.selectedActions.includes('food')) {
    game.hunger = clamp((game.hunger ?? 70) + 35, 0, 100);
  } else {
    game.hunger = clamp((game.hunger ?? 70) - 30, 0, 100);
    game.health -= 5; game.mood -= 10; game.stress = clamp((game.stress || 0) + 8, 0, 100);
    log(`🍽️ Без продуктов: сытость ${Math.round(game.hunger)} (−30), −5 здор., −10 настр.`, 'lose');
  }
  if ((game.hunger ?? 100) < 25) { game.health -= 5; log('🍽️ Низкая сытость: −5 здор.', 'lose'); }
  if (!game.hasCar && !game.selectedActions.includes('transport')) { game.mood -= 8; game.stress = clamp((game.stress || 0) + 5, 0, 100); log('🚌 Без транспорта: −8 настр.', 'lose'); }
  if (totalKids() > 0 && !game.selectedActions.includes('kids_act')) { game.family.kidsHappiness = clamp(game.family.kidsHappiness - 20, 0, 100); game.mood -= 6; game.stress = clamp((game.stress || 0) + 4, 0, 100); log('🎨 Кружок пропущен: −20 счастье детей', 'lose'); }

  const actions = game.selectedActions.map(id => ACTIONS_POOL.find(a => a.id === id) || getAvailableActions().find(a => a.id === id)).filter(Boolean);
  for (const a of actions) {
    const before = game.cash;
    applyAction(a);
    if (a.id === 'overtime' || a.id === 'side' || a.id === 'side_offer') continue;
    if (a.id === 'impulse') { game._goalsOfWeekHit = (game._goalsOfWeekHit || 0); }
    const diffCash = Math.round(game.cash - before);
    if (diffCash > 0) weekIncome += diffCash; else weekExpense += -diffCash;
    log(`${a.icon} ${a.name}: ${diffCash >= 0 ? '+' : ''}${diffCash}`, diffCash >= 0 ? 'income' : 'expense');
  }
  // v8: мудлеты выбранных действий и карьерный прогресс
  for (const a of actions) {
    const m = (typeof ACTION_MOODLETS !== 'undefined') ? ACTION_MOODLETS[a.id] : null;
    if (m) addMoodlet('act_' + a.id, m.label, m.icon, m.fx, m.weeks);
  }
  let perf = 0;
  if (game.selectedActions.includes('overtime')) perf += 12;
  if (game.selectedActions.includes('side')) perf += 5;
  if (game.selectedActions.includes('side_offer')) perf += 4;
  if (game.selectedActions.includes('rest') || game.selectedActions.includes('walk') || game.selectedActions.includes('sport')) perf += 3;
  if ((game.stress || 0) >= 75) perf -= 8;
  addCareerPerf(perf);
  if (game._weekInterrupt && game._weekInterrupt.resolved === false) game._weekInterrupt.resolved = -1;

  // Импульсивная покупка, предложенная на неделе (если не выбрана в действиях)
  if (game._weekImpulse && !game.selectedActions.includes('impulse')) {
    log(`🛍️ Прошла мимо: ${game._weekImpulse.title} (не куплено)`, 'event');
  }
  game._weekImpulse = null;

  let penalties = 0;
  game._penaltiesThisWeek = penalties;

  const moodDelta = game.mood - moodStart;
  game.lastMoodDelta = moodDelta;
  if (moodDelta <= 0 || game.mood < 35) game.lowMoodStreak = (game.lowMoodStreak || 0) + 1; else game.lowMoodStreak = 0;

  // Болезнь: здоровье + голод < 100 → болезнь; случайная — не чаще 1 раза в 2 месяца
    if (game.sickWeeks > 0) {
    const cost = Math.round((game.insurance.health ? SICK_COST_INSURED : SICK_COST_BASE) * getHealthSkillMul());
    game.cash -= cost; weekExpense += cost; sickCostThisWeek += cost; game.health -= 10; game.sickThisWeek = true;
    log(`🤒 Болезнь: обяз. расходы −${cost}`, 'lose');
    showToast(`🤒 Болезнь: −${cost} BYN`, 'expense', false);
    addMoodlet('sick_' + game.week, 'Болезнь', '🤒', { mood: -3, stress: 3 }, 2);
    game.sickWeeks--;
    game._sickCount = (game._sickCount || 0) + 1;
  } else {
    const weakNow = (game.health + (game.hunger ?? 70)) < 100;
    const weeksSinceAnySick = game.week - (game._lastSickWeek ?? -99);
    const randomCooldownOk = (game.week - (game._lastRandomSickWeek ?? -99)) >= 8;
    let sickCause = null;
    if (weakNow && weeksSinceAnySick >= 2) sickCause = 'weak';
    else if (randomCooldownOk && Math.random() < 0.15 * (diff.sickChanceMul || 1) * (hasAspirationPerk('healthy') ? 0.7 : 1)) sickCause = 'random';
    if (sickCause) {
      const cost = Math.round((game.insurance.health ? SICK_COST_INSURED : SICK_COST_BASE) * getHealthSkillMul());
      game.cash -= cost; weekExpense += cost; sickCostThisWeek += cost;
      game.health -= 15; game.mood = clamp(game.mood - 5, 0, 100);
      game.sickThisWeek = true; game.sickWeeks = Math.random() < 0.30 ? 1 : 0;
      game._lastSickWeek = game.week;
      addMoodlet('sick_' + game.week, 'Болезнь', '🤒', { mood: -3, stress: 3 }, 2);
      if (sickCause === 'weak') log(`🤒 Здоровье + сытость < 100 — вы заболели: −${cost}`, 'lose');
      else { game._lastRandomSickWeek = game.week; log(`🤒 Случайная болезнь: −${cost}`, 'lose'); }
      showToast(`🤒 Болезнь! −${cost} BYN`, 'expense', true);
      game._sickCount = (game._sickCount || 0) + 1;
    }
  }

  // Счета месяца
  if (isMonthlyBillsWeek()) {
    let billsTotal = 0;
    const inf = 1 + game.inflationMonth * diff.inflationMul;
    game.baseMonthly.utilities *= inf; game.baseMonthly.pharmacy *= inf; game.baseMonthly.connect *= inf;
    game.baseWeekly.food *= inf; game.baseWeekly.transport *= inf;
    game._clothesInfl = (game._clothesInfl || 1) * inf;
    log(`📈 Инфляция: +${((game.inflationMonth * diff.inflationMul) * 100).toFixed(2)}%`, 'event');

    const usdChange = (Math.random() * 2 - 1) * USD_MONTH_VOLATILITY;
    const oldRate = game.usdRate;
    game.usdRate = +(game.usdRate * (1 + usdChange)).toFixed(3);
    log(`${game.usdRate > oldRate ? '📈' : '📉'} Курс USD: ${oldRate.toFixed(2)} → ${game.usdRate.toFixed(2)}`, 'event');

    const bills = getMonthlyBills();
    for (const b of bills) { game.cash -= b.amount; billsTotal += b.amount; log(`${b.label}: −${b.amount}`, 'expense'); }
    if (game.mortgage.active && game.mortgage.remaining > 0) calculateMortgagePayment();
    weekExpense += billsTotal;
    // Обязательные платежи: без ручного подтверждения, но с информационным окном
    game._monthBills = {
      bills: bills.map(b => ({ label: b.label, amount: b.amount })),
      total: billsTotal,
      month: monthNumber()
    };
    enqueuePopup('🧾 Обязательные платежи', {
      bills: game._monthBills.bills, total: billsTotal, month: monthNumber(),
      required: true, mandatory: true
    });

    // Долги
    if (getTotalDebt() > 0) {
      const payMicro = Math.min(game.microDebt, Math.round(game.microDebt * MICRO_MIN_PAY_WEEK));
      const payCredit = Math.min(game.creditDebt, Math.round(game.creditDebt * LOAN_MIN_PAY_WEEK));
      const needPay = payMicro + payCredit;
      if (game.cash >= needPay) {
        game.cash -= needPay; game.microDebt -= payMicro; game.creditDebt -= payCredit;
        weekExpense += needPay; debtPaymentThisWeek = needPay;
        game._missedPayments = 0;
        log(`💳 Обяз. платёж: −${needPay}`, 'expense');
        showToast(`💳 Обяз. платёж: −${needPay} BYN`, 'expense', false);
      } else {
        const partial = Math.max(0, game.cash);
        game.cash -= partial;
        let left = partial;
        const mPay = Math.min(payMicro, left); left -= mPay; game.microDebt -= mPay;
        const cPay = Math.min(payCredit, left); game.creditDebt -= cPay;
        weekExpense += partial; debtPaymentThisWeek = partial;
        game.mood = clamp(game.mood - 10, 0, 100); game.health = clamp(game.health - 5, 0, 100);
        game.stress = clamp((game.stress || 0) + 10, 0, 100);
        game._missedPayments = (game._missedPayments || 0) + 1;
        log(`⚠️ Просрочка по долгу! (${game._missedPayments}/${MISSED_PAYMENT_LIMIT})`, 'lose');
        showToast(`⚠️ Просрочка по долгу! (${game._missedPayments}/${MISSED_PAYMENT_LIMIT})`, 'expense', true);
        addMoodlet('debt_missed', 'Просрочка по долгу', '⚠️', { stress: 5, mood: -2 }, 2);
        if (game._missedPayments >= MISSED_PAYMENT_LIMIT) {
          game.restructured = true;
          game._restructureMonths = 6;
          game.microDebt = 0; game.creditDebt = 0;
          game._restructureDebt = Math.round(getTotalDebt() * 1.1);
          log(`📉 Реструктуризация долга: ${game._restructureDebt} BYN под 0% на 6 месяцев`, 'event');
          showToast(`📉 Реструктуризация долга: ${game._restructureDebt} BYN`, 'warn', true);
        }
      }
    }
    // Проценты по долгу
    if (game.microDebt > 0) { const i = Math.round(game.microDebt * MICRO_RATE_WEEK); if (i >= 1) { game.microDebt += i; log(`💳 Микрозайм: +${i}`, 'expense'); game._everHadDebt = true; } }
    if (game.creditDebt > 0) { const i = Math.round(game.creditDebt * LOAN_RATE_WEEK); if (i >= 1) { game.creditDebt += i; log(`💳 Кредит: +${i}`, 'expense'); game._everHadDebt = true; } }
    // Реструктурированные платежи
    if (game._restructureDebt > 0) {
      const pay = Math.min(game._restructureDebt, Math.round(getSalaryPortion() * 0.3));
      game.cash -= pay; game._restructureDebt -= pay; weekExpense += pay;
      game._restructureMonths = (game._restructureMonths || 0) - 1;
      log(`📉 Выплата по реструктуризации: −${pay}`, 'expense');
      if (game._restructureDebt <= 0 || game._restructureMonths <= 0) { game._restructureDebt = 0; game._restructureMonths = 0; log(`✅ Реструктуризация закрыта`, 'win'); }
    }
    // Кризис: ставки вверх
    if (game._monthInCrisis && game.mortgage.active) {
      const delta = diff.shockRate || 0.03;
      const oldRate = game.mortgage.type === 'diff' ? game.mortgage.rateDiff : game.mortgage.rateAnn;
      const newRate = Math.min(0.35, oldRate + delta);
      if (game.mortgage.type === 'diff') game.mortgage.rateDiff = newRate; else game.mortgage.rateAnn = newRate;
      log(`🌪️ Кризис: ставка ипотеки ${(oldRate * 100).toFixed(1)}% → ${(newRate * 100).toFixed(1)}%`, 'event');
    }
  }

  // Случайные принудительные платежи недели (поломки, акции, дети, родители)
  maybeTriggerMiscPayments();

  // Случайная ситуация недели
  const available = SITUATIONS.filter(s => {
    if (s.requiresCar && !game.hasCar) return false;
    if (s.requiresKids && totalKids() === 0) return false;
    if (s.requiresPet === 'cat' && game.pets.cat === 0) return false;
    if (s.requiresPet === 'dog' && game.pets.dog === 0) return false;
    if (s.requiresPet === 'any' && totalPets() === 0) return false;
    if (s.requiresLowMood && game.mood >= 40) return false;
    return true;
  });
  let sitText = 'Спокойная неделя', sitCash = 0;
  if (available.length && Math.random() < diff.eventChance) {
    const sit = available[Math.floor(Math.random() * available.length)];
    sitCash = sit.cash;
    if (sit.insurance === 'health' && game.insurance.health) sitCash = Math.round(sitCash * 0.4);
    if (sit.insurance === 'property' && game.insurance.property) sitCash = Math.round(sitCash * 0.5);
    sitText = sit.text;
    if (sitCash > 0) { game.pendingIncome += sitCash; log(`⚡ ${sit.text} (+${sitCash} к ЗП)`, 'event'); }
    else { game.cash += sitCash; weekExpense += -sitCash; log(`⚡ ${sit.text} (${sitCash})`, 'event'); }
    if (sit.mood) game.mood = clamp(game.mood + sit.mood, 0, 100);
    if (sit.health) game.health = clamp(game.health + sit.health, 0, 100);
    if (sit.wellbeing) game.wellbeing = clamp((game.wellbeing ?? 60) + sit.wellbeing, 0, 100);
    if (sit.mood && sit.mood < 0) game.stress = clamp((game.stress || 0) + 3, 0, 100);
  }

  // Стресс: растёт от долгов и минусов настроения, снижается при хорошем настроении
  if ((game.stress || 0) > 0 || game.mood < 50) {
    if (getTotalDebt() > 0) game.stress = clamp((game.stress || 0) + Math.max(1, Math.round(3 * applySkillBonus('stress'))), 0, 100);
    if (game.mood >= 60) game.stress = clamp((game.stress || 0) - 2, 0, 100);
  }
  // v6.1: динамика сложности — обстоятельства недели поднимают стресс, а стресс бьёт по настроению
  if (game._monthInCrisis) game.stress = clamp((game.stress || 0) + 6, 0, 100);
  if (getTotalDebt() > 0) game.stress = clamp((game.stress || 0) + 2, 0, 100);
  if ((game.miscThisWeek || 0) > 0) game.stress = clamp((game.stress || 0) + 3, 0, 100);
  if (totalKids() >= 2) game.stress = clamp((game.stress || 0) + 2, 0, 100);
  if ((game.stress || 0) >= 60) game.mood = clamp(game.mood - 2, 0, 100);
  if ((game.stress || 0) >= 90) game.mood = clamp(game.mood - 3, 0, 100);
  if ((game.stress || 0) >= 70 && game.cash > 0) game.cash = Math.max(0, game.cash - Math.min(30, Math.round(game.cash * 0.02)));
  if (hasAspirationPerk('calm')) game.stress = clamp((game.stress || 0) - 2, 0, 100);

  // Благополучие: недельная динамика и влияние на настроение/здоровье/стресс
  game.wellbeing = clamp((game.wellbeing ?? 60) - 1, 0, 100);
  if (game.wellbeing >= 70) {
    game.mood = clamp(game.mood + 2, 0, 100);
  } else if (game.wellbeing < 30) {
    game.mood = clamp(game.mood - 3, 0, 100);
    game.stress = clamp((game.stress || 0) + 3, 0, 100);
    game.health = clamp(game.health - 2, 0, 100);
    log(`😊 Низкое благополучие (${Math.round(game.wellbeing)}): −3 настр., +3 стресс, −2 здор.`, 'lose');
  }

  game.mood = clamp(game.mood, 0, 100);
  game.health = clamp(game.health, 0, 100);
  game.stress = clamp(game.stress || 0, 0, 100);
  game.wellbeing = clamp(game.wellbeing ?? 60, 0, 100);
  game.family.kidsHappiness = clamp(game.family.kidsHappiness, 0, 100);
  checkWishesLive();
  updateWishes();
  applyRelationEffects();
  resolveWishes();
  game.monthlyIncome += weekIncome; game.monthlyExpense += weekExpense;
  game._incomeThisWeek = weekIncome;

  checkWeeklyChallenge();
  resolveWeekMilestones();
  if (game._kittyBornThisWeek > 0) { game._petBreedWeek = 0; log(`🐱 Вязка завершена: котята на продажу`, 'event'); }
  if ((game._transferredThisWeek || 0) > 0) game._savingsStreak = (game._savingsStreak || 0) + 1;
  else game._savingsStreak = 0;

  let monthlyReport = null;
  if (isMonthlyBillsWeek()) {
    game.monthlySavings = getSavingsNet() - (game.monthStartSavings || 0);
    game.monthlyHistory.push({ month: monthNumber(), income: Math.round(game.monthlyIncome), expense: Math.round(game.monthlyExpense),
      savings: Math.round(game.monthlySavings), netCapital: Math.round(getSavingsNet()) });
    monthlyReport = { month: monthNumber(), income: Math.round(game.monthlyIncome), expense: Math.round(game.monthlyExpense),
      savings: Math.round(game.monthlySavings), goal: game.totalGoalCost };
    log(`📊 Месяц ${monthNumber()}: +${monthlyReport.income}, −${monthlyReport.expense}, отложено ${monthlyReport.savings >= 0 ? '+' : ''}${monthlyReport.savings}`, 'event');
    if (monthlyReport.savings >= 0) showToast(`📊 Отложено: +${monthlyReport.savings} BYN`, 'info', false);
    else showToast(`📊 Месяц в минусе: ${monthlyReport.savings}`, 'expense', false);
  }

  game.weekSummary = { income: weekIncome, expense: weekExpense, sitCash, sitText, monthlyReport,
    newMoodlets: (game._newMoodletsThisWeek || []).slice(),
    wishes: (game.wishes || []).map(w => ({ id: w.id, done: w.done })), wishResult: game.wishResult || null,
    relAvg: Math.round(getRelationAvg()),
    sickCost: sickCostThisWeek, debtPayment: debtPaymentThisWeek, penalties,
    sideTitle: game._lastSideTitle || null, sidePay: game._lastSidePay || 0,
    kittyBorn: game._kittyBornThisWeek || 0,
    misc: game._weekMisc || [], monthBills: game._monthBills || null,
    moodDelta: game.mood - moodStart, stressDelta: (game.stress || 0) - stressStart };
  game._lastMoodDelta = game.mood - game._weekStartMood;
  // Живой журнал: запись за неделю для графика «доход/расход по неделям»
  game.journal = game.journal || [];
  game.journal.push({
    week: game.week, income: Math.round(weekIncome), expense: Math.round(weekExpense),
    mood: Math.round(game.mood), stress: Math.round(game.stress || 0),
    savings: Math.round(getSavingsNet() - (game._weekStartSavings || 0))
  });
  const wgNow = checkWeekGoals();
  game._starHistory = (game._starHistory || []).concat([wgNow.done]);

  // Первые 2 недели: при нехватке наличных автоматически берём из накоплений, а не уходим в минус
  if (game.week <= 2 && game.cash < -0.5) {
    coverShortfallFromSavings(-game.cash);
  }
  if (game.cash < 0) { game.phase = 'emergency'; render(); return; }
  game.phase = 'result';
  if (typeof maybeShowWeekReport === 'function') maybeShowWeekReport(game.weekSummary);
  render();
}

function calculateMortgagePayment() {
  const m = game.mortgage;
  if (!m.active || m.remaining <= 0) return 0;
  const monthsLeft = Math.max(1, m.termMonths - (m.monthsPaid || 0));
  const monthlyRate = (m.type === 'diff' ? m.rateDiff : m.rateAnn) / 12;
  if (m.type === 'diff') { const pp = m.remaining / monthsLeft; const ip = m.remaining * monthlyRate; m.remaining -= pp; m.monthsPaid++; return pp + ip; }
  if (monthlyRate === 0) { m.remaining -= m.remaining / monthsLeft; return m.remaining / monthsLeft; }
  const factor = Math.pow(1 + monthlyRate, monthsLeft);
  const payment = m.remaining * monthlyRate * factor / (factor - 1);
  m.remaining -= (payment - m.remaining * monthlyRate); m.monthsPaid++; return payment;
}

function takeMortgage(type) {
  const aptGoal = game.goals.find(g => g.key === 'apartment');
  if (!aptGoal) { alert('Цель «Квартира» не выбрана'); return; }
  if (game.mortgage.active) { alert('Ипотека уже оформлена'); return; }
  const downPayment = aptGoal.cost * game.mortgage.downPct;
  if (game.cash < downPayment) { alert(`Нужно ${Math.round(downPayment)} BYN на взнос`); return; }
  game.cash -= downPayment;
  const principal = aptGoal.cost - downPayment;
  game.mortgage.active = true; game.mortgage.principal = principal; game.mortgage.remaining = principal;
  game.mortgage.type = type || 'diff'; game.mortgage.monthsPaid = 0; game.mortgage.termMonths = 240;
  log(`🏦 Ипотека (${type === 'diff' ? 'дифф.' : 'аннуитет'}): взнос −${Math.round(downPayment)}, кредит ${Math.round(principal)}`, 'event');
  log(`🏠 Квартира куплена!`, 'win');
  showToast(`🏠 Квартира куплена!`, 'income', true);
  closeMortgageModal();
  if (game.goalsCompleted && !game.goalsCompleted.includes('apartment')) game.goalsCompleted.push('apartment');
  if (allGoalsAchieved()) checkVictory();
  render();
}

function addPet(type) {
  const cost = type === 'cat' ? 100 : 200;
  if (game.pets[type] >= 2) { alert('Максимум 2'); return; }
  if (game.cash < cost) { alert('Недостаточно наличных'); return; }
  game.cash -= cost; game.pets[type]++;
  log(`🐾 Завели ${type === 'cat' ? 'кошку' : 'собаку'}: −${cost}`, 'expense');
  render();
}

/* ===== ЖИВОТНЫЕ: ПОКУПКА, ПРОДАЖА, ВЯЗКА ===== */
function buyAnimal(type) {
  const info = ANIMAL_PRICES[type];
  if (!info) return;
  if (game.cash < info.buy) { alert('Недостаточно наличных'); return; }
  game.cash -= info.buy;
  game.pets[type] = (game.pets[type] || 0) + 1;
  log(`🐾 Купили: ${info.name} (−${info.buy})`, 'expense');
  render();
}
function sellAnimal(type) {
  const info = ANIMAL_PRICES[type];
  if (!info) return;
  if ((game.pets[type] || 0) <= 0) return;
  const price = info.sell;
  game.pets[type]--;
  game.cash += price;
  game._animalsSold = (game._animalsSold || 0) + 1;
  log(`💵 Продали ${info.name}: +${price}`, 'income');
  showToast(`💵 Продали ${info.name}: +${price}`, 'income', false);
  render();
}

function takeMicroloan() {
  const needed = Math.abs(game.cash);
  const loan = Math.ceil(needed / 50) * 50;
  game.cash += loan; game.microDebt += loan;
  game._everHadDebt = true;
  log(`🆘 Микрозайм: +${loan} (0,5%/нед)`, 'event');
  showToast(`🆘 Микрозайм: +${loan} BYN`, 'expense', false);
  game.phase = 'result';
  if (typeof maybeShowWeekReport === 'function') maybeShowWeekReport(game.weekSummary);
  render();
}
function declineMicroloan() {
  const need = Math.abs(game.cash);
  if (need > 0) {
    const loan = Math.ceil(need / 100) * 100;
    game.cash += loan; game.creditDebt += loan; game._everHadDebt = true;
    log(`🏦 Экстренный кредит наличными: +${loan} (12,3%/год)`, 'event');
    showToast(`🏦 Кредит наличными: +${loan}`, 'warn', false);
  }
  game.mood = clamp(game.mood - 5, 0, 100);
  game.stress = clamp((game.stress || 0) + 4, 0, 100);
  game.phase = 'result';
  if (typeof maybeShowWeekReport === 'function') maybeShowWeekReport(game.weekSummary);
  render();
}

/* ==== ЗАЁМ У РОДСТВЕННИКОВ ==== */
function borrowFamily(amount) {
  if (!game || game.phase !== 'emergency') return;
  const need = Math.abs(game.cash);
  const maxAvail = Math.max(need, 200) + 100;
  const sum = Math.max(need, Math.min(amount, maxAvail));
  game.cash += sum; game.familyDebt = (game.familyDebt || 0) + sum;
  if (!game._familyBorrowed) { game._familyBorrowed = 1; game.mood = clamp(game.mood - 5, 0, 100); game.stress = clamp((game.stress || 0) + 3, 0, 100); }
  log(`👨‍👩‍👧 Заняли у родителей: +${Math.round(sum)} (вернуть без процентов)`, 'event');
  showToast(`👨‍👩‍👧 Заняли у родных: +${Math.round(sum)}`, 'info', false);
  if (game.cash >= 0) { game.phase = 'result'; render(); }
}

function bankDebt() {
  const total = Math.max(0, game.bankDebt || 0);
  if (total <= 0) return;
  const pay = Math.min(total, Math.round(total * 0.2));
  game.cash -= pay; game.bankDebt -= pay;
  log(`🏦 Возврат банку: −${pay} (осталось ${Math.round(game.bankDebt)})`, 'expense');
  if (game.cash < 0) { game.phase = 'emergency'; render(); return; }
  game.phase = 'result';
  if (typeof maybeShowWeekReport === 'function') maybeShowWeekReport(game.weekSummary);
  render();
}
function postponeBankDebt() {
  game.bankDebt = Math.round((game.bankDebt || 0) * 1.02);
  game.mood = clamp(game.mood - 3, 0, 100);
  log(`🏦 Долг банку перенесён (+2%)`, 'expense');
  game.phase = 'result';
  if (typeof maybeShowWeekReport === 'function') maybeShowWeekReport(game.weekSummary);
  render();
}

/* ==== ЗАЩИТА ОТ БАНКРОТСТВА В ПЕРВЫЕ 2 НЕДЕЛИ ==== */
function checkFirstWeeksBankruptcy() {
  if (game.week <= 2) return false;
  if (getTotalDebt() > game.cash + getSavingsTotal() && getTotalDebt() > 0 && getTotalDebt() > game.salaryMonth * 2) {
    game.phase = 'over'; game.won = false; game.bankrupt = true;
    log(`💀 БАНКРОТСТВО: долг ${Math.round(getTotalDebt())} > капитал`, 'lose'); render(); return true;
  }
  return false;
}

function goToAllocate() {
  if (game.phase !== 'result') return;
  if (game.week > 2 && getTotalDebt() > game.cash + getSavingsTotal() && getTotalDebt() > 0) {
    game.phase = 'over'; game.won = false; game.bankrupt = true;
    log(`💀 БАНКРОТСТВО: долг ${Math.round(getTotalDebt())} > капитал`, 'lose'); render(); return;
  }
  if (!game.lifeEventRolledThisWeek) {
    game.lifeEventRolledThisWeek = true;
    const diff = getDifficulty();
    if (Math.random() < diff.lifeEventChance) {
      const pool = LIFE_EVENTS.filter(e => !e.cond || e.cond());
      if (pool.length > 0) {
        game.currentLifeEvent = pool[Math.floor(Math.random() * pool.length)];
        game.phase = 'lifeEvent';
        render();
        return;
      }
    }
  }
  game.phase = 'allocate'; render();
}

function resolveLifeEvent(idx) {
  const ev = game.currentLifeEvent;
  if (!ev) { game.phase = 'allocate'; render(); return; }
  const opt = ev.options[idx];
  if (!opt) return;
  if (opt.cash) { game.cash += opt.cash; log(`🎭 ${ev.title}: ${opt.label} (${opt.cash >= 0 ? '+' : ''}${opt.cash})`, opt.cash >= 0 ? 'income' : 'expense'); }
  if (opt.mood) game.mood = clamp(game.mood + opt.mood, 0, 100);
  if (opt.health) game.health = clamp(game.health + opt.health, 0, 100);
  if (opt.stress) game.stress = clamp((game.stress || 0) + opt.stress, 0, 100);
  if (opt.wellbeing) game.wellbeing = clamp((game.wellbeing ?? 60) + opt.wellbeing, 0, 100);
  if (opt.onSelect) opt.onSelect(game);
  game.currentLifeEvent = null;
  if (game.cash < 0) { game.phase = 'emergency'; render(); return; }
  game.phase = 'allocate'; render();
}

function pickTransferType(type) {
  _transferType = type;
  _cancelArmed = false;
  renderTransferModal();
}
function acceptTransfer() {
  transferTo(_transferType);
}
function cancelTransfer() {
  const btn = document.getElementById('transferCancelBtn');
  if (!_cancelArmed) {
    _cancelArmed = true;
    if (btn) btn.textContent = 'Нажмите ещё раз для отмены';
    return;
  }
  _cancelArmed = false;
  closeTransferModal();
}
function transferTo(type) {
  if (!game || game.phase === 'over') return;
  const amt = parseFloat(document.getElementById('transferAmount')?.value || document.getElementById('transferInput')?.value) || 0;
  if (amt <= 0) { alert('Введите сумму'); return; }
  if (game.cash + 0.01 < amt) { alert(`Недостаточно наличных: в кошельке ${Math.round(game.cash)} BYN`); return; }
  if (type === 'rev') {
    game.cash -= amt; game.depositRev += amt;
    addSkillXp('fin', 20);
    log(`🏦 Отзывный вклад: +${Math.round(amt)} BYN`, 'expense');
  } else if (type === 'nonrev') {
    game.cash -= amt; game.depositNonRev += amt;
    addSkillXp('fin', 20);
    log(`🔒 Безотзывный вклад: +${Math.round(amt)} BYN`, 'expense');
  } else if (type === 'usd') {
    const p = game.usdRate * (1 + USD_SPREAD); const u = amt / p;
    game.cash -= amt; game.usdCash += u;
    log(`💱 Куплено $${u.toFixed(2)} за ${Math.round(amt)} BYN`, 'expense');
  }
  _cancelArmed = false;
  closeTransferModal(); render();
}
function withdrawRevAmount() {
  if (!game || game.depositRev <= 0) return;
  const amt = parseFloat(document.getElementById('withdrawRevAmount')?.value) || 0;
  if (amt <= 0) { alert('Введите сумму'); return; }
  if (amt > game.depositRev + 0.01) { alert(`На отзывном вкладе ${Math.round(game.depositRev)} BYN`); return; }
  game.depositRev -= amt; game.cash += amt;
  log(`🏦 Снято с отзывного: +${Math.round(amt)} BYN`, 'income');
  renderTransferModal(); render();
}
function withdrawRevAll() {
  if (game.depositRev <= 0) return;
  const amt = game.depositRev;
  game.cash += amt;
  log(`🏦 Снято с отзывного: +${Math.round(amt)} BYN`, 'income');
  game.depositRev = 0;
  renderTransferModal(); render();
}
function sellUsdAmount() {
  if (!game || game.usdCash <= 0) return;
  const amt = parseFloat(document.getElementById('withdrawUsdAmount')?.value) || 0;
  if (amt <= 0) { alert('Введите сумму'); return; }
  if (amt > game.usdCash + 1e-6) { alert(`У вас только $${game.usdCash.toFixed(2)}`); return; }
  const sp = game.usdRate * (1 - USD_SPREAD);
  const bb = amt * sp;
  game.usdCash -= amt; game.cash += bb;
  log(`💱 Продано $${amt.toFixed(2)} → +${Math.round(bb)} BYN`, 'income');
  renderTransferModal(); render();
}
function sellAllUsd() {
  if (game.usdCash <= 0) return;
  const sp = game.usdRate * (1 - USD_SPREAD);
  const bb = game.usdCash * sp;
  game.usdCash = 0; game.cash += bb;
  log(`💱 Продано $ за ${Math.round(bb)} BYN`, 'income');
  renderTransferModal(); render();
}
function setAllAllocation(type) {
  if (game.phase !== 'allocate') return;
  const cashNet = Math.max(0, Math.round(game.cash));
  ['depositRevInput', 'depositNonRevInput', 'usdBuyInput', 'repayInput'].forEach(id => {
    const inp = document.getElementById(id);
    if (inp) inp.value = 0;
  });
  if (type === 'rev') {
    const inp = document.getElementById('depositRevInput');
    if (inp) inp.value = cashNet;
  } else if (type === 'rev50') {
    const inp = document.getElementById('depositRevInput');
    if (inp) inp.value = Math.floor(cashNet * 0.5);
  } else if (type === 'nonrev') {
    const inp = document.getElementById('depositNonRevInput');
    if (inp) inp.value = cashNet;
  } else if (type === 'usd') {
    const inp = document.getElementById('usdBuyInput');
    if (inp) inp.value = cashNet;
  } else if (type === 'repay') {
    const inp = document.getElementById('repayInput');
    if (inp) inp.value = cashNet;
  }
  updateRemain();
}
function saveAllRemainder() {
  if (game.phase !== 'allocate') return;
  const depR = parseFloat(document.getElementById('depositRevInput')?.value) || 0;
  const depN = parseFloat(document.getElementById('depositNonRevInput')?.value) || 0;
  const usdByn = parseFloat(document.getElementById('usdBuyInput')?.value) || 0;
  const repay = parseFloat(document.getElementById('repayInput')?.value) || 0;
  const rest = Math.max(0, Math.floor(game.cash - depR - depN - usdByn - repay));
  const inp = document.getElementById('depositRevInput');
  if (inp) inp.value = depR + rest;
  updateRemain();
}
function updateRemain() {
  const depR = parseFloat(document.getElementById('depositRevInput')?.value) || 0;
  const depN = parseFloat(document.getElementById('depositNonRevInput')?.value) || 0;
  const usdByn = parseFloat(document.getElementById('usdBuyInput')?.value) || 0;
  const repay = parseFloat(document.getElementById('repayInput')?.value) || 0;
  const rem = game.cash - depR - depN - usdByn - repay;
  const el = document.getElementById('remainCash');
  if (!el) return;
  el.textContent = Math.round(rem);
  el.className = rem < 0 ? 'neg' : '';
}
function repayAllDebt() {
  const totalDebt = getTotalDebt();
  if (totalDebt <= 0) return;
  if (game.cash < totalDebt) { alert(`Недостаточно. Долг ${Math.round(totalDebt)}, в кошельке ${Math.round(game.cash)}`); return; }
  game.cash -= totalDebt; game.microDebt = 0; game.creditDebt = 0; game.familyDebt = 0;
  log(`💳 Погашен весь долг: −${Math.round(totalDebt)}`, 'income');
  showToast(`💳 Долг погашен!`, 'income', false);
  render();
}
function confirmAllocation(silent) {
  if (game.phase !== 'allocate') return;
  const depR = parseFloat(document.getElementById('depositRevInput')?.value) || 0;
  const depN = parseFloat(document.getElementById('depositNonRevInput')?.value) || 0;
  const repay = parseFloat(document.getElementById('repayInput')?.value) || 0;
  const usdByn = parseFloat(document.getElementById('usdBuyInput')?.value) || 0;
  const usdSell = parseFloat(document.getElementById('usdSellInput')?.value) || 0;
  const withdrawRev = parseFloat(document.getElementById('withdrawRevInput')?.value) || 0;
  if (depR < 0 || depN < 0 || repay < 0 || usdByn < 0 || usdSell < 0 || withdrawRev < 0) { alert('Отрицательные суммы'); return; }
  const cashAvailable = game.cash + withdrawRev + (usdSell > 0 ? usdSell * game.usdRate * (1 - USD_SPREAD) : 0);
  if (depR + depN + repay + usdByn > cashAvailable + 0.01) { alert(`Доступно: ${Math.round(cashAvailable)}`); return; }
  if (usdSell > game.usdCash) { alert(`У вас только $${game.usdCash.toFixed(2)}`); return; }
  if (withdrawRev > game.depositRev) { alert(`На отзывном ${Math.round(game.depositRev)}`); return; }

  let transferred = depR + depN;
  if (usdSell > 0) { const sp = game.usdRate * (1 - USD_SPREAD); const bb = usdSell * sp; game.usdCash -= usdSell; game.cash += bb; log(`💱 Продано $${usdSell.toFixed(2)} → +${Math.round(bb)} BYN`); }
  if (withdrawRev > 0) { game.depositRev -= withdrawRev; game.cash += withdrawRev; log(`🏦 Снято с отзывного: +${Math.round(withdrawRev)}`); }
  if (repay > 0) {
    const available = game.cash - depR - depN - usdByn;
    const pay = Math.min(repay, Math.max(0, available));
    let left = pay;
    const fPay = Math.min(game.familyDebt || 0, left); left -= fPay; game.familyDebt = (game.familyDebt || 0) - fPay;
    const mPay = Math.min(game.microDebt, left); left -= mPay; game.microDebt -= mPay;
    const cPay = Math.min(game.creditDebt, left); left -= cPay; game.creditDebt -= cPay;
    game.cash -= (mPay + cPay + fPay);
    log(`💳 Погашено: −${Math.round(mPay + cPay + fPay)}`);
  }
  if (usdByn > 0) { const bp = game.usdRate * (1 + USD_SPREAD); const u = usdByn / bp; game.cash -= usdByn; game.usdCash += u; transferred += usdByn; log(`💱 Куплено $${u.toFixed(2)} за ${Math.round(usdByn)} BYN`); }
  if (depR > 0) { game.cash -= depR; game.depositRev += depR; log(`🏦 Отзывный вклад: ${Math.round(depR)}`); }
  if (depN > 0) { game.cash -= depN; game.depositNonRev += depN; log(`🏦 Безотзывный вклад: ${Math.round(depN)}`); }

  game._transferredThisWeek = (game._transferredThisWeek || 0) + transferred;
  if (transferred > 0) game._goalsOfWeekHit = (game._goalsOfWeekHit || 0) + 1;
  checkWishesLive();

  if (game.cash < -0.5 && game.week <= 2) coverShortfallFromSavings(-game.cash);
  if (game.cash < -0.5) {
    const need = Math.abs(game.cash);
    if (getTotalDebt() + need < game.salaryMonth * 3) {
      const loan = Math.ceil(need / 100) * 100;
      game.cash += loan; game.creditDebt += loan; game._everHadDebt = true;
      log(`🏦 Автокредит наличными: +${loan} (12,3%/год)`, 'event');
      if (!silent) {
        pendingAutoLoanModal = { amount: loan, totalDebt: getTotalDebt() };
        showToast(`🏦 Пришлось взять кредит наличными: +${loan}`, 'warn', true);
      }
    }
  }
  if (game.week > 2 && getTotalDebt() > game.cash + getSavingsTotal() && getTotalDebt() > 0 && getTotalDebt() > game.salaryMonth * 2) {
    game.phase = 'over'; game.won = false; game.bankrupt = true;
    log(`💀 БАНКРОТСТВО: долг ${Math.round(getTotalDebt())} > капитал`, 'lose'); render(); return;
  }
  checkGoalMilestones();
  checkAchievements();
  if (checkVictory()) { render(); return; }
  prepareUpcoming(); game.phase = 'upcoming'; render();
  if (!silent && pendingAutoLoanModal) renderAutoLoanModal();
}

let pendingAutoLoanModal = null;
function renderAutoLoanModal() {
  const info = pendingAutoLoanModal;
  pendingAutoLoanModal = null;
  if (!info) return;
  const body = document.getElementById('scene-body');
  if (!body) return;
  body.innerHTML = `
    <div class="modal-header"><span>🏦 Кредит наличными</span><button class="modal-close" onclick="closeSceneModal()">✕</button></div>
    <p class="modal-desc">Вы потратили больше, чем было в кошельке. Банк одобрил кредит <b>${info.amount} BYN</b> под 12,3% годовых. Общий долг: <b>${info.totalDebt} BYN</b>.</p>
    <div class="phase-actions"><button class="btn" onclick="closeSceneModal()">Понятно</button></div>`;
  document.getElementById('scene-modal').style.display = 'flex';
  game._modalShowing = true;
}

function prepareUpcoming() {
  const pool = UPCOMING_POOL.filter(s => !s.cond || s.cond());
  game.pendingUpcoming = [];
  game.upcomingChoices = {};
  const count = Math.min(pool.length, Math.random() < 0.5 ? 1 : 2);
  const shuffled = pool.slice().sort(() => Math.random() - 0.5);
  for (let i = 0; i < count; i++) { game.pendingUpcoming.push(shuffled[i]); game.upcomingChoices[shuffled[i].id] = null; }
}
function chooseUpcoming(sid, idx) { game.upcomingChoices[sid] = idx; render(); }
function confirmUpcoming() {
  if (game.phase !== 'upcoming') return;
  for (const sit of game.pendingUpcoming) if (game.upcomingChoices[sit.id] === null) return;
  log(`📅 Предстоящие события:`);
  for (const sit of game.pendingUpcoming) {
    const opt = sit.options[game.upcomingChoices[sit.id]];
    game.cash += opt.cash;
    if (opt.mood) game.mood = clamp(game.mood + opt.mood, 0, 100);
    if (opt.kidsHappiness) game.family.kidsHappiness = clamp(game.family.kidsHappiness + opt.kidsHappiness, 0, 100);
    if (opt.wellbeing) game.wellbeing = clamp((game.wellbeing ?? 60) + opt.wellbeing, 0, 100);
    if (opt.onSelect) opt.onSelect(game);
    log(`${sit.title}: ${opt.label}`, opt.cash >= 0 ? 'income' : 'expense');
  }
  if (game.cash < -0.5 && game.week <= 2) coverShortfallFromSavings(-game.cash);
  if (game.cash < -0.5) {
    const need = Math.abs(game.cash);
    const loan = Math.ceil(need / 100) * 100;
    game.cash += loan; game.creditDebt += loan; game._everHadDebt = true;
    log(`🏦 Кредит наличными после событий: +${loan} (12,3%/год)`, 'event');
    showToast(`🏦 Пришлось взять кредит наличными: +${loan}`, 'warn', false);
  }
  game.pendingUpcoming = []; game.upcomingChoices = {}; game.phase = 'weekend'; render();
}

function nextWeek() {
  if (game.phase !== 'weekend') return;
  const s = game.weekSummary;
  game._lastWeekData = s ? {
    income: Math.round(s.income), expense: Math.round(s.expense),
    savingsDelta: getSavingsNet() - (game._weekStartSavings || 0)
  } : null;
  game.capitalHistory.push(Math.round(getSavingsNet()));
  const finBonus = 0.005 * getSkillLvl('fin');
  if (game.depositRev > 0) game.depositRev += game.depositRev * (game.depositRateRev + finBonus) / 4;
  if (game.depositNonRev > 0) game.depositNonRev += game.depositNonRev * game.depositRateNonRev / 4;

  checkAchievements();
  if (checkVictory()) { render(); return; }
  if (game.week > 2 && getTotalDebt() > game.cash + getSavingsTotal() && getTotalDebt() > 0 && getTotalDebt() > game.salaryMonth * 2) {
    game.phase = 'over'; game.won = false; game.bankrupt = true;
    log(`💀 БАНКРОТСТВО.`, 'lose'); render(); return;
  }
  game.week++;
  if (game._upcomingEvent && game._upcomingEvent.week < game.week) game._upcomingEvent = null;
  if (game.week > game.maxWeeks) {
    game.phase = 'over'; game.won = false;
    log(`⏰ Время вышло!`, 'lose');
    checkAchievements();
    saveGame(); render(); return;
  }
  saveGame(); prepareWeek();
}

/* ===== ОТЧЁТЫ ===== */
function buildWeekStory(s) {
  if (!s) return '';
  const parts = [];
  parts.push(`<b>Неделя ${game.week}.</b> `);
  const salaryTag = isSalaryWeek() ? (isSalaryFirstHalf() ? '(1/2 зарплаты)' : '(2/2 зарплаты)') : '';
  if (s.income > 0) parts.push(`Ты получил <span class="ws-highlight">${Math.round(s.income)} BYN</span>${salaryTag ? ' ' + salaryTag : ''}. `);
  if (s.expense > 0) parts.push(`Расходы составили <span class="ws-warning">${Math.round(s.expense)} BYN</span>. `);
  if (s.sickCost > 0) parts.push(`<span class="ws-bad">Болезнь съела ${Math.round(s.sickCost)} BYN.</span> `);
  if (s.debtPayment > 0) parts.push(`<span class="ws-bad">Обязательный платёж по долгу: −${Math.round(s.debtPayment)} BYN.</span> `);
  if (s.sitCash) parts.push(`Ситуация: ${s.sitText} (<span class="ws-warning">${s.sitCash >= 0 ? '+' : ''}${s.sitCash} BYN</span>). `);
  if (s.sideTitle) parts.push(`🛠️ Подработка «${s.sideTitle}»: <span class="ws-highlight">+${s.sidePay} BYN</span>. `);
  if (s.kittyBorn) parts.push(`🐱 Родились котята: <span class="ws-highlight">+${s.kittyBorn}</span>. `);
  if (game.currentChallengeCompleted) {
    const ch = getChallenge();
    if (ch) parts.push(`<span class="ws-highlight">🎯 Вызов «${ch.title}» выполнен!</span> `);
  }
  const savingsDelta = getSavingsNet() - (game._weekStartSavings || getSavingsNet());
  if (savingsDelta > 0) parts.push(`Накопления выросли на <span class="ws-highlight">+${Math.round(savingsDelta)} BYN</span>. `);
  else if (savingsDelta < 0) parts.push(`Накопления снизились на <span class="ws-bad">${Math.round(savingsDelta)} BYN</span>. `);
  parts.push(`Настроение ${Math.round(game.mood)}, здоровье ${Math.round(game.health)}.`);
  return parts.join('');
}

function buildWeekComparison(s) {
  if (!s || !game._lastWeekData) return '';
  const lw = game._lastWeekData;
  const rows = [];
  const incDiff = s.income - lw.income;
  const expDiff = s.expense - lw.expense;
  const savDiff = (getSavingsNet() - (game._weekStartSavings || 0)) - (lw.savingsDelta || 0);
  if (Math.abs(incDiff) > 1) rows.push(`<div class="wc-row"><span class="lbl">Доход vs прошлая неделя</span><span class="val ${incDiff >= 0 ? 'pos' : 'neg'}">${incDiff >= 0 ? '+' : ''}${Math.round(incDiff)} BYN</span></div>`);
  if (Math.abs(expDiff) > 1) rows.push(`<div class="wc-row"><span class="lbl">Расходы vs прошлая неделя</span><span class="val ${expDiff >= 0 ? 'neg' : 'pos'}">${expDiff >= 0 ? '+' : ''}${Math.round(expDiff)} BYN</span></div>`);
  if (Math.abs(savDiff) > 1) rows.push(`<div class="wc-row"><span class="lbl">Накопления vs прошлая неделя</span><span class="val ${savDiff >= 0 ? 'pos' : 'neg'}">${savDiff >= 0 ? '+' : ''}${Math.round(savDiff)} BYN</span></div>`);
  if (!rows.length) return '';
  return `<div class="week-comparison">${rows.join('')}</div>`;
}

function buildWeekAdvice(s) {
  if (!s) return '';
  const tips = [];
  const expPct = s.income > 0 ? (s.expense / s.income) * 100 : 0;
  if (expPct > 100) tips.push('Ты тратишь больше, чем зарабатываешь — попробуй урезать необязательные расходы.');
  else if (expPct > 80) tips.push('Расходы близки к доходу. Подумай, что можно сократить.');
  else if (expPct < 50) tips.push('Отличная норма сбережений! Ты откладываешь больше половины дохода.');
  if (game.mood < 40) tips.push('Настроение низкое — риск заболеть выше. Добавь отдых или прогулку.');
  if (game.health < 40) tips.push('Здоровье падает. Аптека или отдых помогут восстановиться.');
  if (getTotalDebt() > 0) tips.push('Долг растёт — попробуй погасить его в фазе распределения.');
  if ((game._transferredThisWeek || 0) === 0 && game.cash > 500) tips.push('В кошельке скопилось много денег — переведи их в накопления через «💾».');
  if (tips.length === 0) tips.push('Хорошая неделя! Продолжай в том же духе.');
  return `<div class="week-advice">💡 <b>Совет:</b> ${tips.slice(0, 2).join(' ')}</div>`;
}

/* ===== ЭПИЛОГ ===== */
function applyEpilogue(choice) {
  if (!game || game.epilogueApplied) return;
  game.epilogueApplied = true;
  game.epilogueChoice = choice;
  if (choice === 'treat') { game.cash = Math.max(0, game.cash - 200); game.mood = clamp(game.mood + 10, 0, 100); }
  if (choice === 'invest') { game.depositRev = Math.round(game.depositRev * 1.05 + 100); }
  game.epilogueText = (EPILOGUE_CHOICES.find(c => c.id === choice) || {}).text || '';
  log(`📖 Эпилог: ${choice}`, 'event');
  render();
}

function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      game: JSON.parse(JSON.stringify(game)), logEntries,
      selectedGoals, selectedPeriod: selectedPeriod?.key,
      selectedDifficulty, selectedTrait, version: 7
    }));
  } catch (e) {}
}
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data.game || data.game.phase === 'over') return false;
    game = data.game; logEntries = data.logEntries || [];
    if (data.selectedGoals) selectedGoals = data.selectedGoals;
    if (data.selectedPeriod) selectedPeriod = PERIODS.find(p => p.key === data.selectedPeriod);
    if (data.selectedDifficulty) selectedDifficulty = data.selectedDifficulty;
    if (data.selectedTrait) selectedTrait = data.selectedTrait;
    if (!game.trait) game.trait = null;
    if (!game.skills) game.skills = { fin: { xp: 0, lvl: 0 }, healthS: { xp: 0, lvl: 0 }, emo: { xp: 0, lvl: 0 } };
    if (!game.relations) game.relations = {};
    if (!Array.isArray(game.wishes)) game.wishes = [];
    // Миграция старых полей
    if (game.microDebt === undefined) game.microDebt = 0;
    if (game.creditDebt === undefined) game.creditDebt = 0;
    if (game.depositRev === undefined) game.depositRev = 0;
    if (game.depositNonRev === undefined) game.depositNonRev = 0;
    if (game.lifeEventRolledThisWeek === undefined) game.lifeEventRolledThisWeek = false;
    if (game.currentLifeEvent === undefined) game.currentLifeEvent = null;
    if (game.monthStartSavings === undefined) game.monthStartSavings = getSavingsNet();
    if (game.unlockedAchievements === undefined) game.unlockedAchievements = [];
    if (game.goalMilestones === undefined) game.goalMilestones = {};
    if (game.wellbeing === undefined) game.wellbeing = 60;
    if (game._clothesInfl === undefined) game._clothesInfl = 1;
    if (game._lastWeekData === undefined) game._lastWeekData = null;
    if (game._weekStartSavings === undefined) game._weekStartSavings = getSavingsNet();
    if (game.goalsOfWeek === undefined) game.goalsOfWeek = [];
    if (game.goalsCompleted === undefined) game.goalsCompleted = [];
    if (game._penaltiesThisWeek === undefined) game._penaltiesThisWeek = 0;
    if (game._autoSavePercent === undefined) game._autoSavePercent = 0;
    if (game._restructureDebt === undefined) game._restructureDebt = 0;
    if (game._restructureMonths === undefined) game._restructureMonths = 0;
    if (game.pets) {
      for (const k of ['kindergarten', 'cattle', 'sheep', 'poultry']) {
        if (game.pets[k] === undefined) game.pets[k] = 0;
      }
    }
    if (game.bredThisWeek === undefined) game.bredThisWeek = false;
    if (game._petBreeds === undefined) game._petBreeds = 0;
    if (game._animalsSold === undefined) game._animalsSold = 0;
    if (game._sideOffersTaken === undefined) game._sideOffersTaken = 0;
    if (game._sideOffer === undefined) game._sideOffer = null;
    if (game._petBreedWeek === undefined) game._petBreedWeek = 0;
    if (game._popups === undefined) game._popups = [];
    if (game._modalShowing === undefined) game._modalShowing = false;
    if (game._weekMisc === undefined) game._weekMisc = [];
    if (game._monthBills === undefined) game._monthBills = null;
    // v6.1
    if (game.stress === undefined) game.stress = 30;
    if (game._weekStartStress === undefined) game._weekStartStress = game.stress;
    if (game.familyDebt === undefined) game.familyDebt = 0;
    if (game.bankDebt === undefined) game.bankDebt = 0;
    if (game.pendingReplies === undefined) game.pendingReplies = [];
    if (game.journal === undefined) game.journal = [];
    if (game._upcomingEvent === undefined) game._upcomingEvent = null;
    if (game.inventory === undefined) game.inventory = defaultInventory({});
    if (game.inventory) game.inventory.forEach(it => { if (!it.buyPrice) it.buyPrice = Math.round((it.value || 200) * 4); });
    if (game.hunger === undefined) game.hunger = 70;
    // v8: динамика
    ensureDynamics();
    if (game._lastSickWeek === undefined) game._lastSickWeek = 0;
    if (game._lastRandomSickWeek === undefined) game._lastRandomSickWeek = -99;
    if (!Array.isArray(game.replaceNeeded)) game.replaceNeeded = [];
    if (game.goals && game.goals.some(g => g.key === 'apartment' && g.mode !== 'down')) {
      const apt = game.goals.find(g => g.key === 'apartment');
      apt.mode = 'down';
    }
    if (game.mortgage && game.mortgage.downPct === undefined) game.mortgage.downPct = 0.2;
    game.totalGoalCost = getTotalGoalCost();
  ensureDynamics();
  initRelations();
  if (!Array.isArray(game.wishes) || !game.wishes.length) pickWishes();
  if (game.trait) { const tr = TRAITS.find(t => t.id === game.trait); if (tr) log('🎭 Черта: ' + tr.name + ' — ' + tr.desc); }
    document.getElementById('setup-screen').classList.remove('active');
    document.getElementById('game-screen').classList.add('active');
    return true;
  } catch (e) { return false; }
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
function exportSave() {
  const blob = new Blob([JSON.stringify({ game, logEntries })], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'eco-save.json'; a.click();
}
function importSave(fileInput) {
  const file = fileInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (data.game) { game = data.game; logEntries = data.logEntries || []; saveGame(); render(); }
    } catch (e) { alert('Ошибка импорта'); }
  };
  reader.readAsText(file);
}
function importSaveFromInput() {
  const el = document.getElementById('importFile');
  if (el && el.files && el.files.length) importSave(el);
}
function loadSettings() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); } catch (e) { return {}; }
}
function saveSettings(s) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) {} }
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.toggle('theme-light', theme === 'light');
  const btn = document.getElementById('theme-toggle');
  if (btn) btn.textContent = theme === 'light' ? '☀️' : '🌙';
  syncSoundToggle();
}
function toggleTheme() {
  const cur = document.documentElement.dataset.theme || 'dark';
  const next = cur === 'dark' ? 'light' : 'dark';
  applyTheme(next); saveSettings(Object.assign({}, loadSettings(), { theme: next }));
}

/* ===== ЗВУК (лёгкий UI-фидбек, отключается в настройках) ===== */
function syncSoundToggle() {
  const btn = document.getElementById('sound-toggle');
  if (!btn) return;
  const on = soundEnabled();
  btn.textContent = on ? '🔊' : '🔇';
  btn.title = on ? 'Звук включён' : 'Звук выключен';
}
function soundEnabled() {
  const s = loadSettings();
  return s.sound !== false; // по умолчанию включён
}
function toggleSound() {
  const s = loadSettings();
  s.sound = s.sound === false ? true : false;
  saveSettings(s);
  const btn = document.getElementById('sound-toggle');
  if (btn) {
    btn.textContent = s.sound ? '🔊' : '🔇';
    btn.title = s.sound ? 'Звук включён' : 'Звук выключен';
  }
}
function playSound(kind) {
  if (!soundEnabled()) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    const freq = kind === 'win' ? 880 : kind === 'lose' ? 220 : kind === 'click' ? 520 : 660;
    osc.frequency.value = freq;
    osc.type = kind === 'lose' ? 'sawtooth' : 'sine';
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
    osc.start(); osc.stop(ctx.currentTime + 0.2);
    setTimeout(() => { try { ctx.close(); } catch (e) {} }, 300);
  } catch (e) {}
}

/* ===== АВТОИГРА ===== */
function autoPlayStep() {
  if (!game || game.phase === 'over') return;
  const phase = game.phase;
  if (phase === 'select') {
    if (game._weekInterrupt && game._weekInterrupt.resolved === false) resolveInterrupt(0);
    const avail = getAvailableActions();
    const picked = [];
    const prefer = ['overtime', 'side', 'rest', 'walk', 'pet_time', 'kids_act', 'transport', 'food'];
    for (const id of prefer) {
      if (picked.length >= game.maxPicks) break;
      if (avail.some(a => a.id === id)) picked.push(id);
    }
    for (const a of avail) {
      if (picked.length >= game.maxPicks) break;
      if (picked.includes(a.id) || FOOD_TIERS.includes(a.id)) continue;
      picked.push(a.id);
    }
    game.selectedActions = picked.slice(0, game.maxPicks);
    confirmSelection();
  } else if (phase === 'emergency') { takeMicroloan(); }
  else if (phase === 'result') { goToAllocate(); }
  else if (phase === 'lifeEvent') { resolveLifeEvent(0); }
  else if (phase === 'allocate') { confirmAllocation(true); }
  else if (phase === 'upcoming') { for (const s of game.pendingUpcoming) if (game.upcomingChoices[s.id] === null) game.upcomingChoices[s.id] = 0; confirmUpcoming(); }
  else if (phase === 'weekend') { nextWeek(); }
  else if (phase === 'popup') { dismissMiscPopup(); }
}
function autoplay(seed) {
  if (!game) { alert('Сначала начните игру'); return; }
  let guard = 0;
  const maxSteps = 5000;
  while (game.phase !== 'over' && guard < maxSteps) {
    autoPlayStep();
    guard++;
  }
  if (game.phase === 'over') {
    render();
    return { won: game.won, bankrupt: game.bankrupt, week: game.week, savings: Math.round(getSavingsNet()), cash: Math.round(game.cash) };
  }
  return { won: false, bankrupt: false, week: game.week, savings: Math.round(getSavingsNet()), cash: Math.round(game.cash) };
}
