---
version: anydesign-1
name: PLS-SEM (SemInR) Web — bản sáng tạo (variant B)
source: design/design.md (bản gốc) + phong cách tham khảo từ nhatanh.ai, đổi điểm nhấn sang xanh vòng tròn #1E90FF
captured_at: 2026-12-15
description: |
  Bản giao diện thứ hai, cùng chức năng và cùng luồng màn hình với bản gốc. Khung ngoài đổi sang
  "bầu trời đêm": nền xanh đêm có sao và lưới chấm, tiêu đề chữ có chân, nhãn nhỏ chữ đơn cách viết hoa,
  vệt bút dạ xanh sau chữ quan trọng. Phần làm việc (bảng, kết quả, hộp thoại) dùng nền giấy kem.
  Sơ đồ mô hình giữ nguyên hoàn toàn theo khối khoá 🔒 trong design.md.
colors:
  night: "#061323"
  night-2: "#0B1A2E"
  night-card: "#0E2139"
  night-rule: "#1E3350"
  night-ink: "#EFE7D4"
  night-muted: "#A3B1C6"
  sky: "#1E90FF"
  sky-ink: "#6BB8FF"
  sky-deep: "#0B63C4"
  sky-soft: "#E3F0FF"
  paper: "#F4EFE4"
  paper-card: "#FFFCF6"
  paper-sunken: "#ECE5D6"
  paper-ink: "#0B1A2E"
  paper-muted: "#4D5868"
  paper-rule: "#DCD3C1"
  canvas: "#FFFFFF"
  day-bg: "#EEF4FC"
  day-page: "#F6F8FC"
  day-card: "#FFFFFF"
  day-ink: "#0B1A2E"
  day-muted: "#4A5A70"
  day-rule: "#D3DEEC"
  day-sky-ink: "#0B63C4"
  jade: "#007A54"
  jade-night: "#03251B"
  jade-card: "#0A3A2C"
  jade-ink: "#5FD6A4"
  blue: "#006885"
  blue-night: "#021C26"
  blue-card: "#08303F"
  blue-ink: "#5CC6E4"
typography:
  display: { fontFamily: "Fraunces, Georgia, serif", fontSize: 56px, fontWeight: 600, lineHeight: 1.04, letterSpacing: -0.02em }
  title: { fontFamily: "Fraunces, Georgia, serif", fontSize: 30px, fontWeight: 600, lineHeight: 1.2 }
  body: { fontFamily: "Be Vietnam Pro, system-ui, sans-serif", fontSize: 14px, fontWeight: 400, lineHeight: 1.5 }
  lead: { fontFamily: "Be Vietnam Pro, system-ui, sans-serif", fontSize: 18px, fontWeight: 400, lineHeight: 1.65 }
  eyebrow: { fontFamily: "JetBrains Mono, monospace", fontSize: 12px, fontWeight: 400, letterSpacing: 0.16em }
  stat: { fontFamily: "Fraunces, Georgia, serif", fontSize: 40px, fontWeight: 600, lineHeight: 1 }
spacing:
  base: 4px
  scale: [4, 8, 12, 16, 22, 26, 32, 44, 48, 64, 72]
rounded:
  sm: 9px
  md: 16px
  lg: 20px
  modal: 22px
  pill: 999px
shadows:
  card: "0 1px 0 rgba(11,26,46,.04), 0 10px 30px -18px rgba(11,26,46,.35)"
  pop: "0 24px 60px -20px rgba(6,19,35,.55), 0 4px 12px rgba(6,19,35,.18)"
  glow: "0 30px 80px -30px rgba(30,144,255,.45)"
