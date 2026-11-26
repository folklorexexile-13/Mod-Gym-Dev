let currentProfileData = {};
let currentAvatarBase64 = '';

document.addEventListener('DOMContentLoaded', async () => {
    if (window.lucide) {
        lucide.createIcons();
    }

    // 1. ตรวจสอบสิทธิ์การเข้าใช้งานก่อน ถ้ายังไม่ล็อกอินให้ดีดกลับหน้า Login
    const isAuth = await checkAuthSession();
    if (!isAuth) return;

    // 2. โหลดข้อมูลโปรไฟล์จากฐานข้อมูลและ LocalStorage
    await loadProfileData();
    // 3. ดึงโน้ตล่าสุดจากฐานข้อมูลมาแสดงในหน้าโปรไฟล์
    await loadLatestWorkoutNote();
    
    renderHeatmap();
    initEditModal();
});

// ==================== เช็ก Session ====================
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

// ==================== ดึงข้อมูลมาแสดง ====================
async function loadProfileData() {
    try {
        // ดึง ชื่อ และ Bio(Location) จากฐานข้อมูล MySQL
        const response = await fetch('/profile');
        const data = await response.json();

        if (response.ok && data.access) {
            const dbUser = data.user;

            // ดึง น้ำหนัก ส่วนสูง และรูปภาพ จาก LocalStorage 
            const localData = JSON.parse(localStorage.getItem('modgym_extra_profile')) || {
                weight: '80',
                height: '175',
                avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
                lastUpdate: 'Nov 10, 2026'
            };

            // นำข้อมูลสองส่วนมารวมกัน
            currentProfileData = {
                displayName: dbUser.username,
                nameTag: `@${dbUser.username.toLowerCase().replace(/\s+/g, "")}`,
                location: dbUser.bio || 'Bangkok, TH', 
                weight: localData.weight,
                height: localData.height,
                avatar: localData.avatar,
                lastUpdate: localData.lastUpdate
            };

            // อัปเดตขึ้นหน้าเว็บ
            const elName = document.getElementById('profileDisplayName');
            const elTag = document.getElementById('profileNameTag');
            const elWeight = document.getElementById('profileWeight');
            const elHeight = document.getElementById('profileHeight');
            const elLocation = document.getElementById('profileLocation');
            const elAvatar = document.getElementById('profileAvatar');

            if (elName) elName.innerText = currentProfileData.displayName;
            if (elTag) elTag.innerText = currentProfileData.nameTag;
            if (elWeight) elWeight.innerText = currentProfileData.weight;
            if (elHeight) elHeight.innerText = currentProfileData.height;
            if (elLocation) elLocation.innerText = currentProfileData.location;
            if (elAvatar) elAvatar.src = currentProfileData.avatar;
        }
    } catch (e) {
        console.error("โหลดข้อมูลโปรไฟล์ล้มเหลว:", e);
    }
}

