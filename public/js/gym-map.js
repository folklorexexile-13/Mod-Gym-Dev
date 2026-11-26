const viewport = document.getElementById("map-viewport");
const canvas = document.getElementById("map-canvas");
const mapImg = document.getElementById("map-img");
const pinsLayer = document.getElementById("pins-layer");
const infoCard = document.getElementById("gym-info-card");
const toggleLockBtn = document.getElementById("toggle-lock");
const detailModal = document.getElementById("gym-detail-modal");
const searchInput = document.getElementById("search-input");

const LOCAL_PINS_KEY = "modgym_map_pins_v1";

// ภาพตัวอย่าง SVG แบบในตัว (ป้องกันรูปแตกหากยังไม่ใส่อัปโหลดรูปจริง)
function createGymThumb(bgHex, accentHex, label) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
    <rect width="320" height="200" fill="${bgHex}"/>
    <circle cx="265" cy="40" r="70" fill="${accentHex}" opacity="0.16"/>
    <rect x="75" y="92" width="170" height="10" rx="5" fill="#E8E8E8"/>
    <rect x="60" y="68" width="16" height="58" rx="4" fill="${accentHex}"/>
    <rect x="42" y="76" width="12" height="42" rx="3" fill="#A3A3A3"/>
    <rect x="244" y="68" width="16" height="58" rx="4" fill="${accentHex}"/>
    <rect x="266" y="76" width="12" height="42" rx="3" fill="#A3A3A3"/>
    <text x="160" y="162" fill="#E8E8E8" font-family="sans-serif" font-size="14" font-weight="700" text-anchor="middle">${label}</text>
  </svg>`;
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}

// ข้อมูลสถานที่ออกกำลังกายรอบ มจธ. (ตรงตามจุดบนแผนที่ kmutt-map.png)
const defaultGymsData = [
  {
    id: "gym-kmutt-sports",
    name: "ศูนย์กีฬาเฉลิมพระเกียรติ KMUTT",
    rating: "4.8",
    reviews: 124,
    is_open: true,
    open_hours: "Closes at 9:00 PM",
    full_hours: "จันทร์ - ศุกร์ 08:00 - 21:00 น. / เสาร์-อาทิตย์ 09:00 - 18:00 น.",
    address: "60/1 ถนน พุทธบูชา แขวงบางมด เขตทุ่งครุ กทม. 10140",
    distance: "1.2 km away",
    fee: "นักศึกษา มจธ. ฟรี / บุคคลทั่วไป 40 บาท",
    tags: ["Free Weights", "Cardio", "Basketball"],
    detail: "ศูนย์กีฬาครบวงจรภายในมหาวิทยาลัยเทคโนโลยีพระจอมเกล้าธนบุรี มีโซนเวทเทรนนิ่ง ดัมเบล บาร์เบล ลู่วิ่ง สนามบาสเกตบอล และคอร์ทแบดมินตันในร่ม",
    image: createGymThumb("#262220", "#E67446", "KMUTT SPORTS CENTER"),
    pos_x: 66.5,
    pos_y: 53.0,
    map_url: "https://www.google.com/maps/search/?api=1&query=ศูนย์กีฬาเฉลิมพระเกียรติ+มจธ"
  },
  {
    id: "gym-kuru-badminton",
    name: "KURU Badminton Park",
    rating: "4.7",
    reviews: 89,
    is_open: true,
    open_hours: "Closes at 11:00 PM",
    full_hours: "ทุกวัน 10:00 - 23:00 น.",
    address: "ซอยพุทธบูชา 44 แขวงบางมด เขตทุ่งครุ กทม. 10140",
    distance: "0.8 km away",
    fee: "160 - 220 บาท / ชั่วโมง (ต่อคอร์ท)",
    tags: ["Badminton", "Cardio", "Parking"],
    detail: "สนามแบดมินตันพื้นยางมาตรฐานแสงไฟไม่แยงตา มีพื้นที่วอร์มอัพ ห้องอาบน้ำ และร้านขายเครื่องดื่มครบครัน",
    image: createGymThumb("#1E2923", "#4ADE80", "KURU BADMINTON PARK"),
    pos_x: 45.2,
    pos_y: 54.2,
    map_url: "https://www.google.com/maps/search/?api=1&query=KURU+Badminton+Park+บางมด"
  },
  {
    id: "gym-kmutt-fitness",
    name: "ห้องฟิตเนส อาคารพระจอมเกล้าฯ (มจธ.)",
    rating: "4.6",
    reviews: 67,
    is_open: true,
    open_hours: "Closes at 8:30 PM",
    full_hours: "จันทร์ - ศุกร์ 11:00 - 20:30 น.",
    address: "126 ถนนประชาอุทิศ แขวงบางมด เขตทุ่งครุ กทม. 10140",
    distance: "1.4 km away",
    fee: "สมาชิกนักศึกษา 20 บาท / ครั้ง",
    tags: ["Free Weights", "Machines", "Bench Press"],
    detail: "ห้องออกกำลังกายสำหรับนักศึกษาและบุคลากร มีชุดม้านั่ง Bench Press, Smith Machine, Cable Crossover และดัมเบลครบชุด",
    image: createGymThumb("#232329", "#E67446", "KMUTT FITNESS ROOM"),
    pos_x: 64.5,
    pos_y: 66.2,
    map_url: "https://www.google.com/maps/search/?api=1&query=มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าธนบุรี"
  },
  {
    id: "gym-kmutt-track",
    name: "สนามกีฬากลาง & ลู่วิ่ง มจธ.",
    rating: "4.9",
    reviews: 152,
    is_open: true,
    open_hours: "Closes at 9:30 PM",
    full_hours: "ทุกวัน 05:30 - 21:30 น.",
    address: "ภายใน มจธ. บางมด ถนนประชาอุทิศ เขตทุ่งครุ กทม.",
    distance: "1.5 km away",
    fee: "เปิดให้ใช้งานฟรี",
    tags: ["Running Track", "Calisthenics", "Outdoor"],
    detail: "ลู่วิ่งมาตรฐาน 400 เมตร บรรยากาศร่มรื่นช่วงเย็น พร้อมบาร์โหนและพื้นที่บอดี้เวทกลางแจ้ง",
    image: createGymThumb("#29211E", "#F59E0B", "KMUTT STADIUM & TRACK"),
    pos_x: 68.5,
    pos_y: 68.5,
    map_url: "https://www.google.com/maps/search/?api=1&query=สนามกีฬากลาง+มจธ"
  }
];

let gymsData = [];
let selectedGym = null;
let isLocked = true;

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

// SVG หมุดหยดน้ำสีส้มเมื่อถูกเลือก (ตรงตามภาพ 2)
const TEARDROP_PIN_SVG = `
  <svg width="34" height="42" viewBox="0 0 34 42" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M17 1C8.71573 1 2 7.71573 2 16C2 26.5 17 40.5 17 40.5C17 40.5 32 26.5 32 16C32 7.71573 25.2843 1 17 1Z" fill="#E67446" stroke="#FFFFFF" stroke-width="2.5"/>
    <circle cx="17" cy="16" r="6" fill="#E67446" stroke="#FFFFFF" stroke-width="2.5"/>
  </svg>
