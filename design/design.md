---
version: anydesign-1
name: PLS-SEM (SemInR) Web
source: docs/plan.md (thiết kế mới theo kế hoạch, không trích từ trang có sẵn)
captured_at: 2026-12-15
description: |
  Công cụ phân tích PLS-SEM trên web cho sinh viên và người làm luận văn. Giao diện sáng,
  yên tĩnh, dày thông tin như phần mềm thống kê, nhưng mọi bước đều có lời giải thích.
  Màu xanh dương chỉ dành cho hành động chính và cho biến ẩn trên sơ đồ.
colors:
  primary: "#2457C5"
  primary-hover: "#1C47A3"
  primary-soft: "#E8EEFB"
  page: "#F5F7FA"
  surface: "#FFFFFF"
  surface-sunken: "#EEF1F5"
  text-primary: "#18202B"
  text-muted: "#556070"
  border: "#DCE1E8"
  border-strong: "#B9C2CE"
  construct-fill: "#1E90FF"
  construct-stroke: "#0B5CC2"
  indicator-fill: "#FFFF00"
  indicator-stroke: "#C9B800"
  path: "#1A1A1A"
  moderator: "#2F5D5D"
  moderator-soft: "#E3EDED"
  success: "#1B7A4B"
  success-soft: "#E3F4EA"
  warning: "#9A5A00"
  warning-soft: "#FFF1D6"
  error: "#C02A2A"
  error-soft: "#FDEBEB"
  imputed: "#FFE2BF"
  code-bg: "#141A22"
  code-text: "#D9E1EA"
  r-comment: "#9AA5B1"
  r-string: "#B5BD68"
  r-number: "#F0A46C"
  r-keyword: "#C397D8"
  r-function: "#7FB2E5"
  r-argument: "#F0C674"
  r-operator: "#70C0B1"
typography:
  display: { fontFamily: "Inter, system-ui, sans-serif", fontSize: 36px, fontWeight: 700, lineHeight: 1.2, letterSpacing: -0.02em }
  title: { fontFamily: "Inter, system-ui, sans-serif", fontSize: 22px, fontWeight: 650, lineHeight: 1.2, letterSpacing: -0.01em }
  heading: { fontFamily: "Inter, system-ui, sans-serif", fontSize: 16px, fontWeight: 600, lineHeight: 1.2 }
  body: { fontFamily: "Inter, system-ui, sans-serif", fontSize: 14px, fontWeight: 400, lineHeight: 1.5 }
  caption: { fontFamily: "Inter, system-ui, sans-serif", fontSize: 12px, fontWeight: 500, lineHeight: 1.4 }
  label-caps: { fontFamily: "Inter, system-ui, sans-serif", fontSize: 11px, fontWeight: 600, letterSpacing: 0.06em }
  mono: { fontFamily: "JetBrains Mono, ui-monospace, monospace", fontSize: 12.5px, fontWeight: 400, lineHeight: 1.55 }
spacing:
  base: 4px
  scale: [4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 48, 56]
rounded:
  sm: 6px
  md: 10px
  lg: 14px
  pill: 999px
shadows:
  card: "0 1px 2px rgba(16,24,40,0.06)"
  pop: "0 8px 24px rgba(16,24,40,0.14), 0 2px 6px rgba(16,24,40,0.08)"
components:
  button-primary: { backgroundColor: "{colors.primary}", textColor: "{colors.surface}", rounded: "{rounded.sm}", height: 36px, padding: 0 14px }
  button-secondary: { backgroundColor: "{colors.surface}", textColor: "{colors.text-primary}", borderColor: "{colors.border}", rounded: "{rounded.sm}", height: 36px, padding: 0 14px }
  input: { backgroundColor: "{colors.surface}", borderColor: "{colors.border-strong}", rounded: "{rounded.sm}", height: 36px, padding: 0 10px }
  card: { backgroundColor: "{colors.surface}", borderColor: "{colors.border}", rounded: "{rounded.md}", shadow: "{shadows.card}", padding: 20px }
  alert: { rounded: "{rounded.sm}", padding: 12px 14px }
  tab: { textColor: "{colors.text-muted}", activeColor: "{colors.primary}", padding: 10px 12px }
  construct-node: { backgroundColor: "{colors.construct-fill}", selectedBorder: "{colors.construct-stroke}", radius: 44px }
  indicator-node: { backgroundColor: "{colors.indicator-fill}", border: none, width: 70px, height: 30px }
  interaction-box: { backgroundColor: "{colors.moderator}", textColor: "{colors.surface}", line: "1.4px dashed {colors.path}" }
  r-output: { backgroundColor: "{colors.code-bg}", textColor: "{colors.code-text}", rounded: "{rounded.sm}", padding: 14px }
  threshold-cell: { red: "{colors.error-soft}", amber: "{colors.warning-soft}", imputed: "{colors.imputed}" }
  modal: { backgroundColor: "{colors.surface}", rounded: "{rounded.lg}", shadow: "{shadows.pop}", width: 560px }
  model-name-chip: { backgroundColor: "{colors.surface-sunken}", borderColor: "{colors.border}", rounded: "{rounded.sm}", height: 30px, width: 326px }
  account-menu: { backgroundColor: "{colors.surface}", borderColor: "{colors.border}", rounded: "{rounded.sm}", shadow: "{shadows.pop}", avatar: "{colors.primary}" }
  sso-button: { backgroundColor: "{colors.surface}", borderColor: "{colors.border}", rounded: "{rounded.sm}", height: 42px }
  canvas-hud: { backgroundColor: "{colors.surface}", borderColor: "{colors.border}", rounded: "{rounded.sm}", height: 30px }
  privacy-note: { textColor: "{colors.text-muted}", icon: "🔒" }
