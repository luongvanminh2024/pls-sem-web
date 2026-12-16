# Memory: Dev (lập trình) — `dev/`

> Cập nhật lần cuối: 17-12-2026 00:07:15 (giờ Việt Nam, UTC+07:00). Mục lục chung: `../memory.md`.

## Trạng thái

- Commit/push gần nhất: `feat: run the mobi sample end to end from the web app (D0.12)` lên `main`.

🟡 Đang làm giai đoạn D0. **Xong D0.12** (17-12-2026): nối trọn vòng. Django: `analysis/services/runner.py` (`JobRunner`: `create_sample_job`, `dispatch` chỉ gửi phiếu `queued` và chuyển sang `dispatched` trong `on_attempt` (khoá dòng, nên bấm 2 lần không chạy trùng), R không với tới → giữ `queued` + `notice=engine_starting`, `429` → `engine_busy`, hết giờ → giữ nguyên chờ `progress.json`, `409` của R → coi như đang chạy; `refresh` đọc `progress.json` (dispatched→running, cập nhật %), thấy done/error thì `_finish`; im lặng quá `STALE_AFTER_S`=120 giây thì về `queued` + `notice=resending`, đủ 3 lần gửi thì `error` mã `r_not_responding`; `_finish` kiểm sha256 của `result.json`, sai → `error` mã `result_checksum_mismatch`, gọi 2 lần không sao). API `analysis/api/jobs.py`: `POST /api/v1/jobs`, `POST /api/v1/jobs/{id}/run`, `GET /api/v1/jobs/{id}`, `GET /api/v1/jobs/{id}/result` (link tải có hạn, `public=True`). SeaweedFS đã trả CORS cho `localhost:5173`. Giao diện: `src/shared/api/client.ts` (`NetworkError` tách khỏi `ApiError`), `src/shared/api/jobs.ts` (kiểu viết tay, D0.13 sẽ sinh), `src/features/mobi-demo/useSampleRun.ts` (tạo → gọi run không chờ → hỏi 2 giây/lần trong 30 giây rồi 5 giây/lần; thấy `queued` thì gọi run lại; mất mạng thì thử lại tăng dần và bật dải "Mất kết nối") và `MobiDemo.tsx` (nút, thanh tiến độ, bảng hệ số). Thêm 12 khoá i18n `demo.*`, `net.offline` (634 khoá). Đã thử trên trình duyệt: bấm nút ra 9 hệ số đúng D0.6 (0,506 … 0,066), `runs` thêm dòng chỉ có thời gian/backend, không lỗi console.

**Xong D0.11b** (17-12-2026): `core/adapters/fallback_r_client.py` (`FallbackRClient(primary=vercel, secondary=render)`), bật bằng `R_BACKEND=fallback`. Phiếu có `bootstrap_samples` > `R_VERCEL_MAX_BOOTSTRAP` (mặc định 4000) đi thẳng Render; còn lại thử Vercel, Vercel không với tới/`429`/cầu dao mở thì gửi cùng phiếu (cùng `job_id`, cùng đường dẫn kho) sang Render. `HttpRClient` đổi: trước khi giao phiếu gọi `/health` (chờ 5 giây, thử 2 lần) để R ngủ/chết báo lỗi nhanh (`ComputeUnavailableError`); đã giao phiếu thì **không gửi lại** trong adapter: hết giờ hoặc `504` → `ComputeTimeoutError` (R có thể vẫn đang tính, người gọi đọc `progress.json`). `ComputeClient.run(job_request, on_attempt)` gọi `on_attempt(tên máy)` ngay trước khi giao phiếu để ghi `jobs.backend`. Thêm `analysis/services/job_request.py` (dựng `job_request` + link ghi `jobs/<id>/progress.json` và `result.json`, hạn 1 giờ) và mẫu `analysis/samples/mobi.json`. Kiểm tay `devtools/try_fallback.py` trong hộp api (Render chưa có nên R ở máy đóng vai "render", "vercel" trỏ địa chỉ chết): 4/4 PASS (phiếu tự sang render và xong, `jobs.backend`=render, `progress.json` done, 5000 bootstrap đi thẳng render). Thử với Render thật ở D0.15/D0.17.

