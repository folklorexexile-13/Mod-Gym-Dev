// เก็บข้อมูลผู้ใช้ที่ล็อกอินอยู่จริง (ดึงจาก /session)
let currentUser = {
  user_id: null,
  username: "Member",
  nametag: "@member",
  avatar: "/images/Profile.jpg",
};

let postsState = [];
let draftPhotoUrl = null;
let draftGymTag = "";
let draftRoutine = "";

const DEFAULT_AVATAR = "/images/Profile.jpg";

// ==================== DOM ELEMENTS ====================
const feedContainer = document.getElementById("feed-container");
const searchInput = document.getElementById("search-input");
const createPostForm = document.getElementById("create-post-form");
const postInput = document.getElementById("post-input");
const photoUpload = document.getElementById("photo-upload");
const tagGymBtn = document.getElementById("tag-gym-btn");
const routineBtn = document.getElementById("routine-btn");
const postPreviewArea = document.getElementById("post-preview-area");
const logoutBtn = document.getElementById("logout-btn");

function normalizeAvatarUrl(url) {
  if (!url || typeof url !== "string") return DEFAULT_AVATAR;
  let clean = url.trim();
  if (!clean) return DEFAULT_AVATAR;
  if (clean.startsWith("/public/")) {
    clean = clean.replace(/^\/public/, "");
  }
  if (clean === "/images/Profile.png") {
    clean = DEFAULT_AVATAR;
  }
  return clean;
}

// ==================== TOPBAR & CREATE POST AVATAR ====================
function applyAvatarToUI(avatarUrl) {
  const finalUrl = normalizeAvatarUrl(avatarUrl);
  currentUser.avatar = finalUrl;

  const elTopbarAvatar = document.getElementById("topbarAvatar");
  if (elTopbarAvatar) {
    elTopbarAvatar.src = finalUrl;
    elTopbarAvatar.onerror = () => {
      elTopbarAvatar.onerror = null;
      elTopbarAvatar.src = DEFAULT_AVATAR;
    };
  }

  const elCreatePostAvatar = document.getElementById("createPostAvatar");
  if (elCreatePostAvatar) {
    elCreatePostAvatar.src = finalUrl;
    elCreatePostAvatar.onerror = () => {
      elCreatePostAvatar.onerror = null;
      elCreatePostAvatar.src = DEFAULT_AVATAR;
    };
  }
}

function updateTopbarAvatar() {
  try {
    const localData = JSON.parse(localStorage.getItem("modgym_extra_profile") || "null");
    const avatarUrl = localData && localData.avatar ? localData.avatar : DEFAULT_AVATAR;
    applyAvatarToUI(avatarUrl);
  } catch {
    applyAvatarToUI(DEFAULT_AVATAR);
  }
}

// ==================== SESSION & AUTH ====================
async function checkAuthSession() {
  try {
    const res = await fetch("/session", { cache: "no-store" });
    const data = await res.json();

    if (!res.ok || !data.access) {
      window.location.href = "/_page/loginpage.html";
      return false;
    }

    currentUser = {
      user_id: data.user.user_id,
      username: data.user.username,
      nametag: `@${data.user.username.toLowerCase().replace(/\s+/g, "")}`,
      avatar: currentUser.avatar,
    };

    const headerUsername = document.getElementById("header-username");
    if (headerUsername) {
      headerUsername.textContent = currentUser.username;
    }

    // ซิงก์รูปโปรไฟล์และ name_tag ล่าสุดจากฐานข้อมูล
    try {
      const profileRes = await fetch("/profile", { cache: "no-store" });
      const profileData = await profileRes.json();
      if (profileRes.ok && profileData.access && profileData.user) {
        if (profileData.user.name_tag) {
          currentUser.nametag = profileData.user.name_tag;
        }
        if (profileData.user.avatar_url) {
          const cleanAvatar = normalizeAvatarUrl(profileData.user.avatar_url);
          applyAvatarToUI(cleanAvatar);

          const existingLocal = JSON.parse(localStorage.getItem("modgym_extra_profile") || "{}");
          localStorage.setItem(
            "modgym_extra_profile",
            JSON.stringify({ ...existingLocal, avatar: cleanAvatar })
          );
        }
      }
    } catch (profileErr) {
      console.error("ซิงก์ข้อมูลโปรไฟล์ไม่สำเร็จ:", profileErr);
    }

    return true;
  } catch (err) {
    console.error("ตรวจสอบ Session ไม่สำเร็จ:", err);
    window.location.href = "/_page/loginpage.html";
    return false;
  }
}

