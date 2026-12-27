/* ==========================================================================
   Экономический тренажёр РБ · v6.1 — интерфейс
   Рендер, модалки, графики, онбординг, тосты.
   ========================================================================== */

/* ===== АВАТАР ИГРОКА (настроение / здоровье / стресс) ===== */
function renderAvatar() {
  const mood = game.mood, health = game.health, stress = game.stress || 0;
  const mouth = mood >= 80 ? 'M 16 38 Q 30 52 44 38' : mood >= 60 ? 'M 18 41 Q 30 47 42 41' : mood >= 40 ? 'M 20 44 L 40 44' : 'M 18 47 Q 30 36 42 47';
  const browL = stress >= 70 ? 'M 16 19 L 26 23' : 'M 16 21 L 26 20';
  const browR = stress >= 70 ? 'M 44 19 L 34 23' : 'M 44 21 L 34 20';
  const eyes = stress >= 70 ? 'M 20 28 L 26 31 M 34 28 L 40 31' : 'M 21 27 h 5 M 34 27 h 5';
  const bg = mood >= 80 ? '#22c55e' : mood >= 60 ? '#84cc16' : mood >= 40 ? '#f59e0b' : '#ef4444';
  const healthRing = health >= 70 ? '#22c55e' : health >= 40 ? '#f59e0b' : '#ef4444';
  const cls = mood >= 60 ? 'av-good' : mood >= 40 ? 'av-ok' : 'av-bad';
  return `<div class="avatar ${cls}" title="Настроение ${Math.round(mood)} · Здоровье ${Math.round(health)} · Стресс ${Math.round(stress)}" aria-label="Аватар">
    <svg viewBox="0 0 60 60" width="44" height="44">
      <circle cx="30" cy="30" r="27" fill="none" stroke="${healthRing}" stroke-width="3"/>
      <circle cx="30" cy="30" r="22" fill="${bg}"/>
      <path d="${browL}" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/>
      <path d="${browR}" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/>
      <path d="${eyes}" stroke="#1e293b" stroke-width="2.6" stroke-linecap="round"/>
      <path d="${mouth}" stroke="#1e293b" stroke-width="2.6" stroke-linecap="round" fill="none"/>
    </svg>
    ${stress >= 50 ? `<span class="av-badge ${stress >= 70 ? 'on' : ''}" title="Стресс ${Math.round(stress)}">⚡</span>` : ''}
  </div>`;
}

/* ===== v7: АНИМАЦИОННЫЙ ФИДБЕК ДЕЙСТВИЙ ===== */
function confettiBurst() {
  try {
    const colors = ['#007aff', '#5856d6', '#30d158', '#ff9f0a', '#ff453a', '#64d2ff'];
    for (let i = 0; i < 26; i++) {
      const p = document.createElement('div');
      p.className = 'confetti-piece';
      p.style.left = (Math.random() * 100) + 'vw';
      p.style.top = '-10px';
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = (Math.random() * 0.25) + 's';
      const dur = 1.1 + Math.random() * 0.8;
      p.style.animationDuration = dur + 's';
      p.style.transform = 'rotate(' + Math.floor(Math.random() * 360) + 'deg)';
      document.body.appendChild(p);
      setTimeout(() => p.remove(), (dur + 0.5) * 1000);
    }
  } catch (e) {}
}
function pulseActionFeedback(actionId, selected) {
  try {
    const cards = document.querySelectorAll('.action-card');
    let target = null;
    for (const c of cards) {
      const oc = c.getAttribute('onclick') || '';
      if (oc.includes(`'${actionId}'`)) { target = c; break; }
    }
    if (target) {
      target.classList.remove('rippling');
      void target.offsetWidth;
      target.classList.add('rippling');
      if (selected) {
        target.classList.remove('selected');
        void target.offsetWidth;
        target.classList.add('selected');
      }
    }
    if (typeof playSound === 'function') playSound('click');
    const a = (typeof ACTIONS_POOL !== 'undefined') ? ACTIONS_POOL.find(x => x.id === actionId) : null;
    if (a) {
      const av = document.querySelector('.avatar');
      if (av) {
        av.classList.remove('av-flash'); void av.offsetWidth; av.classList.add('av-flash');
        const r = av.getBoundingClientRect();
        const chip = document.createElement('div');
        const preview = (typeof getActionPreview === 'function') ? getActionPreview(a) : '';
        const positive = /^\+/.test(preview || '');
        chip.className = 'float-chip ' + (positive ? 'pos' : 'neg');
        chip.textContent = (a.icon || '') + ' ' + (preview || a.name);
        chip.style.left = Math.round(r.left + r.width / 2 - 30) + 'px';
        chip.style.top = Math.round(r.top + 6) + 'px';
        document.body.appendChild(chip);
        setTimeout(() => chip.remove(), 950);
      }
    }
  } catch (e) {}
}
/* ===== v7: ПАНЕЛЬ ПОТРЕБНОСТЕЙ ===== */
function renderNeedsPanel() {
  const el = document.getElementById('needs-panel');
  if (!el || !game) return;
  const needs = (typeof getNeeds === 'function') ? getNeeds() : [];
  const filter = game.selectedNeedsFilter || null;
  const rows = needs.map(n => {
    const score = n.invert ? 100 - n.value : n.value;
    const cls = score >= 60 ? 'good' : score >= 35 ? 'warn' : 'bad';
    const invertCls = n.invert ? ' invert' : '';
    return `<button class="need-chip ${cls}${invertCls} ${filter === n.id ? 'active' : ''}" onclick="setNeedsFilter('${n.id}')" title="${n.label}: ${n.value} — показать действия для этой потребности">
      <span class="need-chip-top">
        <span class="need-ic">${n.icon}</span>
        <span class="need-label">${n.label}</span>
        <span class="need-val">${n.value}</span>
      </span>
      <span class="need-bar"><span class="need-fill" style="width:${Math.max(0, Math.min(100, n.value))}%"></span></span>
    </button>`;
  }).join('');
  el.innerHTML = `<div class="needs-chips">${rows}</div>`;
}

/* ===== v7: ПЕРСОНАЖ ===== */
let charDetailsOpen = false;
let moneyMoreOpen = false;
function toggleCharDetails() {
  charDetailsOpen = !charDetailsOpen;
  renderCharacterPanel();
}
function renderCharacterPanel() {
  const el = document.getElementById('character-panel');
  if (!el || !game) return;
  const tr = (typeof getGameTrait === 'function') ? getGameTrait() : null;
  const skills = (typeof SKILLS !== 'undefined') ? SKILLS : [];
  const rel = game.relations || {};
  const relLabels = { spouse: '💑 Супруг(а)', kids: '👶 Дети', friends: '👫 Друзья' };
  const relMiniLabels = { spouse: '💑', kids: '👶', friends: '👫' };
  const skillsHtml = skills.map(s => {
    const st = (game.skills && game.skills[s.id]) || { xp: 0, lvl: 0 };
    const pct = Math.round((st.xp || 0) / 100 * 100);
    const bonus = (s.levels && s.levels[Math.max(0, st.lvl - 1)]) ? s.levels[Math.max(0, st.lvl - 1)].bonus : '';
    return `<div class="skill-row">
      <span class="skill-ic">${s.icon}</span>
      <div class="skill-body">
        <div class="skill-name">${s.name} <span class="skill-lvl">ур. ${st.lvl}</span></div>
        <div class="skill-bar"><span class="skill-fill" style="width:${pct}%"></span></div>
        ${bonus ? `<div class="skill-bonus">${bonus}</div>` : ''}
      </div>
    </div>`;
  }).join('');
  const relHtml = ['spouse', 'kids', 'friends'].map(k => {
    const v = rel[k];
    if (typeof v !== 'number' || v < 0) return '';
    const cls = v >= 65 ? 'good' : v >= 40 ? 'warn' : 'bad';
    return `<div class="rel-row ${cls}"><span class="rel-label">${relLabels[k]}</span>
      <span class="rel-bar"><span class="rel-fill" style="width:${v}%"></span></span>
      <span class="rel-val">${Math.round(v)}</span></div>`;
  }).join('');
  const relMini = ['spouse', 'kids', 'friends'].map(k => {
    const v = rel[k];
    if (typeof v !== 'number' || v < 0) return '';
    const cls = v >= 65 ? 'good' : v >= 40 ? 'warn' : 'bad';
    return `<span class="char-mini ${cls}" title="${relLabels[k]}: ${Math.round(v)}">${relMiniLabels[k]} ${Math.round(v)}</span>`;
  }).join('');
  const wishes = (game.wishes || []).map(w => {
    const def = (typeof getWishDef === 'function') ? getWishDef(w.id) : null;
    if (!def) return '';
    return `<div class="wish-row ${w.done ? 'done' : ''}">
      <span class="wish-ic">${def.icon}</span>
      <span class="wish-text"><b>${def.title}</b><i>${def.desc}</i></span>
      <span class="wish-state">${w.done ? '✓' : '○'}</span>
    </div>`;
  }).join('');
  const wishTotal = (game.wishes || []).length;
  const wishDone = (game.wishes || []).filter(w => w.done).length;
  const skillsMini = skills.map(s => {
    const st = (game.skills && game.skills[s.id]) || { xp: 0, lvl: 0 };
    return `${s.icon} ${st.lvl || 0}`;
  }).join(' · ');
  const moodlets = (game.moodlets || []).map(m => {
    const neg = (m.fx && ((m.fx.mood || 0) < 0 || (m.fx.stress || 0) > 0 || (m.fx.health || 0) < 0 || (m.fx.wellbeing || 0) < 0));
    return `<span class="moodlet-chip ${neg ? 'neg' : 'pos'}" title="${m.label} · ещё ${m.weeksLeft} нед.">${m.icon} ${m.label}<i>${m.weeksLeft} нед.</i></span>`;
  }).join('');
  const asp = game.aspiration || { points: 0, perks: [] };
  const career = game.career || { perf: 0, level: 0 };
  const careerTitle = (typeof getCareerTitle === 'function') ? getCareerTitle() : 'Специалист';
  const careerPct = Math.max(0, Math.min(100, Math.round(career.perf || 0)));
  const skillLevels = skills.reduce((sum, s) => sum + (((game.skills && game.skills[s.id]) || {}).lvl || 0), 0);
  const moodLabel = game.mood >= 70 ? 'Отличное настроение' : game.mood >= 40 ? 'Настроение ровное' : 'Настроение низкое';
  const moodCls = game.mood >= 70 ? 'good' : game.mood >= 40 ? 'mid' : 'bad';
  const perksHtml = (typeof ASPIRATION_PERKS !== 'undefined' ? ASPIRATION_PERKS : []).map(p => {
    const owned = (asp.perks || []).includes(p.id);
    return `<button class="perk-card ${owned ? 'owned' : ''}" onclick="buyAspirationPerk('${p.id}')" ${owned || asp.points < p.cost ? 'disabled' : ''}>
      <span class="perk-ic">${p.icon}</span>
      <span class="perk-body"><b>${p.title}</b><i>${p.desc}</i></span>
      <span class="perk-state">${owned ? '✓ есть' : p.cost + ' ✨'}</span>
    </button>`;
  }).join('');
  el.classList.toggle('char-panel-open', charDetailsOpen);
  el.innerHTML = `
    <div class="state-head">
      <div class="state-person">
        ${renderAvatar()}
        <div class="state-name">
          <b>${careerTitle}</b>
          <span>${tr ? `<i class="state-trait">${tr.icon} ${tr.name}</i>` : '<i class="state-trait">Персонаж</i>'} · Навыки: ${skillLevels} / ${skills.length}</span>
        </div>
      </div>
      <div class="state-actions">
        <span class="state-mood ${moodCls}">${moodLabel}</span>
        <button class="char-toggle" onclick="toggleCharDetails()" aria-expanded="${charDetailsOpen}">${charDetailsOpen ? 'Свернуть ▴' : 'Подробнее ▾'}</button>
      </div>
    </div>
    <div class="char-summary">
      ${relMini}
      <span class="char-mini" title="Выполнено желаний на этой неделе">✨ Желания ${wishDone}/${wishTotal || '—'}</span>
      <span class="char-mini" title="Уровни навыков">Навыки: ${skillsMini}</span>
      <span class="char-mini" title="Очки стремления">🌟 ${asp.points} очк. стремл.</span>
      <span class="char-mini" title="Карьера">📈 ${careerTitle} ${careerPct}%</span>
    </div>
    <div class="char-details">
      ${tr ? `<div class="char-trait">${tr.desc}</div>` : ''}
      <div class="char-sub">Карьера · ${careerTitle}</div>
      <div class="skill-row">
        <span class="skill-ic">💼</span>
        <div class="skill-body">
          <div class="skill-name">Прогресс до повышения <span class="skill-lvl">${careerPct}%</span></div>
          <div class="skill-bar"><span class="skill-fill" style="width:${careerPct}%"></span></div>
          <div class="skill-bonus">Переработки и подработки повышают шанс; высокий стресс мешает.</div>
        </div>
      </div>
      <div class="char-sub">Эффекты (мудлеты)</div>
      <div class="moodlets-box">${moodlets || '<div class="char-trait">Сейчас нет временных эффектов</div>'}</div>
      <div class="char-sub">Стремления · ${asp.points} ✨</div>
      <div class="perks-box">${perksHtml}</div>
      ${relHtml ? `<div class="char-sub">Отношения</div>${relHtml}` : ''}
      <div class="char-sub">Желания недели</div>
      <div class="wishes-box">${wishes || '<div class="char-trait">Желания появятся в начале недели</div>'}</div>
      <div class="char-sub">Навыки</div>
      <div class="skills-box">${skillsHtml}</div>
    </div>
  `;
}

