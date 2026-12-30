'use strict';

const $ = (id) => document.getElementById(id);

function readPercent(id, label) {
  const raw = $(id).value.trim().replace(',', '.');
  const value = Number(raw);
  if (raw === '' || !Number.isFinite(value) || value < 0 || value > 100) {
    throw new Error(`مقدار «${label}» باید عددی بین صفر تا ۱۰۰ باشد.`);
  }
  return value / 100;
}

function formatNumber(value) {
  return value === null ? 'تعریف‌نشده' : value.toFixed(4);
}

function formatPercent(value) {
  return value === null ? 'تعریف‌نشده' : `${(value * 100).toFixed(2)}٪`;
}

function addResultRow(title, value) {
  const row = document.createElement('tr');
  const nameCell = document.createElement('td');
  const valueCell = document.createElement('td');
  const percentCell = document.createElement('td');
  nameCell.textContent = title;
  valueCell.className = 'value';
  percentCell.className = 'value';
  valueCell.textContent = formatNumber(value);
  percentCell.textContent = formatPercent(value);
  row.append(nameCell, valueCell, percentCell);
  $('resultsBody').appendChild(row);
}

function drawAxes(ctx, width, height, maxValue, labels) {
  const left = 58;
  const right = 18;
  const top = 18;
  const bottom = 55;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  ctx.clearRect(0, 0, width, height);
  ctx.font = '12px Tahoma, Arial';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#e5eaf0';
  ctx.fillStyle = '#66758a';

  for (let i = 0; i <= 4; i += 1) {
    const value = (maxValue * i) / 4;
    const y = top + plotHeight - (plotHeight * i) / 4;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(width - right, y);
    ctx.stroke();
    ctx.fillText(value.toFixed(2), left - 9, y);
  }

  ctx.strokeStyle = '#8190a3';
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(left, top + plotHeight);
  ctx.lineTo(width - right, top + plotHeight);
  ctx.stroke();

  return { left, top, plotWidth, plotHeight, bottomY: top + plotHeight, labels };
}

function drawPriorPosterior(data) {
  const canvas = $('priorPosteriorChart');
  const { ctx, width, height } = prepareCanvas(canvas);
  const axes = drawAxes(ctx, width, height, 1, ['قبل از هشدار', 'پس از هشدار']);
  const values = [data.pError, data.pErrorGivenAlert];
  const colors = ['#4f85bd', '#e58a3a'];
  const barWidth = Math.min(75, axes.plotWidth / 4);

  values.forEach((value, index) => {
    const x = axes.left + axes.plotWidth * (index + 0.5) / 2 - barWidth / 2;
    const barHeight = value === null ? 0 : value * axes.plotHeight;
    ctx.fillStyle = colors[index];
    ctx.fillRect(x, axes.bottomY - barHeight, barWidth, barHeight);
    ctx.fillStyle = '#334155';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(formatPercent(value), x + barWidth / 2, axes.bottomY - barHeight - 5);
    ctx.textBaseline = 'top';
    ctx.fillText(axes.labels[index], x + barWidth / 2, axes.bottomY + 10);
  });
}

