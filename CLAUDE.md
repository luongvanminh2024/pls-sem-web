# Quy tắc dự án: PLS-SEM (SemInR) Web

Tên chính thức của web app là **PLS-SEM (SemInR) Web** (dùng đúng cách viết này trên giao diện, tài liệu và file xuất).

Kế hoạch chi tiết nằm ở `doc/plan.md`.

## Quy tắc bắt buộc

1. **Ngôn ngữ giao diện**: mặc định tiếng Việt, có nút chuyển sang tiếng Anh. Mọi chữ hiện trên giao diện (nhãn, nút, thông báo, lỗi, tên cột trong bảng kết quả, nội dung file xuất) phải đặt trong file ngôn ngữ (ví dụ `vi.json` và `en.json`), **không viết thẳng vào code**. Mỗi khi thêm chữ mới thì phải thêm vào cả hai file.
2. **Giải thích trước mỗi thay đổi lớn**: trước khi làm một thay đổi lớn (thêm màn hình, đổi cấu trúc dữ liệu, đổi công nghệ, cài thêm thư viện, đụng tới Supabase hoặc máy chủ R), hãy giải thích cho người dùng bằng lời đơn giản, tiếng Việt, không dùng thuật ngữ khó: sẽ làm gì, vì sao, ảnh hưởng ra sao.
3. **Không bao giờ đưa key hay mật khẩu vào code hoặc in ra màn hình**: mọi key, mật khẩu, token (Supabase, Vercel, máy chủ R…) chỉ để trong biến môi trường hoặc file `.env` (file này phải nằm trong `.gitignore` và không bao giờ commit). Không in chúng ra terminal, log, thông báo lỗi hay tin nhắn. Nếu cần key mà chưa có, hãy hỏi người dùng cách cung cấp, đừng tự đặt.
4. **Làm từng bước nhỏ theo `doc/plan.md`**: mỗi lần chỉ làm **một bước** trong kế hoạch, theo đúng thứ tự. Làm xong thì báo kết quả, hướng dẫn người dùng cách kiểm tra theo mục "Kiểm tra" của bước đó, rồi **dừng lại chờ người dùng xác nhận** trước khi sang bước tiếp theo.

## Công nghệ đã chốt

- Giao diện: React + React Flow, đưa lên Vercel.
- Tính toán: R + gói seminr, đóng gói bằng Docker (chạy trên máy người dùng trước, sau đưa lên Render, Fly.io hoặc Cloud Run). Không dùng Python cho phần tính toán.
- Lưu trữ và đăng nhập admin: Supabase.
