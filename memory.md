# Memory: PLS-SEM (SemInR) Web — đang làm tới đâu

> File này là **mục lục trạng thái** của cả dự án. AI đọc file này trước, rồi mở `memory.md` của giai đoạn đang làm.
> Giữ ngắn. Mỗi khi xong một việc, sửa dòng "Đang ở đâu" và "Bước tiếp theo", ghi ngày.
> Cập nhật lần cuối: 17-12-2026 08:08:19 (giờ Việt Nam, UTC+07:00) (nối GitHub cho 2 dự án Vercel thử nghiệm, bỏ qua lần dựng không đụng code).

## Đang ở đâu

| Giai đoạn | Thư mục | Trạng thái | Memory chi tiết |
|---|---|---|---|
| BA (phân tích, kế hoạch) | `docs/` | ✅ Xong bản kế hoạch, vẫn sửa nhỏ khi có quyết định mới | `docs/memory.md` |
| Design (giao diện) | `design/` | 🟡 Gần xong: prototype Creative gần hoàn chỉnh | `design/memory.md` |
| Dev (lập trình) | `dev/` (tài liệu), `apps/`, `packages/`, `infra/` (code) | 🟡 Đang code giai đoạn D0: **xong D0.1–D0.17** (khung monorepo, giao diện `apps/web`, VI/EN, schema chung, R trong Docker, PLS mobi khớp seminr, R nhận phiếu có chữ ký và không giữ trạng thái, R chạy được trên Vercel: 2000 bootstrap 25 giây, khung Django có `/api/health` và `/api/docs`, một lệnh `docker compose` chạy cả hệ thống, bảng CSDL và máy trạng thái phiếu), đang D0.15 (code xong; chờ người dùng tạo Supabase/Sentry/Render và điền `infra/.env.test`) và D0.16 (code xong, chờ đưa lên Vercel). Push theo từng tính năng (commit tiếng Anh), cập nhật memory sau mỗi lần push. ⏰ Bước D0.18: nhắc viết unit test + chuyển A1 → A2 | `dev/memory.md` |
| Test (kiểm thử) | chưa có | ⏳ Chưa bắt đầu | tạo `memory.md` khi bắt đầu |
| Deploy (đưa lên mạng) | chưa có | ⏳ Chưa bắt đầu | tạo `memory.md` khi bắt đầu |

## Quyết định quan trọng gần đây

- 16-12-2026: **Chỉ dùng prototype Creative** (`design/prototype-creative/`). Prototype gốc `design/prototype/` và ảnh `design/screenshots/` đã xoá (còn trong lịch sử git nếu cần).
- 16-12-2026: Thư mục `doc/` đổi tên thành `docs/`; mọi đường dẫn đã sửa theo.
- 16-12-2026: Có `memory.md` ở gốc (file này) và một `memory.md` trong mỗi thư mục giai đoạn.
- 16-12-2026: **Chốt kiến trúc Dev** sau phỏng vấn 12 câu (`dev/plan.md` mục 1): Vite + React + TS; Django Ninja 4 tầng; mọi dữ liệu qua Django (độc lập khỏi Supabase); R là dịch vụ riêng, không biết CSDL, Django chủ động hỏi R; R chạy máy bạn → Render → host riêng; monorepo; comment tiếng Anh; 3 môi trường; Sentry + bảng `app_errors`; kiểm thử A1.
- 16-12-2026: **R không giữ trạng thái** (tính trọn trong một lần gọi, ghi tiến độ và kết quả vào kho); chọn nơi chạy R bằng `R_BACKEND=vercel|render`; thêm bước D0.7b thử R trên Vercel và D0.11b tự chuyển Vercel → Render nếu Vercel đạt (`dev/plan.md`).
- 16-12-2026: Kho file chạy ở máy và trên host riêng dùng **SeaweedFS** thay MinIO (ảnh Docker MinIO đã bị gỡ).
- 16-12-2026: Dòng "Cập nhật lần cuối" trong mọi memory.md ghi cả giờ:phút:giây (giờ Việt Nam), xem quy tắc 8 trong CLAUDE.md.
- 16-12-2026: Quy ước mới: xong mỗi tính năng đủ lớn thì commit + push lên `luongvanminh2024/pls-sem-web` (lời commit tiếng Anh) và cập nhật memory; trong lúc code chưa viết unit test.

## Bước tiếp theo

1. Chốt nốt phần Design (xem `design/memory.md`, mục "Còn mở").
2. Dev: kiểm **D0.16** sau 03:00 ngày 18-12-2026 (dòng `cron_daily`), rồi **D0.18**: dừng, nhắc viết unit test và chuyển A2. Bản thử nghiệm: https://plsweb-web-test.vercel.app (tự cập nhật khi đẩy code lên `main`).
3. ⏰ **Bước D0.18 (sau khi bản thử nghiệm chạy ổn trên Vercel): nhắc người dùng viết unit test và chuyển từ A1 sang A2** (nhánh riêng + PR).

## Cách ghi memory (cho AI)

- Mỗi `memory.md` chỉ gồm: **Trạng thái**, **Quyết định**, **Bước tiếp theo**, **Còn mở**. Không chép lại nội dung tài liệu khác, chỉ trỏ tới.
- Xong việc ở giai đoạn nào thì sửa `memory.md` của giai đoạn đó **và** bảng ở trên.
- Khi mở thư mục giai đoạn mới (dev, test, deploy), tạo `memory.md` trong đó và thêm dòng vào bảng.
