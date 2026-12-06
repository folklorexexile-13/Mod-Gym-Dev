// ==================== Global Variables ====================
let currentProfileData = {};
let currentAvatarBase64 = "";
let calCurrentDate = new Date(); // เก็บเดือน/ปี สำหรับระบบปฏิทิน
let loggedInUserId = null; // เก็บไอดีผู้ใช้

const DEFAULT_AVATAR = "/images/Profile.jpg";

function normalizeAvatarUrl(url) {
  if (!url || typeof url !== "string") return DEFAULT_AVATAR;
  let clean = url.trim();
  if (!clean) return DEFAULT_AVATAR;
  if (clean.startsWith("/public/")) {
    clean = clean.replace(/^\/public/, "");
  }
  return clean;
}

// ==================== เมื่อโหลดหน้าเว็บเสร็จ ====================
document.addEventListener("DOMContentLoaded", async () => {
  if (typeof lucide !== "undefined") lucide.createIcons();

  const isAuth = await checkAuthSession();
  if (!isAuth) return;

  await loadProfileData();
  await loadLatestWorkoutNote();
  
  updateTopbarAvatar();
  await syncProfileDashboard(); // โหลดสถิติ, โพสต์ตัวเอง และปฏิทิน

  loadFriendsList();
  initEditModal();
});

// ==========================================================
// ==================== 1. เช็ก Session =====================
// ==========================================================
async function checkAuthSession() {
  try {
    const res = await fetch("/session", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok || !data.access) {
      window.location.href = "/_page/loginpage.html";
      return false;
    }
    loggedInUserId = data.user.user_id;
    return true;
  } catch (err) {
    window.location.href = "/_page/loginpage.html";
    return false;
  }
}

// ==========================================================
// ==================== 2. โหลดข้อมูลมาแสดง ====================
// ==========================================================
async function loadProfileData() {
  try {
    const response = await fetch("/profile", { cache: "no-store" });
    const data = await response.json();

    if (response.ok && data.access) {
      const dbUser = data.user;

      const localData = JSON.parse(
        localStorage.getItem("modgym_extra_profile")
      ) || {
        weight: "80",
        height: "175",
        avatar: DEFAULT_AVATAR,
        lastUpdate: "Nov 10, 2026",
      };

      currentProfileData = {
        displayName: dbUser.username,
        nameTag: dbUser.name_tag || `@${dbUser.username.toLowerCase().replace(/\s+/g, "")}`,
        location: dbUser.location || dbUser.bio || "Bangkok, TH",
        weight: localData.weight,
        height: localData.height,
        avatar: normalizeAvatarUrl(dbUser.avatar_url || localData.avatar),
        lastUpdate: localData.lastUpdate,
      };

      const elName = document.getElementById("profileDisplayName");
      const elTag = document.getElementById("profileNameTag");
      const elLocation = document.getElementById("profileLocation");
      const elAvatar = document.getElementById("profileAvatar");

      if (elName) elName.innerText = currentProfileData.displayName;
      if (elTag) elTag.innerText = currentProfileData.nameTag;
      if (elLocation) elLocation.innerText = currentProfileData.location;
      if (elAvatar) elAvatar.src = currentProfileData.avatar;
    }
  } catch (e) {
    console.error("โหลดข้อมูลโปรไฟล์ล้มเหลว:", e);
  }
}

async function loadLatestWorkoutNote() {
  try {
    const res = await fetch("/workout-notes", { cache: "no-store" });
    const data = await res.json();

    const noteWidgetCards = document.querySelectorAll(".profile-widget-card");
    let noteContainer = null;
    noteWidgetCards.forEach((card) => {
      if (card.innerHTML.includes("Workout Note")) {
        noteContainer = card;
      }
    });

    if (!noteContainer) return;

    if (res.ok && data.access && data.notes.length > 0) {
      const latestNote = data.notes[0];
      const [year, month, day] = latestNote.note_date.split("T")[0].split("-");
      const dateObj = new Date(year, month - 1, day);
      const dateStr = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      const formattedDesc = escapeHTML(latestNote.content).replace(/\n/g, "<br>");

      noteContainer.innerHTML = `
                <div class="widget-header">
                    <h3 class="widget-title"><span class="text-accent">📋</span> Workout Note</h3>
                    <a href="../_page/workoutnote.html" class="btn-outline-small" style="text-decoration: none;">View All</a>
                </div>
                <div class="note-card-mini">
                    <div class="note-header-mini" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                        <span class="text-muted" style="font-size: 0.85rem;">📅 ${dateStr}</span>
                        ${latestNote.is_pinned ? '<span class="text-accent" style="font-size: 0.8rem;">📌 Pinned</span>' : '<span class="text-muted" style="font-size: 0.85rem;">' + escapeHTML(latestNote.category) + "</span>"}
                    </div>
                    <h4 style="margin: 0 0 0.25rem 0;">${escapeHTML(latestNote.title)}</h4>
                    <p class="text-muted" style="margin: 0; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;">
                        ${formattedDesc}
                    </p>
                </div>
            `;
    }
  } catch (err) {
    console.error("โหลด Workout Note ล่าสุดล้มเหลว:", err);
  }
}

