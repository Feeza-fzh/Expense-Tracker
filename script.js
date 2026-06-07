(function () {
  'use strict';

  // ===== Config =====
  const CATEGORIES = {
    Transport:    { keywords: ['uber','bolt','taxi','bus','fuel','okada','keke','train','flight','cab','lyft','parking','toll'], emoji: '\u{1F697}', color: '#3498db' },
    Food:         { keywords: ['jollof','rice','groceries','restaurant','lunch','dinner','snack','amala','suya','food','chicken','pizza','burger','shawarma','coffee','tea','water','bread','cake','chop','eats'], emoji: '\u{1F354}', color: '#e74c3c' },
    Utilities:    { keywords: ['nepa','electricity','light','water','rent','dstv','wifi','internet','bill','gas','sewage','trash','cable'], emoji: '\u{1F4A1}', color: '#f39c12' },
    'Airtime/Data': { keywords: ['airtime','data','mtn','glo','airtel','9mobile','recharge','mobile','phone','call','bundle','sms'], emoji: '\u{1F4F1}', color: '#2ecc71' },
    Health:       { keywords: ['hospital','pharmacy','drugs','medicine','doctor','clinic','health','dentist','eye','lab','surgery','vaccine','checkup'], emoji: '\u{1F48A}', color: '#9b59b6' },
    Shopping:     { keywords: ['clothes','shoes','market','boutique','supermarket','amazon','shop','bag','dress','shirt','jeans','accessories','cosmetics','perfume','electronics','gadget'], emoji: '\u{1F6CD}', color: '#e91e63' },
    Entertainment: { keywords: ['netflix','cinema','movie','film','football','game','music','party','bet','concert','play','spotify','youtube','subscribe','fun','arcade','sport'], emoji: '\u{1F3AC}', color: '#00bcd4' },
    Others:       { keywords: [], emoji: '\u{1F4E6}', color: '#95a5a6' }
  };

  const CATEGORY_KEYS = Object.keys(CATEGORIES);
  const STORAGE_KEY = 'expenseTracker_data';

  // ===== State =====
  let expenses = [];
  let activeFilter = 'All';
  let sortOrder = 'desc';
  let trendView = 'weekly';
  let pieAnimId = null;
  let barAnimId = null;

  // ===== DOM refs =====
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  const form = $('#expenseForm');
  const nameInput = $('#expenseName');
  const amountInput = $('#expenseAmount');
  const dateInput = $('#expenseDate');
  const catSelect = $('#expenseCategory');
  const nameError = $('#nameError');
  const amountError = $('#amountError');
  const dateError = $('#dateError');
  const totalEl = $('#totalAmount');
  const monthStatEl = $('#thisMonthStat');
  const listEl = $('#expenseList');
  const filterBar = $('#filterBar');
  const sortBtn = $('#sortToggle');
  const pieCanvas = $('#pieChart');
  const barCanvas = $('#barChart');
  const pieLegend = $('#pieLegend');
  const trendToggle = $('#trendToggle');

  // ===== Helpers =====
  function formatNaira(amount) {
    return '\u20A6' + Number(amount).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function detectCategory(name) {
    const lower = name.trim().toLowerCase();
    for (const key of CATEGORY_KEYS) {
      if (key === 'Others') continue;
      if (CATEGORIES[key].keywords.some(kw => lower.includes(kw))) {
        return key;
      }
    }
    return 'Others';
  }

  function getEmoji(cat) {
    return (CATEGORIES[cat] && CATEGORIES[cat].emoji) || CATEGORIES.Others.emoji;
  }

  function getColor(cat) {
    return (CATEGORIES[cat] && CATEGORIES[cat].color) || CATEGORIES.Others.color;
  }

  function isValidDate(str) {
    const parts = str.split('-').map(Number);
    if (parts.length !== 3) return false;
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.getFullYear() === parts[0] && d.getMonth() + 1 === parts[1] && d.getDate() === parts[2];
  }

  // ===== Data Persistence =====
  function loadExpenses() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        expenses = JSON.parse(raw);
        if (!Array.isArray(expenses)) expenses = [];
      }
    } catch {
      expenses = [];
    }
  }

  function saveExpenses() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
    } catch {}
  }

  function getFiltered() {
    if (activeFilter === 'All') return expenses.slice();
    return expenses.filter(e => e.category === activeFilter);
  }

  // ===== Form =====
  function populateCategoryDropdown() {
    catSelect.innerHTML = '<option value="">Auto-detect</option>';
    for (const key of CATEGORY_KEYS) {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = getEmoji(key) + ' ' + key;
      catSelect.appendChild(opt);
    }
  }

  function validateForm(name, amount, date) {
    let valid = true;

    if (!name.trim()) {
      nameError.textContent = 'Please enter an expense name';
      valid = false;
    } else {
      nameError.textContent = '';
    }

    const amt = Number(amount);
    if (amount === '' || amount === null || amount === undefined) {
      amountError.textContent = 'Please enter an amount';
      valid = false;
    } else if (isNaN(amt) || amt <= 0) {
      amountError.textContent = 'Amount must be a positive number';
      valid = false;
    } else if (!Number.isInteger(amt)) {
      amountError.textContent = 'Amount must be a whole number';
      valid = false;
    } else {
      amountError.textContent = '';
    }

    if (!date) {
      dateError.textContent = 'Please select a date';
      valid = false;
    } else if (!isValidDate(date)) {
      dateError.textContent = 'Please enter a valid date';
      valid = false;
    } else {
      dateError.textContent = '';
    }

    return valid;
  }

  function handleSubmit(e) {
    e.preventDefault();

    const name = nameInput.value.trim();
    const amount = amountInput.value.trim();
    const date = dateInput.value;

    if (!validateForm(name, amount, date)) return;

    const amt = Number(amount);
    let category = catSelect.value;
    if (!category) {
      category = detectCategory(name);
    }

    const expense = {
      id: generateId(),
      name: name,
      amount: amt,
      category: category,
      date: date,
      createdAt: Date.now(),
      emoji: getEmoji(category)
    };

    expenses.push(expense);
    saveExpenses();
    refresh();

    nameInput.value = '';
    amountInput.value = '';
    nameInput.focus();
  }

  // Auto-detect on name input
  nameInput.addEventListener('input', function () {
    nameError.textContent = '';
    if (catSelect.value !== '') return;
    const detected = detectCategory(this.value);
    if (this.value.trim() && detected !== 'Others') {
      catSelect.value = detected;
    } else {
      catSelect.value = '';
    }
  });

  amountInput.addEventListener('input', function () {
    amountError.textContent = '';
  });

  dateInput.addEventListener('change', function () {
    dateError.textContent = '';
  });

  // ===== Render =====
  function renderList() {
    const filtered = getFiltered();
    const sorted = filtered.slice().sort((a, b) => {
      const diff = a.date.localeCompare(b.date);
      if (diff !== 0) return sortOrder === 'desc' ? -diff : diff;
      return sortOrder === 'desc' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt;
    });

    if (sorted.length === 0) {
      listEl.innerHTML = '<div class="empty-list">No expenses recorded yet. Start by adding one above.</div>';
      return;
    }

    listEl.innerHTML = '';
    for (const e of sorted) {
      const item = document.createElement('div');
      item.className = 'expense-item';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'expense-name';
      nameSpan.textContent = e.name;

      const amtSpan = document.createElement('span');
      amtSpan.className = 'expense-amount';
      amtSpan.textContent = formatNaira(e.amount);

      const dateSpan = document.createElement('span');
      dateSpan.className = 'expense-date';
      const parts = e.date.split('-');
      const d = new Date(+parts[0], +parts[1] - 1, +parts[2]);
      dateSpan.textContent = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

      const delBtn = document.createElement('button');
      delBtn.className = 'expense-delete';
      delBtn.innerHTML = '\u2716';
      delBtn.setAttribute('aria-label', 'Delete expense');
      delBtn.dataset.id = e.id;

      item.appendChild(nameSpan);
      item.appendChild(amtSpan);
      item.appendChild(dateSpan);
      item.appendChild(delBtn);
      listEl.appendChild(item);
    }
  }

  function updateSummary() {
    const filtered = getFiltered();
    const total = filtered.reduce((sum, e) => sum + e.amount, 0);
    totalEl.textContent = formatNaira(total);

    const now = new Date();
    const monthStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    const monthTotal = expenses
      .filter(e => e.date.startsWith(monthStr))
      .reduce((sum, e) => sum + e.amount, 0);
    monthStatEl.textContent = 'This Month: ' + formatNaira(monthTotal);
  }

  function renderFilterBar() {
    const counts = {};
    expenses.forEach(e => {
      counts[e.category] = (counts[e.category] || 0) + 1;
    });

    filterBar.innerHTML = '';
    const allBtn = document.createElement('button');
    allBtn.className = 'filter-pill' + (activeFilter === 'All' ? ' active' : '');
    allBtn.textContent = 'All';
    allBtn.dataset.category = 'All';
    allBtn.setAttribute('aria-pressed', activeFilter === 'All' ? 'true' : 'false');
    filterBar.appendChild(allBtn);

    for (const key of CATEGORY_KEYS) {
      const count = counts[key] || 0;
      const btn = document.createElement('button');
      btn.className = 'filter-pill' + (activeFilter === key ? ' active' : '');
      btn.textContent = getEmoji(key) + ' ' + key;
      btn.dataset.category = key;
      btn.setAttribute('aria-pressed', activeFilter === key ? 'true' : 'false');
      filterBar.appendChild(btn);
    }
  }

  function refresh() {
    pieCanvas._pieProgress = 0;
    barCanvas._barProgress = 0;
    renderList();
    updateSummary();
    renderFilterBar();
    drawPieChart();
    drawBarChart();
  }

  // ===== Pie / Doughnut Chart =====
  function drawPieChart() {
    if (pieAnimId) {
      cancelAnimationFrame(pieAnimId);
      pieAnimId = null;
    }

    const container = pieCanvas.parentElement;
    const rect = container.getBoundingClientRect();
    const w = rect.width || 300;
    const h = Math.max(w * 0.75, 240);
    const dpr = window.devicePixelRatio || 1;

    pieCanvas.width = w * dpr;
    pieCanvas.height = h * dpr;
    pieCanvas.style.width = w + 'px';
    pieCanvas.style.height = h + 'px';

    const ctx = pieCanvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const filtered = getFiltered();

    if (filtered.length === 0) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Add expenses to see your spending breakdown', w / 2, h / 2);
      updatePieLegend([]);
      return;
    }

    const catTotals = {};
    filtered.forEach(e => {
      catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
    });

    const entries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((s, e) => s + e[1], 0);

    const speed = 0.035;
    pieCanvas._pieProgress = Math.min(pieCanvas._pieProgress + speed, 1);
    const progress = pieCanvas._pieProgress;

    const cx = w / 2;
    const cy = h / 2;
    const outerR = Math.min(w, h) / 2 - 36;
    const innerR = outerR * 0.52;

    ctx.clearRect(0, 0, w, h);

    // Dropshadow
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.06)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR + 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.03)';
    ctx.fill();
    ctx.restore();

    let startAngle = -Math.PI / 2;

    for (const [cat, amount] of entries) {
      const sliceAngle = (amount / total) * Math.PI * 2 * progress;
      const endAngle = startAngle + sliceAngle;
      const color = getColor(cat);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerR, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();

      const midAngle = startAngle + sliceAngle / 2;
      const pct = Math.round((amount / total) * 100);

      if (pct >= 4) {
        const lr = outerR * 0.68;
        const lx = cx + Math.cos(midAngle) * lr;
        const ly = cy + Math.sin(midAngle) * lr;
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(getEmoji(cat) + ' ' + pct + '%', lx, ly);
      }

      startAngle = endAngle;
    }

    // Doughnut hole
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();

    // Center total
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatNaira(total), cx, cy - 8);
    ctx.fillStyle = '#64748b';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('total', cx, cy + 12);

    if (progress < 1) {
      pieAnimId = requestAnimationFrame(drawPieChart);
    } else {
      pieCanvas._pieProgress = 1;
    }

    updatePieLegend(entries);
  }

  function updatePieLegend(entries) {
    if (entries.length === 0) {
      pieLegend.innerHTML = '';
      return;
    }
    const total = entries.reduce((s, e) => s + e[1], 0);
    let html = '';
    for (const [cat, amount] of entries) {
      const pct = Math.round((amount / total) * 100);
      html += '<div class="legend-item">'
        + '<span class="legend-color" style="background:' + getColor(cat) + '"></span>'
        + getEmoji(cat) + ' ' + cat + ' ' + formatNaira(amount) + ' (' + pct + '%)'
        + '</div>';
    }
    pieLegend.innerHTML = html;
  }

  // ===== Bar / Line Chart =====
  function groupWeekly(data) {
    const groups = {};
    for (const e of data) {
      const parts = e.date.split('-').map(Number);
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(d);
      monday.setDate(diff);
      const key = monday.getFullYear() + '-' + String(monday.getMonth() + 1).padStart(2, '0') + '-' + String(monday.getDate()).padStart(2, '0');
      if (!groups[key]) {
        const label = monday.getDate() + ' ' + monday.toLocaleString('en', { month: 'short' });
        groups[key] = { label, total: 0 };
      }
      groups[key].total += e.amount;
    }
    let result = Object.entries(groups).map(([k, v]) => ({ key: k, ...v }));
    result.sort((a, b) => a.key.localeCompare(b.key));
    return result;
  }

  function groupMonthly(data) {
    const groups = {};
    for (const e of data) {
      const key = e.date.slice(0, 7);
      if (!groups[key]) {
        const d = new Date(key + '-01T00:00:00');
        const label = d.toLocaleString('en', { month: 'short' });
        groups[key] = { label, total: 0 };
      }
      groups[key].total += e.amount;
    }
    let result = Object.entries(groups).map(([k, v]) => ({ key: k, ...v }));
    result.sort((a, b) => a.key.localeCompare(b.key));
    return result;
  }

  function niceScale(maxVal) {
    if (maxVal <= 0) return { max: 100, step: 25 };
    const mag = Math.pow(10, Math.floor(Math.log10(maxVal)));
    const residual = maxVal / mag;
    let step;
    if (residual <= 1) step = mag * 0.2;
    else if (residual <= 2) step = mag * 0.5;
    else if (residual <= 5) step = mag * 1;
    else step = mag * 2;
    const max = Math.ceil(maxVal / step) * step;
    return { max: Math.max(max, step), step };
  }

  function drawBarChart() {
    if (barAnimId) {
      cancelAnimationFrame(barAnimId);
      barAnimId = null;
    }

    const container = barCanvas.parentElement;
    const rect = container.getBoundingClientRect();
    const w = rect.width || 300;
    const h = Math.max(w * 0.75, 240);
    const dpr = window.devicePixelRatio || 1;

    barCanvas.width = w * dpr;
    barCanvas.height = h * dpr;
    barCanvas.style.width = w + 'px';
    barCanvas.style.height = h + 'px';

    const ctx = barCanvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const filtered = getFiltered();

    ctx.clearRect(0, 0, w, h);

    if (filtered.length === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Add expenses to see your spending trends', w / 2, h / 2);
      return;
    }

    const groups = trendView === 'weekly' ? groupWeekly(filtered) : groupMonthly(filtered);

    if (groups.length === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Add expenses to see your spending trends', w / 2, h / 2);
      return;
    }

    const padding = { top: 24, right: 16, bottom: 40, left: 58 };
    const chartW = w - padding.left - padding.right;
    const chartH = h - padding.top - padding.bottom;

    const maxVal = Math.max(...groups.map(g => g.total), 1);
    const scale = niceScale(maxVal);

    if (!barCanvas._barProgress) barCanvas._barProgress = 0;
    const speed = 0.04;
    barCanvas._barProgress = Math.min(barCanvas._barProgress + speed, 1);
    const progress = barCanvas._barProgress;

    // Y-axis grid lines and labels
    for (let v = 0; v <= scale.max; v += scale.step) {
      const y = padding.top + chartH - (v / scale.max) * chartH;
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(w - padding.right, y);
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(formatNaira(v), padding.left - 8, y);
    }

    // Y-axis line
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top);
    ctx.lineTo(padding.left, padding.top + chartH);
    ctx.stroke();

    // X-axis line
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top + chartH);
    ctx.lineTo(w - padding.right, padding.top + chartH);
    ctx.stroke();

    // Determine current period
    const now = new Date();
    let currentKey;
    if (trendView === 'weekly') {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      const m = new Date(now);
      m.setDate(diff);
      currentKey = m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0') + '-' + String(m.getDate()).padStart(2, '0');
    } else {
      currentKey = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    }

    // Draw bars
    const barCount = groups.length;
    const totalGap = chartW / barCount;
    const barWidth = Math.min(totalGap * 0.55, 48);
    const barGap = (totalGap - barWidth) / 2;

    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const barH = (g.total / scale.max) * chartH * progress;
      const x = padding.left + i * totalGap + barGap;
      const y = padding.top + chartH - barH;

      const isCurrent = g.key === currentKey;
      const color = isCurrent ? '#059669' : '#6366f1';
      const alpha = isCurrent ? 1 : 0.7;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      roundRect(ctx, x, y, barWidth, barH, [4, 4, 0, 0]);
      ctx.fill();
      ctx.globalAlpha = 1;

      // X-axis label
      ctx.fillStyle = '#64748b';
      ctx.font = '10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(g.label, x + barWidth / 2, padding.top + chartH + 8);

      // Amount label above bar
      if (barH > 20) {
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(formatNaira(g.total), x + barWidth / 2, y - 4);
      }
    }

    if (progress < 1) {
      barAnimId = requestAnimationFrame(drawBarChart);
    } else {
      barCanvas._barProgress = 1;
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    const [tl, tr, br, bl] = r.map(v => Math.min(v, Math.min(w, h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl);
    ctx.quadraticCurveTo(x, y, x + tl, y);
    ctx.closePath();
  }

  // ===== Event Listeners =====
  form.addEventListener('submit', handleSubmit);

  // Delete delegation
  listEl.addEventListener('click', function (e) {
    const btn = e.target.closest('.expense-delete');
    if (!btn) return;
    const id = btn.dataset.id;
    expenses = expenses.filter(e => e.id !== id);
    saveExpenses();
    refresh();
  });

  // Filter delegation
  filterBar.addEventListener('click', function (e) {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;

    const cat = pill.dataset.category;
    if (cat === activeFilter) return;

    activeFilter = cat;
    $$('.filter-pill').forEach(p => {
      p.classList.remove('active');
      p.setAttribute('aria-pressed', 'false');
    });
    pill.classList.add('active');
    pill.setAttribute('aria-pressed', 'true');
    refresh();
  });

  // Sort toggle
  sortBtn.addEventListener('click', function () {
    sortOrder = sortOrder === 'desc' ? 'asc' : 'desc';
    this.innerHTML = sortOrder === 'desc' ? 'Newest First \u2193' : 'Oldest First \u2191';
    renderList();
  });

  // Trend toggle
  trendToggle.addEventListener('click', function (e) {
    const btn = e.target.closest('.toggle-btn');
    if (!btn) return;
    const view = btn.dataset.view;
    if (view === trendView) return;

    trendView = view;
    $$('.toggle-btn').forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');

    barCanvas._barProgress = 0;
    drawBarChart();
  });

  // Resize handler
  let resizeTimeout;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(function () {
      drawPieChart();
      drawBarChart();
    }, 200);
  });

  // ===== Init =====
  function init() {
    loadExpenses();
    populateCategoryDropdown();
    dateInput.value = todayStr();

    // Re-detect when category override changes back to auto
    catSelect.addEventListener('change', function () {
      if (this.value !== '') return;
      const detected = detectCategory(nameInput.value);
      if (nameInput.value.trim() && detected !== 'Others') {
        this.value = detected;
      }
    });

    refresh();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