---

# Design Analysis: PLS-SEM (SemInR) Web

> **Tài liệu nền** (cập nhật 16-12-2026): giao diện chính thức là bản sáng tạo, xem `design-creative.md` và `prototype-creative/` (prototype duy nhất). Prototype gốc `prototype/` và ảnh `screenshots/` **đã xoá**; xem lại được trong lịch sử git. Tài liệu này giữ lại vì chứa các luật nền mà bản sáng tạo dùng chung: khoá sơ đồ 🔒, thành phần, luồng màn hình. Chỗ nào bản sáng tạo ghi khác thì theo `design-creative.md`.

> Analysis generated with the `anydesign` skill. Date: 2026-12-15. Emphasis: design system + reconstruction (thiết kế mới từ kế hoạch)

## Source

- **Loại nguồn:** kế hoạch bằng chữ `docs/plan.md` và quy tắc `CLAUDE.md`. Không có ảnh hay trang web có sẵn, nên đây là bản **thiết kế mới**, không phải bản trích xuất.
- **Cách làm:** chuyển từng màn hình M1–M8, A1–A6 trong kế hoạch thành prototype HTML bấm thử được (lúc đầu là `design/prototype/`, nay đã xoá; prototype hiện tại là `design/prototype-creative/`), rồi ghi lại hệ thống thiết kế đã dùng.
- **Giới hạn:** chỉ dựng cho màn hình máy tính (rộng 1280–1440px). Số liệu kết quả trong prototype là **số minh hoạ**, không phải kết quả seminr thật.

## TL;DR

