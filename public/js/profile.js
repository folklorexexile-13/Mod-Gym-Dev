const defaultProfile = {
    displayName: 'lavidchawan',
    nameTag: '@chawan',
    weight: '80',
    height: '200',
    location: 'Bangkok, TH',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
    lastUpdate: 'Nov 10, 2026'
};

let currentAvatarBase64 = '';

document.addEventListener('DOMContentLoaded', () => {
    if (window.lucide) {
        lucide.createIcons();
    }

    loadProfileData();
    renderHeatmap();
    initEditModal();
});

function loadProfileData() {
    const savedData = JSON.parse(localStorage.getItem('modgym_profile')) || defaultProfile;

    document.getElementById('profileDisplayName').innerText = savedData.displayName;
    document.getElementById('profileNameTag').innerText = savedData.nameTag;
    document.getElementById('profileWeight').innerText = savedData.weight;
    document.getElementById('profileHeight').innerText = savedData.height;
    document.getElementById('profileLocation').innerText = savedData.location;
    document.getElementById('profileAvatar').src = savedData.avatar;
}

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

function initEditModal() {
    const modal = document.getElementById('editProfileModal');
    const btnOpen = document.getElementById('btnEditProfile');
    const btnClose = document.getElementById('closeModalBtn');
    const btnCancel = document.getElementById('cancelModalBtn');
    const form = document.getElementById('editProfileForm');

    if (btnOpen) {
        btnOpen.addEventListener('click', openEditModal);
    }
    if (btnClose) {
        btnClose.addEventListener('click', closeEditModal);
    }
    if (btnCancel) {
        btnCancel.addEventListener('click', closeEditModal);
    }

    document.getElementById('inputDisplayName').addEventListener('input', updatePreview);
    document.getElementById('inputNameTag').addEventListener('input', updatePreview);

    document.getElementById('avatarFileInput').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            currentAvatarBase64 = event.target.result;
            document.getElementById('previewAvatar').src = currentAvatarBase64;
        };
        reader.readAsDataURL(file);
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();

        let formattedTag = document.getElementById('inputNameTag').value.trim();
        if (formattedTag && !formattedTag.startsWith('@')) {
            formattedTag = '@' + formattedTag;
        }

        const today = new Date().toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });

        const updatedProfile = {
            displayName: document.getElementById('inputDisplayName').value.trim(),
            nameTag: formattedTag,
            weight: document.getElementById('inputWeight').value,
            height: document.getElementById('inputHeight').value,
            location: document.getElementById('inputLocation').value.trim(),
            avatar: currentAvatarBase64,
            lastUpdate: today
        };

        localStorage.setItem('modgym_profile', JSON.stringify(updatedProfile));
        loadProfileData();
        closeEditModal();
    });

    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeEditModal();
        });
    }
}

function openEditModal() {
    const savedData = JSON.parse(localStorage.getItem('modgym_profile')) || defaultProfile;
    currentAvatarBase64 = savedData.avatar;

    document.getElementById('inputDisplayName').value = savedData.displayName;
    document.getElementById('inputNameTag').value = savedData.nameTag;
    document.getElementById('inputWeight').value = savedData.weight;
    document.getElementById('inputHeight').value = savedData.height;
    document.getElementById('inputLocation').value = savedData.location;
    document.getElementById('previewAvatar').src = savedData.avatar;

    if (savedData.lastUpdate) {
        document.getElementById('lastUpdateLabel').innerText = `Last update : ${savedData.lastUpdate}`;
    }

    updatePreview();

    const modal = document.getElementById('editProfileModal');
    // รอ 1 เฟรมสั้นๆ เพื่อให้ transition เล่นได้ครบทุกครั้งที่เปิด
    requestAnimationFrame(() => {
        modal.classList.add('is-open');
    });

    if (window.lucide) {
        lucide.createIcons();
    }
}

function closeEditModal() {
    const modal = document.getElementById('editProfileModal');
    modal.classList.remove('is-open');
}

function updatePreview() {
    const nameVal = document.getElementById('inputDisplayName').value.trim() || 'User';
    let tagVal = document.getElementById('inputNameTag').value.trim() || '@user';
    if (!tagVal.startsWith('@')) {
        tagVal = '@' + tagVal;
    }

    document.getElementById('previewDisplayName').innerText = nameVal;
    document.getElementById('previewNameTag').innerText = tagVal;
}
