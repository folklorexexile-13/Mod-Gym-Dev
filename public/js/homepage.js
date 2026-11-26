
const API_BASE_URL = "http://localhost/modgym/api";

const currentUser = {
  id: 1,
  displayName: "folklorexexile",
  nametag: "@folklorexexile",
};


let postsState = [];

let friendsState = [
  { id: 2, name: "CEO Mamypoko", status: "ใช้งานล่าสุดเมื่อ 1 ปีที่แล้ว", online: false },
  { id: 1, name: "folklorexexile", status: "ออนไลน์", online: true },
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

// ==================== RENDER FUNCTIONS ====================
function renderFriends(friends) {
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
  if (posts.length === 0) {
    feedContainer.innerHTML = `
      <div class="card post-card" style="text-align:center; color: var(--text-muted);">
        ไม่พบโพสต์ที่ค้นหา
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

// ==================== API HOOKS (เชื่อม Backend ตรงนี้) ====================
// Load real posts from MySQL on page startup
async function loadPosts() {
  try {
    const res = await fetch("api/posts.php");
    const data = await res.json();
    postsState = data.map((p) => ({
      id: Number(p.id),
      authorName: p.authorName,
      nametag: p.nametag,
      timeAgo: p.created_at,
      content: p.content,
      image: p.image_url,
      tagGym: p.tag_gym || "",
      routine: p.routine || "",
      likes: Number(p.likes) || 0,
      isLiked: false,
      comments: [],
    }));
    renderPosts(getFilteredPosts());
  } catch (err) {
    console.error("โหลดโพสต์ไม่สำเร็จ:", err);
  }
}

// Save a new post to MySQL
async function handleCreatePost(content, photoFile, gymTag, routine) {
  const formData = new FormData();
  formData.append("user_id", currentUser.id);
  formData.append("content", content);
  formData.append("tag_gym", gymTag);
  formData.append("routine", routine);
  if (photoFile) formData.append("photo", photoFile);

  await fetch("api/posts.php", {
    method: "POST",
    body: formData,
  });

  await loadPosts(); // Refresh feed from database
}


async function handleToggleLike(postId) {

  const target = postsState.find((p) => p.id === postId);
  if (!target) return;

  target.isLiked = !target.isLiked;
  target.likes += target.isLiked ? 1 : -1;
  renderPosts(getFilteredPosts());
}

async function handleAddComment(postId, text) {
  
  const target = postsState.find((p) => p.id === postId);
  if (!target) return;

  target.comments.push({ author: currentUser.displayName, text });
  renderPosts(getFilteredPosts());
}

function getFilteredPosts() {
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

searchInput.addEventListener("input", () => {
  renderPosts(getFilteredPosts());
});


postInput.addEventListener("input", () => {
  postInput.style.height = "auto";
  postInput.style.height = postInput.scrollHeight + "px";
});


photoUpload.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  draftPhotoUrl = URL.createObjectURL(file);
  renderDraftPreview();
});


tagGymBtn.addEventListener("click", () => {
  const gym = prompt("ระบุชื่อยิม / Gym Vibe (เช่น KMUTT Gym, Leg Day):", draftGymTag);
  if (gym !== null) {
    draftGymTag = gym.trim();
    renderDraftPreview();
  }
});

routineBtn.addEventListener("click", () => {
  const routine = prompt("ระบุ Routine (เช่น Push Day, Pull Day, Cardio):", draftRoutine);
  if (routine !== null) {
    draftRoutine = routine.trim();
    renderDraftPreview();
  }
});

createPostForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const content = postInput.value.trim();
  if (!content && !draftPhotoUrl) return;

  await handleCreatePost(content, photoUpload.files[0], draftGymTag, draftRoutine);


  postInput.value = "";
  postInput.style.height = "auto";
  photoUpload.value = "";
  draftPhotoUrl = null;
  draftGymTag = "";
  draftRoutine = "";
  renderDraftPreview();
});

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
});


logoutBtn.addEventListener("click", () => {
 
  window.location.href = "login.html";
});


function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = String(str);
  return div.innerHTML;
}
// ==================== INIT ====================
// ==================== INIT ====================
renderFriends(friendsState);
loadPosts(); 
// ==================== THEME TOGGLE (LIGHT/DARK MODE) ====================
const themeBtn = document.getElementById("theme-btn");
const themeIconImg = document.getElementById("theme-icon-img");
const mainLogo = document.getElementById("main-logo");

// ตรวจสอบว่าผู้ใช้เคยเลือก Light Mode ไว้หรือไม่
const currentTheme = localStorage.getItem("modgym_theme");
if (currentTheme === "light") {
  document.body.classList.add("light-mode");
  setLightModeAssets();
}

// จับเหตุการณ์เมื่อกดปุ่มเปลี่ยนธีม
themeBtn.addEventListener("click", () => {
  document.body.classList.toggle("light-mode");
  
  // ตรวจสอบว่าตอนนี้เปิด Light Mode อยู่หรือไม่
  if (document.body.classList.contains("light-mode")) {
    localStorage.setItem("modgym_theme", "light");
    setLightModeAssets();
  } else {
    localStorage.setItem("modgym_theme", "dark");
    setDarkModeAssets();
  }
});

// ฟังก์ชันเปลี่ยนรูปภาพเมื่ออยู่ในโหมดสว่าง (Light Mode)
function setLightModeAssets() {
  // เปลี่ยนไอคอนที่ปุ่มเป็นพระจันทร์
  if (themeIconImg) {
    themeIconImg.src = "/public/images/Icon-Moon.png";
  }
  // เปลี่ยนโลโก้หลักเป็นแบบ Light
  if (mainLogo) {
    // 💡 อย่าลืมเช็คชื่อไฟล์ให้ตรงกับที่เซฟไว้จริงๆ นะครับ (ผมอ้างอิงจากในรูป)
    mainLogo.src = "/public/images/Logo-ModGYM-Light.png"; 
  }
}

// ฟังก์ชันเปลี่ยนรูปภาพเมื่อกลับมาโหมดมืด (Dark Mode)
function setDarkModeAssets() {
  // เปลี่ยนไอคอนที่ปุ่มกลับเป็นพระอาทิตย์
  if (themeIconImg) {
    themeIconImg.src = "/public/images/Icon-Sun.png";
  }
  // เปลี่ยนโลโก้หลักกลับเป็นแบบมืด
  if (mainLogo) {
    mainLogo.src = "/public/images/Logo.png";
  }
}