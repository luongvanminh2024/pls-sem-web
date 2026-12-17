# Kế hoạch Dev: PLS-SEM (SemInR) Web

> Lập ngày 16-12-2026, sau buổi phỏng vấn 12 câu với người dùng (xem mục 1).
> **Sửa 16-12-2026 (chiều):** R chuyển sang chạy **không giữ trạng thái** và chọn được nơi chạy R bằng cấu hình (`R_BACKEND=vercel|render`), có thể tự chuyển Vercel → Render khi lỗi (mục 1 dòng 5c, mục 2.1, 6, 12a, 14). Người dùng đồng ý.
> File này nói **làm bằng gì, chia code thế nào, làm theo thứ tự nào**. Còn **làm cái gì** (màn hình, chức năng, dữ liệu) vẫn nằm ở `../docs/plan.md`; giao diện theo `../design/design-creative.md` và prototype `../design/prototype-creative/`.
> Quy tắc làm việc giữ nguyên như `../CLAUDE.md`: mỗi lần chỉ làm **một bước**, xong thì báo kết quả, hướng dẫn kiểm tra, rồi **dừng chờ xác nhận**.

---

## 1. Các quyết định đã chốt (phỏng vấn 16-12-2026)

| # | Câu hỏi | Đã chốt | Lý do ngắn |
|---|---|---|---|
| 1 | Quy mô | 100–300 người năm đầu. Thiết kế cho **mức vừa**: chạy gói miễn phí, nhưng code sẵn phiếu việc/xếp hàng để thêm máy là chịu được đông hơn | Không phải viết lại khi tăng người dùng |
| 2 | Khung giao diện | **Vite + React + TypeScript** (SPA), React Flow, React Router, Zustand, TanStack Query, i18next | Nhẹ, hợp màn vẽ; TypeScript bắt lỗi cấu trúc mô hình |
| 3 | API Django | **Django Ninja** + chia **4 tầng**: API → Service → Repository → Adapter | Tự sinh tài liệu API và kiểu TypeScript; đổi nhà cung cấp chỉ đổi adapter |
| 4 | Giao diện có gọi thẳng Supabase không | **Không. Mọi dữ liệu đi qua Django.** Riêng cửa sổ đăng nhập Google/Microsoft/email dùng Supabase Auth qua một adapter phía giao diện | Độc lập khỏi Supabase; quyền chỉ nằm một nơi |
| 5 | Máy R chạy ở đâu | **Phát triển: máy bạn (Docker) → thử nghiệm: Render Free (không cần thẻ) → chính thức: host riêng của bạn (luôn bật)**. Code giữ sẵn khả năng chạy Cloud Run | Một hộp Docker chạy mọi nơi, chỉ đổi `.env` |
| 5c | Chạy R trên Vercel *(16-12-2026)* | **Thử thêm Vercel (chạy ảnh Docker, đang beta)**. Chọn nơi chạy R bằng cấu hình `R_BACKEND=vercel\|render`. Nếu thử Vercel đạt (D0.7b) thì thêm `FallbackRClient`: gửi Vercel trước, lỗi/quá tải/quá 5 phút thì gửi lại cùng phiếu sang Render. Lưu ý: Vercel Hobby chỉ có **4 giờ CPU/tháng cho cả tài khoản** (giao diện + Django + R dùng chung), 1 vCPU, 2 GB, tối đa 300 giây/lần gọi; vượt thì bị tạm dừng tới 30 ngày | Vercel không ngủ như Render; Render là đường lui cho việc dài |
| 6 | Django gọi R thế nào | *(sửa 16-12-2026)* **R là dịch vụ web riêng (`plumber` + `mirai`), không biết gì về CSDL, không gọi về Django, không giữ trạng thái.** Mỗi phiếu được tính **trọn trong một lần gọi** `POST /v1/run`. Django gửi kèm các link có hạn: link tải dữ liệu, link ghi `progress.json`, link ghi `result.json`. R tải dữ liệu, tính, ghi tiến độ và kết quả **thẳng vào kho** qua các link đó, rồi trả lời `done` + sha256. R không giữ hàng đợi hay kết quả trong bộ nhớ. R chỉ biết một khoá: `HMAC_SECRET` | Chạy giống nhau trên Vercel và Render; R khởi động lại hay ngủ cũng không mất gì vì mọi thứ đã nằm trong kho |
| 6b | Microservice | **Không tách microservice.** Django là một khối chia module rõ ràng (mỗi app Django một module) + R là một dịch vụ riêng. Module nào cần (ví dụ crawl/text mining) thì tách sau | 300 người thì microservice chỉ thêm việc vận hành |
| 7 | Mẫu thiết kế | **Kiểu "cắm thêm phương pháp" dựng từ đầu** (mục 7) | IPMA, NCA, CB-SEM… thêm vào không sửa code cũ |
| 8 | Kho code | **Một kho duy nhất (monorepo)** ngay trong thư mục dự án | Định dạng chung dùng chung, một commit sửa được cả 3 phần |
| 9 | Ngôn ngữ comment | **Tiếng Anh** cho comment, docstring, lời commit. Tên biến/hàm tiếng Anh. Chữ trên giao diện vẫn ở `vi.json`/`en.json`; tài liệu kế hoạch viết tiếng Việt | Sẵn sàng mở mã nguồn cho quốc tế |
| 10 | Kiểm thử | *(sửa 16-12-2026)* **Trong lúc code: chưa viết unit test**; kiểm tra bằng tay theo cột "Kiểm tra" của từng bước. GitHub Actions chỉ chạy lint, kiểm tra kiểu và dựng thử (build) mỗi lần đẩy lên `main`. **Ngoại lệ (17-12-2026): số vàng R** (`apps/r-engine/tests/golden-mobi.R`, 9 hệ số mobi + R² so với seminr) chạy trong CI ngay từ bây giờ. **⏰ D0.18 dời xuống cuối kế hoạch (sau D8, ngay trước khi chạy thật): nhắc người dùng viết unit test** cho phần đã làm và chuyển sang A2 (nhánh riêng + PR + chỉ gộp khi xanh) | Code nhanh lúc đầu, an toàn về sau |
| 10b | Commit và push | *(16-12-2026)* Claude code xong **một tính năng đủ lớn** thì dừng, **commit và push lên GitHub** (`luongvanminh2024/pls-sem-web`) với lời commit **tiếng Anh** nói rõ đã xong tính năng gì, rồi **cập nhật `memory.md`** (gốc và `dev/`). Không code hết rồi mới push. Chi tiết mục 10a | Dễ theo dõi, dễ quay lại bản cũ khi có vấn đề |
| 11 | Môi trường | **Ba môi trường**: máy bạn (không cần Supabase), thử nghiệm trên mạng, chính thức | Chứng minh độc lập khỏi Supabase ngay từ đầu |
| 12 | Theo dõi lỗi | **Sentry** (gói miễn phí) cho Django (và tuỳ chọn cho giao diện). **Lỗi của R**: R giữ lỗi trong trạng thái phiếu; Django hỏi R, thấy lỗi thì ghi bảng `app_errors` và trả thông báo dễ hiểu. **Trình duyệt không bao giờ được ghi lỗi vào CSDL** (dễ bị giả mạo, spam, mất khi đóng tab) | Vercel Hobby chỉ giữ nhật ký 1 giờ |
| 12b | Lỗi mạng giữa các phần | CSDL là "sổ gốc", R chỉ là bộ nhớ tạm; mọi lời gọi có thời hạn chờ, thử lại, chống chạy trùng; giao diện tự lưu bản nháp. Chi tiết mục 12a | Mất mạng không làm mất việc hay chạy trùng |

---

## 2. Kiến trúc tổng thể

```
 Trình duyệt (React SPA, Vercel CDN)
   │  ① mọi yêu cầu dữ liệu (kèm "vé đăng nhập" JWT nếu đã đăng nhập)
   ▼
 Django + Ninja (Vercel Functions)  ──②──►  PostgreSQL (Supabase → tự host được)
   │   API → Service → Repository → Adapter
   │  ③ phát phiếu việc / hỏi tiến độ / lấy kết quả   Kho file chuẩn S3
   │     (mọi yêu cầu có chữ ký HMAC)                 (Supabase Storage / SeaweedFS / S3)
   ▼                                                       ▲
 Dịch vụ R (plumber + mirai, Docker) ──④ tải dữ liệu bằng link có hạn (không cần khoá)─┘
   (không gọi về Django, không biết CSDL; chỉ biết HMAC_SECRET)
```