function escapeHTML(str) {
  if (!str) return "";
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(str).replace(/[&<>"']/g, (ch) => map[ch]);
}

// ==========================================================
// ==================== 3. ระบบ Workout Calendar และ สถิติ ====
// ==========================================================
let dbWorkoutDates = new Set(); // ตัวแปรเก็บวันที่ๆ ดึงจากฐานข้อมูล

function toLocalISODate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// คำนวณและเปลี่ยนตัวเลขสถิติทันที (Local Calculation)
function refreshStatsUI() {
  const storageKey = `modgym_checked_days_${loggedInUserId}`;
  const clickedDays = JSON.parse(localStorage.getItem(storageKey) || "[]");
  
  const allDates = new Set(dbWorkoutDates);
  clickedDays.forEach((d) => allDates.add(d));

  // อัปเดต Total Workouts
  const totalEl = document.getElementById("stat-total-workouts");
  if (totalEl) totalEl.textContent = allDates.size;

  // อัปเดต Current Streak
  let streak = 0;
  const cursor = new Date();
  const todayStr = toLocalISODate(cursor);
  
  cursor.setDate(cursor.getDate() - 1);
  const yesterdayStr = toLocalISODate(cursor);

  if (allDates.has(todayStr) || allDates.has(yesterdayStr)) {
    const checkDate = new Date();
    if (!allDates.has(todayStr)) {
      checkDate.setDate(checkDate.getDate() - 1);
    }
    while (allDates.has(toLocalISODate(checkDate))) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    }
  }

  const streakEl = document.getElementById("stat-streak");
  if (streakEl) streakEl.textContent = streak;
}

async function renderCalendar() {
  const year = calCurrentDate.getFullYear();
  const month = calCurrentDate.getMonth();
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthYearLabel = document.getElementById("cal-month-year");
  if (monthYearLabel) monthYearLabel.innerText = `${monthNames[month]} ${year}`;

  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const storageKey = `modgym_checked_days_${loggedInUserId}`;
  const localActive = JSON.parse(localStorage.getItem(storageKey) || "[]");
  const allActiveDates = new Set([...localActive, ...dbWorkoutDates]);

  const grid = document.getElementById("calendar-grid");
  if (!grid) return;
  grid.innerHTML = "";

  for (let i = 0; i < firstDayIndex; i++) {
    grid.innerHTML += `<div class="cal-day empty"></div>`;
  }

  for (let i = 1; i <= daysInMonth; i++) {
    const dateString = `${year}-${String(month + 1).padStart(2, "0")}-${String(i).padStart(2, "0")}`;
    const isActive = allActiveDates.has(dateString) ? "active" : "";
    grid.innerHTML += `<div class="cal-day ${isActive}" onclick="toggleWorkoutDate('${dateString}')" data-date="${dateString}">${i}</div>`;
  }
}

function changeMonth(step) {
  calCurrentDate.setMonth(calCurrentDate.getMonth() + step);
  renderCalendar();
}

async function toggleWorkoutDate(dateString) {
  if (!loggedInUserId) return;

  const storageKey = `modgym_checked_days_${loggedInUserId}`;
  const saved = new Set(JSON.parse(localStorage.getItem(storageKey) || "[]"));

  if (saved.has(dateString)) {
    saved.delete(dateString);
  } else {
    saved.add(dateString);
  }
  localStorage.setItem(storageKey, JSON.stringify([...saved]));

  // สลับสีในปฏิทินทันที
  const clickedCell = document.querySelector(`.cal-day[data-date="${dateString}"]`);
  if (clickedCell) {
    clickedCell.classList.toggle("active");
  }

  // คำนวณและโชว์ตัวเลขสถิติใหม่ทันที
  refreshStatsUI();
}

async function syncProfileDashboard() {
  await Promise.all([
    updateWorkoutStats(),
    updateFriendsStat(),
    updateMyPostsStatAndFeed(),
  ]);
}

async function updateWorkoutStats() {
  try {
    const res = await fetch("/workout-notes", { cache: "no-store" });
    const data = await res.json();
    if (res.ok && data.access && Array.isArray(data.notes)) {
      data.notes.forEach((n) => {
        if (n.note_date) dbWorkoutDates.add(n.note_date.split("T")[0]);
      });
    }
  } catch (err) {
    console.error("โหลดข้อมูลวันที่ออกกำลังกายล้มเหลว:", err);
  }
  
  renderCalendar();
  refreshStatsUI();
}

async function updateFriendsStat() {
  try {
    const res = await fetch("/friends", { cache: "no-store" });
    const data = await res.json();
    const friendsEl = document.getElementById("stat-friends");
    if (res.ok && data.access && Array.isArray(data.friends) && friendsEl) {
      friendsEl.textContent = data.friends.length;
    }
  } catch (err) {}
}

async function updateMyPostsStatAndFeed() {
  try {
    const res = await fetch("/posts", { cache: "no-store" });
    if (!res.ok) return;

    const data = await res.json();
    const allPosts = Array.isArray(data) ? data : data.posts || [];
    const myPosts = allPosts.filter((p) => Number(p.user_id) === Number(loggedInUserId));

    const postsEl = document.getElementById("stat-posts");
    if (postsEl) postsEl.textContent = myPosts.length;

    const myPostsContainer = document.getElementById("profile-posts-container");
    if (!myPostsContainer) return;

    if (myPosts.length === 0) {
      myPostsContainer.innerHTML = `<div class="card post-card" style="text-align:center; color: var(--text-muted);">ยังไม่มีโพสต์ของคุณ</div>`;
      return;
    }

    const avatar = currentProfileData.avatar || DEFAULT_AVATAR;
    myPostsContainer.innerHTML = myPosts
      .map(
        (post) => `
        <article class="card post-card">
          <div class="post-header">
            <img src="${avatar}" onerror="this.onerror=null; this.src='${DEFAULT_AVATAR}';" alt="${escapeHTML(post.username)}" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover; background-color: var(--bg-card);">
            <div class="post-author-info">
              <span class="post-author-name">${escapeHTML(post.username || "Member")}</span>
              <span class="post-meta">${escapeHTML(post.name_tag || "")} • ${new Date(post.created_at).toLocaleString("th-TH")}</span>
            </div>
          </div>
          <p class="post-content">${escapeHTML(post.content || "")}</p>
          ${post.media_url ? `<img src="${post.media_url}" class="post-media" alt="Post media" />` : ""}
        </article>
      `
      )
      .join("");
  } catch (err) {
    console.error("โหลดโพสต์ของผู้ใช้ไม่สำเร็จ:", err);
  }
}

// ==========================================================
// ==================== 4. ระบบ Edit Profile ================
// ==========================================================
function initEditModal() {
  const inputName = document.getElementById("edit-display-name");
  const inputTag = document.getElementById("edit-name-tag");

  if (inputName) inputName.addEventListener("input", updatePreview);
  if (inputTag) inputTag.addEventListener("input", updatePreview);

  const avatarInput = document.getElementById("avatarFileInput");
  if (avatarInput) {
    avatarInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        currentAvatarBase64 = event.target.result;
        const prevAvatar = document.getElementById("preview-img");
        if (prevAvatar) prevAvatar.src = currentAvatarBase64;
      };
      reader.readAsDataURL(file);
    });
  }

  const modal = document.getElementById("edit-profile-modal");
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeEditModal();
    });
  }
}

