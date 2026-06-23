/* app.js — 主流程 */

const App = {
  session: null, // {ids:[], idx, results:{}}

  init() {
    this.bindNav();
    this.renderHome();
    this.show('home');
  },

  bindNav() {
    document.querySelectorAll('[data-nav]').forEach(el => {
      el.addEventListener('click', () => {
        const v = el.getAttribute('data-nav');
        if (v === 'home') this.renderHome();
        if (v === 'stats') this.renderStats();
        if (v === 'settings') this.renderSettings();
        this.show(v);
      });
    });
  },

  show(view) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById('view-' + view).classList.add('active');
    document.querySelectorAll('[data-nav]').forEach(el => {
      el.classList.toggle('active', el.getAttribute('data-nav') === view);
    });
    window.scrollTo(0, 0);
  },

  byId(id) { return QUESTIONS.find(q => q.id === id); },

  /** 难度星级 HTML (满分 5 星) */
  renderStars(d) {
    const n = Math.max(1, Math.min(5, d || 1));
    const labels = { 1: '入门', 2: '简单', 3: '中等', 4: '较难', 5: '困难' };
    let s = '';
    for (let i = 1; i <= 5; i++) s += `<span class="star ${i <= n ? 'on' : ''}">★</span>`;
    return `<div class="difficulty"><span class="diff-lbl">难度</span>${s}` +
      `<span class="diff-name">${labels[n]}</span></div>`;
  },

  /* ---------------- 首页 ---------------- */
  renderHome() {
    const day = Store.getDailySet(QUESTIONS);
    const done = day.done.length;
    const total = day.ids.length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const st = Store.stats();
    const finished = done >= total;

    const el = document.getElementById('view-home');
    el.innerHTML = `
      <div class="hero">
        <div class="hero-title">立直麻将 · 每日特训</div>
        <div class="hero-sub">${todayStr()}　连续打卡 <b>${st.streak}</b> 天</div>
      </div>

      <div class="card daily-card">
        <div class="daily-head">
          <span>今日进度</span>
          <span class="daily-count">${done} / ${total}</span>
        </div>
        <div class="progress"><div class="progress-bar" style="width:${pct}%"></div></div>
        <button class="btn btn-primary btn-lg" id="start-btn">
          ${finished ? '✓ 今日已完成 · 再练一遍' : (done > 0 ? '继续今日练习' : '开始今日练习')}
        </button>
      </div>

      <div class="mode-grid">
        <div class="card mode-card" data-mode="score">
          <div class="mode-icon">🀄️</div>
          <div class="mode-name">算番算点</div>
          <div class="mode-desc">数役 · 计番 · 算符 · 求点</div>
        </div>
        <div class="card mode-card" data-mode="efficiency">
          <div class="mode-icon">🎴</div>
          <div class="mode-name">排效率 · 何切</div>
          <div class="mode-desc">受入最大 · 选择何切</div>
        </div>
      </div>

      <div class="stat-row">
        <div class="card stat-box"><div class="stat-num">${st.total}</div><div class="stat-lbl">累计答题</div></div>
        <div class="card stat-box"><div class="stat-num">${st.acc}%</div><div class="stat-lbl">总正确率</div></div>
        <div class="card stat-box"><div class="stat-num">${st.streak}</div><div class="stat-lbl">连续天数</div></div>
      </div>
    `;

    document.getElementById('start-btn').onclick = () => this.startSession(day.ids);
    el.querySelectorAll('.mode-card').forEach(c => {
      c.onclick = () => {
        const mode = c.getAttribute('data-mode');
        const pool = QUESTIONS.filter(q => q.type === mode).map(q => q.id);
        const ids = this.sample(pool, 12);
        this.startSession(ids);
      };
    });
  },

  /** 从题池中随机抽取至多 n 道(题库很大时避免一次刷上千题) */
  sample(pool, n) {
    const a = [...pool];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a.slice(0, Math.min(n, a.length));
  },

  /* ---------------- 答题流程 ---------------- */
  startSession(ids) {
    if (!ids.length) return;
    this.session = { ids: [...ids], idx: 0, results: {} };
    this.show('quiz');
    this.renderQuestion();
  },

  renderQuestion() {
    const s = this.session;
    const q = this.byId(s.ids[s.idx]);
    const el = document.getElementById('view-quiz');

    // 打乱选项,保持"正确值"判定
    const correctVal = q.choices[q.answer];
    const order = q.choices.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    s.currentOrder = order;
    s.currentCorrectVal = correctVal;

    const typeLabel = q.type === 'score' ? '算番算点' : '排效率·何切';
    const handHtml = Tiles.renderHand(Tiles.parseHand(q.hand));
    const winHtml = q.winTile
      ? `<div class="wintile"><span class="wintile-lbl">${q.type === 'score' ? '和了牌' : ''}</span>${q.winTile ? Tiles.renderTile(q.winTile, { highlight: true }) : ''}</div>`
      : '';

    const condHtml = q.conditions
      ? `<div class="conditions">${q.conditions.map(c => `<span class="cond">${c}</span>`).join('')}</div>`
      : '';

    const choicesHtml = order.map(i => {
      const val = q.choices[i];
      const inner = q.type === 'efficiency'
        ? Tiles.renderTile(val, { selectable: true })
        : `<span class="choice-text">${val}</span>`;
      return `<button class="choice" data-val="${val}">${inner}</button>`;
    }).join('');

    el.innerHTML = `
      <div class="quiz-top">
        <button class="link-btn" id="quit-btn">← 退出</button>
        <span class="quiz-type">${typeLabel}</span>
        <span class="quiz-progress">${s.idx + 1} / ${s.ids.length}</span>
      </div>
      <div class="progress slim"><div class="progress-bar" style="width:${(s.idx) / s.ids.length * 100}%"></div></div>

      <div class="card question-card">
        <div class="q-title">${q.title || ''}</div>
        ${this.renderStars(q.difficulty)}
        ${condHtml}
        <div class="hand-wrap">${handHtml}${winHtml}</div>
        <div class="q-prompt">${q.prompt}</div>
        <div class="choices ${q.type === 'efficiency' ? 'choices-tiles' : ''}">${choicesHtml}</div>
      </div>

      <div id="explain-slot"></div>
    `;

    document.getElementById('quit-btn').onclick = () => { this.renderHome(); this.show('home'); };
    el.querySelectorAll('.choice').forEach(btn => {
      btn.onclick = () => this.answer(btn.getAttribute('data-val'));
    });
  },

  answer(val) {
    const s = this.session;
    if (s.answered) return;
    s.answered = true;
    const q = this.byId(s.ids[s.idx]);
    const isCorrect = val === s.currentCorrectVal;
    s.results[q.id] = isCorrect;

    Store.record(q, isCorrect);

    // 标记选项
    const el = document.getElementById('view-quiz');
    el.querySelectorAll('.choice').forEach(btn => {
      btn.classList.add('disabled');
      const v = btn.getAttribute('data-val');
      if (v === s.currentCorrectVal) btn.classList.add('right');
      else if (v === val) btn.classList.add('wrong');
    });

    // 解析
    const verdict = isCorrect
      ? '<span class="verdict ok">✓ 回答正确</span>'
      : `<span class="verdict no">✗ 回答错误,正确为 ${this.fmtAnswer(q)}</span>`;
    const last = s.idx === s.ids.length - 1;
    document.getElementById('explain-slot').innerHTML = `
      <div class="card explain-card">
        ${verdict}
        <div class="explain-title">详细解析</div>
        <pre class="explain-body">${this.escape(q.explanation)}</pre>
        <button class="btn btn-primary btn-lg" id="next-btn">${last ? '查看本组结果' : '下一题 →'}</button>
      </div>
    `;
    document.getElementById('explain-slot').scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('next-btn').onclick = () => this.next();
  },

  fmtAnswer(q) {
    const v = q.choices[q.answer];
    return q.type === 'efficiency' ? Tiles.tileName(v) : v;
  },

  next() {
    const s = this.session;
    s.answered = false;
    if (s.idx < s.ids.length - 1) {
      s.idx += 1;
      this.renderQuestion();
    } else {
      Store.updateStreakIfFinished();
      this.renderSummary();
    }
  },

  renderSummary() {
    const s = this.session;
    const ids = s.ids;
    const correct = ids.filter(id => s.results[id]).length;
    const total = ids.length;
    const pct = Math.round((correct / total) * 100);
    const el = document.getElementById('view-quiz');
    el.innerHTML = `
      <div class="card summary-card">
        <div class="summary-emoji">${pct === 100 ? '🎉' : pct >= 60 ? '👍' : '💪'}</div>
        <div class="summary-score">${correct} / ${total}</div>
        <div class="summary-pct">正确率 ${pct}%</div>
        <div class="summary-list">
          ${ids.map((id, i) => {
            const q = this.byId(id);
            const ok = s.results[id];
            const d = Math.max(1, Math.min(5, q.difficulty || 1));
            return `<div class="summary-item ${ok ? 'ok' : 'no'}">
              <span>${i + 1}. ${q.title || q.id} <span class="mini-stars">${'★'.repeat(d)}</span></span>
              <span>${ok ? '✓' : '✗'}</span></div>`;
          }).join('')}
        </div>
        <button class="btn btn-primary btn-lg" id="back-home">返回首页</button>
        <button class="btn btn-ghost" id="redo">重做错题</button>
      </div>
    `;
    document.getElementById('back-home').onclick = () => { this.renderHome(); this.show('home'); };
    const wrong = ids.filter(id => !s.results[id]);
    const redo = document.getElementById('redo');
    if (wrong.length) redo.onclick = () => this.startSession(wrong);
    else redo.style.display = 'none';
  },

  /* ---------------- 统计 ---------------- */
  renderStats() {
    const st = Store.stats();
    const el = document.getElementById('view-stats');
    const t = st.byType;
    const typeCard = (key, name) => {
      const d = t[key] || { total: 0, correct: 0 };
      const acc = d.total ? Math.round(d.correct / d.total * 100) : 0;
      return `<div class="card stat-box"><div class="stat-num">${acc}%</div>
        <div class="stat-lbl">${name}<br>${d.correct}/${d.total}</div></div>`;
    };
    const hist = Store.state.history.slice(0, 30);
    const histHtml = hist.length ? hist.map(h => {
      const q = this.byId(h.id);
      const time = new Date(h.ts);
      const z = n => String(n).padStart(2, '0');
      const ts = `${z(time.getMonth() + 1)}-${z(time.getDate())} ${z(time.getHours())}:${z(time.getMinutes())}`;
      return `<div class="hist-row ${h.correct ? 'ok' : 'no'}">
        <span class="hist-mark">${h.correct ? '✓' : '✗'}</span>
        <span class="hist-name">${q ? (q.title || q.id) : h.id}</span>
        <span class="hist-time">${ts}</span></div>`;
    }).join('') : '<div class="empty">还没有答题记录,去首页开始练习吧。</div>';

    el.innerHTML = `
      <h2 class="page-title">学习统计</h2>
      <div class="stat-row">
        <div class="card stat-box"><div class="stat-num">${st.total}</div><div class="stat-lbl">累计答题</div></div>
        <div class="card stat-box"><div class="stat-num">${st.acc}%</div><div class="stat-lbl">总正确率</div></div>
        <div class="card stat-box"><div class="stat-num">${st.streak}</div><div class="stat-lbl">连续天数</div></div>
      </div>
      <div class="stat-row">
        ${typeCard('score', '算番算点')}
        ${typeCard('efficiency', '排效率·何切')}
      </div>
      <h3 class="page-subtitle">最近答题</h3>
      <div class="card hist-list">${histHtml}</div>
    `;
  },

  /* ---------------- 设置 ---------------- */
  renderSettings() {
    const el = document.getElementById('view-settings');
    const goal = Store.settings.dailyGoal;
    el.innerHTML = `
      <h2 class="page-title">设置</h2>
      <div class="card setting-card">
        <label class="setting-label">每日题量</label>
        <div class="goal-picker">
          ${[5, 6, 7, 8, 9, 10].map(n =>
            `<button class="goal-btn ${n === goal ? 'active' : ''}" data-goal="${n}">${n}</button>`).join('')}
        </div>
        <p class="setting-hint">明日生效;若想立即重新生成今天的题目,可在下方重置后再进入首页。</p>
      </div>
      <div class="card setting-card">
        <label class="setting-label">数据</label>
        <button class="btn btn-danger" id="reset-btn">清除全部记录</button>
        <p class="setting-hint">将删除所有答题历史、进度与连续打卡(不可恢复)。</p>
      </div>
      <div class="card setting-card about">
        <label class="setting-label">关于</label>
        <p class="setting-hint">立直麻将特训 · 本地存储,数据仅保存在你的浏览器中。
        题库可在 js/questions.js 中继续扩充。</p>
      </div>
    `;
    el.querySelectorAll('.goal-btn').forEach(b => {
      b.onclick = () => {
        Store.setDailyGoal(parseInt(b.getAttribute('data-goal'), 10));
        this.renderSettings();
      };
    });
    document.getElementById('reset-btn').onclick = () => {
      if (confirm('确定清除全部记录?此操作不可恢复。')) {
        Store.resetAll();
        alert('已清除。');
        this.renderHome();
        this.show('home');
      }
    };
  },

  escape(s) {
    return String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  },
};

window.addEventListener('DOMContentLoaded', () => App.init());
