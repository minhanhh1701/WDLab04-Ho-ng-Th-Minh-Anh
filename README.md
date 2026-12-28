# WDLab04 – JavaScript, DOM, Events & API

Sinh viên: **Hoàng Thị Minh Anh** – MSSV **23110002**
Môn: Thiết Kế Web (Web Design)

Repository gồm hai ứng dụng viết bằng HTML, CSS và **JavaScript thuần (Vanilla JS)**, không dùng framework hay thư viện JS.

| Thư mục | Nội dung |
|---|---|
| `ReadNest-extended/` | Ứng dụng quản lý tủ sách theo Instruction, mở rộng thêm 7 tính năng (Phần 1) |
| `RecipeBox/` | Ứng dụng quản lý công thức nấu ăn, đáp ứng FR01–FR12 (Phần 2) |

## Tính năng thêm vào ReadNest (Phần 1)

| Mã | Tính năng | Nhóm |
|---|---|---|
| F1 | Chế độ tối, nhớ lựa chọn bằng localStorage | A |
| F2 | Cập nhật tiến độ đọc (+10 trang / ô nhập số trang), đủ trang tự chuyển "Đã đọc" | A |
| F3 | Phím tắt: `/` vào ô tìm kiếm, `Esc` xóa từ khóa | A |
| F4 | Tìm kiếm có debounce 300 ms, hiện "Đang tìm…" | A |
| F6 | Phân trang 8 cuốn/trang, đổi bộ lọc thì về trang 1 | B |
| F7 | Hoàn tác xóa trong 5 giây | B |
| F9 | Biểu đồ thanh ngang số sách theo thể loại | B |

## RecipeBox (Phần 2)

- Dữ liệu ban đầu: `RecipeBox/data/recipes.json` (12 công thức), lưu thay đổi bằng `localStorage`.
- Thống kê, tìm theo tên hoặc nguyên liệu, lọc theo loại món / độ khó / yêu thích, sắp xếp, yêu thích, hộp thoại chi tiết, form thêm/sửa có kiểm tra dữ liệu, xóa có xác nhận, khôi phục dữ liệu gốc.
- Tìm món trên Public API **TheMealDB** và thêm vào danh sách.

## Cách chạy

Ứng dụng dùng `fetch` để đọc file JSON nên phải chạy qua web server (không mở bằng `file://`).

- **VS Code:** cài tiện ích *Live Server*, chuột phải `index.html` của từng ứng dụng → *Open with Live Server*.
- **Terminal:** tại thư mục repository chạy `python -m http.server 5500`, rồi mở
  - http://localhost:5500/ReadNest-extended/
  - http://localhost:5500/RecipeBox/

Phần tìm trên TheMealDB / Open Library cần kết nối Internet.
