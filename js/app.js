// DIVE IN FLOWER — Main Storefront Controller

(function () {
  const state = {
    plants: [],
    season: "winter",
    category: "All",
    difficulty: "all",
    search: "",
    hideSoldOut: false,
    sort: "default",
    visibleCount: 24,
    reelIndex: 0,
    reelPaused: false,
    frames: 0
  };

  const HERO_REEL_SLIDES = [
    {
      tag: "SCENE 01 · SIGNATURE BLUE",
      title: "Dive In Flower — 일광 블루 아크릴 오브제",
      image: "https://mblogthumb-phinf.pstatic.net/MjAyMzEwMTNfMjIg/MDAxNjk3MTg2MTMxMTk3.IFDXsMKzL4Jf_7II1UDmCdBXayDiSSlOgsIRxj3oHYcg.oRThOjKH49t_C3y4KxfseKp75UtbnYoQq52ykxmBmNog.JPEG.prahang/IMG_8617.JPG?type=w800"
    },
    {
      tag: "SCENE 02 · COASTAL EXTERIOR",
      title: "부산 기장 일광 해빛6로 61-10, 1층",
      image: "https://mblogthumb-phinf.pstatic.net/MjAyMzEwMTNfNzUg/MDAxNjk3MTg1NzI0NzQz.t5u9tPNKKk3lLvA8akiUhURZa3F4whqJd6moofnkpzog.St813mTvk7Acf8-wGOX1pKbDM1o7pTX8U20GgJ3ypNcg.JPEG.prahang/IMG_8464.JPG?type=w800"
    },
    {
      tag: "SCENE 03 · BOTANICAL GALLERY",
      title: "노출 콘크리트와 코발트 블루가 만나는 식물 아틀리에",
      image: "https://mblogthumb-phinf.pstatic.net/MjAyMzEwMTNfNTQg/MDAxNjk3MTg2MDU1ODUx.pwr4bCtna3Iik0mgnquBe_9l3ElOUVIdJsrWVTvUTLYg.lzc4ENGyJVPxRNgoumg2ik86y1SlabNpF08o4Thxz9Ug.JPEG.prahang/IMG_8458.JPG?type=w800"
    },
    {
      tag: "SCENE 04 · SEASONAL PLANT",
      title: "포인세티아 · 아라우카리아 · 희귀 반려식물 컬렉션",
      image: "https://lh3.googleusercontent.com/Jhb1HUv7n7IpSVAg7TCiTFrNU9HWysLrjvBLDjZD7S8EyVO6_VcfRWHfrk5BxGZlLV7jQLjryTT4P049b_SuwffxLgIazzrcGb1FwWb-LF4hNCWXl_t1=w800"
    },
    {
      tag: "SCENE 05 · FLOWER & ART",
      title: "선명한 계절 꽃과 작은 드로잉·포스터가 어우러진 공간",
      image: "https://mblogthumb-phinf.pstatic.net/MjAyMzEwMTNfMTI0/MDAxNjk3MTg3MTY3MjIz.ECCXYuHBhVJ9y5p9nJwk5K9x3F06AZVRuH_iqi0g-pwg.6TdfiaB1JeGogd9vZS0jXnnOXONuFwtwQOgRsS8ZSpUg.JPEG.prahang/IMG_8549.JPG?type=w800"
    }
  ];

  // ---------- Season Control ----------
  function applySeason(season, persist) {
    const valid = ["spring", "summer", "autumn", "winter"];
    const target = valid.includes(season) ? season : window.DiveInStore.getAutoSeason();
    state.season = target;
    document.documentElement.setAttribute("data-season", target);

    if (window.DiveInCinema) {
      window.DiveInCinema.setSeason(target);
    }

    const cfg = window.DIVE_IN_SEASONS && window.DIVE_IN_SEASONS[target];
    if (cfg) {
      const tagEl = document.getElementById("hero-season-tagline");
      const hudEl = document.getElementById("hud-season-label");
      const marqueeEl = document.getElementById("marquee-season-text");
      if (tagEl) tagEl.textContent = cfg.tagline;
      if (hudEl) hudEl.textContent = cfg.nameKo;
      if (marqueeEl) marqueeEl.textContent = cfg.label;
    }

    document.querySelectorAll(".season-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.season === target);
    });

    if (persist) {
      window.DiveInStore.setSeasonPref(target);
    }
    renderPlants();
  }

  // ---------- Hero Cinema Reel & Timecode ----------
  function initHeroReel() {
    const stage = document.getElementById("cinema-stage");
    const slidesHost = document.getElementById("reel-slides");
    const capTag = document.getElementById("reel-caption-tag");
    const capTitle = document.getElementById("reel-caption-title");
    const timecodeEl = document.getElementById("cinema-timecode");
    const pauseBtn = document.getElementById("reel-pause-btn");
    const nextBtn = document.getElementById("reel-next-btn");

    if (!slidesHost) return;

    slidesHost.innerHTML = HERO_REEL_SLIDES.map((s, idx) => `
      <div class="reel-slide ${idx === 0 ? "active" : ""}" data-idx="${idx}">
        <img src="${s.image}" alt="${s.title}" referrerpolicy="no-referrer" />
      </div>
    `).join("");

    function showSlide(i) {
      state.reelIndex = (i + HERO_REEL_SLIDES.length) % HERO_REEL_SLIDES.length;
      slidesHost.querySelectorAll(".reel-slide").forEach((el, idx) => {
        el.classList.toggle("active", idx === state.reelIndex);
      });
      const cur = HERO_REEL_SLIDES[state.reelIndex];
      if (capTag) capTag.textContent = cur.tag;
      if (capTitle) capTitle.textContent = cur.title;
    }

    showSlide(0);

    setInterval(() => {
      if (!state.reelPaused) {
        showSlide(state.reelIndex + 1);
      }
    }, 5200);

    // 24fps Cinema Timecode
    setInterval(() => {
      if (state.reelPaused) return;
      state.frames += 1;
      const f = state.frames % 24;
      const totalSec = Math.floor(state.frames / 24);
      const sec = totalSec % 60;
      const min = Math.floor(totalSec / 60) % 60;
      const pad = (n) => String(n).padStart(2, "0");
      if (timecodeEl) {
        timecodeEl.textContent = `00:${pad(min)}:${pad(sec)}:${pad(f)}`;
      }
    }, 1000 / 24);

    if (pauseBtn) {
      pauseBtn.addEventListener("click", () => {
        state.reelPaused = !state.reelPaused;
        stage.classList.toggle("paused", state.reelPaused);
        if (window.DiveInCinema) window.DiveInCinema.setPaused(state.reelPaused);
        pauseBtn.textContent = state.reelPaused ? "▶" : "❚❚";
        pauseBtn.title = state.reelPaused ? "영상 모션 재생" : "영상 모션 일시정지";
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => showSlide(state.reelIndex + 1));
    }
  }

  // ---------- Plant Catalog Filtering & Rendering ----------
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
    const totalStat = document.getElementById("stat-total-plants");

    if (!grid) return;

    if (totalStat) totalStat.textContent = `${state.plants.length}+`;

    const filtered = getFilteredPlants();
    const visible = filtered.slice(0, state.visibleCount);

    if (countEl) {
      countEl.textContent = `총 ${filtered.length}개의 식물 중 ${visible.length}개 표시`;
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align:center; padding:64px 20px; color:var(--text-soft); border:1px dashed var(--border-glass); border-radius:20px;">
          조건에 맞는 식물이 없습니다. 검색어나 필터를 변경해 보세요.
        </div>
      `;
    } else {
      grid.innerHTML = visible.map((p) => {
        const isSeasonPick = p.season === state.season;
        return `
          <article class="plant-card ${p.soldOut ? "is-sold" : ""}" data-id="${p.id}">
            <div class="plant-thumb-wrap">
              <img src="${p.image}" alt="${escapeHtml(p.title)}" loading="lazy" referrerpolicy="no-referrer" />
              <div class="plant-badges-top">
                <div class="badge-group">
                  <span class="badge badge-cat">${escapeHtml(p.category || "플랜트")}</span>
                  ${p.nonToxic ? '<span class="badge badge-pet">😺 Non-Toxic</span>' : ""}
                  ${isSeasonPick ? '<span class="badge badge-season-pick">✦ 계절추천</span>' : ""}
                </div>
                ${p.soldOut ? '<span class="badge badge-sold">판매완료</span>' : ""}
              </div>
            </div>
            <div class="plant-body">
              <h3 class="plant-title">${escapeHtml(p.title)}</h3>
              <p class="plant-desc-short">${escapeHtml(p.description || "")}</p>
              <div class="plant-footer">
                <span class="plant-price">${window.DiveInStore.formatPrice(p.price)}</span>
                <span class="plant-diff">난이도 ${escapeHtml(p.difficulty || "하")}${p.height ? " · " + escapeHtml(p.height) : ""}</span>
              </div>
            </div>
          </article>
        `;
      }).join("");

      grid.querySelectorAll(".plant-card").forEach((card) => {
        card.addEventListener("click", () => openPlantModal(card.dataset.id));
      });
    }

    const hasMore = visible.length < filtered.length;
    if (loadMoreBtn) {
      loadMoreBtn.style.display = hasMore ? "inline-flex" : "none";
      loadMoreBtn.textContent = `더보기 (${visible.length} / ${filtered.length})`;
    }
    if (showAllBtn) {
      showAllBtn.style.display = hasMore ? "inline-flex" : "none";
    }
  }

  // ---------- Plant Detail Modal ----------
  function openPlantModal(id) {
    const plant = state.plants.find((p) => String(p.id) === String(id));
    if (!plant) return;

    const backdrop = document.getElementById("plant-modal");
    document.getElementById("modal-img").src = plant.image;
    document.getElementById("modal-img").alt = plant.title;
    document.getElementById("modal-title").textContent = plant.title + (plant.soldOut ? " [판매완료]" : "");
    document.getElementById("modal-price").textContent = window.DiveInStore.formatPrice(plant.price);
    document.getElementById("modal-desc").textContent = plant.description || "";
    document.getElementById("modal-spec-cat").textContent = plant.category || "반려식물";
    document.getElementById("modal-spec-diff").textContent = "난이도 " + (plant.difficulty || "하");
    document.getElementById("modal-spec-height").textContent = plant.height || "매장 문의";
    document.getElementById("modal-spec-pet").textContent = plant.nonToxic ? "😺 반려동물 안전 (Non-Toxic)" : "일반 관엽/식물";

    const tagsHost = document.getElementById("modal-tags");
    tagsHost.innerHTML = (plant.tags || []).map((t) => `<span class="badge badge-cat">#${escapeHtml(t)}</span>`).join("");

    const reserveBtn = document.getElementById("modal-reserve-btn");
    reserveBtn.disabled = !!plant.soldOut;
    reserveBtn.textContent = plant.soldOut ? "판매완료 (재입고 문의하기)" : "이 식물 예약 · 문의하기";
    reserveBtn.onclick = () => {
      closePlantModal();
      const subj = document.getElementById("contact-subject");
      const msg = document.getElementById("contact-message");
      if (subj) subj.value = `[플랜트 문의] ${plant.title}`;
      if (msg) {
        msg.value = plant.soldOut
          ? `${plant.title} (${window.DiveInStore.formatPrice(plant.price)}) 재입고 일정이 궁금합니다.`
          : `${plant.title} (${window.DiveInStore.formatPrice(plant.price)}) 예약 및 픽업/배송 가능 여부를 문의드립니다.`;
      }
      document.getElementById("contact").scrollIntoView({ behavior: "smooth" });
    };

    backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closePlantModal() {
    const backdrop = document.getElementById("plant-modal");
    backdrop.classList.remove("open");
    document.body.style.overflow = "";
  }

  // ---------- Shop Gallery (Naver Blog Reference) ----------
  function renderShopGallery() {
    const host = document.getElementById("shop-gallery-grid");
    if (!host || !window.DIVE_IN_SHOP_GALLERY) return;

    host.innerHTML = window.DIVE_IN_SHOP_GALLERY.map((item, idx) => `
      <figure class="shop-photo-card" data-gallery-idx="${idx}" style="margin:0;">
        <img src="${item.image}" alt="${escapeHtml(item.title)}" loading="lazy" referrerpolicy="no-referrer" />
        <figcaption class="shop-photo-overlay">
          <span class="shop-photo-tag">${escapeHtml(item.tag)}</span>
          <h4 class="shop-photo-title">${escapeHtml(item.title)}</h4>
          <p class="shop-photo-cap">${escapeHtml(item.caption)}</p>
        </figcaption>
      </figure>
    `).join("");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ---------- Events & Init ----------
  async function init() {
    initHeroReel();
    renderShopGallery();

    // Load plants (Server API or localStorage or 54 defaults)
    const { plants } = await window.DiveInStore.loadPlants();
    state.plants = plants;

    // Apply admin-configured season preference (from server or localStorage) or auto-detect current month
    const pref = await window.DiveInStore.loadSeasonPref();
    const initialSeason = pref === "auto" ? window.DiveInStore.getAutoSeason() : pref;
    applySeason(initialSeason, false);

    // Mobile filter drawer toggle
    const mobileFilterBtn = document.getElementById("mobile-filter-toggle");
    const filterPanel = document.getElementById("plant-filter-panel");
    if (mobileFilterBtn && filterPanel) {
      mobileFilterBtn.addEventListener("click", () => {
        const isOpen = filterPanel.classList.toggle("is-open");
        mobileFilterBtn.setAttribute("aria-expanded", String(isOpen));
        mobileFilterBtn.textContent = isOpen ? "✕ 검색 · 필터 닫기" : "🔍 검색 · 필터 열기";
      });
    }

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

    // Search / Filters
    const searchInput = document.getElementById("plant-search");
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

    // Modal Close
    const modalBackdrop = document.getElementById("plant-modal");
    document.getElementById("modal-close-btn").addEventListener("click", closePlantModal);
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closePlantModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closePlantModal();
    });

    // Contact form
    const contactForm = document.getElementById("contact-form");
    if (contactForm) {
      contactForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const toast = document.getElementById("contact-toast");
        toast.textContent = "문의가 정상적으로 접수되었습니다. 다이브인플라워에서 신속히 회신드리겠습니다!";
        toast.classList.add("show");
        contactForm.reset();
        setTimeout(() => toast.classList.remove("show"), 5500);
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
