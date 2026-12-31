(() => {
  const { formatCompactINR, formatINR, pnlClass } = window.TD;

  function renderPayoffChart(container, data, options = {}) {
    if (!container) return;
    const points = (data && data.points) || [];
    if (!points.length) {
      container.innerHTML = `
        <div style="height:310px;display:flex;align-items:center;justify-content:center;color:var(--text-muted);text-align:center;padding:24px;background:#0b0f19;border:1px solid var(--border);border-radius:10px;">
          <div>
            <div style="font-weight:700;font-size:15px;margin-bottom:6px;color:var(--text);">No active legs to plot</div>
            <div style="font-size:12.5px;">Pick a <strong>1-Click Preset</strong>, build a leg in <strong>+ Build</strong>, or tap <strong>B / S</strong> in the Option Chain to simulate Expiry, T+0, and T+1 payoff curves.</div>
          </div>
        </div>`;
      return;
    }

    const width = 720;
    const height = 310;
    const padL = 68;
    const padR = 20;
    const padT = 24;
    const padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const minSpot = points[0].spot;
    const maxSpot = points[points.length - 1].spot;

    const allVals = [0];
    for (const p of points) {
      allVals.push(p.expiry_pnl, p.t0_pnl, p.t1_pnl);
    }
    let minY = Math.min(...allVals);
    let maxY = Math.max(...allVals);
    if (Math.abs(maxY - minY) < 100) {
      maxY += 500;
      minY -= 500;
    }
    const padY = (maxY - minY) * 0.14;
    minY -= padY;
    maxY += padY;

    const xOf = (s) => padL + ((s - minSpot) / Math.max(maxSpot - minSpot, 1)) * plotW;
    const yOf = (v) => padT + ((maxY - v) / Math.max(maxY - minY, 1)) * plotH;
    const zeroY = yOf(0);

    const buildPath = (key) =>
      points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.spot).toFixed(1)},${yOf(p[key]).toFixed(1)}`).join(" ");

    const expPath = buildPath("expiry_pnl");
    const t0Path = buildPath("t0_pnl");
    const t1Path = buildPath("t1_pnl");

    const firstX = xOf(points[0].spot).toFixed(1);
    const lastX = xOf(points[points.length - 1].spot).toFixed(1);
    const areaPath = `${expPath} L${lastX},${zeroY.toFixed(1)} L${firstX},${zeroY.toFixed(1)} Z`;

    const curSpotX = xOf(data.current_spot);
    const tgtSpotX = xOf(data.target_spot);

    const yTicks = [];
    for (let i = 0; i <= 4; i++) {
      const val = minY + ((maxY - minY) * i) / 4;
      const y = yOf(val);
      yTicks.push(`
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.05)" />
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#64748b" font-size="10.5" font-family="var(--font-mono)">${formatCompactINR(val, true)}</text>
      `);
    }

    const xTicks = [];
    for (let i = 0; i <= 5; i++) {
      const s = minSpot + ((maxSpot - minSpot) * i) / 5;
      const x = xOf(s);
      xTicks.push(`
        <text x="${x.toFixed(1)}" y="${height - 10}" text-anchor="middle" fill="#64748b" font-size="10.5" font-family="var(--font-mono)">${Math.round(s).toLocaleString("en-IN")}</text>
      `);
    }

    const beCircles = (data.breakevens || [])
      .map((be) => {
        const bx = xOf(be);
        return `
          <circle cx="${bx.toFixed(1)}" cy="${zeroY.toFixed(1)}" r="4.5" fill="#0a0d14" stroke="#a5b4fc" stroke-width="2.2" />
          <text x="${bx.toFixed(1)}" y="${(zeroY - 10).toFixed(1)}" text-anchor="middle" fill="#cbd5e1" font-size="10" font-family="var(--font-mono)">BE ${Math.round(be)}</text>
        `;
      })
      .join("");

    const showTargetLine = Math.abs(data.target_spot - data.current_spot) >= 1;
    const daysLabel = Number(data.days_forward || 1) === 1 ? "T+1" : `T+${Number(data.days_forward).toFixed(0)}`;

    container.innerHTML = `
      <div class="payoff-svg-wrap" id="payoff-svg-host">
        <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;display:block;">
          <defs>
            <linearGradient id="grad-profit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#10b981" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#10b981" stop-opacity="0.02" />
            </linearGradient>
            <linearGradient id="grad-loss" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.03" />
              <stop offset="100%" stop-color="#f43f5e" stop-opacity="0.34" />
            </linearGradient>
            <clipPath id="clip-profit">
              <rect x="${padL}" y="${padT}" width="${plotW}" height="${Math.max(0, zeroY - padT)}" />
            </clipPath>
            <clipPath id="clip-loss">
              <rect x="${padL}" y="${zeroY}" width="${plotW}" height="${Math.max(0, padT + plotH - zeroY)}" />
            </clipPath>
          </defs>
          ${yTicks.join("")}
          ${xTicks.join("")}
          <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${width - padR}" y2="${zeroY.toFixed(1)}" stroke="rgba(255,255,255,0.22)" stroke-width="1" />

          <path d="${areaPath}" fill="url(#grad-profit)" clip-path="url(#clip-profit)" />
          <path d="${areaPath}" fill="url(#grad-loss)" clip-path="url(#clip-loss)" />

          <path d="${expPath}" fill="none" stroke="#10b981" stroke-width="2.4" clip-path="url(#clip-profit)" />
          <path d="${expPath}" fill="none" stroke="#f43f5e" stroke-width="2.4" clip-path="url(#clip-loss)" />

          ${options.showT0 !== false ? `<path d="${t0Path}" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="5,4" />` : ""}
          ${options.showT1 !== false ? `<path d="${t1Path}" fill="none" stroke="#f59e0b" stroke-width="2.1" stroke-dasharray="2,3" />` : ""}

          <line x1="${curSpotX.toFixed(1)}" y1="${padT}" x2="${curSpotX.toFixed(1)}" y2="${padT + plotH}" stroke="#6366f1" stroke-width="1.4" stroke-dasharray="4,4" />
          <rect x="${(curSpotX - 44).toFixed(1)}" y="3" width="88" height="18" rx="5" fill="#6366f1" />
          <text x="${curSpotX.toFixed(1)}" y="15.5" text-anchor="middle" fill="#fff" font-size="10" font-weight="700" font-family="var(--font-mono)">Spot ${Math.round(data.current_spot)}</text>

          ${showTargetLine ? `
            <line x1="${tgtSpotX.toFixed(1)}" y1="${padT}" x2="${tgtSpotX.toFixed(1)}" y2="${padT + plotH}" stroke="#f59e0b" stroke-width="1.7" />
            <rect x="${(tgtSpotX - 45).toFixed(1)}" y="${(padT + plotH - 19).toFixed(1)}" width="90" height="18" rx="5" fill="#f59e0b" />
            <text x="${tgtSpotX.toFixed(1)}" y="${(padT + plotH - 6.5).toFixed(1)}" text-anchor="middle" fill="#0a0d14" font-size="10" font-weight="700" font-family="var(--font-mono)">Sim ${Math.round(data.target_spot)}</text>
          ` : ""}

          ${beCircles}
          <line id="payoff-hover-line" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1" style="display:none;" />
        </svg>
        <div class="payoff-tooltip" id="payoff-tooltip"></div>
      </div>
      <div class="flex-between mt-1" style="font-size:11.5px;color:var(--text-muted);">
        <div class="flex-gap">
          <span><span style="display:inline-block;width:12px;height:3px;background:#10b981;vertical-align:middle;margin-right:4px;"></span>At Expiry</span>
          <span><span style="display:inline-block;width:12px;height:0;border-top:2px dashed #38bdf8;vertical-align:middle;margin-right:4px;"></span>T+0 (Today)</span>
          <span><span style="display:inline-block;width:12px;height:0;border-top:2px dotted #f59e0b;vertical-align:middle;margin-right:4px;"></span>${daysLabel} (Projected)</span>
        </div>
        <span class="text-dim">Hover chart for exact spot P&amp;L</span>
      </div>
    `;

    const host = document.getElementById("payoff-svg-host");
    const svg = host.querySelector("svg");
    const tip = document.getElementById("payoff-tooltip");
    const hoverLine = document.getElementById("payoff-hover-line");

    svg.addEventListener("mousemove", (ev) => {
      const rect = svg.getBoundingClientRect();
      const relX = ((ev.clientX - rect.left) / rect.width) * width;
      if (relX < padL || relX > width - padR) {
        tip.style.display = "none";
        hoverLine.style.display = "none";
        return;
      }
      const spotHover = minSpot + ((relX - padL) / plotW) * (maxSpot - minSpot);
      let nearest = points[0];
      let bestDist = Infinity;
      for (const p of points) {
        const d = Math.abs(p.spot - spotHover);
        if (d < bestDist) {
          bestDist = d;
          nearest = p;
        }
      }
      const nx = xOf(nearest.spot);
      hoverLine.setAttribute("x1", nx.toFixed(1));
      hoverLine.setAttribute("x2", nx.toFixed(1));
      hoverLine.style.display = "block";

      tip.innerHTML = `
        <div class="mono" style="font-weight:700;margin-bottom:4px;">Spot ${Math.round(nearest.spot).toLocaleString("en-IN")}</div>
        <div>Expiry: <span class="mono ${pnlClass(nearest.expiry_pnl)}">${formatINR(nearest.expiry_pnl, true)}</span></div>
        <div>T+0 Today: <span class="mono ${pnlClass(nearest.t0_pnl)}">${formatINR(nearest.t0_pnl, true)}</span></div>
        <div>${daysLabel}: <span class="mono ${pnlClass(nearest.t1_pnl)}">${formatINR(nearest.t1_pnl, true)}</span></div>
      `;
      tip.style.display = "block";
      const leftPx = Math.min(rect.width - 180, Math.max(8, ev.clientX - rect.left + 12));
      const topPx = Math.max(8, ev.clientY - rect.top - 72);
      tip.style.left = `${leftPx}px`;
      tip.style.top = `${topPx}px`;
    });

    svg.addEventListener("mouseleave", () => {
      tip.style.display = "none";
      hoverLine.style.display = "none";
    });
  }

  window.TDPayoff = { renderPayoffChart };
})();