components:
  button-primary: { backgroundColor: "{colors.sky}", textColor: "{colors.night}", rounded: "{rounded.sm}", height: 36px }
  button-ghost-night: { textColor: "{colors.night-ink}", borderColor: "#2C4566", rounded: "{rounded.sm}" }
  eyebrow: { textColor: "{colors.sky-ink}", typography: "{typography.eyebrow}" }
  marker-highlight: { backgroundColor: "rgba(30,144,255,.38)", coverage: "52%–92% of line height" }
  night-scope: { backgroundColor: "{colors.night}", textColor: "{colors.night-ink}", borderColor: "{colors.night-rule}" }
  step-card: { backgroundColor: "{colors.night-card}", borderColor: "{colors.night-rule}", rounded: "{rounded.md}" }
  hero-art: { backgroundColor: "{colors.canvas}", rounded: "{rounded.lg}", shadow: "{shadows.glow}" }
  theme-toggle: { textColor: "{colors.night-ink}", borderColor: "{colors.night-rule}", rounded: "{rounded.pill}", size: 34px }
  theme-picker: { backgroundColor: "{colors.paper-card}", activeBorder: "{colors.jade}", rounded: "{rounded.md}", columns: 3 }
  indicator-data: { backgroundColor: "{colors.night-card}", borderColor: "{colors.night-rule}", maxHeight: 300px, imputed: "#FFE2BF" }
  code-zoom: { backgroundColor: "#141A22", rounded: "{rounded.md}", width: "min(1100px, 92vw)", easing: "cubic-bezier(.16, 1, .3, 1)", duration: 420ms }
  mobile-drawer: { backgroundColor: "{colors.night-2}", width: "min(300px, 86vw)", breakpoint: 1024px }
---

# Design Analysis: PLS-SEM (SemInR) Web — bản sáng tạo

> **Bản chính thức duy nhất** (quyết định ngày 16-12-2026): dựng app theo tài liệu này và `prototype-creative/`. Prototype gốc `prototype/` và ảnh `screenshots/` đã xoá (còn trong lịch sử git). `design.md` chỉ còn là tài liệu nền: luật khoá sơ đồ 🔒 và các thành phần chung trong đó vẫn áp dụng. Chủ đề: 3 màu (Jade mặc định, Đen, Xanh dương), màu nào cũng có bản sáng và tối. Đăng nhập nhanh: chỉ Google và Microsoft (Apple tạm bỏ). Lời nhắn riêng tư: "Người khác không xem được …", không nhắc tới admin.

> Analysis generated with the `anydesign` skill. Date: 2026-12-15. Emphasis: design system + reconstruction (biến thể giao diện của bản gốc).

## Source

