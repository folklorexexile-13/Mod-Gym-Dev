document.addEventListener("DOMContentLoaded", async () => {
    // 1. ตรวจสอบสิทธิ์
    const isAuth = await checkAuthSession();
    if (!isAuth) return;

    // 2. โหลดรูปมุมขวาและรายชื่อเพื่อน
    updateTopbarAvatar();
    loadFriendsList();

    let notes = [];

    let filterState = {
        sortBy: "newest",
        category: "all",
        pinnedOnly: false,
        searchQuery: ""
    };

    const notesGrid = document.getElementById("notes-grid");
    const notesCountLabel = document.getElementById("notes-count-label");
    const searchInput = document.getElementById("search-input");
    const filterWrapper = document.getElementById("filter-wrapper");
    const btnFilter = document.getElementById("btn-filter");
    const filterDropdown = document.getElementById("filter-dropdown");
    const filterBadge = document.getElementById("filter-badge");
    const sortOptionsContainer = document.getElementById("sort-options");
    const categoryChipsContainer = document.getElementById("category-filter-chips");
    const filterPinnedCheckbox = document.getElementById("filter-pinned-only");
    const btnResetFilter = document.getElementById("btn-reset-filter");
    const activeFilterBar = document.getElementById("active-filter-bar");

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

    /* ==================== API CONNECT ==================== */
    async function checkAuthSession() {
        try {
            const res = await fetch("/session");
            const data = await res.json();
            if (!res.ok || !data.access) {
                window.location.href = "/_page/loginpage.html";
                return false;
            }
            return true;
        } catch (err) {
            window.location.href = "/_page/loginpage.html";
            return false;
        }
    }

    async function loadNotesFromDB() {
        try {
            const res = await fetch("/workout-notes");
            const data = await res.json();
            if (res.ok && data.access) {
                notes = data.notes.map(n => ({
                    id: String(n.note_id),
                    title: n.title,
                    category: n.category || "General",
                    date: n.note_date.split('T')[0],
                    desc: n.content,
                    pinned: Boolean(n.is_pinned),
                    createdAt: new Date(n.created_at).getTime()
                }));
                updateFilterUI();
                renderNotesUI();
            }
        } catch (e) {
            console.error("Failed to load notes:", e);
        }
    }

    async function saveNoteToDB(isEdit, noteId, payload) {
        try {
            const url = isEdit ? `/workout-notes/${noteId}` : "/workout-notes";
            const method = isEdit ? "PUT" : "POST";
            
            await fetch(url, {
                method: method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            await loadNotesFromDB();
        } catch (e) {
            console.error("Failed to save note:", e);
        }
    }

    async function togglePinDB(noteId, currentPinStatus) {
        try {
            await fetch(`/workout-notes/${noteId}/pin`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ is_pinned: !currentPinStatus })
            });
            await loadNotesFromDB();
        } catch (e) {
            console.error("Failed to pin note:", e);
        }
    }

    async function deleteNoteFromDB(noteId) {
        try {
            await fetch(`/workout-notes/${noteId}`, { method: "DELETE" });
            await loadNotesFromDB();
        } catch (e) {
            console.error("Failed to delete note:", e);
        }
    }

    /* ==================== FORMATTING ==================== */
    function formatDisplayDate(isoDateStr) {
        if (!isoDateStr) return "";
        const [year, month, day] = isoDateStr.split("-").map(Number);
        return new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    }

    function getTodayISO() {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    }

    function escapeHTML(str) {
        if (!str) return "";
        const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
        return String(str).replace(/[&<>"']/g, ch => map[ch]);
    }

    /* ==================== FILTER & SORT ==================== */
    function getFilteredAndSortedNotes() {
        const query = filterState.searchQuery.trim().toLowerCase();
        const filtered = notes.filter(note => {
            if (filterState.category !== "all" && note.category !== filterState.category) return false;
            if (filterState.pinnedOnly && !note.pinned) return false;
            if (query) {
                const haystack = `${note.title} ${note.desc} ${note.category} ${formatDisplayDate(note.date)}`.toLowerCase();
                if (!haystack.includes(query)) return false;
            }
            return true;
        });

        filtered.sort((a, b) => {
            if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
            if (filterState.sortBy === "newest") return b.date.localeCompare(a.date) || (b.createdAt - a.createdAt);
            if (filterState.sortBy === "oldest") return a.date.localeCompare(b.date) || (a.createdAt - b.createdAt);
            if (filterState.sortBy === "title-asc") return a.title.localeCompare(b.title, "th");
            if (filterState.sortBy === "title-desc") return b.title.localeCompare(a.title, "th");
            return 0;
        });
        return filtered;
    }

    function updateFilterUI() {
        if(sortOptionsContainer) {
            sortOptionsContainer.querySelectorAll(".filter-option").forEach(btn => 
                btn.classList.toggle("active", btn.dataset.sort === filterState.sortBy));
        }
        if(categoryChipsContainer) {
            categoryChipsContainer.querySelectorAll(".filter-chip").forEach(chip => 
                chip.classList.toggle("active", chip.dataset.category === filterState.category));
        }
        if(filterPinnedCheckbox) filterPinnedCheckbox.checked = filterState.pinnedOnly;

        let activeCount = 0;
        const chips = [];
        const sortLabels = { newest: "Newest", oldest: "Oldest", "title-asc": "A-Z", "title-desc": "Z-A" };

        if (filterState.sortBy !== "newest") { activeCount++; chips.push({ label: `เรียง: ${sortLabels[filterState.sortBy]}`, key: "sortBy" }); }
        if (filterState.category !== "all") { activeCount++; chips.push({ label: `หมวด: ${filterState.category}`, key: "category" }); }
        if (filterState.pinnedOnly) { activeCount++; chips.push({ label: "เฉพาะปักหมุด", key: "pinnedOnly" }); }

        if (btnFilter) {
            btnFilter.classList.toggle("has-active-filter", activeCount > 0);
            filterBadge.textContent = activeCount;
            filterBadge.classList.toggle("hidden", activeCount === 0);
        }
        if (activeFilterBar) {
            activeFilterBar.classList.toggle("hidden", chips.length === 0);
            activeFilterBar.innerHTML = chips.map(c => `<span class="active-chip">${escapeHTML(c.label)} <button type="button" data-clear-key="${c.key}">✕</button></span>`).join("");
        }
    }

    /* ==================== RENDER GRID ==================== */
    function renderNotesUI() {
        if(!notesGrid) return;
        const visibleNotes = getFilteredAndSortedNotes();
        if(notesCountLabel) notesCountLabel.textContent = `${visibleNotes.length} ${visibleNotes.length === 1 ? "note" : "notes"}`;

        if (visibleNotes.length === 0) {
            notesGrid.innerHTML = `<div class="empty-notes-state card"><h3>ไม่พบ Workout Note</h3><p>กด <strong>+ New Note</strong> เพื่อสร้างใหม่</p></div>`;
            return;
        }

        notesGrid.innerHTML = visibleNotes.map(note => {
            const formattedDesc = escapeHTML(note.desc).replace(/\n/g, "<br>");
            return `
                <article class="note-card card ${note.pinned ? "is-pinned" : ""}" data-note-id="${note.id}">
                    <div class="note-card-header">
                        <div class="note-meta-left">
                            <span class="note-date">${formatDisplayDate(note.date)}</span>
                            <span class="note-category-pill">${escapeHTML(note.category)}</span>
                            ${note.pinned ? `<span class="note-pin-badge">📌 Pinned</span>` : ""}
                        </div>
                        <div class="note-menu-wrapper">
                            <button type="button" class="btn-more" data-action="toggle-menu" data-id="${note.id}">
                                <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <circle cx="12" cy="12" r="1.5"></circle><circle cx="19" cy="12" r="1.5"></circle><circle cx="5" cy="12" r="1.5"></circle>
                                </svg>
                            </button>
                            <div class="note-dropdown hidden" id="menu-${note.id}">
                                <button type="button" class="note-dropdown-item" data-action="pin" data-id="${note.id}">
                                    <span></span> ${note.pinned ? "Unpin" : "Pin"}
                                </button>
                                <button type="button" class="note-dropdown-item" data-action="edit" data-id="${note.id}">
                                    <span></span> Edit note
                                </button>
                                <button type="button" class="note-dropdown-item danger" data-action="delete" data-id="${note.id}">
                                    <span></span> Delete
                                </button>
                            </div>
                        </div>
                    </div>
                    <h3 class="note-title">${escapeHTML(note.title)}</h3>
                    <p class="note-desc">${formattedDesc}</p>
                </article>
            `;
        }).join("");
    }

    /* ==================== MODAL LOGIC ==================== */
    function openCreateModal() {
        if(!modalOverlay) return;
        modalTitle.textContent = "New Workout Note";
        btnSaveNote.textContent = "Save";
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
        if(modalOverlay) modalOverlay.classList.add("hidden");
    }

    if(btnNewNote) btnNewNote.addEventListener("click", openCreateModal);
    if(btnCloseModal) btnCloseModal.addEventListener("click", closeModal);
    if(btnCancelModal) btnCancelModal.addEventListener("click", closeModal);
    
    if(modalOverlay) modalOverlay.addEventListener("click", (e) => {
        if (e.target === modalOverlay) closeModal();
    });

    if(noteForm) {
        noteForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const title = noteTitleInput.value.trim();
            if (!title) return;

            const payload = {
                title: title,
                category: noteCategoryInput.value,
                note_date: noteDateInput.value || getTodayISO(),
                content: noteDescInput.value.trim(),
                is_pinned: notePinInput.checked
            };

            const editingId = noteIdInput.value;
            await saveNoteToDB(Boolean(editingId), editingId, payload);
            closeModal();
        });
    }

    /* ==================== CARD ACTIONS ==================== */
    function closeAllCardMenus() {
        document.querySelectorAll(".note-dropdown").forEach(menu => menu.classList.add("hidden"));
    }

    if(notesGrid) {
        notesGrid.addEventListener("click", async (e) => {
            const actionBtn = e.target.closest("[data-action]");
            if (actionBtn) {
                e.stopPropagation();
                const action = actionBtn.dataset.action;
                const noteId = actionBtn.dataset.id;

                if (action === "toggle-menu") {
                    const menu = document.getElementById(`menu-${noteId}`);
                    const isHidden = menu.classList.contains("hidden");
                    closeAllCardMenus();
                    if (isHidden) menu.classList.remove("hidden");
                    return;
                }

                closeAllCardMenus();

                if (action === "pin") {
                    const target = notes.find(n => n.id === noteId);
                    if(target) await togglePinDB(noteId, target.pinned);
                } else if (action === "edit") {
                    openEditModal(noteId);
                } else if (action === "delete") {
                    if (confirm("ต้องการลบ Workout Note นี้ใช่หรือไม่?")) {
                        await deleteNoteFromDB(noteId);
                    }
                }
                return;
            }

            const card = e.target.closest(".note-card[data-note-id]");
            if (card) openEditModal(card.dataset.noteId);
        });
    }

    /* ==================== EVENTS (FILTER & SEARCH) ==================== */
    if(btnFilter) {
        btnFilter.addEventListener("click", (e) => {
            e.stopPropagation();
            closeAllCardMenus();
            const isHidden = filterDropdown.classList.toggle("hidden");
            btnFilter.setAttribute("aria-expanded", String(!isHidden));
        });
    }
    if(sortOptionsContainer) {
        sortOptionsContainer.addEventListener("click", (e) => {
            const btn = e.target.closest(".filter-option");
            if (btn) { filterState.sortBy = btn.dataset.sort; updateFilterUI(); renderNotesUI(); }
        });
    }
    if(categoryChipsContainer) {
        categoryChipsContainer.addEventListener("click", (e) => {
            const chip = e.target.closest(".filter-chip");
            if (chip) { filterState.category = chip.dataset.category; updateFilterUI(); renderNotesUI(); }
        });
    }
    if(filterPinnedCheckbox) {
        filterPinnedCheckbox.addEventListener("change", (e) => {
            filterState.pinnedOnly = e.target.checked; updateFilterUI(); renderNotesUI();
        });
    }
    if(btnResetFilter) {
        btnResetFilter.addEventListener("click", () => {
            filterState = { sortBy: "newest", category: "all", pinnedOnly: false, searchQuery: searchInput ? searchInput.value : "" };
            updateFilterUI(); renderNotesUI();
        });
    }
    if(activeFilterBar) {
        activeFilterBar.addEventListener("click", (e) => {
            const clearBtn = e.target.closest("[data-clear-key]");
            if (clearBtn) {
                const key = clearBtn.dataset.clearKey;
                if (key === "sortBy") filterState.sortBy = "newest";
                if (key === "category") filterState.category = "all";
                if (key === "pinnedOnly") filterState.pinnedOnly = false;
                updateFilterUI(); renderNotesUI();
            }
        });
    }
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            filterState.searchQuery = e.target.value; renderNotesUI();
        });
    }
    document.addEventListener("click", (e) => {
        if (filterWrapper && !filterWrapper.contains(e.target)) {
            if(filterDropdown) filterDropdown.classList.add("hidden");
            if(btnFilter) btnFilter.setAttribute("aria-expanded", "false");
        }
        if (!e.target.closest(".note-menu-wrapper")) closeAllCardMenus();
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            closeModal(); closeAllCardMenus();
            if(filterDropdown) filterDropdown.classList.add("hidden");
        }
    });

    // โหลดโน้ตจากฐานข้อมูลเมื่อเข้าหน้าเว็บ
    await loadNotesFromDB();
});

