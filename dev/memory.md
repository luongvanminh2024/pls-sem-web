# Memory: Dev (lập trình) — `dev/`

> Cập nhật lần cuối: 16-12-2026. Mục lục chung: `../memory.md`.

## Trạng thái

- Commit/push gần nhất: (chưa có)

🟡 Đã có kế hoạch kỹ thuật `plan.md` (sau buổi phỏng vấn 12 câu ngày 16-12-2026). **Chưa viết dòng code nào.**

## File trong thư mục

- `plan.md`: kiến trúc, công nghệ, quy ước code, kiểm thử, chịu lỗi mạng, và thứ tự bước D0.1 → D8. **Đọc file này trước khi code.**

## Quyết định (chi tiết ở `plan.md` mục 1)

- Giao diện: Vite + React + TypeScript (SPA), React Flow, Zustand, TanStack Query, i18next.
- Django + Ninja, 4 tầng API → Service → Repository → Adapter. Mọi dữ liệu đi qua Django; giao diện chỉ dùng Supabase cho cửa sổ đăng nhập (qua adapter).
- R: dịch vụ riêng (plumber + mirai), không biết CSDL, không gọi về Django, chỉ biết `HMAC_SECRET`. Django chủ động hỏi R.
- Nơi chạy R: máy bạn → Render Free (thử nghiệm) → host riêng (chính thức).
- Kiểu "cắm thêm phương pháp" (Strategy + Registry) ở cả 3 nơi; schema mô hình/kết quả chung có phiên bản.
- Bảng mẫu thiết kế cho Django và giao diện: `plan.md` mục 7a. Phiếu việc dùng **State** (máy trạng thái một chỗ) + **Observer nội bộ** (sự kiện `job_finished`/`job_failed`, các bộ xử lý độc lập); trình duyệt hỏi định kỳ, **không** dùng R đẩy thông báo (16-12-2026).
- Monorepo: `apps/web`, `apps/api`, `apps/r-engine`, `packages/schemas`, `packages/i18n`, `infra`.
- Comment, docstring, commit bằng **tiếng Anh**.
- Ba môi trường; máy bạn chạy không cần Supabase (PostgreSQL + MinIO + đăng nhập giả).
- Lỗi: Sentry cho Django; lỗi R do Django ghi vào `app_errors`; trình duyệt không ghi lỗi vào CSDL.
- Kiểm thử *(sửa 16-12-2026)*: **trong lúc code chưa viết unit test**, kiểm tra bằng tay theo từng bước; CI chỉ chạy lint + kiểm tra kiểu + dựng thử trên `main`.
- Commit/push *(16-12-2026)*: xong **một tính năng đủ lớn** thì dừng, commit + push lên `luongvanminh2024/pls-sem-web` với lời commit **tiếng Anh** nói rõ tính năng, rồi cập nhật file memory này và `../memory.md`. Điểm push gợi ý: `plan.md` cuối bảng D0; quy ước: mục 10a.

## Bước tiếp theo

- **D0.1** trong `plan.md`: dựng khung monorepo. Nhớ luật `../CLAUDE.md`: mỗi lần một bước, xong thì dừng chờ xác nhận.

## Nhắc người dùng (đừng quên)

- ⏰ **Bước D0.18 (sau khi bản thử nghiệm chạy ổn trên Vercel, xong D0.15): nhắc người dùng (1) viết unit test cho phần đã làm, (2) chuyển từ A1 sang A2** (nhánh riêng + PR + bảo vệ `main`, chỉ gộp khi CI xanh). Người dùng dặn ngày 16-12-2026.

## Còn mở

- Thời gian bootstrap thật trên Render (ước 2–5 phút cho 2000 lần, n ≈ 350): đo ở D0.17 rồi ghi số vào đây.
- Sentry cho giao diện: làm sau.
- `infra/docker-compose.host.yml` cho host riêng: làm ở D8.
