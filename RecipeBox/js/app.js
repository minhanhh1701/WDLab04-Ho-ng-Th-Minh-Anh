/* =========================================================
   RecipeBox — app.js
   WDLab04 – Requirement, Phần 2: ứng dụng quản lý công thức nấu ăn
   Kiến trúc giống ReadNest: TRẠNG THÁI → RENDER → SỰ KIỆN → DỮ LIỆU NGOÀI
   Chỉ dùng JavaScript thuần (Vanilla JS).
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

/* ---------- 13. Một listener cho mọi nút trên mọi card (event delegation) ---------- */
grid.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const card = button.closest(".recipe-card");
  const id = Number(card.dataset.id);             // dataset luôn là chuỗi → đổi sang number
  const recipe = recipes.find((r) => r.id === id);
  if (!recipe) return;

  const action = button.dataset.action;
  if (action === "favorite") toggleFavorite(recipe);
  else if (action === "detail") openDetail(recipe);
  else if (action === "edit") startEdit(recipe);
  else if (action === "delete") deleteRecipe(recipe);
});

/* ---------- 14. FR07 + FR11 · Yêu thích và xóa ---------- */
function toggleFavorite(recipe) {
  recipe.favorite = !recipe.favorite;             // đảo giá trị boolean
  refresh();                                      // thống kê "Món yêu thích" cập nhật ngay
  toast(recipe.favorite ? `♥ Đã thêm “${recipe.name}” vào yêu thích` : `Đã bỏ yêu thích “${recipe.name}”`);
}

function deleteRecipe(recipe) {
  if (!confirm(`Xóa công thức “${recipe.name}”?`)) return;
  recipes = recipes.filter((r) => r.id !== recipe.id);
  if (Number(form.elements.id.value) === recipe.id) form.reset(); // đang sửa đúng món bị xóa
  refresh();
  toast(`Đã xóa “${recipe.name}”`);
}

/* ---------- 15. FR08 · Hộp thoại chi tiết với <dialog> ---------- */
function openDetail(recipe) {
  const items = recipe.ingredients.map((item) => `<li>${escapeHTML(item)}</li>`).join("");
  dialogBody.innerHTML = `
    ${createCardTop(recipe)}
    <div class="modal-content">
      <h2>${recipe.favorite ? "♥ " : ""}${escapeHTML(recipe.name)}</h2>
      <dl>
        <dt>Loại món</dt><dd>${escapeHTML(recipe.category)}</dd>
        <dt>Ẩm thực</dt><dd>${escapeHTML(recipe.cuisine)}</dd>
        <dt>Thời gian</dt><dd>${formatTime(recipe.time)}</dd>
        <dt>Độ khó</dt><dd>${escapeHTML(recipe.difficulty)}</dd>
        <dt>Khẩu phần</dt><dd>${recipe.servings} người</dd>
      </dl>
      <h3>Nguyên liệu (${recipe.ingredients.length})</h3>
      <ul>${items}</ul>
      <p class="muted">${escapeHTML(recipe.note || "Chưa có ghi chú.")}</p>
    </div>`;
  dialog.showModal();                             // Esc tự đóng; có nền mờ ::backdrop
}

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();    // bấm ra vùng nền để đóng
});

/* ---------- 16. FR09 · Thanh trượt khẩu phần hiển thị số ---------- */
servingsInput.addEventListener("input", () => {
  servingsOutput.textContent = servingsInput.value;
});

/* ---------- 17. FR10 · Kiểm tra dữ liệu, trả về object lỗi ---------- */
function validate(data) {
  const errors = {};
  if (data.name.length < 2) errors.name = "Tên món cần ít nhất 2 ký tự.";
  if (data.category === "") errors.category = "Hãy chọn loại món.";
  if (data.cuisine === "") errors.cuisine = "Hãy chọn ẩm thực.";
  if (!Number.isInteger(data.time) || data.time < 1 || data.time > 1440) {
    errors.time = "Thời gian là số nguyên từ 1 đến 1440 phút.";
  }
  if (data.difficulty === "") errors.difficulty = "Hãy chọn độ khó.";
  if (data.ingredients.length === 0) errors.ingredients = "Nhập ít nhất 1 nguyên liệu (mỗi dòng một nguyên liệu).";
  return errors;
}

function showErrors(errors) {
  form.querySelectorAll(".error").forEach((el) => {
    const field = el.dataset.errorFor;
    el.textContent = errors[field] || "";
    form.elements[field].classList.toggle("invalid", Boolean(errors[field]));
  });
}