// ==================== RENDER FUNCTIONS ====================
function renderPosts(posts) {
  if (!feedContainer) return;
  if (posts.length === 0) {
    feedContainer.innerHTML = `
      <div class="card post-card" style="text-align:center; color: var(--text-muted);">
        ยังไม่มีโพสต์ในขณะนี้ ลองโพสต์ข้อความแรกของคุณดูสิ!
      </div>`;
    return;
  }

  feedContainer.innerHTML = posts
    .map((post) => {
      const tagsHTML =
        post.tagGym || post.routine
          ? `<div class="post-tags">
              ${post.tagGym ? `<span class="post-tag-pill">📍 ${escapeHTML(post.tagGym)}</span>` : ""}
              ${post.routine ? `<span class="post-tag-pill">🏋️ ${escapeHTML(post.routine)}</span>` : ""}
            </div>`
          : "";

      const imageHTML = post.image
        ? `<img src="${post.image}" alt="Post media" class="post-media" />`
        : "";

      const commentsHTML = post.comments
        .map(
          (c) => `
          <div class="comment-item">
            <span class="comment-author">${escapeHTML(c.author)}:</span>
            <span>${escapeHTML(c.text)}</span>
          </div>
        `
        )
        .join("");

      let userAvatar =
        post.avatar_url && post.avatar_url.trim() !== ""
          ? normalizeAvatarUrl(post.avatar_url)
          : "";

      if ((!userAvatar || userAvatar === DEFAULT_AVATAR) && post.userId === currentUser.user_id) {
        userAvatar = currentUser.avatar;
      }
      if (!userAvatar) {
        userAvatar = DEFAULT_AVATAR;
      }

      return `
        <article class="card post-card" data-post-id="${post.id}">
          <div class="post-header">
            <img
              src="${userAvatar}"
              onerror="this.onerror=null; this.src='${DEFAULT_AVATAR}';"
              alt="${escapeHTML(post.authorName)}"
              style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover; background-color: var(--bg-card); flex-shrink: 0;"
            />
            <div class="post-author-info">
              <span class="post-author-name">${escapeHTML(post.authorName)}</span>
              <span class="post-meta">${escapeHTML(post.nametag)} • ${escapeHTML(post.timeAgo)}</span>
            </div>
          </div>
          <p class="post-content">${escapeHTML(post.content)}</p>
          ${tagsHTML}
          ${imageHTML}
          <hr class="divider" />
          <div class="engagement-bar">
            <button type="button" class="engage-btn btn-like ${post.isLiked ? "liked" : ""}" data-id="${post.id}">
              <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
              <span>${post.likes}</span>
            </button>
            <button type="button" class="engage-btn btn-toggle-comment" data-id="${post.id}">
              <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <span>${post.comments.length}</span>
            </button>
          </div>
          <div class="comments-container">
            ${commentsHTML}
            <form class="comment-form hidden" data-id="${post.id}">
              <input type="text" class="comment-input" placeholder="เขียนความคิดเห็น..." />
              <button type="submit" class="btn-comment-send">ส่ง</button>
              <button type="button" class="btn-comment-cancel">ยกเลิก</button>
            </form>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderDraftPreview() {
  if (!postPreviewArea) return;
  const chips = [];
  if (draftGymTag) chips.push(`<span class="preview-chip">📍 ${escapeHTML(draftGymTag)}</span>`);
  if (draftRoutine) chips.push(`<span class="preview-chip">🏋️ ${escapeHTML(draftRoutine)}</span>`);
  if (draftPhotoUrl) chips.push(`<img src="${draftPhotoUrl}" class="preview-image" alt="Preview" />`);

  if (chips.length > 0) {
    postPreviewArea.innerHTML = chips.join("");
    postPreviewArea.classList.remove("hidden");
  } else {
    postPreviewArea.innerHTML = "";
    postPreviewArea.classList.add("hidden");
  }
}

// ==================== API HOOKS (เชื่อมต่อ Node.js พร้อมโหลดซ้ำอัตโนมัติ) ====================
async function loadPosts(retries = 3) {
  if (feedContainer && postsState.length === 0) {
    feedContainer.innerHTML = `
      <div class="card post-card" style="text-align:center; color: var(--text-muted);">
        กำลังโหลดโพสต์...
      </div>`;
  }

  try {
    const res = await fetch("/posts", { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const rawPosts = Array.isArray(data) ? data : data.posts || [];

    postsState = rawPosts.map((p) => ({
      id: Number(p.post_id),
      userId: Number(p.user_id),
      authorName: p.username || "Member",
      nametag: p.name_tag || `@${(p.username || "member").toLowerCase().replace(/\s+/g, "")}`,
      avatar_url: p.avatar_url || "",
      timeAgo: new Date(p.created_at).toLocaleString("th-TH"),
      content: p.content || "",
      image: p.media_url || null,
      tagGym: p.tag_gym || "",
      routine: p.routine || "",
      likes: Number(p.likes_count) || 0,
      isLiked: Boolean(p.is_liked),
      comments: Array.isArray(p.comments) ? p.comments : [],
    }));
    renderPosts(getFilteredPosts());
  } catch (err) {
    console.error("โหลดโพสต์ไม่สำเร็จ (กำลังลองใหม่):", err);
    if (retries > 1) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      return loadPosts(retries - 1);
    }
    if (feedContainer) {
      feedContainer.innerHTML = `
        <div class="card post-card" style="text-align:center; color: var(--text-muted);">
          โหลดโพสต์ไม่สำเร็จ <button type="button" onclick="loadPosts()" class="btn-post" style="margin-left:8px;">ลองใหม่</button>
        </div>`;
    }
  }
}

async function handleCreatePost(content, gymTag, routine) {
  try {
    const res = await fetch("/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: content,
        tag_gym: gymTag,
        routine: routine,
      }),
    });

    if (res.ok) {
      await loadPosts();
    } else {
      alert("ไม่สามารถสร้างโพสต์ได้ (ตรวจสอบว่าสร้าง API /posts ใน server.js แล้วหรือยัง)");
    }
  } catch (err) {
    console.error("สร้างโพสต์ไม่สำเร็จ:", err);
  }
}

async function handleToggleLike(postId) {
  const target = postsState.find((p) => p.id === postId);
  if (!target) return;
  target.isLiked = !target.isLiked;
  target.likes += target.isLiked ? 1 : -1;
  renderPosts(getFilteredPosts());

  await fetch(`/posts/${postId}/like`, { method: "POST" }).catch(() => {});
}

async function handleAddComment(postId, text) {
  const target = postsState.find((p) => p.id === postId);
  if (!target) return;
  target.comments.push({ author: currentUser.username, text });
  renderPosts(getFilteredPosts());

  await fetch(`/posts/${postId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comment_text: text }),
  }).catch(() => {});
}

