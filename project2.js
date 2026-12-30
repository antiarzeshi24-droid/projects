'use strict';

const $ = (id) => document.getElementById(id);

function readNumber(id, label, allowZero = false) {
  const raw = $(id).value.trim().replace(',', '.');
  const value = Number(raw);
  const valid = raw !== '' && Number.isFinite(value) && (allowZero ? value >= 0 : value > 0);
  if (!valid) {
    throw new Error(allowZero
      ? `مقدار «${label}» باید صفر یا بزرگ‌تر باشد.`
      : `مقدار «${label}» باید بزرگ‌تر از صفر باشد.`);
  }
  return value;
}

// Approximation of the error function (Abramowitz-Stegun formula 7.1.26).
function erf(value) {
  const sign = value < 0 ? -1 : 1;
  const x = Math.abs(value);
  const t = 1 / (1 + 0.3275911 * x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const polynomial = (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t;
  return sign * (1 - polynomial * Math.exp(-x * x));
}

function normalPdf(x, mean, std) {
  const z = (x - mean) / std;
  return Math.exp(-0.5 * z * z) / (std * Math.sqrt(2 * Math.PI));
}

function normalCdf(x, mean, std) {
  const z = (x - mean) / (std * Math.sqrt(2));
  return 0.5 * (1 + erf(z));
}

function exponentialSurvival(time, rate) {
  return Math.exp(-rate * time);
}

function formatProbability(value) {
  return Number.isFinite(value) ? value.toFixed(4) : 'تعریف‌نشده';
}

function formatPercent(value) {
  return Number.isFinite(value) ? `${(value * 100).toFixed(2)}٪` : 'تعریف‌نشده';
}

function addResultRow(distribution, formula, value) {
  const row = document.createElement('tr');
  [distribution, formula].forEach((text) => {
    const cell = document.createElement('td');
    cell.textContent = text;
    row.appendChild(cell);
  });
  const valueCell = document.createElement('td');
  valueCell.className = 'value';
  valueCell.textContent = formatProbability(value);
  const percentCell = document.createElement('td');
  percentCell.className = 'value';
  percentCell.textContent = formatPercent(value);
  row.append(valueCell, percentCell);
  $('resultsBody').appendChild(row);
}

function drawDensityChart(canvasId, options) {
  const canvas = $(canvasId);
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  const width = rect.width;
  const height = rect.height;
  canvas.width = Math.max(1, Math.floor(width * ratio));
  canvas.height = Math.max(1, Math.floor(height * ratio));
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);

  const left = 62;
  const right = 18;
  const top = 20;
  const bottom = 52;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const count = 500;
  const xs = [];
  const ys = [];
  let maxY = 0;

  for (let i = 0; i <= count; i += 1) {
    const x = options.xMin + (options.xMax - options.xMin) * i / count;
    const y = options.density(x);
    xs.push(x);
    ys.push(Number.isFinite(y) ? y : 0);
    maxY = Math.max(maxY, Number.isFinite(y) ? y : 0);
  }
  maxY = maxY > 0 ? maxY * 1.16 : 1;

  const xPosition = (x) => left + ((x - options.xMin) / (options.xMax - options.xMin)) * plotWidth;
  const yPosition = (y) => top + plotHeight - (y / maxY) * plotHeight;
  const baseY = top + plotHeight;

  ctx.clearRect(0, 0, width, height);
  ctx.font = '11px Tahoma, Arial';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#66758a';
  ctx.strokeStyle = '#e5eaf0';

  for (let i = 0; i <= 4; i += 1) {
    const value = maxY * i / 4;
    const y = yPosition(value);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(width - right, y);
    ctx.stroke();
    ctx.fillText(value.toFixed(3), left - 8, y);
  }

  for (let i = 0; i <= 4; i += 1) {
    const value = options.xMin + (options.xMax - options.xMin) * i / 4;
    const x = xPosition(value);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, baseY);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(value.toFixed(options.xMax - options.xMin < 10 ? 1 : 0), x, baseY + 9);
  }

  // Shade the selected region under the density curve.
  const shadeStart = options.shadeFrom === null ? 0 : xs.findIndex((x) => x >= options.shadeFrom);
  if (shadeStart >= 0 && shadeStart < xs.length) {
    ctx.beginPath();
    ctx.moveTo(xPosition(xs[shadeStart]), baseY);
    for (let i = shadeStart; i < xs.length; i += 1) {
      ctx.lineTo(xPosition(xs[i]), yPosition(ys[i]));
    }
    ctx.lineTo(xPosition(xs[xs.length - 1]), baseY);
    ctx.closePath();
    ctx.fillStyle = 'rgba(63, 135, 186, 0.22)';
    ctx.fill();
  }

  // Draw the density curve.
  ctx.beginPath();
  xs.forEach((x, index) => {
    const px = xPosition(x);
    const py = yPosition(ys[index]);
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.strokeStyle = options.color || '#286a91';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Draw the condition threshold, when one is supplied.
  if (options.threshold !== null && options.threshold >= options.xMin && options.threshold <= options.xMax) {
    const tx = xPosition(options.threshold);
    ctx.beginPath();
    ctx.setLineDash([6, 5]);
    ctx.moveTo(tx, top);
    ctx.lineTo(tx, baseY);
    ctx.strokeStyle = '#526171';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Axes and labels.
  ctx.strokeStyle = '#8190a3';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(left, baseY);
  ctx.lineTo(width - right, baseY);
  ctx.stroke();
  ctx.fillStyle = '#43546a';
  ctx.font = '11px Tahoma, Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(options.xLabel, left + plotWidth / 2, height - 2);
  ctx.save();
  ctx.translate(13, top + plotHeight / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('Density', 0, 0);
  ctx.restore();
}

function calculate() {
  $('inputError').textContent = '';
  try {
    const mean = readNumber('mean', 'میانگین', true);
    const std = readNumber('std', 'انحراف معیار');
    const normalThreshold = readNumber('normalThreshold', 'آستانه شرط نرمال', true);
    const rate = readNumber('lambda', 'لامبدا');
    const expThreshold = readNumber('expThreshold', 'آستانه شرط نمایی', true);

    // Normal distribution calculations.
    const pLessThan100 = normalCdf(100, mean, std);
    const pNormalTail = 1 - normalCdf(normalThreshold, mean, std);
    const pBetween85115 = normalCdf(115, mean, std) - normalCdf(85, mean, std);
    const pAbovePlus10 = 1 - normalCdf(normalThreshold + 10, mean, std);
    const pNormalConditional = pNormalTail > 0 ? pAbovePlus10 / pNormalTail : NaN;

    // Exponential distribution calculations.
    const pFailFirst2 = 1 - exponentialSurvival(2, rate);
    const pSurviveThreshold = exponentialSurvival(expThreshold, rate);
    const pFailInNext5 = pSurviveThreshold - exponentialSurvival(expThreshold + 5, rate);
    const pExpConditional = Math.exp(-rate * 3);
    const pSurvive3 = exponentialSurvival(3, rate);

    $('resultsBody').replaceChildren();
    [
      ['نرمال', 'P(X < 100)', pLessThan100],
      ['نرمال', `P(X > ${normalThreshold})`, pNormalTail],
      ['نرمال', 'P(85 < X < 115)', pBetween85115],
      ['نرمال', `P(X > ${normalThreshold + 10})`, pAbovePlus10],
      ['نرمال', `P(X > ${normalThreshold + 10} | X > ${normalThreshold})`, pNormalConditional],
      ['نمایی', 'P(T < 2)', pFailFirst2],
      ['نمایی', `P(T > ${expThreshold})`, pSurviveThreshold],
      ['نمایی', `P(${expThreshold} < T < ${expThreshold + 5})`, pFailInNext5],
      ['نمایی', `P(T > ${expThreshold + 3} | T > ${expThreshold})`, pExpConditional],
      ['نمایی', 'P(T > 3) برای بررسی بی‌حافظگی', pSurvive3],
    ].forEach((row) => addResultRow(...row));

    // Plot the original and conditional normal densities.
    const normalMin = Math.min(mean - 4 * std, normalThreshold - std);
    const normalMax = Math.max(mean + 4 * std, normalThreshold + 4 * std);
    drawDensityChart('normalOriginal', {
      xMin: normalMin,
      xMax: normalMax,
      density: (x) => normalPdf(x, mean, std),
      shadeFrom: normalThreshold,
      threshold: normalThreshold,
      xLabel: 'Response time (ms)',
      color: '#286a91',
    });

    if (pNormalTail > 0 && Number.isFinite(pNormalTail)) {
      drawDensityChart('normalConditional', {
        xMin: normalThreshold,
        xMax: normalMax,
        density: (x) => normalPdf(x, mean, std) / pNormalTail,
        shadeFrom: normalThreshold,
        threshold: normalThreshold,
        xLabel: 'Response time (ms)',
        color: '#d47a35',
      });
    } else {
      drawDensityChart('normalConditional', {
        xMin: normalThreshold,
        xMax: normalThreshold + Math.max(4 * std, 1),
        density: () => 0,
        shadeFrom: null,
        threshold: null,
        xLabel: 'Response time (ms)',
        color: '#d47a35',
      });
    }

    // Plot the original and conditional exponential densities.
    const expMax = Math.max(expThreshold + 13 / rate, 10 / rate);
    drawDensityChart('exponentialOriginal', {
      xMin: 0,
      xMax: expMax,
      density: (time) => rate * Math.exp(-rate * time),
      shadeFrom: expThreshold,
      threshold: expThreshold,
      xLabel: 'Operating time',
      color: '#286a91',
    });
    drawDensityChart('exponentialConditional', {
      xMin: expThreshold,
      xMax: expMax,
      density: (time) => rate * Math.exp(-rate * (time - expThreshold)),
      shadeFrom: expThreshold,
      threshold: expThreshold,
      xLabel: 'Operating time',
      color: '#d47a35',
    });
  } catch (error) {
    $('inputError').textContent = error.message;
  }
}

$('calculateButton').addEventListener('click', calculate);
$('resetButton').addEventListener('click', () => {
  $('mean').value = '100';
  $('std').value = '15';
  $('normalThreshold').value = '120';
  $('lambda').value = '0.2';
  $('expThreshold').value = '5';
  calculate();
});

window.addEventListener('resize', calculate);
calculate();