// Người dùng sửa ô đang báo lỗi → lỗi của riêng ô đó tự mất (input cho ô gõ, change cho select)
function clearFieldError(event) {
  const field = event.target.name;
  const errorEl = form.querySelector(`[data-error-for="${field}"]`);
  if (errorEl) {
    errorEl.textContent = "";
    event.target.classList.remove("invalid");
  }
}
form.addEventListener("input", clearFieldError);
form.addEventListener("change", clearFieldError);

// Đọc form bằng FormData rồi chuyển đúng kiểu dữ liệu (FormData luôn trả về chuỗi)
function readForm() {
  const fd = new FormData(form);
  return {
    name: fd.get("name").trim(),
    category: fd.get("category"),
    cuisine: fd.get("cuisine"),
    time: fd.get("time") === "" ? NaN : Number(fd.get("time")),
    difficulty: fd.get("difficulty"),
    servings: Number(fd.get("servings")),
    favorite: fd.get("favorite") === "on",       // checkbox không tick → null
    ingredients: fd.get("ingredients")
      .split("\n")                               // mỗi dòng một nguyên liệu
      .map((line) => line.trim())
      .filter(Boolean),                          // bỏ dòng trống ("" là falsy)
    note: fd.get("note").trim(),
  };
}

/* ---------- 18. FR09 + FR11 · Submit: thêm mới hoặc cập nhật ---------- */
form.addEventListener("submit", (event) => {
  event.preventDefault();                         // chặn trình duyệt tải lại trang

  const data = readForm();
  const errors = validate(data);
  showErrors(errors);
  if (Object.keys(errors).length > 0) {
    form.querySelector(".invalid").focus();       // đưa con trỏ tới ô lỗi đầu tiên
    toast("Vui lòng sửa các ô đang báo lỗi");
    return;
  }

  const editingId = Number(form.elements.id.value); // ô ẩn rỗng → 0 (falsy) = thêm mới
  if (editingId) {
    const recipe = recipes.find((r) => r.id === editingId);
    Object.assign(recipe, data);                  // ghi đè các trường đã sửa, giữ id/image/source
    toast(`Đã cập nhật “${recipe.name}”`);
  } else {
    const newRecipe = { id: Date.now(), ...data };
    recipes.push(newRecipe);
    toast(`Đã thêm “${newRecipe.name}”`);
  }

  form.reset();                                   // kích hoạt sự kiện reset → về chế độ thêm
  refresh();
  document.querySelector("#recipes").scrollIntoView();
});

function startEdit(recipe) {
  form.elements.id.value = recipe.id;
  form.elements.name.value = recipe.name;
  form.elements.category.value = recipe.category;
  form.elements.cuisine.value = recipe.cuisine;
  form.elements.time.value = recipe.time;
  form.elements.difficulty.value = recipe.difficulty;
  form.elements.servings.value = recipe.servings;
  form.elements.favorite.checked = recipe.favorite;
  form.elements.ingredients.value = recipe.ingredients.join("\n");
  form.elements.note.value = recipe.note || "";
  servingsOutput.textContent = recipe.servings;

  formTitle.textContent = `Sửa công thức: ${recipe.name}`;
  submitBtn.textContent = "✓ Lưu thay đổi";
  showErrors({});
  document.querySelector("#form-section").scrollIntoView();
  form.elements.name.focus();
}

// Nút "Làm mới form" (type=reset) → quay về chế độ thêm mới
form.addEventListener("reset", () => {
  // sự kiện reset chạy TRƯỚC khi trình duyệt xóa giá trị → chờ một nhịp
  setTimeout(() => {
    form.elements.id.value = "";
    formTitle.textContent = "Thêm công thức mới";
    submitBtn.textContent = "＋ Thêm công thức";
    servingsOutput.textContent = servingsInput.value;
    showErrors({});
  });
});

/* ---------- 19. Thông báo toast tự ẩn ---------- */
let toastTimer;
function toast(message) {
  toastBox.textContent = message;
  toastBox.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastBox.hidden = true), 2600);
}

/* ---------- 20. FR12 · Public API TheMealDB ---------- */
// Quy đổi quốc gia (strArea) của API về 4 nhóm ẩm thực của ứng dụng
function mapCuisine(area) {
  const asia = ["Chinese", "Japanese", "Thai", "Indian", "Malaysian", "Filipino", "Vietnamese", "Korean", "Turkish", "Saudi Arabian", "Syrian"];
  const europe = ["British", "French", "Italian", "Spanish", "Greek", "Irish", "Dutch", "Polish", "Portuguese", "Croatian", "Russian", "Ukrainian", "Norwegian", "Slovakian"];
  if (area === "Vietnamese") return "Việt Nam";
  if (asia.includes(area)) return "Châu Á";
  if (europe.includes(area)) return "Châu Âu";
  return "Khác";
}

