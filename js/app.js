// DIVE IN FLOWER — Minimal Gallery Storefront Controller

(function () {
  const state = {
    plants: [],
    settings: null,
    season: "summer",
    category: "All",
    difficulty: "all",
    search: "",
    hideSoldOut: false,
    sort: "default",
    visibleCount: 24,
    splitIndex: 0,
    curationFilter: null // { title, plantIds } when viewing a specific Curation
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

  function getPlantCare(p) {
    const fallback = (window.DEFAULT_CARE_BY_ID && window.DEFAULT_CARE_BY_ID[String(p.id)]) || {};
    return {
      light: (p.light || fallback.light || "반양지").trim(),
      water: (p.water || fallback.water || "주 1회 (겉흙 2~3cm 마르면)").trim(),
      temp: (p.temp || fallback.temp || "18~25°C (최저 10°C)").trim(),
      note: (p.note || fallback.note || "통풍이 잘 되는 밝은 실내 권장").trim()
    };
  }

  function getActiveCuration() {
    const s = state.settings;
    if (!s || !s.activeCurationId) return null;
    const list = Array.isArray(s.curations) ? s.curations : [];
    return list.find((c) => String(c.id) === String(s.activeCurationId)) || null;
  }

  function applyCurationSection() {
    const section = document.getElementById("seasonal-split");
    const plantsSec = document.getElementById("plants");
    if (!section) return;

    const active = getActiveCuration();
    if (!active) {
      section.style.display = "none";
      if (plantsSec) plantsSec.classList.add("page-top-section");
      return;
    }

    section.style.display = "";
    if (plantsSec) plantsSec.classList.remove("page-top-section");

    const eyebrowEl = document.getElementById("split-eyebrow");
    const titleEl = document.getElementById("split-title");
    const descEl = document.getElementById("split-desc");
    const ctaEl = document.getElementById("split-cta-btn");
    if (eyebrowEl) eyebrowEl.textContent = active.eyebrow || "Curation";
    if (titleEl) titleEl.textContent = active.title || "dive in special";
    if (descEl) descEl.textContent = active.desc || "";
    if (ctaEl) ctaEl.textContent = active.ctaText || "큐레이션 식물 보러가기 →";

    const poolLen = getSeasonalPlants().length || 1;
    if (state.splitIndex >= poolLen) state.splitIndex = 0;
    updateSplitMedia();
  }

  const DOG_HELD_SVG = {
    none: "",
    "pink-bouquet": `
      <g stroke="#db2777" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
        <path d="M 56.8 68.5 L 61.2 86.5" fill="none" stroke="#16a34a" stroke-width="2.1"/>
        <g transform="translate(56.0, 92.4)" fill="#fce7f3">
          <ellipse cx="0" cy="-3.9" rx="1.55" ry="2.7" transform="rotate(0)"/>
          <ellipse cx="0" cy="-3.9" rx="1.55" ry="2.7" transform="rotate(52)"/>
          <ellipse cx="0" cy="-3.9" rx="1.55" ry="2.7" transform="rotate(104)"/>
          <ellipse cx="0" cy="-3.9" rx="1.55" ry="2.7" transform="rotate(156)"/>
          <ellipse cx="0" cy="-3.9" rx="1.55" ry="2.7" transform="rotate(208)"/>
          <ellipse cx="0" cy="-3.9" rx="1.55" ry="2.7" transform="rotate(260)"/>
          <ellipse cx="0" cy="-3.9" rx="1.55" ry="2.7" transform="rotate(312)"/>
          <circle cx="0" cy="0" r="2.0" fill="#ec4899" stroke="none"/>
        </g>
        <g transform="translate(42.4, 78.8)" fill="#fbcfe8">
          <ellipse cx="0" cy="-4.1" rx="1.6" ry="2.8" transform="rotate(-15)"/>
          <ellipse cx="0" cy="-4.1" rx="1.6" ry="2.8" transform="rotate(45)"/>
          <ellipse cx="0" cy="-4.1" rx="1.6" ry="2.8" transform="rotate(105)"/>
          <ellipse cx="0" cy="-4.1" rx="1.6" ry="2.8" transform="rotate(165)"/>
          <ellipse cx="0" cy="-4.1" rx="1.6" ry="2.8" transform="rotate(225)"/>
          <ellipse cx="0" cy="-4.1" rx="1.6" ry="2.8" transform="rotate(285)"/>
          <circle cx="0" cy="0" r="2.0" fill="#f472b6" stroke="none"/>
        </g>
        <g transform="translate(53.4, 81.0)" fill="#fce7f3">
          <ellipse cx="0" cy="-5.0" rx="1.85" ry="3.4" transform="rotate(10)"/>
          <ellipse cx="0" cy="-5.0" rx="1.85" ry="3.4" transform="rotate(62)"/>
          <ellipse cx="0" cy="-5.0" rx="1.85" ry="3.4" transform="rotate(114)"/>
          <ellipse cx="0" cy="-5.0" rx="1.85" ry="3.4" transform="rotate(166)"/>
          <ellipse cx="0" cy="-5.0" rx="1.85" ry="3.4" transform="rotate(218)"/>
          <ellipse cx="0" cy="-5.0" rx="1.85" ry="3.4" transform="rotate(270)"/>
          <ellipse cx="0" cy="-5.0" rx="1.85" ry="3.4" transform="rotate(322)"/>
          <circle cx="0" cy="0" r="2.3" fill="#ec4899" stroke="none"/>
        </g>
        <g transform="translate(50.0, 66.5)" fill="#fbcfe8">
          <ellipse cx="0" cy="-5.3" rx="1.95" ry="3.6" transform="rotate(18)"/>
          <ellipse cx="0" cy="-5.3" rx="1.95" ry="3.6" transform="rotate(69)"/>
          <ellipse cx="0" cy="-5.3" rx="1.95" ry="3.6" transform="rotate(120)"/>
          <ellipse cx="0" cy="-5.3" rx="1.95" ry="3.6" transform="rotate(171)"/>
          <ellipse cx="0" cy="-5.3" rx="1.95" ry="3.6" transform="rotate(222)"/>
          <ellipse cx="0" cy="-5.3" rx="1.95" ry="3.6" transform="rotate(273)"/>
          <ellipse cx="0" cy="-5.3" rx="1.95" ry="3.6" transform="rotate(324)"/>
          <circle cx="0" cy="0" r="2.6" fill="#db2777" stroke="none"/>
        </g>
      </g>
    `,
    "maple-leaf": `
      <g transform="translate(51.5, 76.0) rotate(-18)">
        <path d="M 0 5 L 2 15.5" stroke="#78350f" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M 0 -14.5 L 3.2 -6.2 L 10.8 -8.8 L 7.0 -1.5 L 13.8 2.2 L 5.2 4.6 L 7.2 9.2 L 0 6.5 L -7.2 9.2 L -5.2 4.6 L -13.8 2.2 L -7.0 -1.5 L -10.8 -8.8 L -3.2 -6.2 Z" fill="#ef4444" stroke="#991b1b" stroke-width="2.0" stroke-linejoin="round"/>
        <path d="M 0 6 L 0 -9 M 0 2 L 6.5 -2.5 M 0 2 L -6.5 -2.5" stroke="#fecaca" stroke-width="1.35" stroke-linecap="round"/>
      </g>
    `
  };

  function buildOriginalDogSvg({ x = 0, y = 0, scale = 1, held = "none", scarf = "", beanie = false, clipBottom = false, clipId = "" } = {}) {
    const heldSvg = DOG_HELD_SVG[held] || "";
    const bouquetTailSvg = held === "pink-bouquet"
      ? `<path d="M 80.2 65.2 L 96.2 66.8 L 80.8 77.0 Z" fill="#ffffff" stroke-width="2.4"/>`
      : "";
    const clipDef = clipBottom
      ? `<defs><clipPath id="${clipId}"><rect x="0" y="-8" width="52" height="43"/></clipPath></defs>`
      : "";
    const wrapStart = clipBottom ? `<g clip-path="url(#${clipId})">` : "";
    const wrapEnd = clipBottom ? `</g>` : "";
    const beanieSvg = beanie ? `
      <path d="M18.6 7.5 Q24.0 -1.2 29.6 7.2 Z" fill="#0033E1" stroke="#111111" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M17.8 7.6 Q24.0 5.7 30.4 7.3" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M17.8 7.6 Q24.0 5.7 30.4 7.3" stroke="#111111" stroke-width="1.2" stroke-linecap="round" fill="none"/>
      <circle cx="24.1" cy="1.8" r="2.1" fill="#ffffff" stroke="#111111" stroke-width="1.25"/>
    ` : "";
    const scarfSvg = scarf ? `
      <path d="M16.5 23.8 Q25.0 27.0 33.2 23.0" stroke="${scarf}" stroke-width="3.8" stroke-linecap="round"/>
      <path class="sm-dog-scarf" d="M31.0 23.6 L35.4 31.6" stroke="${scarf}" stroke-width="3.0" stroke-linecap="round"/>
    ` : "";

    return `
      <g transform="translate(${x} ${y}) scale(${scale})">
        ${clipDef}
        ${wrapStart}
        <g transform="scale(0.5)" stroke="#111111" stroke-linecap="round" stroke-linejoin="round">
          ${bouquetTailSvg}
          <path d="M 30.5 20.0 C 25.0 16.5, 23.0 10.5, 20.2 5.8 C 27.5 3.6, 36.2 6.8, 39.6 12.2 C 44.5 11.4, 49.5 12.2, 53.6 13.6 C 60.8 9.8, 66.2 7.2, 69.5 3.8 C 72.2 10.5, 72.0 17.5, 67.6 22.8 C 68.8 30.5, 68.6 38.5, 66.2 45.2 C 75.5 52.0, 80.8 63.0, 81.2 75.5 C 81.2 81.2, 79.6 85.2, 76.2 86.4 L 75.0 87.2 C 81.5 92.2, 87.2 94.5, 91.8 95.8 C 92.8 103.5, 91.4 114.0, 84.5 123.2 C 79.2 123.5, 76.6 116.5, 76.8 108.6 C 70.5 106.5, 65.0 103.5, 61.8 100.2 L 53.2 112.5 C 46.8 120.5, 40.5 126.2, 35.5 127.0 C 25.8 125.0, 14.2 118.8, 13.0 112.2 C 12.4 106.5, 20.5 101.8, 27.0 106.5 L 41.5 94.5 C 34.8 88.0, 31.8 81.2, 31.2 74.5 L 12.8 83.2 C 6.5 83.5, 4.2 77.5, 3.6 71.2 C 3.6 66.2, 9.2 64.5, 13.2 66.4 C 20.2 59.5, 27.5 53.5, 33.8 48.6 C 26.8 48.5, 23.0 43.2, 23.2 36.8 C 23.5 30.8, 27.8 28.5, 32.5 28.2 Z" fill="#ffffff" stroke="none"/>
          <path d="M 30.5 20.0 C 25.5 16.5, 24.0 10.8, 20.6 6.2 C 19.8 5.2, 21.0 4.8, 22.8 4.6 C 29.6 3.8, 36.6 7.0, 39.6 12.2 L 38.6 13.5" fill="none" stroke-width="3.0"/>
          <path d="M 39.8 12.2 C 44.5 11.4, 49.5 12.4, 53.6 13.6" fill="none" stroke-width="3.0"/>
          <path d="M 53.6 13.6 C 60.5 9.8, 66.2 7.2, 69.5 3.8 C 72.2 10.5, 72.0 17.5, 67.6 22.8 L 68.8 27.2" fill="none" stroke-width="3.1"/>
          <path d="M 67.8 23.5 C 68.8 31.0, 68.4 39.0, 66.2 44.2" fill="none" stroke-width="3.1"/>
          <path d="M 30.5 20.2 L 32.5 28.2 C 26.5 29.0, 23.2 32.8, 23.2 37.8 C 23.2 44.5, 27.8 48.6, 35.8 48.5" fill="none" stroke-width="3.1"/>
          <path d="M 32.8 35.0 Q 38.2 34.2 42.3 37.3" fill="none" stroke-width="1.75"/>
          <ellipse cx="36.0" cy="39.1" rx="3.4" ry="2.2" fill="#111111" stroke="none"/>
          <ellipse cx="41.0" cy="29.8" rx="3.2" ry="3.8" fill="#ffffff" stroke-width="2.0"/>
          <circle cx="42.4" cy="28.6" r="1.55" fill="#111111" stroke="none"/>
          <ellipse cx="50.4" cy="29.0" rx="4.3" ry="4.0" fill="#ffffff" stroke-width="2.0"/>
          <circle cx="52.4" cy="27.8" r="1.9" fill="#111111" stroke="none"/>
          <path d="M 33.8 49.0 C 26.2 54.5, 19.2 60.5, 13.0 66.4 C 8.5 65.0, 3.8 66.8, 3.8 71.8 C 3.8 76.2, 5.8 81.2, 8.8 82.6 C 12.2 84.0, 18.8 80.8, 26.0 77.2 L 34.2 73.5" fill="none" stroke-width="3.1"/>
          <path d="M 5.4 74.6 L 10.8 71.8" fill="none" stroke-width="2.4"/>
          <path d="M 7.8 81.2 L 13.8 78.2" fill="none" stroke-width="2.4"/>
          <path d="M 31.2 75.5 C 32.8 83.2, 36.2 89.5, 41.8 94.0" fill="none" stroke-width="3.1"/>
          <path d="M 44.2 93.2 L 27.0 106.5 C 22.8 102.8, 15.2 104.2, 13.2 109.5 C 11.4 114.5, 15.5 119.8, 23.2 123.5 C 28.8 126.2, 34.0 127.4, 37.8 126.4 C 45.2 123.8, 56.2 108.5, 65.5 95.2" fill="none" stroke-width="3.1"/>
          <path d="M 17.5 106.8 L 22.4 109.8" fill="none" stroke-width="2.4"/>
          <path d="M 14.0 111.6 L 18.8 113.8" fill="none" stroke-width="2.4"/>
          <path d="M 74.8 87.2 C 80.5 91.5, 86.2 94.5, 91.8 95.8 C 92.8 103.8, 91.4 114.2, 84.5 123.2 C 80.2 124.2, 76.5 117.2, 76.8 108.6 C 70.5 106.5, 65.0 103.5, 62.0 100.4" fill="none" stroke-width="3.1"/>
          <path d="M 91.0 110.2 L 87.6 107.0" fill="none" stroke-width="2.4"/>
          <path d="M 87.4 118.2 L 84.8 115.0" fill="none" stroke-width="2.4"/>
          ${heldSvg}
          <path d="M 66.2 46.5 C 76.2 53.0, 81.2 64.0, 81.2 76.2 C 81.2 81.8, 79.4 85.8, 76.2 86.2 C 74.2 86.4, 74.8 84.0, 76.4 82.0" fill="none" stroke-width="3.1"/>
          <path d="M 59.0 67.5 C 63.0 72.5, 64.4 79.2, 63.0 86.2 C 65.5 89.2, 68.8 88.8, 71.2 83.2 C 70.6 87.2, 72.8 88.2, 75.6 85.2" fill="none" stroke-width="3.1"/>
        </g>
        ${wrapEnd}
        ${beanieSvg}
        ${scarfSvg}
      </g>
    `;
  }

  function buildSnowStarSvg(cx, cy, r, color, cls, delay) {
    const dx = r * 0.866;
    const dy = r * 0.5;
    const styleAttr = delay ? ` style="animation-delay:${delay}"` : "";
    return `
      <g class="${cls}"${styleAttr} stroke="${color}" stroke-width="1.35" stroke-linecap="round">
        <line x1="${cx}" y1="${(cy - r).toFixed(2)}" x2="${cx}" y2="${(cy + r).toFixed(2)}"/>
        <line x1="${(cx - dx).toFixed(2)}" y1="${(cy - dy).toFixed(2)}" x2="${(cx + dx).toFixed(2)}" y2="${(cy + dy).toFixed(2)}"/>
        <line x1="${(cx - dx).toFixed(2)}" y1="${(cy + dy).toFixed(2)}" x2="${(cx + dx).toFixed(2)}" y2="${(cy - dy).toFixed(2)}"/>
      </g>
    `;
  }

  const SEASON_MASCOT_SVG = {
    // 봄 A안 · 분홍 꽃다발 & 벚꽃 산책
    spring: `<svg viewBox="0 0 96 96" fill="none" aria-hidden="true">
      <path d="M16 87 Q48 84 80 87" stroke="#e5e7eb" stroke-width="1.5" stroke-linecap="round"/>
      <g class="sm-branch">
        <path d="M95 10 Q72 13 48 22 M74 13 Q66 6 58 6" stroke="#57534e" stroke-width="1.9" stroke-linecap="round"/>
        <g transform="translate(53 19) scale(0.84)">
          <circle cx="0" cy="-5.5" r="4.5" fill="#fce7f3" stroke="#f472b6" stroke-width="1.2"/>
          <circle cx="5" cy="-1.5" r="4.5" fill="#fce7f3" stroke="#f472b6" stroke-width="1.2"/>
          <circle cx="3" cy="4.5" r="4.5" fill="#fce7f3" stroke="#f472b6" stroke-width="1.2"/>
          <circle cx="-3" cy="4.5" r="4.5" fill="#fce7f3" stroke="#f472b6" stroke-width="1.2"/>
          <circle cx="-5" cy="-1.5" r="4.5" fill="#fce7f3" stroke="#f472b6" stroke-width="1.2"/>
          <circle cx="0" cy="0" r="2.4" fill="#f472b6"/>
        </g>
        <g transform="translate(76 13) scale(0.75)">
          <circle cx="0" cy="-5.5" r="4.5" fill="#fbcfe8" stroke="#ec4899" stroke-width="1.2"/>
          <circle cx="5" cy="-1.5" r="4.5" fill="#fbcfe8" stroke="#ec4899" stroke-width="1.2"/>
          <circle cx="3" cy="4.5" r="4.5" fill="#fbcfe8" stroke="#ec4899" stroke-width="1.2"/>
          <circle cx="-3" cy="4.5" r="4.5" fill="#fbcfe8" stroke="#ec4899" stroke-width="1.2"/>
          <circle cx="-5" cy="-1.5" r="4.5" fill="#fbcfe8" stroke="#ec4899" stroke-width="1.2"/>
          <circle cx="0" cy="0" r="2.3" fill="#ec4899"/>
        </g>
      </g>
      <g class="sm-dog-walk">${buildOriginalDogSvg({ x: 18, y: 26, scale: 0.92, held: "pink-bouquet" })}</g>
      <ellipse class="sm-petal-drop" style="animation-delay:-1.2s" cx="68" cy="35" rx="3.4" ry="1.9" fill="#f9a8d4" transform="rotate(-25 68 35)"/>
      <ellipse class="sm-petal-drop" style="animation-delay:-2.6s" cx="44" cy="33" rx="2.9" ry="1.6" fill="#fbcfe8" transform="rotate(20 44 33)"/>
    </svg>`,

    // 여름 A안 · 꽃 없이 종이배 항해
    summer: `<svg viewBox="0 0 96 96" fill="none" aria-hidden="true">
      <defs><clipPath id="smWaveClip"><rect x="8" y="55" width="80" height="32" rx="6"/></clipPath></defs>
      <g class="sm-boat">
        ${buildOriginalDogSvg({ x: 23, y: 24, scale: 0.9, held: "none", scarf: "#0033E1", clipBottom: true, clipId: "smDogBoatClip" })}
        <path d="M21 55 H75 L66 67 H30 Z" fill="#eff6ff" stroke="#111111" stroke-width="2" stroke-linejoin="round"/>
        <path d="M55 55 L71 37 L71 55 Z" fill="#ffffff" stroke="#0033E1" stroke-width="1.6" stroke-linejoin="round"/>
      </g>
      <g clip-path="url(#smWaveClip)">
        <g class="sm-wave-l"><path d="M-24 68 Q-8 61 8 68 T40 68 T72 68 T104 68 T136 68 V88 H-24 Z" fill="#dbeafe" stroke="#0033E1" stroke-width="1.9"/></g>
      </g>
      <circle class="sm-sparkle" cx="18" cy="24" r="2.1" fill="#60a5fa"/>
      <circle class="sm-sparkle" style="animation-delay:1s" cx="78" cy="26" r="1.9" fill="#0033E1" fill-opacity="0.55"/>
    </svg>`,

    // 가을 B안 · 머플러 + 빨간 단풍잎 산책
    autumn: `<svg viewBox="0 0 96 96" fill="none" aria-hidden="true">
      <path d="M10 87 Q48 84 86 87" stroke="#e5e7eb" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M21 86 V50" stroke="#78350f" stroke-width="2.1" stroke-linecap="round"/>
      <g class="sm-tree-l">
        <circle cx="21" cy="36" r="13" fill="#fecaca" stroke="#dc2626" stroke-width="1.5"/>
        <circle cx="13" cy="44" r="7.5" fill="#fed7aa" stroke="#ea580c" stroke-width="1.3"/>
      </g>
      <path d="M77 86 V56" stroke="#78350f" stroke-width="1.9" stroke-linecap="round"/>
      <g class="sm-tree-r">
        <path d="M77 28 C86 36 88 52 77 56 C66 52 68 36 77 28 Z" fill="#fef08a" stroke="#ca8a04" stroke-width="1.5" stroke-linejoin="round"/>
      </g>
      <g class="sm-dog-walk">${buildOriginalDogSvg({ x: 26, y: 31, scale: 0.84, held: "maple-leaf", scarf: "#ea580c" })}</g>
      <path class="sm-leaf-a" style="animation-delay:-1.0s" d="M36 38 L39 35 L41 39 L38 42 Z" fill="#dc2626"/>
      <path class="sm-leaf-b" style="animation-delay:-2.2s" d="M68 40 L70 37 L73 41 L70 43 Z" fill="#ca8a04"/>
    </svg>`,

    // 겨울 A안 · 목도리·털모자 산책 & 눈사람 + * 눈결정
    winter: `<svg viewBox="0 0 96 96" fill="none" aria-hidden="true">
      <path d="M12 86 Q48 83 84 86" stroke="#e5e7eb" stroke-width="1.5" stroke-linecap="round"/>
      ${buildSnowStarSvg(17, 16, 3.3, "#60a5fa", "sm-snow-a", "-0.9s")}
      ${buildSnowStarSvg(52, 13, 3.0, "#0033E1", "sm-snow-b", "-1.8s")}
      ${buildSnowStarSvg(82, 18, 3.2, "#93c5fd", "sm-snow-a", "-2.4s")}
      <circle class="sm-snow-b" style="animation-delay:-0.5s" cx="34" cy="18" r="1.9" fill="#bfdbfe"/>
      <circle class="sm-snow-a" style="animation-delay:-1.5s" cx="70" cy="14" r="2.0" fill="#93c5fd"/>
      <g class="sm-dog-walk">${buildOriginalDogSvg({ x: 11, y: 29, scale: 0.86, held: "none", beanie: true, scarf: "#0033E1" })}</g>
      <g transform="translate(30 20) scale(0.77)">
        <g class="sm-snowman">
          <circle cx="48" cy="64" r="15.5" fill="#ffffff" stroke="#111111" stroke-width="2.1"/>
          <circle cx="48" cy="60" r="1.7" fill="#111111"/>
          <circle cx="48" cy="67" r="1.7" fill="#111111"/>
          <g class="sm-arm"><path d="M62 56 L74 46 M70 49 L73 43" stroke="#111111" stroke-width="2" stroke-linecap="round"/></g>
          <circle cx="48" cy="36" r="11.5" fill="#ffffff" stroke="#111111" stroke-width="2.1"/>
          <circle cx="44" cy="34.5" r="1.5" fill="#111111"/>
          <circle cx="52" cy="34.5" r="1.5" fill="#111111"/>
          <path d="M48 37.5 L54 39 L48 40 Z" fill="#f97316"/>
          <path d="M38 45.5 Q48 49 58 45.5" stroke="#0033E1" stroke-width="4.4" stroke-linecap="round"/>
          <path class="sm-scarf" d="M55 46 L59 56" stroke="#0033E1" stroke-width="3.6" stroke-linecap="round"/>
          <path d="M39 27 Q48 16 57 27 Z" fill="#0033E1" stroke="#111111" stroke-width="1.6" stroke-linejoin="round"/>
          <circle cx="48" cy="18" r="2.6" fill="#ffffff" stroke="#111111" stroke-width="1.5"/>
        </g>
      </g>
    </svg>`
  };

  // ---------- Season Application ----------
  function applySeason(season) {
    const valid = ["spring", "summer", "autumn", "winter"];
    const target = valid.includes(season) ? season : window.DiveInStore.getAutoSeason();
    state.season = target;
    document.documentElement.setAttribute("data-season", target);

    const mascotEl = document.getElementById("split-season-mascot");
    if (mascotEl && SEASON_MASCOT_SVG[target]) {
      mascotEl.innerHTML = SEASON_MASCOT_SVG[target];
    }

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", "#ffffff");

    if (window.DiveInCinema) {
      window.DiveInCinema.setSeason(target);
    }

    applyCurationSection();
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

  // ---------- Seasonal / Admin Curation Carousel ----------
  function getSeasonalPlants() {
    const active = getActiveCuration();
    if (active && Array.isArray(active.plantIds) && active.plantIds.length > 0) {
      const idSet = new Set(active.plantIds.map(String));
      const matched = active.plantIds
        .map((id) => state.plants.find((p) => String(p.id) === String(id)))
        .filter(Boolean);
      if (matched.length > 0) return matched;
      const fallbackMatched = state.plants.filter((p) => idSet.has(String(p.id)));
      if (fallbackMatched.length > 0) return fallbackMatched;
    }
    const available = state.plants.filter((p) => !p.soldOut);
    return available.length > 0 ? available.slice(0, 6) : state.plants.slice(0, 6);
  }

  function bindHorizontalSwipe(el, { canSwipe, onNext, onPrev, feedbackEl }) {
    if (!el) return;
    let startX = 0;
    let startY = 0;
    let lastDx = 0;
    let active = false;
    let lockedAxis = null; // "x" | "y"
    let suppressClickUntil = 0;

    el.addEventListener("touchstart", (e) => {
      if (!e.touches || e.touches.length !== 1) return;
      if (canSwipe && !canSwipe()) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      lastDx = 0;
      active = true;
      lockedAxis = null;
      if (feedbackEl) feedbackEl.style.transition = "none";
    }, { passive: true });

    el.addEventListener("touchmove", (e) => {
      if (!active || !e.touches || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (!lockedAxis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
        lockedAxis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
      }
      if (lockedAxis === "x") {
        e.preventDefault();
        lastDx = dx;
        if (feedbackEl) {
          const clamped = Math.max(-72, Math.min(72, dx * 0.45));
          feedbackEl.style.transform = `translateX(${clamped}px)`;
        }
      }
    }, { passive: false });

    function finishSwipe(e) {
      if (!active) return;
      if (e && e.touches && e.touches.length > 0) return;
      active = false;
      if (feedbackEl) {
        feedbackEl.style.transition = "transform 0.2s ease";
        feedbackEl.style.transform = "";
        setTimeout(() => {
          if (!active && feedbackEl) feedbackEl.style.transition = "";
        }, 220);
      }
      if (lockedAxis === "x" && Math.abs(lastDx) >= 36) {
        suppressClickUntil = Date.now() + 260;
        if (lastDx < 0) onNext();
        else onPrev();
      }
      lockedAxis = null;
      lastDx = 0;
    }

    el.addEventListener("touchend", finishSwipe, { passive: true });
    el.addEventListener("touchcancel", finishSwipe, { passive: true });

    // Prevent accidental tap/click right after a horizontal swipe
    el.addEventListener("click", (e) => {
      if (Date.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  }

  function updateSplitMedia() {
    const imgEl = document.getElementById("split-media-img");
    const badgeEl = document.getElementById("split-plant-badge");
    const nameEl = document.getElementById("split-plant-name");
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
    if (badgeEl && nameEl) {
      if (cur.title) {
        nameEl.textContent = cur.title;
        badgeEl.style.display = "inline-flex";
        badgeEl.onclick = (e) => {
          e.stopPropagation();
          openPlantModal(cur.id);
        };
      } else {
        badgeEl.style.display = "none";
      }
    }
  }

  function toCardThumbUrl(url) {
    return String(url || "").replace(/=w800$/i, "=w480");
  }

  const isTouchOnly = window.matchMedia && window.matchMedia("(hover: none)").matches;

  // ---------- Plant Card Markup (3:4 portrait) ----------
  function createPlantCardHTML(p, idx) {
    const imgs = getPlantImages(p);
    const primary = escapeHtml(toCardThumbUrl(imgs[0] || "assets/logo-clean.png"));
    const secondary = !isTouchOnly && imgs[1] ? escapeHtml(toCardThumbUrl(imgs[1])) : "";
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

    if (state.curationFilter && Array.isArray(state.curationFilter.plantIds) && state.curationFilter.plantIds.length > 0) {
      const idSet = new Set(state.curationFilter.plantIds.map(String));
      list = list.filter((p) => idSet.has(String(p.id)));
    } else if (state.category === "Non-Toxic") {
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

    const chipEl = document.getElementById("clear-curation-filter");
    if (chipEl) {
      if (state.curationFilter) {
        chipEl.style.display = "inline-flex";
        chipEl.textContent = `✦ ${state.curationFilter.title} 모아보기 ✕`;
      } else {
        chipEl.style.display = "none";
      }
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

  function jumpToArchiveFilter({ category, difficulty, curation }) {
    state.curationFilter = curation || null;
    state.category = category || "All";
    syncCategoryTabUI(state.curationFilter ? "" : state.category);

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
  let currentModalPlant = null;
  let toastTimer = null;
  let kakaoRedirectTimer = null;

  function resetModalKakaoBtn() {
    clearTimeout(kakaoRedirectTimer);
    kakaoRedirectTimer = null;
    const btn = document.getElementById("modal-kakao-btn");
    if (btn) {
      btn.classList.remove("is-copied");
      btn.textContent = "카카오채널 문의 ↗";
      delete btn.dataset.redirecting;
    }
  }

  function showSiteToast(message) {
    const toast = document.getElementById("site-toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 3200);
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {}
    }
    return fallbackCopyText(text);
  }

  function fallbackCopyText(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try { ta.setSelectionRange(0, text.length); } catch (_) {}
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {}
    document.body.removeChild(ta);
    return ok;
  }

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
    currentModalPlant = plant;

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

    // Compact aesthetic meta tags next to Title & Price
    const metaHost = document.getElementById("modal-meta-tags");
    if (metaHost) {
      const pills = [];
      if (plant.category) pills.push(`<span class="meta-pill">${escapeHtml(plant.category)}</span>`);
      if (plant.difficulty) pills.push(`<span class="meta-pill">난이도 ${escapeHtml(plant.difficulty)}</span>`);
      if (plant.height) pills.push(`<span class="meta-pill">${escapeHtml(plant.height)}</span>`);
      if (plant.nonToxic) {
        pills.push('<span class="meta-pill pet-safe">😺 Pet Safe</span>');
      } else {
        pills.push('<span class="meta-pill">일반 관엽</span>');
      }
      metaHost.innerHTML = pills.join("");
    }

    // 4-item Botanical Care Guide
    const care = getPlantCare(plant);
    document.getElementById("modal-care-light").textContent = care.light;
    document.getElementById("modal-care-water").textContent = care.water;
    document.getElementById("modal-care-temp").textContent = care.temp;
    document.getElementById("modal-care-note").textContent = care.note;

    const tagsHost = document.getElementById("modal-tags");
    tagsHost.innerHTML = (plant.tags || []).map((t) => `<span class="modal-tag">#${escapeHtml(t)}</span>`).join("");

    backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
    const closeBtn = document.getElementById("modal-close-btn");
    if (closeBtn) closeBtn.focus();
  }

  function closePlantModal() {
    resetModalKakaoBtn();
    const backdrop = document.getElementById("plant-modal");
    if (backdrop) backdrop.classList.remove("open");
    document.body.style.overflow = "";
  }

  // ---------- Init ----------
  async function init() {
    initScrollEffects();

    // 1. Instant 0ms First Paint from localStorage cache or DEFAULT_PLANTS / DEFAULT_CURATIONS
    const instantPlants = window.DiveInStore.getCachedPlantsSync();
    const instantSettings = window.DiveInStore.getCachedSettingsSync();
    const instantSeason = instantSettings.season === "auto" ? window.DiveInStore.getAutoSeason() : instantSettings.season;
    const instantPlantsSig = JSON.stringify(instantPlants);
    const instantSettingsSig = JSON.stringify(instantSettings);

    state.plants = instantPlants;
    state.settings = instantSettings;
    applySeason(instantSeason);
    renderPlants();

    // 2. Always fetch fresh data from server (no-store + cache-busting) so newly registered plants appear immediately
    async function syncFromServer() {
      try {
        const [plantRes, serverSettings] = await Promise.all([
          window.DiveInStore.loadPlants(true),
          window.DiveInStore.loadSettings(true)
        ]);
        const serverSeason = serverSettings.season === "auto" ? window.DiveInStore.getAutoSeason() : serverSettings.season;
        const plantsChanged = JSON.stringify(plantRes.plants) !== JSON.stringify(state.plants);
        const settingsChanged = JSON.stringify(serverSettings) !== JSON.stringify(state.settings);

        if (plantsChanged) state.plants = plantRes.plants;
        if (settingsChanged) state.settings = serverSettings;

        if (serverSeason !== state.season) {
          applySeason(serverSeason);
        } else if (settingsChanged || plantsChanged) {
          applyCurationSection();
        }
        if (plantsChanged) {
          renderPlants();
        }
      } catch (_) {}
    }

    syncFromServer();

    // Count 1 visit per browser session (non-blocking, skips file:// preview)
    if (window.location.protocol !== "file:") {
      try {
        if (!sessionStorage.getItem("divein_visit_counted_v1")) {
          sessionStorage.setItem("divein_visit_counted_v1", "1");
          fetch("/api/stats", { method: "POST", keepalive: true }).catch(() => {});
        }
      } catch (_) {}
    }

    // Also re-sync if mobile browser restores this page from Back-Forward Cache (bfcache)
    window.addEventListener("pageshow", (e) => {
      resetModalKakaoBtn();
      if (e.persisted) syncFromServer();
    });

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
    const splitStage = document.querySelector(".split-feature-media");
    const splitImg = document.getElementById("split-media-img");
    if (splitStage) {
      bindHorizontalSwipe(splitStage, {
        canSwipe: () => getSeasonalPlants().length > 1,
        onNext: () => {
          const len = getSeasonalPlants().length || 1;
          state.splitIndex = (state.splitIndex + 1) % len;
          updateSplitMedia();
        },
        onPrev: () => {
          const len = getSeasonalPlants().length || 1;
          state.splitIndex = (state.splitIndex - 1 + len) % len;
          updateSplitMedia();
        },
        feedbackEl: splitImg
      });
    }

    if (splitCta) {
      splitCta.addEventListener("click", () => {
        const active = getActiveCuration();
        if (active && Array.isArray(active.plantIds) && active.plantIds.length > 0) {
          jumpToArchiveFilter({
            category: "All",
            curation: { title: active.eyebrow || active.title, plantIds: active.plantIds }
          });
        } else {
          jumpToArchiveFilter({ category: "SeasonPick" });
        }
      });
    }

    const clearChip = document.getElementById("clear-curation-filter");
    if (clearChip) {
      clearChip.addEventListener("click", () => {
        state.curationFilter = null;
        state.category = "All";
        syncCategoryTabUI("All");
        state.visibleCount = 24;
        renderPlants();
      });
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
        state.curationFilter = null;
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

    const modalStage = document.querySelector(".modal-main-stage");
    const modalImgEl = document.getElementById("modal-img");
    if (modalStage) {
      bindHorizontalSwipe(modalStage, {
        canSwipe: () => modalImages.length > 1,
        onNext: () => updateModalPhoto(modalImgIndex + 1),
        onPrev: () => updateModalPhoto(modalImgIndex - 1),
        feedbackEl: modalImgEl
      });
    }

    const modalKakaoBtn = document.getElementById("modal-kakao-btn");
    if (modalKakaoBtn) {
      modalKakaoBtn.addEventListener("click", async (e) => {
        if (!currentModalPlant) return;
        e.preventDefault();
        if (modalKakaoBtn.dataset.redirecting === "1") return;
        modalKakaoBtn.dataset.redirecting = "1";

        const kakaoUrl = modalKakaoBtn.getAttribute("href") || "https://pf.kakao.com/_BQAMG/chat";
        const priceStr = window.DiveInStore.formatPrice(currentModalPlant.price);
        const inquiryText = currentModalPlant.soldOut
          ? `[다이브인플라워 문의] ${currentModalPlant.title} (${priceStr} / 판매완료) 재입고 문의드립니다.`
          : `[다이브인플라워 문의] ${currentModalPlant.title} (${priceStr}) 문의드립니다.`;

        const copied = await copyTextToClipboard(inquiryText);
        modalKakaoBtn.classList.add("is-copied");
        modalKakaoBtn.textContent = copied
          ? "✓ 식물명 복사 완료! 채팅방으로 이동합니다..."
          : "카카오채널 채팅방으로 이동합니다...";
        showSiteToast(
          copied
            ? `"${currentModalPlant.title}" 복사 완료! 카카오 채팅창에 붙여넣기 해주세요.`
            : "카카오채널 채팅방으로 이동합니다."
        );

        clearTimeout(kakaoRedirectTimer);
        kakaoRedirectTimer = setTimeout(() => {
          resetModalKakaoBtn();
          const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
          if (isMobile) {
            window.location.href = kakaoUrl;
            return;
          }
          // Omit "noopener" in features so window.open returns the real handle (null only when blocked)
          const opened = window.open(kakaoUrl, "_blank");
          if (opened) {
            try { opened.opener = null; } catch (_) {}
          } else {
            window.location.href = kakaoUrl;
          }
        }, 1300);
      });
    }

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