function drawConditionalBars(data) {
  const canvas = $('conditionalChart');
  const { ctx, width, height } = prepareCanvas(canvas);
  const axes = drawAxes(ctx, width, height, 1, []);
  const groups = [
    { label: 'عادی', error: data.pError, healthy: data.pHealthy },
    { label: 'با هشدار', error: data.pErrorGivenAlert, healthy: data.pHealthyGivenAlert },
    { label: 'بدون هشدار', error: data.pErrorGivenNoAlert, healthy: data.pHealthyGivenNoAlert },
  ];
  const groupWidth = axes.plotWidth / groups.length;
  const barWidth = Math.min(34, groupWidth * 0.27);

  groups.forEach((group, index) => {
    const center = axes.left + groupWidth * (index + 0.5);
    [
      { value: group.error, color: '#d96b60', offset: -barWidth / 2 - 2 },
      { value: group.healthy, color: '#4f9b78', offset: barWidth / 2 + 2 },
    ].forEach((bar) => {
      const barHeight = bar.value === null ? 0 : bar.value * axes.plotHeight;
      const x = center + bar.offset - barWidth / 2;
      ctx.fillStyle = bar.color;
      ctx.fillRect(x, axes.bottomY - barHeight, barWidth, barHeight);
      ctx.fillStyle = '#334155';
      ctx.font = '10px Tahoma, Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(bar.value === null ? '—' : bar.value.toFixed(2), x + barWidth / 2, axes.bottomY - barHeight - 3);
    });
    ctx.fillStyle = '#46566b';
    ctx.font = '11px Tahoma, Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(group.label, center, axes.bottomY + 10);
  });

  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.font = '11px Tahoma, Arial';
  ctx.fillStyle = '#d96b60';
  ctx.fillText('■ خطا', width - 18, 3);
  ctx.fillStyle = '#4f9b78';
  ctx.fillText('■ سالم', width - 78, 3);
}

function prepareCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  const width = rect.width;
  const height = rect.height;
  canvas.width = Math.max(1, Math.floor(width * ratio));
  canvas.height = Math.max(1, Math.floor(height * ratio));
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  return { ctx, width, height };
}

function drawProbabilityTree(data) {
  const pe = data.pError;
  const ph = data.pHealthy;
  const pd = data.pDetect;
  const pm = 1 - pd;
  const pfa = data.pFalseAlarm;
  const pna = 1 - pfa;
  const nodes = {
    start: { x: 65, y: 245, label: 'سرور' },
    faulty: { x: 340, y: 115, label: 'معیوب' },
    healthy: { x: 340, y: 375, label: 'سالم' },
    ea: { x: 635, y: 55, label: `خطا + هشدار\n${(pe * pd * 100).toFixed(2)}٪` },
    en: { x: 635, y: 175, label: `خطا + بدون هشدار\n${(pe * pm * 100).toFixed(2)}٪` },
    ha: { x: 635, y: 315, label: `سالم + هشدار اشتباه\n${(ph * pfa * 100).toFixed(2)}٪` },
    hn: { x: 635, y: 435, label: `سالم + بدون هشدار\n${(ph * pna * 100).toFixed(2)}٪` },
  };

  const branch = (from, to, label, yOffset = 0) => {
    const a = nodes[from];
    const b = nodes[to];
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2 + yOffset;
    return `<path d="M ${a.x + 45} ${a.y} L ${b.x - 78} ${b.y}" />
      <text x="${midX}" y="${midY}" class="branch-label">${label}</text>`;
  };

  const node = (key, width, height) => {
    const item = nodes[key];
    const lines = item.label.split('\n');
    const text = lines.map((line, index) => `<tspan x="${item.x}" dy="${index === 0 ? 0 : 19}">${line}</tspan>`).join('');
    return `<rect x="${item.x - width / 2}" y="${item.y - height / 2}" width="${width}" height="${height}" rx="12" />
      <text x="${item.x}" y="${item.y - (lines.length > 1 ? 8 : -5)}" class="node-text">${text}</text>`;
  };

  $('probabilityTree').innerHTML = `
    <style>
      #probabilityTree path { stroke: #6687a8; stroke-width: 2.2; fill: none; }
      #probabilityTree rect { fill: #edf4fa; stroke: #537b9f; stroke-width: 1.6; }
      #probabilityTree text { font-family: Tahoma, Arial, sans-serif; fill: #263d55; }
      #probabilityTree .node-text { font-size: 15px; text-anchor: middle; }
      #probabilityTree .branch-label { font-size: 13px; text-anchor: middle; paint-order: stroke; stroke: white; stroke-width: 5px; stroke-linejoin: round; }
    </style>
    ${branch('start', 'faulty', `P(خطا) = ${(pe * 100).toFixed(1)}٪`, -12)}
    ${branch('start', 'healthy', `P(سالم) = ${(ph * 100).toFixed(1)}٪`, 12)}
    ${branch('faulty', 'ea', `P(هشدار | خطا) = ${(pd * 100).toFixed(1)}٪`, -12)}
    ${branch('faulty', 'en', `P(بدون هشدار | خطا) = ${(pm * 100).toFixed(1)}٪`, 12)}
    ${branch('healthy', 'ha', `P(هشدار | سالم) = ${(pfa * 100).toFixed(1)}٪`, -12)}
    ${branch('healthy', 'hn', `P(بدون هشدار | سالم) = ${(pna * 100).toFixed(1)}٪`, 12)}
    ${node('start', 100, 54)}
    ${node('faulty', 120, 58)}
    ${node('healthy', 120, 58)}
    ${node('ea', 220, 68)}
    ${node('en', 220, 68)}
    ${node('ha', 220, 68)}
    ${node('hn', 220, 68)}
  `;
}

