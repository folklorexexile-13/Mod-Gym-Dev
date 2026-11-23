const viewport = document.getElementById("map-viewport");
const canvas = document.getElementById("map-canvas");
const mapImg = document.getElementById("map-img");
const pinsLayer = document.getElementById("pins-layer");
const infoBar = document.getElementById("info-bar");
const toggleLockBtn = document.getElementById("toggle-lock");

let gymsData = [];
let isLocked = true; // เริ่มต้นล็อคหมุดไว้เสมอ

// ค่าสถานะการซูมและลากแผนที่
let scale = 1;
let panX = 0;
let panY = 0;
let isPanning = false;
let startX = 0;
let startY = 0;
let hasMoved = false;

// ค่าสถานะการลากขยับหมุด
let activeDragPin = null;
let activeDragGym = null;

function updateTransform() {
  const maxPanX = 0;
  const minPanX = viewport.clientWidth - canvas.offsetWidth * scale;
  const maxPanY = 0;
  const minPanY = Math.min(0, viewport.clientHeight - canvas.offsetHeight * scale);

  panX = Math.min(maxPanX, Math.max(minPanX, panX));
  panY = Math.min(maxPanY, Math.max(minPanY, panY));

  canvas.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
  canvas.style.setProperty("--inv-scale", 1 / scale);
}

function zoomAt(factor, centerX, centerY) {
  const newScale = Math.min(4, Math.max(1, scale * factor));
  if (newScale === scale) return;

  const ratio = newScale / scale;
  panX = centerX - (centerX - panX) * ratio;
  panY = centerY - (centerY - panY) * ratio;
  scale = newScale;

  if (scale === 1) {
    panX = 0;
    panY = 0;
  }
  updateTransform();
}

// ซูมด้วยลูกกลิ้งเมาส์
viewport.addEventListener("wheel", (e) => {
  e.preventDefault();
  const rect = viewport.getBoundingClientRect();
  zoomAt(e.deltaY < 0 ? 1.2 : 0.8, e.clientX - rect.left, e.clientY - rect.top);
}, { passive: false });

document.getElementById("zoom-in").onclick = () => zoomAt(1.25, viewport.clientWidth / 2, viewport.clientHeight / 2);
document.getElementById("zoom-out").onclick = () => zoomAt(0.8, viewport.clientWidth / 2, viewport.clientHeight / 2);
document.getElementById("zoom-reset").onclick = () => {
  scale = 1;
  panX = 0;
  panY = 0;
  updateTransform();
};

// ลากแผนที่ (Pan)
viewport.addEventListener("mousedown", (e) => {
  if (e.target.closest(".info-bar") || e.target.closest(".zoom-controls") || e.target.closest(".lock-controls")) return;
  isPanning = true;
  hasMoved = false;
  startX = e.clientX - panX;
  startY = e.clientY - panY;
});

// ขยับเมาส์ (รองรับทั้งการลากหมุด และ การลากแผนที่)
window.addEventListener("mousemove", (e) => {
  // กรณีที่ 1: กำลังลากขยับหมุด (ตอนปลดล็อค)
  if (activeDragPin && activeDragGym && !isLocked) {
    const r = mapImg.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * 100;
    let y = ((e.clientY - r.top) / r.height) * 100;

    // จำกัดไม่ให้ลากหมุดหลุดออกนอกขอบรูปแผนที่ (0% - 100%)
    x = Math.max(0, Math.min(100, x)).toFixed(2);
    y = Math.max(0, Math.min(100, y)).toFixed(2);

    activeDragPin.style.left = x + "%";
    activeDragPin.style.top = y + "%";
    activeDragGym.pos_x = x;
    activeDragGym.pos_y = y;
    return;
  }

  // กรณีที่ 2: กำลังลากเลื่อนแผ่นแผนที่
  if (!isPanning) return;
  const nextX = e.clientX - startX;
  const nextY = e.clientY - startY;
  if (Math.abs(nextX - panX) > 3 || Math.abs(nextY - panY) > 3) {
    hasMoved = true;
  }
  panX = nextX;
  panY = nextY;
  updateTransform();
});

window.addEventListener("mouseup", () => {
  isPanning = false;
  activeDragPin = null;
  activeDragGym = null;
});

// ปุ่มกด ล็อค / ปลดล็อค และบันทึกพิกัดลงฐานข้อมูล
toggleLockBtn.onclick = async () => {
  if (isLocked) {
    // ปลดล็อคเพื่อลากหมุด
    isLocked = false;
    toggleLockBtn.textContent = "🔓 โหมดลากหมุด (กดเพื่อบันทึก & ล็อค)";
    toggleLockBtn.classList.add("is-unlocked");
    infoBar.classList.add("hidden");
    document.querySelectorAll(".pin").forEach((p) => {
      p.classList.remove("active");
      p.classList.add("unlocked");
    });
  } else {
    // บันทึกพิกัดใหม่ลง Database แล้วล็อค
    isLocked = true;
    toggleLockBtn.textContent = "⏳ กำลังบันทึก...";
    toggleLockBtn.classList.remove("is-unlocked");
    document.querySelectorAll(".pin").forEach((p) => p.classList.remove("unlocked"));

    await fetch("api/gyms.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(gymsData)
    });

    toggleLockBtn.textContent = "🔒 ล็อคหมุดแล้ว";
  }
};

// โหลดและสร้างหมุดจาก Database
async function loadGyms() {
  const res = await fetch("api/gyms.php");
  gymsData = await res.json();

  pinsLayer.innerHTML = "";
  gymsData.forEach((gym) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pin";
    btn.style.left = gym.pos_x + "%";
    btn.style.top = gym.pos_y + "%";
    btn.title = gym.name;

    // เริ่มจับหมุดเพื่อลาก (ทำงานเฉพาะตอนปลดล็อค)
    btn.addEventListener("mousedown", (e) => {
      if (isLocked) return;
      e.stopPropagation(); // ป้องกันไม่ให้แผ่นแผนที่เลื่อนตามตอนลากหมุด
      activeDragPin = btn;
      activeDragGym = gym;
    });

    // คลิกหมุดเพื่อดู Information Bar (ทำงานเฉพาะตอนล็อคหมุดแล้ว)
    btn.onclick = (e) => {
      e.stopPropagation();
      if (!isLocked || hasMoved) return;

      document.querySelectorAll(".pin").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");

      document.getElementById("info-name").textContent = gym.name;
      document.getElementById("info-detail").textContent = gym.detail;
      document.getElementById("info-hours").textContent = gym.open_hours;

      const gmapUrl = gym.map_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(gym.name)}`;
      document.getElementById("info-link").href = gmapUrl;

      infoBar.classList.remove("hidden");
    };

    pinsLayer.appendChild(btn);
  });
}

document.getElementById("close-btn").onclick = () => {
  infoBar.classList.add("hidden");
  document.querySelectorAll(".pin").forEach((p) => p.classList.remove("active"));
};

loadGyms();