`;

function updateTransform() {
  const maxPanX = 0;
  const minPanX = Math.min(0, viewport.clientWidth - canvas.offsetWidth * scale);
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
  if (
    e.target.closest(".gym-info-card") ||
    e.target.closest(".zoom-controls") ||
    e.target.closest(".lock-controls")
  ) {
    return;
  }
  isPanning = true;
  hasMoved = false;
  startX = e.clientX - panX;
  startY = e.clientY - panY;
});

window.addEventListener("mousemove", (e) => {
  if (activeDragPin && activeDragGym && !isLocked) {
    const r = mapImg.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * 100;
    let y = ((e.clientY - r.top) / r.height) * 100;

    x = Math.max(0, Math.min(100, x)).toFixed(2);
    y = Math.max(0, Math.min(100, y)).toFixed(2);

    activeDragPin.style.left = x + "%";
    activeDragPin.style.top = y + "%";
    activeDragGym.pos_x = Number(x);
    activeDragGym.pos_y = Number(y);
    return;
  }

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

// ล็อค / ปลดล็อคหมุด และบันทึกพิกัด
toggleLockBtn.onclick = async () => {
  if (isLocked) {
    isLocked = false;
    toggleLockBtn.textContent = "🔓 โหมดลากหมุด (กดเพื่อบันทึก & ล็อค)";
    toggleLockBtn.classList.add("is-unlocked");
    closeGymCard();
    document.querySelectorAll(".pin").forEach((p) => p.classList.add("unlocked"));
  } else {
    isLocked = true;
    toggleLockBtn.textContent = "⏳ กำลังบันทึก...";
    toggleLockBtn.classList.remove("is-unlocked");
    document.querySelectorAll(".pin").forEach((p) => p.classList.remove("unlocked"));

    localStorage.setItem(LOCAL_PINS_KEY, JSON.stringify(gymsData));

    try {
      await fetch("api/gyms.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(gymsData)
      });
    } catch (_) {
      // ทำงานต่อได้ด้วย localStorage หากยังไม่ได้เชื่อมต่อ PHP API
    }

    toggleLockBtn.textContent = "🔒 ล็อคหมุดอยู่";
  }
};

function openGymCard(gym, pinBtn) {
  selectedGym = gym;

  // รีเซ็ตหมุดทั้งหมดกลับเป็นวงกลมปกติ แล้วเปลี่ยนหมุดที่เลือกเป็นหยดน้ำสีส้ม
  document.querySelectorAll(".pin").forEach((p) => {
    p.classList.remove("active");
    p.innerHTML = "";
  });
  pinBtn.classList.add("active");
  pinBtn.innerHTML = TEARDROP_PIN_SVG;

  // เติมข้อมูลลงการ์ดลอยมุมขวาบน
  document.getElementById("card-thumb").src = gym.image || createGymThumb("#262220", "#E67446", gym.name);
  document.getElementById("card-name").textContent = gym.name;
  document.getElementById("card-rating").textContent = gym.rating || "4.8";
  document.getElementById("card-reviews").textContent = `(${gym.reviews || 0} Reviews)`;

  const openBadge = document.getElementById("card-open-badge");
  const isOpen = gym.is_open !== false;
  openBadge.textContent = isOpen ? "Open" : "Closed";
  openBadge.classList.toggle("is-closed", !isOpen);

  document.getElementById("card-hours").textContent = gym.open_hours || "Closes at 9:00 PM";
  document.getElementById("card-address").textContent = gym.address || "ใกล้ มจธ. บางมด เขตทุ่งครุ กทม.";
  document.getElementById("card-distance").textContent = gym.distance || "1.0 km away";

  const tagsEl = document.getElementById("card-tags");
  const tags = Array.isArray(gym.tags) ? gym.tags : ["Free Weights", "Cardio"];
  tagsEl.innerHTML = tags.map((tag) => `<span class="gym-tag">${tag}</span>`).join("");

  const gmapUrl =
    gym.map_url ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(gym.name)}`;
  document.getElementById("btn-directions").href = gmapUrl;

  infoCard.classList.remove("hidden");
}

