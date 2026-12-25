(function () {
  const ICONS = {
    tower:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v3"/><path d="M5 7h14l-1.5 4h-11L5 7z"/><path d="M7.5 11h9l-1 11h-7l-1-11z"/><path d="M10 15h4"/><path d="M4 22h16"/></svg>',
    mountain:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m8 3 4 8 5-5 5 15H2L8 3z"/><path d="M4.14 15.08c2.62-1.57 5.24-1.43 7.86.42 2.74 1.94 5.49 2 8.23.19"/></svg>',
    feather:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/></svg>',
    radio:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/></svg>',
    lock:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/><circle cx="12" cy="16" r="1.3"/></svg>',
    cpu:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>',
    waveform:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h3l2.5-7 4 14 3-9 2.5 5 2-3h3"/></svg>',
    music:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="10" r="1.5"/><circle cx="12" cy="10" r="1.5"/><circle cx="16" cy="10" r="1.5"/><path d="M6.5 16h2M11 16h2M15.5 16h2"/></svg>',
    phone:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><circle cx="12" cy="7" r="0.8" fill="currentColor"/><circle cx="16.3" cy="9.5" r="0.8" fill="currentColor"/><circle cx="16.3" cy="14.5" r="0.8" fill="currentColor"/><circle cx="12" cy="17" r="0.8" fill="currentColor"/><circle cx="7.7" cy="14.5" r="0.8" fill="currentColor"/><circle cx="7.7" cy="9.5" r="0.8" fill="currentColor"/></svg>',
    gamepad:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="3" fill="currentColor" opacity="0.25"/></svg>',
    terminal:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3"/><path d="M13 15h4"/></svg>',
    compass:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
    dial:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/></svg>',
    sparkles:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M5 3v4M3 5h4M19 17v4M17 19h4"/></svg>',
    rocket:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>',
    book:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>',
    workflow:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="15" y="3" width="6" height="6" rx="1.5"/><rect x="9" y="15" width="6" height="6" rx="1.5"/><path d="M6 9v2a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V9M12 13v2"/></svg>',
    flask:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v7.31l-5.4 8.9A2 2 0 0 0 6.3 21h11.4a2 2 0 0 0 1.7-2.79L14 9.31V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/></svg>',
    bookmark:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>',
    code:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>'
  };

  const STATUS_LABELS = {
    active: "已啟用",
    wip: "開發中",
    planned: "預留擴充"
  };

  const cards = Array.isArray(window.HUB_CARDS) ? window.HUB_CARDS : [];

  const gridEl = document.getElementById("card-grid");
  const filtersEl = document.getElementById("category-filters");
  const searchInput = document.getElementById("search-input");
  const emptyStateEl = document.getElementById("empty-state");
  const resetBtn = document.getElementById("reset-filters");
  const toastEl = document.getElementById("toast");
  const themeToggleBtn = document.getElementById("theme-toggle");

  let activeCategory = "全部";
  let searchQuery = "";
  let toastTimer = null;

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem("gemini-hub-theme");
    } catch (_) {}
    const preferred =
      saved ||
      (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark");
    document.documentElement.setAttribute("data-theme", preferred);

    themeToggleBtn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem("gemini-hub-theme", next);
      } catch (_) {}
    });
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  function updateStats() {
    const activeCount = cards.filter((c) => c.status === "active").length;
    const plannedCount = cards.filter((c) => c.status !== "active").length;
    document.getElementById("stat-total").textContent = String(cards.length);
    document.getElementById("stat-active").textContent = String(activeCount);
    document.getElementById("stat-planned").textContent = String(plannedCount);
  }

  function renderFilters() {
    const categories = ["全部", ...new Set(cards.map((c) => c.category).filter(Boolean))];
    filtersEl.innerHTML = "";

    categories.forEach((category) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "filter-pill" + (category === activeCategory ? " active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(category === activeCategory));
      btn.textContent = category;
      btn.addEventListener("click", () => {
        activeCategory = category;
        renderFilters();
        renderCards();
      });
      filtersEl.appendChild(btn);
    });
  }

  function createCardElement(card) {
    const hasLink = Boolean(card.href && card.href.trim());
    const el = document.createElement(hasLink ? "a" : "article");
    el.className = "card";
    el.dataset.accent = card.accent || "blue";

    if (hasLink) {
      el.href = card.href;
      if (/^https?:\/\//i.test(card.href)) {
        el.target = "_blank";
        el.rel = "noopener noreferrer";
      }
    } else {
      el.tabIndex = 0;
      el.setAttribute("role", "button");
      const handlePlaceholderClick = () => {
        showToast(`「${card.title}」尚未建立內層內容，未來可於 cards.js 設定連結。`);
      };
      el.addEventListener("click", handlePlaceholderClick);
      el.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handlePlaceholderClick();
        }
      });
    }

    const top = document.createElement("div");
    top.className = "card-top";

    const iconWrap = document.createElement("div");
    iconWrap.className = "card-icon";
    iconWrap.setAttribute("aria-hidden", "true");
    iconWrap.innerHTML = ICONS[card.icon] || ICONS.code;

    const status = document.createElement("span");
    const statusKey = card.status || "planned";
    status.className = `status-badge ${statusKey}`;
    status.textContent = STATUS_LABELS[statusKey] || "預留擴充";

    top.append(iconWrap, status);

    const title = document.createElement("h2");
    title.className = "card-title";
    title.textContent = card.title;

    const desc = document.createElement("p");
    desc.className = "card-desc";
    desc.textContent = card.description || "";

    el.append(top, title, desc);

    if (Array.isArray(card.tags) && card.tags.length > 0) {
      const tagsWrap = document.createElement("div");
      tagsWrap.className = "card-tags";
      card.tags.forEach((tagText) => {
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = `#${tagText}`;
        tagsWrap.appendChild(tag);
      });
      el.appendChild(tagsWrap);
    }

    const footer = document.createElement("div");
    footer.className = "card-footer";

    const category = document.createElement("span");
    category.className = "card-category";
    category.textContent = card.category || "未分類";

    const action = document.createElement("span");
    action.className = "card-action";
    action.textContent = hasLink ? "進入模組" : "待擴充";
    action.insertAdjacentHTML(
      "beforeend",
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>'
    );

    footer.append(category, action);
    el.appendChild(footer);

    return el;
  }

  function createExpansionSlot() {
    const slot = document.createElement("article");
    slot.className = "card card-slot";
    slot.tabIndex = 0;
    slot.setAttribute("role", "button");

    const plus = document.createElement("div");
    plus.className = "slot-plus";
    plus.setAttribute("aria-hidden", "true");
    plus.innerHTML =
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>';

    const heading = document.createElement("h3");
    heading.textContent = "預留擴充卡片";

    const text = document.createElement("p");
    text.textContent = "未來只需編輯 cards.js，即可快速加入新模組與內頁連結。";

    slot.append(plus, heading, text);

    const handleSlotClick = () => {
      showToast("想新增功能卡片時，直接告訴我卡片主題或編輯 cards.js 即可擴充！");
    };
    slot.addEventListener("click", handleSlotClick);
    slot.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handleSlotClick();
      }
    });

    return slot;
  }

  function renderCards() {
    const query = searchQuery.trim().toLowerCase();
    const filtered = cards.filter((card) => {
      const matchCategory = activeCategory === "全部" || card.category === activeCategory;
      if (!matchCategory) return false;
      if (!query) return true;

      const haystack = [
        card.title,
        card.description,
        card.category,
        ...(Array.isArray(card.tags) ? card.tags : [])
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });

    gridEl.innerHTML = "";

    if (filtered.length === 0) {
      emptyStateEl.hidden = false;
      return;
    }

    emptyStateEl.hidden = true;
    filtered.forEach((card) => {
      gridEl.appendChild(createCardElement(card));
    });

    if (activeCategory === "全部" && !query) {
      gridEl.appendChild(createExpansionSlot());
    }
  }

  searchInput.addEventListener("input", (event) => {
    searchQuery = event.target.value;
    renderCards();
  });

  resetBtn.addEventListener("click", () => {
    activeCategory = "全部";
    searchQuery = "";
    searchInput.value = "";
    renderFilters();
    renderCards();
  });

  initTheme();
  updateStats();
  renderFilters();
  renderCards();
})();
