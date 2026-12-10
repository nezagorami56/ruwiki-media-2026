import {mountReportChart} from './chart.js';
const reportPreferences=(()=>{
 const key='ruwiki-media-2026-preferences';let snapshot=null;
 try{snapshot=JSON.parse(localStorage.getItem(key)||'null');}catch{}
 return {get snapshot(){return snapshot;},save(value){snapshot=value;try{localStorage.setItem(key,JSON.stringify(value));}catch{}return Promise.resolve();}};
})();


    const MediaReportModel = (() => {
  const ids = ['ozon', 'wb', 'avito', 'dzen', 'urbanads'];
  const names = {ozon: 'Ozon', wb: 'Wildberries', avito: 'Авито', dzen: 'Дзен', urbanads: 'UrbanAds'};
  const months = ['', 'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const shortMonths = ['', 'Янв.', 'Фев.', 'Март', 'Апр.', 'Май', 'Июнь', 'Июль', 'Авг.', 'Сент.', 'Окт.', 'Нояб.', 'Дек. 1–9'];
  const version = 'ruwiki-media-2026-20261210';
  const metrics = {
    impressions: {label: 'Показы', field: 'impressions', title: 'Показы по месяцам', axis: 'Показы, шт.', format: {style: 'decimal', maximumFractionDigits: 0}},
    clicks: {label: 'Клики', field: 'clicks', title: 'Клики по месяцам', axis: 'Клики, шт.', format: {style: 'decimal', maximumFractionDigits: 0}},
    spend: {label: 'Расходы', field: 'spend_rub', title: 'Расходы по месяцам', axis: 'Расходы, ₽', format: {style: 'currency', currency: 'RUB', minimumFractionDigits: 2, maximumFractionDigits: 2}}
  };
  function normalizeState(saved) {
    const compatible = saved && saved.version === version;
    const validMonth = n => Number.isInteger(n) && n >= 1 && n <= 12;
    const from = compatible && validMonth(saved.from) ? saved.from : 1;
    const to = compatible && validMonth(saved.to) ? saved.to : 12;
    const platforms = compatible && Array.isArray(saved.platforms)
      ? ids.filter(id => saved.platforms.includes(id)) : [...ids];
    const metric = compatible && Object.hasOwn(metrics, saved.metric) ? saved.metric : 'impressions';
    return {version, from: Math.min(from, to), to: Math.max(from, to), platforms, metric};
  }
  function aggregate(rows) {
    if (!rows.length) return {count: 0, impressions: null, clicks: null, kopeks: null, ctr: null, cpc: null, cpm: null};
    const totals = rows.reduce((a, r) => ({count: a.count + 1, impressions: a.impressions + r.impressions, clicks: a.clicks + r.clicks, kopeks: a.kopeks + r.kopeks}), {count: 0, impressions: 0, clicks: 0, kopeks: 0});
    return {...totals, ctr: totals.impressions ? totals.clicks / totals.impressions : null,
      cpc: totals.clicks ? totals.kopeks / 100 / totals.clicks : null,
      cpm: totals.impressions ? totals.kopeks / 100 / totals.impressions * 1000 : null};
  }
  function derive(data, rawState) {
    const state = normalizeState(rawState);
    const rows = data.facts.filter(r => r.month >= state.from && r.month <= state.to && state.platforms.includes(r.platform));
    const selectedMonths = Array.from({length: state.to - state.from + 1}, (_, i) => i + state.from);
    const warnings = [];
    const selected = p => state.platforms.includes(p);
    if (!state.platforms.length) warnings.push('Выберите хотя бы одну площадку.');
    if (selected('wb') && selectedMonths.includes(11)) warnings.push('Wildberries · ноябрь: нет данных за 1 и 23–30 ноября; учтены только 2–22-е.');
    if (selected('wb') && selectedMonths.includes(12)) warnings.push('Wildberries · декабрь: отчёт за 1–9 декабря отсутствует.');
    if (selected('ozon') && selectedMonths.includes(1)) warnings.push('Ozon · январь: расход предварительный; расхождение с итогом источника 9 000,24 ₽.');
    if (state.platforms.length && selectedMonths.includes(12)) warnings.push('Декабрь · срез по 9 декабря; 10–31 декабря ещё не закрыты.');
    const costBasisUnverified = selected('avito') || selected('dzen') || (selected('ozon') && selectedMonths.some(m => m >= 7 && m <= 10));
    if (costBasisUnverified) warnings.push('Расходы · исходная база; НДС и комиссии по части выбранных источников требуют сверки.');
    const monthly = selectedMonths.map(month => {
      const reported = rows.filter(r => r.month === month);
      return {month, label: shortMonths[month] + (month === 11 && selected('wb') ? ' *' : ''),
        ...aggregate(reported), missing: state.platforms.filter(p => !reported.some(r => r.platform === p))};
    });
    const perPlatform = state.platforms.map(platform => {
      const records = rows.filter(r => r.platform === platform);
      return {platform, name: names[platform], ...aggregate(records), records,
        missing: selectedMonths.filter(m => !records.some(r => r.month === m))};
    });
    const periodLabel = state.from === state.to ? `${months[state.from]} 2026` : `${months[state.from]} — ${months[state.to].toLocaleLowerCase('ru-RU')} 2026`;
    return {state, rows, monthly, perPlatform, warnings, costBasisUnverified, periodLabel, totals: aggregate(rows)};
  }
  function metricValue(row, metric) {
    if (!row) return null;
    if (metric === 'spend') return row.kopeks === null ? null : row.kopeks / 100;
    return row[metric] ?? null;
  }
  function buildChartConfig(data, rawState) {
    const view = derive(data, rawState);
    const metric = metrics[view.state.metric];
    const config = {
      id: 'ruwiki-media-monthly-2026', title: metric.title,
      description: `${view.periodLabel}. Сумма доступных данных выбранных площадок. ${view.state.metric === 'spend' ? 'Расходы в исходной базе НДС и комиссий. ' : ''}${view.warnings.filter(s => s.startsWith('Wildberries') || s.startsWith('Декабрь') || (view.state.metric === 'spend' && (s.startsWith('Ozon') || s.startsWith('Расходы')))).join(' ')}`,
      height: 300,
      spec: {type: 'bar', x: 'month', y: metric.field, xLabel: 'Месяц 2026', yLabel: metric.axis,
        startAtZero: true, sortOrder: 'original', valueFormat: {...metric.format},
        colors: {[metric.field]: 'var(--chart-1)', Ozon: 'var(--chart-1)', Wildberries: 'var(--chart-2)', 'Авито': 'var(--chart-3)', 'Дзен': 'var(--chart-4)', UrbanAds: 'var(--chart-5)'}},
      columns: ['month', metric.field], rows: view.state.platforms.length ? view.monthly.map(m => [m.label, metricValue(m, view.state.metric)]) : []
    };
    if (view.state.platforms.length > 1) {
      config.breakdowns = [{label: 'Площадки', series: 'platform', compare: true,
        columns: ['month', 'platform', metric.field],
        rows: view.monthly.flatMap(m => view.state.platforms.map(p => [m.label, names[p], metricValue(view.rows.find(r => r.month === m.month && r.platform === p), view.state.metric)]))}];
    }
    return config;
  }
  return {ids, names, months, metrics, version, normalizeState, aggregate, derive, metricValue, buildChartConfig};
})();

    const root = document.getElementById('ruwiki-media-report-2026');
    const data = JSON.parse(root.querySelector('[data-media-facts]').textContent);
    const node = suffix => root.querySelector('#media-' + suffix + '-2026');
    const monthFrom = node('month-from'), monthTo = node('month-to');
    const allPlatforms = node('all-platforms');
    const platformInputs = Array.from(root.querySelectorAll('input[data-platform]'));
    const metricButtons = Array.from(root.querySelectorAll('button[data-metric]'));
    const details = node('platform-details');
    const intFormat = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 0});
    const rubFormat = new Intl.NumberFormat('ru-RU', {minimumFractionDigits: 2, maximumFractionDigits: 2});
    const pctFormat = new Intl.NumberFormat('ru-RU', {style: 'percent', minimumFractionDigits: 3, maximumFractionDigits: 3});
    const integer = n => n === null ? '—' : intFormat.format(n);
    const rubles = n => n === null ? '—' : rubFormat.format(n) + ' ₽';
    const percent = n => n === null ? '—' : pctFormat.format(n);
    let state = MediaReportModel.normalizeState(reportPreferences?.snapshot?.modelContent);
    let chart = null;
    let currentConfig = MediaReportModel.buildChartConfig(data, state);
    let lastSnapshot = '';
    for (let month = 1; month <= 12; month++) {
      for (const select of [monthFrom, monthTo]) {
        const option = document.createElement('option');
        option.value = String(month); option.textContent = MediaReportModel.months[month] + (month === 12 ? ' · 1–9' : '');
        select.append(option);
      }
    }
    function restorePrivate(saved) {
      if (saved?.modelContent?.version === MediaReportModel.version && typeof saved.privateContent?.detailsOpen === 'boolean') details.open = saved.privateContent.detailsOpen;
    }
    restorePrivate(reportPreferences?.snapshot);
    function save() {
      if (typeof reportPreferences?.save !== 'function') return;
      const snapshot = {modelContent: {...state, year: 2026, cutoff: '2026-12-09'}, privateContent: {detailsOpen: details.open}};
      const serialized = JSON.stringify(snapshot);
      if (serialized === lastSnapshot) return;
      lastSnapshot = serialized;
      reportPreferences.save(snapshot).catch(() => {});
    }
    function el(tag, text, className) {
      const result = document.createElement(tag);
      if (text !== undefined) result.textContent = text;
      if (className) result.className = className;
      return result;
    }
    function renderDetails(view) {
      const content = node('platform-details-content'); content.replaceChildren();
      for (const p of view.perPlatform) {
        const section = el('section', undefined, 'report-platform-detail');
        section.append(el('h3', p.name));
        if (!p.count) {
          section.append(el('p', 'Нет отчёта за выбранный период.'));
          content.append(section); continue;
        }
        const values = el('dl', undefined, 'report-detail-values tabular-nums');
        for (const [label, value] of [['Показы', integer(p.impressions)], ['Клики', integer(p.clicks)], ['Расход', rubles(p.kopeks / 100)], ['CTR', percent(p.ctr)], ['CPC', rubles(p.cpc)], ['CPM', rubles(p.cpm)]]) {
          const group = el('div'); group.append(el('dt', label, 'text-small'), el('dd', value)); values.append(group);
        }
        section.append(values);
        const coverage = [];
        if (p.missing.length) coverage.push('Нет отчёта: ' + p.missing.map(m => MediaReportModel.months[m].toLocaleLowerCase('ru-RU')).join(', '));
        if (p.platform === 'wb' && state.from <= 11 && state.to >= 11) coverage.push('Ноябрь только 2–22-е');
        if (state.to === 12) coverage.push('Декабрь по 9-е');
        if (!coverage.length) coverage.push('Все выбранные месяцы учтены; согласованные паузы сохранены');
        section.append(el('p', coverage.join(' · '), 'text-small'));
        section.append(el('p', data.scopes[p.platform], 'text-small text-muted'));
        const sources = [...new Set(p.records.map(r => data.sources[r.source]))].filter(Boolean);
        section.append(el('p', 'Источники: ' + sources.join('; '), 'text-small text-muted'));
        const bases = [...new Set(p.records.map(r => r.costBasis))];
        section.append(el('p', bases.join(' '), 'text-small text-muted'));
        content.append(section);
      }
    }
    function render() {
      state = MediaReportModel.normalizeState(state);
      const view = MediaReportModel.derive(data, state);
      monthFrom.value = String(state.from); monthTo.value = String(state.to);
      for (const input of platformInputs) input.checked = state.platforms.includes(input.value);
      allPlatforms.checked = state.platforms.length === MediaReportModel.ids.length;
      allPlatforms.indeterminate = state.platforms.length > 0 && !allPlatforms.checked;
      for (const button of metricButtons) button.setAttribute('aria-pressed', String(button.dataset.metric === state.metric));
      node('metric-chart').setAttribute('aria-label', MediaReportModel.metrics[state.metric].title);
      node('selection').textContent = view.periodLabel + ' · ' + (state.platforms.length === 5 ? 'все площадки' : state.platforms.map(id => MediaReportModel.names[id]).join(', ') || 'площадки не выбраны');
      node('coverage').textContent = view.totals.count ? 'Итоги по доступным данным · ' + view.totals.count + ' помесячных записей' : 'Нет данных для выбранных условий';
      node('shows').textContent = integer(view.totals.impressions);
      node('clicks').textContent = integer(view.totals.clicks);
      node('spend').textContent = rubles(view.totals.kopeks === null ? null : view.totals.kopeks / 100);
      node('ctr').textContent = 'CTR ' + percent(view.totals.ctr);
      node('cpc').textContent = 'CPC ' + rubles(view.totals.cpc);
      node('cpm').textContent = 'CPM ' + rubles(view.totals.cpm);
      const warnings = node('warnings'); warnings.replaceChildren(...view.warnings.map(text => el('li', text))); warnings.hidden = !view.warnings.length;
      currentConfig = MediaReportModel.buildChartConfig(data, state);
      if (chart) chart.config = currentConfig;
      renderDetails(view);
    }
    monthFrom.addEventListener('change', () => { state.from = Number(monthFrom.value); if (state.from > state.to) state.to = state.from; render(); save(); });
    monthTo.addEventListener('change', () => { state.to = Number(monthTo.value); if (state.to < state.from) state.from = state.to; render(); save(); });
    allPlatforms.addEventListener('change', () => { state.platforms = allPlatforms.checked ? [...MediaReportModel.ids] : []; render(); save(); });
    for (const input of platformInputs) input.addEventListener('change', () => { state.platforms = platformInputs.filter(i => i.checked).map(i => i.value); render(); save(); });
    for (const button of metricButtons) button.addEventListener('click', () => { state.metric = button.dataset.metric; render(); save(); });
    details.addEventListener('toggle', () => { if (details.matches(':focus-within')) save(); });
    render();
    chart=mountReportChart(root.querySelector('[data-viz-container]'),currentConfig);