function closeGymCard() {
  selectedGym = null;
  infoCard.classList.add("hidden");
  document.querySelectorAll(".pin").forEach((p) => {
    p.classList.remove("active");
    p.innerHTML = "";
  });
}

document.getElementById("close-card-btn").onclick = closeGymCard;

// ปุ่ม View Details -> เปิด Modal ข้อมูลเชิงลึก
document.getElementById("btn-view-details").onclick = () => {
  if (!selectedGym) return;
  document.getElementById("modal-gym-name").textContent = selectedGym.name;
  document.getElementById("modal-gym-sub").textContent = `${selectedGym.address} • ${selectedGym.distance}`;
  document.getElementById("modal-gym-banner").src =
    selectedGym.image || createGymThumb("#262220", "#E67446", selectedGym.name);
  document.getElementById("modal-gym-desc").textContent = selectedGym.detail || "";
  document.getElementById("modal-gym-hours").textContent =
    selectedGym.full_hours || selectedGym.open_hours || "-";
  document.getElementById("modal-gym-fee").textContent = selectedGym.fee || "สอบถามหน้าเคาน์เตอร์";

  const tags = Array.isArray(selectedGym.tags) ? selectedGym.tags : ["Free Weights", "Cardio"];
  document.getElementById("modal-gym-tags").innerHTML = tags
    .map((t) => `<span class="gym-tag">${t}</span>`)
    .join("");

  document.getElementById("modal-gmap-link").href =
    selectedGym.map_url ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedGym.name)}`;

  detailModal.classList.remove("hidden");
};

function closeDetailModal() {
  detailModal.classList.add("hidden");
}

document.getElementById("close-modal-btn").onclick = closeDetailModal;
document.getElementById("modal-close-footer").onclick = closeDetailModal;
detailModal.addEventListener("click", (e) => {
  if (e.target === detailModal) closeDetailModal();
});

function renderPins(filterKeyword = "") {
  const keyword = filterKeyword.trim().toLowerCase();
  pinsLayer.innerHTML = "";

  const filtered = keyword
    ? gymsData.filter(
        (g) =>
          g.name.toLowerCase().includes(keyword) ||
          (g.address && g.address.toLowerCase().includes(keyword)) ||
          (Array.isArray(g.tags) && g.tags.some((t) => t.toLowerCase().includes(keyword)))
      )
    : gymsData;

  filtered.forEach((gym) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pin";
    btn.style.left = gym.pos_x + "%";
    btn.style.top = gym.pos_y + "%";
    btn.title = gym.name;

    if (!isLocked) {
      btn.classList.add("unlocked");
    }

    if (selectedGym && selectedGym.id === gym.id) {
      btn.classList.add("active");
      btn.innerHTML = TEARDROP_PIN_SVG;
    }

    btn.addEventListener("mousedown", (e) => {
      if (isLocked) return;
      e.stopPropagation();
      activeDragPin = btn;
      activeDragGym = gym;
    });

    btn.onclick = (e) => {
      e.stopPropagation();
      if (!isLocked || hasMoved) return;
      openGymCard(gym, btn);
    };

    pinsLayer.appendChild(btn);
  });
}

// ค้นหายิมจากช่อง Search ด้านบน
if (searchInput) {
  searchInput.addEventListener("input", (e) => {
    renderPins(e.target.value);
  });
}

// โหลดข้อมูลหมุดจาก API หรือข้อมูลเริ่มต้นรอบ มจธ.
async function loadGyms() {
  try {
    const res = await fetch("api/gyms.php");
    if (res.ok) {
      const apiData = await res.json();
      if (Array.isArray(apiData) && apiData.length > 0) {
        gymsData = apiData;
        renderPins();
        return;
      }
    }
  } catch (_) {
    // ใช้ข้อมูลสำรองจาก localStorage หรือ defaultGymsData
  }

  try {
    const saved = localStorage.getItem(LOCAL_PINS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        gymsData = parsed;
        renderPins();
        return;
      }
    }
  } catch (_) {}

  gymsData = [...defaultGymsData];
  renderPins();
}

loadGyms();