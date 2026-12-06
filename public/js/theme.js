document.addEventListener("DOMContentLoaded", () => {
  const themeBtn = document.getElementById("theme-btn");
  const themeIconImg = document.getElementById("theme-icon-img");
  const mainLogo = document.getElementById("main-logo");

  // ฉีด CSS คุมสีกล่อง Friends และรายชื่อเพื่อนให้เปลี่ยนตามธีมทุกหน้าอัตโนมัติ
  injectFriendsThemeStyles();

  // โหลดค่าธีมเดิมจาก LocalStorage
  const currentTheme = localStorage.getItem("modgym_theme");
  if (currentTheme === "light") {
    document.body.classList.add("light-mode");
    setLightModeAssets();
  } else {
    setDarkModeAssets();
  }

  // เมื่อกดปุ่มสลับธีม
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      document.body.classList.toggle("light-mode");
      if (document.body.classList.contains("light-mode")) {
        localStorage.setItem("modgym_theme", "light");
        setLightModeAssets();
      } else {
        localStorage.setItem("modgym_theme", "dark");
        setDarkModeAssets();
      }
    });
  }

  function setLightModeAssets() {
    if (themeIconImg) themeIconImg.src = "../images/Icon-Moon.png";
    if (mainLogo) mainLogo.src = "../images/Logo-ModGYM-Light.png";
  }

  function setDarkModeAssets() {
    if (themeIconImg) themeIconImg.src = "../images/Icon-Sun.png";
    if (mainLogo) mainLogo.src = "../images/Logo.png";
  }

  function injectFriendsThemeStyles() {
    if (document.getElementById("modgym-friends-theme-fix")) return;

    const style = document.createElement("style");
    style.id = "modgym-friends-theme-fix";
    style.textContent = `
      /* ==================== โหมดมืด (Dark Mode) ==================== */
      .friends-card {
        background-color: #1e1e1e !important;
        border-color: #333333 !important;
        color: #ffffff !important;
        transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
      }
      .friends-card .widget-title,
      #friendsListContainer .friend-name,
      #friendsListContainer div > span:first-child {
        color: #ffffff !important;
      }
      #friendsListContainer div > span:last-child,
      #friendsListContainer p {
        color: #888888 !important;
      }

      /* ==================== โหมดสว่าง (Light Mode) ==================== */
      body.light-mode .friends-card {
        background-color: #ffffff !important;
        border-color: #e5e7eb !important;
        color: #111827 !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
      }
      body.light-mode .friends-card .widget-title,
      body.light-mode #friendsListContainer .friend-name,
      body.light-mode #friendsListContainer div > span:first-child {
        color: #111827 !important;
      }
      body.light-mode #friendsListContainer div > span:last-child,
      body.light-mode #friendsListContainer p {
        color: #6b7280 !important;
      }
    `;
    document.head.appendChild(style);
  }
});