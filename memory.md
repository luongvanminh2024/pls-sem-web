# Memory: PLS-SEM (SemInR) Web — đang làm tới đâu

> File này là **mục lục trạng thái** của cả dự án. AI đọc file này trước, rồi mở `memory.md` của giai đoạn đang làm.
> Giữ ngắn. Mỗi khi xong một việc, sửa dòng "Đang ở đâu" và "Bước tiếp theo", ghi ngày.
> Cập nhật lần cuối: 17-12-2026 22:23:54 (giờ Việt Nam, UTC+07:00) (D1 đã chốt; **D2 Vẽ mô hình code xong 2.1–2.13 và đã sửa theo góp ý đầu tiên của người dùng** (gợi ý tên biến ẩn, icon, hộp Chỉnh sửa dữ liệu, giao diện Jade + phông của prototype), commit cuối 8a16492 (thêm góp ý lần 2: thanh điều khiển khung vẽ); **đang chờ người dùng kiểm tra lại D2** trước khi sang D3).

## Đang ở đâu

| Giai đoạn | Thư mục | Trạng thái | Memory chi tiết |
|---|---|---|---|
| BA (phân tích, kế hoạch) | `docs/` | ✅ Xong bản kế hoạch, vẫn sửa nhỏ khi có quyết định mới | `docs/memory.md` |
| Design (giao diện) | `design/` | 🟡 Gần xong: prototype Creative gần hoàn chỉnh | `design/memory.md` |
| Dev (lập trình) | `dev/` (tài liệu), `apps/`, `packages/`, `infra/` (code) | 🟡 **Xong D0** (D0.1–D0.17): web, Django, R nối trọn vòng; bản thử nghiệm chạy trên Vercel + Render + Supabase, tự cập nhật khi đẩy code lên `main`; CI chỉ chạy phần có đổi, số vàng R chạy trong CI. **D1 đã chốt. D2 Vẽ mô hình: code xong hết các bước (2.1–2.13 và cảnh báo xoá cột của D1), chờ người dùng kiểm tra; việc kiểm tra trên điện thoại thật (2.9) do người dùng làm.** ⏰ Sau D6: nhắc kiểm D0.16 trên Vercel. ⏰ D0.18 (unit test + A2 + bộ chạy thật) ở cuối kế hoạch, sau D8 | `dev/memory.md` |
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
2. Dev: **D1 đã chốt ngày 17-12-2026** (1.1–1.7, 1.9–1.13). Việc còn lại gắn với bước sau: 1.8 (sau 3.1), cảnh báo xoá cột dùng trong biến ẩn (D2), tự áp mã biến cũ (2.7, D5). Chờ người dùng bảo mới làm **D2**, vẫn push thẳng `main`. ⏰ Sau D6: nhắc kiểm D0.16.
3. ⏰ **Bước D0.18 (dời xuống cuối kế hoạch ngày 17-12-2026: sau D8, ngay trước khi chạy thật): nhắc người dùng viết unit test, chuyển từ A1 sang A2** (nhánh riêng + PR) và tạo bộ chạy thật riêng.

## Cách ghi memory (cho AI)

- Mỗi `memory.md` chỉ gồm: **Trạng thái**, **Quyết định**, **Bước tiếp theo**, **Còn mở**. Không chép lại nội dung tài liệu khác, chỉ trỏ tới.
- Xong việc ở giai đoạn nào thì sửa `memory.md` của giai đoạn đó **và** bảng ở trên.
- Khi mở thư mục giai đoạn mới (dev, test, deploy), tạo `memory.md` trong đó và thêm dòng vào bảng.