**Xong D0.11** (17-12-2026): adapter chỉ dùng thư viện chuẩn Python (không thêm gói): `core/adapters/s3_storage.py` (`S3Storage`, ký SigV4 dạng link, kiểu path-style, hỗ trợ endpoint có đường dẫn như Supabase `/storage/v1/s3`; `public=True` dùng `S3_PUBLIC_ENDPOINT` cho trình duyệt, còn lại `S3_ENDPOINT` cho Django/R; đọc/size/xoá cũng qua link ký), `core/adapters/http_r_client.py` (`HttpRClient`: chữ ký HMAC giống R, chờ kết nối 5 giây, chờ chạy 295 giây, thử lại 2 lần với lỗi mạng/5xx, `429` → `ComputeBusyError`, 4xx → `ComputeRejectedError`, cầu dao 3 lỗi/60 giây thì nghỉ 60 giây), `accounts/adapters/dev_fake_auth.py` (`DevFakeAuth`, token `dev:a|b|admin`, không cho tạo khi `DEBUG` tắt), `core/adapters/db_error_reporter.py`. `core/container.py`: `get_storage()`, `get_compute()`, `make_r_client(name)`, `get_auth_verifier()`, `get_error_reporter()`; cấu hình `PLSWEB_STORAGE`, `PLSWEB_R`, `PLSWEB_AUTH_BACKEND` trong settings (biến: `AUTH_BACKEND`, `STORAGE_BACKEND`, `S3_*`, `R_BACKEND`, `R_LOCAL_URL`, `R_VERCEL_URL`, `R_RENDER_URL`, `HMAC_SECRET`, `R_CONNECT_TIMEOUT_S`, `R_RUN_TIMEOUT_S`). Kiểm tay `apps/api/devtools/try_adapters.py` (chạy trên máy, đọc khoá từ `infra/.env`): 12/12 PASS (tải lên bằng link, đọc lại, tải xuống, xoá, R health, gọi có chữ ký, dev login, DevFakeAuth từ chối khi tắt DEBUG, ghi app_errors).

**Xong D0.1** (16-12-2026): thư mục `apps/{web,api,r-engine}`, `packages/{schemas,i18n}`, `infra`, `.github/workflows`; `.gitignore` chặn `.env*` (trừ `.env.example`); `.editorconfig`; `.gitattributes` (LF); `.pre-commit-config.yaml` (hook chung + hook chặn file `.env`; hook riêng từng app thêm ở D0.2/D0.5/D0.8).

**Xong D0.2** (16-12-2026): `apps/web` Vite 8 + React 19 + TypeScript 6.0 (`strict`, `noUncheckedIndexedAccess`), ESLint 10 (typescript-eslint `strictTypeChecked`, cấm `any`) + Prettier; lệnh `dev`, `lint`, `typecheck`, `build`, `format`. i18next đọc `packages/i18n/{vi,en}.json` qua alias `@i18n` (khoá phẳng kiểu `home.hello`, biến dạng `{n}` giống `i18n.js` của prototype). Trang chủ hiện "Xin chào". Hook pre-commit chạy ESLint/Prettier cho `apps/web`.

**Xong D0.3** (16-12-2026): chuyển đủ 612 khoá từ `design/prototype-creative/i18n.js` sang `packages/i18n/vi.json`, `en.json` (giữ thứ tự gốc), thêm 7 khoá `app.*`, `home.*`, `lang.*` → 619 khoá. Nút VI/EN (`src/shared/ui/LanguageSwitcher.tsx`) nhớ lựa chọn trong localStorage khoá `plsweb.lang` (giống prototype), cập nhật `<html lang>`. Lệnh `npm run i18n:check` (trong `apps/web`) so khoá, giá trị rỗng và biến `{...}` giữa 2 file; có hook pre-commit tương ứng. Hiện nạp cả 2 file vào bundle (~60 KB); khi lớn hơn thì chuyển sang nạp theo ngôn ngữ.