/* ===== v7: ПОП-АП ОТЧЁТА НЕДЕЛИ ===== */
let _wrTimer = null;
let _wrStep = 0;
function maybeShowWeekReport(s) {
  if (!s || !game) return;
  if (game.phase !== 'result') return;
  try { showWeekReportModal(s); } catch (e) {}
}
function showWeekReportModal(s) {
  const modal = document.getElementById('week-report-modal');
  const body = document.getElementById('week-report-body');
  if (!modal || !body) return;
  const startMood = Math.round(game._weekStartMood ?? game.mood);
  const startHealth = Math.round(game._weekStartHealth ?? game.health);
  const startStress = Math.round(game._weekStartStress ?? (game.stress || 0));
  const startHunger = Math.round(game._weekStartHunger ?? game.hunger ?? 70);
  const startWellbeing = Math.round(game._weekStartWellbeing ?? game.wellbeing ?? 60);
  const startSavings = Math.round(game._weekStartSavings || 0);
  const nowSavings = Math.round(getSavingsNet());
  const rel = s.relAvg ?? Math.round(getRelationAvg());
  const wishes = s.wishes || [];
  const wishDone = wishes.filter(w => w.done).length;
  const verdict = (s.moodDelta || 0) >= 8 || wishDone >= 2 ? 'great' : ((s.moodDelta || 0) < -6 || (s.expense > s.income)) ? 'bad' : 'ok';
  const verdictText = verdict === 'great' ? 'Отличная неделя!' : verdict === 'bad' ? 'Неделя так себе…' : 'Нормальная неделя';
  const delta = (cur, prev) => { const d = Math.round((cur || 0) - (prev || 0)); return d === 0 ? '' : `<span class="wr-delta ${d > 0 ? 'pos' : 'neg'}">${d > 0 ? '+' : ''}${d}</span>`; };
  const bar = (label, cur, prev, invert) => {
    const c = Math.max(0, Math.min(100, Math.round(cur || 0)));
    const p = Math.max(0, Math.min(100, Math.round(prev || 0)));
    const d = Math.round((cur || 0) - (prev || 0));
    const good = invert ? d <= 0 : d > 0;
    return `<div class="wr-bar-row">
      <span class="wr-bar-label">${label}</span>
      <div class="wr-bar-track"><div class="wr-bar-fill" data-w="${p}" style="width:${p}%"></div></div>
      <span class="wr-bar-val">${c}${d === 0 ? '' : `<span class="wr-delta ${good ? 'pos' : 'neg'}">${d > 0 ? '+' : ''}${d}</span>`}</span>
    </div>`;
  };
  const money = (val, cls) => `<span class="wr-money ${cls}">${val >= 0 ? '+' : '−'}${Math.abs(Math.round(val))} BYN</span>`;
  body.innerHTML = `
    <div class="wr-header">
      <div class="wr-week">Неделя ${game.week} из ${game.maxWeeks}</div>
      <div class="wr-verdict ${verdict}">${verdictText}</div>
    </div>
    <div class="wr-money-row">
      <div class="wr-money-box"><span>Доход</span>${money(s.income || 0, 'pos')}</div>
      <div class="wr-money-box"><span>Расход</span>${money(-(s.expense || 0), 'neg')}</div>
      <div class="wr-money-box"><span>Накопления</span>${money(nowSavings - startSavings, (nowSavings - startSavings) >= 0 ? 'pos' : 'neg')}</div>
    </div>
    <div class="wr-bars">
      ${bar('😊 Настроение', game.mood, startMood)}
      ${bar('❤️ Здоровье', game.health, startHealth)}
      ${bar('😰 Стресс', game.stress || 0, startStress, true)}
      ${bar('🍽️ Сытость', game.hunger ?? 70, startHunger)}
      ${bar('😊 Благополучие', game.wellbeing ?? 60, startWellbeing)}
    </div>
    <div class="wr-rel">❤️ Отношения: <b>${Math.round(rel)}</b></div>
    <div class="wr-wishes">
      ${wishes.length ? `<div class="wr-wishes-title">Желания: выполнено ${wishDone} из ${wishes.length}</div>` : ''}
      ${wishes.map(w => {
        const def = (typeof getWishDef === 'function') ? getWishDef(w.id) : null;
        if (!def) return '';
        return `<div class="wr-wish ${w.done ? 'done' : 'fail'}">${w.done ? '✓' : '✗'} ${def.icon} ${def.title} <span>${w.done ? def.rewardText : def.fearText}</span></div>`;
      }).join('')}
    </div>
    <button class="btn primary wr-continue" onclick="closeWeekReportModal()">Продолжить →</button>
  `;
  modal.style.display = 'flex';
  const tour = document.getElementById('tour-overlay'); if (tour) tour.style.display = 'none';
  modal.classList.remove('wr-open');
  void modal.offsetWidth;
  modal.classList.add('wr-open');
  // animate bars
  requestAnimationFrame(() => {
    body.querySelectorAll('.wr-bar-fill').forEach((f, i) => {
      setTimeout(() => { f.style.width = '0%'; setTimeout(() => { f.style.width = f.dataset.w + '%'; }, 30); }, 200 + i * 120);
    });
  });
  playSound('win');
}
function closeWeekReportModal() {
  const modal = document.getElementById('week-report-modal');
  if (modal) modal.style.display = 'none';
  const tour = document.getElementById('tour-overlay'); if (tour) tour.style.display = '';
}
/* ===== ТОСТЫ (очередь) ===== */
const toastQueue = [];
let toastShowing = false;
function showToast(text, type = 'income', big = false) {
  const t = String(type);
  if (typeof playSound === 'function') playSound(t === 'win' ? 'win' : t === 'lose' ? 'lose' : big ? 'big' : 'click');
  toastQueue.push({ text, type, big });
  if (toastQueue.length > 4) toastQueue.splice(0, toastQueue.length - 4);
  if (!toastShowing) showNextToast();
}
function showNextToast() {
  if (!toastQueue.length) { toastShowing = false; return; }
  toastShowing = true;
  const { text, type, big } = toastQueue.shift();
  const stack = document.getElementById('toast-stack');
  if (!stack) { toastShowing = false; return; }
  const toast = document.createElement('div');
  toast.className = `toast ${type} ${big ? 'big' : ''}`;
  toast.textContent = text;
  stack.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('leaving');
    setTimeout(() => { toast.remove(); showNextToast(); }, 320);
  }, 2300);
}

/* ===== ИКОНКИ ИНТЕРФЕЙСА ===== */
const UI_ICONS = {
  panel: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 5H4v2a4 4 0 0 0 4 4M17 5h3v2a4 4 0 0 1-4 4"/></svg>`,
  chart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V5M4 19h16"/><path d="M8 15v-3M12 15V8M16 15v-6"/></svg>`,
  log: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v5h4M10 12h5M10 16h5"/></svg>`,
  theme: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/></svg>`,
  help: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.7 9.2a2.4 2.4 0 1 1 3.9 1.8c-.9.7-1.6 1.2-1.6 2.4M12 17h.01"/></svg>`
};

/* ===== SETUP ===== */
let presetCounter = 0;
function renderSetup() {
  document.getElementById('goal-buttons').innerHTML = GOAL_OPTIONS.map(g => {
    const costText = g.dynamic ? '3 мес. расходов' : g.cost + ' BYN';
    const active = selectedGoals.includes(g.key) ? 'active' : '';
    return `<button class="choice-card ${active}" onclick="toggleGoal('${g.key}')" id="goal-${g.key}">
      <span class="cc-emoji">${g.emoji}</span><span class="cc-title">${g.name}</span>
      <span class="cc-sub">${costText}</span>
      ${g.story ? `<span class="cc-sub">${g.story}</span>` : ''}
    </button>`;
  }).join('');
  document.getElementById('period-buttons').innerHTML = PERIODS.map(p =>
    `<button class="choice-card" onclick="selectPeriod('${p.key}')" id="period-${p.key}">
      <span class="cc-emoji">📅</span><span class="cc-title">${p.label}</span><span class="cc-sub">${p.hint}</span>
    </button>`
  ).join('');
  document.getElementById('start-cash-presets').innerHTML = START_CASH_PRESETS.map(v =>
    `<button class="preset-btn ${v === 500 ? 'active' : ''}" data-value="${v}" onclick="selectStartCash(${v})">${v.toLocaleString('ru-RU')} BYN</button>`
  ).join('');
  const monthSel = document.getElementById('startMonth');
  monthSel.innerHTML = MONTH_NAMES.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('');
  monthSel.value = new Date().getMonth() + 1;

  // Пресеты персонажей
  document.getElementById('preset-cards').innerHTML = CHARACTERS.map(c => `
    <button class="preset-card" id="preset-${c.key}" onclick="applyCharacter('${c.key}')">
      <span class="pc-emoji">${c.emoji}</span>
      <span class="pc-name">${c.name}</span>
      <span class="pc-desc">${c.desc}</span>
      <span class="pc-meta">${c.goals.map(k => (GOAL_OPTIONS.find(g => g.key === k) || {}).emoji + ' ' + (GOAL_OPTIONS.find(g => g.key === k) || {}).name).join(' · ')}</span>
      <span class="pc-meta" style="color:var(--info)">${(PERIODS.find(p => p.key === c.period) || {}).label} · ${(DIFFICULTIES.find(d => d.key === c.difficulty) || {}).label}</span>
    </button>`).join('');

  // Режимы сложности
  document.getElementById('difficulty-buttons').innerHTML = DIFFICULTIES.map(d => `
    <button class="choice-card ${selectedDifficulty === d.key ? 'active' : ''}" id="diff-${d.key}" onclick="selectDifficulty('${d.key}')">
      <span class="cc-emoji">${d.emoji}</span><span class="cc-title">${d.label}</span>
      <span class="cc-sub">${d.desc}</span>
    </button>`).join('');

  // Сводка расхода семейного бюджета
  updateBudgetPreview();
}
function updateBudgetPreview() {
  const el = document.getElementById('budget-preview');
  if (!el) return;
  try {
    const cfg = readSetupValues();
    let salaryMonth = cfg.salary;
    if (cfg.salaryMode === 'gross') salaryMonth = Math.round(cfg.salary * 0.86);
    const kids = cfg.kidsYoung + cfg.kidsMid + cfg.kidsAdult;
    const spouse = cfg.hasSpouse ? 1 : 0;
    const childMonth = 80 * cfg.kidsYoung + 130 * cfg.kidsMid + 180 * cfg.kidsAdult;
    const petVet = 25 * cfg.catsStart + 40 * cfg.dogsStart;
    const insCost = (cfg.insHealth ? 40 : 0) + (cfg.insProperty ? 25 : 0);
    const utilAvg = cfg.utilitiesMonth * (cfg.hasSpouse ? 1.2 : 1);
    const clothesAdult = 80 + (cfg.hasSpouse ? 60 : 0);
    const clothesKids = 50 * cfg.kidsYoung + 70 * cfg.kidsMid + 90 * cfg.kidsAdult;
    const chem = 40;
    const monthly = (cfg.housingType === 'rent' ? cfg.rent : 0) + utilAvg + cfg.pharmacyMonth + cfg.connectMonth + cfg.gymMonth + cfg.fuelMonth + childMonth + petVet + insCost + clothesAdult + clothesKids + chem;
    const weekly = (cfg.foodWeek * (1 + 0.3 * spouse + 0.5 * kids)) + (cfg.transportWeek * (1 + 0.2 * spouse + 0.4 * kids)) + cfg.entertainmentWeek * (1 + 0.5 * spouse + 0.5 * kids) + 18 * cfg.catsStart + 35 * cfg.dogsStart;
    const income = salaryMonth + cfg.spouseIncome;
    const perWeek = income / 4.33;
    const totalPerWeek = monthly / 4.33 + weekly;
    const balance = Math.round(perWeek - totalPerWeek);
    el.innerHTML = `💡 <b>Бюджет:</b> доход ≈ ${Math.round(perWeek)} BYN/нед · обязательные ≈ ${Math.round(totalPerWeek)} BYN/нед · <b style="color:${balance >= 0 ? 'var(--pos)' : 'var(--neg)'}">свободно ${balance >= 0 ? '+' : ''}${balance} BYN/нед</b> (${Math.round(totalPerWeek / Math.max(1, perWeek) * 100)}% дохода)`;
  } catch (e) {}
}

