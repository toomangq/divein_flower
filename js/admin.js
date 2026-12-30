// DIVE IN FLOWER — Admin Publishing Studio Controller

(function () {
  let plants = [];
  let settings = null;
  let searchQuery = "";
  let currentImages = [];
  let curationSelectedIds = new Set();
  let curationPickerQuery = "";
  let curationHideSoldOut = false;
  let isUploadingImages = false;
  let isSavingPlant = false;
  let isAiFilling = false;
  let aiAbortController = null;
  let aiRequestSeq = 0;
  let blobConnected = null;
  const MAX_IMAGES = 4;

  function cancelPendingAiFill() {
    aiRequestSeq++;
    if (aiAbortController) {
      try { aiAbortController.abort(); } catch (_) {}
      aiAbortController = null;
    }
    isAiFilling = false;
    if (els.aiFillBtn) {
      els.aiFillBtn.disabled = false;
      els.aiFillBtn.textContent = "✨ AI로 채우기";
    }
    if (els.submitBtn && !isUploadingImages && !isSavingPlant) {
      els.submitBtn.disabled = false;
    }
  }

  const els = {
    form: document.getElementById("plant-form"),
    editId: document.getElementById("edit-id"),
    modeTitle: document.getElementById("form-mode-title"),
    cancelEdit: document.getElementById("cancel-edit-btn"),
    submitBtn: document.getElementById("submit-plant-btn"),
    dropZone: document.getElementById("drop-zone"),
    photoFile: document.getElementById("photo-file"),
    photoSlots: document.getElementById("photo-slots"),
    imageUrlAdd: document.getElementById("f-image-url-add"),
    addUrlBtn: document.getElementById("add-url-btn"),
    image: document.getElementById("f-image"),
    title: document.getElementById("f-title"),
    price: document.getElementById("f-price"),
    category: document.getElementById("f-category"),
    difficulty: document.getElementById("f-difficulty"),
    height: document.getElementById("f-height"),
    season: document.getElementById("f-season"),
    tags: document.getElementById("f-tags"),
    nonToxic: document.getElementById("f-nontoxic"),
    soldOut: document.getElementById("f-soldout"),
    desc: document.getElementById("f-desc"),
    aiFillBtn: document.getElementById("ai-fill-btn"),
    light: document.getElementById("f-light"),
    water: document.getElementById("f-water"),
    temp: document.getElementById("f-temp"),
    note: document.getElementById("f-note"),
    preview: document.getElementById("live-preview"),
    list: document.getElementById("admin-list"),
    totalCount: document.getElementById("admin-total-count"),
    adminSearch: document.getElementById("admin-search"),
    toast: document.getElementById("admin-toast"),
    submitStatusInline: document.getElementById("submit-status-inline"),
    syncText: document.getElementById("sync-text"),
    statTotal: document.getElementById("stat-total"),
    statToday: document.getElementById("stat-today"),
    themeToast: document.getElementById("theme-toast"),
    curationList: document.getElementById("curation-list"),
    curationHideBtn: document.getElementById("curation-hide-btn"),
    curationForm: document.getElementById("curation-form"),
    curationFormTitle: document.getElementById("curation-form-title"),
    curationCancelBtn: document.getElementById("curation-cancel-btn"),
    cEditId: document.getElementById("c-edit-id"),
    cEyebrow: document.getElementById("c-eyebrow"),
    cTitle: document.getElementById("c-title"),
    cDesc: document.getElementById("c-desc"),
    cCta: document.getElementById("c-cta"),
    cPlantSearch: document.getElementById("c-plant-search"),
    cHideSoldBtn: document.getElementById("c-hide-sold-btn"),
    cPlantPicker: document.getElementById("c-plant-picker"),
    cSelectedCount: document.getElementById("c-selected-count"),
    cSubmitBtn: document.getElementById("c-submit-btn"),
    curationToast: document.getElementById("curation-toast")
  };

  function showToast(msg, isError = false) {
    const errFlag = !!isError || String(msg).startsWith("⚠️");
    if (els.toast) {
      els.toast.textContent = msg;
      els.toast.classList.toggle("is-error", errFlag);
      els.toast.classList.add("show");
      clearTimeout(showToast._t);
      showToast._t = setTimeout(() => els.toast.classList.remove("show"), 4800);
    }
    if (els.submitStatusInline) {
      els.submitStatusInline.textContent = msg;
      els.submitStatusInline.style.borderColor = errFlag ? "#dc2626" : "var(--brand-blue)";
      els.submitStatusInline.style.background = errFlag ? "rgba(220, 38, 38, 0.08)" : "var(--brand-blue-soft)";
      els.submitStatusInline.style.color = errFlag ? "#b91c1c" : "var(--brand-blue)";
      els.submitStatusInline.classList.add("show");
      clearTimeout(showToast._it);
      showToast._it = setTimeout(() => els.submitStatusInline.classList.remove("show"), 6500);
    }
  }

  function showResultModal({ ok, title, message, showHomeLink = false }) {
    const backdrop = document.getElementById("result-modal");
    const box = document.getElementById("result-modal-box");
    const icon = document.getElementById("result-modal-icon");
    const titleEl = document.getElementById("result-modal-title");
    const msgEl = document.getElementById("result-modal-msg");
    const homeLink = document.getElementById("result-modal-home-link");
    const okBtn = document.getElementById("result-modal-ok");
    if (!backdrop || !box) return;

    box.classList.toggle("is-error", !ok);
    if (icon) icon.textContent = ok ? "✓" : "!";
    if (titleEl) titleEl.textContent = title || (ok ? "등록이 완료되었습니다" : "등록에 실패했습니다");
    if (msgEl) msgEl.textContent = message || "";
    if (homeLink) {
      homeLink.style.display = ok && showHomeLink ? "inline-flex" : "none";
      homeLink.setAttribute("href", `index.html?updated=${Date.now()}#plants`);
    }
    if (okBtn) okBtn.textContent = ok && showHomeLink ? "계속 등록하기" : "확인";
    backdrop.classList.add("open");
    if (okBtn) setTimeout(() => okBtn.focus(), 50);
  }

  function closeResultModal() {
    const backdrop = document.getElementById("result-modal");
    if (backdrop) backdrop.classList.remove("open");
  }

  function parsePriceInput(raw) {
    const str = String(raw ?? "").trim();
    if (!str || str.startsWith("-")) return NaN;
    const beforeDecimal = str.split(".")[0];
    const cleaned = beforeDecimal.replace(/[^\d]/g, "");
    if (!cleaned) return NaN;
    return Number(cleaned);
  }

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
      return p.images.map(normalizeImageUrl).filter(Boolean).slice(0, MAX_IMAGES);
    }
    const single = normalizeImageUrl(p.image);
    return single ? [single] : [];
  }

  function resizeImageToDataUrl(file, maxDim = 800) {
    function drawImgToJpeg(img) {
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const c = document.createElement("canvas");
      c.width = width;
      c.height = height;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      return c.toDataURL("image/jpeg", 0.78);
    }

    function decodeViaFileReader() {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("사진 파일을 읽지 못했습니다. 다시 선택해 주세요."));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => {
            if (/\.heic$/i.test(file.name || "") || /heic/i.test(file.type || "")) {
              reject(new Error("HEIC 형식은 이 브라우저에서 지원되지 않습니다. JPG 또는 PNG로 변환해 올려주세요."));
            } else {
              reject(new Error("이미지를 읽을 수 없습니다. 다른 사진 파일로 시도해 주세요."));
            }
          };
          img.onload = () => {
            try { resolve(drawImgToJpeg(img)); } catch (err) { reject(err); }
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }

    return new Promise((resolve, reject) => {
      let objectUrl = "";
      try {
        objectUrl = URL.createObjectURL(file);
      } catch (_) {
        decodeViaFileReader().then(resolve, reject);
        return;
      }
      const img = new Image();
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        decodeViaFileReader().then(resolve, reject);
      };
      img.onload = () => {
        try {
          resolve(drawImgToJpeg(img));
        } catch (err) {
          reject(err);
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      };
      img.src = objectUrl;
    });
  }

  function renderPhotoSlots() {
    els.image.value = currentImages[0] || "";
    const slots = [];
    for (let i = 0; i < MAX_IMAGES; i++) {
      const url = currentImages[i];
      if (url) {
        const safeUrl = escapeHtml(normalizeImageUrl(url));
        slots.push(`
          <div class="photo-slot is-filled" data-slot-idx="${i}">
            <img src="${safeUrl}" alt="사진 ${i + 1}" draggable="false" referrerpolicy="no-referrer" />
            ${i === 0 ? '<span class="photo-slot-badge">대표</span>' : `<span class="photo-slot-badge is-num">${i + 1}</span>`}
            <div class="photo-slot-tools">
              ${i > 0 ? `<button type="button" class="slot-btn" data-slot-main="${i}" title="대표 사진으로">대표로</button>` : "<span></span>"}
              <button type="button" class="slot-btn" data-slot-del="${i}" title="삭제">✕</button>
            </div>
          </div>
        `);
      } else {
        slots.push(`<div class="photo-slot">${i + 1} / ${MAX_IMAGES}</div>`);
      }
    }
    els.photoSlots.innerHTML = slots.join("");

    const hintEl = document.getElementById("photo-reorder-hint");
    if (hintEl) {
      hintEl.classList.toggle("is-visible", currentImages.length >= 2);
    }

    els.photoSlots.querySelectorAll("[data-slot-main]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.slotMain);
        if (!Number.isInteger(idx) || idx <= 0 || idx >= currentImages.length) return;
        const [picked] = currentImages.splice(idx, 1);
        currentImages.unshift(picked);
        renderPhotoSlots();
        renderPreview();
        showToast("대표 사진이 변경되었습니다.");
      });
    });

    els.photoSlots.querySelectorAll("[data-slot-del]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.slotDel);
        if (!Number.isInteger(idx) || idx < 0 || idx >= currentImages.length) return;
        currentImages.splice(idx, 1);
        renderPhotoSlots();
        renderPreview();
      });
    });
  }

  function initPhotoSlotReorder() {
    if (!els.photoSlots || els.photoSlots.dataset.reorderInit === "1") return;
    els.photoSlots.dataset.reorderInit = "1";

    const LONG_PRESS_MS = 220;
    const CANCEL_MOVE_PX = 10;
    const MOUSE_DRAG_PX = 6;

    let drag = null;

    function findTargetSlotIndex(clientX, clientY) {
      const filledSlots = els.photoSlots.querySelectorAll(".photo-slot.is-filled[data-slot-idx]");
      const pad = 8;
      for (const slot of filledSlots) {
        const rect = slot.getBoundingClientRect();
        if (
          clientX >= rect.left - pad &&
          clientX <= rect.right + pad &&
          clientY >= rect.top - pad &&
          clientY <= rect.bottom + pad
        ) {
          return Number(slot.dataset.slotIdx);
        }
      }
      return -1;
    }

    function updateGhostPos(clientX, clientY) {
      if (!drag || !drag.ghost) return;
      const gx = clientX - drag.offsetX;
      const gy = clientY - drag.offsetY;
      drag.ghost.style.transform = `translate3d(${gx}px, ${gy}px, 0) scale(1.06)`;
    }

    function highlightTarget(targetIdx) {
      if (!drag || drag.targetIdx === targetIdx) return;
      drag.targetIdx = targetIdx;
      els.photoSlots.querySelectorAll(".photo-slot.is-drag-over").forEach((el) => {
        el.classList.remove("is-drag-over");
      });
      if (targetIdx >= 0 && targetIdx !== drag.fromIdx) {
        const targetEl = els.photoSlots.querySelector(`.photo-slot.is-filled[data-slot-idx="${targetIdx}"]`);
        if (targetEl) targetEl.classList.add("is-drag-over");
      }
    }

    function activateDrag(clientX, clientY) {
      if (!drag || drag.active) return;
      drag.active = true;
      if (drag.pressTimer) {
        clearTimeout(drag.pressTimer);
        drag.pressTimer = null;
      }
      drag.originEl.classList.remove("is-pressing");
      drag.originEl.classList.add("is-drag-origin");

      if (navigator.vibrate) {
        try { navigator.vibrate(18); } catch (_) {}
      }

      const rect = drag.originRect;
      const ghost = document.createElement("div");
      ghost.className = "photo-drag-ghost";
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;
      const img = document.createElement("img");
      img.src = normalizeImageUrl(currentImages[drag.fromIdx] || "");
      img.alt = "";
      img.referrerPolicy = "no-referrer";
      ghost.appendChild(img);
      document.body.appendChild(ghost);
      drag.ghost = ghost;

      updateGhostPos(clientX, clientY);
    }

    function cleanupDrag() {
      if (!drag) return;
      if (drag.pressTimer) clearTimeout(drag.pressTimer);
      if (drag.originEl) {
        drag.originEl.classList.remove("is-pressing", "is-drag-origin");
      }
      if (drag.ghost && drag.ghost.parentNode) {
        drag.ghost.parentNode.removeChild(drag.ghost);
      }
      els.photoSlots.querySelectorAll(".photo-slot.is-drag-over").forEach((el) => {
        el.classList.remove("is-drag-over");
      });
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
      document.removeEventListener("touchcancel", onTouchCancel);
      drag = null;
    }

    function finishDrag(clientX, clientY) {
      if (!drag) return;
      const wasActive = drag.active;
      const fromIdx = drag.fromIdx;
      let toIdx = drag.targetIdx;
      if (wasActive && toIdx < 0 && Number.isFinite(clientX) && Number.isFinite(clientY)) {
        toIdx = findTargetSlotIndex(clientX, clientY);
      }
      cleanupDrag();

      if (wasActive && toIdx >= 0 && toIdx < currentImages.length && toIdx !== fromIdx) {
        const [moved] = currentImages.splice(fromIdx, 1);
        currentImages.splice(toIdx, 0, moved);
        renderPhotoSlots();
        renderPreview();
        if (toIdx === 0 || fromIdx === 0) {
          showToast("대표 사진이 변경되었습니다. (맨 앞 사진)");
        } else {
          showToast(`사진 순서를 변경했습니다. (${fromIdx + 1}번 → ${toIdx + 1}번)`);
        }
      }
    }

    function startPress({ mode, slotEl, clientX, clientY, touchId = null }) {
      const fromIdx = Number(slotEl.dataset.slotIdx);
      if (!Number.isInteger(fromIdx) || fromIdx < 0 || fromIdx >= currentImages.length) return;

      cleanupDrag();
      const rect = slotEl.getBoundingClientRect();
      slotEl.classList.add("is-pressing");

      drag = {
        mode,
        touchId,
        fromIdx,
        targetIdx: -1,
        originEl: slotEl,
        originRect: rect,
        startX: clientX,
        startY: clientY,
        lastX: clientX,
        lastY: clientY,
        offsetX: clientX - rect.left,
        offsetY: clientY - rect.top,
        active: false,
        ghost: null,
        pressTimer: null
      };

      const delay = mode === "mouse" ? 160 : LONG_PRESS_MS;
      drag.pressTimer = setTimeout(() => {
        if (drag && !drag.active) {
          activateDrag(drag.lastX, drag.lastY);
        }
      }, delay);

      if (mode === "touch") {
        document.addEventListener("touchmove", onTouchMove, { passive: false });
        document.addEventListener("touchend", onTouchEnd);
        document.addEventListener("touchcancel", onTouchCancel);
      } else {
        document.addEventListener("mousemove", onMouseMove);
        document.addEventListener("mouseup", onMouseUp);
      }
    }

    function handleMove(clientX, clientY, e) {
      if (!drag) return;
      drag.lastX = clientX;
      drag.lastY = clientY;
      const dist = Math.hypot(clientX - drag.startX, clientY - drag.startY);

      if (!drag.active) {
        if (drag.mode === "mouse") {
          if (dist >= MOUSE_DRAG_PX) {
            activateDrag(clientX, clientY);
          }
        } else if (dist > CANCEL_MOVE_PX) {
          // User is scrolling the page before long-press activated
          cleanupDrag();
          return;
        }
        return;
      }

      if (e && e.cancelable) e.preventDefault();
      updateGhostPos(clientX, clientY);
      const hitIdx = findTargetSlotIndex(clientX, clientY);
      highlightTarget(hitIdx);
    }

    function onTouchMove(e) {
      if (!drag || drag.mode !== "touch") return;
      const t = Array.from(e.touches).find((item) => item.identifier === drag.touchId) || e.touches[0];
      if (!t) return;
      handleMove(t.clientX, t.clientY, e);
    }

    function onTouchEnd(e) {
      if (!drag || drag.mode !== "touch") return;
      const t = Array.from(e.changedTouches).find((item) => item.identifier === drag.touchId) || e.changedTouches[0];
      finishDrag(t ? t.clientX : drag.lastX, t ? t.clientY : drag.lastY);
    }

    function onTouchCancel() {
      if (!drag || drag.mode !== "touch") return;
      cleanupDrag();
    }

    function onMouseMove(e) {
      if (!drag || drag.mode !== "mouse") return;
      handleMove(e.clientX, e.clientY, e);
    }

    function onMouseUp(e) {
      if (!drag || drag.mode !== "mouse") return;
      finishDrag(e.clientX, e.clientY);
    }

    els.photoSlots.addEventListener("contextmenu", (e) => {
      if (e.target.closest(".photo-slot.is-filled")) {
        e.preventDefault();
      }
    });

    els.photoSlots.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) { cleanupDrag(); return; }
      if (e.target.closest("button")) return;
      if (currentImages.length < 2) return;
      const slotEl = e.target.closest(".photo-slot.is-filled[data-slot-idx]");
      if (!slotEl) return;
      const t = e.touches[0];
      startPress({ mode: "touch", slotEl, clientX: t.clientX, clientY: t.clientY, touchId: t.identifier });
    }, { passive: true });

    els.photoSlots.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      if (e.target.closest("button")) return;
      if (currentImages.length < 2) return;
      const slotEl = e.target.closest(".photo-slot.is-filled[data-slot-idx]");
      if (!slotEl) return;
      startPress({ mode: "mouse", slotEl, clientX: e.clientX, clientY: e.clientY });
    });
  }

  async function handleFiles(fileList) {
    if (isUploadingImages) {
      showToast("이전 사진 업로드가 진행 중입니다. 완료 후 추가해 주세요.");
      return;
    }
    const files = Array.from(fileList || []).filter((f) =>
      f && (f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|heic)$/i.test(f.name || ""))
    );
    if (files.length === 0) return;

    const remaining = MAX_IMAGES - currentImages.length;
    if (remaining <= 0) {
      showToast(`사진은 최대 ${MAX_IMAGES}장까지 등록할 수 있습니다.`);
      return;
    }

    const toProcess = files.slice(0, remaining);
    if (files.length > remaining) {
      showToast(`최대 ${MAX_IMAGES}장까지만 등록되어 ${remaining}장만 추가됩니다.`);
    } else {
      showToast(`사진 ${toProcess.length}장을 최적화하여 업로드하는 중...`);
    }

    isUploadingImages = true;
    if (els.submitBtn) els.submitBtn.disabled = true;
    let uploadedCount = 0;
    try {
      for (const file of toProcess) {
        const dataUrl = await resizeImageToDataUrl(file, 800);
        const uploadedUrl = await window.DiveInStore.uploadImage(dataUrl, file.name);
        currentImages.push(uploadedUrl);
        uploadedCount++;
      }
      showToast(`사진 ${uploadedCount}장 업로드 완료! (현재 ${currentImages.length} / ${MAX_IMAGES}장)`);
    } catch (err) {
      if (err && err.status === 401) {
        lockUI("세션이 만료되었습니다. 다시 로그인해 주세요.");
      } else {
        showToast(`⚠️ ${err && err.message ? err.message : "이미지 처리 중 오류가 발생했습니다."}`, true);
      }
    } finally {
      renderPhotoSlots();
      renderPreview();
      isUploadingImages = false;
      if (els.submitBtn) els.submitBtn.disabled = false;
    }
  }

  function renderPreview() {
    const title = els.title.value.trim() || "새 반려식물 이름";
    const parsedPrice = parsePriceInput(els.price.value);
    const hasPrice = Number.isFinite(parsedPrice);
    const priceLabel = hasPrice ? window.DiveInStore.formatPrice(parsedPrice) : "₩58,000 (예시)";
    const cat = els.category.value;
    const diff = els.difficulty.value;
    const height = els.height.value.trim();
    const nonToxic = els.nonToxic.checked;
    const soldOut = els.soldOut.checked;
    const imgUrl = normalizeImageUrl(currentImages[0] || "");
    const isPlaceholder = !imgUrl;
    const img = escapeHtml(imgUrl || "assets/logo-clean.png");
    const photoCountLabel = currentImages.length > 1 ? ` · 사진 ${currentImages.length}장` : "";

    els.preview.innerHTML = `
      <article class="plant-card ${soldOut ? "is-sold" : ""}" style="cursor:default;">
        <div class="plant-thumb-wrap" style="${isPlaceholder ? "background:#ffffff; padding:18px;" : ""}">
          <img src="${img}" alt="${escapeHtml(title)}" referrerpolicy="no-referrer" style="${isPlaceholder ? "object-fit:contain;" : ""}" />
          ${nonToxic && !soldOut ? '<span class="plant-corner-flag">PET SAFE</span>' : ""}
        </div>
        <div class="plant-body">
          <h3 class="plant-title">${escapeHtml(title)}</h3>
          <p class="plant-price">${priceLabel}</p>
          <p class="plant-sub-meta">${escapeHtml(cat)} · 난이도 ${escapeHtml(diff)}${height ? " · " + escapeHtml(height) : ""}${photoCountLabel}</p>
        </div>
      </article>
    `;
  }

  function renderList() {
    els.totalCount.textContent = plants.length;
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? plants.filter((p) =>
          (p.title || "").toLowerCase().includes(q) ||
          (p.category || "").toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q))
        )
      : plants;

    els.list.innerHTML = filtered.map((p) => {
      const thumb = escapeHtml(getPlantImages(p)[0] || "assets/logo-clean.png");
      const safeId = escapeHtml(p.id);
      return `
      <div class="admin-row ${p.soldOut ? "is-sold" : ""}" data-id="${safeId}">
        <img src="${thumb}" alt="${escapeHtml(p.title)}" referrerpolicy="no-referrer" />
        <div>
          <div class="admin-row-title">${escapeHtml(p.title)} ${p.soldOut ? '<span style="color:#dc2626;">[판매완료]</span>' : ""}</div>
          <div class="admin-row-meta">
            ${window.DiveInStore.formatPrice(p.price)} · ${escapeHtml(p.category || "플랜트")} · 난이도 ${escapeHtml(p.difficulty || "하")}
            ${p.nonToxic ? " · 😺Non-Toxic" : ""}
          </div>
        </div>
        <div class="row-actions">
          <button class="mini-btn ${p.soldOut ? "sold-on" : ""}" data-act="toggle-sold" data-id="${safeId}">
            ${p.soldOut ? "판매중 전환" : "판매완료"}
          </button>
          <button class="mini-btn" data-act="edit" data-id="${safeId}">수정</button>
          <button class="mini-btn danger" data-act="delete" data-id="${safeId}">삭제</button>
        </div>
      </div>
    `;
    }).join("");

    els.list.querySelectorAll("button[data-act]").forEach((btn) => {
      btn.addEventListener("click", () => handleRowAction(btn.dataset.act, btn.dataset.id));
    });
  }

  function needsBlobMigration(list) {
    const check = (u) =>
      typeof u === "string" &&
      (u.startsWith("data:image/") || (/^https?:\/\//i.test(u) && !u.includes("blob.vercel-storage.com")));
    return (list || []).some((p) => {
      if (!p) return false;
      if (check(p.image)) return true;
      return Array.isArray(p.images) && p.images.some(check);
    });
  }

  let isMigratingBlob = false;

  async function runBlobMigration({ silentIfNone = false } = {}) {
    if (isMigratingBlob) return;
    if (!blobConnected) {
      if (!silentIfNone) showToast("Vercel Blob 저장소가 연결되어 있지 않습니다.");
      return;
    }
    if (!needsBlobMigration(plants)) {
      if (!silentIfNone) {
        const msg = `✓ 모든 ${plants.length}개 식물 사진이 이미 Blob 서버에 독립 저장되어 있습니다!`;
        if (els.themeToast) {
          els.themeToast.textContent = msg;
          els.themeToast.classList.add("show");
          setTimeout(() => els.themeToast.classList.remove("show"), 4000);
        }
        showToast(msg);
      }
      return;
    }

    isMigratingBlob = true;
    let totalMigratedImages = 0;
    let totalMigratedPlants = 0;
    let totalDropped = 0;
    let totalFailed = 0;

    try {
      const token = sessionStorage.getItem(TOKEN_KEY) || "";
      for (let round = 0; round < 20; round++) {
        if (els.syncText) {
          els.syncText.textContent = `사진 Blob 독립 이전 중... (${totalMigratedImages}장 완료)`;
        }
        const res = await fetch("/api/migrate-images", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { "X-Admin-Token": token } : {})
          },
          body: JSON.stringify({ includeExternal: true, batchSize: 10 })
        });
        const json = await res.json().catch(() => ({}));
        if (res.status === 401) {
          lockUI("세션이 만료되었습니다. 다시 로그인해 주세요.");
          return;
        }
        if (!res.ok || !json.ok) {
          updateSyncPill("server");
          showToast(`⚠️ 이전 중 오류: ${json.error || "서버 오류"}`, true);
          break;
        }

        const batchMigrated = Number(json.migratedImages || 0);
        const batchDropped = Array.isArray(json.droppedBroken) ? json.droppedBroken.length : 0;
        totalMigratedImages += batchMigrated;
        totalMigratedPlants += Number(json.migratedPlants || 0);
        totalDropped += batchDropped;
        totalFailed += Array.isArray(json.failed) ? json.failed.length : 0;

        if (Array.isArray(json.plants) && json.plants.length > 0) {
          plants = json.plants;
          try { localStorage.setItem(window.DiveInStore.STORAGE_KEY, JSON.stringify(plants)); } catch (_) {}
          renderList();
          renderCurationPlantPicker();
        }

        if (!json.remainingPlants || json.remainingPlants <= 0 || (batchMigrated === 0 && batchDropped === 0)) {
          break;
        }
      }

      updateSyncPill("server");
      if (totalMigratedImages > 0 || totalDropped > 0) {
        const extra = totalDropped > 0 ? ` (만료된 깨진 링크 ${totalDropped}건 정리)` : "";
        const failTxt = totalFailed > 0 ? ` · 실패 ${totalFailed}건` : " · 누락 0건";
        const msg = `✓ 전체 사진 ${totalMigratedImages}장 Blob 독립 이전 완료!${failTxt}${extra}`;
        showToast(msg);
        if (els.themeToast) {
          els.themeToast.textContent = msg;
          els.themeToast.classList.add("show");
          setTimeout(() => els.themeToast.classList.remove("show"), 6000);
        }
      }
    } catch (err) {
      updateSyncPill("server");
      if (!silentIfNone) showToast("이미지 이전 중 네트워크 오류가 발생했습니다.");
    } finally {
      isMigratingBlob = false;
    }
  }

  async function loadVisitStats() {
    if (!els.statTotal || !els.statToday || window.location.protocol === "file:") return;
    try {
      const token = sessionStorage.getItem(TOKEN_KEY) || "";
      const res = await fetch(`/api/stats?fresh=${Date.now()}`, {
        cache: "no-store",
        headers: token ? { "X-Admin-Token": token } : {}
      });
      if (!res.ok) return;
      const json = await res.json().catch(() => ({}));
      if (json && json.ok) {
        els.statTotal.textContent = Number(json.total || 0).toLocaleString("ko-KR") + "명";
        els.statToday.textContent = Number(json.today || 0).toLocaleString("ko-KR") + "명";
      }
    } catch (_) {}
  }

  function updateSyncPill(source) {
    if (!els.syncText) return;
    if (source === "server") {
      els.syncText.textContent = blobConnected === false
        ? "서버 DB 연결됨 (Blob 미연결 · 압축 저장)"
        : "서버 DB 실시간 동기화 완료";
    } else if (source === "error") {
      els.syncText.textContent = "서버 동기화 오류 발생";
    } else {
      els.syncText.textContent = "브라우저 임시 저장 (Vercel Storage 미연결)";
    }
  }

  async function persistAll(message) {
    const res = await window.DiveInStore.savePlants(plants);
    updateSyncPill(res.synced);
    if (!res.ok) {
      showToast(`⚠️ 저장 실패: ${res.error || "서버 오류가 발생했습니다."}`);
      if (res.status === 401) lockUI();
      return false;
    }
    renderList();
    renderCurationPlantPicker();
    if (message) showToast(message);
    return true;
  }

  async function handleRowAction(action, id) {
    const idx = plants.findIndex((p) => String(p.id) === String(id));
    if (idx === -1) return;

    if (action === "toggle-sold") {
      const nextSold = !plants[idx].soldOut;
      const res = await window.DiveInStore.updatePlant(id, { soldOut: nextSold }, plants);
      updateSyncPill(res.synced);
      if (!res.ok) {
        showToast(`⚠️ 상태 변경 실패: ${res.error || "서버 오류"}`);
        if (res.status === 401) lockUI();
        return;
      }
      plants[idx].soldOut = nextSold;
      renderList();
      renderCurationPlantPicker();
      showToast(`'${plants[idx].title}' 상태가 변경되었습니다.`);
    } else if (action === "edit") {
      cancelPendingAiFill();
      const p = plants[idx];
      els.editId.value = p.id;
      els.title.value = p.title || "";
      els.price.value = p.price || 0;
      els.category.value = p.category || "중형";
      els.difficulty.value = p.difficulty || "하";
      els.height.value = p.height || "";
      els.season.value = p.season || "all";
      els.tags.value = (p.tags || []).join(", ");
      els.nonToxic.checked = !!p.nonToxic;
      els.soldOut.checked = !!p.soldOut;
      els.desc.value = p.description || "";
      const fallbackCare = (window.DEFAULT_CARE_BY_ID && window.DEFAULT_CARE_BY_ID[String(p.id)]) || {};
      if (els.light) els.light.value = p.light || fallbackCare.light || "반양지";
      if (els.water) els.water.value = p.water || fallbackCare.water || "";
      if (els.temp) els.temp.value = p.temp || fallbackCare.temp || "";
      if (els.note) els.note.value = p.note || fallbackCare.note || "";
      currentImages = getPlantImages(p);
      renderPhotoSlots();

      els.modeTitle.textContent = `✎ 게시물 수정 중: ${p.title}`;
      els.submitBtn.textContent = "✦ 수정 내용 저장하기";
      els.cancelEdit.style.display = "inline-block";
      switchAdminTab("create");
      renderPreview();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (action === "delete") {
      if (!confirm(`'${plants[idx].title}' 게시물을 삭제하시겠습니까?`)) return;
      const title = plants[idx].title;
      const res = await window.DiveInStore.deletePlant(id, plants);
      updateSyncPill(res.synced);
      if (!res.ok) {
        showToast(`⚠️ 삭제 실패: ${res.error || "서버 오류"}`);
        if (res.status === 401) lockUI();
        return;
      }
      plants.splice(idx, 1);
      renderList();
      renderCurationPlantPicker();
      showToast(`'${title}' 게시물이 삭제되었습니다.`);
    }
  }

  function resetForm() {
    cancelPendingAiFill();
    els.form.reset();
    els.editId.value = "";
    currentImages = [];
    renderPhotoSlots();
    els.modeTitle.textContent = "✦ 새 식물 게시물 올리기";
    els.submitBtn.textContent = "✦ 게시물 등록하고 홈페이지에 바로 반영하기";
    els.cancelEdit.style.display = "none";
    if (els.submitStatusInline) els.submitStatusInline.classList.remove("show");
    renderPreview();
  }

  const TOKEN_KEY = "diveinflower_admin_token_v1";
  const LOCAL_PW_KEY = "diveinflower_admin_pwhash_v1";
  const DEFAULT_PW = "divein1234";

  async function sha256Hex(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  async function getLocalPwHash() {
    const saved = localStorage.getItem(LOCAL_PW_KEY);
    if (saved) return { hash: saved, isDefault: false };
    return { hash: await sha256Hex("divein:" + DEFAULT_PW), isDefault: true };
  }

  async function verifyLogin(password) {
    const isFileMode = window.location.protocol === "file:";
    if (!isFileMode) {
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password })
        });
        const json = await res.json().catch(() => ({}));
        if (res.status === 200 && json.ok && json.token) {
          sessionStorage.setItem(TOKEN_KEY, json.token);
          return { ok: true, mode: "server" };
        }
        return { ok: false, error: json.error || "비밀번호가 올바르지 않습니다." };
      } catch (_) {
        return { ok: false, error: "서버에 연결할 수 없습니다. 네트워크 상태를 확인해 주세요." };
      }
    }

    // Offline file:// preview fallback only
    const rec = await getLocalPwHash();
    const attempt = await sha256Hex("divein:" + password);
    if (attempt === rec.hash) {
      sessionStorage.setItem(TOKEN_KEY, "local-session-" + Date.now());
      return { ok: true, mode: "local" };
    }
    return { ok: false, error: "비밀번호가 올바르지 않습니다." };
  }

  async function checkExistingSession() {
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (window.location.protocol !== "file:") {
      try {
        const res = await fetch("/api/auth/status", {
          headers: token ? { "X-Admin-Token": token } : {}
        });
        if (res.ok) {
          const json = await res.json();
          if (typeof json.blobConnected === "boolean") blobConnected = json.blobConnected;
          return { authenticated: !!json.authenticated, isDefault: !!json.isDefault };
        }
      } catch (_) {}
      return { authenticated: false, isDefault: false };
    }

    const rec = await getLocalPwHash();
    return { authenticated: !!token && token.startsWith("local-session-"), isDefault: rec.isDefault };
  }

  function switchAdminTab(tabName) {
    const valid = ["create", "list", "curation", "theme", "security"];
    const target = valid.includes(tabName) ? tabName : "create";
    document.querySelectorAll(".admin-tab-btn").forEach((btn) => {
      const isAct = btn.dataset.adminTab === target;
      btn.classList.toggle("is-active", isAct);
      btn.setAttribute("aria-selected", String(isAct));
    });
    document.querySelectorAll(".admin-tab-panel").forEach((panel) => {
      panel.classList.toggle("is-active", panel.id === `tab-${target}`);
    });
  }

  function unlockUI() {
    document.getElementById("admin-lock-screen").classList.add("hidden");
    document.getElementById("admin-main").classList.add("unlocked");
    document.getElementById("lock-now-btn").style.display = "inline-block";
    if (window.location.hash === "#theme-settings") {
      switchAdminTab("theme");
    } else if (window.location.hash === "#curation-manager") {
      switchAdminTab("curation");
    }
  }

  function lockUI(reason) {
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (token) {
      fetch("/api/auth/logout", { method: "POST", headers: { "X-Admin-Token": token } }).catch(() => {});
    }
    sessionStorage.removeItem(TOKEN_KEY);
    document.getElementById("admin-main").classList.remove("unlocked");
    document.getElementById("admin-lock-screen").classList.remove("hidden");
    document.getElementById("lock-now-btn").style.display = "none";
    const lockErr = document.getElementById("lock-error");
    if (lockErr) lockErr.textContent = typeof reason === "string" ? reason : "";
    const pwInput = document.getElementById("lock-password");
    if (pwInput) { pwInput.value = ""; pwInput.focus(); }
  }

  function applyAdminSeasonUI(prefVal) {
    const activeSeason = prefVal === "auto" ? window.DiveInStore.getAutoSeason() : prefVal;
    document.documentElement.setAttribute("data-season", activeSeason);
    if (window.DiveInCinema) window.DiveInCinema.setSeason(activeSeason);
    document.querySelectorAll("#admin-season-pills .season-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.seasonPref === prefVal);
    });
  }

  function showCurationToast(msg) {
    if (!els.curationToast) return;
    els.curationToast.textContent = msg;
    els.curationToast.classList.add("show");
    clearTimeout(showCurationToast._t);
    showCurationToast._t = setTimeout(() => els.curationToast.classList.remove("show"), 4000);
  }

  function renderCurationPlantPicker() {
    if (!els.cPlantPicker) return;
    if (els.cSelectedCount) els.cSelectedCount.textContent = curationSelectedIds.size;
    const q = curationPickerQuery.trim().toLowerCase();
    let list = q
      ? plants.filter((p) => (p.title || "").toLowerCase().includes(q) || (p.category || "").toLowerCase().includes(q))
      : plants.slice();
    if (curationHideSoldOut) {
      list = list.filter((p) => !p.soldOut);
    }

    els.cPlantPicker.innerHTML = list.map((p) => {
      const id = String(p.id);
      const checked = curationSelectedIds.has(id) ? "checked" : "";
      const thumb = escapeHtml(getPlantImages(p)[0] || "assets/logo-clean.png");
      const soldStyle = p.soldOut ? 'style="opacity:0.52;"' : "";
      const soldTag = p.soldOut ? " [품절]" : "";
      return `
        <label class="picker-item" ${soldStyle}>
          <input type="checkbox" data-pick-id="${escapeHtml(id)}" ${checked} />
          <img src="${thumb}" alt="" referrerpolicy="no-referrer" />
          <span>${escapeHtml(p.title)}${soldTag}</span>
        </label>
      `;
    }).join("");

    els.cPlantPicker.querySelectorAll("input[data-pick-id]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const pid = cb.dataset.pickId;
        if (cb.checked) curationSelectedIds.add(pid);
        else curationSelectedIds.delete(pid);
        if (els.cSelectedCount) els.cSelectedCount.textContent = curationSelectedIds.size;
      });
    });
  }

  function resetCurationForm() {
    if (!els.curationForm) return;
    els.curationForm.reset();
    els.cEditId.value = "";
    curationSelectedIds = new Set();
    els.curationFormTitle.textContent = "+ 새 Curation 만들기";
    els.cSubmitBtn.textContent = "✦ Curation 저장하기";
    els.curationCancelBtn.style.display = "none";
    renderCurationPlantPicker();
  }

  function renderCurationList() {
    if (!els.curationList || !settings) return;
    const curations = Array.isArray(settings.curations) ? settings.curations : [];
    const activeId = String(settings.activeCurationId || "");

    if (els.curationHideBtn) {
      const isHidden = activeId === "";
      els.curationHideBtn.style.borderColor = isHidden ? "var(--brand-blue)" : "";
      els.curationHideBtn.style.color = isHidden ? "var(--brand-blue)" : "";
      els.curationHideBtn.textContent = isHidden ? "✓ 현재 메인 Curation 숨김 상태" : "🚫 메인에 Curation 숨기기";
    }

    if (curations.length === 0) {
      els.curationList.innerHTML = `<div style="padding:14px; border:1px dashed var(--border-hairline); font-size:13px; color:var(--ink-muted);">등록된 Curation이 없습니다. 아래에서 새로 만들어 보세요.</div>`;
      return;
    }

    els.curationList.innerHTML = curations.map((c) => {
      const isAct = String(c.id) === activeId;
      const safeId = escapeHtml(c.id);
      const count = Array.isArray(c.plantIds) ? c.plantIds.length : 0;
      return `
        <div class="curation-item-row ${isAct ? "is-active" : ""}">
          <div class="curation-item-meta">
            <div class="curation-item-eyebrow">${escapeHtml(c.eyebrow || "Curation")} ${isAct ? "· ★ 메인 노출 중" : ""}</div>
            <div class="curation-item-title">${escapeHtml(c.title)}</div>
            <div class="curation-item-count">선택된 식물 ${count}개 · ${escapeHtml((c.desc || "").slice(0, 48))}${(c.desc || "").length > 48 ? "…" : ""}</div>
          </div>
          <div class="row-actions">
            <button type="button" class="mini-btn" data-c-act="activate" data-c-id="${safeId}" ${isAct ? 'style="background:var(--brand-blue);color:#fff;border-color:var(--brand-blue);"' : ""}>
              ${isAct ? "노출 중" : "메인 노출"}
            </button>
            <button type="button" class="mini-btn" data-c-act="edit" data-c-id="${safeId}">수정</button>
            <button type="button" class="mini-btn danger" data-c-act="delete" data-c-id="${safeId}">삭제</button>
          </div>
        </div>
      `;
    }).join("");

    els.curationList.querySelectorAll("button[data-c-act]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const act = btn.dataset.cAct;
        const cid = btn.dataset.cId;
        const list = Array.isArray(settings.curations) ? settings.curations.slice() : [];
        const idx = list.findIndex((c) => String(c.id) === String(cid));
        if (idx === -1) return;

        if (act === "activate") {
          const res = await window.DiveInStore.saveSettings({ activeCurationId: cid, curations: list });
          if (!res.ok) {
            if (res.status === 401) { lockUI("세션이 만료되었습니다. 다시 로그인해 주세요."); return; }
            showToast(`⚠️ 큐레이션 노출 설정 실패: ${res.error || "서버 오류"}`, true);
            return;
          }
          settings = res.settings || { ...settings, activeCurationId: cid };
          renderCurationList();
          showCurationToast(`'${list[idx].title}' Curation이 메인 화면에 노출됩니다!`);
        } else if (act === "edit") {
          const item = list[idx];
          els.cEditId.value = item.id;
          els.cEyebrow.value = item.eyebrow || "";
          els.cTitle.value = item.title || "";
          els.cDesc.value = item.desc || "";
          els.cCta.value = item.ctaText || "";
          curationSelectedIds = new Set((item.plantIds || []).map(String));
          els.curationFormTitle.textContent = `✎ Curation 수정 중: ${item.title}`;
          els.cSubmitBtn.textContent = "✦ 수정 내용 저장하기";
          els.curationCancelBtn.style.display = "inline-block";
          renderCurationPlantPicker();
          els.curationForm.scrollIntoView({ behavior: "smooth", block: "center" });
        } else if (act === "delete") {
          if (!confirm(`'${list[idx].title}' Curation을 삭제하시겠습니까?`)) return;
          const removed = list.splice(idx, 1)[0];
          const nextActive = String(settings.activeCurationId) === String(cid) ? "" : settings.activeCurationId;
          const res = await window.DiveInStore.saveSettings({ activeCurationId: nextActive, curations: list });
          if (!res.ok) {
            if (res.status === 401) { lockUI("세션이 만료되었습니다. 다시 로그인해 주세요."); return; }
            showToast(`⚠️ 큐레이션 삭제 실패: ${res.error || "서버 오류"}`, true);
            return;
          }
          settings = res.settings || { ...settings, activeCurationId: nextActive, curations: list };
          renderCurationList();
          showCurationToast(`'${removed.title}' Curation이 삭제되었습니다.`);
        }
      });
    });
  }

  async function init() {
    settings = await window.DiveInStore.loadSettings(true);
    applyAdminSeasonUI(settings.season || "auto");

    // Check auth status before revealing studio
    const status = await checkExistingSession();
    const lockHint = document.getElementById("lock-hint");
    if (status.isDefault && lockHint) {
      lockHint.textContent = "초기 비밀번호: divein1234 (로그인 후 스튜디오에서 변경할 수 있습니다)";
    }
    if (status.authenticated) {
      unlockUI();
    } else {
      const pwInput = document.getElementById("lock-password");
      if (pwInput) setTimeout(() => pwInput.focus(), 80);
    }

    // Admin icon tab switching
    document.querySelectorAll(".admin-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchAdminTab(btn.dataset.adminTab);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    // Lock screen form submit
    const lockForm = document.getElementById("lock-form");
    const lockCard = document.getElementById("lock-card");
    const lockErr = document.getElementById("lock-error");
    lockForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      lockErr.textContent = "";
      const pw = document.getElementById("lock-password").value;
      const res = await verifyLogin(pw);
      if (res.ok) {
        unlockUI();
        const [loadedAfter, freshSettings] = await Promise.all([
          window.DiveInStore.loadPlants(true),
          window.DiveInStore.loadSettings(true)
        ]);
        plants = loadedAfter.plants;
        settings = freshSettings;
        applyAdminSeasonUI(settings.season || "auto");
        updateSyncPill(loadedAfter.source);
        renderList();
        renderCurationList();
        renderCurationPlantPicker();
        loadVisitStats();
      } else {
        lockErr.textContent = res.error;
        lockCard.classList.remove("shake");
        void lockCard.offsetWidth;
        lockCard.classList.add("shake");
      }
    });

    document.getElementById("lock-now-btn").addEventListener("click", lockUI);

    // Password change form
    const pwForm = document.getElementById("pw-change-form");
    const pwToast = document.getElementById("pw-toast");
    pwForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const cur = document.getElementById("pw-current").value;
      const next = document.getElementById("pw-new").value;
      const confirmPw = document.getElementById("pw-confirm").value;
      if (next.trim().length < 4) {
        pwToast.textContent = "새 비밀번호는 공백 제외 4자 이상이어야 합니다.";
        pwToast.classList.add("show");
        return;
      }
      if (next !== confirmPw) {
        pwToast.textContent = "새 비밀번호와 확인 값이 일치하지 않습니다.";
        pwToast.classList.add("show");
        return;
      }
      const token = sessionStorage.getItem(TOKEN_KEY) || "";
      let changed = false;
      if (window.location.protocol !== "file:") {
        try {
          const res = await fetch("/api/auth/change-password", {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Admin-Token": token },
            body: JSON.stringify({ currentPassword: cur, newPassword: next })
          });
          const json = await res.json().catch(() => ({}));
          if (res.status === 401 && !json.error?.includes("현재 비밀번호")) {
            lockUI("세션이 만료되었습니다. 다시 로그인해 주세요.");
            return;
          }
          if (res.ok && json.ok) {
            if (json.token) sessionStorage.setItem(TOKEN_KEY, json.token);
            changed = true;
          } else {
            pwToast.textContent = json.error || "비밀번호 변경에 실패했습니다.";
            pwToast.classList.add("show");
            return;
          }
        } catch (_) {
          pwToast.textContent = "서버에 연결할 수 없어 비밀번호를 변경하지 못했습니다.";
          pwToast.classList.add("show");
          return;
        }
      } else {
        const rec = await getLocalPwHash();
        if ((await sha256Hex("divein:" + cur)) !== rec.hash) {
          pwToast.textContent = "현재 비밀번호가 일치하지 않습니다.";
          pwToast.classList.add("show");
          return;
        }
        changed = true;
      }
      if (changed) {
        localStorage.setItem(LOCAL_PW_KEY, await sha256Hex("divein:" + next));
        if (lockHint) lockHint.textContent = "";
        pwForm.reset();
        pwToast.textContent = "관리자 비밀번호가 안전하게 변경되었습니다!";
        pwToast.classList.add("show");
        setTimeout(() => pwToast.classList.remove("show"), 4500);
      }
    });

    if (status.authenticated) {
      const loaded = await window.DiveInStore.loadPlants(true);
      plants = loaded.plants;
      updateSyncPill(loaded.source);
      renderList();
      renderCurationList();
      renderCurationPlantPicker();
      loadVisitStats();
    }
    initPhotoSlotReorder();
    renderPhotoSlots();
    renderPreview();

    // Live preview bindings
    ["input", "change"].forEach((evt) => {
      els.form.addEventListener(evt, renderPreview);
    });

    // Dropzone & multi-file input (clear input ONLY after async handleFiles completes for Android/Samsung Internet)
    els.photoFile.addEventListener("change", async (e) => {
      if (e.target.files && e.target.files.length > 0) {
        const pickedFiles = Array.from(e.target.files);
        await handleFiles(pickedFiles);
        e.target.value = "";
      }
    });
    els.dropZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      els.dropZone.classList.add("dragover");
    });
    els.dropZone.addEventListener("dragleave", () => els.dropZone.classList.remove("dragover"));
    els.dropZone.addEventListener("drop", (e) => {
      e.preventDefault();
      els.dropZone.classList.remove("dragover");
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) handleFiles(e.dataTransfer.files);
    });

    // Add photo by URL button
    if (els.addUrlBtn && els.imageUrlAdd) {
      els.addUrlBtn.addEventListener("click", () => {
        const url = normalizeImageUrl(els.imageUrlAdd.value);
        if (!url) {
          showToast("https:// 또는 http://로 시작하는 올바른 이미지 URL을 입력해 주세요.");
          return;
        }
        if (currentImages.length >= MAX_IMAGES) {
          showToast(`사진은 최대 ${MAX_IMAGES}장까지 등록할 수 있습니다.`);
          return;
        }
        currentImages.push(url);
        els.imageUrlAdd.value = "";
        renderPhotoSlots();
        renderPreview();
      });
    }

    // AI Auto-Fill (fills ONLY description, light, water, temp, note, nonToxic — leaves difficulty & tags untouched)
    if (els.aiFillBtn) {
      els.aiFillBtn.addEventListener("click", async () => {
        if (isAiFilling) return;
        const titleVal = els.title.value.trim();
        if (!titleVal) {
          showToast("⚠️ 먼저 '식물 이름'을 입력한 뒤 AI로 채우기를 눌러주세요.", true);
          els.title.focus();
          els.title.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }

        const hasExistingText =
          els.desc.value.trim() ||
          (els.water && els.water.value.trim()) ||
          (els.temp && els.temp.value.trim()) ||
          (els.note && els.note.value.trim());

        if (hasExistingText) {
          if (!confirm(`'${titleVal}'의 소개 설명·관리 가이드·반려동물 안전 여부를 AI 내용으로 덮어쓸까요?`)) {
            return;
          }
        }

        const reqSeq = ++aiRequestSeq;
        const targetEditId = els.editId.value;
        aiAbortController = new AbortController();
        isAiFilling = true;
        els.aiFillBtn.disabled = true;
        els.aiFillBtn.textContent = "🔍 AI 검색·조사 중...";
        if (els.submitBtn) els.submitBtn.disabled = true;
        showToast(`'${titleVal}' 원예·독성 정보를 AI가 구글 검색으로 조사 중입니다... (최대 60초)`);

        try {
          const token = sessionStorage.getItem(TOKEN_KEY) || "";
          const res = await fetch("/api/ai-plant-info", {
            method: "POST",
            signal: aiAbortController.signal,
            headers: {
              "Content-Type": "application/json",
              ...(token ? { "X-Admin-Token": token } : {})
            },
            body: JSON.stringify({
              title: titleVal,
              category: els.category ? els.category.value : ""
            })
          });
          if (reqSeq !== aiRequestSeq || els.editId.value !== targetEditId) return;

          const json = await res.json().catch(() => ({}));
          if (res.status === 401) {
            lockUI("세션이 만료되었습니다. 다시 로그인해 주세요.");
            return;
          }
          if (!res.ok || !json.ok || !json.data) {
            const errMsg = json.error || `AI 생성에 실패했습니다. (HTTP ${res.status})`;
            showToast(`⚠️ ${errMsg}`, true);
            showResultModal({
              ok: false,
              title: "AI 자동 채우기에 실패했습니다",
              message: errMsg
            });
            return;
          }

          const d = json.data;
          els.desc.value = d.description || "";
          if (els.light && d.light) els.light.value = d.light;
          if (els.water) els.water.value = d.water || "";
          if (els.temp) els.temp.value = d.temp || "";
          if (els.note) els.note.value = d.note || "";
          if (els.nonToxic) els.nonToxic.checked = d.nonToxic === true;

          renderPreview();
          const petLabel = d.nonToxic ? "반려동물 안전(Non-Toxic)" : "일반 관엽(반려동물 주의)";
          const refTag = json.referenceCount > 0 ? `기존 문체 ${json.referenceCount}건 참고 · ` : "";
          const searchTag = json.grounded ? "구글 검색 검증 · " : "";
          showToast(`✨ '${titleVal}' AI 자동 채우기 완료! (${refTag}${searchTag}${d.light} · ${petLabel})`);
        } catch (err) {
          if (err && err.name === "AbortError") return;
          const errMsg = (err && err.message) || "네트워크 오류가 발생했습니다.";
          showToast(`⚠️ AI 요청 실패: ${errMsg}`, true);
          showResultModal({
            ok: false,
            title: "AI 자동 채우기에 실패했습니다",
            message: errMsg
          });
        } finally {
          if (reqSeq === aiRequestSeq) {
            aiAbortController = null;
            isAiFilling = false;
            els.aiFillBtn.disabled = false;
            els.aiFillBtn.textContent = "✨ AI로 채우기";
            if (els.submitBtn && !isUploadingImages && !isSavingPlant) {
              els.submitBtn.disabled = false;
            }
          }
        }
      });
    }

    // Submit create or edit
    els.form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isAiFilling) {
        showToast("AI 자동 채우기가 진행 중입니다. 잠시만 기다려 주세요.");
        return;
      }
      if (isUploadingImages) {
        showToast("사진 업로드가 진행 중입니다. 잠시만 기다려 주세요.");
        return;
      }
      if (isSavingPlant) return;

      if (currentImages.length === 0) {
        const pendingUrl = els.imageUrlAdd ? normalizeImageUrl(els.imageUrlAdd.value) : "";
        if (pendingUrl) {
          currentImages.push(pendingUrl);
          els.imageUrlAdd.value = "";
          renderPhotoSlots();
          renderPreview();
        } else {
          showToast("⚠️ 식물 사진을 최소 1장 이상 등록해 주세요.", true);
          els.dropZone.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
      }

      const titleVal = els.title.value.trim();
      if (!titleVal) {
        showToast("⚠️ 식물 이름을 입력해 주세요.", true);
        els.title.focus();
        els.title.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }

      const priceVal = parsePriceInput(els.price.value);
      if (!Number.isFinite(priceVal) || priceVal < 0) {
        showToast("⚠️ 가격을 숫자로 입력해 주세요. (예: 58000)", true);
        els.price.focus();
        els.price.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }

      const descVal = els.desc.value.trim();
      if (!descVal) {
        showToast("⚠️ 식물 소개 설명을 입력해 주세요.", true);
        els.desc.focus();
        els.desc.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }

      const id = els.editId.value || String(Date.now());
      const existingIdx = plants.findIndex((p) => String(p.id) === String(id));
      const existingCreatedAt = existingIdx >= 0 ? plants[existingIdx].createdAt : Date.now();
      const firstImg = currentImages[0] || "";
      const entry = {
        id,
        createdAt: existingCreatedAt || Date.now(),
        title: titleVal,
        price: priceVal,
        category: els.category.value,
        difficulty: els.difficulty.value,
        height: els.height.value.trim(),
        season: els.season.value,
        tags: els.tags.value.split(",").map((s) => s.trim()).filter(Boolean),
        nonToxic: els.nonToxic.checked,
        soldOut: els.soldOut.checked,
        description: descVal,
        light: els.light ? els.light.value : "반양지",
        water: els.water ? els.water.value.trim() : "",
        temp: els.temp ? els.temp.value.trim() : "",
        note: els.note ? els.note.value.trim() : "",
        image: firstImg.startsWith("data:image/") ? "" : firstImg,
        images: currentImages.slice(0, MAX_IMAGES)
      };

      isSavingPlant = true;
      const prevBtnLabel = els.submitBtn ? els.submitBtn.textContent : "";
      if (els.submitBtn) {
        els.submitBtn.disabled = true;
        els.submitBtn.textContent = "저장 중...";
      }

      try {
        if (existingIdx >= 0) {
          const res = await window.DiveInStore.updatePlant(id, entry, plants);
          updateSyncPill(res.synced);
          if (!res.ok) {
            if (res.status === 401) {
              lockUI("세션이 만료되었습니다. 다시 로그인해 주세요.");
              return;
            }
            const errMsg = res.error || "서버 오류가 발생했습니다.";
            showToast(`⚠️ 수정 실패: ${errMsg}`, true);
            showResultModal({
              ok: false,
              title: "식물 수정에 실패했습니다",
              message: `오류 내용: ${errMsg}\n입력하신 내용은 그대로 유지되어 있습니다.`
            });
            return;
          }
          const verified = await window.DiveInStore.loadPlants(true);
          if (verified.source === "server" && Array.isArray(verified.plants) && verified.plants.length > 0) {
            plants = verified.plants;
          } else {
            plants[existingIdx] = { ...plants[existingIdx], ...(res.plant || entry) };
          }
          renderList();
          renderCurationPlantPicker();
          resetForm();
          showToast(`✓ '${entry.title}' 수정이 완료되었습니다!`);
          showResultModal({
            ok: true,
            title: "식물 수정이 완료되었습니다!",
            message: `'${entry.title}' (${window.DiveInStore.formatPrice(entry.price)}) 내용이 메인 홈페이지에 바로 반영되었습니다.`,
            showHomeLink: true
          });
        } else {
          const res = await window.DiveInStore.createPlant(entry, plants);
          updateSyncPill(res.synced);
          if (!res.ok) {
            if (res.status === 401) {
              lockUI("세션이 만료되었습니다. 다시 로그인해 주세요.");
              return;
            }
            const errMsg = res.error || "서버 오류가 발생했습니다.";
            showToast(`⚠️ 등록 실패: ${errMsg}`, true);
            showResultModal({
              ok: false,
              title: "식물 등록에 실패했습니다",
              message: `오류 내용: ${errMsg}\n입력하신 내용은 그대로 유지되어 있습니다.`
            });
            return;
          }
          // Re-verify directly from server DB to guarantee it is persisted and visible on main page
          const verified = await window.DiveInStore.loadPlants(true);
          const savedId = String((res.plant && res.plant.id) || entry.id);
          if (verified.source === "server" && Array.isArray(verified.plants)) {
            const existsInDb = verified.plants.some((p) => String(p.id) === savedId);
            if (!existsInDb) {
              showToast("⚠️ 서버 DB에서 등록 확인에 실패했습니다. 다시 시도해 주세요.", true);
              showResultModal({
                ok: false,
                title: "식물 등록 확인에 실패했습니다",
                message: "서버에 저장 요청은 전달되었으나 최종 반영이 확인되지 않았습니다. 다시 한 번 등록 버튼을 눌러 주세요."
              });
              return;
            }
            plants = verified.plants;
          } else {
            plants.unshift(res.plant || entry);
          }
          renderList();
          renderCurationPlantPicker();
          resetForm();
          showToast(`✓ '${entry.title}' 등록 완료! (전체 ${plants.length}개)`);
          showResultModal({
            ok: true,
            title: "식물 등록이 완료되었습니다!",
            message: `'${entry.title}' (${window.DiveInStore.formatPrice(entry.price)})가 메인 페이지 최상단에 정상 반영되었습니다. (전체 ${plants.length}개)`,
            showHomeLink: true
          });
        }
      } catch (err) {
        const errMsg = (err && err.message) || "알 수 없는 오류가 발생했습니다.";
        showToast(`⚠️ 등록 실패: ${errMsg}`, true);
        showResultModal({
          ok: false,
          title: "식물 등록에 실패했습니다",
          message: `오류 내용: ${errMsg}\n새로고침 후 다시 시도해 주세요.`
        });
      } finally {
        isSavingPlant = false;
        if (els.submitBtn) {
          els.submitBtn.disabled = false;
          if (!els.editId.value) {
            els.submitBtn.textContent = "✦ 게시물 등록하고 홈페이지에 바로 반영하기";
          } else if (prevBtnLabel) {
            els.submitBtn.textContent = prevBtnLabel;
          }
        }
      }
    });

    const resModalBackdrop = document.getElementById("result-modal");
    const resModalOk = document.getElementById("result-modal-ok");
    if (resModalOk) resModalOk.addEventListener("click", closeResultModal);
    if (resModalBackdrop) {
      resModalBackdrop.addEventListener("click", (e) => {
        if (e.target === resModalBackdrop) closeResultModal();
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && resModalBackdrop && resModalBackdrop.classList.contains("open")) {
        closeResultModal();
      }
    });

    els.cancelEdit.addEventListener("click", resetForm);

    els.adminSearch.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderList();
    });

    // Admin-only 4-season theme toggle pills
    document.querySelectorAll("#admin-season-pills .season-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const prevSeason = (settings && settings.season) || "auto";
        const val = btn.dataset.seasonPref;
        applyAdminSeasonUI(val);
        const res = await window.DiveInStore.setSeasonPref(val);
        if (!res.ok) {
          applyAdminSeasonUI(prevSeason);
          if (res.status === 401) { lockUI("세션이 만료되었습니다. 다시 로그인해 주세요."); return; }
          showToast(`⚠️ 테마 저장 실패: ${res.error || "서버 오류"}`, true);
          return;
        }
        settings = res.settings || { ...settings, season: val };
        const label = btn.textContent.trim();
        if (els.themeToast) {
          els.themeToast.textContent = `'${label}' 테마가 서버에 저장되어 모든 방문자에게 적용되었습니다!`;
          els.themeToast.classList.add("show");
          clearTimeout(els.themeToast._t);
          els.themeToast._t = setTimeout(() => els.themeToast.classList.remove("show"), 4000);
        }
      });
    });

    // Curation manager events
    if (els.curationHideBtn) {
      els.curationHideBtn.addEventListener("click", async () => {
        const res = await window.DiveInStore.saveSettings({ activeCurationId: "" });
        if (!res.ok) {
          if (res.status === 401) { lockUI("세션이 만료되었습니다. 다시 로그인해 주세요."); return; }
          showToast(`⚠️ 큐레이션 숨기기 실패: ${res.error || "서버 오류"}`, true);
          return;
        }
        settings = res.settings || { ...settings, activeCurationId: "" };
        renderCurationList();
        showCurationToast("메인 화면에서 Curation 섹션이 숨김 처리되었습니다.");
      });
    }

    if (els.cPlantSearch) {
      els.cPlantSearch.addEventListener("input", (e) => {
        curationPickerQuery = e.target.value;
        renderCurationPlantPicker();
      });
    }

    if (els.cHideSoldBtn) {
      els.cHideSoldBtn.addEventListener("click", () => {
        curationHideSoldOut = !curationHideSoldOut;
        els.cHideSoldBtn.setAttribute("aria-pressed", String(curationHideSoldOut));
        els.cHideSoldBtn.style.background = curationHideSoldOut ? "var(--brand-blue)" : "";
        els.cHideSoldBtn.style.borderColor = curationHideSoldOut ? "var(--brand-blue)" : "";
        els.cHideSoldBtn.style.color = curationHideSoldOut ? "#ffffff" : "";
        els.cHideSoldBtn.textContent = curationHideSoldOut ? "✓ Sold Out 숨김 중" : "Sold Out 숨기기";
        renderCurationPlantPicker();
      });
    }

    if (els.curationCancelBtn) {
      els.curationCancelBtn.addEventListener("click", resetCurationForm);
    }

    if (els.curationForm) {
      els.curationForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (els.cSubmitBtn && els.cSubmitBtn.disabled) return;
        const cid = els.cEditId.value || `cur-${Date.now()}`;
        const nextItem = {
          id: cid,
          eyebrow: els.cEyebrow.value.trim(),
          title: els.cTitle.value.trim(),
          desc: els.cDesc.value.trim(),
          ctaText: els.cCta.value.trim() || "큐레이션 식물 보러가기 →",
          plantIds: Array.from(curationSelectedIds)
        };
        const list = Array.isArray(settings && settings.curations) ? settings.curations.slice() : [];
        const existingIdx = list.findIndex((c) => String(c.id) === String(cid));
        if (existingIdx >= 0) {
          list[existingIdx] = nextItem;
        } else {
          list.unshift(nextItem);
        }
        if (els.cSubmitBtn) els.cSubmitBtn.disabled = true;
        try {
          const res = await window.DiveInStore.saveSettings({
            curations: list,
            activeCurationId: existingIdx >= 0 ? settings.activeCurationId : cid
          });
          if (!res.ok) {
            if (res.status === 401) { lockUI("세션이 만료되었습니다. 다시 로그인해 주세요."); return; }
            showToast(`⚠️ 큐레이션 저장 실패: ${res.error || "서버 오류"}`, true);
            return;
          }
          settings = res.settings || { ...settings, curations: list };
          renderCurationList();
          resetCurationForm();
          showCurationToast(`'${nextItem.title}' Curation이 저장되었습니다!`);
        } finally {
          if (els.cSubmitBtn) els.cSubmitBtn.disabled = false;
        }
      });
    }

    // Manual Blob migration trigger in Theme/Backup tab
    const migrateBtn = document.getElementById("migrate-blob-btn");
    if (migrateBtn) {
      migrateBtn.addEventListener("click", () => runBlobMigration({ silentIfNone: false }));
    }

    // Export JSON
    document.getElementById("export-json-btn").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(plants, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dive-in-flower-plants-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    // Import JSON
    document.getElementById("import-json-input").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!Array.isArray(parsed)) throw new Error("배열 형식이 아닙니다.");
          const prev = plants;
          plants = parsed;
          const ok = await persistAll(`${plants.length}개의 식물 데이터를 불러왔습니다!`);
          if (!ok) plants = prev;
        } catch (err) {
          showToast(`⚠️ 올바른 JSON 백업 파일이 아닙니다. (${err.message || ""})`, true);
        }
      };
      reader.readAsText(file);
    });

    // Reset to latest defaults (63 items)
    document.getElementById("reset-default-btn").addEventListener("click", async () => {
      const count = (window.DEFAULT_PLANTS || []).length;
      if (!confirm(`최신 다이브인플라워 ${count}개 원본 게시물로 초기화하시겠습니까?`)) return;
      const prev = plants;
      plants = JSON.parse(JSON.stringify(window.DEFAULT_PLANTS));
      const ok = await persistAll(`최신 원본 ${count}개 게시물로 복원되었습니다.`);
      if (!ok) plants = prev;
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