// ==================== ดึง Workout Note ล่าสุด ====================
async function loadLatestWorkoutNote() {
    try {
        const res = await fetch("/workout-notes");
        const data = await res.json();
        
        // หา DOM ของการ์ด Workout Note ในหน้าเว็บ
        const noteWidgetCards = document.querySelectorAll(".profile-widget-card");
        let noteContainer = null;
        noteWidgetCards.forEach(card => {
            if(card.innerHTML.includes("Workout Note")) {
                noteContainer = card;
            }
        });

        if (!noteContainer) return;

        if (res.ok && data.access && data.notes.length > 0) {
            // ดึงโน้ตแรกสุด (Index 0) ซึ่งถูกเรียงจากใหม่สุดมาจาก API แล้ว
            const latestNote = data.notes[0];
            
            // แปลงวันที่
            const [year, month, day] = latestNote.note_date.split('T')[0].split('-');
            const dateObj = new Date(year, month - 1, day);
            const dateStr = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
            const formattedDesc = escapeHTML(latestNote.content).replace(/\n/g, "<br>");

            noteContainer.innerHTML = `
                <div class="widget-header">
                    <h3 class="widget-title">
                        <span class="text-accent">📋</span> Workout Note
                    </h3>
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
        } else {
            noteContainer.innerHTML = `
                <div class="widget-header">
                    <h3 class="widget-title">
                        <span class="text-accent">📋</span> Workout Note
                    </h3>
                    <a href="../_page/workoutnote.html" class="btn-outline-small" style="text-decoration: none;">Add Note</a>
                </div>
                <div class="note-card-mini" style="text-align: center; padding: 1.5rem 0;">
                    <p class="text-muted">ยังไม่มีบันทึกตารางฝึก</p>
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

// ==================== ตาราง Heatmap ====================
function renderHeatmap() {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const activityData = [
        [3, 1, 1, 2, 2],
        [2, 2, 1, 1, 1],
        [3, 3, 1, 2, 1],
        [2, 1, 3, 1, 1],
        [1, 1, 2, 1, 2],
        [1, 3, 1, 3, 1],
        [1, 2, 3, 3, 3]
    ];

    const container = document.getElementById('heatmapGrid');
    if (!container) return;
    container.innerHTML = '';

    days.forEach((day, rowIndex) => {
        const row = document.createElement('div');
        row.className = 'heatmap-row';

        const label = document.createElement('span');
        label.className = 'day-label';
        label.innerText = day;
        row.appendChild(label);

        const cellsRow = document.createElement('div');
        cellsRow.className = 'cells-row';

        activityData[rowIndex].forEach(level => {
            const cell = document.createElement('div');
            cell.className = `heat-cell level-${level}`;
            cellsRow.appendChild(cell);
        });

        row.appendChild(cellsRow);
        container.appendChild(row);
    });
}

// ==================== ระบบ Modal แก้ไขโปรไฟล์ ====================
function initEditModal() {
    const modal = document.getElementById('editProfileModal');
    const btnOpen = document.getElementById('btnEditProfile');
    const btnClose = document.getElementById('closeModalBtn');
    const btnCancel = document.getElementById('cancelModalBtn');
    const form = document.getElementById('editProfileForm');

    if (btnOpen) btnOpen.addEventListener('click', openEditModal);
    if (btnClose) btnClose.addEventListener('click', closeEditModal);
    if (btnCancel) btnCancel.addEventListener('click', closeEditModal);

    const inputName = document.getElementById('inputDisplayName');
    const inputTag = document.getElementById('inputNameTag');
    if (inputName) inputName.addEventListener('input', updatePreview);
    if (inputTag) inputTag.addEventListener('input', updatePreview);

    const avatarInput = document.getElementById('avatarFileInput');
    if (avatarInput) {
        avatarInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                currentAvatarBase64 = event.target.result;
                const prevAvatar = document.getElementById('previewAvatar');
                if (prevAvatar) prevAvatar.src = currentAvatarBase64;
            };
            reader.readAsDataURL(file);
        });
    }

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const newDisplayName = document.getElementById('inputDisplayName').value.trim();
            const newLocation = document.getElementById('inputLocation').value.trim();
            const newWeight = document.getElementById('inputWeight').value;
            const newHeight = document.getElementById('inputHeight').value;

            if (!newDisplayName) {
                alert("กรุณากรอกชื่อผู้ใช้");
                return;
            }

            try {
                // ส่งชื่อ และ Location เข้าไปเซฟใน Database (ผ่าน API /profile/update)
                const res = await fetch('/profile/update', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        username: newDisplayName,
                        bio: newLocation
                    })
                });

                const result = await res.json();
                
                if (res.ok && result.access) {
                    // เซฟน้ำหนัก ส่วนสูง และรูปลง LocalStorage
                    const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                    const extraData = {
                        weight: newWeight,
                        height: newHeight,
                        avatar: currentAvatarBase64,
                        lastUpdate: today
                    };
                    localStorage.setItem('modgym_extra_profile', JSON.stringify(extraData));

                    // โหลดข้อมูลขึ้นหน้าจอใหม่แล้วปิดป๊อปอัป
                    await loadProfileData();
                    closeEditModal();
                } else {
                    alert("อัปเดตไม่สำเร็จ: " + (result.message || "เกิดข้อผิดพลาด"));
                }
            } catch (err) {
                console.error("Save error:", err);
                alert("ระบบขัดข้อง ไม่สามารถอัปเดตข้อมูลได้");
            }
        });
    }

    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeEditModal();
        });
    }
}

function openEditModal() {
    // นำข้อมูลปัจจุบันมาใส่รอไว้ในช่องกรอก (Pre-fill)
    currentAvatarBase64 = currentProfileData.avatar;

    document.getElementById('inputDisplayName').value = currentProfileData.displayName;
    document.getElementById('inputNameTag').value = currentProfileData.nameTag;
    document.getElementById('inputWeight').value = currentProfileData.weight;
    document.getElementById('inputHeight').value = currentProfileData.height;
    document.getElementById('inputLocation').value = currentProfileData.location;
    document.getElementById('previewAvatar').src = currentProfileData.avatar;

    if (currentProfileData.lastUpdate) {
        document.getElementById('lastUpdateLabel').innerText = `Last update : ${currentProfileData.lastUpdate}`;
    }

    updatePreview();

    const modal = document.getElementById('editProfileModal');
    requestAnimationFrame(() => {
        modal.classList.add('is-open');
    });

    if (window.lucide) {
        lucide.createIcons();
    }
}

function closeEditModal() {
    const modal = document.getElementById('editProfileModal');
    if (modal) modal.classList.remove('is-open');
}

function updatePreview() {
    const nameVal = document.getElementById('inputDisplayName').value.trim() || 'User';
    let tagVal = document.getElementById('inputNameTag').value.trim() || '@user';
    
    if (tagVal && !tagVal.startsWith('@')) {
        tagVal = '@' + tagVal;
    }

    const prevName = document.getElementById('previewDisplayName');
    const prevTag = document.getElementById('previewNameTag');
    
    if (prevName) prevName.innerText = nameVal;
    if (prevTag) prevTag.innerText = tagVal;
}