function toggleGoal(key) {
  const idx = selectedGoals.indexOf(key);
  if (idx >= 0) selectedGoals.splice(idx, 1); else selectedGoals.push(key);
  GOAL_OPTIONS.forEach(g => document.getElementById('goal-' + g.key).classList.toggle('active', selectedGoals.includes(g.key)));
  updateBudgetPreview();
}
function selectPeriod(key) {
  selectedPeriod = PERIODS.find(p => p.key === key);
  PERIODS.forEach(p => document.getElementById(`period-${p.key}`).classList.toggle('active', p.key === key));
}
function renderTraits() {
  const el = document.getElementById('trait-buttons');
  if (!el || typeof TRAITS === 'undefined') return;
  el.innerHTML = TRAITS.map(tr => `<button class="choice-card trait-card ${selectedTrait === tr.id ? 'active' : ''}" onclick="selectTrait('${tr.id}')" id="trait-${tr.id}">
      <span class="cc-emoji">${tr.icon}</span><span class="cc-title">${tr.name}</span>
      <span class="cc-sub">${tr.desc}</span>
    </button>`).join('');
}
function selectTrait(id) {
  selectedTrait = selectedTrait === id ? null : id;
  renderTraits();
  playSound('click');
}
function selectDifficulty(key) {
  selectedDifficulty = key;
  DIFFICULTIES.forEach(d => document.getElementById('diff-' + d.key).classList.toggle('active', d.key === key));
}
function selectStartCash(v) {
  document.getElementById('startCash').value = v;
  document.querySelectorAll('#start-cash-presets .preset-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`#start-cash-presets .preset-btn[data-value="${v}"]`)?.classList.add('active');
  updateBudgetPreview();
}
function clearPresetActive() {
  document.querySelectorAll('#start-cash-presets .preset-btn').forEach(b => b.classList.remove('active'));
  updateBudgetPreview();
}
function toggleRent() {
  document.getElementById('rentField').style.display = document.getElementById('housingType').value === 'rent' ? 'block' : 'none';
  updateBudgetPreview();
}

function applyCharacter(key) {
  const c = CHARACTERS.find(x => x.key === key);
  if (!c) return;
  activeCharacter = key;
  document.querySelectorAll('#preset-cards .preset-card').forEach(b => b.classList.remove('active'));
  document.getElementById('preset-' + key)?.classList.add('active');
  const v = c.values;
  const set = (id, val) => { const el = document.getElementById(id); if (el) { if (el.type === 'checkbox') el.checked = !!val; else el.value = val; } };
  set('startCash', v.startCash); set('salary', v.salary); set('salaryMode', v.salaryMode);
  set('housingType', v.housingType); set('rent', v.rent);
  set('hasSpouse', v.hasSpouse); set('spouseIncome', v.spouseIncome);
  set('kidsYoung', v.kidsYoung); set('kidsMid', v.kidsMid); set('kidsAdult', v.kidsAdult);
  set('catsStart', v.catsStart); set('dogsStart', v.dogsStart);
  set('utilitiesMonth', v.utilitiesMonth); set('pharmacyMonth', v.pharmacyMonth); set('connectMonth', v.connectMonth);
  set('gymMonth', v.gymMonth); set('fuelMonth', v.fuelMonth);
  set('foodWeek', v.foodWeek); set('transportWeek', v.transportWeek); set('entertainmentWeek', v.entertainmentWeek);
  set('insHealth', v.insHealth); set('insProperty', v.insProperty);
  set('inflationYear', v.inflationYear); set('mortgageDown', v.mortgageDown);
  set('mortgageRateDiff', v.mortgageRateDiff); set('mortgageRateAnn', v.mortgageRateAnn); set('usdRate', v.usdRate);
  toggleRent();
  // цели и период
  selectedGoals = c.goals.slice();
  GOAL_OPTIONS.forEach(g => document.getElementById('goal-' + g.key).classList.toggle('active', selectedGoals.includes(g.key)));
  selectPeriod(c.period);
  selectDifficulty(c.difficulty);
  updateBudgetPreview();
  showToast(`🎭 Пресет «${c.name}» загружен`, 'info', false);
}

function toggleAdvanced() {
  const sheet = document.getElementById('settings-sheet');
  const overlay = document.getElementById('settings-overlay');
  const body = document.getElementById('advanced-body');
  const btn = document.getElementById('advanced-toggle');
  if (!sheet) return;
  const willOpen = !sheet.classList.contains('open');
  sheet.classList.toggle('open', willOpen);
  sheet.setAttribute('aria-hidden', String(!willOpen));
  if (overlay) overlay.classList.toggle('open', willOpen);
  document.body.classList.toggle('sheet-open', willOpen);
  if (body) body.style.display = willOpen ? 'flex' : 'none';
  if (btn) btn.setAttribute('aria-expanded', String(willOpen));
}

/* ===== РЕНДЕР ИГРЫ ===== */
function render() {
  if (!game) return;
  renderTopStrip(); renderMoneyCard(); renderGoalCard(); renderWeekPlan(); renderCalendarCard(); renderMiniLog(); renderNeedsPanel(); renderCharacterPanel(); renderPhase(); renderSceneModal();
  const pc = document.getElementById('phase-content');
  if (pc && !pc.classList.contains('screen-enter')) { pc.classList.add('screen-enter'); setTimeout(() => pc.classList.remove('screen-enter'), 400); }
}

/* ===== ПРАВАЯ КОЛОНКА НА УЗКИХ ЭКРАНАХ ===== */
function openRightRail() {
  document.querySelector('.right-rail')?.classList.add('open');
  document.getElementById('rail-overlay')?.classList.add('open');
}
function closeRightRail() {
  document.querySelector('.right-rail')?.classList.remove('open');
  document.getElementById('rail-overlay')?.classList.remove('open');
}
function toggleRightRail() {
  const rail = document.querySelector('.right-rail');
  if (!rail) return;
  if (rail.classList.contains('open')) closeRightRail(); else openRightRail();
}

function renderTopStrip() {
  const badges = [];
  if (isSalaryWeek()) badges.push(`<span class="badge-pill badge-salary">ЗП ${isSalaryFirstHalf() ? '1/2' : '2/2'}</span>`);
  if (isMonthlyBillsWeek()) badges.push('<span class="badge-pill badge-bills">СЧЕТА</span>');
  if (isMonthlyBillsWeek() && getTotalDebt() > 0) badges.push('<span class="badge-pill badge-debt">ДОЛГ</span>');
  if (game.sickThisWeek || game.sickWeeks > 0) badges.push('<span class="badge-pill badge-sick">БОЛЕЗНЬ</span>');
  if ((game._savingsStreak || 0) >= 2) badges.push(`<span class="badge-pill badge-streak">Серия ${game._savingsStreak} нед.</span>`);
  const savingsNet = getSavingsNet();
  const progress = Math.min(100, Math.max(0, (savingsNet / Math.max(1, game.totalGoalCost)) * 100));
  const unlocked = (game.unlockedAchievements || []).length;
  const goalsLabel = (game.goals || []).map(g => g.name).join(' + ');
  const careerTitle = (typeof getCareerTitle === 'function') ? getCareerTitle() : 'Игрок';
  const tr = (typeof getGameTrait === 'function') ? getGameTrait() : null;
  document.getElementById('top-strip').innerHTML = `
    <div class="ts-main">
      <div class="tb-brand">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none"><path d="M4 17.5 9 11l3.4 3.2L20 6.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.5 6.5H20v4.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </span>
        <div>
          <div class="tb-name">Финансовый пульс</div>
          <div class="tb-sub">Экономический тренажёр · Беларусь</div>
        </div>
      </div>
      <div class="week-pill" title="Цели: ${goalsLabel}">
        <span class="week-dot"></span>
        <b>Неделя ${game.week}</b>
        <span class="week-bar"><i style="width:${progress.toFixed(1)}%"></i></span>
        <small>${game.week} из ${game.maxWeeks}</small>
      </div>
      <div class="tb-actions">
        ${badges.join('')}
        <button class="ts-btn icon tb-context-btn" onclick="toggleRightRail()" title="План недели и платежи" aria-label="Открыть план недели и платежи">${UI_ICONS.panel}</button>
        <button class="ts-btn icon" onclick="openInventory()" title="Инвентарь и продажа вещей" aria-label="Инвентарь">🎒</button>
        <button class="ts-btn icon" onclick="toggleSound()" id="sound-toggle" title="Звук включён" aria-label="Звук">🔊</button>
        <button class="ts-btn icon" onclick="openAch()" title="Достижения" aria-label="Достижения">${UI_ICONS.trophy}<span class="tb-badge">${unlocked}</span></button>
        <button class="ts-btn icon" onclick="openCharts()" title="Графики" aria-label="Графики">${UI_ICONS.chart}</button>
        <button class="ts-btn icon tb-hide-sm" onclick="openLogModal()" title="Журнал" aria-label="Журнал">${UI_ICONS.log}</button>
        <button class="ts-btn icon" onclick="toggleTheme()" title="Сменить тему" aria-label="Сменить тему">${UI_ICONS.theme}</button>
        <button class="ts-btn icon tb-hide-xs" onclick="openTour()" title="Подсказки" aria-label="Подсказки">${UI_ICONS.help}</button>
        <div class="profile-chip">
          ${renderAvatar()}
          <div><b>${careerTitle}</b><span>${tr ? `${tr.icon} ${tr.name}` : 'Персонаж'}</span></div>
        </div>
      </div>
    </div>
  `;
  syncSoundToggle();
}

function renderMoneyCard() {
  const pending = game.pendingIncome || 0;
  const micro = game.microDebt || 0;
  const credit = game.creditDebt || 0;
  const usdInByn = game.usdCash * game.usdRate;
  const savingsNet = getSavingsNet();
  const totalDebt = getTotalDebt();
  const auto = game._autoSavePercent || 0;
  const goalPct = Math.min(100, Math.round(savingsNet / Math.max(1, game.totalGoalCost) * 100));
  document.getElementById('money-card').innerHTML = `
    <div class="card-title">Деньги <span class="card-meta">${auto > 0 ? `авто ${auto}%` : 'вручную'}</span></div>
    <div class="wallet-label">Свободные деньги</div>
    <div class="wallet-value"><span class="mc-big wallet">${Math.round(game.cash)}</span><span class="cur">BYN</span></div>
    <div class="money-delta">${pending > 0 ? `<span class="money-up">+${Math.round(pending)} BYN</span> к выплате` : '<span class="money-up soft">доступно сейчас</span>'}</div>
    <div class="money-actions">
      <button class="btn primary money-btn" onclick="quickSavePercent(10)" title="Отложить 10% суммы в кошельке">Отложить 10%</button>
      <button class="btn secondary money-btn" onclick="openTransferModal()">Перевести</button>
    </div>
    <div class="money-goal-row"><span>В зачёт цели</span><b>${Math.round(savingsNet)} BYN</b></div>
    <details class="money-more" ${moneyMoreOpen ? 'open' : ''} ontoggle="moneyMoreOpen=this.open">
      <summary>Накопления, долги и автоперевод</summary>
      <div class="mc-row"><span class="lbl">Накоплено</span><span class="val mc-big savings">${Math.round(getSavingsTotal())}</span></div>
      <div class="mc-row"><span class="lbl">Отзывный <small>8%</small></span><span class="val">${Math.round(game.depositRev)}</span></div>
      <div class="mc-row"><span class="lbl">Безотзывный <small>11%</small></span><span class="val">${Math.round(game.depositNonRev)}</span></div>
      <div class="mc-row mc-asset-usd"><span class="lbl">Доллары <small>$${game.usdCash.toFixed(2)}</small></span><span class="val">≈ ${Math.round(usdInByn)} BYN</span></div>
      <div class="mc-row"><span class="lbl">Курс</span><span class="val">${game.usdRate.toFixed(2)} BYN</span></div>
      ${totalDebt > 0 ? `
      <div class="mc-sep"></div>
      <div class="mc-row"><span class="lbl" style="color:var(--neg)">Долг</span><span class="val neg">${Math.round(totalDebt)}</span></div>
      ${micro > 0 ? `<div class="mc-row"><span class="lbl">Микрозайм <small>0,5%/нед</small></span><span class="val neg">${Math.round(micro)}</span></div>` : ''}
      ${credit > 0 ? `<div class="mc-row"><span class="lbl">Кредит <small>12,3%/год</small></span><span class="val neg">${Math.round(credit)}</span></div>` : ''}
      ` : ''}
      ${game._restructureDebt > 0 ? `
      <div class="mc-row"><span class="lbl">Реструктуризация</span><span class="val neg">${Math.round(game._restructureDebt)}</span></div>
      ` : ''}
      ${game.mortgage.active ? `
      <div class="mc-row"><span class="lbl">Ипотека</span><span class="val neg">${Math.round(game.mortgage.remaining)}</span></div>
      ` : ''}
      <div class="mc-sep"></div>
      <div class="mc-row mc-goal-row"><span class="lbl">В зачёт цели</span><span class="val mc-big goal">${Math.round(savingsNet)}</span></div>
      <div class="wallet-note">Цель: ${Math.round(savingsNet)} из ${game.totalGoalCost} BYN · ${goalPct}%</div>
      <div class="autosave">
        <button class="auto-pill ${auto === 0 ? 'active' : ''}" onclick="setAutoSave(0)" title="Не переводить автоматически">Выкл</button>
        <button class="auto-pill ${auto === 10 ? 'active' : ''}" onclick="setAutoSave(10)" title="10% зарплаты в отзывный вклад">10%</button>
        <button class="auto-pill ${auto === 25 ? 'active' : ''}" onclick="setAutoSave(25)" title="25% зарплаты в отзывный вклад">25%</button>
      </div>
      ${auto > 0 ? `<div class="auto-note">${auto}% зарплаты → отзывный вклад</div>` : ''}
      <div class="quick-save">
        <input type="number" id="quickSaveAmount" min="0" step="10" placeholder="Любая сумма" aria-label="Сумма для накопления">
        <button onclick="quickSaveAmount()">Отложить</button>
      </div>
    </details>
  `;
}

function setAutoSave(pct) {
  if (!game) return;
  game._autoSavePercent = pct;
  showToast(pct > 0 ? `🤖 Автоперевод: ${pct}% зарплаты в накопления` : '🤖 Автоперевод выключен', 'info', false);
  saveGame(); render();
}

function renderGoalCard() {
  const savingsNet = getSavingsNet();
  const progress = Math.min(100, Math.max(0, (savingsNet / Math.max(1, game.totalGoalCost)) * 100));
  const r = 34, cx = 38, cy = 38;
  const circ = 2 * Math.PI * r;
  const dash = (progress / 100) * circ;
  const gap = circ - dash;
  const fc = getGoalForecast();
  let status = '';
  if (progress >= 90) status = '🔥 Почти у цели! Не останавливайся.';
  else if (progress >= 75) status = '💪 Три четверти пути — отличный темп!';
  else if (progress >= 50) status = '🎯 Половина пути — ты справишься.';
  else if (progress >= 25) status = '🌱 Хороший старт — так держать.';
  else status = '🚀 Начало положено — вперёд к цели!';
  const goalsHtml = game.goals.map(g => {
    const done = (game.goalsCompleted || []).includes(g.key);
    const cost = getGoalCost(g);
    const savedForGoal = Math.max(0, Math.min(savingsNet, cost));
    const pct = Math.min(100, Math.max(0, Math.round((savingsNet / Math.max(1, cost)) * 100)));
    const costLabel = g.mode === 'down' ? `взнос ${cost} BYN` : `${cost} BYN`;
    return `<div class="goal-item ${done ? 'done' : ''}">
      <span class="gi-main"><span class="gi-name">${g.emoji} ${g.name}${done ? ' ✅' : ''}</span>
        ${g.story ? `<span class="gi-story">${g.story}</span>` : ''}
        <span class="gi-bar" title="Прогресс по цели: ${Math.round(savedForGoal)} из ${cost} BYN"><span class="gi-fill" style="width:${pct}%"></span></span></span>
      <span class="gi-cost" title="Цель: ${costLabel}">${Math.round(savedForGoal)} / ${cost} BYN<br><small>${pct}%</small></span></div>`;
  }).join('');
  document.getElementById('goal-card').innerHTML = `
    <div class="card-title">Цели <span class="card-meta">${game.goals.length} ${game.goals.length === 1 ? 'цель' : 'цели'}</span></div>
    <div class="goal-ring-wrap">
      <div class="goal-ring">
        <svg viewBox="0 0 76 76">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="7"/>
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--accent)" stroke-width="7"
            stroke-dasharray="${dash} ${gap}" stroke-linecap="round" transform="rotate(-90 ${cx} ${cy})"/>
        </svg>
        <div class="ring-text">${progress.toFixed(0)}%</div>
      </div>
      <div class="goal-total">
        <div class="gt-label">Накоплено (в зачёт цели)</div>
        <div class="gt-value"><b>${Math.round(savingsNet)}</b> из ${game.totalGoalCost}</div>
        <div class="gt-note">${status}</div>
        <div class="gt-note" style="color:var(--ink-3)" title="Прогноз: (доход − обязательные расходы) в неделю">📈 ${fc.etaText}</div>
        <div class="gt-note" style="color:${game.monthlySavings >= 0 ? 'var(--pos)' : 'var(--neg)'}">💰 За месяц: ${game.monthlySavings >= 0 ? '+' : ''}${Math.round(game.monthlySavings)}</div>
      </div>
    </div>
    <div class="goal-list">${goalsHtml}</div>
  `;
}

function renderCalendarCard() {
  const month = getCurrentMonth();
  const heating = isHeatingSeason(month);
  const bills = getMonthlyBills();
  const total = bills.reduce((s, b) => s + b.amount, 0);
  const debtMin = getMinDebtPayment();
  document.getElementById('calendar-card').innerHTML = `
    <div class="card-title">Платежи месяца</div>
    <div class="cal-head">
      <span class="cal-month">${MONTH_NAMES[month - 1]}</span>
      <span class="cal-season ${heating ? 'heating' : ''}">${heating ? '🔥 отопление' : '☀️ лето'}</span>
    </div>
    <div class="cal-note">Списание — на 3-й неделе месяца</div>
    ${bills.map(b => `<div class="cal-item"><span>${b.label}</span><span class="amt">${b.amount} BYN</span></div>`).join('')}
    <div class="cal-total"><span>Итого</span><span class="amt">${total} BYN</span></div>
    ${debtMin > 0 ? `<div class="cal-debt">💳 Обяз. платёж по долгу: ${debtMin} BYN</div>` : ''}
    ${game._restructureDebt > 0 ? `<div class="cal-debt">📉 Реструктуризация: ${Math.round(game._restructureDebt)} BYN</div>` : ''}
  `;
}

function renderMiniLog() {
  const el = document.getElementById('mini-log');
  if (!el) return;
  const last = logEntries.slice(-12);
  el.innerHTML = last.map(e => `<div class="${e.cls}">${e.text}</div>`).join('');
  el.scrollTop = el.scrollHeight;
}

/* ===== ПЛАН НЕДЕЛИ (правая колонка) ===== */
function renderInterruptCard() {
  if (!game || !game._weekInterrupt) return '';
  const tpl = (typeof getInterruptTemplate === 'function') ? getInterruptTemplate() : null;
  if (!tpl) return '';
  if (game._weekInterrupt.resolved !== false) {
    if (typeof game._weekInterrupt.resolved === 'number' && game._weekInterrupt.resolved >= 0) {
      return `<div class="interrupt-box resolved"><span class="interrupt-icon">${tpl.icon}</span><b>${tpl.title}</b>: ${game._weekInterrupt.result || ''}</div>`;
    }
    return '';
  }
  return `<div class="interrupt-box">
    <div class="interrupt-head"><span class="interrupt-icon">${tpl.icon}</span><b>${tpl.title}</b><span class="interrupt-tag">сценка недели</span></div>
    <div class="interrupt-desc">${tpl.desc}</div>
    <div class="interrupt-opts">${tpl.options.map((o, i) => `<button class="interrupt-opt" onclick="resolveInterrupt(${i})">${o.label}</button>`).join('')}</div>
  </div>`;
}
function renderWeekPlan() {
  const el = document.getElementById('week-plan-card');
  if (!el) return;
  const wg = checkWeekGoals();
  const ch = getChallenge();
  const moodRisk = game.mood < 35 || (game.lastMoodDelta !== undefined && game.lastMoodDelta < 0);
  const breedHint = (game.pets.cat >= 2 && !game.bredThisWeek)
    ? `<div class="sick-banner">Кошек двое — можно выбрать «Вязка питомцев»: через 4 недели родятся котята, их можно продать.</div>` : '';
  const breedPending = (game._petBreedWeek && game._petBreedWeek > game.week)
    ? `<div class="sick-banner">Котята появятся через ${game._petBreedWeek - game.week} нед.</div>` : '';

  let html = `<div class="card-title">План недели${wg.total ? `<span class="card-meta">${wg.done}/${wg.total}</span>` : ''}</div>`;
  html += renderInterruptCard();
  if (wg.goals.length) {
    html += `<div class="goal-of-week">
      <span class="gw-stars" title="Автоцели недели — выполняются автоматически">${wg.goals.map(g => g.done ? '⭐' : '☆').join('')}</span>
      <div class="gw-text"><div class="gw-auto">Автоцели недели</div>${wg.goals.map(g => `<div style="${g.done ? 'color:var(--pos)' : ''}" title="${g.text}">${g.icon} ${g.text}${g.done ? ' ✓' : ''}</div>`).join('')}</div>
    </div>`;
  }
  if (ch) {
    html += `<div class="challenge-box">
      <div class="challenge-head"><span class="challenge-icon">${ch.icon}</span><span class="challenge-title">Вызов недели: ${ch.title}</span>
        ${game.currentChallengeCompleted ? '<span class="challenge-done">выполнен</span>' : ''}</div>
      <div class="challenge-desc">${ch.desc}</div>
      <div class="challenge-reward">Награда: ${ch.rewardText}</div>
    </div>`;
  }
  if (game._sideOffer) {
    html += `<div class="challenge-box">
      <div class="challenge-head"><span class="challenge-icon">🛠️</span><span class="challenge-title">Подработка: ${game._sideOffer.title}</span></div>
      <div class="challenge-desc">${game._sideOffer.desc} · <b>+${game._sideOffer.pay} BYN</b> к зарплате</div>
    </div>`;
  }
  if (game.sickWeeks > 0) html += `<div class="sick-banner">Болезнь: в конце недели обязательные расходы на здоровье.</div>`;
  if (moodRisk) html += `<div class="sick-banner">Настроение падает — риск заболеть выше. Добавьте отдых или прогулку.</div>`;
  html += breedHint + breedPending;
  html += `<div class="routine-note">Обязательные действия уже выбраны — снимите лишнее, если нужно.</div>`;
  el.innerHTML = html;
}

/* Фильтр карточек действий */
let actionFilter = 'all';
function setActionFilter(filter) {
  actionFilter = filter || 'all';
  renderPhase();
}
function getActionTagInfo(a) {
  const preview = getActionPreview(a);
  if (a.type === 'essential' || a.group === 'Обязательное') return { text: 'Обязательно', cls: 'must' };
  if (a.type === 'income') return { text: 'Доход', cls: 'plus' };
  if (preview === '0 BYN') return { text: 'Бесплатно', cls: 'plus' };
  if (a.type === 'health') return { text: 'Здоровье', cls: 'soft' };
  if (a.type === 'family' || a.id === 'pet_time') return { text: 'Семья', cls: 'soft' };
  return { text: 'Досуг', cls: 'soft' };
}

/* ===== ФАЗЫ ===== */
function renderPhase() {
  const el = document.getElementById('phase-content');
  if (!el) return;
  let html = '';

  if (game.phase === 'select') {
    const available = getAvailableActions();
    const counter = game.selectedActions.length;
    const atLimit = counter >= game.maxPicks;
    const salaryHint = isSalaryWeek() ? `ЗП ${isSalaryFirstHalf() ? '1/2' : '2/2'} в конце` : 'без ЗП';
    const billsHint = isMonthlyBillsWeek() ? ' · счета' : '';
    const debtHint = isMonthlyBillsWeek() && getTotalDebt() > 0 ? ` · долг ${getMinDebtPayment()} BYN` : '';
    const pendingHint = (game.pendingIncome || 0) > 0 ? ` · к выплате ${Math.round(game.pendingIncome)}` : '';
    const needsFilter = game.selectedNeedsFilter || null;
    const isEssential = a => (a.type === 'essential' || a.group === 'Обязательное');
    const isIncome = a => a.type === 'income';
    const isFree = a => getActionPreview(a) === '0 BYN';
    const isLeisure = a => !isEssential(a) && !isIncome(a) && !isFree(a);
    const counts = {
      all: available.length,
      essential: available.filter(isEssential).length,
      free: available.filter(isFree).length,
      income: available.filter(isIncome).length,
      leisure: available.filter(isLeisure).length
    };
    const filterDefs = [
      ['all', 'Все', counts.all],
      ['essential', 'Обязательные', counts.essential],
      ['free', 'Бесплатные', counts.free],
      ['income', 'Доход', counts.income],
      ['leisure', 'Досуг и здоровье', counts.leisure]
    ];
    const filterHtml = filterDefs.map(([id, label, count]) =>
      `<button class="filter ${actionFilter === id ? 'active' : ''}" onclick="setActionFilter('${id}')">${label} <em>${count}</em></button>`).join('');
    const rank = a => isEssential(a) ? 0 : isIncome(a) ? 1 : isFree(a) ? 2 : 3;
    const visible = available.filter(a => {
      if (needsFilter && typeof actionMatchesNeed === 'function' && !actionMatchesNeed(a, needsFilter)) {
        if (!isEssential(a)) return false;
      }
      if (actionFilter === 'essential') return isEssential(a);
      if (actionFilter === 'free') return isFree(a);
      if (actionFilter === 'income') return isIncome(a);
      if (actionFilter === 'leisure') return isLeisure(a);
      return true;
    }).sort((a, b) => rank(a) - rank(b));
    const autoIds = getEssentialActions();
    const cardsHtml = visible.length ? visible.map(a => {
      const sel = game.selectedActions.includes(a.id);
      const dimmed = !sel && atLimit ? 'dimmed' : '';
      const auto = autoIds.includes(a.id) && sel ? 'auto-on' : '';
      const preview = getActionPreview(a);
      const tag = getActionTagInfo(a);
      const priceCls = (a.type === 'income' || preview.startsWith('+')) ? 'income' : (preview === '0 BYN' ? 'free' : '');
      return `<div class="action-card ${sel ? 'selected' : ''} ${dimmed} ${auto}" onclick="toggleAction('${a.id}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter')toggleAction('${a.id}')">
        <div class="action-top">
          <span class="action-icon">${a.icon}</span>
          <span class="action-check">${sel ? '✓' : '+'}</span>
        </div>
        <div class="action-title">${a.name}</div>
        <div class="action-desc">${a.desc}</div>
        <div class="action-bottom">
          <span class="action-tag ${tag.cls}">${tag.text}</span>
          <span class="action-price ${priceCls}">${preview}</span>
        </div>
      </div>`;
    }).join('') : `<div class="actions-empty">Нет действий под этот фильтр. <button class="link-btn" onclick="setActionFilter('all')">Показать все</button></div>`;
    const dots = Array.from({ length: game.maxPicks }, (_, i) => `<i class="${i < counter ? 'on' : ''}"></i>`).join('');
    html = `<div class="phase phase--fixed phase--select">
      <div class="phase-scroll">
        <div class="week-head">
          <div>
            <div class="eyebrow">План на неделю</div>
            <h2 class="week-title">Выберите ${game.maxPicks} действий</h2>
            <p class="week-sub">Обязательные уже выбраны — снимите лишнее или добавьте своё.<span class="pt-hint">${salaryHint}${billsHint}${debtHint}${pendingHint}</span></p>
          </div>
          <div class="counter-pill ${atLimit ? 'full' : ''}">Выбрано <b>${counter} / ${game.maxPicks}</b></div>
        </div>
        ${renderInterruptCard()}
        <div class="actions-card">
          <div class="filters">${filterHtml}</div>
          <div class="actions-grid-new">${cardsHtml}</div>
          <div class="actions-foot">
            <div class="progress-dots">${dots}</div>
            <span class="hintline"><b>${counter} из ${game.maxPicks}</b> действий выбрано</span>
            <span class="spacer"></span>
            <button class="btn secondary" onclick="resetOptionalActions()">Сбросить</button>
            <button class="btn primary" onclick="confirmSelection()" ${counter > 0 ? '' : 'disabled'}>Подтвердить неделю →</button>
          </div>
        </div>
      </div>
    </div>`;

  } else if (game.phase === 'emergency') {
    const needed = Math.abs(game.cash);
    const loan = Math.ceil(needed / 50) * 50;
    html = `<div class="phase">
      <div class="phase-title">⚠️ Наличные в минусе</div>
      <div class="debt-box">
        <div class="db-head">🆘 Микрозайм «до зарплаты»</div>
        <div class="db-row"><span>Нужно:</span><b>${Math.round(needed)} BYN</b></div>
        <div class="db-row"><span>К возврату:</span><b>${loan} BYN</b></div>
        <div class="db-row"><span>Ставка:</span><span class="pct">0,5%/нед (≈26% годовых)</span></div>
        <div class="db-row"><span>Обяз. платёж:</span><span class="pct">0,5% остатка в неделю</span></div>
      </div>
      <div class="phase-actions">
        <button class="btn danger" onclick="takeMicroloan()">Взять ${loan} BYN</button>
        <button class="btn secondary" onclick="declineMicroloan()">Отказаться (экстренный кредит)</button>
      </div>
    </div>`;

  } else if (game.phase === 'result') {
    const s = game.weekSummary;
    const storyHtml = `<div class="week-story"><div class="ws-title">📖 История недели</div>${buildWeekStory(s)}</div>`;
    const compHtml = buildWeekComparison(s);
    const adviceHtml = buildWeekAdvice(s);
    const wg = checkWeekGoals();
    let monthHtml = '';
    if (s.monthlyReport) {
      const mr = s.monthlyReport;
      const maxBar = Math.max(mr.income, mr.expense, 1);
      const incW = (mr.income / maxBar) * 100;
      const expW = (mr.expense / maxBar) * 100;
      const savingsNet = getSavingsNet();
      const totalProgressPct = Math.max(0, Math.min(100, (savingsNet / Math.max(1, game.totalGoalCost)) * 100));
      const isPos = mr.savings >= 0;
      monthHtml = `
        <div class="savings-progress ${isPos ? '' : 'neg'}">
          <div class="sp-head"><span>🎯 Накоплено на цели</span><b>${Math.round(savingsNet)} / ${game.totalGoalCost}</b></div>
          <div class="sp-bar"><div class="sp-fill" style="width:${totalProgressPct}%"></div></div>
          <div class="sp-hint"><span>${totalProgressPct.toFixed(1)}% к целям</span><span>Отложено за месяц: <b class="${isPos ? '' : 'neg'}">${isPos ? '+' : ''}${mr.savings}</b></span></div>
        </div>
        <div class="month-report">
          <div class="mr-head"><div class="mr-title">📊 Детали месяца</div></div>
          <div class="mr-bar"><div class="mr-bar-label">Доход</div><div class="mr-bar-track"><div class="mr-bar-fill income" style="width:${incW}%"></div></div><div class="mr-bar-value">+${mr.income}</div></div>
          <div class="mr-bar"><div class="mr-bar-label">Расход</div><div class="mr-bar-track"><div class="mr-bar-fill expense" style="width:${expW}%"></div></div><div class="mr-bar-value">−${mr.expense}</div></div>
        </div>`;
    }
    const mobileDeltas = `<div class="top-deltas">
        <span class="td-pill ${s.moodDelta < 0 ? 'neg' : 'pos'}" title="Настроение ">${s.moodDelta >= 0 ? '+' : ''}${s.moodDelta} 😊</span>
        <span class="td-pill ${s.stressDelta > 0 ? 'neg' : 'pos'}" title="Стресс ">${s.stressDelta > 0 ? '+' : ''}${s.stressDelta} 😰</span>
      </div>`;
    const journalHtml = typeof renderWeekJournal === 'function' ? renderWeekJournal(s) : '';
    const pendingNow = game.pendingIncome || 0;
    html = `<div class="phase">
      <div class="phase-title">📋 Итоги недели ${game.week}</div>
      <div class="result-grid">
        <div class="result-card"><div class="rc-label">📈 Доход</div><div class="rc-value pos">+${Math.round(s.income)}</div></div>
        <div class="result-card"><div class="rc-label">📉 Расходы</div><div class="rc-value neg">−${Math.round(s.expense)}</div></div>
        <div class="result-card jr-mood-card"><div class="rc-label">😊 Настроение</div><div class="rc-value">${Math.round(game.mood)}<span class="jc-delta ${s.moodDelta < 0 ? 'neg' : 'pos'}">${s.moodDelta >= 0 ? '+' : ''}${s.moodDelta}</span></div></div>
        <div class="result-card jr-stress-card"><div class="rc-label">😰 Стресс</div><div class="rc-value">${Math.round(game.stress || 0)}<span class="jc-delta ${s.stressDelta > 0 ? 'neg' : 'pos'}">${s.stressDelta > 0 ? '+' : ''}${s.stressDelta}</span></div></div>
      </div>
      <div class="goal-of-week"><span class="gw-stars">${wg.goals.map(g => g.done ? '⭐' : '☆').join('')}</span>
        <div class="gw-text">Цели недели: <b>${wg.done}/${wg.total}</b></div></div>
      ${journalHtml}
      ${compHtml}
      ${(s.newMoodlets || []).length ? `<div class="event-line moodlets-line">✨ Новые эффекты недели: ${s.newMoodlets.map(m => `${m.icon} ${m.label} (${m.weeks} нед.)`).join(' · ')}</div>` : ''}
      ${adviceHtml}
      ${(s.sickCost || 0) > 0 ? `<div class="event-line sick">🤒 Обяз. расходы на здоровье: −${s.sickCost}</div>` : ''}
      ${(s.debtPayment || 0) > 0 ? `<div class="event-line debt">💳 Обяз. платёж по долгу: −${s.debtPayment}</div>` : ''}
      ${(s.misc || []).map(mm => `<div class="misc-line"><span>${mm.kind} ${mm.title}${mm.discount ? ` <span class="small">(скидка ${mm.discount} BYN)</span>` : ''}</span><b class="neg">−${Math.round(mm.amount)}</b></div>`).join('')}
      ${(s.penalties || 0) > 0 ? `<div class="event-line sick">⚠️ Штрафов за пропуск обязательных: ${s.penalties}</div>` : ''}
      ${pendingNow > 0 ? `<div class="event-line">⏳ К выплате: <b>${Math.round(pendingNow)}</b></div>` : ''}
      ${monthHtml}
      <div class="phase-actions"><button class="btn" onclick="goToAllocate()">Продолжить&nbsp;→</button></div>
    </div>`;

  } else if (game.phase === 'lifeEvent') {
    const ev = game.currentLifeEvent;
    html = `<div class="phase">
      <div class="phase-title">🎭 ${ev.icon} ${ev.title}</div>
      <p class="phase-hint">${ev.desc}</p>
      <div class="modal-options">
        ${ev.options.map((opt, i) => `<button class="uc-opt" onclick="resolveLifeEvent(${i})">
          <span class="uc-opt-label">${opt.label}</span></button>`).join('')}
      </div>
    </div>`;

  } else if (game.phase === 'allocate') {
    const totalDebt = getTotalDebt();
    const canRepay = totalDebt > 0;
    const aptGoal = game.goals.find(g => g.key === 'apartment');
    const downNeeded = aptGoal ? aptGoal.cost * game.mortgage.downPct : 0;
    const canMortgage = aptGoal && !game.mortgage.active && (game.cash + getSavingsTotal()) >= downNeeded;
    const canCat = game.pets.cat < 2 && game.cash >= 100;
    const canDog = game.pets.dog < 2 && game.cash >= 200;
    const canWithdrawRev = game.depositRev > 0;
    const buyPrice = game.usdRate * (1 + USD_SPREAD);
    const sellPrice = game.usdRate * (1 - USD_SPREAD);
    const animalTypes = ['cat', 'dog', 'kindergarten', 'cattle', 'sheep', 'poultry'];
    const ownedAnimals = animalTypes.filter(t => (game.pets[t] || 0) > 0);
    const buyTypes = ['cattle', 'sheep', 'poultry'];
    const myPetsLine = `${game.pets.cat ? `🐱 ${game.pets.cat} · ` : ''}${game.pets.dog ? `🐶 ${game.pets.dog} · ` : ''}${game.pets.kindergarten ? `🍼 ${game.pets.kindergarten} · ` : ''}${game.pets.cattle ? `🐄 ${game.pets.cattle} · ` : ''}${game.pets.sheep ? `🐑 ${game.pets.sheep} · ` : ''}${game.pets.poultry ? `🐔 ${game.pets.poultry}` : ''}`.replace(/ · $/, '');
    const animalBlock = `<div class="alloc-block">
        <div class="alloc-title">🐾 Животные <span class="hint">купля-продажа и потомство</span></div>
        ${myPetsLine ? `<p class="small" style="margin:0 0 6px">У вас: ${myPetsLine}</p>` : ''}
        <div class="alloc-grid">
          ${buyTypes.map(t => {
            const info = ANIMAL_PRICES[t];
            return `<button class="btn secondary" onclick="buyAnimal('${t}')" ${game.cash >= info.buy ? '' : 'disabled'}>${info.name} −${info.buy} (продажа +${info.sell})</button>`;
          }).join('')}
        </div>
        ${ownedAnimals.length ? `<div class="alloc-title" style="margin-top:8px">Продать животное</div>
        <div class="alloc-grid">
          ${ownedAnimals.map(t => {
            const info = ANIMAL_PRICES[t];
            return `<button class="btn warn" onclick="sellAnimal('${t}')">Продать: ${info.name} (${game.pets[t]}) +${info.sell}</button>`;
          }).join('')}
        </div>` : ''}
        ${(game.pets.cat >= 2 && !game.bredThisWeek) ? `<p class="small" style="margin:6px 0 0">🐱 Вязка: выберите «Вязка питомцев» в фазе выбора действий — котята появятся через 4 недели.</p>` : ''}
      </div>`;
    html = `<div class="phase phase--fixed">
      <div class="phase-scroll">
      <div class="phase-head"><div class="phase-title">Распределение</div></div>
      <p class="phase-hint">В кошельке: <b>${Math.round(game.cash)} BYN</b> · В зачёт цели: <b>${Math.round(getSavingsNet())} BYN</b></p>
      ${miscThisWeekHint()}
      <div class="alloc-simple">
        <div class="form-field"><label>Отложить в накопления (отзывный вклад, 8%)</label>
          <input type="number" id="depositRevInput" min="0" value="0" placeholder="0" oninput="updateRemain()">
        </div>
        <div class="alloc-simple-row">
          <div class="alloc-presets">
            <button onclick="setAllAllocation('cash')">0</button>
            <button onclick="setAllAllocation('rev50')">50%</button>
            <button onclick="setAllAllocation('rev')">Всё в копилку</button>
          </div>
          <span class="alloc-remain">Останется в кошельке: <b id="remainCash">${Math.round(game.cash)}</b> BYN</span>
        </div>
        <p class="small alloc-simple-note">В зачёт цели идут только накопления. Отзывный вклад можно снять в любой момент.</p>
      </div>
      <details class="alloc-more">
        <summary>Долг, второй вклад, доллары, питомцы и ипотека</summary>
        ${canRepay ? `
        <div class="debt-box">
          <div class="db-head">💳 Долг <span>${Math.round(totalDebt)} BYN</span></div>
          <div class="db-row"><span>Микрозайм</span><span>${Math.round(game.microDebt)} · <span class="pct">0,5%/нед</span></span></div>
          <div class="db-row"><span>Кредит</span><span>${Math.round(game.creditDebt)} · <span class="pct">12,3%/год</span></span></div>
          <div class="db-note">Обяз. платёж в 4-ю неделю: ${getMinDebtPayment()} BYN${game._missedPayments ? ` · просрочек: ${game._missedPayments}/${MISSED_PAYMENT_LIMIT}` : ''}</div>
          <div class="alloc-grid" style="margin-top:8px">
            <div class="form-field"><label>Погасить частично</label><input type="number" id="repayInput" min="0" value="0" oninput="updateRemain()"></div>
          </div>
          <div class="phase-actions"><button class="btn warn" onclick="repayAllDebt()" ${game.cash >= totalDebt ? '' : 'disabled'}>💳 Вернуть весь долг (${Math.round(totalDebt)} BYN)</button></div>
        </div>` : ''}
        <div class="alloc-block">
          <div class="alloc-title">🏦 Другие вклады <span class="hint">безотзывный 11%</span></div>
          <div class="alloc-grid">
            <div class="form-field"><label>Безотзывный (11%)</label><input type="number" id="depositNonRevInput" min="0" value="0" oninput="updateRemain()"></div>
            ${canWithdrawRev ? `<div class="form-field"><label>Снять с отзывного</label><input type="number" id="withdrawRevInput" min="0" max="${Math.floor(game.depositRev)}" value="0" oninput="updateRemain()"></div>` : ''}
          </div>
          <div class="alloc-presets">
            <button onclick="setAllAllocation('nonrev')">Весь безотзывный</button>
          </div>
        </div>
        <div class="alloc-block">
          <div class="alloc-title">💲 Доллары <span class="hint">покупка ${buyPrice.toFixed(2)} / продажа ${sellPrice.toFixed(2)}</span></div>
          <div class="alloc-grid">
            <div class="form-field"><label>Купить USD на BYN</label><input type="number" id="usdBuyInput" min="0" value="0" oninput="updateRemain()"></div>
            ${game.usdCash > 0 ? `<div class="form-field"><label>Продать USD</label><input type="number" id="usdSellInput" min="0" max="${game.usdCash}" step="0.01" value="0" oninput="updateRemain()"></div>` : ''}
          </div>
        </div>
        <div class="alloc-block">
          <div class="alloc-title">🐾 Животные <span class="hint">купля-продажа и потомство</span></div>
          ${myPetsLine ? `<p class="small" style="margin:0 0 6px">У вас: ${myPetsLine}</p>` : ''}
          <div class="alloc-grid">
            ${buyTypes.map(t => {
              const info = ANIMAL_PRICES[t];
              return `<button class="btn secondary" onclick="buyAnimal('${t}')" ${game.cash >= info.buy ? '' : 'disabled'}>${info.name} −${info.buy} (продажа +${info.sell})</button>`;
            }).join('')}
          </div>
          ${ownedAnimals.length ? `<div class="alloc-title" style="margin-top:8px">Продать животное</div>
          <div class="alloc-grid">
            ${ownedAnimals.map(t => {
              const info = ANIMAL_PRICES[t];
              return `<button class="btn warn" onclick="sellAnimal('${t}')">Продать: ${info.name} (${game.pets[t]}) +${info.sell}</button>`;
            }).join('')}
          </div>` : ''}
          ${(game.pets.cat >= 2 && !game.bredThisWeek) ? `<p class="small" style="margin:6px 0 0">🐱 Вязка: выберите «Вязка питомцев» в фазе выбора действий — котята появятся через 4 недели.</p>` : ''}
        </div>
        ${(canCat || canDog) ? `<div class="alloc-block">
          <div class="alloc-title">🐾 Завести питомца</div>
          <div class="phase-actions">
            ${canCat ? `<button class="btn secondary" onclick="addPet('cat')">🐱 Кошка −100</button>` : ''}
            ${canDog ? `<button class="btn secondary" onclick="addPet('dog')">🐶 Собака −200</button>` : ''}
          </div>
        </div>` : ''}
        ${canMortgage ? `<div class="alloc-block" style="border-left:4px solid var(--pos)">
          <div class="alloc-title">Ипотека доступна</div>
          <p class="small">Взнос: ${Math.round(downNeeded)} BYN. Кредит — тело квартиры минус взнос.</p>
          <div class="phase-actions"><button class="btn success" onclick="openMortgageModal()">🏠 Оформить ипотеку</button></div>
        </div>` : ''}
      </details>
      </div>
      <div class="phase-actions">
        <button class="btn" onclick="confirmAllocation()">Подтвердить&nbsp;→</button>
      </div>
    </div>`;

  } else if (game.phase === 'upcoming') {
    const allChosen = game.pendingUpcoming.every(s => game.upcomingChoices[s.id] !== null);
    html = `<div class="phase">
      <div class="phase-title">📅 Предстоящие события</div>
      <p class="phase-hint">Выберите, как поступить — это повлияет на бюджет и настроение.</p>
      ${game.pendingUpcoming.map(sit => {
        const chosen = game.upcomingChoices[sit.id];
        return `<div class="upcoming-card ${chosen !== null ? 'done' : ''}">
          <div class="uc-head"><span class="uc-icon">${sit.icon}</span><span class="uc-title">${sit.title}</span></div>
          <div class="uc-desc">${sit.desc}</div>
          <div class="uc-options">
            ${sit.options.map((opt, idx) => {
              const eff = [];
              if (opt.cash !== 0) eff.push(`${opt.cash > 0 ? '+' : ''}${opt.cash}`);
              if (opt.mood) eff.push(`😊${opt.mood > 0 ? '+' : ''}${opt.mood}`);
              if (opt.kidsHappiness) eff.push(`👶${opt.kidsHappiness > 0 ? '+' : ''}${opt.kidsHappiness}`);
              return `<button class="uc-opt ${chosen === idx ? 'selected' : ''}" onclick="chooseUpcoming('${sit.id}', ${idx})">
                <span class="uc-opt-label">${opt.label}</span>
                <span class="uc-opt-effect">${eff.join(' ')}</span>
              </button>`;
            }).join('')}
          </div>
        </div>`;
      }).join('')}
      <div class="phase-actions"><button class="btn success" onclick="confirmUpcoming()" ${allChosen ? '' : 'disabled'}>✓ Готово</button></div>
    </div>`;

  } else if (game.phase === 'weekend') {
    html = `<div class="phase">
      <div class="phase-title">✅ Неделя ${game.week} завершена</div>
      <div class="result-grid">
        <div class="result-card"><div class="rc-label">💵 В кошельке</div><div class="rc-value neutral">${Math.round(game.cash)}</div></div>
        <div class="result-card"><div class="rc-label">🎯 В зачёт цели</div><div class="rc-value pos">${Math.round(getSavingsNet())}</div></div>
        <div class="result-card"><div class="rc-label">💳 Долг</div><div class="rc-value ${getTotalDebt() > 0 ? 'neg' : 'pos'}">${Math.round(getTotalDebt())}</div></div>
        <div class="result-card"><div class="rc-label">📦 Всего</div><div class="rc-value neutral">${Math.round(getNetCapital())}</div></div>
      </div>
      <p class="phase-hint">💡 Переводите из кошелька в накопления, чтобы приблизить победу.</p>
      <div class="phase-actions">
        <button class="btn" onclick="nextWeek()">Следующая неделя&nbsp;→</button>
        <button class="btn secondary" onclick="autoPlayNextWeek()">⏭ Авто-неделя</button>
      </div>
    </div>`;

  } else if (game.phase === 'over') {
    html = renderOverScreen();
  }
  el.innerHTML = html;
}

/* Автопродолжение: выбор за игрока для текущей недели и переход дальше */
function autoPlayNextWeek() {
  if (!game) return;
  if (game.phase === 'over') return;
  if (game.phase === 'select') {
    if (game._weekInterrupt && game._weekInterrupt.resolved === false && typeof resolveInterrupt === 'function') resolveInterrupt(0);
    const avail = getAvailableActions().map(a => a.id);
    const ess = getEssentialActions().filter(id => avail.includes(id));
    game.selectedActions = [];
    for (const id of ess) if (game.selectedActions.length < game.maxPicks) game.selectedActions.push(id);
    while (game.selectedActions.length < game.maxPicks) {
      const id = avail[Math.floor(Math.random() * avail.length)];
      if (!game.selectedActions.includes(id)) game.selectedActions.push(id);
    }
    render();
    return;
  }
  if (game.phase === 'result') { goToAllocate(); return; }
  if (game.phase === 'lifeEvent') { resolveLifeEvent(0); return; }
  if (game.phase === 'emergency') { takeMicroloan(); return; }
  if (game.phase === 'allocate') {
    const rev = document.getElementById('depositRevInput');
    if (rev) rev.value = Math.floor(Math.max(0, game.cash) * 0.5);
    confirmAllocation();
    return;
  }
  if (game.phase === 'upcoming') {
    for (const sit of game.pendingUpcoming) game.upcomingChoices[sit.id] = 0;
    confirmUpcoming();
    return;
  }
  if (game.phase === 'weekend') { nextWeek(); return; }
}

/* ===== ЭКРАН ОКОНЧАНИЯ ===== */
function renderOverScreen() {
  const cls = game.won ? 'win' : 'lose';
  const survived = !game.won && !game.bankrupt;
  const emoji = game.won ? '🎉' : (game.bankrupt ? '💀' : '📅');
  const title = game.won ? 'Победа!' : (game.bankrupt ? 'Банкротство' : 'Время вышло');
  let msg = '';
  if (game.won) {
    msg = game.mortgage.active ? 'Вы купили квартиру в ипотеку!' : `Цели достигнуты: ${game.goals.map(g => g.emoji + ' ' + g.name).join(', ')}!`;
  } else if (game.bankrupt) msg = 'Долг превысил капитал.';
  else msg = `Не успели накопить за ${game.maxWeeks} недель. Но вы прошли игру без банкротства — это уже результат!`;
  const pct = Math.min(100, Math.round(getSavingsNet() / Math.max(1, game.totalGoalCost) * 100));
  const unlocked = game.unlockedAchievements || [];
  const achHtml = `<div class="achievements-grid">
    ${ACHIEVEMENTS.map(a => {
      const u = unlocked.includes(a.id);
      return `<div class="ach-card ${u ? 'unlocked' : 'locked'}">
        <div class="ach-icon">${a.icon}</div>
        <div class="ach-title">${a.title}</div>
        <div class="ach-desc">${a.desc}</div>
      </div>`;
    }).join('')}
  </div>`;

  // Эпилог
  let epilogueHtml = '';
  if (game.won) {
    if (!game.epilogueApplied) {
      epilogueHtml = `<div class="epilogue">
        <h4>📖 Что дальше?</h4>
        <p>Цели достигнуты. Как вы поступите с достигнутым?</p>
        <div class="epilogue-choice">
          ${EPILOGUE_CHOICES.map(c => `<button class="btn secondary" onclick="applyEpilogue('${c.id}')">${c.label}</button>`).join('')}
        </div>
      </div>`;
    } else {
      epilogueHtml = `<div class="epilogue"><h4>📖 Эпилог</h4><div class="ep-line">${game.epilogueText || ''}</div>
        <div class="ep-line" style="margin-top:8px">Итоговый капитал: <b style="color:var(--goal)">${Math.round(getNetCapital())} BYN</b> · недель пройдено: <b>${game.week}</b> · достижений: <b>${unlocked.length}</b></div>
        </div>`;
    }
  }

  // Финальный отчёт
  const net = Math.round(getNetCapital());
  const reportHtml = `<div class="epilogue"><h4>📄 Финальный отчёт</h4>
    <div class="ep-line">Капитал: <b>${net} BYN</b> · накоплено в зачёт: <b>${Math.round(getSavingsNet())} BYN</b></div>
    <div class="ep-line">Недель: <b>${game.week}</b> из ${game.maxWeeks} · настроение: ${Math.round(game.mood)} · здоровье: ${Math.round(game.health)} · стресс: ${Math.round(game.stress || 0)}</div>
    <div class="ep-line">Кредитов брали: ${game._everHadDebt ? 'да' : 'нет'} · болезней: ${game._sickCount || 0} · просрочек: ${game._missedPayments || 0}</div>
    <div class="ep-line">Режим: ${getDifficulty().emoji} ${getDifficulty().label} · вызовов выполнено: ${game._challengesCompleted || 0}</div>
    <div class="ep-line">Недель с записью в журнале: ${(game.journal || []).filter(j => j.income !== undefined).length} · серия сбережений: ${game._savingsStreak || 0} нед.</div>
    <div class="ep-line small">${CODE_LINE}</div>
  </div>`;

  return `<div class="phase over-screen">
    <div class="emoji">${emoji}</div><h2 class="${cls}">${title}</h2>
    <p>${msg}</p>
    ${epilogueHtml}
    ${reportHtml}
    ${survived ? `<div class="epilogue"><h4>📊 Прогресс к цели</h4>
      <div class="goal-bar"><div class="goal-bar-fill" style="width:${pct}%"></div></div>
      <div class="ep-line small">${pct}% цели — ${Math.round(getSavingsNet())} BYN из ${Math.round(game.totalGoalCost)} BYN</div></div>` : ''}
    <p style="margin-top:14px">Накоплено в зачёт цели: <b>${Math.round(getSavingsNet())} BYN</b></p>
    <p class="small">Достижений открыто: ${unlocked.length} из ${ACHIEVEMENTS.length}</p>
    <h3 style="margin-top:20px;color:var(--accent);font-size:15px">🏆 Достижения</h3>
    ${achHtml}
    <div class="phase-actions" style="margin-top:16px">
      <button class="btn" onclick="clearSave();location.reload()">Играть заново</button>
      <button class="btn secondary" onclick="exportSave()">💾 Экспорт отчёта</button>
    </div>
  </div>`;
}

/* ===== ЖИВОЙ ЖУРНАЛ КОНЦА НЕДЕЛИ ===== */
function renderWeekJournal(s) {
  if (!s) return '';
  const items = [];
  const last = (game.journal || []).filter(j => j.week === game.week && j.text).slice(-4).reverse();
  // Смена настроения и стресса — главные истории
  if (s.moodDelta < 0) items.push({ cls: 'bad', text: `😊 Настроение упало на ${Math.abs(s.moodDelta)} (${Math.round(game._weekStartMood)} → ${Math.round(game.mood)})` });
  else if (s.moodDelta > 0) items.push({ cls: 'good', text: `😊 Настроение выросло на ${s.moodDelta} (${Math.round(game._weekStartMood)} → ${Math.round(game.mood)})` });
  if (s.stressDelta > 0) items.push({ cls: 'bad', text: `😰 Стресс вырос на ${s.stressDelta} (${Math.round(game._weekStartStress || 0)} → ${Math.round(game.stress || 0)})` });
  else if (s.stressDelta < 0) items.push({ cls: 'good', text: `😌 Стресс снизился на ${Math.abs(s.stressDelta)} (${Math.round(game._weekStartStress || 0)} → ${Math.round(game.stress || 0)})` });
  const dd = Array.isArray(s.misc) ? s.misc : [];
  if (dd.length) {
    const totalDd = dd.reduce((a, m) => a + (m.amount || 0), 0);
    dd.slice(0, 3).forEach(m => items.push({ cls: 'warn', text: `${m.kind} ${m.title} — ${Math.round(m.amount)}` }));
    if (dd.length > 3) items.push({ cls: 'warn', text: `…и ещё ${dd.length - 3} непредвиденных расход(а) на ${Math.round(totalDd)}` });
    else items.push({ cls: 'warn', text: `Непредвиденные расходы за неделю: ${Math.round(totalDd)} (это ${s.income > 0 ? ((totalDd / s.income) * 100).toFixed(1) : 0}% недельного дохода)` });
  }
  last.forEach(j => {
    if (j && j.text) items.push({ cls: j.sign === 'add' ? 'good' : (j.sign === 'minus' ? 'bad' : 'info'), text: `${j.icon || ''} ${j.text} ${j.value || ''}`.trim() });
  });
  const rows = items.slice(0, 7).map((it, idx) => `<div class="jr-row ${it.cls}" style="animation-delay:${idx * 55}ms"><span class="jr-dot"></span><span class="jr-text">${it.text}</span><span class="jr-arrow">›</span></div>`).join('');
  // История доход/расход по неделям (последние 6 — компактная лента)
  const hist = (game.journal || []).slice(-6);
  const maxVal = Math.max(1, ...hist.map(h => Math.max(h.income || 0, h.expense || 0)));
  const bars = hist.map(h => `<div class="jr-weekbar" title="Неделя ${h.week}: +${Math.round(h.income || 0)} / −${Math.round(h.expense || 0)}">
      <div class="jr-bar pos" style="height:${Math.max(3, ((h.income || 0) / maxVal) * 22)}px"></div>
      <div class="jr-bar neg" style="height:${Math.max(3, ((h.expense || 0) / maxVal) * 22)}px"></div>
    </div>`).join('');
  return `<div class="week-journal">
    <div class="jr-head"><span>📖 Живой журнал недели</span><span class="jr-sub">что изменилось</span></div>
    <div class="jr-list">${rows || '<div class="jr-row info"><span class="jr-text">Спокойная неделя — без резких изменений.</span></div>'}</div>
    ${bars ? `<div class="jr-bars"><div class="jr-bars-label">Доход / расход за последние недели</div><div class="jr-bars-row">${bars}</div></div>` : ''}
  </div>`;
}

/* ===== ПОДСКАЗКА «КУДА УШЛИ ДЕНЬГИ» (импульсивные траты за неделю) ===== */
function miscThisWeekHint() {
  const sum = Math.round(game.miscThisWeek || 0);
  if (sum <= 0) return '';
  const last = game._weekMisc && game._weekMisc.length ? game._weekMisc[game._weekMisc.length - 1] : null;
  const title = last ? `${last.kind || '💸'} ${last.title || ''}`.trim() : 'появились внеплановые траты';
  return `<div class="misc-hint" style="display:flex;align-items:center;gap:8px;margin:0 0 10px;padding:8px 12px;border-radius:14px;background:var(--warn-soft);color:var(--warn);font-size:12px;line-height:1.35">
    <span>🛍️</span>
    <span>Внеплановые траты за эту неделю: <b>−${sum} BYN</b> <span style="opacity:.8">(${title})</span>. Осознайте, что можно было отложить, и попробуйте сохранить остаток.</span>
  </div>`;
}

/* ===== СЦЕНА-МОДАЛКА (кредит и т.п.) ===== */
function renderSceneModal() {
  const modal = document.getElementById('scene-modal');
  if (!modal) return;
  if (modal.style.display === 'flex') return;
  showNextMiscPopup();
}
function closeSceneModal() {
  const modal = document.getElementById('scene-modal');
  if (modal) modal.style.display = 'none';
  if (pendingAutoLoanModal) { pendingAutoLoanModal = null; }
  game._modalShowing = false;
  setTimeout(showNextMiscPopup, 80);
}

/* ===== ПОП-АП ПРИНУДИТЕЛЬНЫХ РАСХОДОВ ===== */
function renderMiscPopup(popup) {
  const body = document.getElementById('scene-body');
  const modal = document.getElementById('scene-modal');
  if (!body || !modal || !popup) return;
  const kind = popup.kind || '💸 Расход';
  const reqBadge = popup.required && popup.kind !== '🎉 Акция'
    ? '<span class="mp-badge req">обязательный расход</span>'
    : (popup.kind === '🎉 Акция' ? '<span class="mp-badge deal">предложение</span>' : '');
  let html = '';
  if (popup.bills && Array.isArray(popup.bills)) {
    // Обязательные платежи месяца (3-я неделя)
    const rows = popup.bills.map(b => `<div class="mp-bill-row"><span>${b.label}</span><b class="neg">−${b.amount}</b></div>`).join('');
    const total = Math.round(popup.total || 0);
    const cashAfter = Math.round(game.cash);
    const cover = cashAfter < 0
      ? `<div class="mp-warn">⚠️ Не хватило ${Math.abs(cashAfter)} BYN — долг ушёл в минус. Придётся закрывать в фазе распределения.</div>`
      : '';
    html = `<div class="modal-header"><span>🧾 Обязательные платежи</span><span class="mp-badge req">обязательные</span></div>
      <div class="mp-body">
        <p class="modal-desc">Месяц ${popup.month} · списано автоматически, без подтверждения.</p>
        <div class="mp-bills">${rows}</div>
        <div class="mp-total"><span>Итого списано</span><b class="neg">−${total} BYN</b></div>
        <div class="mp-bill-row"><span>Осталось в кошельке</span><b class="${cashAfter < 0 ? 'neg' : ''}">${cashAfter} BYN</b></div>
        ${cover}
        <p class="small mp-note">Это обязательные расходы: коммунальные услуги, связь, аренда и прочие регулярные платежи. Они списываются каждый месяц на 3-й неделе.</p>
      </div>
      <div class="phase-actions"><button class="btn" onclick="dismissMiscPopup()">Понятно</button></div>`;
  } else if (popup.priceChoice && Array.isArray(popup.options)) {
    // Ценовое решение: 3 варианта — дёшево (минус настроение), средне, дорого (меньше стресс)
    const opts = popup.options.map((o, i) => `<button class="uc-opt price-opt" onclick="choosePrice(${i})">
        <span class="uc-opt-label">${o.label}</span>
        <span class="uc-opt-effect">−${o.cash} BYN${o.mood ? ` · настр. ${o.mood > 0 ? '+' : ''}${o.mood}` : ''}${o.stress ? ` · стресс ${o.stress > 0 ? '+' : ''}${o.stress}` : ''}${o.note ? ' · ' + o.note : ''}</span>
      </button>`).join('');
    html = `<div class="modal-header"><span>${kind} ${popup.title || ''}</span>${reqBadge}</div>
      <div class="mp-body">
        <p class="modal-desc">${popup.desc || ''}</p>
        <p class="small mp-note">Выберите решение: дёшево — сэкономите, но минус настроение; дорого — меньше стресса.</p>
        <div class="mp-options">${opts}</div>
      </div>`;
  } else {
    const opts = popup.options
      ? `<div class="mp-options">${popup.options.map((o, i) => `<button class="uc-opt" onclick="closeSceneModal()"><span class="uc-opt-label">${o}</span></button>`).join('')}</div>`
      : '';
    const deal = popup.kind === '🎉 Акция';
    html = `<div class="modal-header"><span>${kind} ${popup.title || ''}</span>${reqBadge}</div>
      <div class="mp-body">
        <p class="modal-desc">${popup.desc || ''}</p>
        ${popup.discount ? `<p class="mp-deal">Скидка ${popup.minus || ''}% · экономия ~${popup.discount} BYN</p>` : ''}
        <div class="mp-total"><span>Списано с кошелька</span><b class="neg">−${Math.round(popup.amount || 0)} BYN</b></div>
        ${deal ? '<p class="small mp-note">Это предложение, но оно уже оплачено по акции — не упустите выгоду.</p>' : '<p class="small mp-note">Расход произошёл автоматически и обязателен.</p>'}
        ${opts}
      </div>
      <div class="phase-actions"><button class="btn" onclick="dismissMiscPopup()">Понятно</button></div>`;
  }
  body.innerHTML = html;
  modal.style.display = 'flex';
  game._modalShowing = true;
}
function dismissMiscPopup() {
  if (game._popups && game._popups.length) game._popups.shift();
  closeSceneModal();
}

/* ===== МОДАЛКА ИПОТЕКИ ===== */
function openMortgageModal() {
  const body = document.getElementById('mortgage-body');
  const apt = game.goals.find(g => g.key === 'apartment');
  if (!apt) return;
  const down = Math.round(apt.cost * game.mortgage.downPct);
  const principal = apt.cost - down;
  const diffRate = game.mortgage.rateDiff * 100;
  const annRate = game.mortgage.rateAnn * 100;
  body.innerHTML = `
    <div class="modal-header"><span>🏦 Ипотека на квартиру</span><button class="modal-close" onclick="closeMortgageModal()">✕</button></div>
    <p class="modal-desc">Стоимость квартиры: <b>${apt.cost} BYN</b>. Взнос: <b>${down} BYN</b> (${Math.round(game.mortgage.downPct * 100)}%). Кредит: <b>${principal} BYN</b> на 20 лет.</p>
    <p class="small" style="margin-bottom:10px">Взнос списывается из кошелька. Если в кошельке не хватает — сначала переведите с вклада.</p>
    <div class="modal-options">
      <button class="uc-opt" onclick="takeMortgage('diff')">
        <span class="uc-opt-label">📐 Дифференцированный — ${diffRate.toFixed(1)}%</span>
        <span class="uc-opt-effect">платёж падает, дороже вначале</span></button>
      <button class="uc-opt" onclick="takeMortgage('ann')">
        <span class="uc-opt-label">⚖️ Аннуитетный — ${annRate.toFixed(1)}%</span>
        <span class="uc-opt-effect">ровный платёж</span></button>
    </div>`;
  document.getElementById('mortgage-modal').style.display = 'flex';
}
function closeMortgageModal() {
  const modal = document.getElementById('mortgage-modal');
  if (modal) modal.style.display = 'none';
}

/* ===== МОДАЛКА ПЕРЕВОДА ===== */
function openTransferModal() { _transferType = (_transferType || 'rev'); _cancelArmed = false; renderTransferModal(); document.getElementById('transfer-modal').style.display = 'flex'; }
function closeTransferModal() { document.getElementById('transfer-modal').style.display = 'none'; _cancelArmed = false; }
function renderTransferModal() {
  const body = document.getElementById('transfer-body');
  if (!body) return;
  const buyPrice = game.usdRate * (1 + USD_SPREAD);
  const sellPrice = game.usdRate * (1 - USD_SPREAD);
  const maxAmt = Math.floor(Math.max(0, game.cash));
  const t = _transferType || 'rev';
  const chosen = { rev: 'Отзывный вклад (8%)', nonrev: 'Безотзывный вклад (11%)', usd: 'Доллары' }[t];
  const canWithdraw = game.depositRev > 0 || game.usdCash > 0;
  body.innerHTML = `
    <div class="transfer-hint">💵 В кошельке: <b style="color:var(--pos)">${Math.round(game.cash)} BYN</b>
      <span class="transfer-hint-sep">·</span> 🏦 Накоплено: <b>${Math.round(getSavingsTotal())} BYN</b></div>
    <div class="transfer-input-wrap">
      <input type="number" id="transferAmount" min="0" max="${maxAmt}" value="${maxAmt}" placeholder="0">
    </div>
    <div class="transfer-options">
      <button class="transfer-opt rev ${t === 'rev' ? 'selected' : ''}" onclick="pickTransferType('rev')"><span>🏦 Отзывный</span><small>8% годовых</small></button>
      <button class="transfer-opt nonrev ${t === 'nonrev' ? 'selected' : ''}" onclick="pickTransferType('nonrev')"><span>🔒 Безотзывный</span><small>11% годовых</small></button>
      <button class="transfer-opt usd ${t === 'usd' ? 'selected' : ''}" onclick="pickTransferType('usd')"><span>💲 Доллары</span><small>курс ${buyPrice.toFixed(2)}</small></button>
    </div>
    <p class="transfer-chosen">Куда перевести: <b>${chosen}</b></p>
    <div class="transfer-actions">
      <button class="btn success" onclick="acceptTransfer()">✅ Принять</button>
      <button class="btn secondary" id="transferCancelBtn" onclick="cancelTransfer()">✖ Отменить</button>
    </div>
    ${canWithdraw ? `<div class="withdraw-section">
      <div class="withdraw-title">Вернуть деньги в кошелёк</div>
      ${game.depositRev > 0 ? `<div class="withdraw-row">
        <span>🏦 Отзывный: <b>${Math.round(game.depositRev)} BYN</b></span>
        <span class="withdraw-ctl">
          <input type="number" id="withdrawRevAmount" min="0" max="${Math.floor(game.depositRev)}" value="${Math.floor(game.depositRev)}">
          <button class="withdraw-btn" onclick="withdrawRevAmount()">← Снять</button>
        </span>
      </div>` : ''}
      ${game.usdCash > 0 ? `<div class="withdraw-row">
        <span>💲 Доллары: <b>$${game.usdCash.toFixed(2)}</b> ≈ ${Math.round(game.usdCash * sellPrice)} BYN</span>
        <span class="withdraw-ctl">
          <input type="number" id="withdrawUsdAmount" min="0" max="${Math.floor(game.usdCash * 100) / 100}" step="0.01" value="${(Math.floor(game.usdCash * 100) / 100).toFixed(2)}">
          <button class="withdraw-btn" onclick="sellUsdAmount()">← Продать</button>
        </span>
      </div>` : ''}
    </div>` : ''}
    <p class="small" style="margin-top:12px;text-align:center">💡 Безотзывный вклад нельзя снять до конца игры. Курс продажи ${sellPrice.toFixed(2)}.</p>
  `;
}

/* ===== МОДАЛКА ДОСТИЖЕНИЙ ===== */
function openAch() {
  const body = document.getElementById('ach-body');
  const unlocked = game.unlockedAchievements || [];
  body.innerHTML = `<p class="small" style="margin-bottom:12px">Открыто: ${unlocked.length} из ${ACHIEVEMENTS.length}</p>
  <div class="achievements-grid">
    ${ACHIEVEMENTS.map(a => {
      const u = unlocked.includes(a.id);
      return `<div class="ach-card ${u ? 'unlocked' : 'locked'}">
        <div class="ach-icon">${a.icon}</div>
        <div class="ach-title">${a.title}</div>
        <div class="ach-desc">${a.desc}</div>
      </div>`;
    }).join('')}
  </div>`;
  document.getElementById('ach-modal').style.display = 'flex';
}
function closeAch() { document.getElementById('ach-modal').style.display = 'none'; }

/* ===== v6.1: ИНВЕНТАРЬ (ПРОДАЖА ВЕЩЕЙ) ===== */
function openInventory() {
  if (!game) return;
  const body = document.getElementById('inv-body');
  if (!body) return;
  const items = game.inventory || [];
  const rows = items.length ? items.map((it, idx) => {
    const price = Math.max(10, Math.round(it.value * (it.broken ? 0.2 : 0.45)));
    return `<div class="inv-row">
      <span class="inv-name">${it.name}${it.broken ? ' <span class="inv-broken">сломано</span>' : ''}</span>
      <span class="inv-age">${it.age || 0} лет</span>
      <button class="btn small" onclick="sellItem(${idx});openInventory()">Продать +${price}</button>
    </div>`;
  }).join('') : '<p class="small">Вещей нет — всё продано.</p>';
  const repl = game.replaceNeeded || [];
  const replRows = repl.length ? `<div class="replace-title">Нужно купить взамен</div><div class="inv-list">${repl.map((r, i) =>
    `<div class="inv-row inv-replace">
      <span class="inv-name">${r.name}${r.deadline && game.week > r.deadline ? ' <span class="inv-broken">просрочено</span>' : ''}</span>
      <span class="inv-age">${r.deadline ? 'до ' + r.deadline + ' нед.' : ''}</span>
      <button class="btn small" onclick="buyReplacement(${i});openInventory()" ${game.cash + 0.01 >= r.price ? '' : 'disabled'}>Купить новую −${r.price}</button>
    </div>`).join('')}</div>` : '';
  const shop = (typeof INVENTORY_SHOP !== 'undefined' ? INVENTORY_SHOP : []);
  const owned = new Set(items.map(it => it.id));
  const shopRows = shop.map(s => {
    const btn = owned.has(s.id) ? '<span class="shop-owned">уже есть</span>' :
      `<button class="btn small" onclick="buyItem('${s.id}');openInventory()" ${game.cash + 0.01 >= s.price ? '' : 'disabled'}>Купить −${s.price}</button>`;
    return `<div class="inv-row shop-row">
      <span class="inv-name">${s.icon} ${s.name}</span>
      <span class="inv-age">${s.price} BYN</span>
      ${btn}
    </div>`;
  }).join('');
  const homeMeta = (typeof HOME_ITEMS_ROOMS !== 'undefined') ? HOME_ITEMS_ROOMS : {};
  let comfort = 0;
  const rooms = {};
  items.forEach(it => {
    const meta = homeMeta[it.id] || { room: 'Прочее', icon: '📦', comfort: 0 };
    comfort += meta.comfort || 0;
    (rooms[meta.room] = rooms[meta.room] || []).push(`${meta.icon} ${String(it.name || '').replace(/^\S+\s/, '')}`);
  });
  const homeHtml = `<div class="home-card">
      <div class="home-head"><span>🏠 Дом</span><span class="home-comfort">Уют: ${comfort} · вещей: ${items.length}</span></div>
      <div class="home-rooms">${Object.keys(rooms).length
        ? Object.keys(rooms).map(room => `<div class="home-room"><div class="home-room-title">${room}</div><div class="home-room-items">${rooms[room].map(x => `<span class="home-item">${x}</span>`).join('')}</div></div>`).join('')
        : '<div class="small">Пока пусто — купите что-нибудь в магазине ниже, и в доме станет уютнее.</div>'}</div>
    </div>`;
  body.innerHTML = `<p class="small" style="margin-bottom:10px">Продажа б/у или сломанной вещи — быстрые деньги, но взамен придётся купить новую вещь.</p>
    ${homeHtml}
    <div class="inv-list">${rows}</div>${replRows}
    <div class="replace-title">🛒 Магазин вещей</div>
    <div class="inv-list">${shopRows}</div>`;
  document.getElementById('inv-modal').style.display = 'flex';
}
function closeInventory() { document.getElementById('inv-modal').style.display = 'none'; }

/* ===== ГРАФИКИ ===== */
function openCharts() { renderChartsModal(); document.getElementById('charts-modal').style.display = 'flex'; }
function closeCharts() { document.getElementById('charts-modal').style.display = 'none'; }
function renderChartsModal() {
  const body = document.getElementById('charts-body');
  let html = '';
  if (game.capitalHistory.length >= 2) {
    html += `<div class="chart-section"><h4>📈 Накопления по неделям</h4><div class="chart-body">${buildLineChart()}</div>
      <div class="chart-tip">Зелёная линия — цель. Точка — текущая неделя.</div></div>`;
  } else {
    html += `<div class="chart-section"><h4>📈 Накопления по неделям</h4><p class="small">График появится после 2–3 недель.</p></div>`;
  }
  if (game.monthlyHistory.length >= 1) html += `<div class="chart-section"><h4>📊 Месяцы: доходы и расходы</h4><div class="chart-body">${buildMonthlyBars()}</div></div>`;
  if ((game.journal || []).length >= 2) {
    html += `<div class="chart-section"><h4>😊 Настроение и стресс</h4><div class="chart-body">${buildMoodChart()}</div>
      <div class="chart-tip">Зелёная — настроение, оранжевая — стресс. По неделям.</div></div>`;
  }
  if (game.weekExpenses) {
    const data = [
      { label: 'Еда', value: game.weekExpenses.food, color: '#4ade80' },
      { label: 'Транспорт', value: game.weekExpenses.transport, color: '#60a5fa' },
      { label: 'Кафе/кино', value: game.weekExpenses.cafe + game.weekExpenses.cinema + game.weekExpenses.hobby, color: '#fbbf24' }
    ].filter(d => d.value > 0);
    if (data.length) html += `<div class="chart-section"><h4>🍩 Расходы недели</h4>${buildDonut(data)}</div>`;
  }
  body.innerHTML = html;
}

/* v6.1: график настроения и стресса по неделям */
function buildMoodChart() {
  const hist = (game.journal || []).filter(j => j.mood !== undefined).slice(-12);
  if (hist.length < 2) return '';
  const w = 500, h = 140, pad = 28;
  const xStep = (w - pad * 2) / Math.max(1, hist.length - 1);
  const y = (v) => h - pad - (v / 100) * (h - pad * 2);
  const pts = (key) => hist.map((v, i) => `${(pad + i * xStep).toFixed(1)},${y(v[key] || 0).toFixed(1)}`).join(' ');
  const grid = [0, 25, 50, 75, 100].map(v => {
    const gy = y(v);
    return `<line x1="${pad}" y1="${gy}" x2="${w - pad}" y2="${gy}" stroke="var(--border)" stroke-width="1"/>
      <text x="${pad - 4}" y="${gy + 4}" text-anchor="end" fill="var(--ink-3)" font-size="9">${v}</text>`;
  }).join('');
  const last = hist[hist.length - 1];
  const lastX = pad + (hist.length - 1) * xStep;
  return `<svg class="line-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    ${grid}
    <polyline fill="none" stroke="var(--pos)" stroke-width="2" points="${pts('mood')}"/>
    <polyline fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="5,3" points="${pts('stress')}"/>
    <circle cx="${lastX}" cy="${y(last.mood || 0)}" r="3.5" fill="var(--pos)"/>
    <text x="${pad}" y="12" fill="var(--pos)" font-size="10">Настроение</text>
    <text x="${pad + 90}" y="12" fill="#f59e0b" font-size="10">Стресс</text>
  </svg>`;
}

function buildLineChart() {
  const hist = game.capitalHistory.concat([Math.round(getSavingsNet())]);
  const w = 500, h = 150, pad = 26;
  const max = Math.max(...hist, game.totalGoalCost * 1.1, 1);
  const min = Math.min(0, ...hist);
  const range = max - min || 1;
  const xStep = (w - pad * 2) / Math.max(1, hist.length - 1);
  const y = (v) => h - pad - ((v - min) / range) * (h - pad * 2);
  const points = hist.map((v, i) => `${(pad + i * xStep).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const goalY = y(game.totalGoalCost);
  const lastX = pad + (hist.length - 1) * xStep;
  const lastY = y(hist[hist.length - 1]);
  const grid = [0, 0.5, 1].map(f => {
    const gy = y(min + range * f);
    return `<line x1="${pad}" y1="${gy}" x2="${w - pad}" y2="${gy}" stroke="var(--border)" stroke-width="1"/>
      <text x="${pad - 4}" y="${gy + 4}" text-anchor="end" fill="var(--ink-3)" font-size="10">${Math.round(min + range * f)}</text>`;
  }).join('');
  return `<svg class="line-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    ${grid}
    <line x1="${pad}" y1="${goalY}" x2="${w - pad}" y2="${goalY}" stroke="var(--pos)" stroke-dasharray="4,4" stroke-width="1"/>
    <text x="${w - pad}" y="${goalY - 4}" text-anchor="end" fill="var(--pos)" font-size="11">цель ${game.totalGoalCost}</text>
    <polyline fill="none" stroke="var(--accent)" stroke-width="2" points="${points}"/>
    <circle cx="${lastX}" cy="${lastY}" r="4" fill="var(--accent)"/>
  </svg>`;
}

function buildDonut(data) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) return '';
  const cx = 65, cy = 65, r = 48, stroke = 16;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  let svg = `<svg class="donut-svg" viewBox="0 0 130 130">`;
  svg += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="${stroke}"/>`;
  for (const d of data) {
    const dash = (d.value / total) * circ; const gap = circ - dash;
    svg += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${d.color}" stroke-width="${stroke}" stroke-dasharray="${dash} ${gap}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})" stroke-linecap="butt"/>`;
    offset += dash;
  }
  svg += `</svg>`;
  const legend = `<div class="donut-legend">${data.map(d => `
    <div class="legend-item"><div class="legend-dot" style="background:${d.color}"></div><div class="legend-label">${d.label}</div><div class="legend-value">${d.value}</div></div>
  `).join('')}</div>`;
  return `<div class="donut-wrap">${svg}${legend}</div>`;
}

