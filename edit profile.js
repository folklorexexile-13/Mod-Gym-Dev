let currentAvatarBase64 = '';

document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();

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

    document.getElementById('editProfileForm').addEventListener('submit', (e) => {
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

        if (typeof loadProfileData === 'function') {
            loadProfileData();
        }
        closeEditModal();
    });

    const modal = document.getElementById('editProfileModal');
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeEditModal();
    });
});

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
    document.getElementById('editProfileModal').classList.add('is-open');
    lucide.createIcons();
}

function closeEditModal() {
    document.getElementById('editProfileModal').classList.remove('is-open');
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