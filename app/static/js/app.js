(() => {
  const { apiFetch, trackEvent, showToast, esc } = window.TD;

  const NAV_ICONS = {
    terminal: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M7 15l4-4 4 3 5-6"/></svg>`,
    strategies: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
    positions: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>`,
    "trade-log": `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
    help: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    admin: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
  };

  window.AppState = {
    user: null,
    practiceMode: true,
    strategies: [],
    activeStrategyId: null,
    logFilterStrategyId: "",
    currentPage: "terminal",
    refreshTimer: null,
  };

  function updateClock() {
    const el = document.getElementById("ist-clock");
    if (!el) return;
    const now = new Date();
    const istStr = now.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    el.textContent = `${istStr} IST`;
  }

  async function refreshStrategies() {
    const res = await apiFetch("/api/strategies");
    window.AppState.strategies = res.strategies || [];
    if (!window.AppState.activeStrategyId && window.AppState.strategies.length) {
      window.AppState.activeStrategyId = window.AppState.strategies[0].id;
    }
  }
  window.AppRefreshStrategies = refreshStrategies;

  function loadGa4IfConfigured(ga4Id) {
    if (!ga4Id || window.__ga4Loaded) return;
    window.__ga4Loaded = true;
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", ga4Id);
  }

  function renderShell() {
    const u = window.AppState.user;
    const isAdmin = u && u.role === "admin";
    const page = window.AppState.currentPage;

    const app = document.getElementById("app");
    app.innerHTML = `
      <header class="topbar">
        <div class="topbar-row1">
          <div class="brand">
            <span class="brand-mark">TD</span>
            <span>TradeDesk Paper</span>
            <span class="badge indigo">Classic Terminal</span>
            <span class="badge mono" id="ist-clock">--</span>
          </div>
          <div class="topbar-right">
            <button id="btn-practice-toggle" class="badge ${window.AppState.practiceMode ? "green" : "amber"}" style="padding:5px 10px;">
              ${window.AppState.practiceMode ? "● 24/7 Practice ON" : "● Live IST Hours Only"}
            </button>
            <button class="ghost-btn" id="btn-messages">Desk Inbox</button>
            <button class="ghost-btn" id="btn-tour">Tour</button>
            <span class="badge">${esc(u.name)}</span>
            <button class="ghost-btn" id="btn-change-pw">Password</button>
            <button class="ghost-btn" id="btn-logout">Sign out</button>
          </div>
        </div>
        <nav class="nav-tabs">
          <button class="nav-tab ${page === "terminal" ? "active" : ""}" data-nav="terminal">${NAV_ICONS.terminal} Terminal</button>
          <button class="nav-tab ${page === "strategies" ? "active" : ""}" data-nav="strategies">${NAV_ICONS.strategies} Strategies</button>
          <button class="nav-tab ${page === "positions" ? "active" : ""}" data-nav="positions">${NAV_ICONS.positions} Positions</button>
          <button class="nav-tab ${page === "trade-log" ? "active" : ""}" data-nav="trade-log">${NAV_ICONS["trade-log"]} Trade Log</button>
          <button class="nav-tab ${page === "help" ? "active" : ""}" data-nav="help">${NAV_ICONS.help} Help</button>
          ${isAdmin ? `<button class="nav-tab ${page === "admin" ? "active" : ""}" data-nav="admin">${NAV_ICONS.admin} Admin Analytics</button>` : ""}
        </nav>
      </header>

      <main class="container" id="page-content"></main>
    `;

    updateClock();

    document.querySelectorAll("[data-nav]").forEach((b) => {
      b.addEventListener("click", () => navigate(b.dataset.nav));
    });

    document.getElementById("btn-practice-toggle").addEventListener("click", async () => {
      try {
        const next = !window.AppState.practiceMode;
        await apiFetch("/api/market/practice-mode", {
          method: "POST",
          body: JSON.stringify({ enabled: next }),
        });
        window.AppState.practiceMode = next;
        trackEvent("practice_mode_toggled", page, { enabled: next });
        showToast(next ? "24/7 Practice Mode enabled" : "Strict 09:15–15:30 IST mode enabled", "ok");
        renderShell();
        await renderCurrentPage();
      } catch (err) {
        showToast(err.message, "err");
      }
    });

    document.getElementById("btn-messages").addEventListener("click", openMessagesModal);
    document.getElementById("btn-tour").addEventListener("click", openTourModal);
    document.getElementById("btn-change-pw").addEventListener("click", openPasswordModal);
    document.getElementById("btn-logout").addEventListener("click", async () => {
      await apiFetch("/api/auth/logout", { method: "POST" });
      window.AppState.user = null;
      if (window.AppState.refreshTimer) clearInterval(window.AppState.refreshTimer);
      window.TDPages.renderAuthPage("signup");
    });
  }

  async function renderCurrentPage() {
    const page = window.AppState.currentPage;
    if (page === "terminal") await window.TDTerminal.loadTerminalData();
    else if (page === "strategies") await window.TDPages.renderStrategiesPage();
    else if (page === "positions") await window.TDPages.renderPositionsPage();
    else if (page === "trade-log") await window.TDPages.renderTradeLogPage();
    else if (page === "help") window.TDPages.renderHelpPage();
    else if (page === "admin") await window.TDPages.renderAdminPage();
  }

  async function navigate(page) {
    window.AppState.currentPage = page;
    trackEvent(`view_${page}`, page);
    renderShell();
    await renderCurrentPage();
  }
  window.AppNavigate = navigate;

  async function openMessagesModal() {
    const data = await apiFetch("/api/messages");
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `
      <div class="modal-card">
        <div class="card-title"><span>Messages from the Desk</span><button class="ghost-btn" id="msg-close">×</button></div>
        <div style="max-height:280px;overflow-y:auto;margin-bottom:12px;">
          ${(data.messages || []).map((m) => `
            <div style="padding:8px 10px;border:1px solid var(--border);border-radius:8px;margin-bottom:8px;background:#0b0f19;">
              <div class="flex-between" style="font-size:11px;color:var(--text-dim);">
                <strong>${esc(m.sender)} · ${esc(m.title)}</strong>
                <span class="mono">${esc(m.created_at_ist)}</span>
              </div>
              <div style="margin-top:4px;font-size:13px;">${esc(m.body)}</div>
            </div>
          `).join("")}
        </div>
        <form id="msg-form" class="flex-gap">
          <input type="text" id="msg-input" required placeholder="Write to the desk..." style="flex:1;" />
          <button type="submit" class="primary">Send</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector("#msg-close").addEventListener("click", () => modal.remove());
    modal.querySelector("#msg-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const body = modal.querySelector("#msg-input").value.trim();
      if (!body) return;
      await apiFetch("/api/messages", { method: "POST", body: JSON.stringify({ body }) });
      modal.remove();
      showToast("Message sent to desk", "ok");
    });
  }

  function openTourModal() {
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `
      <div class="modal-card">
        <div class="card-title"><span>Quick Tour</span><button class="ghost-btn" id="tour-close">×</button></div>
        <ol style="padding-left:18px;color:var(--text-muted);">
          <li class="mb-2"><strong>Pick a Preset or Strike:</strong> On the right side of the Terminal, click a 1-click Strategy Preset (like Iron Condor) or switch to <strong>Chain (ATM±20)</strong> and click <strong>B / S</strong>.</li>
          <li class="mb-2"><strong>Simulate Spot &amp; T+1:</strong> On the left Payoff Chart, drag <strong>Target Spot</strong> (e.g. +300 pts) and <strong>Target Day (T+1)</strong> to preview exact P&amp;L and Greeks before placing a trade.</li>
          <li class="mb-2"><strong>Execute &amp; Track:</strong> Click <strong>Execute Basket</strong>. All fills include real Indian F&amp;O charges and appear in <strong>Positions</strong> and <strong>Trade Log</strong>.</li>
        </ol>
        <button class="primary" id="tour-done" style="width:100%;">Got it</button>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector("#tour-close").addEventListener("click", () => modal.remove());
    modal.querySelector("#tour-done").addEventListener("click", () => modal.remove());
  }

  function openPasswordModal() {
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `
      <div class="modal-card">
        <div class="card-title"><span>Change Password</span><button class="ghost-btn" id="pw-close">×</button></div>
        <form id="pw-form">
          <div class="mb-2"><input type="password" id="pw-old" required placeholder="Current password" style="width:100%;" /></div>
          <div class="mb-2"><input type="password" id="pw-new" required minlength="6" placeholder="New password (min 6 chars)" style="width:100%;" /></div>
          <button type="submit" class="primary" style="width:100%;">Update Password</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector("#pw-close").addEventListener("click", () => modal.remove());
    modal.querySelector("#pw-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await apiFetch("/api/auth/change-password", {
          method: "POST",
          body: JSON.stringify({
            current_password: modal.querySelector("#pw-old").value,
            new_password: modal.querySelector("#pw-new").value,
          }),
        });
        modal.remove();
        showToast("Password updated", "ok");
      } catch (err) {
        showToast(err.message, "err");
      }
    });
  }

  async function boot() {
    setInterval(updateClock, 1000);
    trackEvent("page_visit", "boot");

    try {
      const me = await apiFetch("/api/auth/me");
      loadGa4IfConfigured(me.ga4_measurement_id);
      window.AppState.practiceMode = Boolean(me.practice_mode);
      window.AppState.user = me.user;
    } catch {
      window.AppState.user = null;
    }

    if (!window.AppState.user) {
      window.TDPages.renderAuthPage("signup");
      return;
    }

    await refreshStrategies();
    await navigate("terminal");

    if (window.AppState.refreshTimer) clearInterval(window.AppState.refreshTimer);
    window.AppState.refreshTimer = setInterval(async () => {
      if (!window.AppState.user) return;
      if (window.AppState.currentPage === "terminal") {
        const active = document.activeElement;
        if (active && (active.tagName === "INPUT" || active.tagName === "SELECT")) return;
        try {
          await refreshStrategies();
          await window.TDTerminal.loadTerminalData();
        } catch {
          // ignore background refresh hiccups
        }
      }
    }, 10000);
  }

  window.AppBoot = boot;
  document.addEventListener("DOMContentLoaded", boot);
})();
