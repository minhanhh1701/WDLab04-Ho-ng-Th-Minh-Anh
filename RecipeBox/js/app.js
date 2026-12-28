/* =========================================================
   RecipeBox — app.js
   WDLab04 – Requirement, Phần 2: ứng dụng quản lý công thức nấu ăn
   Kiến trúc giống ReadNest: TRẠNG THÁI → RENDER → SỰ KIỆN → DỮ LIỆU NGOÀI
   Chỉ dùng JavaScript thuần (Vanilla JS).
   GIAI ĐOẠN 1: tải dữ liệu, render, thống kê, tìm kiếm, lọc, sắp xếp.
   ========================================================= */

/* ---------- 1. Hằng số và trạng thái ứng dụng ---------- */
const DATA_URL = "data/recipes.json";             // dữ liệu ban đầu (file JSON cục bộ)
const STORAGE_KEY = "recipebox.recipes";          // khóa lưu trong localStorage
const API_URL = "https://www.themealdb.com/api/json/v1/1/search.php?s=";
const API_LIMIT = 8;                              // hiển thị tối đa 8 kết quả API
const QUICK_LIMIT = 30;                           // "nấu nhanh" = không quá 30 phút
const CATEGORY_ICONS = { "Món chính": "🍲", "Món phụ": "🥗", "Tráng miệng": "🍮", "Đồ uống": "🥤" };
const CATEGORY_CLASSES = { "Món chính": "cat-main", "Món phụ": "cat-side", "Tráng miệng": "cat-dessert", "Đồ uống": "cat-drink" };
const LEVEL_CLASSES = { "Dễ": "level-de", "Vừa": "level-vua", "Khó": "level-kho" };

let recipes = [];                                 // MỘT nguồn dữ liệu duy nhất; let vì sẽ gán lại
let apiResults = [];                              // kết quả tìm trên TheMealDB (đã chuyển cấu trúc)
const filters = {                                 // const: không gán lại object, chỉ sửa thuộc tính
  keyword: "",
  category: "all",
  difficulty: "all",
  favoriteOnly: false,
  sort: "newest",
};

/* ---------- 2. Chọn phần tử DOM một lần, dùng nhiều lần ---------- */
const grid = document.querySelector("#recipe-grid");
const stateBox = document.querySelector("#state-box");
const resultCount = document.querySelector("#result-count");
const searchInput = document.querySelector("#search-input");
const categoryFilter = document.querySelector("#category-filter");
const difficultyFilter = document.querySelector("#difficulty-filter");
const favoriteOnly = document.querySelector("#favorite-only");
const sortSelect = document.querySelector("#sort-select");
const form = document.querySelector("#recipe-form");
const formTitle = document.querySelector("#form-title");
const submitBtn = document.querySelector("#submit-btn");
const servingsInput = document.querySelector("#servings");
const servingsOutput = document.querySelector("#servings-output");
const dialog = document.querySelector("#recipe-dialog");
const dialogBody = document.querySelector("#dialog-body");
const toastBox = document.querySelector("#toast");
const apiForm = document.querySelector("#api-form");
const apiInput = document.querySelector("#api-input");
const apiState = document.querySelector("#api-state");
const apiList = document.querySelector("#api-list");

