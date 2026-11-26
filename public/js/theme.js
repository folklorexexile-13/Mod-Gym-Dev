document.addEventListener("DOMContentLoaded", () => {
  const themeBtn = document.getElementById("theme-btn");
  const themeIconImg = document.getElementById("theme-icon-img");
  const mainLogo = document.getElementById("main-logo");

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
});