// ==================== Global Variables ====================
let currentProfileData = {};
let currentAvatarBase64 = '';
let calCurrentDate = new Date(); // เก็บเดือน/ปี สำหรับระบบปฏิทิน

// ==================== เมื่อโหลดหน้าเว็บเสร็จ ====================
document.addEventListener('DOMContentLoaded', async () => {
    if (typeof lucide !== 'undefined') lucide.createIcons();

    // 1. ตรวจสอบสิทธิ์การเข้าใช้งานก่อน
    const isAuth = await checkAuthSession();
    if (!isAuth) return;

    // 2. โหลดข้อมูลต่างๆ มาแสดง
    await loadProfileData();
    await loadLatestWorkoutNote();
    await renderCalendar();

    // 3. เปิดใช้งาน Event Listeners ของหน้าต่าง Edit Modal
    initEditModal();
});

// ==========================================================
// ==================== 1. เช็ก Session =====================
// ==========================================================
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

/// ==========================================================
// ==================== 2. โหลดข้อมูลมาแสดง ====================
// ==========================================================
async function loadProfileData() {
    try {
        const response = await fetch('/profile');
        const data = await response.json();

        if (response.ok && data.access) {
            const dbUser = data.user;

            // ดึงข้อมูลเสริมจาก LocalStorage (น้ำหนัก, ส่วนสูง, รูป)
            const localData = JSON.parse(localStorage.getItem('modgym_extra_profile')) || {
                weight: '80',
                height: '175',
                avatar: '/public/images/Profile.jpg',
                lastUpdate: 'Nov 10, 2026'
            };

            // รวมข้อมูล
            currentProfileData = {
                displayName: dbUser.username,
                nameTag: dbUser.name_tag || `@${dbUser.username.toLowerCase().replace(/\s+/g, "")}`,
                location: dbUser.location || dbUser.bio || 'Bangkok, TH', 
                weight: localData.weight,
                height: localData.height,
                avatar: localData.avatar,
                lastUpdate: localData.lastUpdate
            };

            // อัปเดตขึ้นหน้าเว็บ
            const elName = document.getElementById('profileDisplayName');
            const elTag = document.getElementById('profileNameTag');
            const elLocation = document.getElementById('profileLocation');
            const elAvatar = document.getElementById('profileAvatar');
            const elWeight = document.getElementById('profileWeight');
            const elHeight = document.getElementById('profileHeight');
            
            // เพิ่มตัวแปรสำหรับอ้างอิงรูปโปรไฟล์มุมขวาบน (Topbar)
            const elTopbarAvatar = document.getElementById('topbarAvatar');

            if (elName) elName.innerText = currentProfileData.displayName;
            if (elTag) elTag.innerText = currentProfileData.nameTag;
            if (elLocation) elLocation.innerText = currentProfileData.location;
            if (elAvatar) elAvatar.src = currentProfileData.avatar;
            
            // สั่งอัปเดตรูปมุมขวาบนให้เป็นรูปเดียวกันเสมอ
            if (elTopbarAvatar) elTopbarAvatar.src = currentProfileData.avatar;
            
            // ถ้าหน้าเว็บมีจุดแสดงน้ำหนัก/ส่วนสูง ก็จะอัปเดตให้ด้วย
            if (elWeight) elWeight.innerText = currentProfileData.weight;
            if (elHeight) elHeight.innerText = currentProfileData.height;
        }
    } catch (e) {
        console.error("โหลดข้อมูลโปรไฟล์ล้มเหลว:", e);
    }
}