function mapCategory(category) {
  if (category === "Dessert") return "Tráng miệng";
  if (category === "Side" || category === "Starter") return "Món phụ";
  return "Món chính";
}

// Chuyển một object "meal" của API về đúng cấu trúc công thức của RecipeBox (mục 2.1)
function mealToRecipe(meal) {
  const ingredients = Array.from({ length: 20 }, (_, i) => meal[`strIngredient${i + 1}`])
    .filter((item) => item && item.trim())
    .map((item) => item.trim());
  return {
    id: Date.now(),
    name: meal.strMeal,
    category: mapCategory(meal.strCategory),
    cuisine: mapCuisine(meal.strArea),
    time: 45,                                     // API không có thời gian nấu → giá trị mặc định
    difficulty: "Vừa",
    servings: 4,
    favorite: false,
    ingredients: ingredients.length > 0 ? ingredients : ["(chưa rõ)"],
    note: `Thêm từ TheMealDB (${meal.strArea || "không rõ quốc gia"}). Hãy sửa lại thời gian nấu cho đúng.`,
    image: meal.strMealThumb || "",
    source: "TheMealDB",
    apiId: meal.idMeal,
  };
}

function showApiState(type, message) {
  apiState.hidden = false;
  apiState.className = `state ${type}`;
  apiState.innerHTML = type === "loading"
    ? `<div class="spinner"></div><p>${escapeHTML(message)}</p>`
    : `<p>${type === "error" ? "⚠ " : ""}${escapeHTML(message)}</p>`;
}

function renderApiResults() {
  apiList.innerHTML = apiResults.map((meal, index) => {
    const count = Array.from({ length: 20 }, (_, i) => meal[`strIngredient${i + 1}`])
      .filter((item) => item && item.trim()).length;
    const added = recipes.some((r) => r.apiId === meal.idMeal);
    return `
      <li>
        <img src="${escapeHTML(meal.strMealThumb)}/preview" alt="${escapeHTML(meal.strMeal)}" loading="lazy">
        <div class="info">
          <strong>${escapeHTML(meal.strMeal)}</strong>
          <span>${escapeHTML(meal.strArea || "Không rõ")} · ${count} nguyên liệu</span>
        </div>
        <button class="btn btn-ghost btn-small" type="button" data-index="${index}" ${added ? "disabled" : ""}>
          ${added ? "✓ Đã có" : "＋ Thêm"}
        </button>
      </li>`;
  }).join("");
}

apiForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const keyword = apiInput.value.trim();
  if (keyword === "") {
    showApiState("error", "Hãy nhập tên món bằng tiếng Anh, ví dụ: chicken.");
    apiInput.focus();
    return;
  }

  apiList.innerHTML = "";
  showApiState("loading", `Đang tìm “${keyword}” trên TheMealDB…`);
  try {
    const res = await fetch(API_URL + encodeURIComponent(keyword)); // mã hóa dấu cách, & …
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();                // { meals: [...] } hoặc { meals: null }

    if (!data.meals) {
      apiResults = [];
      showApiState("empty", `Không tìm thấy món nào cho “${keyword}”. Thử từ khóa tiếng Anh khác nhé.`);
      return;
    }
    apiResults = data.meals.slice(0, API_LIMIT);
    apiState.hidden = true;
    renderApiResults();
  } catch (error) {
    apiResults = [];
    const reason = navigator.onLine === false ? "máy đang mất mạng" : error.message;
    showApiState("error", `Không gọi được TheMealDB (${reason}). Kiểm tra kết nối Internet rồi thử lại.`);
  }
});

// Nút "Thêm" được tạo động → event delegation trên danh sách kết quả
apiList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-index]");
  if (!button || button.disabled) return;
  const meal = apiResults[Number(button.dataset.index)];
  const recipe = mealToRecipe(meal);
  recipes.push(recipe);
  refresh();
  renderApiResults();                             // nút đổi thành "✓ Đã có"
  toast(`Đã thêm “${recipe.name}” từ TheMealDB`);
});

/* ---------- 21. FR11 · Khôi phục dữ liệu gốc ---------- */
document.querySelector("#reset-data").addEventListener("click", () => {
  if (!confirm("Xóa mọi thay đổi và tải lại dữ liệu gốc từ recipes.json?")) return;
  localStorage.removeItem(STORAGE_KEY);
  form.reset();
  loadRecipes();
});

/* ---------- 22. Khởi động ứng dụng ---------- */
if (loadFromStorage()) {
  refresh();
} else {
  loadRecipes();
}
