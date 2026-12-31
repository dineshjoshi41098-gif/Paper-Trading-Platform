(() => {
  const { apiFetch, trackEvent, showToast, formatINR, formatCompactINR, pnlClass, esc } = window.TD;
  const { renderPayoffChart } = window.TDPayoff;

  const state = {
    underlying: "NIFTY",
    expiry: null,
    rightTab: "build",
    payoffMode: "live",
    showGreeks: true,
    chainFilter: "",
    side: "BUY",
    optionType: "CE",
    strike: 25450,
    lots: 1,
    limitPrice: "",
    restUntilFilled: true,
    slPrice: "",
    targetPrice: "",
    basket: [],
    targetSpot: null,
    daysForward: 1,
    ivShiftPct: 0,
    tickers: [],
    chain: null,
    prevQuotes: {},
    payoff: null,
    positionsData: null,
  };

  function getChainRow(strike) {
    if (!state.chain || !state.chain.rows) return null;
    return state.chain.rows.find((r) => Math.abs(r.strike - strike) < 0.01) || null;
  }

  function currentSelectedLtp() {
    if (state.optionType === "FUT") return state.chain ? state.chain.futures_ltp : 0;
    const row = getChainRow(state.strike);
    if (!row) return 0;
    return state.optionType === "CE" ? row.call_ltp : row.put_ltp;
  }

  function applyPreset(presetKey) {
    if (!state.chain) return;
    const step = state.chain.strike_step;
    const atm = Math.round(state.chain.spot / step) * step;
    const exp = state.chain.selected_expiry;
    const u = state.underlying;

    const presets = {
      straddle: [
        { underlying: u, expiry: exp, strike: atm, option_type: "CE", side: "SELL", lots: 1 },
        { underlying: u, expiry: exp, strike: atm, option_type: "PE", side: "SELL", lots: 1 },
      ],
      strangle: [
        { underlying: u, expiry: exp, strike: atm + 3 * step, option_type: "CE", side: "SELL", lots: 1 },
        { underlying: u, expiry: exp, strike: atm - 3 * step, option_type: "PE", side: "SELL", lots: 1 },
      ],
      iron_condor: [
        { underlying: u, expiry: exp, strike: atm - 2 * step, option_type: "PE", side: "SELL", lots: 1 },
        { underlying: u, expiry: exp, strike: atm - 5 * step, option_type: "PE", side: "BUY", lots: 1 },
        { underlying: u, expiry: exp, strike: atm + 2 * step, option_type: "CE", side: "SELL", lots: 1 },
        { underlying: u, expiry: exp, strike: atm + 5 * step, option_type: "CE", side: "BUY", lots: 1 },
      ],
      bull_call: [
        { underlying: u, expiry: exp, strike: atm, option_type: "CE", side: "BUY", lots: 1 },
        { underlying: u, expiry: exp, strike: atm + 3 * step, option_type: "CE", side: "SELL", lots: 1 },
      ],
      bear_put: [
        { underlying: u, expiry: exp, strike: atm, option_type: "PE", side: "BUY", lots: 1 },
        { underlying: u, expiry: exp, strike: atm - 3 * step, option_type: "PE", side: "SELL", lots: 1 },
      ],
    };

    const legs = presets[presetKey];
    if (!legs) return;
    state.basket = legs.map((l) => ({
      ...l,
      order_type: "MARKET",
      limit_price: null,
      rest_until_filled: true,
      sl_price: null,
      target_price: null,
    }));
    trackEvent("preset_applied", "terminal", { preset: presetKey, underlying: u });
    refreshPayoffAndRender();
    showToast(`Loaded ${presetKey.replace("_", " ").toUpperCase()} into Basket`, "ok");
  }

  function addCurrentLegToBasket() {
    if (!state.chain) return;
    const lp = state.limitPrice.trim() ? Number(state.limitPrice) : null;
    const sl = state.slPrice.trim() ? Number(state.slPrice) : null;
    const tg = state.targetPrice.trim() ? Number(state.targetPrice) : null;
    const leg = {
      underlying: state.underlying,
      expiry: state.chain.selected_expiry,
      strike: state.optionType === "FUT" ? state.chain.spot : Number(state.strike),
      option_type: state.optionType,
      side: state.side,
      lots: Number(state.lots),
      order_type: lp ? "LIMIT" : "MARKET",
      limit_price: lp,
      rest_until_filled: state.restUntilFilled,
      sl_price: sl,
      target_price: tg,
    };
    state.basket.push(leg);
    trackEvent("leg_added", "terminal", { underlying: leg.underlying, side: leg.side, option_type: leg.option_type });
    refreshPayoffAndRender();
  }

  async function executeSingleNow() {
    if (!state.chain || !window.AppState.activeStrategyId) return;
    const lp = state.limitPrice.trim() ? Number(state.limitPrice) : null;
    const sl = state.slPrice.trim() ? Number(state.slPrice) : null;
    const tg = state.targetPrice.trim() ? Number(state.targetPrice) : null;
    const leg = {
      underlying: state.underlying,
      expiry: state.chain.selected_expiry,
      strike: state.optionType === "FUT" ? state.chain.spot : Number(state.strike),
      option_type: state.optionType,
      side: state.side,
      lots: Number(state.lots),
      order_type: lp ? "LIMIT" : "MARKET",
      limit_price: lp,
      rest_until_filled: state.restUntilFilled,
      sl_price: sl,
      target_price: tg,
    };
    try {
      await apiFetch(`/api/strategies/${window.AppState.activeStrategyId}/orders`, {
        method: "POST",
        body: JSON.stringify({ legs: [leg] }),
      });
      trackEvent("order_placed", "terminal", { underlying: leg.underlying, side: leg.side, option_type: leg.option_type });
      showToast(`${leg.side} ${leg.lots} lot ${leg.underlying} ${leg.option_type === "FUT" ? "FUT" : leg.strike + " " + leg.option_type} executed!`, "ok");
      await window.AppRefreshStrategies();
      await loadTerminalData();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  async function executeBasket() {
    if (!state.basket.length || !window.AppState.activeStrategyId) return;
    try {
      await apiFetch(`/api/strategies/${window.AppState.activeStrategyId}/orders`, {
        method: "POST",
        body: JSON.stringify({ legs: state.basket }),
      });
      trackEvent("basket_executed", "terminal", { legs_count: state.basket.length, underlying: state.underlying });
      showToast(`Executed ${state.basket.length}-leg basket!`, "ok");
      state.basket = [];
      await window.AppRefreshStrategies();
      await loadTerminalData();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  async function refreshPayoff() {
    if (!state.chain) return;
    const stratId = window.AppState.activeStrategyId;
    const legsPayload = state.basket.map((l) => ({
      underlying: l.underlying,
      expiry: l.expiry,
      strike: l.strike,
      option_type: l.option_type,
      side: l.side,
      lots: l.lots,
      entry_price: l.limit_price || null,
    }));
    state.payoff = await apiFetch("/api/market/payoff", {
      method: "POST",
      body: JSON.stringify({
        underlying: state.underlying,
        legs: legsPayload,
        strategy_id: stratId,
        include_open_positions: state.payoffMode === "live",
        target_spot: state.targetSpot || state.chain.spot,
        days_forward: state.daysForward,
        iv_shift_pct: state.ivShiftPct,
      }),
    });
  }

  async function refreshPayoffAndRender() {
    try {
      await refreshPayoff();
      renderTerminalView();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  async function loadTerminalData() {
    const prevSnapshot = state.chain && state.chain.underlying === state.underlying ? state.chain.rows : [];
    const prevMap = {};
    for (const r of prevSnapshot) {
      prevMap[r.strike] = { call_ltp: r.call_ltp, put_ltp: r.put_ltp };
    }

    const [tickersRes, chainRes, posRes] = await Promise.all([
      apiFetch("/api/market/tickers"),
      apiFetch(`/api/market/chain?underlying=${encodeURIComponent(state.underlying)}${state.expiry ? `&expiry=${encodeURIComponent(state.expiry)}` : ""}`),
      apiFetch(`/api/positions${window.AppState.activeStrategyId ? `?strategy_id=${window.AppState.activeStrategyId}` : ""}`),
    ]);
    state.tickers = tickersRes.tickers || [];
    state.prevQuotes = prevMap;
    state.chain = chainRes;
    state.positionsData = posRes;

    if (!state.expiry || !chainRes.expiries.includes(state.expiry)) {
      state.expiry = chainRes.selected_expiry;
    }
    const step = chainRes.strike_step;
    if (!getChainRow(state.strike)) {
      state.strike = Math.round(chainRes.spot / step) * step;
    }
    if (!state.targetSpot) {
      state.targetSpot = Math.round(chainRes.spot);
    }

    await refreshPayoff();
    renderTerminalView();
  }

  function renderRightBuildTab() {
    const chain = state.chain;
    const lotSize = chain.lot_size;
    const ltp = currentSelectedLtp();
    const step = chain.strike_step;

    return `
      <div class="mb-2">
        <div class="kpi-cell-label" style="margin-bottom:6px;">1-Click Strategy Presets</div>
        <div class="flex-gap">
          <button class="pill-btn" data-preset="straddle">Short Straddle</button>
          <button class="pill-btn" data-preset="strangle">Short Strangle</button>
          <button class="pill-btn" data-preset="iron_condor">Iron Condor</button>
          <button class="pill-btn" data-preset="bull_call">Bull Call Spread</button>
          <button class="pill-btn" data-preset="bear_put">Bear Put Spread</button>
        </div>
      </div>

      <div class="mb-2">
        <div class="kpi-cell-label" style="margin-bottom:6px;">Expiry (${esc(chain.dte_days.toFixed(1))} DTE)</div>
        <div class="flex-gap">
          ${chain.expiries.map((exp) => `
            <button class="pill-btn ${exp === chain.selected_expiry ? "active" : ""}" data-expiry="${esc(exp)}">${esc(exp.slice(5))}</button>
          `).join("")}
        </div>
      </div>

      <div class="toggle-pair mb-2">
        <button class="${state.side === "BUY" ? "buy-btn" : ""}" id="btn-side-buy">Buy</button>
        <button class="${state.side === "SELL" ? "sell-btn" : ""}" id="btn-side-sell">Sell</button>
      </div>

      <div class="toggle-triple mb-2">
        <button class="pill-btn ${state.optionType === "CE" ? "active" : ""}" data-opttype="CE">Call (CE)</button>
        <button class="pill-btn ${state.optionType === "PE" ? "active" : ""}" data-opttype="PE">Put (PE)</button>
        <button class="pill-btn ${state.optionType === "FUT" ? "active" : ""}" data-opttype="FUT">Future</button>
      </div>

      <div class="grid-2 mb-2">
        <div>
          <div class="flex-between" style="font-size:11px;color:var(--text-dim);margin-bottom:4px;">
            <span>STRIKE</span>
            <a href="#" id="btn-jump-atm">Jump ATM</a>
          </div>
          <div class="stepper">
            <button id="btn-strike-minus">-</button>
            <input type="number" id="inp-strike" value="${state.strike}" step="${step}" ${state.optionType === "FUT" ? "disabled" : ""} />
            <button id="btn-strike-plus">+</button>
          </div>
          <div class="text-muted mono mt-1" style="font-size:11.5px;">LTP ₹${ltp.toFixed(2)}</div>
        </div>
        <div>
          <div class="flex-between" style="font-size:11px;color:var(--text-dim);margin-bottom:4px;">
            <span>LOTS</span>
            <span class="mono">${state.lots * lotSize} qty</span>
          </div>
          <div class="stepper">
            <button id="btn-lots-minus">-</button>
            <input type="number" id="inp-lots" value="${state.lots}" min="1" max="500" />
            <button id="btn-lots-plus">+</button>
          </div>
          <div class="text-muted mono mt-1" style="font-size:11.5px;">1 lot = ${lotSize}</div>
        </div>
      </div>

      <div class="mb-2">
        <div class="kpi-cell-label" style="margin-bottom:4px;">Limit Price (Blank = Market)</div>
        <input type="number" step="0.05" id="inp-limit" placeholder="Market (₹${ltp.toFixed(2)})" value="${esc(state.limitPrice)}" style="width:100%;" />
        <label class="flex-gap mt-1" style="font-size:11.5px;color:var(--text-muted);cursor:pointer;">
          <input type="checkbox" id="chk-rest" ${state.restUntilFilled ? "checked" : ""} />
          Rest until my price is reached (working limit order)
        </label>
      </div>

      <div class="grid-2 mb-2">
        <div>
          <div class="kpi-cell-label" style="margin-bottom:4px;">Stop-Loss (Optional)</div>
          <input type="number" step="0.05" id="inp-sl" placeholder="SL price" value="${esc(state.slPrice)}" style="width:100%;" />
        </div>
        <div>
          <div class="kpi-cell-label" style="margin-bottom:4px;">Target (Optional)</div>
          <input type="number" step="0.05" id="inp-target" placeholder="Target price" value="${esc(state.targetPrice)}" style="width:100%;" />
        </div>
      </div>

      <div class="toggle-pair">
        <button class="primary" id="btn-add-basket">+ Add to Basket</button>
        <button id="btn-exec-single">${state.side} Now (${state.lots}L)</button>
      </div>
    `;
  }

  function renderRightChainTab() {
    const chain = state.chain;
    const spot = chain.spot;
    const atm = Math.round(spot / chain.strike_step) * chain.strike_step;
    const maxOi = Math.max(1, ...chain.rows.map((r) => Math.max(r.call_oi, r.put_oi)));
    const filteredRows = chain.rows.filter((r) =>
      state.chainFilter ? String(Math.round(r.strike)).includes(state.chainFilter.trim()) : true
    );

    return `
      <div class="flex-between mb-2">
        <div class="flex-gap">
          <span class="badge indigo">PCR <strong class="mono">${chain.pcr}</strong></span>
          <span class="badge">Max Pain <strong class="mono">${Math.round(chain.max_pain)}</strong></span>
          <span class="badge ${chain.source === "NSE_LIVE" ? "green" : "amber"}">${chain.source === "NSE_LIVE" ? "NSE Live" : "Practice Feed"} · ${chain.age_seconds}s</span>
        </div>
        <div class="flex-gap">
          <input type="text" id="inp-chain-search" placeholder="Strike..." value="${esc(state.chainFilter)}" style="width:90px;padding:5px 8px;" />
          <label style="font-size:11.5px;color:var(--text-muted);cursor:pointer;">
            <input type="checkbox" id="chk-show-greeks" ${state.showGreeks ? "checked" : ""} /> Greeks
          </label>
        </div>
      </div>

      <div class="chain-wrap">
        <table>
          <thead>
            <tr>
              ${state.showGreeks ? "<th>IV / Δ</th>" : ""}
              <th>Call OI</th>
              <th>Call LTP</th>
              <th style="text-align:center;">Strike</th>
              <th>Put LTP</th>
              <th>Put OI</th>
              ${state.showGreeks ? "<th>IV / Δ</th>" : ""}
            </tr>
          </thead>
          <tbody>
            ${filteredRows.map((r) => {
              const isAtm = Math.abs(r.strike - atm) < 0.01;
              const callItm = r.strike < spot && !isAtm;
              const putItm = r.strike > spot && !isAtm;
              const ceBarW = Math.round((r.call_oi / maxOi) * 100);
              const peBarW = Math.round((r.put_oi / maxOi) * 100);

              const prev = state.prevQuotes[r.strike];
              const ceFlash = prev && r.call_ltp > prev.call_ltp ? "flash-up" : prev && r.call_ltp < prev.call_ltp ? "flash-down" : "";
              const peFlash = prev && r.put_ltp > prev.put_ltp ? "flash-up" : prev && r.put_ltp < prev.put_ltp ? "flash-down" : "";

              return `
                <tr class="${isAtm ? "atm-row" : ""}">
                  ${state.showGreeks ? `<td class="mono text-muted ${callItm ? "itm-cell" : ""}" style="font-size:11px;">${r.call_iv.toFixed(1)}% / ${r.call_delta.toFixed(2)}</td>` : ""}
                  <td class="oi-cell mono ${callItm ? "itm-cell" : ""}" style="font-size:11.5px;">
                    <div class="oi-bar" style="right:0;width:${ceBarW}%;background:var(--red);"></div>
                    ${(r.call_oi / 100000).toFixed(1)}L
                  </td>
                  <td class="${callItm ? "itm-cell" : ""} ${ceFlash}">
                    <div class="flex-gap" style="gap:4px;">
                      <span class="mono" style="min-width:48px;">${r.call_ltp.toFixed(2)}</span>
                      <button class="mini-bs mini-b" data-quick-bs="BUY" data-quick-type="CE" data-quick-strike="${r.strike}">B</button>
                      <button class="mini-bs mini-s" data-quick-bs="SELL" data-quick-type="CE" data-quick-strike="${r.strike}">S</button>
                    </div>
                  </td>
                  <td class="mono" style="text-align:center;font-weight:700;">${Math.round(r.strike)}</td>
                  <td class="${putItm ? "itm-cell" : ""} ${peFlash}">
                    <div class="flex-gap" style="gap:4px;">
                      <span class="mono" style="min-width:48px;">${r.put_ltp.toFixed(2)}</span>
                      <button class="mini-bs mini-b" data-quick-bs="BUY" data-quick-type="PE" data-quick-strike="${r.strike}">B</button>
                      <button class="mini-bs mini-s" data-quick-bs="SELL" data-quick-type="PE" data-quick-strike="${r.strike}">S</button>
                    </div>
                  </td>
                  <td class="oi-cell mono ${putItm ? "itm-cell" : ""}" style="font-size:11.5px;">
                    <div class="oi-bar" style="left:0;width:${peBarW}%;background:var(--green);"></div>
                    ${(r.put_oi / 100000).toFixed(1)}L
                  </td>
                  ${state.showGreeks ? `<td class="mono text-muted ${putItm ? "itm-cell" : ""}" style="font-size:11px;">${r.put_iv.toFixed(1)}% / ${r.put_delta.toFixed(2)}</td>` : ""}
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderRightPositionsTab(activeStrat) {
    const pos = activeStrat ? activeStrat.positions : [];
    if (!pos.length) {
      return `<div class="text-muted" style="padding:20px;text-align:center;">No open positions in this strategy yet.</div>`;
    }
    return `
      <div class="flex-between mb-2">
        <span class="text-muted">${pos.length} open leg(s)</span>
        <button class="sell-btn" id="btn-close-all-strat" style="padding:5px 10px;font-size:12px;">Square Off All</button>
      </div>
      <div class="chain-wrap" style="max-height:360px;">
        <table>
          <thead><tr><th>Contract</th><th>Qty</th><th>Avg</th><th>LTP</th><th>P&amp;L</th><th></th></tr></thead>
          <tbody>
            ${pos.map((p) => `
              <tr>
                <td class="mono" style="font-size:11.5px;">${esc(p.symbol)}</td>
                <td class="mono ${p.net_qty > 0 ? "text-green" : "text-red"}">${p.net_qty}</td>
                <td class="mono">₹${p.avg_price.toFixed(2)}</td>
                <td class="mono">₹${p.ltp.toFixed(2)}</td>
                <td class="mono ${pnlClass(p.open_pnl)}">${formatINR(p.open_pnl, true)}</td>
                <td><button data-squareoff-sym="${esc(p.symbol)}" style="padding:3px 8px;font-size:11px;">Exit</button></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderRightOrdersTab() {
    const orders = (state.positionsData && state.positionsData.recent_orders) || [];
    if (!orders.length) {
      return `<div class="text-muted" style="padding:20px;text-align:center;">No orders placed yet.</div>`;
    }
    return `
      <div class="chain-wrap" style="max-height:360px;">
        <table>
          <thead><tr><th>Contract</th><th>Side</th><th>Qty</th><th>Price</th><th>Status</th><th></th></tr></thead>
          <tbody>
            ${orders.slice(0, 25).map((o) => `
              <tr>
                <td class="mono" style="font-size:11.5px;">${esc(o.symbol)}</td>
                <td class="mono ${o.side === "BUY" ? "text-green" : "text-red"}">${o.side}</td>
                <td class="mono">${o.qty}</td>
                <td class="mono">₹${(o.fill_price || o.limit_price || 0).toFixed(2)}</td>
                <td><span class="badge ${o.status === "FILLED" ? "green" : o.status === "WORKING" ? "amber" : "red"}">${o.status}</span></td>
                <td>${o.status === "WORKING" ? `<button data-cancel-order="${o.id}" style="padding:3px 8px;font-size:11px;">Cancel</button>` : ""}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderTerminalView() {
    const root = document.getElementById("page-content");
    if (!root || !state.chain || !state.payoff) return;

    const strategies = window.AppState.strategies || [];
    const activeStrat = strategies.find((s) => s.id === window.AppState.activeStrategyId) || strategies[0];
    const po = state.payoff;
    const scen = po.scenario || {};
    const step = state.chain.strike_step;

    const marginPct = activeStrat ? Math.min(100, Math.max(0, activeStrat.margin_pct)) : 0;
    const barColor = marginPct > 85 ? "var(--red)" : marginPct > 60 ? "var(--amber)" : "var(--green)";

    root.innerHTML = `
      <div class="ticker-strip">
        ${state.tickers.map((t) => `
          <div class="ticker-pill ${t.symbol === state.underlying ? "active" : ""}" data-select-index="${esc(t.symbol)}">
            <strong>${esc(t.symbol)}</strong>
            <span class="mono">${Number(t.spot).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
            <span class="mono ${pnlClass(t.change_pct)}" style="font-size:12px;">${t.change_pct >= 0 ? "+" : ""}${t.change_pct}%</span>
          </div>
        `).join("")}
        <div style="margin-left:auto;" class="flex-gap">
          <select id="sel-active-strategy" style="font-weight:600;">
            ${strategies.map((s) => `<option value="${s.id}" ${activeStrat && s.id === activeStrat.id ? "selected" : ""}>${esc(s.name)} (${s.product_mode})</option>`).join("")}
          </select>
          <button id="btn-poll-nse" title="Fetch latest NSE Option Chain & Greeks now">↻ Sync NSE</button>
        </div>
      </div>

      ${activeStrat ? `
        <div class="kpi-ribbon">
          <div>
            <div class="kpi-cell-label">Net P&amp;L</div>
            <div class="kpi-cell-val mono ${pnlClass(activeStrat.net_pnl)}">${formatCompactINR(activeStrat.net_pnl)}</div>
          </div>
          <div>
            <div class="kpi-cell-label">Day P&amp;L</div>
            <div class="kpi-cell-val mono ${pnlClass(activeStrat.day_pnl)}">${formatCompactINR(activeStrat.day_pnl)}</div>
          </div>
          <div>
            <div class="kpi-cell-label">Open / Working</div>
            <div class="kpi-cell-val mono">${activeStrat.open_legs_count} / ${activeStrat.working_orders_count}</div>
          </div>
          <div>
            <div class="kpi-cell-label">Margin Used (${activeStrat.margin_pct}%)</div>
            <div class="kpi-cell-val mono">${formatCompactINR(activeStrat.margin_used, false)}</div>
            <div class="progress-bar"><div class="progress-fill" style="width:${marginPct}%;background:${barColor};"></div></div>
          </div>
          <div>
            <div class="kpi-cell-label">Free Margin</div>
            <div class="kpi-cell-val mono ${pnlClass(activeStrat.free_margin)}">${formatCompactINR(activeStrat.free_margin, false)}</div>
          </div>
          <div>
            <div class="kpi-cell-label">Virtual Equity</div>
            <div class="kpi-cell-val mono">${formatCompactINR(activeStrat.balance, false)}</div>
          </div>
        </div>
      ` : ""}

      <div class="classic-split">
        <div class="card-elevated">
          <div class="card-title">
            <div class="flex-gap">
              <span>Live Payoff — ${esc(state.underlying)}</span>
              ${po.points && po.points.length ? `
                <span class="badge cyan">PoP <strong class="mono">${po.pop_pct ?? 0}%</strong></span>
                <span class="badge indigo">R:R <strong class="mono">${po.risk_reward ? `1:${po.risk_reward}` : "—"}</strong></span>
              ` : ""}
            </div>
            <div class="flex-gap">
              <button class="pill-btn ${state.payoffMode === "live" ? "active" : ""}" data-pomode="live">Open + Basket</button>
              <button class="pill-btn ${state.payoffMode === "custom" ? "active" : ""}" data-pomode="custom">Basket Only</button>
            </div>
          </div>

          <div id="payoff-chart-box"></div>

          <div class="grid-3 mt-2" style="background:#0b0f19;border:1px solid var(--border);border-radius:10px;padding:11px 13px;">
            <div>
              <div class="kpi-cell-label">Max Profit</div>
              <div class="mono text-green" style="font-weight:700;">${po.is_unlimited_profit ? "Unlimited" : formatCompactINR(po.max_profit)}</div>
            </div>
            <div>
              <div class="kpi-cell-label">Max Loss</div>
              <div class="mono text-red" style="font-weight:700;">${po.is_unlimited_loss ? "Unlimited" : formatCompactINR(po.max_loss)}</div>
            </div>
            <div>
              <div class="kpi-cell-label">Margin Req.</div>
              <div class="mono" style="font-weight:700;">${formatCompactINR(po.margin_required, false)}</div>
            </div>
            <div>
              <div class="kpi-cell-label">Breakeven(s)</div>
              <div class="mono" style="font-weight:700;">${(po.breakevens || []).length ? po.breakevens.map((b) => Math.round(b)).join(", ") : "—"}</div>
            </div>
            <div>
              <div class="kpi-cell-label">Net Debit / Credit</div>
              <div class="mono ${pnlClass(po.net_premium)}" style="font-weight:700;">${formatCompactINR(po.net_premium)}</div>
            </div>
            <div>
              <div class="kpi-cell-label">P&amp;L @ Spot</div>
              <div class="mono ${pnlClass(po.pnl_at_spot)}" style="font-weight:700;">${formatCompactINR(po.pnl_at_spot)}</div>
            </div>
          </div>

          <div class="slider-box">
            <div class="flex-between mb-2">
              <strong style="font-size:12.5px;">Target Spot, T+1 &amp; Greeks Simulator</strong>
              <div class="flex-gap">
                <button class="pill-btn" data-spot-delta="-300">-300</button>
                <button class="pill-btn" data-spot-delta="-100">-100</button>
                <button class="pill-btn" data-spot-delta="0">Spot</button>
                <button class="pill-btn" data-spot-delta="100">+100</button>
                <button class="pill-btn" data-spot-delta="300">+300</button>
              </div>
            </div>
            <div class="grid-3">
              <div>
                <div class="flex-between" style="font-size:11.5px;">
                  <span class="text-muted">Target Spot</span>
                  <span class="mono">${Math.round(state.targetSpot || state.chain.spot)}</span>
                </div>
                <input type="range" id="rng-spot" min="${Math.round(state.chain.spot * 0.92)}" max="${Math.round(state.chain.spot * 1.08)}" step="${Math.max(10, Math.round(step / 2))}" value="${Math.round(state.targetSpot || state.chain.spot)}" style="width:100%;" />
              </div>
              <div>
                <div class="flex-between" style="font-size:11.5px;">
                  <span class="text-muted">Target Day</span>
                  <span class="mono text-amber">T+${state.daysForward}</span>
                </div>
                <input type="range" id="rng-days" min="0" max="${Math.max(1, Math.ceil(state.chain.dte_days))}" step="1" value="${state.daysForward}" style="width:100%;" />
              </div>
              <div>
                <div class="flex-between" style="font-size:11.5px;">
                  <span class="text-muted">IV Shift</span>
                  <span class="mono">${state.ivShiftPct >= 0 ? "+" : ""}${state.ivShiftPct}%</span>
                </div>
                <input type="range" id="rng-iv" min="-10" max="20" step="1" value="${state.ivShiftPct}" style="width:100%;" />
              </div>
            </div>

            <div class="grid-4 mt-2" style="padding-top:9px;border-top:1px solid var(--border);font-size:12px;">
              <div>
                <div class="kpi-cell-label">T+0 P&amp;L @ ${Math.round(scen.spot || state.chain.spot)}</div>
                <div class="mono ${pnlClass(scen.t0_pnl)}" style="font-weight:700;">${formatINR(scen.t0_pnl, true)}</div>
              </div>
              <div>
                <div class="kpi-cell-label">T+${state.daysForward} P&amp;L @ ${Math.round(scen.spot || state.chain.spot)}</div>
                <div class="mono ${pnlClass(scen.t1_pnl)}" style="font-weight:700;">${formatINR(scen.t1_pnl, true)}</div>
              </div>
              <div>
                <div class="kpi-cell-label">Expiry P&amp;L</div>
                <div class="mono ${pnlClass(scen.expiry_pnl)}" style="font-weight:700;">${formatINR(scen.expiry_pnl, true)}</div>
              </div>
              <div>
                <div class="kpi-cell-label">Greeks (Δ / Θ / V)</div>
                <div class="mono" style="font-size:11.5px;">${scen.net_delta_t0 ?? 0} / ${scen.net_theta_t0 ?? 0} / ${scen.net_vega_t0 ?? 0}</div>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div class="card">
            <div class="subtabs">
              <button class="subtab ${state.rightTab === "build" ? "active" : ""}" data-rtab="build">+ Build</button>
              <button class="subtab ${state.rightTab === "chain" ? "active" : ""}" data-rtab="chain">Chain (ATM±20)</button>
              <button class="subtab ${state.rightTab === "positions" ? "active" : ""}" data-rtab="positions">Positions (${activeStrat ? activeStrat.open_legs_count : 0})</button>
              <button class="subtab ${state.rightTab === "orders" ? "active" : ""}" data-rtab="orders">Orders</button>
            </div>

            ${state.rightTab === "build" ? renderRightBuildTab() : ""}
            ${state.rightTab === "chain" ? renderRightChainTab() : ""}
            ${state.rightTab === "positions" ? renderRightPositionsTab(activeStrat) : ""}
            ${state.rightTab === "orders" ? renderRightOrdersTab() : ""}
          </div>

          <div class="card mt-2">
            <div class="card-title">
              <span>Basket (${state.basket.length} leg${state.basket.length === 1 ? "" : "s"})</span>
              ${state.basket.length ? `<button class="ghost-btn" id="btn-clear-basket" style="padding:3px 9px;font-size:12px;">Clear</button>` : ""}
            </div>
            ${!state.basket.length ? `<div class="text-muted" style="font-size:12.5px;">Add legs from <strong>+ Build</strong> or click <strong>B / S</strong> in the Option Chain to stage a multi-leg strategy.</div>` : `
              <div>
                ${state.basket.map((leg, idx) => `
                  <div class="basket-leg">
                    <div class="flex-gap">
                      <span class="badge ${leg.side === "BUY" ? "green" : "red"}">${leg.side[0]}</span>
                      <div>
                        <div class="mono" style="font-weight:600;font-size:12.5px;">${esc(leg.underlying)} ${leg.option_type === "FUT" ? "FUT" : Math.round(leg.strike) + " " + leg.option_type}</div>
                        <div class="text-dim mono" style="font-size:11px;">${leg.lots} lot(s) · ${leg.order_type}${leg.limit_price ? ` @ ₹${leg.limit_price}` : ""}</div>
                      </div>
                    </div>
                    <button class="ghost-btn" data-remove-leg="${idx}" style="padding:3px 8px;">×</button>
                  </div>
                `).join("")}
                <button class="buy-btn mt-1" id="btn-execute-basket" style="width:100%;padding:10px;">Execute Basket (${state.basket.length} legs)</button>
              </div>
            `}
          </div>
        </div>
      </div>
    `;

    renderPayoffChart(document.getElementById("payoff-chart-box"), po);
    bindTerminalEvents();
  }

  function bindTerminalEvents() {
    document.querySelectorAll("[data-select-index]").forEach((el) => {
      el.addEventListener("click", async () => {
        state.underlying = el.dataset.selectIndex;
        state.expiry = null;
        state.targetSpot = null;
        await loadTerminalData();
      });
    });

    const stratSel = document.getElementById("sel-active-strategy");
    if (stratSel) {
      stratSel.addEventListener("change", async () => {
        window.AppState.activeStrategyId = Number(stratSel.value);
        await loadTerminalData();
      });
    }

    const pollBtn = document.getElementById("btn-poll-nse");
    if (pollBtn) {
      pollBtn.addEventListener("click", async () => {
        pollBtn.disabled = true;
        try {
          const r = await apiFetch("/api/market/poll-now", { method: "POST" });
          showToast(r.last_nse_status || "Synced", "ok");
          await loadTerminalData();
        } catch (err) {
          showToast(err.message, "err");
        } finally {
          pollBtn.disabled = false;
        }
      });
    }

    document.querySelectorAll("[data-pomode]").forEach((b) => {
      b.addEventListener("click", () => {
        state.payoffMode = b.dataset.pomode;
        refreshPayoffAndRender();
      });
    });

    document.querySelectorAll("[data-rtab]").forEach((b) => {
      b.addEventListener("click", () => {
        state.rightTab = b.dataset.rtab;
        trackEvent(`terminal_tab_${state.rightTab}`, "terminal");
        renderTerminalView();
      });
    });

    document.querySelectorAll("[data-spot-delta]").forEach((b) => {
      b.addEventListener("click", () => {
        const delta = Number(b.dataset.spotDelta);
        state.targetSpot = Math.round(state.chain.spot + delta);
        trackEvent("payoff_simulated", "terminal", { delta });
        refreshPayoffAndRender();
      });
    });

    const rngSpot = document.getElementById("rng-spot");
    const rngDays = document.getElementById("rng-days");
    const rngIv = document.getElementById("rng-iv");
    if (rngSpot) {
      rngSpot.addEventListener("change", () => {
        state.targetSpot = Number(rngSpot.value);
        trackEvent("payoff_simulated", "terminal", { spot: state.targetSpot });
        refreshPayoffAndRender();
      });
    }
    if (rngDays) {
      rngDays.addEventListener("change", () => {
        state.daysForward = Number(rngDays.value);
        refreshPayoffAndRender();
      });
    }
    if (rngIv) {
      rngIv.addEventListener("change", () => {
        state.ivShiftPct = Number(rngIv.value);
        refreshPayoffAndRender();
      });
    }

    document.querySelectorAll("[data-preset]").forEach((b) => {
      b.addEventListener("click", () => applyPreset(b.dataset.preset));
    });
    document.querySelectorAll("[data-expiry]").forEach((b) => {
      b.addEventListener("click", async () => {
        state.expiry = b.dataset.expiry;
        await loadTerminalData();
      });
    });

    const buyB = document.getElementById("btn-side-buy");
    const sellB = document.getElementById("btn-side-sell");
    if (buyB) buyB.addEventListener("click", () => { state.side = "BUY"; renderTerminalView(); });
    if (sellB) sellB.addEventListener("click", () => { state.side = "SELL"; renderTerminalView(); });

    document.querySelectorAll("[data-opttype]").forEach((b) => {
      b.addEventListener("click", () => { state.optionType = b.dataset.opttype; renderTerminalView(); });
    });

    const step = state.chain.strike_step;
    const jumpAtm = document.getElementById("btn-jump-atm");
    if (jumpAtm) {
      jumpAtm.addEventListener("click", (e) => {
        e.preventDefault();
        state.strike = Math.round(state.chain.spot / step) * step;
        renderTerminalView();
      });
    }
    const sMinus = document.getElementById("btn-strike-minus");
    const sPlus = document.getElementById("btn-strike-plus");
    const inpStrike = document.getElementById("inp-strike");
    if (sMinus) sMinus.addEventListener("click", () => { state.strike = Number(state.strike) - step; renderTerminalView(); });
    if (sPlus) sPlus.addEventListener("click", () => { state.strike = Number(state.strike) + step; renderTerminalView(); });
    if (inpStrike) inpStrike.addEventListener("change", () => { state.strike = Number(inpStrike.value); renderTerminalView(); });

    const lMinus = document.getElementById("btn-lots-minus");
    const lPlus = document.getElementById("btn-lots-plus");
    const inpLots = document.getElementById("inp-lots");
    if (lMinus) lMinus.addEventListener("click", () => { state.lots = Math.max(1, Number(state.lots) - 1); renderTerminalView(); });
    if (lPlus) lPlus.addEventListener("click", () => { state.lots = Math.min(500, Number(state.lots) + 1); renderTerminalView(); });
    if (inpLots) inpLots.addEventListener("change", () => { state.lots = Math.max(1, Number(inpLots.value)); renderTerminalView(); });

    const inpLim = document.getElementById("inp-limit");
    const chkRest = document.getElementById("chk-rest");
    const inpSl = document.getElementById("inp-sl");
    const inpTarget = document.getElementById("inp-target");
    if (inpLim) inpLim.addEventListener("input", () => { state.limitPrice = inpLim.value; });
    if (chkRest) chkRest.addEventListener("change", () => { state.restUntilFilled = chkRest.checked; });
    if (inpSl) inpSl.addEventListener("input", () => { state.slPrice = inpSl.value; });
    if (inpTarget) inpTarget.addEventListener("input", () => { state.targetPrice = inpTarget.value; });

    const btnAddBasket = document.getElementById("btn-add-basket");
    const btnExecSingle = document.getElementById("btn-exec-single");
    if (btnAddBasket) btnAddBasket.addEventListener("click", addCurrentLegToBasket);
    if (btnExecSingle) btnExecSingle.addEventListener("click", executeSingleNow);

    const inpSearch = document.getElementById("inp-chain-search");
    const chkGreeks = document.getElementById("chk-show-greeks");
    if (inpSearch) {
      inpSearch.addEventListener("input", () => {
        state.chainFilter = inpSearch.value;
        renderTerminalView();
      });
    }
    if (chkGreeks) {
      chkGreeks.addEventListener("change", () => {
        state.showGreeks = chkGreeks.checked;
        renderTerminalView();
      });
    }

    document.querySelectorAll("[data-quick-bs]").forEach((b) => {
      b.addEventListener("click", () => {
        state.basket.push({
          underlying: state.underlying,
          expiry: state.chain.selected_expiry,
          strike: Number(b.dataset.quickStrike),
          option_type: b.dataset.quickType,
          side: b.dataset.quickBs,
          lots: Number(state.lots || 1),
          order_type: "MARKET",
          limit_price: null,
          rest_until_filled: true,
          sl_price: null,
          target_price: null,
        });
        trackEvent("chain_quick_bs", "terminal", { side: b.dataset.quickBs, type: b.dataset.quickType });
        refreshPayoffAndRender();
        showToast(`Added ${b.dataset.quickBs} ${b.dataset.quickStrike} ${b.dataset.quickType} to Basket`, "ok");
      });
    });

    document.querySelectorAll("[data-squareoff-sym]").forEach((b) => {
      b.addEventListener("click", async () => {
        try {
          await apiFetch("/api/positions/square-off", {
            method: "POST",
            body: JSON.stringify({ strategy_id: window.AppState.activeStrategyId, symbol: b.dataset.squareoffSym }),
          });
          showToast(`Squared off ${b.dataset.squareoffSym}`, "ok");
          await window.AppRefreshStrategies();
          await loadTerminalData();
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    });

    const closeAllBtn = document.getElementById("btn-close-all-strat");
    if (closeAllBtn) {
      closeAllBtn.addEventListener("click", async () => {
        try {
          await apiFetch("/api/positions/square-off", {
            method: "POST",
            body: JSON.stringify({ strategy_id: window.AppState.activeStrategyId }),
          });
          showToast("Squared off all open positions in strategy", "ok");
          await window.AppRefreshStrategies();
          await loadTerminalData();
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    }

    document.querySelectorAll("[data-cancel-order]").forEach((b) => {
      b.addEventListener("click", async () => {
        try {
          await apiFetch(`/api/orders/${b.dataset.cancelOrder}`, { method: "DELETE" });
          showToast("Working order cancelled", "ok");
          await loadTerminalData();
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    });

    const clrB = document.getElementById("btn-clear-basket");
    const execB = document.getElementById("btn-execute-basket");
    if (clrB) clrB.addEventListener("click", () => { state.basket = []; refreshPayoffAndRender(); });
    if (execB) execB.addEventListener("click", executeBasket);
    document.querySelectorAll("[data-remove-leg]").forEach((b) => {
      b.addEventListener("click", () => {
        state.basket.splice(Number(b.dataset.removeLeg), 1);
        refreshPayoffAndRender();
      });
    });
  }

  window.TDTerminal = {
    loadTerminalData,
    renderTerminalView,
  };
})();