async function loadLatestWorkoutNote() {
    try {
        const res = await fetch("/workout-notes");
        const data = await res.json();
        
        const noteWidgetCards = document.querySelectorAll(".profile-widget-card");
        let noteContainer = null;
        noteWidgetCards.forEach(card => {
            if(card.innerHTML.includes("Workout Note")) {
                noteContainer = card;
            }
        });

        if (!noteContainer) return;

        if (res.ok && data.access && data.notes.length > 0) {
            const latestNote = data.notes[0];
            const [year, month, day] = latestNote.note_date.split('T')[0].split('-');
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
                        ${latestNote.is_pinned ? '<span class="text-accent" style="font-size: 0.8rem;">📌 Pinned</span>' : '<span class="text-muted" style="font-size: 0.85rem;">'+escapeHTML(latestNote.category)+'</span>'}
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
    return String(str).replace(/[&<>"']/g, ch => map[ch]);
}

// ==========================================================
// ==================== 3. ระบบ Workout Calendar ============
// ==========================================================
async function renderCalendar() {
    const year = calCurrentDate.getFullYear();
    const month = calCurrentDate.getMonth(); 
    
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthYearLabel = document.getElementById("cal-month-year");
    if (monthYearLabel) monthYearLabel.innerText = `${monthNames[month]} ${year}`;
    
    const firstDayIndex = new Date(year, month, 1).getDay(); 
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    let activeDates = [];
    try {
        const res = await fetch(`/workout-calendar/${year}/${month + 1}`);
        const data = await res.json();
        if (data.access) activeDates = data.activeDates; 
    } catch (err) {}

    const grid = document.getElementById("calendar-grid");
    if (!grid) return;
    grid.innerHTML = "";

    for (let i = 0; i < firstDayIndex; i++) {
        grid.innerHTML += `<div class="cal-day empty"></div>`;
    }

    for (let i = 1; i <= daysInMonth; i++) {
        const dateString = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
        const isActive = activeDates.includes(dateString) ? "active" : "";
        grid.innerHTML += `<div class="cal-day ${isActive}" onclick="toggleWorkoutDate('${dateString}')">${i}</div>`;
    }
}

function changeMonth(step) {
    calCurrentDate.setMonth(calCurrentDate.getMonth() + step);
    renderCalendar();
}

async function toggleWorkoutDate(dateString) {
    try {
        const res = await fetch("/workout-calendar/toggle", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ date: dateString })
        });
        const data = await res.json();
        if (data.access) renderCalendar(); 
    } catch (err) {}
}

// ==========================================================
// ==================== 4. ระบบ Edit Profile ================
// ==========================================================
function initEditModal() {
    // ผูก Event ให้ Input อัปเดต Preview สดๆ
    const inputName = document.getElementById('edit-display-name');
    const inputTag = document.getElementById('edit-name-tag');
    
    if (inputName) inputName.addEventListener('input', updatePreview);
    if (inputTag) inputTag.addEventListener('input', updatePreview);

    // ระบบอัปโหลดรูปภาพ
    const avatarInput = document.getElementById('avatarFileInput');
    if (avatarInput) {
        avatarInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (event) => {
                currentAvatarBase64 = event.target.result;
                const prevAvatar = document.getElementById('preview-img');
                if (prevAvatar) prevAvatar.src = currentAvatarBase64;
            };
            reader.readAsDataURL(file);
        });
    }

    // กดพื้นที่ว่างๆ เพื่อปิด Modal
    const modal = document.getElementById("edit-profile-modal");
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeEditModal();
        });
    }
}

function openEditModal() {
    const modal = document.getElementById("edit-profile-modal");
    if (!modal) return;
    
    currentAvatarBase64 = currentProfileData.avatar;

    // เติมข้อมูลเก่าลงในฟอร์ม
    const inputName = document.getElementById("edit-display-name");
    const inputTag = document.getElementById("edit-name-tag");
    const inputLoc = document.getElementById("edit-location");
    const prevAvatar = document.getElementById("preview-img");

    if (inputName) inputName.value = currentProfileData.displayName || "";
    if (inputTag) inputTag.value = currentProfileData.nameTag || "";
    if (inputLoc) inputLoc.value = currentProfileData.location || "";
    if (prevAvatar) prevAvatar.src = currentProfileData.avatar;

    const lastUpdateLabel = document.querySelector('.last-update');
    if (lastUpdateLabel && currentProfileData.lastUpdate) {
        lastUpdateLabel.innerText = `Last update : ${currentProfileData.lastUpdate}`;
    }

    updatePreview();
    modal.classList.remove("hidden");
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function closeEditModal() {
    const modal = document.getElementById("edit-profile-modal");
    if (modal) modal.classList.add("hidden");
}

function updatePreview() {
    const inputName = document.getElementById('edit-display-name');
    const inputTag = document.getElementById('edit-name-tag');
    const prevName = document.getElementById('preview-name');
    const prevTag = document.getElementById('preview-tag');

    if (inputName && prevName) {
        prevName.innerText = inputName.value.trim() || 'Name';
    }
    
    if (inputTag && prevTag) {
        let tagVal = inputTag.value.trim();
        if (tagVal && !tagVal.startsWith('@')) tagVal = '@' + tagVal;
        prevTag.innerText = tagVal || '@tag';
    }
}

// กดปุ่ม Save เพื่อบันทึกข้อมูล
async function saveProfile() {
    const newName = document.getElementById("edit-display-name").value.trim();
    let newTag = document.getElementById("edit-name-tag").value.trim();
    const newLocation = document.getElementById("edit-location").value.trim();

    if (newTag && !newTag.startsWith('@')) newTag = '@' + newTag;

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
                location: newLocation 
            })
        });
        
        const data = await res.json();
        if (data.access) {
            // บันทึกรูปลง LocalStorage
            const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            const extraData = {
                weight: currentProfileData.weight || '80',
                height: currentProfileData.height || '175',
                avatar: currentAvatarBase64,
                lastUpdate: today
            };
            localStorage.setItem('modgym_extra_profile', JSON.stringify(extraData));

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