function buildMonthlyBars() {
  const hist = game.monthlyHistory;
  if (!hist.length) return '';
  const max = Math.max(...hist.flatMap(m => [m.income, m.expense]), 1);
  const w = 500, h = 130, pad = 22;
  const groupW = (w - pad * 2) / hist.length;
  const barW = Math.min(24, groupW * 0.35);
  let bars = '';
  hist.forEach((m, i) => {
    const x = pad + i * groupW + groupW / 2;
    const incH = (m.income / max) * (h - pad * 2);
    const expH = (m.expense / max) * (h - pad * 2);
    bars += `<rect x="${x - barW - 1}" y="${h - pad - incH}" width="${barW}" height="${incH}" fill="#4ade80" rx="2"/>`;
    bars += `<rect x="${x + 1}" y="${h - pad - expH}" width="${barW}" height="${expH}" fill="#f87171" rx="2"/>`;
    bars += `<text x="${x}" y="${h - 4}" text-anchor="middle" fill="var(--ink-3)" font-size="11">М${m.month}</text>`;
  });
  return `<svg class="line-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="var(--border)" stroke-width="1"/>
    ${bars}
  </svg>
  <div class="small" style="text-align:center;margin-top:6px"><span style="color:#4ade80">■</span> доход · <span style="color:#f87171">■</span> расход</div>`;
}

