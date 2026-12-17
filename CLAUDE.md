# Quy tắc dự án: PLS-SEM (SemInR) Web

Tên chính thức của web app là **PLS-SEM (SemInR) Web** (dùng đúng cách viết này trên giao diện, tài liệu và file xuất).

> **AI đọc trước tiên:** mở `memory.md` (cùng thư mục với file này) để biết dự án đang làm tới đâu, rồi mở `memory.md` trong thư mục của giai đoạn đang làm (`docs/`, `design/`…).

Kế hoạch chức năng nằm ở `docs/plan.md`; kế hoạch kỹ thuật (kiến trúc, quy ước code, thứ tự bước D0–D8) nằm ở `dev/plan.md`.

Thiết kế giao diện: **chỉ có một prototype chính thức** là `design/prototype-creative/` (đặc tả `design/design-creative.md`). Prototype gốc `design/prototype/` và ảnh chụp `design/screenshots/` **đã xoá ngày 16-12-2026**; nếu cần xem lại thì lấy từ lịch sử git.

## Quy tắc bắt buộc

1. **Ngôn ngữ giao diện**: mặc định tiếng Việt, có nút chuyển sang tiếng Anh. Mọi chữ hiện trên giao diện (nhãn, nút, thông báo, lỗi, tên cột trong bảng kết quả, nội dung file xuất) phải đặt trong file ngôn ngữ (ví dụ `vi.json` và `en.json`), **không viết thẳng vào code**. Mỗi khi thêm chữ mới thì phải thêm vào cả hai file.
2. **Giải thích trước mỗi thay đổi lớn**: trước khi làm một thay đổi lớn (thêm màn hình, đổi cấu trúc dữ liệu, đổi công nghệ, cài thêm thư viện, đụng tới Supabase hoặc máy chủ R), hãy giải thích cho người dùng bằng lời đơn giản, tiếng Việt, không dùng thuật ngữ khó: sẽ làm gì, vì sao, ảnh hưởng ra sao.
3. **Không bao giờ đưa key hay mật khẩu vào code hoặc in ra màn hình**: mọi key, mật khẩu, token (Supabase, Vercel, máy chủ R…) chỉ để trong biến môi trường hoặc file `.env` (file này phải nằm trong `.gitignore` và không bao giờ commit). Không in chúng ra terminal, log, thông báo lỗi hay tin nhắn. Nếu cần key mà chưa có, hãy hỏi người dùng cách cung cấp, đừng tự đặt.
4. **Làm từng bước nhỏ theo `dev/plan.md` (mục 14)**: mỗi lần chỉ làm **một bước** trong kế hoạch, theo đúng thứ tự. Làm xong thì báo kết quả, hướng dẫn người dùng cách kiểm tra theo mục "Kiểm tra" của bước đó, rồi **dừng lại chờ người dùng xác nhận** trước khi sang bước tiếp theo.
5. **Tính toán thống kê: ưu tiên R trước, Python sau**: mọi công thức và phép tính thống kê (PLS-SEM, CB-SEM, bootstrap, IPMA, NCA, ANN, fsQCA, Bayes-SEM, MASEM…) phải làm bằng R (trong hộp Docker R) trước tiên. **Chỉ dùng Python khi R không làm được**; khi đó phải giải thích cho người dùng vì sao R không làm được và chờ người dùng đồng ý trước khi dùng Python. Django (Python) chỉ lo phần máy chủ ứng dụng (chuyển yêu cầu, tài khoản, giới hạn, nhật ký, crawl), không tự tính số liệu thống kê.
6. **Commit và push theo từng tính năng** *(16-12-2026)*: code xong **một tính năng đủ lớn** thì dừng code, commit và push lên GitHub (`luongvanminh2024/pls-sem-web`). Lời commit **bằng tiếng Anh**, nói rõ đã xong tính năng gì (kiểu `feat(web): ...`). Không code hết rồi mới push, để người dùng dễ theo dõi và quay lại bản cũ khi cần. Sau mỗi lần push, cập nhật `memory.md` (gốc) và `dev/memory.md`. Chi tiết: `dev/plan.md` mục 10a.
7. **Unit test để sau** *(16-12-2026)*: trong lúc code chưa viết unit test, chỉ kiểm tra bằng tay theo cột "Kiểm tra". Tới bước dùng pull request (**D0.18** trong `dev/plan.md`, *17-12-2026: dời xuống cuối kế hoạch, sau D8, ngay trước khi chạy thật*) thì **nhắc người dùng** viết unit test. Cho tới đó vẫn đẩy thẳng lên `main` theo từng tính năng. **Ngoại lệ:** số vàng của R (`apps/r-engine/tests/`, ví dụ 9 hệ số mobi) viết ngay và chạy trong CI; mỗi phân tích R mới thì thêm số vàng.
8. **Ghi giờ khi cập nhật memory** *(16-12-2026)*: mỗi lần sửa một file `memory.md` (gốc, `docs/`, `design/`, `dev/`), dòng "Cập nhật lần cuối" phải ghi đủ ngày và giờ:phút:giây theo giờ Việt Nam, dạng `dd-mm-yyyy HH:MM:SS (giờ Việt Nam, UTC+07:00)`, ví dụ `16-12-2026 22:58:10 (giờ Việt Nam, UTC+07:00)`. Lấy giờ thật của máy lúc sửa (lệnh `date '+%d-%m-%Y %H:%M:%S'`), không đoán.
9. **Hướng dẫn thay chỗ giữ chỗ phải có ví dụ cụ thể** *(17-12-2026)*: mỗi khi nhờ người dùng thay một chỗ giữ chỗ (ví dụ `[YOUR-PASSWORD]`, `<project-ref>`) trong file `.env`, ghi chú, tài liệu hay tin nhắn, phải kèm ví dụ trước/sau cho thấy **xoá luôn cả dấu ngoặc**. Ví dụ mật khẩu `abcD123!`: trước `postgresql://u:[YOUR-PASSWORD]@host`, đúng `postgresql://u:abcD123!@host`, sai `postgresql://u:[abcD123!]@host`.

## Công nghệ đã chốt

- Giao diện: React + React Flow, đưa lên Vercel.
- Tính toán PLS-SEM: R + gói seminr, đóng gói bằng Docker (chạy trên máy người dùng trước, thử nghiệm trên Render, chính thức trên host riêng của người dùng). Không dùng Python để tính PLS-SEM. Kiến trúc chi tiết: `dev/plan.md`.
- Máy chủ ứng dụng: Python + Django, chạy trên Vercel (đứng giữa giao diện và R; giữ khoá quản trị Supabase; giới hạn số lần chạy; việc định kỳ; sau này crawl và text mining). Nhớ giới hạn thời gian mỗi yêu cầu của Vercel (5 phút ở gói miễn phí).
- Lưu trữ và đăng nhập admin: Supabase.
