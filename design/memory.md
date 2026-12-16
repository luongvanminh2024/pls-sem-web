# Memory: Design (giao diện) — `design/`

> Cập nhật lần cuối: 16-12-2026 19:16:44 (giờ Việt Nam, UTC+07:00). Mục lục chung: `../memory.md`.

## Trạng thái

🟡 Gần xong. **Prototype chính thức duy nhất:** `prototype-creative/` (mở `prototype-creative/index.html` bằng trình duyệt). Các chức năng cơ bản gần như hoàn chỉnh (commit "Thêm bản mockup creative…").

## File trong thư mục

- `design-creative.md`: đặc tả giao diện chính thức (màu, chữ, thành phần, responsive, chân trang). **Đọc file này trước.**
- `design.md`: tài liệu nền, giữ các luật dùng chung, nhất là **khoá sơ đồ 🔒** (vòng tròn, ô, mũi tên, nhãn không được đổi).
- `screens.md`: đặc tả từng màn hình và luồng bấm.
- `design-creative-tokens.json`, `design-creative-a11y.md`: token và bảng tương phản của bản Creative. `design-tokens.json`, `design-a11y.md`: của tài liệu nền.
- `screenshots-creative/`: ảnh chụp prototype (máy tính, `tablet-*`, `phone-*`, bản sáng `*-light`).
- `preview-bang-go/`: bản xem thử riêng một ý tưởng, **chưa áp dụng** vào prototype.

## Quyết định

- 16-12-2026: Chỉ dùng bản Creative. Đã xoá `prototype/` (prototype gốc) và `screenshots/` (ảnh của bản gốc); còn trong lịch sử git.
- 3 chủ đề màu (Jade mặc định, Đen, Xanh dương), mỗi màu có bản sáng và tối.
- Đăng nhập nhanh chỉ Google và Microsoft (Apple tạm bỏ).
- Mọi chữ hiện trên giao diện nằm trong `prototype-creative/i18n.js` (612 khoá, đủ vi và en).

## Bước tiếp theo

- Người dùng duyệt lại prototype Creative; quyết định có áp dụng `preview-bang-go/` hay không.
- Khi chốt xong, chuyển sang Dev (giai đoạn 0 trong `docs/plan.md`).

## Còn mở

- Xem `design-creative.md` mục 7 (Open Questions): bản sáng riêng cho chủ đề Xanh dương, chế độ "theo máy", nền giấy kem hay trắng xanh nhạt.
- Bộ icon chính thức (đang dùng ký tự Unicode), logo chính thức.