**Xong D0.4** (16-12-2026): `packages/schemas` gồm `model.schema.json` v1 (nội dung file `.plsweb`: model, layout, run_settings, data, results; `save_level` 1/2/3 ràng buộc có/không có `data.rows`, `results`), `result.schema.json` v1 (khối `table|chart|r_output|diagram_overlay`, nhãn là khoá i18n), `job.schema.json` (`job_request`, `job_status` có `unknown`, `job_result` mang `result_json` dạng chuỗi + sha256). Ví dụ: `mobi.plsweb` (mô hình mobi chuẩn của seminr, 6 biến ẩn, 9 đường dẫn), `mobi-moderation-hoc.plsweb`, ví dụ result/job (số minh hoạ), `examples/invalid/` phải bị từ chối. `npm run validate` (ajv 2020-12) + kiểm tra chéo (id trùng, tham chiếu, vòng lặp, cột dữ liệu, khoá i18n, sha256); hook pre-commit. Ánh xạ sang seminr ở `packages/schemas/README.md`: phản ánh = composite mode_A (không dùng PLSc).

**Xong D0.5** (16-12-2026): `apps/r-engine` dùng `rocker/r-ver:4.6.2` ghim digest (Ubuntu 26.04), `renv.lock` khoá 87 gói (seminr 2.6.0, plumber 1.3.3, mirai 2.7.4, digest, jsonlite) cài bản dựng sẵn từ Posit Package Manager. Gói khai trong `DESCRIPTION` → `Imports`; tạo lại lock bằng `scripts/update-lock.sh` chạy trong Docker (máy người dùng không cài R). `GET /health` trả `{"status":"ok",...}` kèm phiên bản. Chạy bằng user không phải root, cổng lấy từ `PORT` (mặc định 8000). Ảnh ~2 GB, dựng lần đầu ~4 phút.

**Xong D0.6** (16-12-2026): khung gói cắm R (`R/registry.R`: `register_analysis`, `run_analysis`; `R/errors.R`: lỗi có mã) và gói `R/analyses/pls/` (`model.R` kiểm tra mô hình + dịch sang seminr gồm phản ánh/cấu tạo, bậc cao two-stage, điều tiết; `pls.R` ước lượng; `result.R` ra kết quả theo `result.schema.json`: overlay, bảng hệ số đường dẫn, R², hệ số tải có tô màu < 0,708 / < 0,40, trọng số, `summary()` gốc). **mobi: 9 hệ số đường dẫn khớp seminr chạy thẳng** (`scripts/reference-mobi.R`) ở 3 chữ số; kết quả qua được `npm run validate`. Thêm 3 khoá i18n (`col.r2`, `col.weight`, `basic.weights`) → 622 khoá. Chạy tay: `scripts/run-example.R` (xem README của r-engine).

**Xong D0.10** (16-12-2026): bảng qua migrations: `profiles` (accounts; `id` UUID trùng id tài khoản đăng nhập), `jobs` + `runs` (analysis), `app_errors` + `app_settings` (core). `app_settings` dạng khoá → JSON, mặc định ở `core/services/settings.py` (max_file_mb 10, runs_per_minute 5, max_bootstrap 5000, anonymous_retention_months 6: số tạm, admin sửa ở D6). `jobs.model_id` tạm là UUID trơn (thành khoá ngoài tới `models` ở D5); `app_errors.job_id/user_id` và `runs.job_id` là UUID trơn (không chặn xoá), `runs.job_id` duy nhất. Máy trạng thái `analysis/job_state.py` (thuần Python): queued→dispatched/error/cancelled; dispatched→running/done/error/cancelled/queued; running→done/error/cancelled/queued; tối đa 3 lần gửi (`MAX_DISPATCHES`). Mọi đổi trạng thái qua `JobService.move()` (khoá dòng `select_for_update`, ghi giờ, tăng `dispatch_attempts`), phát `job_finished`/`job_failed` (Django signals, `analysis/events.py`) **sau khi commit**; bộ nghe `analysis/handlers.py` ghi `runs` và `app_errors`, lỗi của bộ nghe chỉ ghi log. Kiểm tay: `devtools/try_job_state.py` qua `manage.py shell` → 7/7 PASS trên PostgreSQL (để lại 2 phiếu thử `analysis='d0.10-check'` trong CSDL máy). RLS "chặn hết" của Supabase làm ở D0.15.