function openEditModal() {
  const modal = document.getElementById("edit-profile-modal");
  if (!modal) return;

  currentAvatarBase64 = currentProfileData.avatar;

  const inputName = document.getElementById("edit-display-name");
  const inputTag = document.getElementById("edit-name-tag");
  const inputLoc = document.getElementById("edit-location");
  const prevAvatar = document.getElementById("preview-img");

  if (inputName) inputName.value = currentProfileData.displayName || "";
  if (inputTag) inputTag.value = currentProfileData.nameTag || "";
  if (inputLoc) inputLoc.value = currentProfileData.location || "";
  if (prevAvatar) prevAvatar.src = currentProfileData.avatar;

  const lastUpdateLabel = document.querySelector(".last-update");
  if (lastUpdateLabel && currentProfileData.lastUpdate) {
    lastUpdateLabel.innerText = `Last update : ${currentProfileData.lastUpdate}`;
  }

  updatePreview();
  modal.classList.remove("hidden");
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function closeEditModal() {
  const modal = document.getElementById("edit-profile-modal");
  if (modal) modal.classList.add("hidden");
}

function updatePreview() {
  const inputName = document.getElementById("edit-display-name");
  const inputTag = document.getElementById("edit-name-tag");
  const prevName = document.getElementById("preview-name");
  const prevTag = document.getElementById("preview-tag");

  if (inputName && prevName) {
    prevName.innerText = inputName.value.trim() || "Name";
  }

  if (inputTag && prevTag) {
    let tagVal = inputTag.value.trim();
    if (tagVal && !tagVal.startsWith("@")) tagVal = "@" + tagVal;
    prevTag.innerText = tagVal || "@tag";
  }
}

async function saveProfile() {
  const newName = document.getElementById("edit-display-name").value.trim();
  let newTag = document.getElementById("edit-name-tag").value.trim();
  const newLocation = document.getElementById("edit-location").value.trim();

  if (newTag && !newTag.startsWith("@")) newTag = "@" + newTag;

  if (!newName) {
    alert("กรุณากรอก Display Name");
    return;
  }

  try {
    const res = await fetch("/profile/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: newName,
        name_tag: newTag,
        location: newLocation,
        avatar_url: currentAvatarBase64,
      }),
    });

    const data = await res.json();
    if (data.access) {
      const today = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      const extraData = {
        weight: currentProfileData.weight || "80",
        height: currentProfileData.height || "175",
        avatar: normalizeAvatarUrl(currentAvatarBase64),
        lastUpdate: today,
      };
      localStorage.setItem("modgym_extra_profile", JSON.stringify(extraData));

      closeEditModal();
      window.location.reload();
    } else {
      alert(data.message || "เกิดข้อผิดพลาดในการอัปเดต");
    }
  } catch (err) {
    console.error("Error updating profile:", err);
    alert("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
  }
}