- **Tài liệu nền:** `design/design.md` (luật khoá sơ đồ và thành phần chung). Prototype gốc `design/prototype/` từng là điểm xuất phát, đã xoá ngày 16-12-2026.
- **Tham khảo phong cách:** trang nhatanh.ai, chỉ lấy tinh thần thị giác (nền đêm có sao, chữ có chân Fraunces, chữ Be Vietnam Pro, nhãn JetBrains Mono, vệt bút dạ sau chữ). Không chép nội dung, hình ảnh hay bố cục cụ thể. Màu nhấn xanh ngọc của trang tham khảo được thay bằng xanh vòng tròn `{colors.sky}` (#1E90FF) theo yêu cầu.
- **Bản bấm thử (prototype chính thức):** `design/prototype-creative/` = khởi đầu từ bản gốc + `creative.css` (nạp sau `styles.css`) + `fonts.css` và thư mục `fonts/` (font tự chứa) + vài thay đổi ở trang chủ.

## TL;DR

Một biến thể "sáng tạo" của cùng sản phẩm: khung ngoài tối như bầu trời đêm, chữ tiêu đề có chân, điểm nhấn duy nhất là màu xanh của vòng tròn biến ẩn. Mọi màn hình và chức năng giống bản gốc; sơ đồ mô hình không đổi một chi tiết nào.

## 1. Visual identity

> **🔒 Khoá sơ đồ vẫn áp dụng (xem design.md).** Vòng tròn biến ẩn, ô biến quan sát, đường dẫn, mũi tên (kể cả điều tiết) và nhãn trên chúng giữ nguyên màu, hình, nét và chữ như bản gốc. `creative.css` không có luật `svg …` nào đổi các thành phần đó, và đặt lại `--font` về bộ chữ gốc cho mọi sơ đồ. Nền khung vẽ giữ màu trắng để quầng trắng quanh nhãn vẫn hợp.

- **Tâm trạng:** tò mò, có chiều sâu, hơi "biên tập" như một tạp chí khoa học về đêm; vẫn rõ ràng để làm việc.
- **Hai lớp không gian:** lớp **đêm** (thanh trên, trang chủ, đăng nhập, thanh công cụ và hai panel màn vẽ, thanh bên admin) và lớp **giấy** (tải dữ liệu, kết quả, Mô hình của tôi, nội dung admin, hộp thoại).
- **Điểm nhấn duy nhất:** `{colors.sky}`. Trên nền đêm, chữ nhấn dùng `{colors.sky-ink}`; trên nền giấy dùng `{colors.sky-deep}` để đủ tương phản.

## 2. Design System (tokens)

| Nhóm | Token | Dùng cho |
|---|---|---|
| Đêm | `{colors.night}` · `{colors.night-2}` · `{colors.night-card}` · `{colors.night-rule}` | Nền trang chủ/đăng nhập · thanh công cụ · thẻ và panel · đường kẻ |
| Chữ đêm | `{colors.night-ink}` (kem) · `{colors.night-muted}` | Chữ chính · chữ phụ |
| Xanh | `{colors.sky}` · `{colors.sky-ink}` · `{colors.sky-deep}` · `{colors.sky-soft}` | Nút chính, viền focus · chữ nhấn trên đêm · liên kết trên giấy · badge xanh |
| Giấy | `{colors.paper}` · `{colors.paper-card}` · `{colors.paper-sunken}` · `{colors.paper-rule}` | Nền trang · thẻ · vùng chìm · đường kẻ |
| Chữ giấy | `{colors.paper-ink}` · `{colors.paper-muted}` | Chữ chính · chữ phụ |
| Khung vẽ | `{colors.canvas}` | Giữ trắng, lưới chấm #C9D9EE |

- **Chữ:** tiêu đề `{typography.display}` / `{typography.title}`; thân `{typography.body}`, đoạn mở đầu `{typography.lead}`; nhãn nhỏ `{typography.eyebrow}` viết hoa; số liệu lớn `{typography.stat}`. Font được kèm sẵn trong `fonts/` (bộ latin, latin-ext, vietnamese; giấy phép OFL), không phụ thuộc mạng.
- **Bo góc:** `{rounded.sm}` cho điều khiển, `{rounded.md}` cho thẻ, `{rounded.lg}` cho thẻ sơ đồ, `{rounded.modal}` cho hộp thoại.
- **Bóng:** `{shadows.card}` cho thẻ giấy, `{shadows.pop}` cho hộp thoại, `{shadows.glow}` quầng xanh cho ảnh sơ đồ trang chủ.
- **Chuyển động:** 0,18–0,4 giây, đường cong `cubic-bezier(.22,.8,.24,1)`; nút chính nhích lên 1px khi rê. Tắt hết khi người dùng chọn giảm chuyển động.
- **Chuyển động trang chủ** *(thêm 16-12-2026)*, đường cong chậm dần `cubic-bezier(.16,1,.3,1)` (`--ease-out`), chạy lại mỗi lần vào trang chủ:
  - **Chữ trượt vào:** dòng nhãn nhỏ, hai dòng tiêu đề ("Vẽ mô hình, bấm Chạy," / "có ngay kết quả.") và đoạn "Tải file khảo sát lên…" trượt từ trái sang phải 72px, hiện dần, 0,95 giây, lần lượt cách nhau ~0,15 giây (lớp `.slide-in`, độ trễ `--d`).
  - **Ảnh mô hình mẫu treo trên bảng gỗ** *(đổi 16-12-2026, thay cho móc khóa)*: sơ đồ nằm trên tờ giấy trắng đóng 4 đinh, đặt giữa một tấm bảng gỗ ba ván (cạnh răng cưa, vân gỗ sần, vết nứt, mắt gỗ) treo bằng hai sợi dây thừng thắt nút, sợi tưa, luồn qua lỗ ở ván trên. Tờ giấy chiếm khoảng 90% bề ngang bảng, đặt sao cho 4 đinh (đầu đinh sần, méo, có vết gỉ) đóng vào giữa mặt ván, không trúng khe giữa hai ván. Cả bảng nghiêng −1,6° (cùng chiều nghiêng cũ của ảnh), dây phía trên rủ thẳng đứng. Chỉ bảng gỗ rơi từ trên xuống, 1,3 giây, chậm dần; dòng "Mô hình mẫu · mobi" và tên mô hình bên dưới đứng yên. Bảng vẽ hoàn toàn bằng SVG trong `index.html` (lớp `.hero-sign`, `svg.sign`, id `sg-*`), sơ đồ vẫn vẽ vào `#hero-svg` như cũ, không đổi hình tròn, ô biến quan sát, đường dẫn hay nhãn. Rê chuột (hoặc focus bằng bàn phím) vào bảng: bảng lắc nhẹ trái phải quanh điểm treo (±4px, ±1,2°, 0,44 giây) rồi nâng lên 8px; bấm vào bảng hoặc sơ đồ thì sang trang tạo mô hình mới (`#upload`, như nút "Tạo mô hình mới"). Hai cột phần đầu trang dùng `minmax(0, 1.15fr) minmax(0, 1fr)` nên bảng gỗ giữ đúng một cỡ ở cả tiếng Việt và tiếng Anh; tiêu đề tiếng Anh (dài hơn) dùng cỡ chữ nhỏ hơn (tối đa 46px) và tự xuống dòng trong cột trái. Màn hình một cột (≤1024px): dây chỉ hiện phần nằm trong khung bảng để không đè lên nút. Bản xem thử riêng: `design/preview-bang-go/index.html`.
  - **Số chạy:** 10 (nhóm phân tích), 5.000 (bootstrap) và 0 đ chạy số trong 1,6 giây, chậm dần (easeOutQuart), lần lượt cách nhau 0,16 giây, rồi dừng đúng chữ gốc. Riêng 0 đ đếm lùi từ 1.000.000 đ về 0 đ (bản tiếng Anh: từ $1,000 về $0). Số dùng chữ số đều bề rộng để hàng không bị giật. Hàng số chia cột cố định 0,75 : 1 : 1,45 (cột tiền rộng nhất) và số không xuống dòng, nên "1.000.000 đ" luôn nằm trên một dòng; điện thoại: hai ô đầu chung hàng, ô tiền một hàng riêng.
  - **Thẻ Bước 01/02/03 khi rê chuột:** lắc nhẹ trái phải (±4px, xoay ±1,1°, 0,4 giây) rồi mới nâng lên 6px; bỏ chuột ra thì hạ xuống êm.
  - **Tiêu đề tiếng Anh** chạy liền một mạch "Draw your model, press Run, get results now." (không ép xuống dòng sau dấu phẩy), tự ngắt dòng khi hết chỗ; cả tiêu đề trượt vào cùng lúc.
  - Giảm chuyển động: chữ và ảnh hiện ngay tại chỗ, số hiện ngay giá trị cuối, thẻ bước không lắc không nâng.
- **Tương phản:** mọi cặp chữ/nền chính đạt AA trở lên, xem `design-creative-a11y.md`.

## 3. Components Inventory

#### button-primary
Nền `{colors.sky}`, chữ `{colors.night}` đậm 600 (5,77:1). Rê: sáng hơn (#4AA6FF) và nhích lên 1px. Nút Chạy có vòng sáng xanh 4px.

#### button-ghost-night
Trên nền đêm: nền trong suốt, viền #2C4566, chữ `{colors.night-ink}`; rê thì viền `{colors.sky}` và chữ trắng.

#### eyebrow
Nhãn nhỏ JetBrains Mono viết hoa, giãn chữ 0,16em, màu `{colors.sky-ink}` trên đêm hoặc chữ phụ trên giấy. Dùng ở đầu trang chủ ("PLS-SEM · SEMINR · MIỄN PHÍ"), trên thẻ bước ("BƯỚC 01"), tiêu đề panel màn vẽ và nhãn "MÔ HÌNH" ở thanh trên.

#### marker-highlight
Vệt bút dạ xanh trong suốt 38% phủ nửa dưới dòng chữ (52%–92%), dùng một lần mỗi màn hình cho cụm chữ quan trọng nhất (trang chủ: "có ngay kết quả"), theo sau là dấu chấm màu `{colors.sky}`.

#### night-scope
Lớp đêm đổi lại bộ biến màu (`--surface`, `--text`, `--border`…) nên mọi thành phần có sẵn (ô nhập, thẻ, tab, badge, menu) tự đổi theo. Nền trang chủ và đăng nhập có sao (6 lớp chấm nhỏ), hai quầng xanh mờ và lưới chấm 22px.

#### step-card
Thẻ bước trên trang chủ: nền `{colors.night-card}`, phần trên cao 140px là "minh hoạ" vẽ bằng CSS trên lưới chấm (bảng dữ liệu · hai vòng tròn nối nhau · đường đi lên), dưới là eyebrow, tiêu đề chữ có chân 24px và mô tả.

#### hero-art
Ảnh sơ đồ mẫu trên trang chủ nằm trong thẻ trắng bo 18px, viền #2C4566, quầng `{shadows.glow}`, nghiêng nhẹ; bên dưới có eyebrow "MÔ HÌNH MẪU · MOBI" và tiêu đề chữ có chân. Sơ đồ bên trong vẽ đúng như bản gốc.

#### theme-toggle
Nút tròn ☀/☾ ở góc trên phải, ngay trước nút đổi ngôn ngữ. Bấm để đổi giữa giao diện tối (mặc định) và sáng; lựa chọn được nhớ trong trình duyệt (`localStorage` khoá `plsweb.theme`). Chế độ sáng chỉ thêm class `light` vào thẻ `html`: khối `html.light { … }` trong `creative.css` gán lại các biến night-* sang màu ban ngày (`{colors.day-bg}`, `{colors.day-card}`, `{colors.day-ink}`, `{colors.day-sky-ink}`…), nên mọi thành phần tự đổi theo. Chữ trên nền xanh `{colors.sky}` luôn là #061323 ở cả hai chế độ.

#### theme-picker
Trong M10 (Hồ sơ cá nhân), thẻ "Giao diện" có ba ô chọn màu cho giao diện tối, mỗi ô có hình xem trước (nền đêm + hai chấm màu nhấn), tên và một dòng mô tả:
- **Jade** (mặc định): nền `{colors.jade-night}`, thẻ `{colors.jade-card}`, nút `{colors.jade}` chữ trắng, chữ nhấn `{colors.jade-ink}`.
- **Đen**: giữ nguyên bầu trời đêm `{colors.night}` với nút `{colors.sky}` như bản đầu.
- **Xanh dương**: nền `{colors.blue-night}`, thẻ `{colors.blue-card}`, nút `{colors.blue}` chữ trắng, chữ nhấn `{colors.blue-ink}`.
Bên dưới là nút chọn chế độ Tối/Sáng (cùng tác dụng với nút ☀/☾ góc trên phải). Ở chế độ sáng, màu nhấn vẫn theo màu đã chọn. Màu lưu trong trình duyệt (`plsweb.palette`); khi dựng thật thì lưu trong tài khoản. Cách làm: class `p-jade`, `p-night`, `p-blue` trên thẻ `html` đổi bộ biến night-* và màu nhấn (`--sky`, `--accent-rgb`…). Sơ đồ mô hình không đổi màu ở mọi lựa chọn.

#### indicator-data
Bấm một ô vàng: panel Thuộc tính (nền `{colors.night-card}`) hiện tên biến, biến ẩn chứa nó, hàng số liệu (n, TB, ĐLC, min, max) và bảng một cột cuộn được cao tối đa 300px, viền `{colors.night-rule}`, tiêu đề dính. Nhãn trạng thái "👁 Chỉ xem" (mặc định) hoặc "✎ Đang sửa" (badge cam); nút "✎ Sửa dữ liệu" / "Xong". Ở chế độ sửa, mỗi ô thành ô nhập số căn phải; ô sai viền đỏ; ô đã sửa nền màu nhấn mờ 28%; ô điền trung bình giữ nền cam #FFE2BF chữ tối. Dưới bảng có chú thích màu và nút "Mở bảng dữ liệu đầy đủ".

#### code-zoom
Nút ⬇ tải về *(thêm 16-12-2026)* đứng ngoài cùng bên trái nhóm nút của mọi ô code R (ô Code R trong màn hình vẽ, hộp "Code R" khi xuất, và cửa sổ phóng to), bấm là tải nguyên code thành file `mo-hinh.R`, không phải sao chép. Ngay sau nó là nút ⤢. Ô kết quả R (output) không có nút này vì không phải code. Bấm thì cửa sổ code nền #141A22 bo 16px mọc ra từ vị trí và kích thước của nút (transform translate + scale về 1), đồng thời nền sau tối dần tới 62%; đường cong `cubic-bezier(.16, 1, .3, 1)` 420ms (nhanh lúc đầu, chậm dần khi tới nơi). Chữ code 14,5px, cao dòng 1,65, cùng màu cú pháp RStudio. Đóng bằng ✕, Esc hoặc bấm nền: thu nhanh về nút (240ms, ease-in). Điện thoại: cửa sổ phủ hết màn hình. Bật "giảm chuyển động" thì không có hiệu ứng.

#### mobile-drawer
Trên máy tính bảng và điện thoại (≤1024px), hai panel của màn vẽ (danh sách cột bên trái, thuộc tính bên phải) thành ngăn kéo trượt ra từ cạnh, đè lên khung vẽ; ban đầu đóng cả hai. Chạm vào chỗ trống trên khung vẽ thì đóng ngăn kéo. Ở ngăn trái có nút "＋ Tạo biến ẩn từ N cột đã chọn" (hoặc "Thêm vào biến ẩn đang chọn") thay cho kéo thả, vì màn hình cảm ứng không kéo thả được từ danh sách.

## 4. Layout & Composition

- **Trang chủ:** cột trái rộng hơn (1,15 : 1): eyebrow → tiêu đề 2 dòng (dòng 2 có vệt bút dạ) → đoạn mở đầu → hai nút → ô dán link → hàng 3 số liệu lớn ngăn bằng đường kẻ. Cột phải: ảnh sơ đồ nghiêng. Dưới cùng: 3 thẻ bước, chân trang có đường kẻ.
- **Màn vẽ:** thanh công cụ và hai panel tối, khung vẽ trắng ở giữa; nút thu gọn panel cùng tông đêm.
- **Kết quả, tải dữ liệu, Mô hình của tôi, admin:** nền giấy kem, thẻ giấy sáng; bảng kết quả kiểu Excel giữ nguyên (tiêu đề xanh lá #217346) vì đó là yêu cầu riêng của người dùng.
- **Đăng nhập (người dùng và admin):** thẻ kính tối giữa nền sao.
- **Đăng nhập, Đăng ký:** cùng thẻ kính tối giữa nền sao, bố cục kiểu GitHub (Email, Mật khẩu, "hoặc", hai nút Google/Microsoft; Apple tạm bỏ).
- **Hồ sơ cá nhân:** nền giấy, hai cột thẻ; thẻ Giao diện có theme-picker.
- **Giao diện sáng:** cùng bố cục, nền xanh rất nhạt `{colors.day-bg}`, thẻ trắng, chữ xanh đêm; sao và lưới chấm mờ đi.

### Điện thoại và máy tính bảng

- **≤1024px (máy tính bảng):** panel màn vẽ thành ngăn kéo; thanh admin bên trái thành hàng ngang cuộn được; các tab và thanh công cụ cuộn ngang.
- **≤900px:** ẩn chữ tên app cạnh logo, chỉ còn biểu tượng.
- **≤760px:** các khối hai cột (kết quả, admin) xếp thành một cột.
- **≤640px (điện thoại):** trang chủ một cột, nút rộng hết màn hình, ba thẻ bước xếp dọc; hộp thoại hiện dạng tấm trượt từ dưới lên; ô tên mô hình gọn lại; nút "sơ đồ luồng" (chỉ có trong bản thử) bị ẩn.
- **Bảng Excel:** cuộn ngang trong khung, trang không bao giờ bị tràn ngang (đã kiểm ở 390px).
- **Cảm ứng trên khung vẽ:** kéo bằng một ngón như chuột; chụm hai ngón để phóng to/thu nhỏ (0,4–2,5 lần); `touch-action: none` trên khung vẽ để trình duyệt không cuộn trang khi kéo.
- Sơ đồ (vòng tròn, ô, đường, mũi tên, nhãn) không đổi ở mọi kích thước và cả hai chế độ sáng/tối.

## 5. Reconstruction Notes

1. (Lịch sử) `prototype-creative/` được tạo bằng cách sao chép prototype gốc rồi thêm `<link>` tới `fonts.css` và `creative.css` sau `styles.css`. Prototype gốc đã xoá; mọi sửa đổi giờ làm thẳng trong `prototype-creative/`.
2. Mọi chữ mới của trang chủ (`home.c*`) nằm trong `i18n.js`, đủ cả vi và en.
3. Khi dựng React: tách `creative.css` thành một theme (bộ biến CSS) chọn được; lớp đêm là một class bọc vùng, không viết màu cứng vào từng thành phần.
4. Chế độ sáng/tối: một bộ biến cho mỗi chế độ, chuyển bằng class trên thẻ gốc; mọi chữ của nút (`theme.toLight`, `theme.toDark`) nằm trong file ngôn ngữ.
5. Responsive: dùng ba mốc 1024px, 760px, 640px; khi dựng React, ngăn kéo panel dùng cùng một component cho trái và phải.
6. Logo: mũi tên trong logo đổi sang màu kem để thấy được trên nền đêm (logo không thuộc khoá sơ đồ).

## 6. Do's and Don'ts

### Do
- Chỉ dùng một màu nhấn là `{colors.sky}`, với `{colors.sky-ink}` trên đêm và `{colors.sky-deep}` trên giấy.
- Dùng eyebrow chữ đơn cách cho nhãn nhóm và số thứ tự bước.
- Giữ khung vẽ và thẻ sơ đồ nền trắng để sơ đồ hiện đúng như bản gốc.
- Dùng vệt bút dạ tối đa một lần mỗi màn hình.
- Đổi màu theo vùng bằng bộ biến (night-scope), không sửa từng thành phần.

### Don't
- Không đổi bất kỳ luật vẽ sơ đồ nào (vòng tròn, ô vàng, đường, mũi tên, nhãn): đã khoá.
- Không dùng chữ có chân cho bảng số, ô nhập hay nút.
- Không đặt nền đêm sau bảng kết quả hoặc sau khung vẽ.
- Không thêm màu nhấn thứ hai (xanh ngọc, cam…) ngoài màu trạng thái sẵn có.
- Không để sao và lưới chấm xuất hiện ở các màn làm việc trên nền giấy.

## 7. Open Questions

- Chủ đề Xanh dương có cần bản sáng riêng (nền xanh lam nhạt) hay dùng chung bản sáng như hiện tại?
- Có cần chế độ "theo máy" (tự đổi theo cài đặt sáng/tối của hệ điều hành) không?
- ~~Giữ cả hai bản hay chọn một?~~ Đã chốt 16-12-2026: chỉ dùng bản sáng tạo, prototype gốc đã xoá.
- Nền giấy kem hay trắng xanh nhạt cho các màn làm việc?

## 8. Companion files

- `design-creative-a11y.md`: bảng tương phản của bản này.
- `design-creative-tokens.json`: token xuất từ phần đầu tài liệu này.
- `screenshots-creative/`: ảnh chụp các màn, gồm bản sáng (`desk-*-light`), máy tính bảng (`tablet-*`) và điện thoại (`phone-*`).
- `prototype-creative/`: bản bấm thử (index.html, styles.css, creative.css, fonts.css, fonts/, i18n.js, data.js, app.js).

## Chân trang trang chủ *(thêm 16-12-2026)*

Footer (`#site-foot`, lớp `.site-foot`) gồm 4 cột: tên app + một câu giới thiệu + ghi chú "Dữ liệu chỉ được lưu khi bạn bấm Lưu"; **Liên hệ** (địa chỉ, email, điện thoại, giờ làm việc); **Thông tin pháp lý** (đơn vị chủ quản, giấy phép thiết lập trang thông tin điện tử, người chịu trách nhiệm nội dung); **Liên kết** (Điều khoản sử dụng, Chính sách bảo mật, Giấy phép mã nguồn mở, Hướng dẫn sử dụng). Dưới cùng là dòng bản quyền "© {năm} {đơn vị}. Bảo lưu mọi quyền." Tablet 2 cột, điện thoại 1 cột.

- Toàn bộ thông tin lấy từ `SITE_INFO` trong `data.js`, hiện là **dữ liệu giả**; bản thật đọc từ cơ sở dữ liệu (admin chỉnh trong phần cài đặt).
- **Nút Quản trị:** bản thật chỉ hiện trong chân trang khi người đăng nhập có quyền admin; người khác không thấy, admin đăng nhập qua một URL riêng (trong bản mẫu là `#admin-login`). Bản mẫu vẫn hiện nút này cho mọi người để tiện thử, kèm dòng tím "(chỉ hiện trong bản mẫu; bản thật chỉ admin thấy)".
