# Memory: Dev (lập trình) — `dev/`

> Cập nhật lần cuối: 16-12-2026. Mục lục chung: `../memory.md`.

## Trạng thái

- Commit/push gần nhất: `feat(web): add VI/EN language switcher and full i18n key set (D0.3)` lên `main`.

🟡 Đang làm giai đoạn D0. **Xong D0.1** (16-12-2026): thư mục `apps/{web,api,r-engine}`, `packages/{schemas,i18n}`, `infra`, `.github/workflows`; `.gitignore` chặn `.env*` (trừ `.env.example`); `.editorconfig`; `.gitattributes` (LF); `.pre-commit-config.yaml` (hook chung + hook chặn file `.env`; hook riêng từng app thêm ở D0.2/D0.5/D0.8).

**Xong D0.2** (16-12-2026): `apps/web` Vite 8 + React 19 + TypeScript 6.0 (`strict`, `noUncheckedIndexedAccess`), ESLint 10 (typescript-eslint `strictTypeChecked`, cấm `any`) + Prettier; lệnh `dev`, `lint`, `typecheck`, `build`, `format`. i18next đọc `packages/i18n/{vi,en}.json` qua alias `@i18n` (khoá phẳng kiểu `home.hello`, biến dạng `{n}` giống `i18n.js` của prototype). Trang chủ hiện "Xin chào". Hook pre-commit chạy ESLint/Prettier cho `apps/web`.

**Xong D0.3** (16-12-2026): chuyển đủ 612 khoá từ `design/prototype-creative/i18n.js` sang `packages/i18n/vi.json`, `en.json` (giữ thứ tự gốc), thêm 7 khoá `app.*`, `home.*`, `lang.*` → 619 khoá. Nút VI/EN (`src/shared/ui/LanguageSwitcher.tsx`) nhớ lựa chọn trong localStorage khoá `plsweb.lang` (giống prototype), cập nhật `<html lang>`. Lệnh `npm run i18n:check` (trong `apps/web`) so khoá, giá trị rỗng và biến `{...}` giữa 2 file; có hook pre-commit tương ứng. Hiện nạp cả 2 file vào bundle (~60 KB); khi lớn hơn thì chuyển sang nạp theo ngôn ngữ.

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

- **D0.4** trong `plan.md`: `packages/schemas` (`model.schema.json` v1, `result.schema.json` v1, `job.schema.json`, ví dụ `mobi.plsweb`) + lệnh kiểm tra schema. Chờ người dùng xác nhận D0.3 trước. Nhớ luật `../CLAUDE.md`: mỗi lần một bước, xong thì dừng chờ xác nhận.

## Nhắc người dùng (đừng quên)

- ⏰ **Bước D0.18 (sau khi bản thử nghiệm chạy ổn trên Vercel, xong D0.15): nhắc người dùng (1) viết unit test cho phần đã làm, (2) chuyển từ A1 sang A2** (nhánh riêng + PR + bảo vệ `main`, chỉ gộp khi CI xanh). Người dùng dặn ngày 16-12-2026.

## Còn mở

- **TypeScript ghim bản 6.0.x, không lên 7**: typescript-eslint 8.76 chỉ hỗ trợ TS < 6.1 (kiểm tra 16-12-2026). Lên TS 7 khi typescript-eslint hỗ trợ. Vite mới mặc định dùng oxlint, ta vẫn giữ ESLint theo kế hoạch.

- Máy người dùng **chưa có Docker** (kiểm tra 16-12-2026): cần cài Docker Desktop trước D0.5. Python gọi bằng `py` (3.15), lệnh `python` trỏ tới Microsoft Store.
- `pre-commit` chưa cài trên máy người dùng: `py -m pip install pre-commit` rồi `pre-commit install`.

- Thời gian bootstrap thật trên Render (ước 2–5 phút cho 2000 lần, n ≈ 350): đo ở D0.17 rồi ghi số vào đây.
- Sentry cho giao diện: làm sau.
- `infra/docker-compose.host.yml` cho host riêng: làm ở D8.