function openLogModal() {
  const body = document.getElementById('log-modal-body');
  body.innerHTML = logEntries.slice(-200).map(e => `<div class="${e.cls}">${e.text}</div>`).join('');
  document.getElementById('log-modal').style.display = 'flex';
}
function closeLogModal() { document.getElementById('log-modal').style.display = 'none'; }

/* ===== БАННЕР ПРОДОЛЖЕНИЯ ===== */
function updateResumeBanner() {
  const wrap = document.getElementById('resume-banner-wrap');
  if (!wrap) return;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) { wrap.innerHTML = ''; return; }
    const data = JSON.parse(raw);
    if (!data.game || data.game.phase === 'over') { wrap.innerHTML = ''; return; }
    const g = data.game;
    const savedNet = Math.round((g.depositRev || 0) + (g.depositNonRev || 0) - (g.microDebt || 0) - (g.creditDebt || 0) + ((g.usdCash || 0) * (g.usdRate || 0)));
    wrap.innerHTML = `<div class="resume-banner">
      <div class="rb-text"><div class="rb-title">▶ Продолжить сохранённую игру</div>
        Неделя ${g.week} из ${g.maxWeeks} · накоплено ${savedNet} BYN</div>
      <button onclick="loadGame()">Продолжить</button>
    </div>`;
  } catch (e) { wrap.innerHTML = ''; }
}

