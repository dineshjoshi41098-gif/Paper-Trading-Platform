(() => {
  function getVisitorId() {
    let vid = localStorage.getItem("td_visitor_id");
    if (!vid) {
      vid = "v_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36);
      localStorage.setItem("td_visitor_id", vid);
    }
    return vid;
  }

  async function apiFetch(url, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    const resp = await fetch(url, { credentials: "same-origin", ...options, headers });
    const text = await resp.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { detail: text };
    }
    if (!resp.ok) {
      const msg = data.detail || data.error || `Request failed (${resp.status})`;
      throw new Error(msg);
    }
    return data;
  }

  function trackEvent(eventName, page = "app", meta = {}) {
    const payload = {
      visitor_id: getVisitorId(),
      event_name: eventName,
      page,
      meta,
    };
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(payload),
    }).catch(() => {});

    if (typeof window.gtag === "function") {
      window.gtag("event", eventName, { page, ...meta });
    }
  }

  function showToast(msg, type = "ok") {
    const box = document.getElementById("toast-container");
    if (!box) return;
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }

  function formatINR(val, withSign = false) {
    const num = Number(val || 0);
    const absStr = Math.abs(num).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const sign = num < 0 ? "-" : withSign && num > 0 ? "+" : "";
    return `${sign}₹${absStr}`;
  }

  function formatCompactINR(val, withSign = true) {
    const num = Number(val || 0);
    const abs = Math.abs(num);
    const sign = num < 0 ? "-" : withSign && num > 0 ? "+" : "";
    if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
    if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
    return `${sign}₹${abs.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  }

  function pnlClass(val) {
    const n = Number(val || 0);
    if (n > 0.001) return "text-green";
    if (n < -0.001) return "text-red";
    return "text-muted";
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  window.TD = {
    getVisitorId,
    apiFetch,
    trackEvent,
    showToast,
    formatINR,
    formatCompactINR,
    pnlClass,
    esc,
  };
})();
