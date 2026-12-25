// State Council holiday notices, reproduced as inclusive local calendar dates.
// Use UTC day numbers for arithmetic so the device's DST cannot skip a day.
const workCalendar = (() => {
  const DAY = 86400000;
  const iso = day => new Date(day * DAY).toISOString().slice(0, 10);
  function parse(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return NaN;
    const day = Date.parse(value + 'T00:00:00Z') / DAY;
    return Number.isFinite(day) && iso(day) === value ? day : NaN;
  }

  const schedules = {
    2025: {
      off: ['01-01', '01-28/02-04', '04-04/04-06', '05-01/05-05', '05-31/06-02', '10-01/10-08'],
      work: ['01-26', '02-08', '04-27', '09-28', '10-11']
    },
    2026: {
      off: ['01-01/01-03', '02-15/02-23', '04-04/04-06', '05-01/05-05', '06-19/06-21', '09-25/09-27', '10-01/10-07'],
      work: ['01-04', '02-14', '02-28', '05-09', '09-20', '10-10']
    },
    2027: {
      off: ['01-01/01-03', '02-05/02-13', '04-03/04-05', '05-01/05-05', '06-09', '09-15', '10-01/10-07'],
      work: ['01-31', '02-14', '05-08', '09-26', '10-09']
    }
  };

  function create(preset, custom) {
    const overrides = new Map();
    const years = Object.keys(schedules).filter(year => preset === 'all' || preset === year);
    for (const year of years) {
      const {off, work} = schedules[year];
      const day = date => parse(`${year}-${date}`);
      for (const range of off) {
        const [start, end = start] = range.split('/');
        const last = day(end);
        for (let d = day(start); d <= last; d++) overrides.set(d, false);
      }
      for (const date of work) overrides.set(day(date), true);
    }
    const lines = custom.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const value = lines[i].trim();
      if (!value) continue;
      const work = value.startsWith('+');
      const day = parse(work ? value.slice(1) : value);
      if (!Number.isFinite(day)) return {invalidLine: i + 1};
      overrides.set(day, work);
    }

    function classify(day) {
      const weekday = new Date(day * DAY).getUTCDay();
      const weekend = weekday === 0 || weekday === 6;
      if (overrides.get(day) === true) return weekend ? 'makeup' : 'work';
      if (weekend) return 'weekend';
      return overrides.get(day) === false ? 'holiday' : 'work';
    }

    function note(first, last) {
      const customNote = custom.trim() ? '，已应用自定义日期' : '';
      if (!years.length) return `按周一至周五上班${customNote}。`;
      const title = years.length === 1 ? years[0] : `${years[0]}–${years[years.length - 1]}`;
      const partial = first <= last &&
        (first < parse(`${years[0]}-01-01`) || last > parse(`${years[years.length - 1]}-12-31`));
      return `采用 ${title} 年中国放假调休安排${customNote}。` +
        (partial ? '注意：超出所选年份的日期只按周末和自定义日期处理。' : '');
    }
    return {classify, note};
  }

  function between(start, end, calendar) {
    const totals = {work: 0, makeup: 0, weekend: 0, holiday: 0};
    for (let day = start; day < end; day++) totals[calendar.classify(day)]++;
    return {...totals, days: totals.work + totals.makeup, note: calendar.note(start, end - 1)};
  }

  function shift(start, count, direction, calendar) {
    const min = parse('0001-01-01');
    const max = parse('9999-12-31');
    for (let day = start; day >= min && day <= max; day += direction) {
      const type = calendar.classify(day);
      if ((type === 'work' || type === 'makeup') && --count === 0) {
        return {date: iso(day), note: calendar.note(Math.min(day, start), Math.max(day, start))};
      }
    }
    return null;
  }
  return {parse, iso, create, between, shift};
})();

const byId = id => document.getElementById(id);
const panel = mode => byId('mode-' + mode);
const suffix = mode => mode[0].toUpperCase() + mode.slice(1);

function invalidate(mode) {
  byId('result' + suffix(mode)).classList.remove('show');
  panel(mode).querySelector('.error').textContent = '';
  panel(mode).querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
}

function invalid(mode, field, message) {
  panel(mode).querySelector('.error').textContent = message;
  field.setAttribute('aria-invalid', 'true');
  field.focus();
}

function switchMode(mode) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.toggle('active', el === panel(mode)));
  document.querySelectorAll('.tab-btn').forEach(el => {
    const active = el.getAttribute('aria-controls') === panel(mode).id;
    el.classList.toggle('active', active);
    el.setAttribute('aria-pressed', String(active));
  });
}