Giao diện kiểu "phần mềm thống kê dễ gần": nền xám rất nhạt, thẻ trắng, một màu xanh `{colors.primary}` (#2457C5) cho nút chính và biến ẩn. Thứ làm nên nhận diện là **ngôn ngữ sơ đồ PLS quen thuộc với người dùng SmartPLS**: vòng tròn xanh tươi đặc (biến ẩn) có R² chữ trắng đậm bên trong và tên đậm màu đen bên dưới, ô chữ nhật vàng tươi (biến quan sát), mũi tên đen mảnh, nhãn "hệ số (p)" chữ thường; biến điều tiết nối bằng mũi tên đứt nét màu đen, mỗi đường dẫn bị điều tiết một mũi tên, giá trị tương tác trong ô xanh đậm chữ trắng. Khi dựng thật, hãy giữ màu ngưỡng (đỏ, cam, xanh lá) chỉ cho ý nghĩa thống kê, không dùng để trang trí.

> **🔒 Khoá thiết kế sơ đồ mô hình (người dùng chốt ngày 15-12-2026; quy tắc này chỉ ghi ở đây, áp dụng cho phần làm giao diện).** Giao diện sơ đồ ở trang chỉnh sửa mô hình và sơ đồ kết quả **đã chuẩn, không được thay đổi**: màu (`{colors.construct-fill}`, `{colors.indicator-fill}`, `{colors.path}`, `{colors.moderator}`), hình dạng và kích thước (vòng tròn bán kính 44px, ô vàng 70×30px không viền), các đường (mũi tên đen mảnh, mũi tên điều tiết đứt nét đen chạm giữa đường dẫn), và các nhãn (tên biến ẩn đậm dưới vòng tròn, R² chữ trắng giữa vòng tròn, nhãn "hệ số (p)" không nền, hệ số tải chữ nhỏ, ô giá trị tương tác). Bản đối chiếu: `design/prototype-creative/` (hàm `renderDiagram` trong `app.js` và các luật `svg …` trong `styles.css`; `creative.css` không đổi luật sơ đồ nào). Prototype gốc `design/prototype/` từng là bản đối chiếu, đã xoá 16-12-2026, sơ đồ trong bản sáng tạo giống hệt. Phạm vi: **chỉ các thành phần của sơ đồ** (vòng tròn biến ẩn, ô biến quan sát, đường dẫn và mũi tên kể cả mũi tên điều tiết, cùng nhãn trên chúng); thanh công cụ, panel và nút xung quanh không bị khoá. Được thêm thao tác mới, miễn không đổi cách các thành phần đó trông ra sao. Chỉ sửa khi người dùng báo cập nhật quy tắc này.

## 1. Visual identity

### 1.1 Surface description

- **Personality:** chính xác, bình tĩnh, có hướng dẫn, học thuật nhưng không khô. ✅ (đã chọn khi thiết kế)
- **Mood:** bàn làm việc của người phân tích: canvas chấm lưới, bảng số căn phải, font đơn cách cho tên biến và kết quả R.
- **Stylistic references:** bố cục 3 cột của trình vẽ sơ đồ (danh sách trái, canvas giữa, thuộc tính phải); bảng kết quả theo thẻ như phần mềm thống kê để bàn. ⚠️
- **Information density:** thấp ở Trang chủ và Tải dữ liệu, cao ở Vẽ mô hình và Kết quả.
- **Implicit positioning:** công cụ miễn phí cho người viết luận văn, thay cho phần mềm cài đặt trên máy.

### 1.2 Brand voice / Atmosphere

Người dùng là sinh viên giỏi chuyên môn nhưng không phải lập trình viên, và họ sợ nhất là kết quả sai mà không biết. Vì vậy giao diện không bao giờ im lặng: ô trống được tô màu và kể ra, lỗi mô hình chỉ đúng vòng tròn, máy chủ đang ngủ thì nói "không phải lỗi", số vượt ngưỡng được tô màu kèm chú thích. Màu sắc tiết chế để những tín hiệu này nổi lên.

### 1.3 The "ONE brand thing"

- **Thứ đó:** bộ ký hiệu sơ đồ PLS theo ảnh mẫu người dùng gửi (15-12-2026): vòng tròn đặc `{colors.construct-fill}` (#1E90FF) không viền, ô `{colors.indicator-fill}` (#FFFF00) không viền, mũi tên `{colors.path}` (#1A1A1A) nét 1px.
- **Vì sao:** đây là ngôn ngữ chung của người dùng PLS-SEM; logo cũng vẽ bằng chính ba ký hiệu này (vòng tròn → mũi tên → ô).
- **Phần còn lại nhường chỗ:** khung giao diện chỉ dùng trắng, xám và một màu xanh; không có ảnh, không có gradient.
- **Xuất hiện ở:** logo, hình minh hoạ Trang chủ, canvas, sơ đồ kết quả, danh sách biến quan sát (thẻ vàng). Không dùng vàng tươi hay xanh #1E90FF cho nút hay thẻ thông thường.

## 2. Design System (tokens)

### 2.1 Colors

| Token | Hex | Role | Where it appears | Confidence |
|---|---|---|---|---|
| `primary` | #2457C5 | Hành động chính, tab đang chọn, đường dẫn đang chọn | Nút Chạy, Tạo mô hình mới, Lưu và tạo link | ✅ |
| `primary-soft` | #E8EEFB | Nền nhấn nhẹ | Mức lưu đang chọn, badge xanh, menu admin đang mở | ✅ |
| `page` | #F5F7FA | Nền trang | Mọi màn hình | ✅ |
| `surface` | #FFFFFF | Thẻ, thanh trên, panel | Thẻ, modal, panel trái/phải | ✅ |
| `text-primary` | #18202B | Chữ chính | Toàn bộ | ✅ |
| `text-muted` | #556070 | Chữ phụ, gợi ý | Mô tả, hint, tiêu đề cột admin | ✅ |
| `border` | #DCE1E8 | Viền mảnh | Thẻ, bảng, thanh trên | ✅ |
| `construct-fill` | #1E90FF | Biến ẩn trên sơ đồ | Vòng tròn đặc, logo | ✅ |
| `indicator-fill` | #FFFF00 | Biến quan sát | Ô trên sơ đồ, thẻ cột kéo được | ✅ |
| `moderator` | #2F5D5D | Ô giá trị tương tác sau khi chạy | Ô nhỏ chữ trắng trên mũi tên điều tiết | ✅ |
| `error` | #C02A2A | Vi phạm ngưỡng, lỗi chặn | AVE < 0,5, lỗi file, lỗi mô hình | ✅ |
| `warning` | #9A5A00 | Cần xem lại | Hệ số tải < 0,708, HTMT > 0,85, cảnh báo quyền riêng tư | ✅ |
| `success` | #1B7A4B | Đạt ngưỡng, có ý nghĩa | p < 0,05, đã chạy xong, link bật | ✅ |
| `imputed` | #FFE2BF | Ô đã điền trung bình | Bảng xem trước dữ liệu | ✅ |

Chưa có chế độ tối. ❓

### 2.2 Typography

Inter (Google Fonts) cho giao diện, JetBrains Mono cho tên biến quan sát, số trên sơ đồ và ô kết quả R. Dự phòng: `system-ui` và `ui-monospace`. ✅

| Token | Size | Weight | Line-height | Use |
|---|---|---|---|---|
| `display` | 36px | 700 | 1.2 | Tiêu đề Trang chủ |
| `title` | 22px | 650 | 1.2 | Tiêu đề màn hình, modal |
| `heading` | 16px | 600 | 1.2 | Tiêu đề thẻ, tiêu đề bảng |
| `body` | 14px | 400 | 1.5 | Chữ thường, ô bảng |
| `caption` | 12px | 500 | 1.4 | Hint, badge, chú thích |
| `label-caps` | 11px | 600 | — | Tiêu đề nhóm trong panel (in hoa, giãn chữ 0.06em) |
| `mono` | 12.5px | 400 | 1.55 | Kết quả R, tên biến quan sát |

Bảng số dùng `font-variant-numeric: tabular-nums` và căn phải để các cột số thẳng hàng.

### 2.3 Spacing

Đơn vị gốc 4px. Các bội số dùng: 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 48, 56. Khoảng cách giữa các khối trong một cột là 16px; lề trang 24px; đệm thẻ 20px. ✅

### 2.4 Radii

Ba bậc tách bạch: 6px cho điều khiển (nút, ô nhập, ô cảnh báo), 10px cho thẻ, 14px cho modal và vùng kéo thả. 999px chỉ cho badge, nút chuyển VI/EN và ô "Hiệu ứng tương tác". ✅

### 2.5 Elevation system

| Level | Name | Treatment | Use |
|---|---|---|---|
| 0 | Phẳng | Viền `{colors.border}` (#DCE1E8), không bóng | Bảng, panel trong màn vẽ |
| 1 | Thẻ | `{shadows.card}` (0 1px 2px rgba(16,24,40,0.06)) + viền | Thẻ, sơ đồ kết quả |
| 2 | Nổi | `{shadows.pop}` | Modal, menu Xuất, toast |

Chủ yếu dùng viền thay cho bóng; bóng lớn chỉ dành cho thứ đè lên trang. Trang trí chiều sâu duy nhất là lưới chấm 20px trên canvas.

### 2.6 Borders

Viền 1px `{colors.border}` cho thẻ và bảng, 1px `{colors.border-strong}` (#B9C2CE) cho ô nhập và nút phân đoạn. Focus: viền ngoài 2px `{colors.primary}`, cách 2px. Viền đứt nét có hai nghĩa duy nhất: vùng kéo thả, và điều khiển chỉ có trong bản mẫu (viền tím nhạt).

### 2.7 Accessibility quick-check

Các cặp chữ/nền giao diện đều đạt WCAG AA (xem `design-a11y.md`). Ngoại lệ có chủ ý: R² chữ trắng trên vòng tròn #1E90FF chỉ đạt khoảng 3.2:1, đủ cho chữ lớn đậm nhưng chưa đủ AA chữ thường; giữ vì người dùng muốn đúng màu ảnh mẫu, chữ đặt 16px đậm. Nếu cần đạt AA đầy đủ, đổi vòng tròn sang #1877E0 hoặc đậm hơn. Màu ngưỡng luôn đi kèm chữ hoặc biểu tượng (⚠, ⛔, chú thích), không dựa vào màu đơn thuần.

## 3. Components Inventory

### 3.1 Generic components

#### button-primary
- Biến thể: chính (xanh), phụ, ghost, nguy hiểm (chữ đỏ), nguy hiểm đặc (nền đỏ, chỉ ở hộp xác nhận xoá).
- Kích cỡ: sm 30px, mặc định 36px, lg 44px.
- Trạng thái: hover tối hơn (`{colors.primary-hover}`), focus viền 2px, disabled mờ 45%, đang tải có spinner.
- Mỗi màn hình chỉ một nút chính: Tạo mô hình mới, Tiếp tục, Chạy, Xuất, Lưu và tạo link.
- Confidence: ✅

#### button-secondary
- Nền trắng, viền `{colors.border}`, chữ đậm 550.
- Dùng cho hành động phụ đứng cạnh nút chính (Mở file, Lưu, Tải về, Huỷ).
- Hover: nền `{colors.surface-sunken}`.
- Confidence: ✅

#### input
- Cao 36px, viền `{colors.border-strong}`, bo 6px.
- Luôn có nhãn phía trên (13px, đậm 550) và gợi ý phía dưới (12px, chữ phụ).
- Ô số có đơn vị đứng sau (MB, lần / phút).
- Confidence: ✅

#### card
- Nền trắng, viền 1px, bo 10px, bóng cấp 1, đệm 20px.
- Biến thể: thẻ bước (Trang chủ), thẻ KPI (admin), thẻ chứa sơ đồ.
- Confidence: ✅

#### alert
- Bốn loại: thông tin (xanh), thành công (xanh lá), cảnh báo (cam), lỗi (đỏ). Luôn có biểu tượng bên trái.
- Có thể chứa liên kết mở rộng (ví dụ "Xem danh sách ô").
- Dùng cho: ô trống đã điền, lỗi file, lỗi mô hình, cảnh báo quyền riêng tư khi lưu, ghi chú Q².
- Confidence: ✅

#### tab
- Gạch chân 2px màu chính khi chọn; thẻ kết quả có số thứ tự 1–10 trong vòng tròn nhỏ.
- Tràn ngang thì cuộn ngang, không xuống dòng.
- Confidence: ✅

#### modal
- Rộng 560px (code R: 760px), bo 14px, bóng cấp 2, nền mờ phía sau.
- Đầu: tiêu đề + nút ✕. Chân: hành động phụ bên trái, Huỷ + nút chính bên phải.
- Modal đang chạy mô hình bị khoá, không bấm ra ngoài để đóng được.
- Confidence: ✅

### 3.2 Signature components

#### construct-node
Vòng tròn đặc bán kính 44px, nền `{colors.construct-fill}` (#1E90FF), không viền. Tên biến ẩn đậm 15px màu đen **bên dưới** vòng tròn (bên trên nếu biến quan sát đặt phía dưới), có viền trắng quanh chữ để đọc được khi mũi tên đi qua. Sau khi chạy: giá trị R² (ví dụ "0.672") chữ trắng đậm 16px ở giữa vòng tròn; biến ngoại sinh để trống. Chọn: viền 3.5px `{colors.construct-stroke}` (#0B5CC2). Lỗi: nền đỏ, viền đỏ đứt nét. Biến bậc cao: thêm vòng ngoài cách 5px.

#### indicator-node
Ô vuông góc 70×30px, nền `{colors.indicator-fill}` (#FFFF00), **không viền**, tên cột chữ Inter 13px màu đen. **Kéo được** để đổi chỗ từng ô (vị trí lưu riêng cho từng ô, đi theo biến ẩn khi kéo vòng tròn; đổi phía xếp thì về lại vị trí tự động). **Bấm đúp** để đổi tên cột ngay tại chỗ. Trong danh sách bên trái: bấm chọn một cột, Ctrl + bấm chọn thêm, Shift + bấm chọn một dải; cột đã chọn có viền xanh; kéo một cột trong nhóm là thả cả nhóm vào biến ẩn. Xếp thành hàng hoặc cột ở một phía của biến ẩn (trái, trên, phải, dưới, người dùng chọn). Mũi tên đo lường đi ra khi phản ánh, đi vào khi cấu tạo. Trong danh sách bên trái, cột đã dùng chuyển sang xám và ghi tên biến ẩn.

#### interaction-box
Biến điều tiết là vòng tròn xanh như biến ẩn thường. Nó nối tới **giữa** mỗi đường dẫn bị điều tiết bằng một **mũi tên đứt nét màu đen** `{colors.path}` (#1A1A1A), nét 1.4px, **đầu nhọn chạm đúng vào đường dẫn** tại điểm giữa đoạn thấy được. Nhãn số của đường dẫn bị điều tiết lùi về khoảng 30% tính từ biến nguồn để không che đầu mũi tên. Một biến điều tiết có thể điều tiết nhiều đường dẫn, mỗi đường một mũi tên riêng. Không có chữ "biến điều tiết" hay "hiệu ứng tương tác" trên sơ đồ. Sau khi chạy, giá trị tương tác hiện trong ô chữ nhật nền `{colors.moderator}` (#2F5D5D) chữ trắng, nằm trên mũi tên đứt nét (khoảng 45% quãng đường tính từ biến điều tiết).

**Nhãn trên đường dẫn:** chữ thường 13px màu #1A1A1A, viền trắng quanh chữ, không có ô nền. Mặc định dạng "0.263 (0.002)" = hệ số (giá trị p); nút chuyển đổi sang chỉ giá trị t hoặc chỉ giá trị p. Hệ số tải ghi chữ 10.5px trên mũi tên đo lường. Mũi tên cấu trúc và đo lường đều đen, nét 1px.

**Mũi tên chạy theo chuột (chế độ Nối đường dẫn):** sau khi bấm biến ẩn đầu, một đường nét đứt 2px màu `{colors.primary}` có đầu mũi tên đi từ mép vòng tròn tới con trỏ; khi con trỏ vào trong vòng tròn khác (bán kính + 6px) thì đầu mũi tên bắt dính vào mép vòng tròn đó và chuyển nét liền 2.5px. Không chặn thao tác bấm (pointer-events none). Rời canvas thì ẩn. **Chế độ Biến điều tiết** cũng có mũi tên chạy theo chuột: nét đứt đen `{colors.path}` 1.6px, đầu mũi tên kiểu điều tiết; rê gần một đường dẫn (≤ 14px) thì đường đó tô `{colors.primary}` 3px và đầu mũi tên bắt dính vào điểm giữa đường dẫn, đúng chỗ mũi tên điều tiết thật sẽ chạm.

**Thu gọn panel trong màn vẽ:** lưới ba cột dùng biến `--lw` / `--rw`; thu gọn đặt về 0 (chuyển động 0,18 giây, tắt khi người dùng chọn giảm chuyển động). Nút tab nền `{colors.surface}` viền `{colors.border}`, bo 6px phía trong, hover viền `{colors.primary}`.

**Quét khối chọn nhiều:** kéo trên chỗ trống vẽ khung nền `rgba(36,87,197,.08)` viền `{colors.primary}` 1px nét đứt 4/3. Mục được chọn: vòng tròn viền `{colors.construct-stroke}` 3.5px, ô vàng viền `{colors.primary}` 2.5px. Kéo một mục trong nhóm dời cả nhóm theo cùng độ lệch.

**Sao chép ảnh sơ đồ kết quả:** nút biểu tượng ở góc trên trái thẻ sơ đồ; ảnh PNG tạo bằng cách chép kiểu dáng đã tính của từng phần tử vào bản sao SVG rồi vẽ lên canvas gấp đôi độ phân giải, nền trắng, nên ảnh dán ra giống hệt màn hình.

**Kéo tên biến ẩn:** tên có con trỏ bàn tay; nhấn giữ và kéo quá 4px thì tên di chuyển, vị trí lưu dạng độ lệch so với tâm vòng tròn (đi theo vòng tròn, giữ trên sơ đồ kết quả, tính vào khung "Vừa khung"). Bấm nhanh không kéo thì mở ô sửa tên như dưới.

**Sửa tên ngay trên sơ đồ:** bấm vào tên biến ẩn (dưới vòng tròn), hoặc bấm đúp vào ô vàng, một ô nhập viền xanh `{colors.primary}` hiện đè lên đúng chỗ đó; Enter hoặc bấm ra ngoài để lưu, Esc để huỷ. Tên trùng thì báo và giữ tên cũ. Đổi tên ô vàng là đổi tên cột dữ liệu.

**Cửa sổ Chỉnh sửa dữ liệu:** modal rộng 1100px, mở từ nút "✎ Chỉnh sửa dữ liệu" ở màn Tải dữ liệu và thanh công cụ màn vẽ. Bảng có ô đánh dấu đầu dòng; ô sửa được bằng cách bấm và gõ. Màu ô: xanh nhạt đã sửa, cam điền trung bình, đỏ không phải số (khoá nút Lưu). Ô đánh dấu cạnh mỗi tên cột để chọn cột (cột chọn tô đỏ nhạt; nếu cột đang dùng trong mô hình thì hiện cảnh báo cam). Thanh trên: Thêm dòng, Xoá dòng đã chọn, Xoá cột đã chọn, Ẩn cột đã chọn, danh sách thả xuống "Cột đã ẩn (N)" (hiện lại từng cột hoặc Hiện tất cả), Hoàn tác, Khôi phục dữ liệu gốc, Tải CSV. Dòng tóm tắt "Đã sửa X ô, xoá Y dòng, thêm Z dòng, xoá W cột".

**Bảng kết quả kiểu Excel:** viền 1px #BFBFBF ở mọi cạnh ô, khung ngoài #8EA9C1, hàng tiêu đề nền #217346 (xanh lá Excel) chữ trắng đậm, dòng chẵn nền #F7FBF8. Góc trên phải mỗi bảng có nút biểu tượng sao chép 28px; bấm chép cả bảng dạng TSV (dán thẳng vào Excel) và nút đổi thành "✓ Đã sao chép" xanh lá trong 1.8 giây.

**Thẻ Code R ở màn vẽ:** thẻ thứ ba của panel phải; khi mở, panel rộng ra 420px. Dòng "Cập nhật lúc hh:mm", nút biểu tượng làm mới (↻) và sao chép, khối code nền `{colors.code-bg}` tắt chữ ghép (ligature) để `<-` hiện đúng. **Tô màu kiểu RStudio (Tomorrow Night)**: chú thích `{colors.r-comment}` nghiêng, chuỗi `{colors.r-string}`, số `{colors.r-number}`, từ khoá (`library`, `TRUE`, `function`…) `{colors.r-keyword}` đậm, tên hàm `{colors.r-function}`, tên tham số trước dấu `=` `{colors.r-argument}`, toán tử `<-` `=` `~` `*` `{colors.r-operator}`. Cùng bảng màu dùng cho hộp Xuất code R. Mọi màu đạt AA trên nền code (≥ 6.9:1, xem design-a11y.md). Code tự tạo lại sau mỗi thay đổi sơ đồ; bấm làm mới có viền xanh nháy nhẹ.

#### r-output
Khối kết quả R gốc dưới mỗi bảng: thanh đầu `#1F2731` có nút Thu gọn và nút **biểu tượng** sao chép (bấm thì hiện "✓ Đã sao chép"), thân `{colors.code-bg}` chữ `{colors.code-text}` đơn cách, cao tối đa 320px rồi cuộn. Tô màu nhẹ: dòng lệnh bắt đầu bằng `>` tô như code R, số thập phân `{colors.r-number}`, dấu sao ý nghĩa `{colors.r-argument}` đậm.

#### model-name-chip
Ở góc trên phải thanh trên cùng (M2, M3, M4): khung 326px nền `{colors.surface-sunken}` viền `{colors.border}`, nhãn chữ hoa nhỏ "MÔ HÌNH", ô nhập trong suốt chữ đậm 14px, biểu tượng ✎. Trống thì gợi ý "Ẩn danh dd-mm-yyyy hh:mm". Focus: nền trắng, viền `{colors.primary}`. Enter hoặc bấm ra ngoài là lưu; đây là nguồn tên duy nhất (hộp Lưu lấy sẵn tên này).

#### account-menu
Nút cạnh ô tên: chưa đăng nhập là nút phụ "Đăng nhập"; đã đăng nhập là nút có ảnh đại diện tròn 24px nền `{colors.primary}` chữ cái đầu trắng + tên + ▾. Menu thả xuống (bóng cấp 2, bo 6px): email chữ nhỏ, Mô hình của tôi, Tạo mô hình mới, Đăng xuất. Ẩn ở trang admin. Badge truy cập: 🔒 Riêng tư (xám) / 🔗 Có link (xanh lá) dùng chung ở M8 và A2.

#### sso-button
Hai nút "Tiếp tục với Google / Microsoft" (đăng nhập bằng Apple tạm bỏ từ 16-12-2026) ở M7 và "Đăng ký với …" ở M9, xếp dọc rộng hết thẻ, cao 42px, nền `{colors.surface}`, viền `{colors.border}`, biểu tượng hãng (màu gốc của hãng) bên trái chữ. Ở M7 chúng nằm dưới đường kẻ "hoặc", giống bố cục trang đăng nhập GitHub. Tài khoản chưa đăng ký thì chuyển sang M9 với tên và email điền sẵn, email khoá không sửa.

#### canvas-hud
Hàng nút góc dưới trái khung vẽ: − · % · + · Vừa khung · Mở rộng khung vẽ · ✋ Bàn tay. Bàn tay bật thì nút tô `{colors.primary}`, con trỏ thành bàn tay, kéo ở đâu cũng chỉ dời khung nhìn (không dời vòng tròn); Esc để thoát. Con lăn chuột phóng to/thu nhỏ quanh con trỏ (0,4–2,5 lần), nút chuột giữa cũng kéo được khung nhìn. Nút Nối đường dẫn và Biến điều tiết: bấm một lần dùng một lần; nhấp đúp thì giữ chế độ, nút có viền đôi và ghim 📌. Hai nút thu gọn panel ‹ › nằm ở đầu mép trên (cách 12px), không còn ở giữa mép.

#### privacy-note
Dòng chữ nhỏ `{colors.text-muted}` có 🔒 ở mọi chỗ có dữ liệu hoặc mô hình riêng: M2 ("Người khác không xem được dữ liệu này" hoặc "Dữ liệu chỉ nằm trên máy bạn cho tới khi bạn bấm Lưu" khi chưa đăng nhập), M8, M10, lựa chọn Riêng tư trong M5, và biểu tượng 🔒 trong ô tên mô hình khi đã đăng nhập. Giao diện người dùng không nhắc tới admin.

#### threshold-cell
Ô bảng tô theo ngưỡng: đỏ `{colors.error-soft}` khi vi phạm, cam `{colors.warning-soft}` khi cần xem lại, chữ xanh lá khi đạt. Ô dữ liệu đã điền trung bình: nền `{colors.imputed}` kèm ⚠ và tooltip. Mỗi bảng có chú thích màu ngay bên dưới.

## 4. Layout & Composition

### 4.1 Grid & containers

- Thanh trên cố định 56px trên mọi màn hình: logo trái, nút VI/EN phải.
- Màn đọc (Trang chủ, Tải dữ liệu, Link chia sẻ): khung giữa rộng tối đa 1120px, lề 24px.
- Màn vẽ: thanh công cụ 52px + lưới 3 cột 240px / tự giãn / 290px, cao hết màn hình.
- Kết quả: khung rộng 1240px; sơ đồ 380px ở trên, thẻ kết quả ở dưới.
- Admin: thanh bên 220px + nội dung rộng tối đa 1100px.

### 4.2 Composition patterns

- **Hero chia đôi** (Trang chủ): chữ và nút bên trái, sơ đồ mẫu có số bên phải, ba thẻ bước bên dưới.
- **Trình vẽ 3 cột** (M3): nguyên liệu bên trái, canvas giữa, thuộc tính và tuỳ chọn bên phải.
- **Sơ đồ trên, bảng dưới** (M4): sơ đồ có nút chuyển hệ số / p / t, rồi 10 thẻ phân tích, mỗi thẻ: bảng → chú thích màu → ghi chú → khối R gốc.
- **Thanh bên + bảng danh sách** (Admin).
- **Đăng nhập kiểu GitHub** (M7): thẻ hẹp 400px giữa trang: tiêu đề, Email, Mật khẩu (link "Quên mật khẩu?" cùng hàng nhãn), nút Đăng nhập, đường kẻ "hoặc", ba nút sso-button, "Chưa có tài khoản? Tạo tài khoản". M9 Đăng ký dùng cùng thẻ.
- **Hồ sơ hai cột** (M10): trái là thông tin cá nhân và ngôn ngữ; phải là Giao diện (bản sáng tạo), Cách đăng nhập, Xoá tài khoản. Điện thoại: một cột.
- **Tải dữ liệu hai cách** (M2): ô kéo thả file, bên dưới là thẻ "Lấy dữ liệu từ link Google Sheets hoặc Excel online" (ô dán link + nút + hướng dẫn gập lại). Dữ liệu lấy từ link có nhãn "Nguồn: …" và nút "↻ Lấy câu trả lời mới".
- **Trạng thái rỗng căn giữa**: biểu tượng lớn, tiêu đề, một câu giải thích, một nút (link không tìm thấy, link đã tắt, chưa có biến bậc cao).

### 4.3 Responsive behavior

| Breakpoint | Behavior | Confidence |
|---|---|---|
| ≥ 1280px | Như prototype | ✅ |
| 768–1279px | Màn vẽ thu panel phải thành ngăn kéo; hero xếp dọc | ❓ chưa dựng |
| < 768px | Chỉ xem (Trang chủ, link chia sẻ, kết quả); vẽ mô hình cần máy tính | ❓ chưa dựng |

Nút cao 36px trên máy tính; trên điện thoại nên tăng lên 44px.

### 4.4 Image behavior

- Không có ảnh chụp. Mọi hình là SVG vẽ bằng mã: logo, sơ đồ, biểu đồ simple slope, biểu đồ cột thống kê.
- Biểu tượng là ký tự Unicode (⚠ ⛔ ✓ ▶ ↶) trong prototype; khi dựng thật nên thay bằng một bộ icon nét mảnh thống nhất.

## 5. Reconstruction Notes

**Stack:** React + React Flow (đã chốt trong `CLAUDE.md`). Vòng tròn, ô, mũi tên và ô tương tác là các custom node / custom edge của React Flow; mũi tên điều tiết cần một edge có điểm cuối là giữa một edge khác.

**Quick wins:** chuyển `design/prototype-creative/styles.css` (khối `:root`) cùng `creative.css` thành biến CSS chung; tách `i18n.js` thành `vi.json` và `en.json`; dùng lại cấu trúc `data.js` làm dữ liệu giả cho test.

**Tricky bits:**
- Mũi tên điều tiết bám vào giữa đường dẫn khi kéo vòng tròn (bước 2.4).
- Sắp xếp biến quan sát quanh biến ẩn và cho đổi phía.
- Khối R gốc phải giống từng chữ với RStudio, nên lấy nguyên văn từ máy chủ R, không dựng lại ở giao diện.
- Modal chạy có hai giai đoạn: "Đang khởi động máy tính toán…" (máy chủ ngủ) rồi thanh tiến độ bootstrap.

**Trạng thái cần định nghĩa:** hover, focus, đang tải, rỗng, lỗi đã có trong prototype; còn thiếu: mất mạng giữa lúc chạy, vượt giới hạn chạy mỗi phút (7.1).

| Layer | Confidence | Why |
|---|---|---|
| Màu, chữ, khoảng cách | ✅ | Đã chọn và dùng nhất quán trong prototype |
| Thành phần | ✅ | Dựng và chụp kiểm tra từng màn hình |
| Bố cục máy tính | ✅ | Kiểm tra ở 1440×900 |
| Bố cục điện thoại | ❓ | Chưa dựng |

## 6. Do's and Don'ts

### Do
- Giữ `{colors.primary}` (#2457C5) cho đúng một nút chính mỗi màn hình và cho biến ẩn trên sơ đồ.
- Dùng `{colors.moderator}` (#2F5D5D) chỉ cho ô giá trị tương tác trên mũi tên điều tiết đứt nét.
- Đặt chú thích màu ngay dưới mọi bảng có tô `{colors.error-soft}` hoặc `{colors.warning-soft}`.
- Dùng chữ đơn cách (`{typography.mono}`) cho tên biến quan sát, số trên sơ đồ và kết quả R.
- Lấy mọi chữ hiển thị từ file ngôn ngữ; thêm khoá mới vào cả `vi` và `en`.

### Don't
- Không dùng đỏ, cam, xanh lá để trang trí; chúng chỉ mang nghĩa ngưỡng và trạng thái.
- Không dùng nền vàng `{colors.indicator-fill}` (#FFFF00) cho thứ gì khác ngoài biến quan sát, và không thêm viền cho ô vàng.
- Không trộn bậc bo góc: 6px cho điều khiển, 10px cho thẻ, 14px cho modal.
- Không để màn chờ chạy im lặng; luôn hiện giai đoạn và tiến độ.
- Không đưa các điều khiển viền tím đứt nét ("Chỉ có trong bản mẫu", "Các màn hình") vào sản phẩm thật.
- Không đổi màu, hình dạng, đường hay nhãn của sơ đồ mô hình (đã khoá, xem khối 🔒 ở đầu tài liệu) khi người dùng chưa báo mở khoá.

## 7. Open Questions

- Logo chính thức (tên đã chốt ngày 15-12-2026: "PLS-SEM (SemInR) Web"; logo hiện là ký hiệu vòng tròn → mũi tên → ô vàng).
- Bố cục điện thoại và máy tính bảng chưa thiết kế.
- Bộ icon chính thức (đang dùng ký tự Unicode).
- Chế độ tối có cần không.
- Thứ tự cột và định dạng số (dấu phẩy hay dấu chấm thập phân) khi chuyển VI/EN: prototype đang dùng dấu chấm trong bảng số cho cả hai.

## 8. Companion files

- `design-tokens.json`: sinh từ frontmatter bằng `build_tokens_json.py`.
- `design-a11y.md`: bảng tương phản WCAG 13 cặp màu.
- `screens.md`: đặc tả từng màn hình, trạng thái và luồng bấm.
- Prototype và ảnh chụp: dùng `prototype-creative/` và `screenshots-creative/` (xem `design-creative.md`). `prototype/` và `screenshots/` của bản gốc đã xoá ngày 16-12-2026.
