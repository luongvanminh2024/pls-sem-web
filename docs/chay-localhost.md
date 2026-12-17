# Chạy PLS-SEM (SemInR) Web trên máy của bạn (localhost)

Tài liệu này giúp bạn tự chạy toàn bộ web app trên máy, không cần mạng của Vercel, Supabase hay Render.
Bản trên máy dùng **cấu hình riêng**, tách hẳn với bản test trên mạng (xem mục 6).

## 1. Cần cài sẵn (chỉ làm một lần)

| Phần mềm | Để làm gì | Kiểm tra đã có chưa (gõ trong PowerShell) |
|---|---|---|
| Docker Desktop | Chạy 5 hộp: cơ sở dữ liệu, kho file, máy R, Django, giao diện | Mở Docker Desktop, chờ chữ "Engine running" ở góc dưới |
| Node.js 24 | Chạy lệnh tạo file cấu hình lần đầu | `node -v` (ra `v24...`) |
| Git | Lấy code về | `git --version` |

Máy cần Internet ở lần chạy đầu (để tải các thư viện) và khi lấy dữ liệu từ link Google Sheets / OneDrive.

## 2. Lần đầu tiên

Mở PowerShell trong thư mục dự án (`D:\ClaudeWorkspace\WebSmartPLS_SEMINR`), rồi chạy lần lượt:

```powershell
node infra/scripts/init-env.mjs
```

Lệnh này tạo file `infra/.env` với mật khẩu ngẫu nhiên chỉ dùng trên máy. Bạn **không cần sửa gì** trong file này, và file không bao giờ được đưa lên GitHub. Nếu file đã có, lệnh để nguyên.

```powershell
docker compose -f infra/docker-compose.yml up -d --build
```

Lần đầu mất khoảng 5–10 phút, chủ yếu để build hộp máy R (cài seminr, readxl, haven, writexl…). Những lần sau chỉ vài giây.

## 3. Mở web app

| Địa chỉ | Là gì |
|---|---|
| http://localhost:5173 | **Web app** (trang đầu) |
| http://localhost:5173/#upload | Màn hình "Tải dữ liệu khảo sát": tải file hoặc lấy dữ liệu từ link |
| http://localhost:8001/api/docs | Trang thử API của Django (Swagger) |
| http://localhost:8001/api/health | Django còn sống không: phải thấy `"status": "ok"` |
| http://localhost:8000/health | Máy R còn sống không: phải thấy `"status":"ok"` |

Xem các hộp đang chạy:

```powershell
docker compose -f infra/docker-compose.yml ps
```

Cả 5 dòng `postgres`, `seaweedfs`, `r-engine`, `api`, `web` phải ở trạng thái `Up` (hai hộp `postgres`, `seaweedfs`, `r-engine` có thêm `healthy`).

## 4. Dừng và chạy lại

Dừng (dữ liệu đã tải lên vẫn giữ):

```powershell
docker compose -f infra/docker-compose.yml down
```

Chạy lại lần sau:

```powershell
docker compose -f infra/docker-compose.yml up -d
```

Xoá sạch dữ liệu trên máy (cơ sở dữ liệu và file đã tải lên) để làm lại từ đầu:

```powershell
docker compose -f infra/docker-compose.yml down -v
```

## 5. Khi code thay đổi (sau khi kéo code mới về bằng `git pull`)

Các hộp chép code vào bên trong lúc build, nên đổi code thì phải build lại hộp tương ứng:

| Đổi ở đâu | Lệnh |
|---|---|
| Giao diện (`apps/web`, `packages/i18n`) hoặc Django (`apps/api`) | `docker compose -f infra/docker-compose.yml up -d --build api web` |
| Máy R (`apps/r-engine`, kể cả thêm thư viện R mới) | `docker compose -f infra/docker-compose.yml up -d --build r-engine` |
| Không chắc đổi chỗ nào | `docker compose -f infra/docker-compose.yml up -d --build` (build lại hết, an toàn nhất) |

Django tự cập nhật cấu trúc cơ sở dữ liệu (migrate) mỗi lần hộp `api` khởi động, bạn không cần chạy thêm gì.

## 6. Cấu hình trên máy khác gì cấu hình trên mạng?

Có **hai bộ cấu hình riêng**, không dùng chung:

| | Trên máy (localhost) | Bản test trên mạng |
|---|---|---|
| File cấu hình | `infra/.env` (do lệnh `init-env.mjs` tự tạo) | `infra/.env.test` (bạn tự điền khoá Supabase, Render…) và phần Environment Variables trên trang Vercel |
| Cơ sở dữ liệu | PostgreSQL chạy trong Docker | Supabase |
| Kho file | SeaweedFS chạy trong Docker | Supabase Storage |
| Máy R | Hộp `r-engine` trên máy | Vercel, dự phòng Render |
| Django, giao diện | Hộp `api`, `web` trên máy | Vercel (tự cập nhật khi push lên `main`) |

Hai bộ không ảnh hưởng nhau: dữ liệu bạn tải lên localhost chỉ nằm trên máy bạn, không lên Supabase. Sửa `infra/.env.test` cũng không làm thay đổi bản trên máy.

Bạn **không cần** điền khoá nào để chạy trên máy. Chỉ khi nào cần sửa cấu hình mạng thì mới đụng tới `infra/.env.test`. Khi điền, thay cả dấu ngoặc của chỗ giữ chỗ. Ví dụ mật khẩu là `abcD123!`:

- Trước: `postgresql://u:[YOUR-PASSWORD]@host`
- Đúng: `postgresql://u:abcD123!@host`
- Sai: `postgresql://u:[abcD123!]@host`

## 7. Lỗi thường gặp

| Bạn thấy | Cách xử lý |
|---|---|
| `error during connect` hoặc `cannot find the file specified` khi chạy `docker compose` | Docker Desktop chưa mở. Mở Docker Desktop, chờ "Engine running", chạy lại lệnh |
| `S3_ACCESS_KEY missing - run node infra/scripts/init-env.mjs first` | Chưa tạo `infra/.env`: chạy `node infra/scripts/init-env.mjs` |
| `port is already allocated` (cổng 5173, 8000, 8001, 5432, 8333 hoặc 9333) | Có chương trình khác đang dùng cổng đó (ví dụ một bản PostgreSQL khác, hoặc `npm run dev` đang chạy). Tắt chương trình đó rồi chạy lại |
| Web mở được nhưng không thấy tính năng mới | Hộp đang chạy code cũ: chạy lệnh build lại ở mục 5 |
| Tải file lên báo "Máy tính toán chưa sẵn sàng" | Máy R đang khởi động (khoảng 20 giây sau khi chạy). Chờ một chút rồi thử lại; xem `http://localhost:8000/health` |
| Lấy dữ liệu từ link báo "chưa được chia sẻ" | Trong Google Sheets / Excel online, bấm Chia sẻ và chọn "Bất kỳ ai có đường liên kết" |
| Muốn xem nhật ký lỗi | `docker compose -f infra/docker-compose.yml logs --tail 100 api` (đổi `api` thành `r-engine` hay `web` để xem hộp khác) |

Chi tiết kỹ thuật hơn (cách các hộp nối với nhau, diễn tập lỗi) nằm ở `infra/README.md`.