// ==================== 1. อัปเดตรูปมุมขวา ====================
function updateTopbarAvatar() {
  const localData = JSON.parse(localStorage.getItem('modgym_extra_profile'));
  const avatarUrl = localData && localData.avatar ? localData.avatar : '/images/Profile.png';
  
  const elTopbarAvatar = document.getElementById('topbarAvatar');
  if (elTopbarAvatar) {
      elTopbarAvatar.src = avatarUrl;
  }
}

// ==================== 2. ดึงรายชื่อเพื่อน (ฝั่งขวา) ====================
async function loadFriendsList() {
  const container = document.getElementById('friendsListContainer');
  if (!container) return; 

  try {
      const response = await fetch('/friends');
      const data = await response.json();

      if (response.ok && data.access) {
          container.innerHTML = ''; 
          
          if (data.friends.length === 0) {
              container.innerHTML = '<p style="color: #888; font-size: 13px;">คุณยังไม่มีเพื่อนในระบบ</p>';
              return;
          }

          data.friends.forEach(friend => {
              // เช็กรูปโปรไฟล์ ถ้าไม่มีให้ใช้รูปตั้งต้น
              const avatar = friend.avatar_url && friend.avatar_url.trim() !== '' ? friend.avatar_url : '/images/Profile.jpg';
              const timeAgo = timeSince(new Date(friend.last_active_at));

              container.innerHTML += `
                  <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px; cursor: pointer;">
                      <img src="${avatar}" onerror="this.src='/images/Profile.jpg'" alt="${friend.username}" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover; background-color: #333;">
                      <div style="display: flex; flex-direction: column;">
                          <span style="font-weight: bold; color: white; font-size: 14px;">${friend.username}</span>
                          <span style="font-size: 11px; color: #888;">ใช้งานล่าสุดเมื่อ ${timeAgo}</span>
                      </div>
                  </div>
              `;
          });
      } else {
          container.innerHTML = '<p style="color: #888; font-size: 13px;">ไม่สามารถโหลดข้อมูลเพื่อนได้</p>';
      }
  } catch (err) {
      console.error('Error loading friends:', err);
      container.innerHTML = '<p style="color: #888; font-size: 13px;">เกิดข้อผิดพลาดในการโหลดข้อมูล</p>';
  }
}

// ==================== 3. แปลงเวลา (สำหรับสถานะใช้งานล่าสุด) ====================
function timeSince(date) {
    if (isNaN(date.getTime())) return "เพิ่งใช้งาน";
    const seconds = Math.floor((new Date() - date) / 1000);
    let interval = seconds / 31536000;
    if (interval >= 1) return Math.floor(interval) + " ปีที่แล้ว";
    interval = seconds / 2592000;
    if (interval >= 1) return Math.floor(interval) + " เดือนที่แล้ว";
    interval = seconds / 86400;
    if (interval >= 1) return Math.floor(interval) + " วันที่แล้ว";
    interval = seconds / 3600;
    if (interval >= 1) return Math.floor(interval) + " ชั่วโมงที่แล้ว";
    interval = seconds / 60;
    if (interval >= 1) return Math.floor(interval) + " นาทีที่แล้ว";
    return "เพิ่งใช้งาน";
}