function getFilteredPosts() {
  if (!searchInput) return postsState;
  const keyword = searchInput.value.trim().toLowerCase();
  if (!keyword) return postsState;
  return postsState.filter(
    (p) =>
      p.content.toLowerCase().includes(keyword) ||
      p.authorName.toLowerCase().includes(keyword) ||
      p.tagGym.toLowerCase().includes(keyword)
  );
}

// ==================== FRIENDS LIST (ดึงจาก API จริง) ====================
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
            <img
              src="${avatar}"
              onerror="this.onerror=null; this.src='${DEFAULT_AVATAR}';"
              alt="${escapeHTML(friend.username)}"
              style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover; background-color: var(--bg-card);"
            />
            <div style="display: flex; flex-direction: column;">
              <span style="font-weight: bold; color: var(--text-color); font-size: 14px;">${escapeHTML(friend.username)}</span>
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

// ==================== EVENT LISTENERS ====================
if (searchInput) {
  searchInput.addEventListener("input", () => {
    renderPosts(getFilteredPosts());
  });
}

if (postInput) {
  postInput.addEventListener("input", () => {
    postInput.style.height = "auto";
    postInput.style.height = postInput.scrollHeight + "px";
  });
}

if (photoUpload) {
  photoUpload.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    draftPhotoUrl = URL.createObjectURL(file);
    renderDraftPreview();
  });
}

