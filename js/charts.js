/* BillBooks — Clean, crisp SVG Charts (zero dependencies) */
window.BB = window.BB || {};

BB.charts = {
  /**
   * Grouped vertical bar chart (e.g., Income vs Expense)
   */
  barChart(opts) {
    const labels = opts.labels || [];
    const seriesA = opts.seriesA || { name: 'Income', data: [], color: '#2563eb' };
    const seriesB = opts.seriesB || { name: 'Expense', data: [], color: '#f59e0b' };
    const height = opts.height || 230;
    const width = 620;
    const padL = 58, padR = 16, padT = 18, padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const allVals = [...seriesA.data, ...seriesB.data, 0];
    const rawMax = Math.max(...allVals, 100);
    const niceMax = Math.ceil(rawMax / Math.pow(10, Math.floor(Math.log10(rawMax)))) * Math.pow(10, Math.floor(Math.log10(rawMax)));
    const maxVal = niceMax * 1.1;

    const yPos = v => padT + plotH - (v / maxVal) * plotH;
    const ticks = 4;
    let grid = '';
    for (let i = 0; i <= ticks; i++) {
      const val = (maxVal / ticks) * i;
      const y = yPos(val);
      grid += `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="${i === 0 ? '' : '3 3'}" />`;
      grid += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#64748b">${BB.utils.esc(BB.utils.fmtCompact(val))}</text>`;
    }

    const n = labels.length || 1;
    const groupW = plotW / n;
    const barW = Math.min(24, Math.max(8, groupW * 0.28));
    const gap = 4;
    let bars = '';
    labels.forEach((lbl, i) => {
      const cx = padL + groupW * i + groupW / 2;
      const vA = Number(seriesA.data[i]) || 0;
      const vB = Number(seriesB.data[i]) || 0;
      const hA = Math.max(vA > 0 ? 2 : 0, (vA / maxVal) * plotH);
      const hB = Math.max(vB > 0 ? 2 : 0, (vB / maxVal) * plotH);

      bars += `<rect x="${cx - barW - gap / 2}" y="${padT + plotH - hA}" width="${barW}" height="${hA}" rx="3" fill="${seriesA.color}">
        <title>${BB.utils.esc(lbl)} — ${BB.utils.esc(seriesA.name)}: ${BB.utils.esc(BB.utils.fmtMoney(vA))}</title>
      </rect>`;
      bars += `<rect x="${cx + gap / 2}" y="${padT + plotH - hB}" width="${barW}" height="${hB}" rx="3" fill="${seriesB.color}">
        <title>${BB.utils.esc(lbl)} — ${BB.utils.esc(seriesB.name)}: ${BB.utils.esc(BB.utils.fmtMoney(vB))}</title>
      </rect>`;
      bars += `<text x="${cx}" y="${height - 12}" text-anchor="middle" font-size="10.5" fill="#64748b">${BB.utils.esc(lbl)}</text>`;
    });

    return `<div class="chart-container">
      <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet">
        ${grid}
        ${bars}
      </svg>
    </div>`;
  },

  /**
   * Smooth Area/Line Chart (e.g., Cash Flow)
   */
  areaChart(opts) {
    const labels = opts.labels || [];
    const data = opts.data || [];
    const color = opts.color || '#2563eb';
    const height = opts.height || 220;
    const width = 620;
    const padL = 58, padR = 18, padT = 18, padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const minVal = Math.min(0, ...data);
    const maxVal = Math.max(100, ...data) * 1.15;
    const span = maxVal - minVal || 1;

    const xPos = i => padL + (labels.length > 1 ? (plotW / (labels.length - 1)) * i : plotW / 2);
    const yPos = v => padT + plotH - ((v - minVal) / span) * plotH;

    let grid = '';
    for (let i = 0; i <= 4; i++) {
      const val = minVal + (span / 4) * i;
      const y = yPos(val);
      grid += `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="${val === 0 ? '' : '3 3'}" />`;
      grid += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#64748b">${BB.utils.esc(BB.utils.fmtCompact(val))}</text>`;
    }

    const pts = data.map((v, i) => [xPos(i), yPos(v)]);
    let lineD = '';
    pts.forEach((p, i) => {
      lineD += (i === 0 ? `M ${p[0]} ${p[1]}` : ` L ${p[0]} ${p[1]}`);
    });
    const zeroY = yPos(Math.max(0, minVal));
    const areaD = pts.length
      ? lineD + ` L ${pts[pts.length - 1][0]} ${zeroY} L ${pts[0][0]} ${zeroY} Z`
      : '';

    const dots = pts.map((p, i) => `
      <circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#fff" stroke="${color}" stroke-width="2.2">
        <title>${BB.utils.esc(labels[i])}: ${BB.utils.esc(BB.utils.fmtMoney(data[i]))}</title>
      </circle>
      <text x="${p[0]}" y="${height - 12}" text-anchor="middle" font-size="10.5" fill="#64748b">${BB.utils.esc(labels[i])}</text>
    `).join('');

    const gradId = 'bbAreaGrad_' + Math.random().toString(36).slice(2, 6);
    return `<div class="chart-container">
      <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${color}" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="${color}" stop-opacity="0.01"/>
          </linearGradient>
        </defs>
        ${grid}
        ${areaD ? `<path d="${areaD}" fill="url(#${gradId})" />` : ''}
        ${lineD ? `<path d="${lineD}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />` : ''}
        ${dots}
      </svg>
    </div>`;
  },

  /**
   * Donut chart for Expense categories
   */
  donutChart(items, opts) {
    const palette = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316', '#64748b'];
    const total = items.reduce((s, it) => s + Math.max(0, Number(it.value) || 0), 0);
    if (!total) {
      return `<div class="empty-state" style="padding:28px 10px;"><p style="margin:0;">No expense data yet</p></div>`;
    }
    const size = (opts && opts.size) || 156;
    const cx = size / 2, cy = size / 2, r = 56, strokeW = 22;
    const circumference = 2 * Math.PI * r;
    let offset = 0;

    const slices = items.map((it, idx) => {
      const val = Math.max(0, Number(it.value) || 0);
      const frac = val / total;
      const len = frac * circumference;
      const color = palette[idx % palette.length];
      const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${strokeW}"
        stroke-dasharray="${len} ${circumference}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})">
        <title>${BB.utils.esc(it.label)}: ${BB.utils.esc(BB.utils.fmtMoney(val))} (${(frac * 100).toFixed(1)}%)</title>
      </circle>`;
      offset += len;
      return { seg, color, label: it.label, value: val, pct: (frac * 100).toFixed(1) };
    });

    const legend = slices.map(s => `
      <div class="flex items-center justify-between gap-8" style="font-size:12.5px;padding:4px 0;">
        <div class="flex items-center gap-8" style="min-width:0;">
          <span style="width:9px;height:9px;border-radius:2px;background:${s.color};flex-shrink:0;"></span>
          <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${BB.utils.esc(s.label)}</span>
        </div>
        <span class="num fw-600" style="font-size:12px;">${BB.utils.esc(BB.utils.fmtMoney(s.value))}</span>
      </div>
    `).join('');

    return `<div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;">
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex-shrink:0;margin:0 auto;">
        ${slices.map(s => s.seg).join('')}
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="10.5" fill="#64748b">Total</text>
        <text x="${cx}" y="${cy + 13}" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">${BB.utils.esc(BB.utils.fmtCompact(total))}</text>
      </svg>
      <div style="flex:1;min-width:170px;">${legend}</div>
    </div>`;
  }
};
