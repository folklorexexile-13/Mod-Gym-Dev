document.addEventListener('DOMContentLoaded', () => {
    const registerForm = document.getElementById('registerForm');
    const displayNameInput = document.getElementById('displayName');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const confirmPasswordInput = document.getElementById('confirmPassword');
    const errorMessage = document.getElementById('errorMessage');

    // สลับเปิด-ปิดรหัสผ่านทั้งช่อง Password และ Confirm Password
    document.querySelectorAll('.toggle-password').forEach((btn) => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            const input = document.getElementById(targetId);
            const svg = btn.querySelector('svg');
            if (!input || !svg) return;

            const isHidden = input.type === 'password';
            input.type = isHidden ? 'text' : 'password';

            if (isHidden) {
                svg.innerHTML = `
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                    <circle cx="12" cy="12" r="3"/>
                `;
            } else {
                svg.innerHTML = `
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                    <line x1="1" y1="1" x2="23" y2="23"/>
                `;
            }
        });
    });

    registerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        errorMessage.textContent = '';

        const displayName = displayNameInput.value.trim();
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        const confirmPassword = confirmPasswordInput.value;

        if (password.length < 6) {
            errorMessage.textContent = 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
            passwordInput.focus();
            return;
        }

        if (password !== confirmPassword) {
            errorMessage.textContent = 'รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน';
            confirmPasswordInput.focus();
            return;
        }

        // สร้าง tag เริ่มต้นจาก Display Name และอัปเดตโปรไฟล์เริ่มต้นใน localStorage
        const baseHandle = displayName.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'member';
        const existingProfile = JSON.parse(localStorage.getItem('modgym_profile')) || {};

        const newProfile = {
            displayName: existingProfile.displayName || displayName,
            nameTag: existingProfile.nameTag || `@${baseHandle}`,
            weight: existingProfile.weight || '70',
            height: existingProfile.height || '175',
            location: existingProfile.location || 'Bangkok, TH',
            avatar: existingProfile.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
            lastUpdate: new Date().toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
            })
        };

        localStorage.setItem('modgym_profile', JSON.stringify(newProfile));
        localStorage.setItem('modgym_logged_in_user', email);

        window.location.href = 'homepage.html';
    });
});