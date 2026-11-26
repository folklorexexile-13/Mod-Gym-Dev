/* ==================== SHARED NOTIFICATION SYSTEM (ALL PAGES) ==================== */
(function initModGymNotifications() {
  const STORAGE_KEY = "modgym_notifications_v1";

  const defaultNotifications = [
    {
      id: "notif-1",
      icon: "💬",
      actor: "CEO Mamypoko",
      text: "ส่งข้อความใหม่: \"มาเล่นที่บางมดไหมครับ\"",
      time: "2 นาทีที่แล้ว",
      link: "/public/_page/chat.html",
      read: false
    },
    {
      id: "notif-2",
      icon: "🔥",
      actor: "folklorexexile",
      text: "ถูกใจโพสต์สรุปตารางฝึกของคุณ",
      time: "18 นาทีที่แล้ว",
      link: "/public/_page/homepage.html",
      read: false
    },
    {
      id: "notif-3",
      icon: "🏋️",
      actor: "CHIHUAHUA",
      text: "ชวนคุณเล่นเวทที่ยิมแถวสวนธนเย็นนี้",
      time: "1 ชั่วโมงที่แล้ว",
      link: "/public/_page/gym-map.html",
      read: false
    },
    {
      id: "notif-4",
      icon: "📋",
      actor: "Workout Reminder",
      text: "ถึงเวลาบันทึกโน้ตสำหรับรอบฝึก Leg Day แล้ว",
      time: "เมื่อวาน",
      link: "/public/_page/workoutnote.html",
      read: true
    }
  ];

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
    let notifications = loadNotifications();

    function loadNotifications() {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (err) {
        console.error("Failed to load notifications:", err);
      }
      return [...defaultNotifications];
    }

    function saveNotifications() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notifications));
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

    // เปิด / ปิด Dropdown
    ui.notifBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const isHidden = ui.notifDropdown.classList.toggle("hidden");
      ui.notifBtn.setAttribute("aria-expanded", String(!isHidden));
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

    // กดอ่านรายรายการ หรือกดปุ่มลบ (✕)
    ui.notifList.addEventListener("click", (e) => {
      const deleteBtn = e.target.closest("[data-delete-id]");
      if (deleteBtn) {
        e.stopPropagation();
        const delId = deleteBtn.dataset.deleteId;
        notifications = notifications.filter((n) => n.id !== delId);
        saveNotifications();
        renderNotifications();
        return;
      }

      const row = e.target.closest(".notif-item[data-notif-id]");
      if (!row) return;

      const targetId = row.dataset.notifId;
      const targetItem = notifications.find((n) => n.id === targetId);
      if (!targetItem) return;

      targetItem.read = true;
      saveNotifications();
      renderNotifications();

      if (targetItem.link) {
        window.location.href = targetItem.link;
      }
    });

    // กดอ่านทั้งหมด
    ui.markAllReadBtn.addEventListener("click", () => {
      notifications = notifications.map((n) => ({ ...n, read: true }));
      saveNotifications();
      renderNotifications();
    });

    // ล้างการแจ้งเตือนทั้งหมด
    ui.clearNotifsBtn.addEventListener("click", () => {
      notifications = [];
      saveNotifications();
      renderNotifications();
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

    // ซิงก์สถานะอัตโนมัติเมื่อมีการอ่าน/เพิ่มแจ้งเตือนจากหน้าหรือแท็บอื่น
    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY) {
        notifications = loadNotifications();
        renderNotifications();
      }
    });

    // เปิดฟังก์ชันให้หน้าอื่นเรียกสร้างแจ้งเตือนได้ (เช่น โพสต์ใหม่, บันทึกโน้ต, ส่งข้อความ)
    function pushNotification({ icon = "🔔", actor = "ModGym", text = "", link = "" }) {
      const newItem = {
        id: "notif-" + Date.now(),
        icon,
        actor,
        text,
        time: "เมื่อสักครู่",
        link,
        read: false
      };
      notifications.unshift(newItem);
      saveNotifications();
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
          link: "/public/_page/homepage.html"
        });
      });
    }

    renderNotifications();
  });
})();