function loadHolidays(mode, preset) {
  invalidate(mode);
  panel(mode).querySelectorAll('.preset-btn').forEach(el => {
    el.setAttribute('aria-pressed', String(el.dataset.preset === preset));
  });
}

function setQuickDate(mode, type) {
  invalidate(mode);
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const first = month => Date.UTC(y, month, 1) / 86400000;
  const today = first(m) + now.getDate() - 1;
  const monday = today - (now.getDay() + 6) % 7;
  const quarter = Math.floor(m / 3) * 3;
  const dates = {
    week: [monday, monday + 7], month: [first(m), first(m + 1)],
    quarter: [first(quarter), first(quarter + 3)], year: [first(0), first(12)],
    today: [today], 'next-week': [monday + 7], 'last-week': [monday - 7],
    'next-month': [first(m + 1)], 'last-month': [first(m - 1)]
  };
  const [start, end] = dates[type];
  byId(mode === 'between' ? 'startDate' : mode + 'StartDate').value = workCalendar.iso(start);
  if (mode === 'between') byId('endDate').value = workCalendar.iso(end);
}

function calculate(mode) {
  invalidate(mode);
  const key = suffix(mode);
  const interval = mode === 'between';
  const startField = byId(interval ? 'startDate' : mode + 'StartDate');
  const start = workCalendar.parse(startField.value);
  if (!Number.isFinite(start)) return invalid(mode, startField, '请选择有效的开始日期。');
  const custom = byId('holidays' + key);
  const preset = panel(mode).querySelector('.preset-btn[aria-pressed="true"]').dataset.preset;
  const calendar = workCalendar.create(preset, custom.value);
  if (calendar.invalidLine) {
    return invalid(mode, custom, `第 ${calendar.invalidLine} 行日期无效，请填写 YYYY-MM-DD 或 +YYYY-MM-DD。`);
  }
  let result;
  if (interval) {
    const end = workCalendar.parse(byId('endDate').value);
    if (!Number.isFinite(end) || end < start) return invalid(mode, byId('endDate'), '结束日期应等于或晚于开始日期。');
    if (end - start > 36600) return invalid(mode, byId('endDate'), '一次最多计算 36,600 个日历日，请缩短区间。');
    result = workCalendar.between(start, end, calendar);
    byId('betweenDays').textContent = result.days;
    byId('totalDays').textContent = end - start;
    byId('weekendDays').textContent = result.weekend;
    byId('holidayDays').textContent = result.holiday;
    byId('makeupDays').textContent = result.makeup;
  } else {
    const field = byId(mode + 'Days');
    if (!/^\d+$/.test(field.value) || !field.validity.valid || Number(field.value) < 1) {
      return invalid(mode, field, '请输入 1 到 9,999 之间的整数。');
    }
    result = workCalendar.shift(start, Number(field.value), mode === 'add' ? 1 : -1, calendar);
    if (!result) return invalid(mode, field, '目标日期超出 0001–9999 年的范围。');
    byId(mode + 'ResultDate').textContent = result.date;
    byId(mode + 'StartDisplay').textContent = startField.value;
    byId(mode + 'DaysDisplay').textContent = Number(field.value);
  }
  byId('rule' + key).textContent = result.note;
  byId('result' + key).classList.add('show');
}

function resetMode(mode) {
  panel(mode).querySelectorAll('input, textarea').forEach(field => { field.value = field.defaultValue; });
  loadHolidays(mode, 'all');
}

let toastTimer;
async function copyResult(el) {
  const ok = await copyToolText(el.textContent.trim());
  const toast = byId('toast');
  toast.textContent = ok ? '已复制结果' : '复制失败，请手动选择结果复制';
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
}

for (const mode of ['between', 'add', 'sub']) {
  const tab = panel(mode);
  tab.addEventListener('input', () => invalidate(mode));
  tab.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.tagName === 'INPUT') calculate(mode);
  });
  tab.querySelector('.btn-primary').addEventListener('click', () => calculate(mode));
  tab.querySelector('.btn-danger').addEventListener('click', () => resetMode(mode));
  tab.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => loadHolidays(mode, btn.dataset.preset));
  });
  tab.querySelectorAll('.result-number,.copy-btn').forEach(btn => {
    btn.addEventListener('click', () => copyResult(tab.querySelector('.result-number')));
  });
  setQuickDate(mode, mode === 'between' ? 'month' : 'today');
}