/* ---------- 3. Hàm tiện ích ---------- */
// Chống chèn HTML: mọi dữ liệu người dùng / API đều đi qua hàm này trước khi vào innerHTML
function escapeHTML(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// 90 → "1 giờ 30 phút", 120 → "2 giờ", 25 → "25 phút"
function formatTime(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} phút`;
  if (rest === 0) return `${hours} giờ`;
  return `${hours} giờ ${rest} phút`;
}

// Phần đầu card: ảnh (món lấy từ API) hoặc biểu tượng theo loại món
function createCardTop(recipe) {
  const cls = CATEGORY_CLASSES[recipe.category] || "cat-main";
  const visual = recipe.image
    ? `<img src="${escapeHTML(recipe.image)}/preview" alt="${escapeHTML(recipe.name)}" loading="lazy">`
    : `<span aria-hidden="true">${CATEGORY_ICONS[recipe.category] || "🍽"}</span>`;
  return `<div class="card-top ${cls}">${visual}</div>`;
}

/* ---------- 4. Render: tạo HTML cho MỘT công thức ---------- */
function createCard(recipe) {
  const favLabel = recipe.favorite ? "Bỏ yêu thích" : "Đánh dấu yêu thích";
  return `
    <article class="recipe-card" data-id="${recipe.id}">
      <div class="card-top-wrap">
        ${createCardTop(recipe)}
        <button class="fav-btn ${recipe.favorite ? "is-fav" : ""}" type="button" data-action="favorite"
                aria-pressed="${recipe.favorite}" aria-label="${favLabel}" title="${favLabel}">♥</button>
      </div>
      <div class="card-body">
        <h3>${escapeHTML(recipe.name)}</h3>
        <div class="tags">
          <span class="tag">${escapeHTML(recipe.category)}</span>
          <span class="tag">${escapeHTML(recipe.cuisine)}</span>
          ${recipe.source === "TheMealDB" ? `<span class="tag source-tag">TheMealDB</span>` : ""}
        </div>
        <div class="meta">
          <span>⏱ ${formatTime(recipe.time)}</span>
          <span class="level ${LEVEL_CLASSES[recipe.difficulty] || ""}">${escapeHTML(recipe.difficulty)}</span>
        </div>
        <div class="meta">
          <span>🧂 ${recipe.ingredients.length} nguyên liệu</span>
          <span>👤 ${recipe.servings} người</span>
        </div>
      </div>
      <div class="card-actions">
        <button type="button" data-action="detail">Chi tiết</button>
        <button type="button" data-action="edit">Sửa</button>
        <button type="button" data-action="delete">Xóa</button>
      </div>
    </article>`;
}

/* ---------- 5. Lọc + sắp xếp tập trung trong MỘT hàm ---------- */
function getVisibleRecipes() {
  const keyword = filters.keyword.trim().toLowerCase();

  const result = recipes.filter((recipe) => {
    // FR04: tìm theo tên HOẶC nguyên liệu (nối mảng nguyên liệu thành một chuỗi)
    const haystack = `${recipe.name} ${recipe.ingredients.join(" ")}`.toLowerCase();
    const matchKeyword = keyword === "" || haystack.includes(keyword);
    const matchCategory = filters.category === "all" || recipe.category === filters.category;
    const matchDifficulty = filters.difficulty === "all" || recipe.difficulty === filters.difficulty;
    const matchFavorite = !filters.favoriteOnly || recipe.favorite === true;
    return matchKeyword && matchCategory && matchDifficulty && matchFavorite;
  });

  // filter() đã tạo mảng mới → sort() không làm đổi thứ tự mảng gốc recipes
  switch (filters.sort) {
    case "name":
      result.sort((a, b) => a.name.localeCompare(b.name, "vi"));
      break;
    case "time":
      result.sort((a, b) => a.time - b.time || a.name.localeCompare(b.name, "vi"));
      break;
    default: // "newest": id lớn hơn = thêm sau (món mới dùng Date.now())
      result.sort((a, b) => b.id - a.id);
  }
  return result;
}

function renderList() {
  const visible = getVisibleRecipes();
  resultCount.textContent = `${visible.length}/${recipes.length} món`;

  if (recipes.length === 0) {
    grid.innerHTML = "";
    showState("empty", "Hộp công thức đang trống. Hãy thêm món đầu tiên hoặc tìm trên TheMealDB!");
    return;
  }
  if (visible.length === 0) {
    grid.innerHTML = "";
    showState("empty", "Không có món nào khớp điều kiện tìm kiếm / lọc. Thử bỏ bớt bộ lọc nhé!");
    return;
  }
  hideState();
  grid.innerHTML = visible.map(createCard).join("");
}

/* ---------- 6. FR03 · Thống kê bằng filter().length và reduce ---------- */
function renderStats() {
  const total = recipes.length;
  const favorites = recipes.filter((r) => r.favorite).length;
  const quick = recipes.filter((r) => r.time <= QUICK_LIMIT).length;
  const totalTime = recipes.reduce((sum, r) => sum + r.time, 0);
  const avg = total > 0 ? Math.round(totalTime / total) : 0;

  document.querySelector("#stat-total").textContent = total;
  document.querySelector("#stat-favorite").textContent = favorites;
  document.querySelector("#stat-quick").textContent = quick;
  document.querySelector("#stat-avg").textContent = formatTime(avg);
}

// Gọi mỗi khi dữ liệu thay đổi: lưu localStorage + vẽ lại mọi phần phụ thuộc dữ liệu
function refresh() {
  saveRecipes();
  renderStats();
  renderList();
}

/* ---------- 7. Vùng trạng thái: đang tải / lỗi / rỗng ---------- */
function showState(type, message) {
  stateBox.hidden = false;
  stateBox.className = `state ${type}`;
  if (type === "loading") {
    stateBox.innerHTML = `<div class="spinner"></div><p>${escapeHTML(message)}</p>`;
  } else if (type === "error") {
    stateBox.innerHTML = `<p>⚠ ${escapeHTML(message)}</p>
      <button class="btn btn-primary" type="button" data-action="retry">↻ Thử lại</button>`;
  } else {
    stateBox.innerHTML = `<p>${escapeHTML(message)}</p>`;
  }
}

function hideState() {
  stateBox.hidden = true;
}

// Nút "Thử lại" được tạo động → bắt sự kiện bằng delegation trên stateBox
stateBox.addEventListener("click", (event) => {
  if (event.target.closest('[data-action="retry"]')) loadRecipes();
});

/* ---------- 8. FR01 · Tải recipes.json bằng fetch + async/await ---------- */
async function loadRecipes() {
  showState("loading", "Đang tải công thức…");
  grid.innerHTML = "";
  resultCount.textContent = "…";
  try {
    const res = await fetch(DATA_URL);
    if (!res.ok) {                                // fetch KHÔNG tự báo lỗi khi 404 → phải kiểm tra
      throw new Error(`Máy chủ trả về mã ${res.status}`);
    }
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error("File JSON không phải là một mảng");
    recipes = data;
    refresh();
    toast(`Đã tải ${recipes.length} công thức từ ${DATA_URL}`);
  } catch (error) {
    console.warn("Không tải được dữ liệu:", error.message);
    resultCount.textContent = "0 món";
    showState("error", `Không tải được dữ liệu (${error.message}). Hãy chạy trang qua Live Server / http://localhost và kiểm tra đường dẫn file JSON.`);
  }
}