**Xong D0.9** (16-12-2026): `infra/docker-compose.yml` (tên dự án `plsweb`): `postgres` 17.12-alpine3.25 (cùng đời với Supabase), `seaweedfs` 4.58 (`infra/seaweedfs/start.sh` tạo file khoá S3 trong hộp từ biến môi trường) + `seaweedfs-init` tạo bucket `plsweb` (chạy lại không lỗi), `r-engine`, `api` (`apps/api/Dockerfile`, python 3.14.11-slim; tự `migrate` rồi `runserver`), `web` (`infra/web.Dockerfile`, node 24.24 LTS, ngữ cảnh build là gốc repo, `.dockerignore` gốc). Cổng: web 5173, api 8001, R 8000, SeaweedFS 9333 (trang quản lý) và 8333 (S3), PostgreSQL 5432. Khoá: `node infra/scripts/init-env.mjs` tạo `infra/.env` ngẫu nhiên (không in). Django đọc `DATABASE_URL` (`postgres://...`, rỗng = SQLite), thêm `psycopg[binary]==3.3.10`. Vite chuyển `/api` sang Django (`VITE_API_PROXY`, mặc định `http://localhost:8001`). `api` đã nhận sẵn biến R và S3 cho D0.11. `try-run.mjs` cũng ghim seaweedfs 4.58. Đã thử: web hiện "Xin chào", `/api/health` ok với PostgreSQL (14 migration), `/api/health` qua cổng web cũng ok, trang SeaweedFS mở được, PUT S3 không chữ ký bị 403, `down` rồi `up` lại và `down -v` rồi `up` đều chạy.

**Xong D0.8** (16-12-2026): `apps/api` Django 6.1.4 + django-ninja 1.8.0 + pydantic 2.14 + python-dotenv (ghim trong `requirements.txt`; công cụ `requirements-dev.txt`: ruff 0.17.7, mypy 2.5.0 strict + django-stubs 6.1.3). Môi trường ảo `apps/api/.venv` (Python 3.15 máy bạn; code nhắm 3.12 vì Vercel chỉ có 3.12–3.14). `config/` (settings đọc `.env`, `api.py` một `NinjaAPI` duy nhất, urls, wsgi/asgi); 6 module `core, accounts, models_store, datasets, analysis, admin_panel`, mỗi module có `api/ services/ repositories/ adapters/` (docstring ghi luật tầng). `core/ports.py` (AuthVerifier, ObjectStorage, ComputeClient, ErrorReporter), `core/container.py` để trống tới D0.11. `GET /api/health` → `{"status":"ok","version":"0.1.0","checks":{"database":"ok"}}` (503 + `degraded` khi CSDL lỗi), `/api/docs` (Swagger), `/api/openapi.json`. Lỗi luôn dạng `{"error":{"code","message","params"}}` (cả 404/500 khi tắt DEBUG). Tắt DEBUG mà thiếu `DJANGO_SECRET_KEY` thì không chạy; bật DEBUG mà thiếu thì tạo khoá ngẫu nhiên mỗi lần chạy. CSDL tạm SQLite (PostgreSQL ở D0.9). Hook pre-commit: ruff-check + ruff-format cho `apps/api`; mypy chạy tay (sẽ vào CI ở D0.14). `manage.py runserver 8001` (8000 là cổng R).

**Xong D0.7b: R trên Vercel ĐẠT** (16-12-2026). Dự án Vercel riêng `plsweb-r-engine` (tài khoản Hobby `minh-van-luong`), địa chỉ https://plsweb-r-engine.vercel.app, xây từ `apps/r-engine` bằng Container runtime (beta): `vercel link` + `vercel project update --framework container` + `vercel deploy --prod` (Vercel tự build ảnh từ Dockerfile, 2,4 phút; `.vercelignore` chặn `.env`, `out/`). Biến môi trường đặt trong Vercel: `HMAC_SECRET` (sensitive, cùng giá trị `.env` ở máy, đổi khi lên thử nghiệm thật), `PORT=8000`, `BENCH_ENABLED=true`, `R_WORKERS=1`, `SEMINR_CORES=1`, `JOB_TIMEOUT_S=290`, `R_BACKEND_NAME=vercel`. Đo bằng `node devtools/try-run.mjs bench <url>`:

| Đo | Vercel (1 vCPU, 2 GB) | Máy bạn (1 nhân) |
|---|---|---|
| `/health` (từ VN, máy đang thức) | 0,7–1,9 giây | 11 ms |
| Không chữ ký | 401 | 401 |
| mobi 2000 bootstrap | **25,1 giây**, bộ nhớ đỉnh 151 MB | ~12 giây (ước từ 1000 = 6,1 giây) |
| mobi 5000 bootstrap | **59,8 giây**, bộ nhớ đỉnh 190 MB | |
| Giờ CPU tiêu (cả lần đo) | 0,02 / 4 giờ một tháng | |

Kết luận: Vercel chậm khoảng gấp đôi máy bạn nhưng dư sức: trong 290 giây chạy được khoảng 23.000 bootstrap mobi; mỗi lần 2000 bootstrap tốn ~25 giây CPU, tức ~570 lần/tháng nếu cả 4 giờ dành cho R (thực tế ít hơn vì giao diện + Django dùng chung). Khởi động nguội: sau ~7 phút nghỉ `/health` vẫn trả lời 0,9 giây, chưa bắt được một lần khởi động nguội thật (đo lại ở D0.17). → Làm D0.11b (`FallbackRClient`).

**Kho file ở máy: SeaweedFS** (chốt 16-12-2026): ảnh Docker MinIO đã bị gỡ (dự án lưu trữ, chỉ còn mã nguồn AGPL), người dùng đồng ý thay bằng SeaweedFS (`chrislusf/seaweedfs`, Apache-2.0, chuẩn S3 cổng 8333, link có hạn). Đã sửa `plan.md` (mục 2, 5, 7, 9, 13, D0.7/D0.9/D0.11/D0.12). Code Django không đổi vì đi qua `S3Storage`. Khi dựng D0.9 nhớ ghim phiên bản ảnh (không dùng `latest`).

**Xong D0.7** (16-12-2026): R không giữ trạng thái. `POST /v1/run` (HMAC: `X-Plsweb-Timestamp` + `X-Plsweb-Signature`, lệch tối đa 5 phút) chạy phiếu trong worker `mirai` (`R_WORKERS`), ghi `progress.json` (0/10/90/100) và `result.json` qua link có hạn, trả `job_status` cuối kèm sha256; lỗi có mã (`invalid_model`, `input_download_failed`, `timeout`…) ghi cả vào `progress.json`; `429` khi bận, `409` khi trùng; `POST /v1/bench` (bật bằng `BENCH_ENABLED=true`). Engine không chạy nếu thiếu `HMAC_SECRET` (≥ 32 ký tự). `job.schema.json` lên v2 (thêm `output`, bỏ `job_result`). Công cụ thử `apps/r-engine/devtools/try-run.mjs` (dựng kho S3 tạm + R, đóng vai Django): **15/15 PASS**. Số đo máy bạn: 1000 bootstrap mobi 6,1 giây, bộ nhớ đỉnh 165 MB. Đọc dữ liệu từ link mới hỗ trợ CSV (xlsx/sav ở D1).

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
- Ba môi trường; máy bạn chạy không cần Supabase (PostgreSQL + SeaweedFS + đăng nhập giả).
- Lỗi: Sentry cho Django; lỗi R do Django ghi vào `app_errors`; trình duyệt không ghi lỗi vào CSDL.
- Kiểm thử *(sửa 16-12-2026)*: **trong lúc code chưa viết unit test**, kiểm tra bằng tay theo từng bước; CI chỉ chạy lint + kiểm tra kiểu + dựng thử trên `main`.
- Commit/push *(16-12-2026)*: xong **một tính năng đủ lớn** thì dừng, commit + push lên `luongvanminh2024/pls-sem-web` với lời commit **tiếng Anh** nói rõ tính năng, rồi cập nhật file memory này và `../memory.md`. Điểm push gợi ý: `plan.md` cuối bảng D0; quy ước: mục 10a.