### 2.1 Luồng bấm "Chạy" (phiếu việc, R không giữ trạng thái) *(sửa 16-12-2026)*
1. Giao diện gọi `POST /api/v1/jobs` (loại phân tích, mô hình, tuỳ chọn). Django (Service) kiểm tra quyền, giới hạn lượt chạy, giới hạn bootstrap; ghi một dòng `jobs` trạng thái `queued` (**CSDL là sổ gốc**); **trả lời ngay** `{job_id}`.
2. Giao diện gọi tiếp `POST /api/v1/jobs/{id}/run`. Django chọn máy R (`R_BACKEND`, hoặc `FallbackRClient`), ghi `backend` vào phiếu, tạo 3 link có hạn (tải dữ liệu; ghi `jobs/{id}/progress.json`; ghi `jobs/{id}/result.json`), rồi gọi R `POST /v1/run` và **giữ kết nối chờ** R trả lời. Lúc chờ, Django gần như không tốn giờ CPU (Vercel chỉ tính CPU khi code chạy, không tính lúc chờ mạng).
3. R tính trong chính lời gọi đó (dùng `mirai` để chạy phần tính ở tiến trình phụ, nên `/health` vẫn trả lời được; số việc cùng lúc tối đa `R_WORKERS`, quá thì trả `429 busy`). Cứ vài phần trăm R ghi đè `progress.json` (dạng `job_status`). Xong thì ghi `result.json`, ghi `progress.json` lần cuối `done` + sha256, và trả lời Django `done` + sha256. Lỗi thì ghi `progress.json` trạng thái `error` + mã lỗi và trả lời lỗi.
4. Trong lúc đó giao diện hỏi `GET /api/v1/jobs/{id}` (2 giây/lần trong 30 giây đầu, sau đó 5 giây/lần). Django đọc `progress.json` trong kho (không hỏi R) và trả về tiến độ, hoặc "Đang khởi động máy tính toán…" khi chưa có tiến độ.
5. Khi thấy `done` (từ lời trả lời của R **hoặc** từ `progress.json`, tuỳ cái nào tới trước), Django kiểm tra sha256 của `result.json`, cập nhật `jobs` + ghi `runs` (không chứa dữ liệu). Gặp `error`: ghi `app_errors` và trả thông báo dễ hiểu (từ file ngôn ngữ).
6. Giao diện thấy `done` thì lấy kết quả qua `GET /api/v1/jobs/{id}/result` (Django trả link tải có hạn từ kho).

**Chống chạy trùng:** R ghi vào đúng các đường dẫn của `job_id`, chạy lại chỉ ghi đè cùng chỗ. Django chỉ gửi lại khi `progress.json` không đổi quá một khoảng thời gian (R chết giữa chừng), tối đa 2 lần.

**Việc dài hơn 5 phút:** Django trên Vercel chỉ giữ kết nối được 300 giây. R trên **Render** vẫn tính tiếp khi Django ngắt kết nối và tự ghi kết quả vào kho, nên việc dài vẫn xong (giao diện thấy qua `progress.json`). R trên **Vercel** bị cắt ở 300 giây, nên việc dài phải chạy Render (`FallbackRClient` lo việc này).

Lợi ích: không chạm giới hạn 5 phút của Django, Django tốn rất ít giờ CPU, R không giữ gì nên đổi nơi chạy R (Vercel, Render, host riêng) chỉ là đổi cấu hình.

### 2.2 Luồng tải file dữ liệu (link tải lên có hạn)
Vercel chỉ nhận yêu cầu tối đa 4,5 MB, nên file không đi xuyên qua Django:
1. Giao diện xin `POST /api/v1/uploads` (tên, kích thước). Django kiểm tra quyền và giới hạn admin, cấp link tải lên **dùng một lần, hết hạn sau vài phút, chỉ ghi đúng một chỗ**.
2. Trình duyệt gửi file thẳng vào kho.
3. Giao diện báo `POST /api/v1/uploads/{id}/complete`; Django ghi nhận.

### 2.3 Ước lượng tài nguyên năm đầu (300 người, ~500 lượt/tháng, cao điểm x3)
| Giới hạn | Miễn phí | Ước lượng | Cao điểm |
|---|---|---|---|
| Vercel băng thông | 100 GB | ~4 GB | ~12 GB |
| Vercel số lần gọi hàm | 1.000.000 | ~100.000 | ~300.000 |
| Vercel giờ CPU thực | 4 giờ | ~1,5 giờ | **~4 giờ (sát)**: vì vậy Django phải rất nhẹ (2.1, 2.2) |
| Supabase CSDL / kho / lưu lượng | 500 MB / 1 GB / 5 GB | đủ | đủ; kết quả lớn lưu thành file trong kho, không nhét vào CSDL |
| Supabase tạm dừng | sau 1 tuần không hoạt động | | Vercel Cron đánh thức mỗi ngày (D0.16) |
| Render R | 0,1 CPU, 512 MB, ngủ sau 15 phút | bootstrap 2000 lần n≈350: ước ~2–5 phút; 5000 lần: ~5–12 phút (**chưa đo**, đo ở D0.17) | 1 bản, xếp hàng |

Nguồn số liệu (tra 16-12-2026): Vercel Hobby, Supabase pricing, Render Free, Cloud Run pricing, Oracle Free Tier FAQ.

---

## 3. Sắp xếp kho code (monorepo)

```
WebSmartPLS_SEMINR/
├─ CLAUDE.md, memory.md, README.md
├─ docs/            # BA: docs/plan.md (làm cái gì)
├─ design/          # giao diện: prototype-creative là chuẩn
├─ dev/             # plan.md (file này), memory.md
├─ apps/
│  ├─ web/          # React + TypeScript (Vite)
│  ├─ api/          # Django + Ninja
│  └─ r-engine/     # R: plumber + mirai + seminr
├─ packages/
│  ├─ schemas/      # model.schema.json, result.schema.json, job.schema.json + ví dụ mobi
│  └─ i18n/         # vi.json, en.json (chuyển 612 khoá từ prototype-creative/i18n.js)
├─ infra/
│  ├─ docker-compose.yml        # chạy đủ hệ thống trên máy / trên host riêng
│  └─ docker-compose.host.yml   # (sau) bản cho host riêng: Caddy HTTPS, sao lưu pg_dump
└─ .github/workflows/ci.yml
```

---

## 4. Giao diện (`apps/web`)

- **Công nghệ:** Vite, React, TypeScript (`strict`), React Flow (`@xyflow/react`), React Router, Zustand (trạng thái sơ đồ, có Command cho hoàn tác), TanStack Query (gọi API, tự hỏi tiến độ), i18next (đọc `packages/i18n`), kiểu TypeScript **tự sinh** từ tài liệu OpenAPI của Django.
- **Chia thư mục theo tính năng** (không chia theo loại file):
```
src/
├─ app/            # router, providers, layout (thanh trên cùng, chủ đề màu)
├─ features/
│  ├─ data/        # M2: tải file, từ link, sửa dữ liệu
│  ├─ editor/      # M3: React Flow, nodes/edges tuỳ biến, commands/ (hoàn tác)
│  ├─ results/     # M4: khung thẻ kết quả dùng chung
│  ├─ save-share/  # M5, M6, M8
│  ├─ auth/        # M7, M9, M10
│  └─ admin/       # A1–A6
├─ analyses/       # GÓI CẮM phía giao diện: pls/, (sau) ipma/, nca/, cbsem/…
│  └─ registry.ts  # đăng ký: tên, thẻ kết quả, màn nhập liệu riêng (nếu có)
├─ shared/
│  ├─ ui/          # nút, hộp thoại, bảng kiểu Excel (sao chép, xuất)
│  ├─ api/         # client sinh tự động + hooks TanStack Query
│  ├─ schema/      # kiểu sinh từ packages/schemas, hàm kiểm tra (ajv)
│  └─ ports/       # AuthClient (Supabase | DevFake), không gọi thẳng Supabase ở nơi khác
└─ styles/         # token từ design/design-creative-tokens.json
```
- **Luật:** component không gọi `fetch` trực tiếp, chỉ dùng hooks trong `shared/api`; không chữ nào viết thẳng trong code (luật 1 của `CLAUDE.md`); không import `@supabase/*` ngoài `shared/ports/auth/supabase.ts`.

