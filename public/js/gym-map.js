document.addEventListener("DOMContentLoaded", async () => {
  const PIN_DEFAULT_SRC = "/images/Icon-PinMap.png";
  const PIN_SELECTED_SRC = "/images/Icon-PinMapSelect.png";
  const DEFAULT_CENTER = [13.6513, 100.4964];
  const DEFAULT_ZOOM = 15;

  // ==================== DOM REFERENCES ====================
  const searchInputEl = document.getElementById("search-input");
  const mapViewportEl = document.getElementById("map-viewport");
  const mapCanvasEl = document.getElementById("map-canvas");
  const pinsLayerEl = document.getElementById("pins-layer");

  const zoomInBtnEl = document.getElementById("zoom-in");
  const zoomOutBtnEl = document.getElementById("zoom-out");
  const zoomResetBtnEl = document.getElementById("zoom-reset");

  // Info Card
  const infoCardEl = document.getElementById("gym-info-card");
  const closeCardBtnEl = document.getElementById("close-card-btn");
  const cardThumbEl = document.getElementById("card-thumb");
  const cardNameEl = document.getElementById("card-name");
  const cardRatingEl = document.getElementById("card-rating");
  const cardReviewsEl = document.getElementById("card-reviews");
  const cardOpenBadgeEl = document.getElementById("card-open-badge");
  const cardHoursEl = document.getElementById("card-hours");
  const cardAddressEl = document.getElementById("card-address");
  const cardDistanceEl = document.getElementById("card-distance");
  const cardTagsEl = document.getElementById("card-tags");
  const btnViewDetailsEl = document.getElementById("btn-view-details");
  const btnDirectionsEl = document.getElementById("btn-directions");

  // Detail Modal
  const detailModalEl = document.getElementById("gym-detail-modal");
  const closeModalBtnEl = document.getElementById("close-modal-btn");
  const modalCloseFooterEl = document.getElementById("modal-close-footer");
  const modalGymNameEl = document.getElementById("modal-gym-name");
  const modalGymSubEl = document.getElementById("modal-gym-sub");
  const modalGymBannerEl = document.getElementById("modal-gym-banner");
  const modalGymDescEl = document.getElementById("modal-gym-desc");
  const modalGymHoursEl = document.getElementById("modal-gym-hours");
  const modalGymFeeEl = document.getElementById("modal-gym-fee");
  const modalGymTagsEl = document.getElementById("modal-gym-tags");
  const modalGmapLinkEl = document.getElementById("modal-gmap-link");

  // ==================== STATE ====================
  let gymsData = [];
  let selectedGymId = null;
  let mapInstance = null;
  let markersLayer = null;
  const markersById = new Map();

  function escapeHTML(str) {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };
    return String(str ?? "").replace(/[&<>"']/g, (ch) => map[ch]);
  }

  function getDirectionsUrl(gym) {
    if (!gym) return "https://www.google.com/maps";

    if (gym.maps_url && String(gym.maps_url).trim()) {
      return String(gym.maps_url).trim();
    }

    const lat = Number(gym.latitude);
    const lng = Number(gym.longitude);
    if (!Number.isNaN(lat) && !Number.isNaN(lng) && (lat !== 0 || lng !== 0)) {
      return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
        `${lat},${lng}`
      )}`;
    }

    const placeQuery = [gym.name, gym.address]
      .map((v) => String(v || "").trim())
      .filter(Boolean)
      .join(" ");

    if (placeQuery) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placeQuery)}`;
    }

    return "https://www.google.com/maps";
  }

  function applyDirectionsLink(el, url) {
    if (!el) return;
    el.href = url;
    el.target = "_blank";
    el.rel = "noopener noreferrer";
    el.onclick = (e) => {
      e.preventDefault();
      window.open(url, "_blank", "noopener,noreferrer");
    };
  }

  function getFilteredGyms() {
    const q = (searchInputEl ? searchInputEl.value : "").trim().toLowerCase();
    if (!q) return gymsData;
    return gymsData.filter(
      (gym) =>
        String(gym.name || "").toLowerCase().includes(q) ||
        String(gym.address || "").toLowerCase().includes(q) ||
        String(gym.description || "").toLowerCase().includes(q)
    );
  }

  function createPinIcon(isSelected) {
    const size = isSelected ? 44 : 36;
    const src = isSelected ? PIN_SELECTED_SRC : PIN_DEFAULT_SRC;
    return L.divIcon({
      className: "leaflet-gym-pin-wrapper",
      html: `<img src="${src}" alt="Gym Pin" style="width:${size}px;height:${size}px;object-fit:contain;display:block;transform:translate(-18px,-36px);" />`,
      iconSize: [0, 0],
      iconAnchor: [0, 0]
    });
  }

  function initRealMap() {
    const container = mapCanvasEl || mapViewportEl;
    if (!container || typeof L === "undefined") return;

    const oldImg = document.getElementById("map-img");
    if (oldImg) oldImg.style.display = "none";
    if (pinsLayerEl) pinsLayerEl.style.display = "none";

    container.style.width = "100%";
    container.style.height = "100%";
    container.style.minHeight = "480px";

    mapInstance = L.map(container).setView(DEFAULT_CENTER, DEFAULT_ZOOM);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19
    }).addTo(mapInstance);

    markersLayer = L.layerGroup().addTo(mapInstance);

    setTimeout(() => {
      if (mapInstance) mapInstance.invalidateSize();
    }, 150);
  }

  function updateMarkerIcons() {
    markersById.forEach((marker, gymId) => {
      const isSelected = Number(gymId) === Number(selectedGymId);
      marker.setIcon(createPinIcon(isSelected));
      marker.setZIndexOffset(isSelected ? 500 : 100);
    });
  }

  function openInfoCard(gym) {
    if (!infoCardEl || !gym) return;

    const gmapUrl = getDirectionsUrl(gym);
    if (cardThumbEl) {
      cardThumbEl.src = gym.thumbnail_url || gym.image_url || "/images/Logo.png";
      cardThumbEl.alt = gym.name || "Gym";
    }
    if (cardNameEl) cardNameEl.textContent = gym.name || "Gym";
    if (cardRatingEl) cardRatingEl.textContent = String(gym.rating ?? "4.8");
    if (cardReviewsEl) cardReviewsEl.textContent = `(${gym.reviews_count ?? 120} Reviews)`;
    if (cardOpenBadgeEl) cardOpenBadgeEl.textContent = "Open";
    if (cardHoursEl) cardHoursEl.textContent = gym.opening_hours || "08:00 - 20:30";
    if (cardAddressEl) cardAddressEl.textContent = gym.address || "แถวบางมด กรุงเทพฯ";
    if (cardDistanceEl) {
      cardDistanceEl.textContent =
        gym.latitude && gym.longitude
          ? `พิกัด ${Number(gym.latitude).toFixed(4)}, ${Number(gym.longitude).toFixed(4)}`
          : "ใกล้ KMUTT บางมด";
    }
    if (cardTagsEl) {
      cardTagsEl.innerHTML = ["Weight Training", "Cardio", "ModGym Spot"]
        .map((t) => `<span class="gym-tag">${escapeHTML(t)}</span>`)
        .join("");
    }
    applyDirectionsLink(btnDirectionsEl, gmapUrl);

    infoCardEl.classList.remove("hidden");
  }

  function openDetailModal(gym) {
    if (!detailModalEl || !gym) return;

    const gmapUrl = getDirectionsUrl(gym);
    if (modalGymNameEl) modalGymNameEl.textContent = gym.name || "Gym Details";
    if (modalGymSubEl) modalGymSubEl.textContent = gym.address || "บางมด ทุ่งครุ กรุงเทพฯ";
    if (modalGymBannerEl) {
      modalGymBannerEl.src = gym.banner_url || gym.thumbnail_url || "/images/Logo.png";
      modalGymBannerEl.alt = gym.name || "Gym banner";
    }
    if (modalGymDescEl) {
      modalGymDescEl.textContent = gym.description || "ฟิตเนสและพื้นที่ออกกำลังกายในชุมชน ModGym";
    }
    if (modalGymHoursEl) modalGymHoursEl.textContent = gym.opening_hours || "08:00 - 20:30";
    if (modalGymFeeEl) modalGymFeeEl.textContent = gym.fee_text || "สอบถามหน้ายิม / รายเดือน";
    if (modalGymTagsEl) {
      modalGymTagsEl.innerHTML = ["Free Weights", "Machines", "Cardio Zone", "Locker"]
        .map((t) => `<span class="gym-tag">${escapeHTML(t)}</span>`)
        .join("");
    }
    applyDirectionsLink(modalGmapLinkEl, gmapUrl);

    detailModalEl.classList.remove("hidden");
  }

  function selectGym(gymId, panToGym = false) {
    const gym = gymsData.find((g) => Number(g.gym_id) === Number(gymId));
    if (!gym) return;

    selectedGymId = Number(gym.gym_id);
    updateMarkerIcons();
    openInfoCard(gym);

    const lat = Number(gym.latitude);
    const lng = Number(gym.longitude);
    if (mapInstance && panToGym && !Number.isNaN(lat) && !Number.isNaN(lng)) {
      mapInstance.setView([lat, lng], Math.max(mapInstance.getZoom(), 16), { animate: true });
    }
  }

  function renderMarkers(list) {
    if (!mapInstance || !markersLayer) return;

    markersLayer.clearLayers();
    markersById.clear();

    const bounds = [];

    (Array.isArray(list) ? list : []).forEach((gym) => {
      const lat = Number(gym.latitude);
      const lng = Number(gym.longitude);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return;

      const isSelected = Number(gym.gym_id) === Number(selectedGymId);
      const marker = L.marker([lat, lng], {
        icon: createPinIcon(isSelected),
        zIndexOffset: isSelected ? 500 : 100
      }).addTo(markersLayer);

      marker.on("click", () => {
        selectGym(gym.gym_id, false);
      });

      markersById.set(Number(gym.gym_id), marker);
      bounds.push([lat, lng]);
    });

    if (bounds.length > 0) {
      mapInstance.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    }
  }

  async function loadGyms() {
    try {
      const res = await fetch("/gyms", { credentials: "include" });
      const data = await res.json();
      if (!res.ok || !data.access) {
        throw new Error(data.message || "โหลดข้อมูลยิมไม่สำเร็จ");
      }

      gymsData = Array.isArray(data.gyms) ? data.gyms : [];
      if (gymsData.length > 0 && selectedGymId === null) {
        selectedGymId = Number(gymsData[0].gym_id);
      }

      renderMarkers(getFilteredGyms());

      const activeGym = gymsData.find((g) => Number(g.gym_id) === Number(selectedGymId));
      if (activeGym) {
        openInfoCard(activeGym);
      }
    } catch (err) {
      console.error("โหลดข้อมูลยิมล้มเหลว:", err);
    }
  }

  // ==================== CONTROLS ====================
  if (zoomInBtnEl) zoomInBtnEl.addEventListener("click", () => mapInstance && mapInstance.zoomIn());
  if (zoomOutBtnEl) zoomOutBtnEl.addEventListener("click", () => mapInstance && mapInstance.zoomOut());
  if (zoomResetBtnEl) {
    zoomResetBtnEl.addEventListener("click", () => {
      if (!mapInstance) return;
      const bounds = [];
      gymsData.forEach((g) => {
        const lat = Number(g.latitude);
        const lng = Number(g.longitude);
        if (!Number.isNaN(lat) && !Number.isNaN(lng)) bounds.push([lat, lng]);
      });
      if (bounds.length > 0) {
        mapInstance.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
      } else {
        mapInstance.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
      }
    });
  }

  if (closeCardBtnEl && infoCardEl) {
    closeCardBtnEl.addEventListener("click", () => infoCardEl.classList.add("hidden"));
  }

  if (btnViewDetailsEl) {
    btnViewDetailsEl.addEventListener("click", () => {
      const gym = gymsData.find((g) => Number(g.gym_id) === Number(selectedGymId));
      if (gym) openDetailModal(gym);
    });
  }

  function closeDetailModal() {
    if (detailModalEl) detailModalEl.classList.add("hidden");
  }

  if (closeModalBtnEl) closeModalBtnEl.addEventListener("click", closeDetailModal);
  if (modalCloseFooterEl) modalCloseFooterEl.addEventListener("click", closeDetailModal);
  if (detailModalEl) {
    detailModalEl.addEventListener("click", (e) => {
      if (e.target === detailModalEl) closeDetailModal();
    });
  }

  if (searchInputEl) {
    searchInputEl.addEventListener("input", () => {
      renderMarkers(getFilteredGyms());
    });
  }

  initRealMap();
  await loadGyms();
});