/* ===== ОНБОРДИНГ-ТУР ===== */
let tourSteps = [];
let tourIdx = 0;
function goToScreenById(selector, screen) {
  const gameScreen = document.getElementById('game-screen');
  const setupScreen = document.getElementById('setup-screen');
  if (screen === 'game') { gameScreen.classList.add('active'); setupScreen.classList.remove('active'); render(); }
}
function startTour() {
  tourSteps = [
    { sel: '#top-strip .ts-vitals', title: 'Главные цифры', text: 'Сверху всегда видно: кошелёк, накопления в зачёт цели и темп. Прогресс-бар показывает, успеешь ли к сроку.' },
    { sel: '#top-strip .hero-progress', title: 'Прогноз цели', text: 'Прогноз считается по твоему темпу сбережений за последние недели. Если «не успеть» — увеличь темп.' },
    { sel: '#phase-content .phase-title', title: 'Неделя', text: 'Каждая неделя — выбор из 5 действий. Обязательные (продукты, транспорт, кружок) уже подставлены.' },
    { sel: '#week-plan-card .goal-of-week', title: 'Цели недели', text: 'Три звезды за неделю: отложить 300 BYN, не заболеть, держать настроение. Выполнишь — получишь достижения.' },
    { sel: '#money-card .transfer-btn', title: 'Перевод в накопления', text: 'Деньги в кошельке не идут в зачёт. Переводи их на вклад или в доллары, чтобы приблизить победу.' },
    { sel: '#top-strip .tb-actions', title: 'Панель действий', text: '🎒 — инвентарь и продажа ненужных вещей, 🔊 — звук, 🏆 — достижения, 📈 — графики настроения и стресса, 🌙 — тема. Следи за стрессом: он растёт от долгов и трат.' }
  ];
  tourIdx = 0;
  showTourStep();
}
function openTour() { startTour(); }
function showTourStep() {
  closeTour();
  if (tourIdx >= tourSteps.length) return;
  const step = tourSteps[tourIdx];
  const target = document.querySelector(step.sel);
  if (target && target.closest('.right-rail') && window.innerWidth <= 1240) {
    openRightRail();
  }
  const overlay = document.createElement('div');
  overlay.className = 'tour-overlay';
  overlay.id = 'tour-overlay';
  const spot = document.createElement('div');
  spot.className = 'tour-spot';
  const pop = document.createElement('div');
  pop.className = 'tour-pop';
  pop.innerHTML = `
    <div class="tour-dots">${tourSteps.map((_, i) => `<span class="${i === tourIdx ? 'on' : ''}"></span>`).join('')}</div>
    <h4>${step.title}</h4>
    <p>${step.text}</p>
    <div class="tour-actions">
      <button class="tour-skip" onclick="closeTour();endTour()">Пропустить</button>
      <button class="tour-next" onclick="nextTourStep()">${tourIdx === tourSteps.length - 1 ? 'Готово' : 'Далее&nbsp;→'}</button>
    </div>`;
  overlay.appendChild(spot); overlay.appendChild(pop);
  document.body.appendChild(overlay);
  if (target) {
    const r = target.getBoundingClientRect();
    spot.style.left = Math.max(4, r.left - 6) + 'px';
    spot.style.top = Math.max(4, r.top - 6) + 'px';
    spot.style.width = (r.width + 12) + 'px';
    spot.style.height = (r.height + 12) + 'px';
    const popTop = Math.min(window.innerHeight - 220, r.bottom + 12);
    pop.style.left = Math.max(8, Math.min(window.innerWidth - 340, r.left)) + 'px';
    pop.style.top = Math.max(8, popTop) + 'px';
  } else {
    spot.style.display = 'none';
    pop.style.left = '50%';
    pop.style.top = '30%';
    pop.style.transform = 'translate(-50%, -50%)';
  }
}
function nextTourStep() {
  tourIdx++;
  if (tourIdx >= tourSteps.length) { closeTour(); endTour(); return; }
  showTourStep();
}
function closeTour() {
  const ov = document.getElementById('tour-overlay');
  if (ov) ov.remove();
}
function endTour() {
  if (game) { game.introTourDone = true; saveGame(); }
}

/* ===== СТАРТ ===== */
function initUI() {
  const s = loadSettings();
  const prefersDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  applyTheme(s.theme || (prefersDark ? 'dark' : 'light'));
  renderSetup();
  renderTraits();
  updateResumeBanner();
  const adv = document.getElementById('advanced-body');
  if (adv) adv.style.display = 'none';
  const toggle = document.getElementById('advanced-toggle');
  if (toggle) {
    toggle.textContent = 'Все настройки';
    toggle.setAttribute('aria-expanded', 'false');
  }
  // ползунки-пресеты сложности по умолчанию
  selectDifficulty(selectedDifficulty);
  // обработчики change для превью
  document.querySelectorAll('#setup-screen input, #setup-screen select').forEach(el => {
    el.addEventListener('input', updateBudgetPreview);
    el.addEventListener('change', updateBudgetPreview);
  });
}
document.addEventListener('DOMContentLoaded', initUI);