---

## 5. Máy chủ ứng dụng (`apps/api`, Django + Ninja)

### 5.1 Bốn tầng (mỗi tầng chỉ gọi tầng ngay dưới)
| Tầng | Việc | Không được |
|---|---|---|
| `api/` (Ninja routers, schemas Pydantic) | Nhận yêu cầu, kiểm tra dữ liệu vào, trả kết quả | Chứa nghiệp vụ, gọi ORM |
| `services/` | Nghiệp vụ: quyền "ai xem được gì", giới hạn, phát phiếu việc | Biết Supabase/SeaweedFS/R cụ thể |
| `repositories/` | Đọc/ghi CSDL qua Django ORM | Gọi dịch vụ ngoài |
| `adapters/` | Nói chuyện với bên ngoài, mỗi loại có một **port** (lớp trừu tượng) | Chứa nghiệp vụ |

### 5.2 Các app Django (module)
`core` (cài đặt, lỗi, sức khoẻ, cron), `accounts` (profiles, vai trò, xác thực JWT), `models_store` (mô hình đã lưu, chia sẻ), `datasets` (tải lên, từ link), `analysis` (phiếu việc, runs, đăng ký phương pháp), `admin_panel` (API cho A1–A6). Sau này: `textmining`.

### 5.3 Port và adapter
| Port | Adapter bây giờ | Adapter thay thế sau này |
|---|---|---|
| `AuthVerifier` (kiểm tra JWT, lấy user id) | `SupabaseJwtVerifier` (JWKS), `DevFakeAuth` (chỉ bật ở máy) | `AllauthVerifier` (tự host) |
| `AuthAdmin` (tạo/khoá tài khoản) | `SupabaseAuthAdmin` (khoá quản trị chỉ ở `.env`) | Django allauth |
| `ObjectStorage` (link tải lên/tải xuống có hạn, xoá) | `S3Storage` (Supabase Storage chuẩn S3, SeaweedFS) | GCS, AWS S3, R2 |
| `ComputeClient` (gửi phiếu `run`, kiểm tra sức khoẻ) | `HttpRClient` (HMAC, thời hạn chờ, thử lại, cầu dao), một bản cho mỗi nơi chạy R; chọn bằng `R_BACKEND=vercel\|render`. Sau D0.7b nếu Vercel đạt: `FallbackRClient` bọc hai `HttpRClient` (Vercel trước, Render sau) | `PubSubDispatcher` / `SqsDispatcher` khi đông |
| `SheetFetcher` (lấy Google Sheet / Excel 365) | gọi R đọc (R trước) | |
| `ErrorReporter` | `SentryReporter` + `DbErrorReporter` | |

Chọn adapter bằng biến môi trường (ví dụ `AUTH_BACKEND=supabase|dev`, `STORAGE_BACKEND=s3`), lắp ở một chỗ duy nhất `core/container.py`.

### 5.4 Việc định kỳ (Vercel Cron, mỗi ngày 1 lần)
`/api/v1/internal/cron/daily`: đọc 1 dòng CSDL (giữ Supabase không tạm dừng), xoá mô hình ẩn danh quá hạn (6.5), dọn phiếu việc kẹt, dọn file mồ côi. Có thể chạy thêm từ host riêng làm dự phòng.

---

## 6. Dịch vụ R (`apps/r-engine`)

- **Nền:** `rocker/r-ver` ghim phiên bản (ví dụ 4.5.x), thư viện khoá bằng `renv.lock` để máy nào cũng ra cùng số. Gói: `seminr`, `plumber`, `mirai`, `jsonlite`, `readxl`, `haven`, `openxlsx`, `digest` (HMAC), `jsonvalidate`. Gói của phương pháp sau (`NCA`, `QCA`, `blavaan`, `metaSEM`, `car`) **chưa cài** cho tới khi cần.
- **Cửa (endpoint), tất cả trừ `/health` đều đòi chữ ký HMAC** *(sửa 16-12-2026: không giữ trạng thái)*: `GET /health`; `POST /v1/run` (nhận phiếu kèm các link có hạn, tính trọn trong lời gọi, ghi `progress.json` và `result.json` vào kho, trả `done` + sha256 hoặc lỗi; bận thì `429`); `POST /v1/bench` (chỉ bật khi `BENCH_ENABLED=true`: chạy mobi với N lần bootstrap, trả thời gian và bộ nhớ, không cần kho; dùng để đo ở D0.7b, D0.17); `POST /v1/read-data` (đọc xlsx/csv/sav, trả xem trước) dùng cho bước 1.1. **Không còn** `GET/DELETE /v1/jobs/{id}` vì R không giữ phiếu.
- **Định dạng `job.schema.json` sửa ở D0.7:** `job_request` thêm `output` (link ghi tiến độ, link ghi kết quả); `job_status` là nội dung `progress.json` và lời trả lời của `/v1/run` (thêm `sha256` khi `done`); bỏ `job_result` (kết quả nằm trong kho).
- **R không gọi ra ngoài**, trừ việc dùng các link có hạn có sẵn trong phiếu (tải dữ liệu, ghi tiến độ, ghi kết quả; không cần khoá). Không giữ mật khẩu CSDL hay khoá kho.
- **Gói cắm phương pháp:**
```
R/
├─ api.R            # plumber routes (mỏng)
├─ jobs.R           # run one job: mirai worker, progress + result upload via pre-signed URLs
├─ security.R       # kiểm tra chữ ký HMAC
├─ io.R             # download input / upload progress and result via pre-signed URLs
├─ registry.R       # đăng ký phương pháp
└─ analyses/
   ├─ pls/          # validate(), run(), to_result()
   │  ├─ pls.R, bootstrap.R, mediation.R, moderation.R, hoc.R, predict.R, mga.R
   │  └─ codegen.R  # sinh code R cho người dùng (4.3, 4.4)
   └─ (sau) ipma/, nca/, ann/, fsqca/, cbsem/, bayes/, masem/, anova/
tests/golden-mobi.R # golden numbers for mobi, base R, runs in CI (since 17-12-2026)
```
- **Cấu hình qua `.env`:** `R_WORKERS` (Render = 1, Vercel = 1, host riêng = số nhân − 1), `SEMINR_CORES` (Render = 1 để không tràn 512 MB), `BOOT_MAX`, `JOB_TIMEOUT_S` (Vercel ≤ 290), `PROGRESS_EVERY_PCT`, `BENCH_ENABLED`, `HMAC_SECRET`. Không có khoá nào khác. (`R_RESULT_TTL_MIN` bỏ vì R không giữ kết quả.)
- **Phía Django:** `R_BACKEND=vercel|render|fallback`, `R_VERCEL_URL`, `R_RENDER_URL`.

---

## 7. Mẫu thiết kế để mở rộng và tái sử dụng

1. **Gói cắm phương pháp (Strategy + Registry)** ở cả 3 nơi: R (`analyses/<tên>/`), Django (`analysis/registry.py`: tên, giới hạn, quyền), giao diện (`src/analyses/<tên>/`). Thêm phương pháp = thêm thư mục + một dòng đăng ký; **không sửa phương pháp cũ**.
2. **Định dạng mô hình chung có phiên bản** (`packages/schemas/model.schema.json`, cũng là nội dung file `.plsweb`). Có `format_version`; đổi định dạng thì thêm một **bộ nâng cấp** `vN → vN+1` (chuỗi Upgrader) ở giao diện và Django.
3. **Định dạng kết quả chung** (`result.schema.json`): mỗi phương pháp trả về danh sách khối `table | chart | r_output | diagram_overlay`. Giao diện có **một bộ hiển thị** dùng cho mọi phương pháp (sao chép, xuất Excel, APA).
4. **Port/Adapter + Repository** (mục 5.3) cho CSDL, đăng nhập, kho file, máy R, hàng đợi.
5. **Command** cho hoàn tác/làm lại trên màn vẽ và sửa dữ liệu (mỗi thao tác có `do()` và `undo()`, gộp được nhiều lệnh thành một).
6. **Kiểm tra hợp đồng**: cả 3 ngôn ngữ kiểm tra ví dụ mẫu theo cùng schema trong CI.

