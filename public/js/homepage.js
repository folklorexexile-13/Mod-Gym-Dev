// เก็บข้อมูลผู้ใช้ที่ล็อกอินอยู่จริง (ดึงจาก /session)
let currentUser = {
  user_id: null,
  username: "Member",
  nametag: "@member",
};

let postsState = [];
let friendsState = [
  { id: 2, name: "CEO Mamypoko", status: "ใช้งานล่าสุดเมื่อ 1 ปีที่แล้ว", online: false },
  { id: 3, name: "CHIHUAHUA", status: "ใช้งานล่าสุดเมื่อ 2 นาที", online: false },
];

let draftPhotoUrl = null;
let draftGymTag = "";
let draftRoutine = "";

// ==================== DOM ELEMENTS ====================
const feedContainer = document.getElementById("feed-container");
const friendsListEl = document.getElementById("friends-list");
const searchInput = document.getElementById("search-input");
const createPostForm = document.getElementById("create-post-form");
const postInput = document.getElementById("post-input");
const photoUpload = document.getElementById("photo-upload");
const tagGymBtn = document.getElementById("tag-gym-btn");
const routineBtn = document.getElementById("routine-btn");
const postPreviewArea = document.getElementById("post-preview-area");
const logoutBtn = document.getElementById("logout-btn");

// ==================== SESSION & AUTH ====================
async function checkAuthSession() {
  try {
    const res = await fetch("/session");
    const data = await res.json();

    if (!res.ok || !data.access) {
      window.location.href = "/_page/loginpage.html";
      return;
    }

    // อัปเดตข้อมูลผู้ใช้ปัจจุบันจากฐานข้อมูล
    currentUser = {
      user_id: data.user.user_id,
      username: data.user.username,
      nametag: `@${data.user.username.toLowerCase().replace(/\s+/g, "")}`,
    };

    // ถ้าในหน้า HTML มีแท็กแสดงชื่อผู้ใช้ ให้แสดงชื่อทันที
    const headerUsername = document.getElementById("header-username");
    if (headerUsername) {
      headerUsername.textContent = currentUser.username;
    }

    // โหลดข้อมูลโพสต์หลังจากยืนยันตัวตนผ่านแล้ว
    await loadPosts();
  } catch (err) {
    console.error("ตรวจสอบ Session ไม่สำเร็จ:", err);
    window.location.href = "/_page/loginpage.html";
  }
}

// ==================== RENDER FUNCTIONS ====================
function renderFriends(friends) {
  if (!friendsListEl) return;
  friendsListEl.innerHTML = friends
    .map(
      (f) => `
      <li class="friend-item">
        <div class="avatar-wrapper">
          <div class="avatar"></div>
          ${f.online ? '<span class="online-dot"></span>' : ""}
        </div>
        <div class="friend-info">
          <span class="friend-name">${escapeHTML(f.name)}</span>
          <span class="friend-status">${escapeHTML(f.status)}</span>
        </div>
      </li>
    `
    )
    .join("");
}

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

      return `
        <article class="card post-card" data-post-id="${post.id}">
          <div class="post-header">
            <div class="avatar"></div>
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

// ==================== API HOOKS (เชื่อมต่อ Node.js) ====================
async function loadPosts() {
  try {
    const res = await fetch("/posts");
    if (!res.ok) {
      // กรณียังไม่ได้สร้าง Route /posts ใน server.js ให้แสดงหน้าว่างไว้ก่อน
      renderPosts([]);
      return;
    }

    const data = await res.json();
    postsState = data.map((p) => ({
      id: Number(p.post_id),
      authorName: p.username,
      nametag: `@${p.username.toLowerCase().replace(/\s+/g, "")}`,
      timeAgo: new Date(p.created_at).toLocaleString("th-TH"),
      content: p.content,
      image: p.media_url || null,
      tagGym: p.tag_gym || "",
      routine: p.routine || "",
      likes: Number(p.likes_count) || 0,
      isLiked: Boolean(p.is_liked),
      comments: p.comments || [],
    }));
    renderPosts(getFilteredPosts());
  } catch (err) {
    console.error("โหลดโพสต์ไม่สำเร็จ:", err);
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

  // ส่งอัปเดตไปหลังบ้าน (ถ้าสร้าง Route /posts/:id/like แล้ว)
  await fetch(`/posts/${postId}/like`, { method: "POST" }).catch(() => {});
}

async function handleAddComment(postId, text) {
  const target = postsState.find((p) => p.id === postId);
  if (!target) return;
  target.comments.push({ author: currentUser.username, text });
  renderPosts(getFilteredPosts());

  // ส่งอัปเดตไปหลังบ้าน (ถ้าสร้าง Route /posts/:id/comments แล้ว)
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
renderFriends(friendsState);
checkAuthSession(); // เช็กสิทธิ์ก่อนโหลดโพสต์
