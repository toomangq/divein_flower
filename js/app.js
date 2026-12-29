// DIVE IN FLOWER — Minimal Gallery Storefront Controller

(function () {
  const state = {
    plants: [],
    season: "summer",
    category: "All",
    difficulty: "all",
    search: "",
    hideSoldOut: false,
    sort: "default",
    visibleCount: 24,
    splitIndex: 0
  };

  const SEASON_EDITORIAL = {
    spring: {
      eyebrow: "Spring Curation",
      title: "dive in spring special",
      desc: "새순이 톡톡 돋아나는 계절. 햇살이 잘 드는 창가와 책상 위에 싱그러운 초록빛을 더해줄 봄 반려식물을 모았습니다."
    },
    summer: {
      eyebrow: "Summer Curation",
      title: "dive in summer special",
      desc: "일광의 푸른 바다를 닮은 청량한 여름. 이국적인 잎선과 시원한 수형으로 공간에 생기를 채워줄 트로피컬 플랜트입니다."
    },
    autumn: {
      eyebrow: "Autumn Curation",
      title: "dive in autumn special",
      desc: "깊어가는 가을의 빛결을 닮은 차분하고 고급스러운 수형. 공간의 여백을 하나의 오브제처럼 채워줄 식물들입니다."
    },
    winter: {
      eyebrow: "Winter Curation",
      title: "dive in winter special",
      desc: "고요한 겨울밤을 따뜻하게 밝혀줄 포인세티아와 아라우카리아. 소중한 분을 위한 연말·겨울 선물로 추천합니다."
    }
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeImageUrl(url) {
    const clean = String(url || "").trim().replace("/diveinflower/600/", "/diveinflower/");
    if (
      clean.startsWith("https://") ||
      clean.startsWith("http://") ||
      clean.startsWith("data:image/") ||
      clean.startsWith("uploads/") ||
      clean.startsWith("assets/")
    ) {
      return clean;
    }
    return "";
  }

  function getPlantImages(p) {
    if (Array.isArray(p.images) && p.images.length > 0) {
      return p.images.map(normalizeImageUrl).filter(Boolean).slice(0, 4);
    }
    const single = normalizeImageUrl(p.image);
    return single ? [single] : [];
  }

  // ---------- Season Application ----------
  function applySeason(season) {
    const valid = ["spring", "summer", "autumn", "winter"];
    const target = valid.includes(season) ? season : window.DiveInStore.getAutoSeason();
    state.season = target;
    document.documentElement.setAttribute("data-season", target);

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", "#ffffff");

    if (window.DiveInCinema) {
      window.DiveInCinema.setSeason(target);
    }

    const ed = SEASON_EDITORIAL[target] || SEASON_EDITORIAL.summer;
    const eyebrowEl = document.getElementById("split-eyebrow");
    const titleEl = document.getElementById("split-title");
    const descEl = document.getElementById("split-desc");
    if (eyebrowEl) eyebrowEl.textContent = ed.eyebrow;
    if (titleEl) titleEl.textContent = ed.title;
    if (descEl) descEl.textContent = ed.desc;

    updateSplitMedia();
  }

  // ---------- Scroll-to-Top ----------
  function initScrollEffects() {
    const topBtn = document.getElementById("scroll-top-btn");
    if (!topBtn) return;

    function onScroll() {
      topBtn.classList.toggle("visible", (window.scrollY || 0) > 480);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    topBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  }

  // ---------- Seasonal Split Carousel ----------
  function getSeasonalPlants() {
    const picked = state.plants.filter((p) => !p.soldOut && p.season === state.season);
    if (picked.length >= 3) return picked;
    const available = state.plants.filter((p) => !p.soldOut);
    return available.length > 0 ? available.slice(0, 6) : state.plants.slice(0, 6);
  }

  function updateSplitMedia() {
    const imgEl = document.getElementById("split-media-img");
    if (!imgEl || state.plants.length === 0) return;
    const pool = getSeasonalPlants();
    if (pool.length === 0) return;
    const cur = pool[state.splitIndex % pool.length];
    const imgs = getPlantImages(cur);
    if (!imgs[0]) return;
    imgEl.src = imgs[0];
    imgEl.alt = cur.title || "계절 큐레이션 식물";
    imgEl.style.cursor = "pointer";
    imgEl.onclick = () => openPlantModal(cur.id);
  }

  function toCardThumbUrl(url) {
    return String(url || "").replace(/=w800$/i, "=w480");
  }

  // ---------- Plant Card Markup (3:4 portrait) ----------
  function createPlantCardHTML(p, idx) {
    const imgs = getPlantImages(p);
    const primary = escapeHtml(toCardThumbUrl(imgs[0] || "assets/logo-clean.png"));
    const secondary = imgs[1] ? escapeHtml(toCardThumbUrl(imgs[1])) : "";
    const loadMode = idx < 4 ? "eager" : "lazy";
    return `
      <article class="plant-card ${p.soldOut ? "is-sold" : ""}" data-id="${escapeHtml(p.id)}">
        <div class="plant-thumb-wrap">
          <img src="${primary}" alt="${escapeHtml(p.title)}" loading="${loadMode}" decoding="async" referrerpolicy="no-referrer" />
          ${secondary ? `<img class="thumb-secondary" src="${secondary}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" />` : ""}
          ${p.nonToxic && !p.soldOut ? '<span class="plant-corner-flag">PET SAFE</span>' : ""}
        </div>
        <div class="plant-body">
          <h3 class="plant-title">${escapeHtml(p.title)}</h3>
          <p class="plant-price">${window.DiveInStore.formatPrice(p.price)}</p>
        </div>
      </article>
    `;
  }

  // ---------- Filter & Render Plant Archive ----------
  function getFilteredPlants() {
    let list = state.plants.slice();

    if (state.category === "Non-Toxic") {
      list = list.filter((p) => p.nonToxic);
    } else if (state.category === "SeasonPick") {
      list = list.filter((p) => p.season === state.season || p.season === "all");
    } else if (state.category !== "All") {
      list = list.filter((p) => p.category === state.category);
    }

    if (state.difficulty !== "all") {
      list = list.filter((p) => p.difficulty === state.difficulty);
    }

    if (state.hideSoldOut) {
      list = list.filter((p) => !p.soldOut);
    }

    if (state.search.trim()) {
      const q = state.search.trim().toLowerCase();
      list = list.filter((p) =>
        (p.title || "").toLowerCase().includes(q) ||
        (p.description || "").toLowerCase().includes(q) ||
        (p.tags || []).some((t) => String(t).toLowerCase().includes(q)) ||
        (p.category || "").toLowerCase().includes(q)
      );
    }

    if (state.sort === "price-asc") {
      list.sort((a, b) => (a.price || 0) - (b.price || 0));
    } else if (state.sort === "price-desc") {
      list.sort((a, b) => (b.price || 0) - (a.price || 0));
    } else if (state.sort === "newest") {
      list.sort((a, b) => Number(b.createdAt || b.id || 0) - Number(a.createdAt || a.id || 0));
    }

    return list;
  }

  function renderPlants() {
    const grid = document.getElementById("plant-grid");
    const countEl = document.getElementById("catalog-count");
    const loadMoreBtn = document.getElementById("load-more-btn");
    const showAllBtn = document.getElementById("show-all-btn");

    if (!grid) return;

    const filtered = getFilteredPlants();
    const visible = filtered.slice(0, state.visibleCount);

    if (countEl) {
      countEl.textContent = `총 ${filtered.length}개의 식물 중 ${visible.length}개 표시`;
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align:center; padding:64px 20px; color:var(--ink-muted); border:1px solid var(--border-hairline);">
          조건에 맞는 식물이 없습니다. 검색어나 필터를 변경해 보세요.
        </div>
      `;
    } else {
      grid.innerHTML = visible.map((p, idx) => createPlantCardHTML(p, idx)).join("");
      grid.querySelectorAll(".plant-card").forEach((card) => {
        card.addEventListener("click", () => openPlantModal(card.dataset.id));
      });
    }

    const hasMore = visible.length < filtered.length;
    if (loadMoreBtn) {
      loadMoreBtn.style.display = hasMore ? "inline-flex" : "none";
      loadMoreBtn.textContent = `더보기 (${visible.length} / ${filtered.length}) →`;
    }
    if (showAllBtn) {
      showAllBtn.style.display = hasMore ? "inline-flex" : "none";
    }
  }

  function syncCategoryTabUI(activeCat) {
    document.querySelectorAll(".cat-tab").forEach((t) => {
      const isAct = t.dataset.cat === activeCat;
      t.classList.toggle("active", isAct);
      t.setAttribute("aria-selected", String(isAct));
    });
  }

  function jumpToArchiveFilter({ category, difficulty }) {
    state.category = category || "All";
    syncCategoryTabUI(state.category);

    const diffSel = document.getElementById("filter-difficulty");
    state.difficulty = difficulty || "all";
    if (diffSel) diffSel.value = state.difficulty;

    // Reset stale search & sold-out filters so jumped collections are never unexpectedly empty
    const searchInput = document.getElementById("plant-search");
    const hideSold = document.getElementById("filter-hide-sold");
    state.search = "";
    state.hideSoldOut = false;
    if (searchInput) searchInput.value = "";
    if (hideSold) hideSold.checked = false;

    state.visibleCount = 24;
    renderPlants();
    document.getElementById("plants").scrollIntoView({ behavior: "smooth" });
  }

  // ---------- Plant Detail Modal (Multi-Photo Gallery up to 4) ----------
  let modalImages = [];
  let modalImgIndex = 0;

  function updateModalPhoto(idx) {
    const imgEl = document.getElementById("modal-img");
    const counterEl = document.getElementById("modal-img-counter");
    if (modalImages.length === 0) {
      imgEl.src = "assets/logo-clean.png";
      if (counterEl) counterEl.textContent = "";
      return;
    }
    modalImgIndex = (idx + modalImages.length) % modalImages.length;
    imgEl.src = modalImages[modalImgIndex];
    if (counterEl) {
      counterEl.textContent = `${modalImgIndex + 1} / ${modalImages.length}`;
    }
    document.querySelectorAll("#modal-thumbs .modal-thumb-btn").forEach((btn, i) => {
      btn.classList.toggle("active", i === modalImgIndex);
    });
  }

  function openPlantModal(id) {
    const plant = state.plants.find((p) => String(p.id) === String(id));
    if (!plant) return;

    const backdrop = document.getElementById("plant-modal");
    modalImages = getPlantImages(plant);
    modalImgIndex = 0;

    const hasMultiple = modalImages.length > 1;
    const prevBtn = document.getElementById("modal-img-prev");
    const nextBtn = document.getElementById("modal-img-next");
    const counterEl = document.getElementById("modal-img-counter");
    const thumbsHost = document.getElementById("modal-thumbs");

    if (prevBtn) prevBtn.style.display = hasMultiple ? "grid" : "none";
    if (nextBtn) nextBtn.style.display = hasMultiple ? "grid" : "none";
    if (counterEl) counterEl.style.display = hasMultiple ? "block" : "none";
    if (thumbsHost) {
      thumbsHost.style.display = hasMultiple ? "grid" : "none";
      thumbsHost.innerHTML = hasMultiple
        ? modalImages.map((src, i) => `
            <button type="button" class="modal-thumb-btn ${i === 0 ? "active" : ""}" data-thumb-idx="${i}">
              <img src="${escapeHtml(src)}" alt="${escapeHtml(plant.title)} ${i + 1}" referrerpolicy="no-referrer" />
            </button>
          `).join("")
        : "";
      thumbsHost.querySelectorAll(".modal-thumb-btn").forEach((btn) => {
        btn.addEventListener("click", () => updateModalPhoto(Number(btn.dataset.thumbIdx)));
      });
    }

    document.getElementById("modal-img").alt = plant.title;
    updateModalPhoto(0);

    document.getElementById("modal-title").textContent = plant.title + (plant.soldOut ? " [판매완료]" : "");
    document.getElementById("modal-price").textContent = window.DiveInStore.formatPrice(plant.price);
    document.getElementById("modal-desc").textContent = plant.description || "";
    document.getElementById("modal-spec-cat").textContent = plant.category || "반려식물";
    document.getElementById("modal-spec-diff").textContent = "난이도 " + (plant.difficulty || "하");
    document.getElementById("modal-spec-height").textContent = plant.height || "매장 문의";
    document.getElementById("modal-spec-pet").textContent = plant.nonToxic ? "Pet Friendly (Non-Toxic)" : "일반 관엽/식물";

    const tagsHost = document.getElementById("modal-tags");
    tagsHost.innerHTML = (plant.tags || []).map((t) => `<span class="modal-tag">#${escapeHtml(t)}</span>`).join("");

    backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
    const closeBtn = document.getElementById("modal-close-btn");
    if (closeBtn) closeBtn.focus();
  }

  function closePlantModal() {
    const backdrop = document.getElementById("plant-modal");
    if (backdrop) backdrop.classList.remove("open");
    document.body.style.overflow = "";
  }

  // ---------- Init ----------
  async function init() {
    initScrollEffects();

    // 1. Instant 0ms First Paint from localStorage cache or DEFAULT_PLANTS
    const instantPlants = window.DiveInStore.getCachedPlantsSync();
    const instantPref = window.DiveInStore.getSeasonPref();
    const instantSeason = instantPref === "auto" ? window.DiveInStore.getAutoSeason() : instantPref;
    const instantSignature = JSON.stringify(instantPlants);

    state.plants = instantPlants;
    applySeason(instantSeason);
    renderPlants();

    // 2. Parallel background revalidation from server APIs (no blocking waterfall)
    Promise.all([
      window.DiveInStore.loadPlants(),
      window.DiveInStore.loadSeasonPref()
    ]).then(([plantRes, serverPref]) => {
      const serverSeason = serverPref === "auto" ? window.DiveInStore.getAutoSeason() : serverPref;
      const plantsChanged = JSON.stringify(plantRes.plants) !== instantSignature;
      const seasonChanged = serverSeason !== state.season;

      if (plantsChanged) {
        state.plants = plantRes.plants;
      }
      if (seasonChanged) {
        applySeason(serverSeason);
      } else if (plantsChanged) {
        updateSplitMedia();
      }
      if (plantsChanged) {
        renderPlants();
      }
    }).catch(() => {});

    const headerSearchBtn = document.getElementById("header-search-btn");
    const mobileFilterBtn = document.getElementById("mobile-filter-toggle");
    const filterPanel = document.getElementById("plant-filter-panel");
    const searchInput = document.getElementById("plant-search");

    if (headerSearchBtn) {
      headerSearchBtn.addEventListener("click", () => {
        if (filterPanel && !filterPanel.classList.contains("is-open")) {
          filterPanel.classList.add("is-open");
          if (mobileFilterBtn) {
            mobileFilterBtn.setAttribute("aria-expanded", "true");
            mobileFilterBtn.textContent = "✕ 검색 · 필터 닫기";
          }
        }
        document.getElementById("plants").scrollIntoView({ behavior: "smooth" });
        if (searchInput) setTimeout(() => searchInput.focus(), 420);
      });
    }

    if (mobileFilterBtn && filterPanel) {
      mobileFilterBtn.addEventListener("click", () => {
        const isOpen = filterPanel.classList.toggle("is-open");
        mobileFilterBtn.setAttribute("aria-expanded", String(isOpen));
        mobileFilterBtn.textContent = isOpen ? "✕ 검색 · 필터 닫기" : "🔍 검색 · 필터 열기";
      });
    }

    const splitPrev = document.getElementById("split-prev-btn");
    const splitNext = document.getElementById("split-next-btn");
    const splitCta = document.getElementById("split-cta-btn");
    if (splitPrev) {
      splitPrev.addEventListener("click", () => {
        const len = getSeasonalPlants().length || 1;
        state.splitIndex = (state.splitIndex - 1 + len) % len;
        updateSplitMedia();
      });
    }
    if (splitNext) {
      splitNext.addEventListener("click", () => {
        const len = getSeasonalPlants().length || 1;
        state.splitIndex = (state.splitIndex + 1) % len;
        updateSplitMedia();
      });
    }
    if (splitCta) {
      splitCta.addEventListener("click", () => jumpToArchiveFilter({ category: "SeasonPick" }));
    }

    document.querySelectorAll(".collection-jump").forEach((btn) => {
      btn.addEventListener("click", () => {
        jumpToArchiveFilter({
          category: btn.dataset.jumpCat || "All",
          difficulty: btn.dataset.jumpDiff || "all"
        });
      });
    });

    document.querySelectorAll(".cat-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.category = tab.dataset.cat;
        syncCategoryTabUI(state.category);
        state.visibleCount = 24;
        renderPlants();
      });
    });

    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        state.search = e.target.value;
        state.visibleCount = 24;
        renderPlants();
      });
    }

    const diffSel = document.getElementById("filter-difficulty");
    if (diffSel) {
      diffSel.addEventListener("change", (e) => {
        state.difficulty = e.target.value;
        state.visibleCount = 24;
        renderPlants();
      });
    }

    const sortSel = document.getElementById("filter-sort");
    if (sortSel) {
      sortSel.addEventListener("change", (e) => {
        state.sort = e.target.value;
        state.visibleCount = 24;
        renderPlants();
      });
    }

    const hideSold = document.getElementById("filter-hide-sold");
    if (hideSold) {
      hideSold.addEventListener("change", (e) => {
        state.hideSoldOut = e.target.checked;
        state.visibleCount = 24;
        renderPlants();
      });
    }

    const loadMoreBtn = document.getElementById("load-more-btn");
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener("click", () => {
        state.visibleCount += 24;
        renderPlants();
      });
    }

    const showAllBtn = document.getElementById("show-all-btn");
    if (showAllBtn) {
      showAllBtn.addEventListener("click", () => {
        state.visibleCount = 9999;
        renderPlants();
      });
    }

    const modalBackdrop = document.getElementById("plant-modal");
    document.getElementById("modal-close-btn").addEventListener("click", closePlantModal);
    const modalPrev = document.getElementById("modal-img-prev");
    const modalNext = document.getElementById("modal-img-next");
    if (modalPrev) modalPrev.addEventListener("click", () => updateModalPhoto(modalImgIndex - 1));
    if (modalNext) modalNext.addEventListener("click", () => updateModalPhoto(modalImgIndex + 1));

    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closePlantModal();
    });
    document.addEventListener("keydown", (e) => {
      if (!modalBackdrop.classList.contains("open")) return;
      if (e.key === "Escape") closePlantModal();
      else if (e.key === "ArrowLeft" && modalImages.length > 1) updateModalPhoto(modalImgIndex - 1);
      else if (e.key === "ArrowRight" && modalImages.length > 1) updateModalPhoto(modalImgIndex + 1);
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