### 7a. Bảng mẫu thiết kế: dùng ở đâu, vì sao

**Phía Django (`apps/api`)**

| Mẫu | Dùng ở đâu | Vì sao |
|---|---|---|
| **Layered (phân tầng)** | 4 tầng `api/ → services/ → repositories/ → adapters/` trong mỗi app | Mỗi tầng một việc; đổi một tầng không kéo theo tầng khác; dễ kiểm thử từng tầng |
| **Repository** | `repositories/` (ví dụ `ModelRepository`, `JobRepository`) | Chỉ một chỗ biết bảng nằm đâu; đổi CSDL hoặc tối ưu truy vấn không đụng nghiệp vụ |
| **Adapter (Port/Adapter)** | `adapters/` + các port ở mục 5.3: `AuthVerifier`, `AuthAdmin`, `ObjectStorage`, `ComputeClient`, `ErrorReporter` | Đổi Supabase → host riêng, Render → Cloud Run chỉ viết adapter mới |
| **Dependency Injection qua cấu hình** | `core/container.py` đọc `.env` (`AUTH_BACKEND`, `STORAGE_BACKEND`…) để chọn adapter; Service nhận adapter qua tham số | Không có `if supabase:` rải khắp code; kiểm thử thay adapter giả dễ dàng |
| **Strategy + Registry** | `analysis/registry.py`: mỗi phương pháp (PLS, IPMA, CB-SEM…) đăng ký tên, giới hạn, quyền | Thêm phương pháp không sửa code cũ |
| **State (máy trạng thái phiếu việc)** | `analysis/job_state.py`: `queued → dispatched → running → done / error / cancelled`; thử gửi lại tối đa 2 lần. Danh sách bước chuyển hợp lệ nằm **ở một chỗ duy nhất**; chuyển sai (ví dụ `done → running`) thì báo lỗi | Logic phiếu việc nhiều nhánh (ngủ, mất mạng, gửi lại); gom một chỗ thì không có trạng thái "lạ", dễ kiểm thử từng bước chuyển |
| **Observer (sự kiện nội bộ)** | Khi phiếu đổi trạng thái, máy trạng thái phát sự kiện `job_finished`, `job_failed`; các bộ xử lý độc lập đăng ký nghe: cất kết quả vào kho, ghi `runs`, ghi `app_errors`, gửi Sentry, cập nhật hạn mức lượt chạy, (sau này) gửi email báo xong | Thêm phản ứng mới chỉ cần thêm một bộ xử lý, không sửa máy trạng thái; mỗi bộ xử lý kiểm thử riêng. Dùng bộ phát sự kiện đơn giản kiểu Django signals hoặc `blinker`, chạy ngay trong cùng tiến trình |
| **Upgrader chain** | `models_store/upgraders/`: `v1_to_v2`, `v2_to_v3`… cho file `.plsweb` | File cũ luôn mở được khi định dạng đổi |

**Phía giao diện (`apps/web`, TypeScript)**

| Mẫu | Dùng ở đâu | Vì sao |
|---|---|---|
| **Feature folders** | `src/features/<tính năng>/` | Mọi thứ của một màn nằm cùng chỗ, dễ tìm, dễ xoá |
| **Store (Zustand)** | `features/editor/store.ts` (sơ đồ), `features/data/store.ts` (dữ liệu đang sửa) | Một nguồn sự thật cho trạng thái; component chỉ đọc/ghi qua store |
| **Command** | `features/editor/commands/`, `features/data/commands/`: mỗi thao tác có `do()`/`undo()`, gộp được nhóm lệnh | Hoàn tác/làm lại cho mọi thao tác; tự lưu nháp dựa trên danh sách lệnh |
| **Container / Presentational** | Component "container" lấy dữ liệu (hooks TanStack Query, store); component "trình bày" chỉ nhận props và vẽ | Component trình bày dùng lại được và kiểm thử dễ (không cần mạng) |
| **Adapter (port phía giao diện)** | `shared/ports/auth/` (`SupabaseAuthClient`, `DevFakeAuthClient`) | Giao diện không phụ thuộc Supabase |
| **Strategy + Registry** | `src/analyses/registry.ts`: mỗi phương pháp khai báo thẻ kết quả, màn nhập liệu | Thêm phương pháp không sửa khung kết quả |
| **Polling có điều khiển** | Hook `useJobStatus(jobId)` (TanStack Query `refetchInterval`: 2 giây trong 30 giây đầu, sau đó 5 giây; dừng khi `done`/`error`) | Theo dõi phiếu việc một cách đơn giản, tự thử lại khi mất mạng |

**Phiếu việc giữa Django và R: có nên dùng Observer "đẩy" từ R không?**

- **Không dùng Observer kiểu R tự đẩy thông báo tới Django hay tới trình duyệt.** Lý do: Django chạy trên Vercel dạng "hàm chạy theo yêu cầu", không giữ được kết nối lâu (WebSocket) để nghe; và ta đã chốt R không gọi ra ngoài (mục 6) để R độc lập, không cần khoá.
- **Dùng: State + Observer nội bộ trong Django**, còn trình duyệt **hỏi định kỳ** (polling). Đây là cách đơn giản, chịu lỗi mạng tốt (mục 12a), và đủ cho 100–300 người.
- **Khi nào đổi:** nếu sau này Django chuyển lên host riêng hoặc Cloud Run (giữ được kết nối lâu), có thể thêm đẩy trạng thái tới trình duyệt bằng Server-Sent Events; khi có hàng đợi thật (Pub/Sub, SQS) thì sự kiện từ hàng đợi đi vào **cùng** các bộ xử lý Observer ở trên, không phải viết lại.

---

## 8. Cơ sở dữ liệu và khả năng đổi khỏi Supabase

- **Cấu trúc bảng do Django migrations quản lý** (không tạo bảng bằng tay trong Supabase). Bảng nghiệp vụ như `../docs/plan.md` mục 4 (`models`, `runs`, `app_settings`, `profiles`), thêm:
  - `jobs`: id (cũng là khoá chống chạy trùng gửi cho R), analysis, status (`queued|dispatched|running|done|error|cancelled`), progress, model_id, owner_id, input_path, result_path, result_sha256, dispatch_attempts, last_seen_at (lần cuối thấy `progress.json` đổi), backend (`vercel|render`, nơi đang chạy phiếu; *thêm 16-12-2026*), error_code, created_at, started_at, finished_at.
  - `app_errors`: id, created_at, source (`web|api|r`), code, message, job_id, user_id (nếu có), context (JSON, **không chứa dữ liệu khảo sát**).
  - `datasets` (thông tin file trong kho: đường dẫn, kích thước, chủ sở hữu, hết hạn).
- **Luật để đổi CSDL dễ:** chỉ dùng tính năng có ở PostgreSQL chuẩn qua ORM; bảng của mình chỉ trỏ tới `profiles.id` (cùng giá trị id với tài khoản Supabase) chứ **không trỏ thẳng vào `auth.users`**; kết quả lớn lưu thành file trong kho.
- **Quy tắc bảo mật trong Supabase:** bật RLS kiểu "chặn hết" cho vai trò `anon` và `authenticated` trên mọi bảng, nên không ai gọi thẳng vào được; Django kết nối bằng vai trò riêng. Quyền "ai xem được gì" kiểm tra ở tầng Service và có kiểm thử.
- **Danh sách việc khi rời Supabase** (ghi sẵn, chưa làm):
  1. `pg_dump` CSDL (gồm `auth.users`, `auth.identities`) → `pg_restore` vào PostgreSQL mới.
  2. Chép file trong kho sang SeaweedFS/S3 (công cụ `rclone`).
  3. Chuyển tài khoản: mật khẩu bcrypt giữ nguyên (Django đọc được bcrypt); tài khoản Google/Microsoft chép mã định danh sang bảng `socialaccount` của `django-allauth`, sửa địa chỉ quay về trong Google/Microsoft console.
  4. Đổi adapter trong `.env` (`AUTH_BACKEND=allauth`, `STORAGE_BACKEND=s3` trỏ SeaweedFS), đổi `DATABASE_URL`. Người dùng chỉ đăng nhập lại một lần.

