/* storage.js — 进度与记录(localStorage)
 * 采用 Leitner 间隔重复:答对升箱、间隔变长;答错回到第1箱。
 */

const STORE_KEY = 'riichi_trainer_v1';
const BOX_INTERVALS = [0, 1, 2, 4, 7, 15]; // 各箱对应的复习间隔(天)
const DAILY_GOAL_DEFAULT = 8;              // 每日题量(5~10)

function todayStr(d = new Date()) {
  // 用本地日期 YYYY-MM-DD
  const z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

function addDays(dateStr, days) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return todayStr(d);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignore */ }
  return {
    cards: {},          // id -> {box, due, seen, correct, lastResult}
    daily: {},          // 'YYYY-MM-DD' -> {goal, ids:[], done:[], correct}
    history: [],        // [{ts, id, type, correct}]
    settings: { dailyGoal: DAILY_GOAL_DEFAULT },
    streak: { count: 0, last: null },
  };
}

function saveState(state) {
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

const Store = {
  state: loadState(),

  save() { saveState(this.state); },

  get settings() { return this.state.settings; },

  setDailyGoal(n) {
    this.state.settings.dailyGoal = Math.max(1, Math.min(30, n | 0));
    this.save();
  },

  card(id) {
    if (!this.state.cards[id]) {
      this.state.cards[id] = { box: 0, due: todayStr(), seen: 0, correct: 0, lastResult: null };
    }
    return this.state.cards[id];
  },

  /** 生成 / 取回今天的题目集合 */
  getDailySet(allQuestions) {
    const today = todayStr();
    let day = this.state.daily[today];
    if (day && day.ids && day.ids.length) return day;

    const goal = this.state.settings.dailyGoal;
    const byId = Object.fromEntries(allQuestions.map(q => [q.id, q]));

    // 1) 到期复习的题(due <= today),按到期日排序
    const due = allQuestions
      .filter(q => { const c = this.state.cards[q.id]; return c && c.due <= today; })
      .sort((a, b) => this.card(a.id).due.localeCompare(this.card(b.id).due));

    // 2) 从未做过的新题
    const fresh = allQuestions.filter(q => !this.state.cards[q.id]);

    let pick = [];
    for (const q of due) { if (pick.length >= goal) break; pick.push(q.id); }
    for (const q of fresh) { if (pick.length >= goal) break; pick.push(q.id); }

    // 题量不足时,补入最早到期的旧题以凑满每日目标
    if (pick.length < goal) {
      const rest = allQuestions
        .filter(q => !pick.includes(q.id))
        .sort((a, b) => this.card(a.id).due.localeCompare(this.card(b.id).due));
      for (const q of rest) { if (pick.length >= goal) break; pick.push(q.id); }
    }

    day = { goal, ids: pick, done: [], correct: 0 };
    this.state.daily[today] = day;
    this.save();
    return day;
  },

  /** 记录一次作答 */
  record(question, isCorrect) {
    const c = this.card(question.id);
    c.seen += 1;
    if (isCorrect) {
      c.correct += 1;
      c.box = Math.min(c.box + 1, BOX_INTERVALS.length - 1);
    } else {
      c.box = 1;
    }
    c.lastResult = isCorrect ? 'correct' : 'wrong';
    c.due = addDays(todayStr(), BOX_INTERVALS[c.box]);

    // 今日进度
    const today = todayStr();
    const day = this.state.daily[today];
    if (day && !day.done.includes(question.id)) {
      day.done.push(question.id);
      if (isCorrect) day.correct += 1;
    }

    // 历史
    this.state.history.unshift({
      ts: Date.now(), id: question.id, type: question.type, correct: isCorrect,
    });
    if (this.state.history.length > 500) this.state.history.length = 500;

    this.save();
  },

  /** 当日全部完成后更新连续打卡 */
  updateStreakIfFinished() {
    const today = todayStr();
    const day = this.state.daily[today];
    if (!day || day.done.length < day.ids.length) return;
    const s = this.state.streak;
    if (s.last === today) return;
    s.count = (s.last === addDays(today, -1)) ? s.count + 1 : 1;
    s.last = today;
    this.save();
  },

  /** 总体统计 */
  stats() {
    const h = this.state.history;
    const total = h.length;
    const correct = h.filter(x => x.correct).length;
    const byType = {};
    for (const x of h) {
      byType[x.type] = byType[x.type] || { total: 0, correct: 0 };
      byType[x.type].total += 1;
      if (x.correct) byType[x.type].correct += 1;
    }
    return {
      total, correct,
      acc: total ? Math.round((correct / total) * 100) : 0,
      byType,
      streak: this.state.streak.count,
    };
  },

  resetAll() {
    this.state = {
      cards: {}, daily: {}, history: [],
      settings: { dailyGoal: this.state.settings.dailyGoal },
      streak: { count: 0, last: null },
    };
    this.save();
  },
};

window.Store = Store;
window.todayStr = todayStr;
