// DIVE IN FLOWER — Minimal Gallery Storefront Controller (hoji.kr-inspired)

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
    heroIndex: 0,
    heroPaused: false,
    splitIndex: 0
  };

  const HERO_SLIDES = [
    {
      sub: "ILGWANG, BUSAN · SIGNATURE BLUE",
      title: "Dive In Flower — 일광 블루 아크릴 오브제",
      image: "https://mblogthumb-phinf.pstatic.net/MjAyMzEwMTNfMjIg/MDAxNjk3MTg2MTMxMTk3.IFDXsMKzL4Jf_7II1UDmCdBXayDiSSlOgsIRxj3oHYcg.oRThOjKH49t_C3y4KxfseKp75UtbnYoQq52ykxmBmNog.JPEG.prahang/IMG_8617.JPG?type=w800"
    },
    {
      sub: "COASTAL FLOWER & PLANT SHOP",
      title: "부산 기장 일광 해빛6로 61-10, 1층",
      image: "https://mblogthumb-phinf.pstatic.net/MjAyMzEwMTNfNzUg/MDAxNjk3MTg1NzI0NzQz.t5u9tPNKKk3lLvA8akiUhURZa3F4whqJd6moofnkpzog.St813mTvk7Acf8-wGOX1pKbDM1o7pTX8U20GgJ3ypNcg.JPEG.prahang/IMG_8464.JPG?type=w800"
    },
    {
      sub: "BOTANICAL ARCHIVE",
      title: "노출 콘크리트와 코발트 블루가 만나는 식물 아틀리에",
      image: "https://mblogthumb-phinf.pstatic.net/MjAyMzEwMTNfNTQg/MDAxNjk3MTg2MDU1ODUx.pwr4bCtna3Iik0mgnquBe_9l3ElOUVIdJsrWVTvUTLYg.lzc4ENGyJVPxRNgoumg2ik86y1SlabNpF08o4Thxz9Ug.JPEG.prahang/IMG_8458.JPG?type=w800"
    },
    {
      sub: "FLOWER · PLANT · ART",
      title: "선명한 계절 꽃과 작은 드로잉·포스터가 어우러진 공간",
      image: "https://mblogthumb-phinf.pstatic.net/MjAyMzEwMTNfMTI0/MDAxNjk3MTg3MTY3MjIz.ECCXYuHBhVJ9y5p9nJwk5K9x3F06AZVRuH_iqi0g-pwg.6TdfiaB1JeGogd9vZS0jXnnOXONuFwtwQOgRsS8ZSpUg.JPEG.prahang/IMG_8549.JPG?type=w800"
    }
  ];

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
      .replace(/"/g, "&quot;");
  }

  // ---------- Season Application ----------
  function applySeason(season) {
    const valid = ["spring", "summer", "autumn", "winter"];
    const target = valid.includes(season) ? season : window.DiveInStore.getAutoSeason();
    state.season = target;
    document.documentElement.setAttribute("data-season", target);

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute("content", "#ffffff");
    }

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

  // ---------- Header Scroll Transparency & Scroll-to-Top ----------
  function initScrollEffects() {
    const header = document.getElementById("site-header");
    const topBtn = document.getElementById("scroll-top-btn");

    function onScroll() {
      const y = window.scrollY || 0;
      if (header) header.classList.toggle("is-scrolled", y > 40);
      if (topBtn) topBtn.classList.toggle("visible", y > 480);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (topBtn) {
      topBtn.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  }

  // ---------- Full-Bleed Hero Banner ----------
  function initHeroBanner() {
    const banner = document.getElementById("home");
    const slidesHost = document.getElementById("hero-slides");
    const subEl = document.getElementById("hero-caption-sub");
    const mainEl = document.getElementById("hero-caption-main");
    const prevBtn = document.getElementById("hero-prev-btn");
    const nextBtn = document.getElementById("hero-next-btn");
    const pauseBtn = document.getElementById("hero-pause-btn");

    if (!slidesHost) return;

    slidesHost.innerHTML = HERO_SLIDES.map((s, idx) => `
      <div class="hero-slide ${idx === 0 ? "active" : ""}">
        <img src="${s.image}" alt="${escapeHtml(s.title)}" referrerpolicy="no-referrer" />
      </div>
    `).join("");

    function showHero(i) {
      state.heroIndex = (i + HERO_SLIDES.length) % HERO_SLIDES.length;
      slidesHost.querySelectorAll(".hero-slide").forEach((el, idx) => {
        el.classList.toggle("active", idx === state.heroIndex);
      });
      const cur = HERO_SLIDES[state.heroIndex];
      if (subEl) subEl.textContent = cur.sub;
      if (mainEl) mainEl.textContent = cur.title;
    }

    showHero(0);

    setInterval(() => {
      if (!state.heroPaused) showHero(state.heroIndex + 1);
    }, 5600);

    if (prevBtn) prevBtn.addEventListener("click", () => showHero(state.heroIndex - 1));
    if (nextBtn) nextBtn.addEventListener("click", () => showHero(state.heroIndex + 1));
    if (pauseBtn) {
      pauseBtn.addEventListener("click", () => {
        state.heroPaused = !state.heroPaused;
        banner.classList.toggle("paused", state.heroPaused);
        if (window.DiveInCinema) window.DiveInCinema.setPaused(state.heroPaused);
        pauseBtn.textContent = state.heroPaused ? "▶" : "❚❚";
      });
    }
  }

  // ---------- Seasonal Split Carousel ----------
  function getSeasonalPlants() {
    const picked = state.plants.filter((p) => !p.soldOut && p.season === state.season);
    return picked.length >= 3 ? picked : state.plants.filter((p) => !p.soldOut).slice(0, 6);
  }

  function updateSplitMedia() {
    const imgEl = document.getElementById("split-media-img");
    if (!imgEl || state.plants.length === 0) return;
    const pool = getSeasonalPlants();
    const cur = pool[state.splitIndex % pool.length];
    if (!cur) return;
    imgEl.src = cur.image;
    imgEl.alt = cur.title;
    imgEl.style.cursor = "pointer";
    imgEl.onclick = () => openPlantModal(cur.id);
  }

  function normalizeImageUrl(url) {
    return String(url || "").replace("/diveinflower/600/", "/diveinflower/");
  }

  function getPlantImages(p) {
    if (Array.isArray(p.images) && p.images.length > 0) {
      return p.images.filter(Boolean).map(normalizeImageUrl).slice(0, 4);
    }
    return p.image ? [normalizeImageUrl(p.image)] : [];
  }

  // ---------- Plant Card Markup (hoji.kr minimalist 3:4 card) ----------
  function createPlantCardHTML(p) {
    const imgs = getPlantImages(p);
    const primary = imgs[0] || "";
    const secondary = imgs[1] || "";
    return `
      <article class="plant-card ${p.soldOut ? "is-sold" : ""}" data-id="${p.id}">
        <div class="plant-thumb-wrap">
          <img src="${primary}" alt="${escapeHtml(p.title)}" loading="lazy" referrerpolicy="no-referrer" />
          ${secondary ? `<img class="thumb-secondary" src="${secondary}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : ""}
          ${p.nonToxic && !p.soldOut ? '<span class="plant-corner-flag">PET SAFE</span>' : ""}
        </div>
        <div class="plant-body">
          <h3 class="plant-title">${escapeHtml(p.title)}</h3>
          <p class="plant-price">${window.DiveInStore.formatPrice(p.price)}</p>
        </div>
      </article>
    `;
  }

  // ---------- Render Our Favorite (8 curated plants) ----------
  function renderFavorites() {
    const host = document.getElementById("favorites-grid");
    if (!host) return;
    const favs = state.plants.filter((p) => !p.soldOut && p.price > 0).slice(0, 8);
    host.innerHTML = favs.map(createPlantCardHTML).join("");
    host.querySelectorAll(".plant-card").forEach((card) => {
      card.addEventListener("click", () => openPlantModal(card.dataset.id));
    });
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
        (p.tags || []).some((t) => t.toLowerCase().includes(q)) ||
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
      grid.innerHTML = visible.map(createPlantCardHTML).join("");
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

  function jumpToArchiveFilter({ category, difficulty }) {
    if (category) {
      state.category = category;
      document.querySelectorAll(".cat-tab").forEach((t) => {
        t.classList.toggle("active", t.dataset.cat === category);
      });
    } else {
      state.category = "All";
      document.querySelectorAll(".cat-tab").forEach((t) => {
        t.classList.toggle("active", t.dataset.cat === "All");
      });
    }

    const diffSel = document.getElementById("filter-difficulty");
    state.difficulty = difficulty || "all";
    if (diffSel) diffSel.value = state.difficulty;

    state.visibleCount = 24;
    renderPlants();
    document.getElementById("plants").scrollIntoView({ behavior: "smooth" });
  }

  // ---------- Studio Gallery Strip ----------
  function renderStudioStrip() {
    const host = document.getElementById("studio-strip-grid");
    if (!host || !window.DIVE_IN_SHOP_GALLERY) return;

    host.innerHTML = window.DIVE_IN_SHOP_GALLERY.map((item) => `
      <figure class="studio-strip-card">
        <div class="studio-strip-thumb">
          <img src="${item.image}" alt="${escapeHtml(item.title)}" loading="lazy" referrerpolicy="no-referrer" />
        </div>
        <figcaption class="studio-strip-cap">${escapeHtml(item.title)}</figcaption>
      </figure>
    `).join("");
  }

  // ---------- Plant Detail Modal (Multi-Photo Gallery up to 4) ----------
  let modalImages = [];
  let modalImgIndex = 0;

  function updateModalPhoto(idx) {
    if (modalImages.length === 0) return;
    modalImgIndex = (idx + modalImages.length) % modalImages.length;
    const imgEl = document.getElementById("modal-img");
    const counterEl = document.getElementById("modal-img-counter");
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
              <img src="${src}" alt="${escapeHtml(plant.title)} ${i + 1}" referrerpolicy="no-referrer" />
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
  }

  function closePlantModal() {
    document.getElementById("plant-modal").classList.remove("open");
    document.body.style.overflow = "";
  }

  // ---------- Init ----------
  async function init() {
    initScrollEffects();
    initHeroBanner();
    renderStudioStrip();

    const { plants } = await window.DiveInStore.loadPlants();
    state.plants = plants;

    const pref = await window.DiveInStore.loadSeasonPref();
    const initialSeason = pref === "auto" ? window.DiveInStore.getAutoSeason() : pref;
    applySeason(initialSeason);

    renderFavorites();
    renderPlants();

    // Header search icon opens filter panel & focuses search input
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

    // Split carousel controls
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

    // Collection editorial jump links
    document.querySelectorAll(".collection-jump").forEach((btn) => {
      btn.addEventListener("click", () => {
        jumpToArchiveFilter({
          category: btn.dataset.jumpCat || "All",
          difficulty: btn.dataset.jumpDiff || "all"
        });
      });
    });

    // Category tabs
    document.querySelectorAll(".cat-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".cat-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        state.category = tab.dataset.cat;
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
        renderPlants();
      });
    }

    const sortSel = document.getElementById("filter-sort");
    if (sortSel) {
      sortSel.addEventListener("change", (e) => {
        state.sort = e.target.value;
        renderPlants();
      });
    }

    const hideSold = document.getElementById("filter-hide-sold");
    if (hideSold) {
      hideSold.addEventListener("change", (e) => {
        state.hideSoldOut = e.target.checked;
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

    // Modal close & multi-photo nav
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
      if (e.key === "Escape") closePlantModal();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
