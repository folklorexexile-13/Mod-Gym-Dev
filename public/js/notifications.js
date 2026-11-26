/* ==================== SHARED NOTIFICATION SYSTEM (ALL PAGES) ==================== */
(function initModGymNotifications() {
  const STORAGE_KEY = "modgym_notifications_v1";
  const POLL_INTERVAL_MS = 10000;

  function normalizeLink(rawLink) {
    if (!rawLink) return "/_page/homepage.html";
    return String(rawLink).replace(/^\/public/, "");
  }

  function formatTimeLabel(dateStr) {
    if (!dateStr) return "เมื่อสักครู่";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return String(dateStr);

    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec < 60) return "เมื่อสักครู่";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour} ชั่วโมงที่แล้ว`;
    return d.toLocaleDateString("th-TH", { day: "numeric", month: "short" });
  }

  function mapTypeToIcon(type) {
    switch (type) {
      case "like":
        return "🔥";
      case "comment":
        return "💬";
      case "friend":
        return "🤝";
      default:
        return "🔔";
    }
  }

  function mapTypeToLink(type) {
    switch (type) {
      case "friend":
        return "/_page/chat.html";
      case "like":
      case "comment":
        return "/_page/homepage.html";
      default:
        return "/_page/homepage.html";
    }
  }

  function mapDbNotification(row) {
    return {
      id: String(row.notif_id),
      icon: mapTypeToIcon(row.type),
      actor: "ModGym",
      text: row.message || "",
      time: formatTimeLabel(row.created_at),
      link: mapTypeToLink(row.type),
      read: Boolean(row.is_read)
    };
  }

  function setupDOM() {
    const topbarActions = document.querySelector(".topbar-actions");
    if (!topbarActions) return null;

    let notifBtn = document.getElementById("notif-btn");

    // 1. หากหน้านั้นยังไม่มีปุ่ม #notif-btn (เช่น homepage.html) ให้สร้างแทรกก่อนรูปโปรไฟล์
    if (!notifBtn) {
      notifBtn = document.createElement("button");
      notifBtn.type = "button";
      notifBtn.className = "icon-btn";
      notifBtn.id = "notif-btn";
      notifBtn.setAttribute("aria-label", "Notifications");
      notifBtn.innerHTML = `
        <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        <span class="notif-dot" id="notif-dot"></span>
      `;
      const avatarLink = topbarActions.querySelector(".avatar-top");
      if (avatarLink) {
        topbarActions.insertBefore(notifBtn, avatarLink);
      } else {
        topbarActions.appendChild(notifBtn);
      }
    }

    // ตรวจสอบว่ามีจุดแดง .notif-dot ในปุ่มหรือยัง
    let notifDot = notifBtn.querySelector(".notif-dot");
    if (!notifDot) {
      notifDot = document.createElement("span");
      notifDot.className = "notif-dot";
      notifDot.id = "notif-dot";
      notifBtn.appendChild(notifDot);
    }

    // 2. ครอบปุ่มด้วย .notif-wrapper และแทรก .notif-dropdown เข้าไป
    let notifWrapper = notifBtn.closest(".notif-wrapper");
    if (!notifWrapper) {
      notifWrapper = document.createElement("div");
      notifWrapper.className = "notif-wrapper";
      notifWrapper.id = "notif-wrapper";
      notifBtn.parentNode.insertBefore(notifWrapper, notifBtn);
      notifWrapper.appendChild(notifBtn);
    }

    let notifDropdown = notifWrapper.querySelector(".notif-dropdown");
    if (!notifDropdown) {
      notifDropdown = document.createElement("div");
      notifDropdown.className = "notif-dropdown card hidden";
      notifDropdown.id = "notif-dropdown";
      notifDropdown.setAttribute("role", "menu");
      notifDropdown.innerHTML = `
        <div class="notif-header">
          <div class="notif-title-group">
            <h3>Notifications</h3>
            <span class="notif-count-pill" id="notif-unread-pill">0</span>
          </div>
          <button type="button" class="notif-text-btn" id="mark-all-read-btn">
            อ่านทั้งหมด
          </button>
        </div>

        <div class="notif-tabs" id="notif-tabs">
          <button type="button" class="notif-tab active" data-filter="all">ทั้งหมด</button>
          <button type="button" class="notif-tab" data-filter="unread">ยังไม่อ่าน</button>
        </div>

        <div class="notif-list" id="notif-list"></div>

        <div class="notif-footer">
          <button type="button" class="notif-text-btn muted" id="clear-notifs-btn">
            ล้างการแจ้งเตือน
          </button>
        </div>
      `;
      notifWrapper.appendChild(notifDropdown);
    }

    return {
      notifWrapper,
      notifBtn,
      notifDot,
      notifDropdown,
      notifUnreadPill: notifDropdown.querySelector("#notif-unread-pill"),
      notifTabs: notifDropdown.querySelector("#notif-tabs"),
      notifList: notifDropdown.querySelector("#notif-list"),
      markAllReadBtn: notifDropdown.querySelector("#mark-all-read-btn"),
      clearNotifsBtn: notifDropdown.querySelector("#clear-notifs-btn")
    };
  }

  document.addEventListener("DOMContentLoaded", () => {
    const ui = setupDOM();
    if (!ui) return;

    let currentFilter = "all"; // 'all' | 'unread'
    let notifications = [];

    function saveCache(items) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      } catch (_) {}
    }

    function loadCache() {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) {}
      return [];
    }

    async function fetchNotificationsFromDB() {
      try {
        const res = await fetch("/notifications", { credentials: "include" });
        if (res.status === 401) {
          notifications = [];
          renderNotifications();
          return;
        }
        const data = await res.json();
        if (res.ok && data.access) {
          const rows = Array.isArray(data.notifications) ? data.notifications : [];
          notifications = rows.map(mapDbNotification);
          saveCache(notifications);
          renderNotifications();
        }
      } catch (err) {
        console.error("โหลดการแจ้งเตือนจากฐานข้อมูลไม่สำเร็จ:", err);
        if (notifications.length === 0) {
          notifications = loadCache();
          renderNotifications();
        }
      }
    }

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

    function renderNotifications() {
      const unreadCount = notifications.filter((n) => !n.read).length;

      ui.notifDot.classList.toggle("hidden", unreadCount === 0);
      ui.notifUnreadPill.textContent = unreadCount;

      const visibleItems =
        currentFilter === "unread"
          ? notifications.filter((n) => !n.read)
          : notifications;

      if (visibleItems.length === 0) {
        ui.notifList.innerHTML = `
          <div class="notif-empty">
            ${currentFilter === "unread" ? "ไม่มีการแจ้งเตือนที่ยังไม่อ่าน" : "ยังไม่มีการแจ้งเตือนในขณะนี้"}
          </div>
        `;
        return;
      }

      ui.notifList.innerHTML = visibleItems
        .map(
          (item) => `
          <div class="notif-item ${item.read ? "" : "unread"}" data-notif-id="${escapeHTML(item.id)}">
            <div class="notif-type-badge">${escapeHTML(item.icon || "🔔")}</div>
            <div class="notif-content">
              <p class="notif-msg">
                <strong>${escapeHTML(item.actor)}</strong> ${escapeHTML(item.text)}
              </p>
              <span class="notif-time">${escapeHTML(item.time)}</span>
            </div>
            <div class="notif-item-actions">
              ${item.read ? "" : `<span class="notif-unread-indicator" title="ยังไม่อ่าน"></span>`}
              <button type="button" class="notif-delete-btn" data-delete-id="${escapeHTML(item.id)}" aria-label="Delete notification">✕</button>
            </div>
          </div>
        `
        )
        .join("");
    }

    // เปิด / ปิด Dropdown และดึงข้อมูลล่าสุดจากฐานข้อมูล
    ui.notifBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const isHidden = ui.notifDropdown.classList.toggle("hidden");
      ui.notifBtn.setAttribute("aria-expanded", String(!isHidden));
      if (!isHidden) {
        await fetchNotificationsFromDB();
      }
    });

    // สลับแท็บ ทั้งหมด / ยังไม่อ่าน
    ui.notifTabs.addEventListener("click", (e) => {
      const tab = e.target.closest(".notif-tab");
      if (!tab) return;
      currentFilter = tab.dataset.filter;
      ui.notifTabs.querySelectorAll(".notif-tab").forEach((t) => {
        t.classList.toggle("active", t === tab);
      });
      renderNotifications();
    });

    // กดอ่านรายรายการ หรือกดปุ่มลบ (✕) บนหน้าจอ
    ui.notifList.addEventListener("click", (e) => {
      const deleteBtn = e.target.closest("[data-delete-id]");
      if (deleteBtn) {
        e.stopPropagation();
        const delId = deleteBtn.dataset.deleteId;
        notifications = notifications.filter((n) => n.id !== delId);
        saveCache(notifications);
        renderNotifications();
        return;
      }

      const row = e.target.closest(".notif-item[data-notif-id]");
      if (!row) return;

      const targetId = row.dataset.notifId;
      const targetItem = notifications.find((n) => n.id === targetId);
      if (!targetItem) return;

      targetItem.read = true;
      saveCache(notifications);
      renderNotifications();

      if (targetItem.link) {
        window.location.href = normalizeLink(targetItem.link);
      }
    });

    // กดอ่านทั้งหมด (PATCH /notifications/read-all)
    ui.markAllReadBtn.addEventListener("click", async () => {
      try {
        const res = await fetch("/notifications/read-all", {
          method: "PATCH",
          credentials: "include"
        });
        const data = await res.json();
        if (res.ok && data.access) {
          notifications = notifications.map((n) => ({ ...n, read: true }));
          saveCache(notifications);
          renderNotifications();
        }
      } catch (err) {
        console.error("อัปเดตอ่านทั้งหมดไม่สำเร็จ:", err);
      }
    });

    // ล้างการแจ้งเตือนทั้งหมด (DELETE /notifications)
    ui.clearNotifsBtn.addEventListener("click", async () => {
      try {
        const res = await fetch("/notifications", {
          method: "DELETE",
          credentials: "include"
        });
        const data = await res.json();
        if (res.ok && data.access) {
          notifications = [];
          saveCache(notifications);
          renderNotifications();
        }
      } catch (err) {
        console.error("ล้างการแจ้งเตือนไม่สำเร็จ:", err);
      }
    });

    // ปิด Dropdown เมื่อคลิกข้างนอกหรือกด Esc
    document.addEventListener("click", (e) => {
      if (!ui.notifWrapper.contains(e.target)) {
        ui.notifDropdown.classList.add("hidden");
        ui.notifBtn.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        ui.notifDropdown.classList.add("hidden");
        ui.notifBtn.setAttribute("aria-expanded", "false");
      }
    });

    // ซิงก์สถานะอัตโนมัติเมื่อมีการอัปเดตผ่าน localStorage จากแท็บอื่น
    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY) {
        notifications = loadCache();
        renderNotifications();
      }
    });

    // เปิดฟังก์ชันให้หน้าอื่นเรียกสร้างแจ้งเตือนบนหน้าจอได้
    function pushNotification({ icon = "🔔", actor = "ModGym", text = "", link = "" }) {
      const newItem = {
        id: "local-" + Date.now(),
        icon,
        actor,
        text,
        time: "เมื่อสักครู่",
        link: normalizeLink(link),
        read: false
      };
      notifications.unshift(newItem);
      saveCache(notifications);
      renderNotifications();
    }

    window.ModGymNotif = { add: pushNotification };

    // เชื่อมเหตุการณ์อัตโนมัติในหน้า Feed (ถ้ามีฟอร์มโพสต์)
    const createPostForm = document.getElementById("create-post-form");
    const postInput = document.getElementById("post-input");
    if (createPostForm && postInput) {
      createPostForm.addEventListener("submit", () => {
        if (!postInput.value.trim()) return;
        pushNotification({
          icon: "✅",
          actor: "You",
          text: "เผยแพร่โพสต์ใหม่บน Feed เรียบร้อยแล้ว",
          link: "/_page/homepage.html"
        });
      });
    }

    fetchNotificationsFromDB();
    setInterval(() => {
      if (!document.hidden) {
        fetchNotificationsFromDB();
      }
    }, POLL_INTERVAL_MS);
  });
})();