function calculate() {
  $('inputError').textContent = '';
  try {
    const pError = readPercent('errorRate', 'احتمال اولیه خطا');
    const pDetect = readPercent('detectionRate', 'احتمال تشخیص خطا');
    const pFalseAlarm = readPercent('falseAlarmRate', 'احتمال هشدار اشتباه');
    const pHealthy = 1 - pError;
    const pAlert = pError * pDetect + pHealthy * pFalseAlarm;
    const pNoAlert = 1 - pAlert;

    const data = {
      pError,
      pHealthy,
      pDetect,
      pFalseAlarm,
      pAlert,
      pNoAlert,
      pErrorGivenAlert: pAlert > 0 ? (pError * pDetect) / pAlert : null,
      pHealthyGivenAlert: pAlert > 0 ? (pHealthy * pFalseAlarm) / pAlert : null,
      pErrorGivenNoAlert: pNoAlert > 0 ? (pError * (1 - pDetect)) / pNoAlert : null,
      pHealthyGivenNoAlert: pNoAlert > 0 ? (pHealthy * (1 - pFalseAlarm)) / pNoAlert : null,
    };

    $('resultsBody').replaceChildren();
    [
      ['احتمال معیوب بودن سرور', data.pError],
      ['احتمال سالم بودن سرور', data.pHealthy],
      ['احتمال صدور هشدار', data.pAlert],
      ['احتمال عدم صدور هشدار', data.pNoAlert],
      ['احتمال معیوب بودن به شرط هشدار', data.pErrorGivenAlert],
      ['احتمال سالم بودن به شرط هشدار', data.pHealthyGivenAlert],
      ['احتمال معیوب بودن به شرط نبود هشدار', data.pErrorGivenNoAlert],
      ['احتمال سالم بودن به شرط نبود هشدار', data.pHealthyGivenNoAlert],
    ].forEach(([label, value]) => addResultRow(label, value));

    $('bayesSummary').textContent = `احتمال اولیه خطا ${(data.pError * 100).toFixed(2)}٪ بود و پس از دریافت هشدار به ${formatPercent(data.pErrorGivenAlert)} تغییر کرد. دقت تشخیص ۹۰٪ به‌تنهایی برابر احتمال معیوب بودن سرور پس از هشدار نیست؛ احتمال اولیه خطا و هشدار اشتباه نیز در نتیجه اثر دارند.`;
    drawPriorPosterior(data);
    drawConditionalBars(data);
    drawProbabilityTree(data);
  } catch (error) {
    $('inputError').textContent = error.message;
  }
}

$('calculateButton').addEventListener('click', calculate);
$('resetButton').addEventListener('click', () => {
  $('errorRate').value = '5';
  $('detectionRate').value = '90';
  $('falseAlarmRate').value = '10';
  calculate();
});

window.addEventListener('resize', calculate);
calculate();
