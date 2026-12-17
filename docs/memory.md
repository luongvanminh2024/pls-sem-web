# Memory: BA (phân tích yêu cầu, kế hoạch) — `docs/`

> Cập nhật lần cuối: 17-12-2026 20:11:49 (giờ Việt Nam, UTC+07:00). Mục lục chung: `../memory.md`.

## Trạng thái

✅ Kế hoạch đầy đủ ở `plan.md`: ý tưởng, công nghệ, các màn hình M1–M10 và A1–A6, dữ liệu lưu trong Supabase, thứ tự làm (giai đoạn 0–8), chức năng tương lai, câu hỏi còn mở.

## File trong thư mục

- `plan.md`: kế hoạch chính, nguồn gốc của mọi bước làm.
- `mau-giao-dien-so-do.png`, `mau-bien-dieu-tiet.png`, `mau-bien-dieu-tiet-cb-sem.png`: ảnh mẫu sơ đồ và biến điều tiết dùng làm tham khảo.

## Quyết định đã chốt (chi tiết trong `plan.md`)

- Tên app: **PLS-SEM (SemInR) Web**.
- Không cần đăng nhập để dùng; tự đăng ký bằng email, Google, Microsoft (Apple tạm bỏ).
- Tính toán bằng R + seminr (Docker); Django làm máy chủ ứng dụng; Supabase lưu trữ; React + React Flow làm giao diện, đưa lên Vercel.
- Giao diện chính thức: bản Creative (`design/prototype-creative/`); prototype gốc đã xoá 16-12-2026.
- 16-12-2026: thư mục đổi tên `doc/` → `docs/`.

## Bước tiếp theo

- Không có việc BA đang dở. Khi có quyết định mới thì sửa `plan.md` và ghi một dòng ở đây.

## Còn mở

- Xem `plan.md` mục 8 (tên miền, sửa mô hình đã lưu, bảng Google Sheet không mở chia sẻ…).

## Mong muốn sau này (chưa lên kế hoạch)

- **Ứng dụng cài trên máy (desktop)** *(17-12-2026, chỉ là mong muốn, chưa lên kế hoạch)*: đóng gói thành app chạy thẳng trên máy (Tauri hoặc Electron), mang theo Django + R bên trong, dữ liệu nằm lại trên máy người dùng, app hỏi máy chủ của người dùng để kiểm tra bản quyền.
