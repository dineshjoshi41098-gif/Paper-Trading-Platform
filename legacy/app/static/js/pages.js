(() => {
  const { apiFetch, trackEvent, showToast, formatINR, formatCompactINR, pnlClass, esc, getVisitorId } = window.TD;

  const ICONS = {
    chart: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M7 15l4-4 4 3 5-6"/></svg>`,
    shield: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    zap: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
    layers: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  };

  function renderAuthPage(mode = "signup") {
    const app = document.getElementById("app");
    app.innerHTML = `
      <div class="topbar">
        <div class="topbar-row1">
          <div class="brand">
            <span class="brand-mark">TD</span>
            <span>TradeDesk Paper</span>
            <span class="badge indigo">Indian F&amp;O Simulator</span>
          </div>
          <div class="topbar-right">
            <span class="badge mono" id="ist-clock">--</span>
          </div>
        </div>
      </div>

      <div class="hero-auth-grid">
        <div>
          <span class="badge green">100% Free Practice · Start at 0 Trades</span>
          <h1 class="hero-title">Test Indian F&amp;O Strategies With Real Costs Before Risking Real Money</h1>
          <p class="text-muted" style="font-size:14.5px;margin:0 0 18px;">
            Built for NSE index options traders. Simulate multi-leg positions, inspect T+0 &amp; T+1 Greeks-driven payoffs, and track every rupee of brokerage and tax.
          </p>

          <div class="hero-feature">
            <div class="hero-icon-box">${ICONS.zap}</div>
            <div>
              <strong>30-Second NSE Option Chain &amp; Greeks</strong>
              <div class="text-muted" style="font-size:12.5px;">ATM ± 20 strikes for NIFTY, BANKNIFTY, FINNIFTY &amp; MIDCPNIFTY with live OI bars, IV, and Greeks, plus 24/7 after-hours practice mode.</div>
            </div>
          </div>

          <div class="hero-feature">
            <div class="hero-icon-box">${ICONS.chart}</div>
            <div>
              <strong>Interactive Expiry, T+0 &amp; T+1 Payoff Curves</strong>
              <div class="text-muted" style="font-size:12.5px;">Drag Target Spot (+300 pts), Days Forward, and IV Shift to see projected P&amp;L, PoP %, and Net Greeks before placing a single leg.</div>
            </div>
          </div>

          <div class="hero-feature">
            <div class="hero-icon-box">${ICONS.shield}</div>
            <div>
              <strong>Real Indian F&amp;O Margin &amp; Tax Stack</strong>
              <div class="text-muted" style="font-size:12.5px;">Start fresh with ₹10,00,000 virtual capital. Every fill computes ₹20 brokerage, STT, Exchange Txn, SEBI, IPFT, Stamp Duty, and 18% GST.</div>
            </div>
          </div>
        </div>

        <div class="card-elevated">
          <div class="toggle-pair mb-2">
            <button class="pill-btn ${mode === "signup" ? "active" : ""}" id="tab-auth-signup">Create Free Account</button>
            <button class="pill-btn ${mode === "login" ? "active" : ""}" id="tab-auth-login">Sign In</button>
          </div>

          <h2 style="margin:6px 0 4px;">${mode === "signup" ? "Create Your Free Practice Book" : "Welcome Back"}</h2>
          <p class="text-muted" style="margin:0 0 14px;font-size:12.5px;">
            ${mode === "signup"
              ? "Starts completely fresh with 0 trades and ₹10,00,000 virtual capital."
              : "Sign in to open your strategies, positions, and trade log."}
          </p>

          <form id="auth-form">
            ${mode === "signup" ? `
              <div class="mb-2">
                <div class="kpi-cell-label" style="margin-bottom:4px;">Your Name</div>
                <input type="text" id="auth-name" required placeholder="e.g. Rahul Sharma" style="width:100%;" />
              </div>
            ` : ""}
            <div class="mb-2">
              <div class="kpi-cell-label" style="margin-bottom:4px;">Email Address</div>
              <input type="email" id="auth-email" required placeholder="you@example.com" style="width:100%;" />
            </div>
            <div class="mb-2">
              <div class="kpi-cell-label" style="margin-bottom:4px;">Password</div>
              <input type="password" id="auth-pass" required minlength="6" placeholder="Min 6 characters" style="width:100%;" />
            </div>
            <button type="submit" class="primary" style="width:100%;padding:11px;margin-top:4px;font-size:13.5px;">
              ${mode === "signup" ? "Create Free Account (₹10L · 0 Trades)" : "Sign In"}
            </button>
          </form>

          <div style="text-align:center;margin:14px 0 10px;color:var(--text-dim);font-size:11.5px;">
            Want to preview charts with sample history first?
          </div>

          <button id="btn-demo-login" class="ghost-btn" style="width:100%;padding:9px;font-size:12.5px;">
            ${ICONS.layers} Preview Sample Account (Pre-seeded Demo)
          </button>
        </div>
      </div>
    `;

    document.getElementById("tab-auth-login").addEventListener("click", () => renderAuthPage("login"));
    document.getElementById("tab-auth-signup").addEventListener("click", () => renderAuthPage("signup"));

    document.getElementById("auth-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("auth-email").value.trim();
      const password = document.getElementById("auth-pass").value;
      try {
        if (mode === "signup") {
          const name = document.getElementById("auth-name").value.trim();
          await apiFetch("/api/auth/signup", {
            method: "POST",
            body: JSON.stringify({ name, email, password, visitor_id: getVisitorId() }),
          });
          showToast("Welcome! Your fresh ₹10,00,000 account is ready (0 trades).", "ok");
        } else {
          await apiFetch("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password, visitor_id: getVisitorId() }),
          });
          showToast("Signed in successfully", "ok");
        }
        await window.AppBoot();
      } catch (err) {
        showToast(err.message, "err");
      }
    });

    document.getElementById("btn-demo-login").addEventListener("click", async () => {
      try {
        await apiFetch("/api/auth/demo", {
          method: "POST",
          body: JSON.stringify({ visitor_id: getVisitorId() }),
        });
        showToast("Signed into pre-seeded Demo Account", "ok");
        await window.AppBoot();
      } catch (err) {
        showToast(err.message, "err");
      }
    });
  }

  async function renderStrategiesPage() {
    const root = document.getElementById("page-content");
    await window.AppRefreshStrategies();
    const list = window.AppState.strategies || [];

    root.innerHTML = `
      <div class="flex-between mb-2">
        <div>
          <h2 style="margin:0;">Your Strategies</h2>
          <div class="text-muted" style="font-size:13px;">Each strategy is an isolated ₹10,00,000 practice book with real Indian F&amp;O charges &amp; margin checks.</div>
        </div>
        <button class="primary" id="btn-open-new-strat">+ New Strategy</button>
      </div>

      <div class="card mb-2">
        <div class="grid-3">
          <div><span class="badge indigo">1</span> <strong>Open a strategy</strong><div class="text-muted mt-1" style="font-size:12.5px;">Pick a strategy book below — ready to trade immediately.</div></div>
          <div><span class="badge indigo">2</span> <strong>Simulate &amp; execute</strong><div class="text-muted mt-1" style="font-size:12.5px;">Inspect Expiry, T+0, and T+1 payoff curves with NSE Greeks before executing.</div></div>
          <div><span class="badge indigo">3</span> <strong>Track net P&amp;L</strong><div class="text-muted mt-1" style="font-size:12.5px;">Every fill deducts real Brokerage, STT, GST &amp; exchange charges.</div></div>
        </div>
      </div>

      <div class="grid-2">
        ${list.map((s) => `
          <div class="card-elevated">
            <div class="flex-between">
              <div>
                <h3 style="margin:0;">${esc(s.name)}</h3>
                <div class="text-dim mono" style="font-size:11.5px;">${esc(s.slug)}</div>
              </div>
              <div class="flex-gap">
                <span class="badge indigo">${esc(s.product_mode)}</span>
                <span class="badge green">PRACTICE</span>
              </div>
            </div>

            <div class="grid-3 mt-2" style="padding:10px 0;border-top:1px solid var(--border);border-bottom:1px solid var(--border);">
              <div>
                <div class="kpi-cell-label">Today (Incl. Open)</div>
                <div class="mono ${pnlClass(s.day_pnl)}" style="font-weight:700;">${formatINR(s.day_pnl, true)}</div>
              </div>
              <div>
                <div class="kpi-cell-label">All-Time Net P&amp;L</div>
                <div class="mono ${pnlClass(s.net_pnl)}" style="font-weight:700;">${formatINR(s.net_pnl, true)}</div>
              </div>
              <div>
                <div class="kpi-cell-label">Return / Open Legs</div>
                <div class="mono">${s.return_pct >= 0 ? "+" : ""}${s.return_pct}% · ${s.open_legs_count} legs</div>
              </div>
            </div>

            <div class="flex-between mt-2">
              <div class="flex-gap">
                <button class="primary" data-trade-strat="${s.id}">Trade Terminal</button>
                <button data-log-strat="${s.id}">Trade Log</button>
                <button data-test-strat="${s.id}">Try Test Trade</button>
              </div>
              <button class="ghost-btn" data-reset-strat="${s.id}" style="color:var(--red);">Reset</button>
            </div>
          </div>
        `).join("")}
      </div>
    `;

    document.getElementById("btn-open-new-strat").addEventListener("click", openNewStrategyModal);

    document.querySelectorAll("[data-trade-strat]").forEach((b) => {
      b.addEventListener("click", () => {
        window.AppState.activeStrategyId = Number(b.dataset.tradeStrat);
        window.AppNavigate("terminal");
      });
    });

    document.querySelectorAll("[data-log-strat]").forEach((b) => {
      b.addEventListener("click", () => {
        window.AppState.activeStrategyId = Number(b.dataset.logStrat);
        window.AppNavigate("trade-log");
      });
    });

    document.querySelectorAll("[data-test-strat]").forEach((b) => {
      b.addEventListener("click", async () => {
        b.disabled = true;
        try {
          const res = await apiFetch(`/api/strategies/${b.dataset.testStrat}/test-trade`, { method: "POST" });
          trackEvent("test_trade_run", "strategies");
          showToast(`Test round-trip filled on ${res.symbol}! Check Trade Log.`, "ok");
          await renderStrategiesPage();
        } catch (err) {
          showToast(err.message, "err");
        } finally {
          b.disabled = false;
        }
      });
    });

    document.querySelectorAll("[data-reset-strat]").forEach((b) => {
      b.addEventListener("click", async () => {
        if (!confirm("Reset this strategy book back to ₹10,00,000?")) return;
        try {
          await apiFetch(`/api/strategies/${b.dataset.resetStrat}/reset`, { method: "POST" });
          showToast("Strategy reset to ₹10,00,000", "ok");
          await renderStrategiesPage();
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    });
  }

  function openNewStrategyModal() {
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `
      <div class="modal-card">
        <div class="card-title">
          <span>Create New Strategy Book</span>
          <button class="ghost-btn" id="m-close">×</button>
        </div>
        <form id="m-form">
          <div class="mb-2">
            <div class="kpi-cell-label" style="margin-bottom:4px;">Strategy Name</div>
            <input type="text" id="m-name" required placeholder="e.g. Expiry Iron Condor" style="width:100%;" />
          </div>
          <div class="mb-2">
            <div class="kpi-cell-label" style="margin-bottom:4px;">Mode</div>
            <select id="m-mode" style="width:100%;">
              <option value="POSITIONAL">POSITIONAL (Carries to Expiry)</option>
              <option value="INTRADAY">INTRADAY</option>
            </select>
          </div>
          <button type="submit" class="primary" style="width:100%;padding:10px;">Create Strategy (₹10,00,000)</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector("#m-close").addEventListener("click", () => modal.remove());
    modal.querySelector("#m-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const res = await apiFetch("/api/strategies", {
          method: "POST",
          body: JSON.stringify({
            name: modal.querySelector("#m-name").value.trim(),
            product_mode: modal.querySelector("#m-mode").value,
          }),
        });
        trackEvent("strategy_created", "strategies");
        window.AppState.activeStrategyId = res.strategy.id;
        modal.remove();
        showToast("Strategy created!", "ok");
        await renderStrategiesPage();
      } catch (err) {
        showToast(err.message, "err");
      }
    });
  }

  async function renderPositionsPage() {
    const root = document.getElementById("page-content");
    const data = await apiFetch("/api/positions");
    const sum = data.summary;

    root.innerHTML = `
      <h2 style="margin:0 0 4px;">Open Positions</h2>
      <p class="text-muted" style="margin:0 0 14px;font-size:13px;">Live mark-to-market across all your strategy books.</p>

      <div class="kpi-ribbon">
        <div>
          <div class="kpi-cell-label">Open P&amp;L (Live)</div>
          <div class="kpi-cell-val mono ${pnlClass(sum.open_pnl)}">${formatINR(sum.open_pnl, true)}</div>
        </div>
        <div>
          <div class="kpi-cell-label">Booked Today</div>
          <div class="kpi-cell-val mono ${pnlClass(sum.booked_today)}">${formatINR(sum.booked_today, true)}</div>
        </div>
        <div>
          <div class="kpi-cell-label">Open Legs</div>
          <div class="kpi-cell-val mono">${sum.open_legs}</div>
        </div>
        <div>
          <div class="kpi-cell-label">Pending Orders</div>
          <div class="kpi-cell-val mono">${sum.pending_orders}</div>
        </div>
      </div>

      ${data.books.map((b) => `
        <div class="card mb-2">
          <div class="card-title">
            <div class="flex-gap">
              <span>${esc(b.name)}</span>
              <span class="badge indigo">${esc(b.product_mode)}</span>
              <span class="mono ${pnlClass(b.open_pnl)}">${formatINR(b.open_pnl, true)}</span>
            </div>
            <div class="flex-gap">
              ${b.positions.length ? `<button class="sell-btn" data-sq-book="${b.id}" style="padding:5px 10px;">Square Off Book</button>` : ""}
              <button data-goto-term="${b.id}">Trade / Manage ↗</button>
            </div>
          </div>
          ${!b.positions.length ? `<div class="text-muted" style="font-size:13px;">No open legs in this book.</div>` : `
            <div style="overflow-x:auto;">
              <table>
                <thead><tr><th>Instrument</th><th>Expiry</th><th>Qty</th><th>Avg</th><th>LTP</th><th>Open P&amp;L</th><th></th></tr></thead>
                <tbody>
                  ${b.positions.map((p) => `
                    <tr>
                      <td class="mono"><strong>${esc(p.symbol)}</strong> <span class="badge">${p.option_type}</span></td>
                      <td class="mono">${esc(p.expiry)}</td>
                      <td class="mono ${p.net_qty > 0 ? "text-green" : "text-red"}">${p.net_qty}</td>
                      <td class="mono">₹${p.avg_price.toFixed(2)}</td>
                      <td class="mono">₹${p.ltp.toFixed(2)}</td>
                      <td class="mono ${pnlClass(p.open_pnl)}">${formatINR(p.open_pnl, true)}</td>
                      <td><button data-sq-book="${b.id}" data-sq-sym="${esc(p.symbol)}" style="padding:4px 9px;font-size:12px;">Exit</button></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          `}
        </div>
      `).join("")}

      <div class="card">
        <div class="card-title">Pending Working Orders (${data.pending_orders.length})</div>
        ${!data.pending_orders.length ? `<div class="text-muted" style="font-size:13px;">No working limit / SL / target orders.</div>` : `
          <table>
            <thead><tr><th>Time</th><th>Book</th><th>Contract</th><th>Side</th><th>Qty</th><th>Trigger / Limit</th><th>Role</th><th></th></tr></thead>
            <tbody>
              ${data.pending_orders.map((o) => `
                <tr>
                  <td class="mono" style="font-size:11.5px;">${esc(o.placed_at_ist)}</td>
                  <td>${esc(o.strategy_name)}</td>
                  <td class="mono">${esc(o.symbol)}</td>
                  <td class="mono ${o.side === "BUY" ? "text-green" : "text-red"}">${o.side}</td>
                  <td class="mono">${o.qty}</td>
                  <td class="mono">₹${Number(o.limit_price || 0).toFixed(2)}</td>
                  <td><span class="badge amber">${esc(o.oco_role || "LIMIT")}</span></td>
                  <td><button data-cancel-pos-ord="${o.id}" style="padding:3px 8px;">Cancel</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        `}
      </div>
    `;

    document.querySelectorAll("[data-goto-term]").forEach((b) => {
      b.addEventListener("click", () => {
        window.AppState.activeStrategyId = Number(b.dataset.gotoTerm);
        window.AppNavigate("terminal");
      });
    });

    document.querySelectorAll("[data-sq-book]").forEach((b) => {
      b.addEventListener("click", async () => {
        try {
          await apiFetch("/api/positions/square-off", {
            method: "POST",
            body: JSON.stringify({
              strategy_id: Number(b.dataset.sqBook),
              symbol: b.dataset.sqSym || null,
            }),
          });
          trackEvent("position_squared_off", "positions");
          showToast("Position squared off", "ok");
          await renderPositionsPage();
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    });

    document.querySelectorAll("[data-cancel-pos-ord]").forEach((b) => {
      b.addEventListener("click", async () => {
        try {
          await apiFetch(`/api/orders/${b.dataset.cancelPosOrd}`, { method: "DELETE" });
          showToast("Working order cancelled", "ok");
          await renderPositionsPage();
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    });
  }

  function renderCumChartSvg(points) {
    if (!points || !points.length) {
      return `<div class="text-muted" style="padding:30px;text-align:center;">No closed trades yet.</div>`;
    }
    const w = 700, h = 190, padL = 62, padR = 16, padT = 16, padB = 26;
    const vals = [0, ...points.map((p) => p.cumulative_pnl)];
    let minY = Math.min(...vals), maxY = Math.max(...vals);
    if (Math.abs(maxY - minY) < 50) { maxY += 500; minY -= 500; }
    const xOf = (i) => padL + (i / Math.max(points.length - 1, 1)) * (w - padL - padR);
    const yOf = (v) => padT + ((maxY - v) / Math.max(maxY - minY, 1)) * (h - padT - padB);
    const zeroY = yOf(0);
    const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(p.cumulative_pnl).toFixed(1)}`).join(" ");
    const area = `${linePath} L${xOf(points.length - 1).toFixed(1)},${zeroY.toFixed(1)} L${xOf(0).toFixed(1)},${zeroY.toFixed(1)} Z`;
    const lastVal = points[points.length - 1].cumulative_pnl;
    const stroke = lastVal >= 0 ? "#10b981" : "#f43f5e";
    const fill = lastVal >= 0 ? "rgba(16,185,129,0.22)" : "rgba(244,63,94,0.22)";

    return `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;background:#0b0f19;border-radius:10px;border:1px solid var(--border);">
        <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${w - padR}" y2="${zeroY.toFixed(1)}" stroke="rgba(255,255,255,0.2)" stroke-dasharray="4,4" />
        <text x="${padL - 8}" y="${(zeroY + 4).toFixed(1)}" text-anchor="end" fill="#64748b" font-size="10.5" font-family="var(--font-mono)">₹0</text>
        <text x="${padL - 8}" y="${padT + 10}" text-anchor="end" fill="#64748b" font-size="10.5" font-family="var(--font-mono)">${formatCompactINR(maxY)}</text>
        <path d="${area}" fill="${fill}" />
        <path d="${linePath}" fill="none" stroke="${stroke}" stroke-width="2.2" />
        ${points.map((p, i) => `<circle cx="${xOf(i).toFixed(1)}" cy="${yOf(p.cumulative_pnl).toFixed(1)}" r="3.5" fill="${stroke}" />`).join("")}
      </svg>
    `;
  }

  async function renderTradeLogPage() {
    const root = document.getElementById("page-content");
    const strategies = window.AppState.strategies || [];
    const selId = window.AppState.logFilterStrategyId || "";
    const data = await apiFetch(`/api/trade-log${selId ? `?strategy_id=${selId}` : ""}`);
    const k = data.kpis;
    const ch = data.charges_breakdown;

    const dailyByDate = {};
    for (const d of data.daily_pnl) dailyByDate[d.day] = d;

    const monthPrefix = data.current_month;
    const [yr, mo] = monthPrefix.split("-").map(Number);
    const daysInMonth = new Date(yr, mo, 0).getDate();
    const firstWeekday = (new Date(yr, mo - 1, 1).getDay() + 6) % 7;

    const calCells = [];
    for (let i = 0; i < firstWeekday; i++) calCells.push(`<div></div>`);
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${monthPrefix}-${String(d).padStart(2, "0")}`;
      const info = dailyByDate[ds];
      const cls = info ? (info.net_pnl >= 0 ? "profit" : "loss") : "";
      calCells.push(`
        <div class="cal-day ${cls}" data-cal-day="${ds}">
          <span class="mono" style="font-weight:700;">${d}</span>
          ${info ? `<span class="mono" style="font-size:10px;">${formatCompactINR(info.net_pnl)}</span>` : ""}
        </div>
      `);
    }

    root.innerHTML = `
      <div class="flex-between mb-2">
        <div>
          <h2 style="margin:0;">Trade Log &amp; Analytics</h2>
          <div class="text-muted" style="font-size:13px;">Every fill, rejection, tax breakdown, and booked day-by-day P&amp;L.</div>
        </div>
        <div class="flex-gap">
          <select id="sel-log-strat">
            <option value="">All Strategies Combined</option>
            ${strategies.map((s) => `<option value="${s.id}" ${String(s.id) === String(selId) ? "selected" : ""}>${esc(s.name)}</option>`).join("")}
          </select>
          <button id="btn-export-csv">Download CSV ↓</button>
        </div>
      </div>

      <div class="grid-5 mb-2">
        <div class="card">
          <div class="kpi-cell-label">All-Time Net P&amp;L</div>
          <div class="kpi-cell-val mono ${pnlClass(k.all_time_net_pnl)}">${formatINR(k.all_time_net_pnl, true)}</div>
          <div class="text-dim" style="font-size:11.5px;">${k.closed_trips} closed trips</div>
        </div>
        <div class="card">
          <div class="kpi-cell-label">Winning Days</div>
          <div class="kpi-cell-val mono">${k.winning_days_pct}%</div>
          <div class="text-dim" style="font-size:11.5px;">${k.up_days} up · ${k.down_days} down · ${k.total_days} days</div>
        </div>
        <div class="card">
          <div class="kpi-cell-label">Best Day</div>
          <div class="kpi-cell-val mono text-green">${k.best_day ? formatINR(k.best_day.net_pnl, true) : "—"}</div>
          <div class="text-dim mono" style="font-size:11.5px;">${k.best_day ? k.best_day.day : ""}</div>
        </div>
        <div class="card">
          <div class="kpi-cell-label">Worst Day</div>
          <div class="kpi-cell-val mono ${k.worst_day ? pnlClass(k.worst_day.net_pnl) : ""}">${k.worst_day ? formatINR(k.worst_day.net_pnl, true) : "—"}</div>
          <div class="text-dim mono" style="font-size:11.5px;">${k.worst_day ? k.worst_day.day : ""}</div>
        </div>
        <div class="card">
          <div class="kpi-cell-label">Avg / Trading Day</div>
          <div class="kpi-cell-val mono ${pnlClass(k.avg_per_day)}">${formatINR(k.avg_per_day, true)}</div>
          <div class="text-dim" style="font-size:11.5px;">Charges ₹${k.closed_charges.toFixed(2)}</div>
        </div>
      </div>

      <div class="card mb-2">
        <div class="card-title">Cumulative Booked P&amp;L</div>
        ${renderCumChartSvg(data.cumulative_pnl)}
      </div>

      <div class="grid-2 mb-2">
        <div class="card">
          <div class="card-title"><span>P&amp;L Calendar (${esc(monthPrefix)})</span><span class="text-dim" style="font-size:11.5px;">Click a day</span></div>
          <div class="cal-grid" style="margin-bottom:6px;text-align:center;font-size:11px;color:var(--text-dim);">
            <div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div><div>Sun</div>
          </div>
          <div class="cal-grid">${calCells.join("")}</div>
        </div>

        <div class="card" id="cal-day-detail">
          <div class="card-title">Day Detail</div>
          <div class="text-muted">Click any coloured day on the calendar to inspect its closed trades and charges.</div>
        </div>
      </div>

      <div class="card mb-2">
        <div class="card-title">Indian F&amp;O Charges &amp; Tax Stack (${ch.filled_count} filled orders)</div>
        <div class="grid-4">
          <div><div class="kpi-cell-label">Brokerage</div><div class="mono">₹${ch.brokerage.toFixed(2)}</div></div>
          <div><div class="kpi-cell-label">STT</div><div class="mono">₹${ch.stt.toFixed(2)}</div></div>
          <div><div class="kpi-cell-label">Exchange Txn</div><div class="mono">₹${ch.exchange_txn.toFixed(2)}</div></div>
          <div><div class="kpi-cell-label">SEBI + IPFT</div><div class="mono">₹${(ch.sebi + ch.ipft).toFixed(2)}</div></div>
          <div><div class="kpi-cell-label">Stamp Duty</div><div class="mono">₹${ch.stamp_duty.toFixed(2)}</div></div>
          <div><div class="kpi-cell-label">GST (18%)</div><div class="mono">₹${ch.gst.toFixed(2)}</div></div>
          <div><div class="kpi-cell-label">Deducted (Closed)</div><div class="mono">₹${ch.closed_deducted.toFixed(2)}</div></div>
          <div><div class="kpi-cell-label">Accrued (Open)</div><div class="mono">₹${ch.open_accrued.toFixed(2)}</div></div>
        </div>
      </div>

      <div class="card">
        <div class="card-title">Orders Audit Ledger (Recent ${data.orders.length})</div>
        <div class="chain-wrap" style="max-height:420px;">
          <table>
            <thead>
              <tr><th>Time (IST)</th><th>Book</th><th>Contract</th><th>Side</th><th>Qty</th><th>Price</th><th>Charges</th><th>Result</th><th>Note</th></tr>
            </thead>
            <tbody>
              ${data.orders.map((o) => `
                <tr>
                  <td class="mono" style="font-size:11.5px;">${esc(o.placed_at_ist)}</td>
                  <td>${esc(o.strategy_name)}</td>
                  <td class="mono">${esc(o.symbol)}</td>
                  <td class="mono ${o.side === "BUY" ? "text-green" : "text-red"}">${o.side}</td>
                  <td class="mono">${o.qty}</td>
                  <td class="mono">₹${Number(o.fill_price || o.limit_price || 0).toFixed(2)}</td>
                  <td class="mono">₹${Number(o.total_charges || 0).toFixed(2)}</td>
                  <td><span class="badge ${o.status === "FILLED" ? "green" : o.status === "WORKING" ? "amber" : "red"}">${o.status}</span></td>
                  <td class="text-muted" style="font-size:11.5px;">${esc(o.reject_reason || "—")}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById("sel-log-strat").addEventListener("change", async (e) => {
      window.AppState.logFilterStrategyId = e.target.value;
      await renderTradeLogPage();
    });

    document.getElementById("btn-export-csv").addEventListener("click", () => {
      trackEvent("csv_exported", "trade-log");
      window.location.href = `/api/trade-log/csv${selId ? `?strategy_id=${selId}` : ""}`;
    });

    document.querySelectorAll("[data-cal-day]").forEach((el) => {
      el.addEventListener("click", () => {
        document.querySelectorAll("[data-cal-day]").forEach((x) => x.classList.remove("selected"));
        el.classList.add("selected");
        const ds = el.dataset.calDay;
        const info = dailyByDate[ds];
        const detail = document.getElementById("cal-day-detail");
        if (!info) {
          detail.innerHTML = `<div class="card-title">Day Detail — ${esc(ds)}</div><div class="text-muted">No closed trades on this day.</div>`;
          return;
        }
        detail.innerHTML = `
          <div class="card-title">
            <span>Day Detail — ${esc(ds)}</span>
            <span class="mono ${pnlClass(info.net_pnl)}">${formatINR(info.net_pnl, true)}</span>
          </div>
          <table>
            <thead><tr><th>Contract</th><th>Qty</th><th>Entry</th><th>Exit</th><th>Net P&amp;L</th></tr></thead>
            <tbody>
              ${info.trades.map((t) => `
                <tr>
                  <td class="mono" style="font-size:11.5px;">${esc(t.symbol)}</td>
                  <td class="mono">${t.qty}</td>
                  <td class="mono">₹${t.entry_price.toFixed(2)}</td>
                  <td class="mono">₹${t.exit_price.toFixed(2)}</td>
                  <td class="mono ${pnlClass(t.net_pnl)}">${formatINR(t.net_pnl, true)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        `;
      });
    });
  }

  function renderHelpPage() {
    const root = document.getElementById("page-content");
    root.innerHTML = `
      <h2 style="margin:0 0 6px;">How TradeDesk Paper Works</h2>
      <p class="text-muted" style="margin:0 0 16px;">Plain-English guide to realistic Indian F&amp;O paper trading.</p>

      <div class="grid-2">
        <div class="card">
          <div class="card-title">1. T+0, T+1 &amp; Expiry Projected Payoff</div>
          <p class="text-muted">
            Suppose it is <strong>1 DTE</strong> and NIFTY is at <strong>25,000</strong>. If NIFTY suddenly jumps to <strong>25,300</strong>:
          </p>
          <ul class="text-muted" style="padding-left:18px;">
            <li><strong>At Expiry (Solid Line):</strong> Shows exact final intrinsic payoff at 3:30 PM on expiry day.</li>
            <li><strong>T+0 Today (Cyan Dashed):</strong> Reprices every leg using live NSE Implied Volatility (IV) &amp; Greeks if spot jumps right now.</li>
            <li><strong>T+1 Tomorrow (Amber Dotted):</strong> Advances time by 1 day (Theta decay) so you see tomorrow's expected P&amp;L at any spot!</li>
          </ul>
        </div>

        <div class="card">
          <div class="card-title">2. Live NSE 30s Feed vs 24/7 Practice Mode</div>
          <p class="text-muted">
            During <strong>09:15–15:30 IST</strong> on trading days, the server polls NSE's Option Chain &amp; Greeks every 30 seconds for ATM ± 20 strikes.
          </p>
          <p class="text-muted">
            Outside market hours (evenings/weekends), keep <strong>24/7 Practice Mode</strong> turned ON in the top header so simulated ticks stay active and you can test strategies anytime.
          </p>
        </div>

        <div class="card">
          <div class="card-title">3. Real Indian F&amp;O Charges &amp; Margin</div>
          <p class="text-muted">
            Every order deducts <strong>₹20 brokerage</strong>, <strong>STT</strong>, <strong>Exchange Txn</strong>, <strong>SEBI</strong>, <strong>IPFT</strong>, <strong>Stamp Duty</strong>, and <strong>18% GST</strong>.
          </p>
          <p class="text-muted">
            Selling options requires ±6.5% stress + 2% exposure margin. Adding a protective buy leg in a <strong>Basket</strong> automatically reduces margin (hedge relief).
          </p>
        </div>

        <div class="card">
          <div class="card-title">4. Glossary</div>
          <div class="text-muted" style="font-size:13px;">
            <div><strong>Delta (Δ):</strong> Option price change for a 1-point move in Spot.</div>
            <div class="mt-1"><strong>Theta (Θ):</strong> Time decay per day (positive for option sellers).</div>
            <div class="mt-1"><strong>Vega (V):</strong> Price change for a 1% jump in IV.</div>
            <div class="mt-1"><strong>PoP (%):</strong> Estimated Probability of Profit at expiry based on current IV &amp; DTE.</div>
            <div class="mt-1"><strong>OCO:</strong> One-Cancels-Other — setting both Stop-Loss &amp; Target cancels the other once one hits.</div>
          </div>
        </div>
      </div>
    `;
  }

  async function renderAdminPage() {
    const root = document.getElementById("page-content");
    try {
      const data = await apiFetch("/api/admin/analytics");
      const s = data.summary;

      root.innerHTML = `
        <div class="flex-between mb-2">
          <div>
            <h2 style="margin:0;">Admin Tester Analytics</h2>
            <div class="text-muted" style="font-size:13px;">Live tracking of visitors, signups, funnel drop-off, and feature clicks across your testers.</div>
          </div>
          <button id="btn-refresh-admin">↻ Refresh</button>
        </div>

        <div class="grid-4 mb-2">
          <div class="card"><div class="kpi-cell-label">Total Visitors</div><div class="kpi-cell-val mono">${s.total_visitors}</div></div>
          <div class="card"><div class="kpi-cell-label">Active (Last 24h)</div><div class="kpi-cell-val mono text-cyan">${s.active_24h}</div></div>
          <div class="card"><div class="kpi-cell-label">Registered Traders</div><div class="kpi-cell-val mono text-green">${s.total_signups}</div></div>
          <div class="card"><div class="kpi-cell-label">Total Clicks / Events</div><div class="kpi-cell-val mono">${s.total_events}</div></div>
        </div>

        <div class="grid-2 mb-2">
          <div class="card">
            <div class="card-title">Tester Conversion Funnel</div>
            ${data.funnel.map((f) => {
              const pct = s.total_visitors ? Math.round((f.count / s.total_visitors) * 100) : 0;
              return `
                <div class="mb-2">
                  <div class="flex-between" style="font-size:12.5px;">
                    <span>${esc(f.stage)}</span>
                    <span class="mono">${f.count} (${pct}%)</span>
                  </div>
                  <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:var(--accent);"></div></div>
                </div>
              `;
            }).join("")}
          </div>

          <div class="card">
            <div class="card-title">Where Testers Clicked Most</div>
            <table>
              <thead><tr><th>Feature / Event</th><th>Total Clicks</th><th>Unique Users</th></tr></thead>
              <tbody>
                ${data.top_events.map((ev) => `
                  <tr>
                    <td class="mono">${esc(ev.event_name)}</td>
                    <td class="mono">${ev.clicks}</td>
                    <td class="mono">${ev.unique_users}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-title">Registered Testers (${data.registered_traders.length})</div>
            <div class="chain-wrap" style="max-height:320px;">
              <table>
                <thead><tr><th>Name</th><th>Email</th><th>Books</th><th>Orders</th></tr></thead>
                <tbody>
                  ${data.registered_traders.map((u) => `
                    <tr>
                      <td>${esc(u.name)}</td>
                      <td class="mono" style="font-size:11.5px;">${esc(u.email)}</td>
                      <td class="mono">${u.strategies_count}</td>
                      <td class="mono">${u.orders_count}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <div class="card-title">Live Click Stream (Latest 40)</div>
            <div class="chain-wrap" style="max-height:320px;">
              <table>
                <thead><tr><th>Event</th><th>Page</th><th>User</th><th>Time</th></tr></thead>
                <tbody>
                  ${data.recent_events.map((e) => `
                    <tr>
                      <td class="mono">${esc(e.event_name)}</td>
                      <td>${esc(e.page)}</td>
                      <td>${esc(e.user_name || e.visitor_id.slice(0, 8))}</td>
                      <td class="mono" style="font-size:11px;">${esc(e.created_at.slice(11, 19))}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      document.getElementById("btn-refresh-admin").addEventListener("click", renderAdminPage);
    } catch (err) {
      root.innerHTML = `<div class="card text-red">${esc(err.message)}</div>`;
    }
  }

  window.TDPages = {
    renderAuthPage,
    renderStrategiesPage,
    renderPositionsPage,
    renderTradeLogPage,
    renderHelpPage,
    renderAdminPage,
  };
})();