if (tagGymBtn) {
  tagGymBtn.addEventListener("click", () => {
    const gym = prompt("ระบุชื่อยิม / Gym Vibe (เช่น KMUTT Gym, Leg Day):", draftGymTag);
    if (gym !== null) {
      draftGymTag = gym.trim();
      renderDraftPreview();
    }
  });
}

if (routineBtn) {
  routineBtn.addEventListener("click", () => {
    const routine = prompt("ระบุ Routine (เช่น Push Day, Pull Day, Cardio):", draftRoutine);
    if (routine !== null) {
      draftRoutine = routine.trim();
      renderDraftPreview();
    }
  });
}

if (createPostForm) {
  createPostForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const content = postInput.value.trim();
    if (!content && !draftPhotoUrl) return;

    await handleCreatePost(content, draftGymTag, draftRoutine);

    postInput.value = "";
    postInput.style.height = "auto";
    photoUpload.value = "";
    draftPhotoUrl = null;
    draftGymTag = "";
    draftRoutine = "";
    renderDraftPreview();
  });
}

if (feedContainer) {
  feedContainer.addEventListener("click", (e) => {
    const likeBtn = e.target.closest(".btn-like");
    if (likeBtn) {
      handleToggleLike(Number(likeBtn.dataset.id));
      return;
    }

    const toggleCommentBtn = e.target.closest(".btn-toggle-comment");
    if (toggleCommentBtn) {
      const card = toggleCommentBtn.closest(".post-card");
      const form = card.querySelector(".comment-form");
      form.classList.toggle("hidden");
      if (!form.classList.contains("hidden")) {
        form.querySelector(".comment-input").focus();
      }
      return;
    }

    const cancelBtn = e.target.closest(".btn-comment-cancel");
    if (cancelBtn) {
      const form = cancelBtn.closest(".comment-form");
      form.querySelector(".comment-input").value = "";
      form.classList.add("hidden");
    }
  });

  feedContainer.addEventListener("submit", async (e) => {
    if (!e.target.classList.contains("comment-form")) return;
    e.preventDefault();
    const postId = Number(e.target.dataset.id);
    const input = e.target.querySelector(".comment-input");
    const text = input.value.trim();
    if (!text) return;

    await handleAddComment(postId, text);
    input.value = "";
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener("click", async (e) => {
    e.preventDefault();
    try {
      await fetch("/logout", { method: "POST" });
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      window.location.href = "/_page/loginpage.html";
    }
  });
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = String(str);
  return div.innerHTML;
}

// ==================== INIT ====================
document.addEventListener("DOMContentLoaded", async () => {
  updateTopbarAvatar();
  const isAuth = await checkAuthSession();
  if (isAuth) {
    await loadPosts();
    await loadFriendsList();
  }
});