/* ---------- 9. FR11 · localStorage: dữ liệu còn sau khi tải lại trang ---------- */
function saveRecipes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
}

function loadFromStorage() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) return false;               // chưa từng lưu → tải từ JSON
  try {
    const data = JSON.parse(saved);
    if (!Array.isArray(data)) return false;
    recipes = data;
    return true;
  } catch {
    return false;                                 // chuỗi hỏng → tải lại từ JSON
  }
}

/* ---------- 10. FR04 · Sự kiện input: tìm ngay khi gõ ---------- */
searchInput.addEventListener("input", (event) => {
  filters.keyword = event.target.value;
  renderList();
});

/* ---------- 11. FR05 · Nhóm nút loại món (event delegation) ---------- */
categoryFilter.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip) return;                              // bấm vào khoảng trống giữa các nút
  categoryFilter.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === chip));
  filters.category = chip.dataset.category;
  renderList();
});

// FR05 + FR06 · sự kiện change trên select và checkbox
difficultyFilter.addEventListener("change", () => {
  filters.difficulty = difficultyFilter.value;
  renderList();
});

favoriteOnly.addEventListener("change", () => {
  filters.favoriteOnly = favoriteOnly.checked;
  renderList();
});

sortSelect.addEventListener("change", () => {
  filters.sort = sortSelect.value;
  renderList();
});

/* ---------- 12. Phím tắt: "/" vào ô tìm kiếm, Esc xóa từ khóa (keydown) ---------- */
document.addEventListener("keydown", (event) => {
  const tag = document.activeElement.tagName;
  const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  if (event.key === "/" && !isTyping && !dialog.open) {
    event.preventDefault();
    searchInput.focus();
  } else if (event.key === "Escape" && document.activeElement === searchInput) {
    event.preventDefault();
    searchInput.value = "";
    filters.keyword = "";
    renderList();
  }
});

/* ---------- 19. Thông báo toast tự ẩn ---------- */
let toastTimer;
function toast(message) {
  toastBox.textContent = message;
  toastBox.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastBox.hidden = true), 2600);
}

/* ---------- 22. Khởi động ứng dụng ---------- */
if (loadFromStorage()) {
  refresh();
} else {
  loadRecipes();
}
