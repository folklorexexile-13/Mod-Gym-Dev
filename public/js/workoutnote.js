document.addEventListener("DOMContentLoaded", () => {
  const STORAGE_KEY = "modgym_workout_notes_v1";

  // ข้อมูลเริ่มต้น (โหลดครั้งแรกหากยังไม่มีข้อมูลใน localStorage)
  const defaultNotes = [
    {
      id: "note-1",
      title: "Leg Day",
      category: "Leg",
      date: "2026-11-22",
      desc: "วันนี้เล่นขาขวา ขาซ้ายพรุ่งนี้\nขาหน้าก็สัปดาห์หน้า",
      pinned: true,
      createdAt: 1795276800000
    },
    {
      id: "note-2",
      title: "Push Day - Chest & Triceps",
      category: "Push",
      date: "2026-11-24",
      desc: "Barbell Bench Press 4x10 (60kg)\nIncline Dumbbell Press 3x12\nCable Fly 3x15",
      pinned: false,
      createdAt: 1795449600000
    },
    {
      id: "note-3",
      title: "Pull Day - Back & Biceps",
      category: "Pull",
      date: "2026-11-26",
      desc: "Lat Pulldown 4x12\nSeated Cable Row 3x12\nDumbbell Hammer Curl 3x12",
      pinned: false,
      createdAt: 1795622400000
    }
  ];

  // โหลด Notes จาก localStorage
  let notes = loadNotes();

  // State สำหรับ Filter, Sort และ Search
  let filterState = {
    sortBy: "newest",   // 'newest' | 'oldest' | 'title-asc' | 'title-desc'
    category: "all",    // 'all' | 'Leg' | 'Push' | 'Pull' | 'Cardio' | 'General'
    pinnedOnly: false,
    searchQuery: ""
  };

  // DOM Elements
  const notesGrid = document.getElementById("notes-grid");
  const notesCountLabel = document.getElementById("notes-count-label");
  const searchInput = document.getElementById("search-input");

  // Filter DOM
  const filterWrapper = document.getElementById("filter-wrapper");
  const btnFilter = document.getElementById("btn-filter");
  const filterDropdown = document.getElementById("filter-dropdown");
  const filterBadge = document.getElementById("filter-badge");
  const sortOptionsContainer = document.getElementById("sort-options");
  const categoryChipsContainer = document.getElementById("category-filter-chips");
  const filterPinnedCheckbox = document.getElementById("filter-pinned-only");
  const btnResetFilter = document.getElementById("btn-reset-filter");
  const activeFilterBar = document.getElementById("active-filter-bar");

  // Modal DOM
  const btnNewNote = document.getElementById("btn-new-note");
  const modalOverlay = document.getElementById("note-modal-overlay");
  const modalTitle = document.getElementById("modal-title");
  const btnCloseModal = document.getElementById("btn-close-modal");
  const btnCancelModal = document.getElementById("btn-cancel-modal");
  const noteForm = document.getElementById("note-form");
  const noteIdInput = document.getElementById("note-id-input");
  const noteTitleInput = document.getElementById("note-title-input");
  const noteCategoryInput = document.getElementById("note-category-input");
  const noteDateInput = document.getElementById("note-date-input");
  const noteDescInput = document.getElementById("note-desc-input");
  const notePinInput = document.getElementById("note-pin-input");
  const btnSaveNote = document.getElementById("btn-save-note");

  // Theme Toggle
  const themeBtn = document.getElementById("theme-btn");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      document.body.classList.toggle("light-theme");
    });
  }

  /* ==================== STORAGE HELPERS ==================== */
  function loadNotes() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error("Failed to load notes:", e);
    }
    return [...defaultNotes];
  }

  function saveNotes() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  }

  /* ==================== FORMATTING HELPERS ==================== */
  function formatDisplayDate(isoDateStr) {
    if (!isoDateStr) return "";
    const [year, month, day] = isoDateStr.split("-").map(Number);
    const dateObj = new Date(year, month - 1, day);
    return dateObj.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

function escapeHTML(str) {
    const map = {
      "&": "\x26amp;",
      "<": "\x26lt;",
      ">": "\x26gt;",
      '"': "\x26quot;",
      "'": "\x26#39;"
    };
    return String(str).replace(/[&<>"']/g, (ch) => map[ch]);
  }
  /* ==================== FILTER & SORT LOGIC ==================== */
  function getFilteredAndSortedNotes() {
    const query = filterState.searchQuery.trim().toLowerCase();

    // 1. กรองตาม Category, Pinned และ Search Query
    const filtered = notes.filter((note) => {
      if (filterState.category !== "all" && note.category !== filterState.category) {
        return false;
      }
      if (filterState.pinnedOnly && !note.pinned) {
        return false;
      }
      if (query) {
        const haystack = `${note.title} ${note.desc} ${note.category} ${formatDisplayDate(note.date)}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    // 2. เรียงลำดับ (ให้โน้ตที่ปักหมุดอยู่ด้านบนเสมอ จากนั้นเรียงตามเงื่อนไขที่เลือก)
    filtered.sort((a, b) => {
      if (a.pinned !== b.pinned) {
        return a.pinned ? -1 : 1;
      }

      if (filterState.sortBy === "newest") {
        const dateDiff = b.date.localeCompare(a.date);
        return dateDiff !== 0 ? dateDiff : (b.createdAt || 0) - (a.createdAt || 0);
      }
      if (filterState.sortBy === "oldest") {
        const dateDiff = a.date.localeCompare(b.date);
        return dateDiff !== 0 ? dateDiff : (a.createdAt || 0) - (b.createdAt || 0);
      }
      if (filterState.sortBy === "title-asc") {
        return a.title.localeCompare(b.title, "th");
      }
      if (filterState.sortBy === "title-desc") {
        return b.title.localeCompare(a.title, "th");
      }
      return 0;
    });

    return filtered;
  }

  function updateFilterUI() {
    // อัปเดต Active class ในเมนู Sort
    sortOptionsContainer.querySelectorAll(".filter-option").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.sort === filterState.sortBy);
    });

    // อัปเดต Active class ในปุ่มหมวดหมู่
    categoryChipsContainer.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.category === filterState.category);
    });

    filterPinnedCheckbox.checked = filterState.pinnedOnly;

    // นับจำนวนตัวกรองที่เปิดใช้อยู่
    let activeCount = 0;
    const chips = [];

    const sortLabels = {
      newest: "ใหม่ล่าสุด",
      oldest: "เก่าที่สุด",
      "title-asc": "ชื่อ A → Z",
      "title-desc": "ชื่อ Z → A"
    };

    if (filterState.sortBy !== "newest") {
      activeCount++;
      chips.push({ label: `เรียง: ${sortLabels[filterState.sortBy]}`, key: "sortBy" });
    }
    if (filterState.category !== "all") {
      activeCount++;
      chips.push({ label: `หมวด: ${filterState.category}`, key: "category" });
    }
    if (filterState.pinnedOnly) {
      activeCount++;
      chips.push({ label: "เฉพาะปักหมุด", key: "pinnedOnly" });
    }

    if (activeCount > 0) {
      btnFilter.classList.add("has-active-filter");
      filterBadge.textContent = activeCount;
      filterBadge.classList.remove("hidden");
    } else {
      btnFilter.classList.remove("has-active-filter");
      filterBadge.classList.add("hidden");
    }

    // แสดงแถบ Active Filter ด้านบน Grid
    if (chips.length > 0) {
      activeFilterBar.classList.remove("hidden");
      activeFilterBar.innerHTML = chips
        .map(
          (c) => `
          <span class="active-chip">
            ${escapeHTML(c.label)}
            <button type="button" data-clear-key="${c.key}" aria-label="Remove filter">✕</button>
          </span>
        `
        )
        .join("");
    } else {
      activeFilterBar.classList.add("hidden");
      activeFilterBar.innerHTML = "";
    }
  }

  /* ==================== RENDER NOTES GRID ==================== */
  function renderNotes() {
    const visibleNotes = getFilteredAndSortedNotes();
    notesCountLabel.textContent = `${visibleNotes.length} ${visibleNotes.length === 1 ? "note" : "notes"}`;

    if (visibleNotes.length === 0) {
      notesGrid.innerHTML = `
        <div class="empty-notes-state card">
          <h3>ไม่พบ Workout Note ที่ตรงกับเงื่อนไข</h3>
          <p>ลองเปลี่ยนคำค้นหา ล้างตัวกรอง หรือกดปุ่ม <strong>+ New Note</strong> เพื่อสร้างบันทึกใหม่</p>
        </div>
      `;
      return;
    }

    notesGrid.innerHTML = visibleNotes
      .map((note) => {
        const formattedDesc = escapeHTML(note.desc).replace(/\n/g, "<br>");
        return `
          <article class="note-card card ${note.pinned ? "is-pinned" : ""}" data-note-id="${note.id}">
            <div class="note-card-header">
              <div class="note-meta-left">
                <span class="note-date">${formatDisplayDate(note.date)}</span>
                <span class="note-category-pill">${escapeHTML(note.category || "General")}</span>
                ${note.pinned ? `<span class="note-pin-badge">📌 Pinned</span>` : ""}
              </div>

              <div class="note-menu-wrapper">
                <button type="button" class="btn-more" data-action="toggle-menu" data-id="${note.id}" aria-label="Note options">
                  <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="1.5"></circle>
                    <circle cx="19" cy="12" r="1.5"></circle>
                    <circle cx="5" cy="12" r="1.5"></circle>
                  </svg>
                </button>
                <div class="note-dropdown hidden" id="menu-${note.id}">
                  <button type="button" class="note-dropdown-item" data-action="pin" data-id="${note.id}">
                    <span>📌</span> ${note.pinned ? "เลิกปักหมุด" : "ปักหมุด"}
                  </button>
                  <button type="button" class="note-dropdown-item" data-action="edit" data-id="${note.id}">
                    <span>✏️</span> แก้ไขโน้ต
                  </button>
                  <button type="button" class="note-dropdown-item danger" data-action="delete" data-id="${note.id}">
                    <span>🗑️</span> ลบโน้ต
                  </button>
                </div>
              </div>
            </div>

            <h3 class="note-title">${escapeHTML(note.title)}</h3>
            <p class="note-desc">${formattedDesc}</p>
          </article>
        `;
      })
      .join("");
  }

  /* ==================== MODAL (NEW / EDIT NOTE) ==================== */
  function openCreateModal() {
    modalTitle.textContent = "New Workout Note";
    btnSaveNote.textContent = "บันทึกโน้ต";
    noteIdInput.value = "";
    noteTitleInput.value = "";
    noteCategoryInput.value = "Leg";
    noteDateInput.value = getTodayISO();
    noteDescInput.value = "";
    notePinInput.checked = false;

    modalOverlay.classList.remove("hidden");
    setTimeout(() => noteTitleInput.focus(), 50);
  }

  function openEditModal(noteId) {
    const target = notes.find((n) => n.id === noteId);
    if (!target) return;

    modalTitle.textContent = "Edit Workout Note";
    btnSaveNote.textContent = "บันทึกการแก้ไข";
    noteIdInput.value = target.id;
    noteTitleInput.value = target.title;
    noteCategoryInput.value = target.category || "General";
    noteDateInput.value = target.date || getTodayISO();
    noteDescInput.value = target.desc;
    notePinInput.checked = Boolean(target.pinned);

    modalOverlay.classList.remove("hidden");
    setTimeout(() => noteTitleInput.focus(), 50);
  }

  function closeModal() {
    modalOverlay.classList.add("hidden");
  }

  btnNewNote.addEventListener("click", openCreateModal);
  btnCloseModal.addEventListener("click", closeModal);
  btnCancelModal.addEventListener("click", closeModal);

  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  noteForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const title = noteTitleInput.value.trim();
    const category = noteCategoryInput.value;
    const date = noteDateInput.value || getTodayISO();
    const desc = noteDescInput.value.trim();
    const pinned = notePinInput.checked;
    const editingId = noteIdInput.value;

    if (!title || !desc) return;

    if (editingId) {
      // อัปเดตโน้ตเดิม
      notes = notes.map((n) =>
        n.id === editingId ? { ...n, title, category, date, desc, pinned } : n
      );
    } else {
      // เพิ่มโน้ตใหม่
      const newNote = {
        id: "note-" + Date.now(),
        title,
        category,
        date,
        desc,
        pinned,
        createdAt: Date.now()
      };
      notes.unshift(newNote);
    }

    saveNotes();
    renderNotes();
    closeModal();
  });

  /* ==================== CARD ACTIONS (PIN / EDIT / DELETE) ==================== */
  function closeAllCardMenus() {
    document.querySelectorAll(".note-dropdown").forEach((menu) => {
      menu.classList.add("hidden");
    });
  }

  notesGrid.addEventListener("click", (e) => {
    const actionBtn = e.target.closest("[data-action]");
    if (actionBtn) {
      e.stopPropagation();
      const action = actionBtn.dataset.action;
      const noteId = actionBtn.dataset.id;

      if (action === "toggle-menu") {
        const menu = document.getElementById(`menu-${noteId}`);
        const isCurrentlyHidden = menu.classList.contains("hidden");
        closeAllCardMenus();
        if (isCurrentlyHidden) menu.classList.remove("hidden");
        return;
      }

      closeAllCardMenus();

      if (action === "pin") {
        notes = notes.map((n) =>
          n.id === noteId ? { ...n, pinned: !n.pinned } : n
        );
        saveNotes();
        renderNotes();
      } else if (action === "edit") {
        openEditModal(noteId);
      } else if (action === "delete") {
        if (confirm("ต้องการลบ Workout Note นี้ใช่หรือไม่?")) {
          notes = notes.filter((n) => n.id !== noteId);
          saveNotes();
          renderNotes();
        }
      }
      return;
    }

    // คลิกที่ตัวการ์ดโดยตรงเพื่อเปิดอ่าน/แก้ไขได้ทันที
    const card = e.target.closest(".note-card[data-note-id]");
    if (card) {
      openEditModal(card.dataset.noteId);
    }
  });

  /* ==================== FILTER & SEARCH EVENTS ==================== */
  btnFilter.addEventListener("click", (e) => {
    e.stopPropagation();
    closeAllCardMenus();
    const isHidden = filterDropdown.classList.toggle("hidden");
    btnFilter.setAttribute("aria-expanded", String(!isHidden));
  });

  sortOptionsContainer.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-option");
    if (!btn) return;
    filterState.sortBy = btn.dataset.sort;
    updateFilterUI();
    renderNotes();
  });

  categoryChipsContainer.addEventListener("click", (e) => {
    const chip = e.target.closest(".filter-chip");
    if (!chip) return;
    filterState.category = chip.dataset.category;
    updateFilterUI();
    renderNotes();
  });

  filterPinnedCheckbox.addEventListener("change", (e) => {
    filterState.pinnedOnly = e.target.checked;
    updateFilterUI();
    renderNotes();
  });

  btnResetFilter.addEventListener("click", () => {
    filterState = {
      sortBy: "newest",
      category: "all",
      pinnedOnly: false,
      searchQuery: searchInput ? searchInput.value : ""
    };
    updateFilterUI();
    renderNotes();
  });

  activeFilterBar.addEventListener("click", (e) => {
    const clearBtn = e.target.closest("[data-clear-key]");
    if (!clearBtn) return;
    const key = clearBtn.dataset.clearKey;
    if (key === "sortBy") filterState.sortBy = "newest";
    if (key === "category") filterState.category = "all";
    if (key === "pinnedOnly") filterState.pinnedOnly = false;
    updateFilterUI();
    renderNotes();
  });

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      filterState.searchQuery = e.target.value;
      renderNotes();
    });
  }

  // ปิด Dropdown เมื่อคลิกพื้นที่ว่างหรือกด Esc
  document.addEventListener("click", (e) => {
    if (!filterWrapper.contains(e.target)) {
      filterDropdown.classList.add("hidden");
      btnFilter.setAttribute("aria-expanded", "false");
    }
    if (!e.target.closest(".note-menu-wrapper")) {
      closeAllCardMenus();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModal();
      filterDropdown.classList.add("hidden");
      closeAllCardMenus();
    }
  });

  // Render ครั้งแรก
  updateFilterUI();
  renderNotes();
});