---

## 9. Môi trường và cấu hình

| Môi trường | CSDL | Kho file | Đăng nhập | R | Giao diện + Django |
|---|---|---|---|---|---|
| **Máy bạn** | PostgreSQL (Docker) | SeaweedFS (Docker, cổng S3 8333) | `DevFakeAuth` (chọn nhanh người dùng thử A, B, admin) | Docker | Vite dev + `runserver`, hoặc `docker compose up` |
| **Thử nghiệm** | Supabase dự án `test` | Supabase Storage | Supabase Auth (Google, Microsoft, email) | Render Free hoặc Vercel (`R_BACKEND`) | Vercel (bản xem trước) |
| **Chính thức** | Supabase dự án `prod` (sau có thể chuyển host riêng) | Supabase Storage | Supabase Auth | Render → **host riêng** | Vercel chính |

- Mỗi phần có `.env.example` chỉ ghi **tên** biến, không ghi giá trị. `.env` nằm trong `.gitignore` (luật 3 của `CLAUDE.md`). Biến thật đặt trong phần cài đặt của Vercel/Render/host.
- `DevFakeAuth` **tự từ chối chạy** nếu `DEBUG=False`, để không bao giờ lọt lên mạng.

---

## 10. Quy ước code và comment

- **Ngôn ngữ:** tên biến/hàm/file, comment, docstring, lời commit đều **tiếng Anh**. Chữ hiện trên giao diện chỉ ở `packages/i18n/vi.json` và `en.json`.
- **Công cụ, chạy tự động mỗi lần commit (pre-commit) và trong CI:**
  - TypeScript: ESLint + Prettier, `strict: true`, cấm `any` không giải thích.
  - Python: Ruff (lint + format), mypy, cấu hình trong `pyproject.toml`.
  - R: `styler` + `lintr` theo tidyverse style guide.
  - Chung: `.editorconfig` (UTF-8, LF, 2 dấu cách cho TS/JSON/R, 4 cho Python).
- **Đặt tên:** TS `camelCase` biến/hàm, `PascalCase` component và kiểu, file component `PascalCase.tsx`, file khác `kebab-case.ts`; Python và R `snake_case`; hằng `UPPER_SNAKE_CASE`. JSON trao đổi giữa 3 phần dùng `snake_case`.
- **Comment:**
  - Đầu mỗi file: 1–3 dòng nói file làm gì.
  - Hàm công khai: TSDoc (`/** ... */`), docstring kiểu Google (Python), roxygen2 `#'` (R): mục đích, tham số, giá trị trả về, ví dụ ngắn nếu cần.
  - Trong thân hàm: giải thích **vì sao**, không lặp lại code.
  - Code thống kê ghi **nguồn công thức**: `# Source: Hair et al. (2022), p. 118` hoặc tên hàm seminr tương ứng.
  - Việc dở: `TODO(name): ...`.