// ==========================================================
// ==================== 5. อัปเดตรูปมุมขวา ====================
// ==========================================================
function updateTopbarAvatar() {
  const localData = JSON.parse(localStorage.getItem("modgym_extra_profile"));
  const avatarUrl = localData && localData.avatar ? normalizeAvatarUrl(localData.avatar) : DEFAULT_AVATAR;

  const elTopbarAvatar = document.getElementById("topbarAvatar");
  if (elTopbarAvatar) {
    elTopbarAvatar.src = avatarUrl;
  }
}

// ==========================================================
// ==================== 6. โหลดรายชื่อเพื่อนฝั่งขวา =================
// ==========================================================
async function loadFriendsList() {
  const container = document.getElementById("friendsListContainer");
  if (!container) return;

  try {
    const response = await fetch("/friends", { cache: "no-store" });
    const data = await response.json();

    if (response.ok && data.access) {
      container.innerHTML = "";

      if (!data.friends || data.friends.length === 0) {
        container.innerHTML = '<p class="text-muted" style="font-size: 13px;">คุณยังไม่มีเพื่อนในระบบ</p>';
        return;
      }

      data.friends.forEach((friend) => {
        const avatar = normalizeAvatarUrl(friend.avatar_url);
        const timeAgo = timeSince(new Date(friend.last_active_at));

        container.innerHTML += `
          <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px; cursor: pointer;">
            <img src="${avatar}" onerror="this.onerror=null; this.src='${DEFAULT_AVATAR}';" alt="${escapeHTML(friend.username)}" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover; background-color: var(--theme-bg-card);">
            <div style="display: flex; flex-direction: column;">
              <span class="friend-name" style="font-weight: bold; font-size: 14px; color: inherit;">${escapeHTML(friend.username)}</span>
              <span class="text-muted" style="font-size: 11px;">ใช้งานล่าสุดเมื่อ ${timeAgo}</span>
            </div>
          </div>
        `;
      });
    } else {
      container.innerHTML = '<p class="text-muted" style="font-size: 13px;">ไม่สามารถโหลดข้อมูลเพื่อนได้</p>';
    }
  } catch (err) {
    console.error("Error loading friends:", err);
    container.innerHTML = '<p class="text-muted" style="font-size: 13px;">เกิดข้อผิดพลาดในการโหลดข้อมูล</p>';
  }
}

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