**Đổi kế hoạch R** (16-12-2026, người dùng đồng ý): R **không giữ trạng thái**. Mỗi phiếu tính trọn trong một lời gọi `POST /v1/run`; R ghi `progress.json` và `result.json` thẳng vào kho qua link có hạn; Django đọc tiến độ từ kho, không hỏi R. Chọn nơi chạy R bằng `R_BACKEND=vercel|render`; bước mới **D0.7b** thử R trên Vercel (đo bằng `/v1/bench`); nếu đạt thì **D0.11b** `FallbackRClient` (Vercel trước, Render sau, ghi cột `backend` của phiếu). Chi tiết: `plan.md` mục 1 (dòng 5c, 6), 2.1, 6, 12a, 14.

## Bước tiếp theo

- **D0.12b** trong `plan.md`: diễn tập lỗi mạng (tắt R, tắt R giữa chừng, ngắt mạng trình duyệt, làm hỏng kết quả). Người dùng cho làm liền D0.11→D0.17, báo sau mỗi bước; chỉ dừng khi cần người dùng (tài khoản Supabase/Render/Sentry, khoá).

## Nhắc người dùng (đừng quên)

- ⏰ **Bước D0.18 (sau khi bản thử nghiệm chạy ổn trên Vercel, xong D0.15): nhắc người dùng (1) viết unit test cho phần đã làm, (2) chuyển từ A1 sang A2** (nhánh riêng + PR + bảo vệ `main`, chỉ gộp khi CI xanh). Người dùng dặn ngày 16-12-2026.

## Còn mở

- Lần gọi `/v1/run` đầu tiên sau khi bật R mất ~9 giây ở bước tải dữ liệu (lần sau gần như tức thì): xem lại khi đo ở D0.7b/D0.17.

- **Vercel Hobby tính chung cho cả tài khoản** (tra 16-12-2026): 4 giờ CPU/tháng, 1 triệu lần gọi; giao diện, Django và R nếu chung một tài khoản thì dùng chung hạn mức này; vượt thì Vercel tạm dừng tới 30 ngày. Bootstrap tốn CPU nhiều nên R trên Vercel có thể ăn hết hạn mức: phải đo ở D0.7b. Hobby chỉ cho dùng cá nhân, không thương mại; quy định fair use cấm lách giới hạn, nên **tạo thêm tài khoản Vercel để lấy thêm hạn mức có rủi ro bị khoá**. Hướng an toàn: Render là chính cho R, Vercel chỉ cho việc ngắn; hoặc Vercel Pro khi cần.
- Chưa rõ: R trong Vercel có tính tiếp khi Django ngắt kết nối không (Render thì có). Kiểm ở D0.7b.

- R kiểm tra schema bằng `jsonvalidate` phải dùng engine `ajv` (schema viết theo draft 2020-12); kiểm tra lúc làm D0.6–D0.7.
- Mô hình phản ánh đang ánh xạ composite mode_A (theo sách Hair 2021). Nếu sau này cần PLSc (`reflective()` của seminr) thì thêm giá trị mới vào `measurement` hoặc tuỳ chọn trong `run_settings`.

- **TypeScript ghim bản 6.0.x, không lên 7**: typescript-eslint 8.76 chỉ hỗ trợ TS < 6.1 (kiểm tra 16-12-2026). Lên TS 7 khi typescript-eslint hỗ trợ. Vite mới mặc định dùng oxlint, ta vẫn giữ ESLint theo kế hoạch.

- Máy người dùng đã có Docker Desktop 29.10.1 + compose v5.8.1 (16-12-2026), **không cài R**: mọi lệnh R chạy trong Docker. Python gọi bằng `py` (3.15), lệnh `python` trỏ tới Microsoft Store.
- seminr kéo theo gói vẽ hình (DiagrammeR, igraph, V8) nên ảnh R nặng ~2 GB; nếu Render chậm khi tải ảnh thì xem lại ở D0.15.
- lintr/styler cho R chưa chạy ở pre-commit (máy không có R); chạy trong Docker ở CI (D0.14).
- `pre-commit` chưa cài trên máy người dùng: `py -m pip install pre-commit` rồi `pre-commit install`.

- Thời gian bootstrap thật trên Render (ước 2–5 phút cho 2000 lần, n ≈ 350): đo ở D0.17 rồi ghi số vào đây.
- Sentry cho giao diện: làm sau.
- `infra/docker-compose.host.yml` cho host riêng: làm ở D8.