- **Commit:** Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`), mỗi commit một ý.
- **Kích thước:** hàm ngắn (gợi ý dưới ~50 dòng), file dưới ~400 dòng; vượt thì tách.

---

## 10a. Quy ước commit và push (người dùng dặn 16-12-2026)

- **Khi nào push:** code xong **một tính năng đủ lớn** (thường là 1 bước D, hoặc vài bước D nhỏ liền nhau tạo thành một tính năng trọn vẹn) thì **dừng code**, commit và push lên GitHub `luongvanminh2024/pls-sem-web`. **Không** code hết rồi mới push. Mỗi lần push là một điểm để quay lại (rollback) khi cần.
- **Lời commit tiếng Anh, theo Conventional Commits**, nói rõ đã xong tính năng gì, ví dụ:
  - `feat(web): add VI/EN language switcher with persisted choice (D0.3)`
  - `feat(r-engine): run PLS on mobi sample via /v1/jobs with HMAC (D0.6–D0.7)`
  - Thân commit liệt kê ngắn các thay đổi chính và mã bước D.
- **Sau mỗi lần push:** cập nhật `dev/memory.md` (đang tới bước nào, commit nào) và dòng Dev trong `memory.md` gốc, commit cùng lần đó hoặc ngay sau đó.
- **Cho tới D0.18** *(dời xuống cuối kế hoạch ngày 17-12-2026, sau D8, trước khi chạy thật)*: đẩy thẳng lên `main` (A1). Bản test trên Vercel (`plsweb-api-test`, `plsweb-web-test`) theo `main` và tự cập nhật. Sau D0.18 nếu người dùng đồng ý A2 thì mỗi tính năng là một nhánh `feat/...` + PR; khi đó bản thật theo `main`, bản test theo nhánh thử.
- Không commit `.env` hay bất kỳ khoá nào (luật 3 của `CLAUDE.md`).

## 11. Kiểm thử và CI

> *(Sửa 16-12-2026 theo yêu cầu người dùng)* **Trong lúc code chưa viết unit test.** Bảng dưới là kế hoạch kiểm thử sẽ làm **từ bước D0.18 (bắt đầu dùng PR; dời xuống cuối kế hoạch ngày 17-12-2026, sau D8)**; tới đó Claude phải nhắc người dùng. **Ngoại lệ làm sớm:** số vàng của R (sai số liệu là lỗi khó thấy nhất): `apps/r-engine/tests/golden-mobi.R` chạy trong CI từ 17-12-2026; mỗi phân tích R mới ở D3 thêm số vàng vào đây. Trước đó, mỗi bước được kiểm tra bằng tay theo cột "Kiểm tra", riêng số liệu thống kê thì so tay với seminr chạy trực tiếp trong RStudio.

| Lớp | Công cụ | Kiểm tra gì |
|---|---|---|
| R | `testthat` | **Số vàng** `mobi`: khớp seminr chạy trực tiếp tới 3 chữ số thập phân (bootstrap cố định seed) |
| Django | `pytest` + `pytest-django` | Quyền "ai xem được gì", giới hạn, vòng đời phiếu việc; adapter giả cho R/kho |
| Giao diện | `Vitest` + Testing Library | Hoàn tác/làm lại, kiểm tra lỗi mô hình, sinh code R, i18n đủ khoá ở cả 2 file |
| Hợp đồng | ajv / jsonschema / jsonvalidate | Ví dụ mẫu hợp lệ theo schema ở cả 3 ngôn ngữ |
| Toàn luồng | Playwright (từ giai đoạn 2) | Tải `mobi` → vẽ → Chạy → thấy kết quả; cả cỡ điện thoại |

- **Bây giờ:** `.github/workflows/ci.yml` chạy **lint + kiểm tra kiểu + dựng thử** cho 3 phần mỗi lần đẩy lên `main`, báo xanh/đỏ (chưa có unit test).
- **Ngay bây giờ (từ 17-12-2026):** CI chạy thêm số vàng R (`tests/golden-mobi.R`).
- **⏰ Bước D0.18 (dời xuống cuối kế hoạch: sau D8, ngay trước khi chạy thật):** nhắc người dùng (1) viết unit test theo bảng trên cho phần đã làm, ưu tiên số vàng R và quyền "ai xem được gì"; (2) chuyển A2: làm trên nhánh `feat/...`, mở PR, bật bảo vệ nhánh `main` yêu cầu CI xanh. Từ đó mỗi PR phải kèm unit test.

---

## 12. Theo dõi lỗi và bảo mật

- **Sentry** (gói miễn phí) cho Django; tuỳ chọn thêm cho giao diện. Không gửi dữ liệu khảo sát lên Sentry (tắt gửi nội dung yêu cầu).
- **Lỗi R**: R giữ mã lỗi + thông báo ngắn trong trạng thái phiếu. Django hỏi R, thấy lỗi thì ghi `app_errors` (và Sentry), trả thông báo dễ hiểu cho giao diện. R không giữ mật khẩu CSDL.
- **Trình duyệt không ghi lỗi vào CSDL.** Lỗi phía giao diện (nếu cần) chỉ gửi lên Sentry.
- **Bảng `app_errors`** xem trong trang admin A4.
- **Django ↔ R:** mọi yêu cầu có chữ ký HMAC-SHA256 (khoá chung `HMAC_SECRET`, có dấu thời gian chống gửi lại). Trình duyệt không bao giờ gọi thẳng R.
- Link có hạn cho kho file: hết hạn sau vài phút, chỉ một đường dẫn.
- CORS chỉ cho tên miền giao diện; giới hạn lượt chạy theo IP + tài khoản.

---

### 12.1 Kiểm soát lỗi khi R không giữ trạng thái *(16-12-2026)*

Lỗi được bắt ở **ba lớp**, nên không lỗi nào âm thầm biến mất:

| Lớp | Lỗi gì | Ai bắt | Ghi ở đâu |
|---|---|---|---|
| 1. Trong R | Lỗi tính toán, dữ liệu sai, mô hình không hội tụ, tải dữ liệu hỏng, quá `JOB_TIMEOUT_S` | R bọc **mỗi phiếu** trong `tryCatch` (và `setTimeLimit` cho giới hạn giờ) | R ghi `progress.json` trạng thái `error` + `error.code` (ví dụ `invalid_model`, `not_converged`, `input_download_failed`, `timeout`, `internal`) + thông báo kỹ thuật ngắn, **thay cho** `result.json`; trả lời Django cùng nội dung. Django ghi `app_errors` (source `r`) và Sentry, giao diện hiện câu dễ hiểu từ file ngôn ngữ theo `error.code` |
| 2. R chết, không kịp ghi gì | Hết bộ nhớ, máy Render/Vercel tắt, bị cắt ở 300 giây | Django: lời gọi `/v1/run` lỗi/đứt **và** `progress.json` đứng yên quá ngưỡng | Django gửi lại (tối đa 2 lần) hoặc chuyển sang Render (`FallbackRClient`); quá số lần thì phiếu `error` mã `r_not_responding`, ghi `app_errors` + Sentry |
| 3. Không ai hỏi nữa | Người dùng đóng tab, phiếu kẹt `running` | Cron hằng ngày (D0.16) | Đọc `progress.json` lần cuối: `done` thì ghi nhận, còn lại đánh dấu `error` mã `abandoned`, ghi `app_errors` |

- **Nhật ký R:** mỗi dòng log của R (in ra stdout, xem trong Render/Vercel/`docker logs`) có `job_id`, bước (`download`, `estimate`, `bootstrap`, `upload`) và thời gian, để tra một phiếu lỗi từ dòng `app_errors` sang log R. Log R **không chứa dữ liệu khảo sát**.
- **Lỗi Django** (Python) đi Sentry như mục 12; lỗi của R mà Django nhận được cũng gửi Sentry kèm `job_id` và `backend`.
- Thông báo kỹ thuật của R chỉ dùng cho `app_errors`/Sentry, **không** hiện thẳng cho người dùng.

## 12a. Chịu lỗi mạng và đường truyền

**Nguyên tắc:** CSDL là sổ gốc; R chỉ là bộ nhớ tạm, mất cũng không sao. Mọi việc đều **làm lại được mà không chạy trùng**.

| Chỗ có thể đứt | Hiện tượng | Cách phát hiện | Cách xử lý |
|---|---|---|---|
| Trình duyệt ↔ Django (mạng người dùng chập chờn, mất wifi) | Gọi API thất bại | TanStack Query báo lỗi, sự kiện `offline` của trình duyệt | Tự thử lại (3 lần, chờ tăng dần); hiện dải "Mất kết nối, đang thử lại…"; **tự lưu bản nháp** sơ đồ và dữ liệu đã sửa vào bộ nhớ trình duyệt (localStorage/IndexedDB) nên không mất công vẽ; có mạng lại thì tiếp tục hỏi phiếu việc, vì phiếu vẫn chạy ở máy chủ |
| Tải file lên kho bị đứt | File thiếu hoặc không có | Django kiểm tra file tồn tại và đúng kích thước khi nhận "tải xong" | Xin link mới, tải lại; file dở tự bị dọn |
| Django → R: R đang ngủ (Render) hoặc đang khởi động | Không trả lời trong thời hạn chờ | Thời hạn chờ kết nối 5 giây | Phiếu giữ `queued`; giao diện hiện "Đang khởi động máy tính toán…"; lần hỏi sau Django gửi lại phiếu (cùng `job_id`, ghi đè cùng chỗ trong kho). Có `FallbackRClient` thì gửi luôn sang nơi còn lại |
| Django → R: R bận (`429`) hoặc Vercel cắt ở 300 giây | Trả lỗi bận / hết giờ | Mã trả về | `FallbackRClient` gửi sang Render, ghi `backend` mới vào phiếu; không có fallback thì giữ `queued` và thử lại sau |
| Django → R: đứt giữa chừng khi đang chờ R | Không biết R còn tính không | Kết nối đóng | Không gửi lại ngay: đọc `progress.json`; còn tăng thì chờ (R trên Render vẫn tính tiếp), đứng yên quá lâu thì mới gửi lại (**chống chạy trùng**) |
| R khởi động lại giữa lúc tính (Render ngủ, sập, cập nhật) | `progress.json` đứng yên | Lần hỏi tiếp theo thấy `updated_at` quá cũ | Django gửi lại phiếu, tối đa 2 lần (`dispatch_attempts`); quá thì báo lỗi "Máy tính toán vừa khởi động lại, vui lòng bấm Chạy lại", ghi `app_errors` |
| `result.json` trong kho bị thiếu hoặc hỏng | Thiếu hoặc sai nội dung | So mã băm sha256 do R trả về / ghi trong `progress.json` | Gửi lại phiếu (tính lại); ghi `app_errors` |
| R liên tục lỗi hoặc không với tới | Nhiều lần thất bại liên tiếp | Đếm lỗi trong 1 phút | **Cầu dao**: Django ngừng gửi việc mới trong 1 phút, giao diện hiện "Máy tính toán tạm thời bận, thử lại sau ít phút" thay vì để phiếu chất đống; ghi `app_errors` + Sentry |
| R tải file dữ liệu theo link bị đứt | Lỗi khi đọc dữ liệu | R ghi lỗi `input_download_failed` | R tự thử lại 3 lần; vẫn lỗi thì phiếu `error`, Django tạo link mới và gửi lại một lần |
| Django ↔ CSDL/kho (Supabase tạm dừng, mạng nhà cung cấp lỗi) | Yêu cầu lỗi | Ngoại lệ kết nối, cron đánh thức thất bại | Thử lại ngắn; trả thông báo "Hệ thống đang bảo trì"; Sentry báo email |
| Phiếu bị bỏ rơi (người dùng đóng tab, không ai hỏi nữa) | Phiếu kẹt `running` | Cron hằng ngày thấy `last_seen_at` quá cũ | Cron đọc `progress.json` lần cuối: `done` thì ghi nhận kết quả, không thì đánh dấu lỗi, ghi `app_errors` |

**Quy tắc chung khi code mọi lời gọi qua mạng:** luôn có thời hạn chờ (kết nối 5 giây, đọc 30 giây); chỉ tự thử lại những việc an toàn khi làm lại (hỏi trạng thái, tải file, gửi phiếu có `job_id`); thử lại có chờ tăng dần + ngẫu nhiên; mọi lỗi mạng đi qua một hàm chung để ghi `app_errors`; thông báo cho người dùng lấy từ file ngôn ngữ.

**Theo dõi sống/chết:** `/health` ở R và `/api/health` ở Django (Django kiểm tra luôn CSDL và kho). Tuỳ chọn thêm một dịch vụ theo dõi miễn phí (ví dụ UptimeRobot) gọi `/api/health` mỗi 5 phút và gửi email khi chết.

---

## 13. Mở rộng sau này

- **Khi đông người (ví dụ 100.000 người):** R lên Cloud Run / AWS Fargate (tự mở thêm bản), thêm hàng đợi thật (Pub/Sub, Cloud Tasks hoặc SQS) qua adapter `ComputeClient` mới, Django lên Cloud Run/Fargate hoặc Vercel Pro, CSDL lên Cloud SQL/RDS + PgBouncer, kho lên GCS/S3. Không sửa giao diện. Ước lượng rất thô 500–800 USD/tháng, phải đo khi tới lúc. Việc khó là vận hành (ngân sách, theo dõi, sao lưu, duyệt ứng dụng Google).
- **Chuyển về host riêng:** `infra/docker-compose.host.yml` (PostgreSQL, SeaweedFS, Django, R, Caddy HTTPS, lịch `pg_dump` hằng đêm). Làm khi người dùng sẵn sàng.
- **Microservice:** chỉ tách khi một module có nhu cầu riêng rõ ràng (đầu tiên có lẽ là crawl + text mining).
- **Làm sau:** Sentry cho giao diện; hàng đợi thật; host riêng.

---

## 14. Thứ tự làm: các bước nhỏ, bước nào cũng kiểm tra được

> Mỗi bước có cột **Kiểm tra** (bạn tự làm bằng tay). Chưa viết unit test cho tới D0.18 (dời xuống cuối kế hoạch), trừ số vàng R chạy trong CI. Điểm dừng để commit + push ghi ở cuối bảng D0 (mục 10a); sau mỗi lần push thì cập nhật `memory.md`. Mã bước bắt đầu bằng **D** để không lẫn với mã ở `docs/plan.md`.

### Giai đoạn D0: Dựng nền móng (thay cho giai đoạn 0 trong `docs/plan.md`)

| # | Việc | Kiểm tra |
|---|---|---|
| D0.1 | Khung monorepo: thư mục như mục 3, `.gitignore` (có `.env`), `.editorconfig`, `README.md`, cấu hình pre-commit | `git status` sạch; tạo thử file `.env` thì git không thấy |
| D0.2 | `apps/web`: Vite + React + TypeScript `strict`, ESLint + Prettier, trang chủ trống chữ "Xin chào" (lấy từ i18n) | `npm run dev` mở trình duyệt thấy "Xin chào"; `npm run lint` và `npm run typecheck` không lỗi |
| D0.3 | `packages/i18n`: chuyển 612 khoá từ `design/prototype-creative/i18n.js` sang `vi.json`, `en.json`; nút **VI/EN**, nhớ lựa chọn; một lệnh nhỏ `npm run i18n:check` so hai file đủ khoá như nhau | Bấm nút đổi ngôn ngữ, tải lại vẫn giữ; xoá thử 1 khoá ở `en.json` thì lệnh kiểm tra báo thiếu |
| D0.4 | `packages/schemas`: `model.schema.json` v1, `result.schema.json` v1, `job.schema.json`, ví dụ `mobi.plsweb` | Lệnh kiểm tra schema báo ví dụ hợp lệ; sửa sai một trường thì báo lỗi chỉ rõ chỗ |
| D0.5 | `apps/r-engine`: Dockerfile (`rocker/r-ver` ghim bản, `renv`), plumber `GET /health` | `docker build` + `docker run`, mở `/health` thấy `ok` |
| D0.6 | R: gói cắm `analyses/pls` với `validate/run/to_result`, chạy mô hình mẫu `mobi` | Hệ số đường dẫn khớp với chạy seminr trực tiếp trong RStudio (so tay, 3 chữ số thập phân) |
| D0.7 | *(sửa 16-12-2026)* R **không giữ trạng thái**: `POST /v1/run` (HMAC, tính trong `mirai`, ghi `progress.json` và `result.json` qua link có hạn, trả `done` + sha256), `429` khi đủ `R_WORKERS`, `POST /v1/bench`; sửa `job.schema.json` theo mục 6. Thử bằng một SeaweedFS tạm chạy Docker (`devtools/try-run.mjs`) | Gửi phiếu không có chữ ký thì bị từ chối (401); gửi đúng thì `progress.json` trong kho tăng từ 0 tới 100 và có `result.json`, sha256 khớp; gửi cùng phiếu 2 lần chỉ ghi đè cùng chỗ; khi đang chạy 1 phiếu với `R_WORKERS=1` thì phiếu thứ hai nhận `429`; `/health` vẫn trả lời trong lúc tính |
| D0.7b | **Thử R trên Vercel** (ảnh Docker, beta): đưa ảnh lên Vercel, gọi `/v1/bench` mobi 2000 và 5000 lần bootstrap; ghi thời gian, bộ nhớ, giờ CPU tiêu tốn, cỡ ảnh có lọt giới hạn không, thời gian khởi động nguội | Bảng số đo ghi vào `dev/memory.md`. **Đạt** khi: 2000 lần xong dưới ~250 giây, không tràn 2 GB, ảnh được nhận. Không đạt thì R chỉ chạy Render, bỏ qua D0.11b |
| D0.8 | `apps/api`: Django + Ninja, khung 4 tầng và các app (mục 5.2), `GET /api/health`, Ruff + mypy, tài liệu API tự sinh | Mở `/api/health` thấy `ok`; mở `/api/docs` thấy tài liệu API |
| D0.9 | `infra/docker-compose.yml`: PostgreSQL, SeaweedFS (`chrislusf/seaweedfs`, ghim phiên bản), r-engine, api, web | Một lệnh `docker compose up`: mở web thấy "Xin chào", `/api/health` ok, trang quản lý SeaweedFS (cổng 9333) mở được |
| D0.10 | Bảng `profiles` (tối thiểu), `jobs`, `runs`, `app_errors`, `app_settings` qua Django migrations + repository; máy trạng thái phiếu việc (`job_state.py`) + bộ phát sự kiện `job_finished`/`job_failed` (mục 7a) | `migrate` xong thấy đủ bảng trong PostgreSQL ở máy; thử bằng lệnh `manage.py shell`: chuyển hợp lệ chạy được, chuyển sai bị chặn; phát `job_failed` thì có thêm một dòng `app_errors` |
| D0.11 | Adapter: `S3Storage`, `HttpRClient` (thời hạn chờ, thử lại, cầu dao), `DevFakeAuth`, `DbErrorReporter`; lắp ở `core/container.py` | Xin link tải lên rồi đẩy thử 1 file vào SeaweedFS thành công; `DevFakeAuth` từ chối chạy khi `DEBUG=False` |
| D0.11b | *(chỉ khi D0.7b đạt)* `FallbackRClient`: gửi Vercel trước; không trả lời, `429`, hoặc việc dự kiến dài hơn 300 giây (theo số bootstrap) thì gửi sang Render; ghi `backend` của phiếu vào CSDL; chống chạy trùng theo `job_id` | Đặt `R_BACKEND=fallback`; tắt bản Vercel (hoặc trỏ sai địa chỉ) rồi chạy: phiếu tự sang Render và xong, cột `backend` ghi `render`; chạy 5000 lần bootstrap thì đi thẳng Render |
| D0.12 | Nối trọn vòng: nút tạm "Chạy mẫu mobi" trên giao diện → Django tạo phiếu → gọi R `/v1/run` → R ghi tiến độ và kết quả vào SeaweedFS → giao diện hỏi Django, Django đọc `progress.json` → xong thì Django kiểm sha256 → giao diện hiện hệ số + thanh tiến độ | Bấm nút thấy thanh tiến độ rồi hệ số đúng như D0.6; bảng `runs` thêm 1 dòng, không chứa dữ liệu |
| D0.12b | **Diễn tập lỗi mạng** (mục 12a) bằng `docker compose`: tắt R rồi bấm Chạy; tắt R giữa lúc tính; ngắt mạng trình duyệt; làm hỏng kết quả | Tắt R: thấy "Đang khởi động máy tính toán…", bật lại thì phiếu tự chạy xong. Tắt R giữa chừng: `progress.json` đứng yên, phiếu tự gửi lại, quá 2 lần thì thấy thông báo "bấm Chạy lại" và một dòng `app_errors`. Ngắt mạng trình duyệt: thấy dải "Mất kết nối", có mạng lại thì kết quả hiện, sơ đồ không mất. Không trường hợp nào chạy trùng |
| D0.13 | Sinh kiểu TypeScript từ OpenAPI của Django; lệnh kiểm tra ví dụ mẫu theo schema | Đổi tên một trường trong API thì `npm run typecheck` báo lỗi ở giao diện |
| D0.14 | GitHub Actions: lint + kiểm tra kiểu + dựng thử web, api, r-engine mỗi lần đẩy lên `main` (chưa có unit test) | Đẩy code thấy dấu xanh; cố tình viết sai kiểu một biến thì thấy đỏ, sửa lại thì xanh |
| D0.15 | Môi trường **thử nghiệm**: dự án Supabase `test` (RLS chặn hết), adapter `SupabaseJwtVerifier` + Storage S3 của Supabase; R lên Render Free (và Vercel nếu D0.7b đạt); giao diện + Django lên Vercel; Sentry cho Django | Mở link Vercel trên điện thoại, bấm "Chạy mẫu mobi" ra đúng hệ số; gọi thẳng API Supabase bằng khoá công khai thì bị chặn; key chỉ nằm trong cài đặt Vercel/Render |
| D0.16 | Vercel Cron mỗi ngày: đánh thức CSDL, quét phiếu bị bỏ rơi (đọc `progress.json` lần cuối rồi ghi nhận kết quả hoặc đánh dấu lỗi). *(17-12-2026: code xong, đã thử 8/8 trên máy và đưa lên Vercel lúc 03:00 giờ VN; phần kiểm trên Vercel để sau, **nhắc người dùng sau D6**)* | Hôm sau thấy dòng nhật ký cron (mức `info`) trong `app_errors`; một phiếu cố tình bỏ dở hôm trước đã được đánh dấu xong hoặc lỗi |
| D0.17 | **Đo thật trên Render**: bootstrap 2000 và 5000 lần, n ≈ 350, ~25 biến quan sát; đo thời gian và bộ nhớ; chốt giới hạn mặc định cho Render | Bảng số đo ghi vào `dev/memory.md`; không lần nào tràn bộ nhớ |
| D0.18 | *(17-12-2026: dời xuống cuối kế hoạch, làm sau D8 ngay trước khi chạy thật; xem dòng "Trước khi chạy thật" dưới bảng D1–D8)* **⏰ Nhắc người dùng: (1) viết unit test** cho phần đã làm (mục 11), **(2) chuyển sang A2** (nhánh riêng + PR + bảo vệ `main`). Đồng ý thì viết test, bật bảo vệ nhánh | Người dùng trả lời; nếu đồng ý: CI chạy cả unit test; đẩy thẳng lên `main` bị chặn, PR chỉ gộp được khi CI xanh |

**Điểm push gợi ý trong D0** (mỗi điểm một commit + push + cập nhật `memory.md`):
1. D0.1 khung monorepo · 2. D0.2–D0.3 khung giao diện + VI/EN · 3. D0.4 schema chung · 4. D0.5–D0.7 dịch vụ R (health, PLS mobi, phiếu việc không giữ trạng thái) · 4b. D0.7b số đo R trên Vercel · 5. D0.8 khung Django · 6. D0.9 docker-compose · 7. D0.10–D0.11 bảng + máy trạng thái + adapter (+ D0.11b `FallbackRClient` nếu Vercel đạt) · 8. D0.12–D0.12b nối trọn vòng + diễn tập lỗi mạng · 9. D0.13 sinh kiểu TypeScript · 10. D0.14 GitHub Actions · 11. D0.15–D0.16 lên môi trường thử nghiệm + cron · 12. D0.17 số đo Render (chỉ cập nhật tài liệu).

Từ D1 trở đi: mỗi bước trong `docs/plan.md` tạo ra một tính năng nhìn thấy được thì push một lần; bước nhỏ liền nhau có thể gộp.

### Giai đoạn D1–D8: làm theo `docs/plan.md` giai đoạn 1–8

Thứ tự và phần "Kiểm tra" giữ nguyên như `docs/plan.md`. Dưới đây chỉ ghi **cách làm về kỹ thuật** và **kiểm tra tự động thêm**.

| Giai đoạn | Bước trong `docs/plan.md` | Ghi chú kỹ thuật |
|---|---|---|
| D1 Tải dữ liệu | 1.1–1.12 (1.8 sau 3.1) | Tải file qua link có hạn (2.2), R đọc xlsx/csv/sav (`/v1/read-data`); sửa dữ liệu bằng Command (hoàn tác); "Từ link" do Django tải về kho (chỉ host Google/Microsoft), R đọc như file; thống kê mô tả R tính cùng lúc đọc (1.12). Kiểm tra: 3 định dạng ra cùng số dòng/cột; ô trống điền trung bình đúng |
| D2 Vẽ mô hình | 2.1–2.13, 2.8 | React Flow với node/edge tuỳ biến theo khoá sơ đồ 🔒 trong `design/design.md`; trạng thái ở Zustand; mọi thao tác là Command; tự lưu bản nháp vào trình duyệt (mục 12a); code R sinh ở **giao diện** cho thẻ "Code R" (xem trước) và ở **R** (`codegen.R`) cho file xuất, đối chiếu hai bản giống nhau (unit test ở D0.18 cuối kế hoạch). Playwright bắt đầu sau D0.18 |
| D3 Phân tích | 3.1–3.9 | Mỗi phân tích là một phần trong gói cắm `pls` (R) + thẻ kết quả (giao diện) theo `result.schema.json`. Mỗi bước so tay với seminr và **thêm số vàng vào `apps/r-engine/tests/`** (chạy trong CI, ngoại lệ làm sớm). Bootstrap dùng phiếu việc + tiến độ thật |
| D4 Xuất kết quả | 4.1–4.6 | Excel/Word APA làm ở **R** (`openxlsx`, `officer`) theo luật R trước; PNG/SVG sơ đồ làm ở giao diện |
| D5 Lưu, chia sẻ | 5.1–5.4 | Bảng do Django migrations tạo (không tạo tay trong Supabase); `share_code` ngẫu nhiên dài; quyền kiểm tra ở Service (unit test ở D0.18 cuối kế hoạch) |
| D6 Admin, tài khoản | 6.1–6.20 | Đăng nhập qua port `AuthClient` (giao diện) và `AuthVerifier`/`AuthAdmin` (Django); kiểm tra A không đọc được mô hình riêng tư của B qua API **và** gọi thẳng Supabase; A4 hiện thêm `app_errors`. **⏰ Xong D6 thì nhắc người dùng kiểm D0.16** (việc định kỳ trên Vercel, ghi chú 17-12-2026): có dòng `cron_daily` mức `info` mỗi ngày trong `app_errors` (xem được ở A4), và phiếu bị bỏ dở đã được đánh dấu xong hoặc lỗi |
| D7 Chống quá tải | 7.1–7.2 | Giới hạn ở tầng Service, đọc `app_settings`; giới hạn bootstrap theo máy R (Render: mặc định 2000, tối đa 5000 kèm cảnh báo) |
| D8 Đưa R lên mạng chính thức | 8.1–8.3 | 8.1 đã chốt: Render (thử nghiệm) → **host riêng** (chính thức). 8.2: dựng `docker-compose.host.yml` cho R trên host riêng (Caddy HTTPS), đổi `R_BASE_URL`. 8.3: chạy lại số vàng trên host |
| **Trước khi chạy thật** | D0.18 (dời từ D0) | **⏰ Dừng, nhắc người dùng:** (1) viết unit test theo mục 11 cho phần đã làm; (2) chuyển A2 (nhánh `feat/...`, PR, bảo vệ `main`, CI xanh mới gộp); (3) tạo bộ chạy thật riêng (`plsweb-api`, `plsweb-web`, Supabase thật, khoá riêng) theo `main`, bộ test chuyển sang nhánh thử. Kiểm tra: CI chạy cả unit test; đẩy thẳng lên `main` bị chặn |

### Sau D8
Chức năng tương lai (`docs/plan.md` mục 7): mỗi phương pháp là một gói cắm mới ở 3 nơi; thứ tự chốt khi tới lúc.
