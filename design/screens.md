# Đặc tả màn hình và luồng bấm

> Đi kèm `design-creative.md` (giao diện chính thức), `design.md` (luật nền: khoá sơ đồ, thành phần) và `prototype-creative/` (prototype chính thức duy nhất; prototype gốc `prototype/` đã xoá ngày 16-12-2026).
> Mã màn hình M1–M8, A1–A6 khớp với mục 3 của `docs/plan.md`. Cột "Bước plan" cho biết màn hình được dựng ở bước nào.

## 1. Cách mở prototype

- Mở `design/prototype-creative/index.html` bằng trình duyệt (bấm đúp là được, không cần máy chủ).
- Nút **☰ Các màn hình** (viền tím đứt nét, góc trên bên phải) nhảy thẳng tới bất kỳ màn hình nào.
- Các điều khiển viền tím đứt nét có nhãn **"Chỉ có trong bản mẫu"** chỉ để thử trạng thái (lỗi, link tắt…). Không đưa vào sản phẩm.
- Số liệu kết quả là số minh hoạ, không phải kết quả seminr thật.

## 2. Sơ đồ luồng

```mermaid
flowchart LR
  M1[M1 Trang chủ] -->|Tạo mô hình mới| M2[M2 Tải dữ liệu]
  M1 -->|Mở file .plsweb| M3
  M1 -->|Dán link + Mở link| M6[M6 Mô hình qua link]
  M1 -->|Quản trị| A1[A1 Đăng nhập admin]
  TOP{{Nút tài khoản góc phải}} -->|Đăng nhập| M7[M7 Đăng nhập]
  M7 -->|Đăng nhập đúng| M8[M8 Mô hình của tôi]
  M7 -->|Dùng tiếp không đăng nhập| M1
  M8 -->|Mở| M3
  M8 -->|Tạo mô hình mới| M2
  M5 -->|Lưu vào tài khoản| M8
  M2 -->|Tiếp tục vẽ mô hình| M3[M3 Vẽ mô hình]
  M3 -->|← Dữ liệu| M2
  M3 -->|Chạy: hợp lệ| RUN((Hộp chạy)) --> M4[M4 Kết quả]
  M3 -->|Chạy / Kiểm tra: có lỗi| M3
  M3 -->|Lưu| M5[M5 Hộp thoại Lưu]
  M4 -->|Lưu| M5
  M4 -->|← Sửa mô hình| M3
  M4 -->|Xuất ▾ Code R| RC[Hộp code R]
  M5 -->|Mở link| M6
  M6 -->|Sửa thành bản mới| M3
  M6 -->|Tải dữ liệu lên| M2
  M6 -->|Xem kết quả| M4
  A1 -->|Đăng nhập| A2[A2 Danh sách]
  A2 -->|Bấm một dòng| A3[A3 Chi tiết]
  A3 -->|← Quay lại / Xoá| A2
  A2 --- A6[A6 Người dùng] --- A4[A4 Thống kê] --- A5[A5 Cài đặt]
```

## 3. Thành phần có mặt mọi nơi

| Thành phần | Mô tả |
|---|---|
| Thanh trên 56px | Trái: logo PLS-SEM (SemInR) Web (bấm về M1), nhãn "bản mẫu". Phải: **ô tên mô hình** (nhãn nhỏ "MÔ HÌNH" + tên, ✎; bấm để sửa tại chỗ, Enter lưu; trống thì hiện "Ẩn danh dd-mm-yyyy hh:mm"; chỉ hiện ở M2, M3, M4), **nút tài khoản** (chưa đăng nhập: "Đăng nhập"; đã đăng nhập: ảnh đại diện chữ cái đầu + tên ▾ mở menu email / Mô hình của tôi / Tạo mô hình mới / Đăng xuất; ẩn ở trang admin), badge "Quản trị" khi ở trang admin, nút chuyển **VI / EN** |
| Nút VI / EN | Đổi toàn bộ chữ ngay, lưu lựa chọn vào trình duyệt (bước 0.2) |
| Toast | Thông báo ngắn ở giữa dưới cùng, tự tắt sau ~3 giây |

## 4. Từng màn hình

### M1. Trang chủ — bước plan 0.1, 0.2, 2.7, 5.3
- **Bố cục:** hero chia đôi. Trái: badge "PLS-SEM miễn phí, không cần đăng nhập", tiêu đề, đoạn giới thiệu, nút chính **Tạo mô hình mới**, nút **Mở file mô hình**, ô dán link + **Mở link**. Phải: sơ đồ mẫu có số. Dưới: 3 thẻ bước (Tải dữ liệu, Vẽ mô hình, Xem và xuất). Chân trang: "Dữ liệu chỉ được lưu khi bạn bấm Lưu" và liên kết **Quản trị**.
- **Trạng thái:** mở file không hợp lệ → toast "File này không phải mô hình .plsweb hợp lệ".

### M2. Tải dữ liệu — bước 1.1, 1.2, 1.3
- **Vùng kéo thả** viền đứt nét: "Kéo file vào đây", định dạng nhận và giới hạn dung lượng, nút **Chọn file** và **Dùng dữ liệu mẫu mobi**.
- **Sau khi đọc:** dòng thông tin (tên file, số dòng, số cột, "✓ Tất cả cột là số"); khối cảnh báo cam "Có 5 ô trống ở 3 cột, đã thay bằng trung bình" + **Xem danh sách ô** mở danh sách "Cột X, dòng Y: điền Z"; bảng xem trước 40 dòng, ô đã điền có nền cam + ⚠ + tooltip; nút **Tiếp tục vẽ mô hình →**.
- **Lỗi:** khối đỏ "Không đọc được file" + lý do dễ hiểu + cách sửa (cột chữ; file vượt giới hạn).
- **Nút ✎ Chỉnh sửa dữ liệu** (cạnh nút Tiếp tục, và trên thanh công cụ M3) mở **cửa sổ Chỉnh sửa dữ liệu**: bảng sửa trực tiếp (bấm ô, gõ số, Enter); ô đánh dấu đầu dòng và cạnh tên cột; nút Thêm dòng (điền trung bình, tô cam), Xoá dòng đã chọn, Ẩn cột đã chọn + danh sách thả xuống "Cột đã ẩn (N)" để hiện lại từng cột hoặc tất cả, Xoá cột đã chọn (cảnh báo nếu cột đang dùng trong mô hình; lưu thì bỏ cột đó khỏi biến ẩn), Hoàn tác, Khôi phục dữ liệu gốc, Tải dữ liệu đã sửa (CSV); ô sửa tay tô xanh nhạt, ô không phải số tô đỏ và khoá nút **Lưu thay đổi**; dòng tóm tắt "Đã sửa X ô, xoá Y dòng, thêm Z dòng, xoá W cột"; nếu đã có kết quả thì nhắc chạy lại.

### M3. Vẽ mô hình — bước 2.1 đến 2.7, 3.4
- **Thanh công cụ:** ← Dữ liệu · **✎ Chỉnh sửa dữ liệu** (mở cửa sổ sửa dữ liệu, xem M2) · (tên mô hình nay nằm ở góc trên phải thanh trên cùng) · Hoàn tác / Làm lại · **Nối đường dẫn** · **Biến điều tiết** · **Biến ẩn trống** · **Tạo biến bậc cao** · Kiểm tra · Lưu · Tải về · nút chính **▶ Chạy**.
- **Panel trái:** ô tìm cột; danh sách cột dạng thẻ vàng kéo được; cột đã dùng chuyển xám và ghi tên biến ẩn. Chọn nhiều cột: bấm, Ctrl + bấm, Shift + bấm (dải); dòng "Đã chọn N cột" hiện phía trên; kéo một cột trong nhóm là thả cả nhóm.
- **Thu gọn panel:** nút tab 18×56px dính mép trái và mép phải khung vẽ (‹ / ›) thu gọn panel tương ứng (cột co về 0 có hiệu ứng 0,18 giây); nút **⤢ Mở rộng khung vẽ** ở góc dưới trái (cạnh Vừa khung) thu cả hai, đổi thành **⤡ Hiện lại hai bên**.
- **Canvas:** lưới chấm. Thả cột vào chỗ trống → biến ẩn mới (ô tên được chọn sẵn để gõ). Thả lên vòng tròn → thêm vào biến ẩn đó. Kéo vòng tròn để di chuyển (biến quan sát, mũi tên, mũi tên điều tiết đi theo). Bấm chọn, Shift + bấm chọn nhiều, Delete xoá, Ctrl+Z hoàn tác, Esc thoát chế độ. Góc dưới trái: − / % / + / Vừa khung.
- **Chế độ nối:** bấm "Nối đường dẫn" → nhãn đen giữa trên canvas "Bấm vào biến ẩn bắt đầu" → "Bấm vào biến ẩn đích". Sau khi chọn biến đầu, **mũi tên nét đứt xanh chạy theo con trỏ** từ mép vòng tròn; rê vào vòng tròn đích thì mũi tên bắt dính vào mép vòng tròn đó và chuyển nét liền. Rời canvas thì mũi tên tạm biến mất.
- **Mũi tên chạy theo chuột ở chế độ điều tiết:** sau khi bấm biến điều tiết, một mũi tên **đứt nét màu đen** (giống mũi tên điều tiết thật) đi từ mép vòng tròn tới con trỏ; rê gần một đường dẫn (trong khoảng 14px) thì đường dẫn đó sáng xanh và đầu mũi tên bắt dính vào đúng điểm giữa đường dẫn. Bỏ qua đường dẫn của chính biến điều tiết và đường đã được nó điều tiết.
- **Chế độ điều tiết:** bấm "Biến điều tiết" → bấm biến điều tiết → bấm đường dẫn bị điều tiết (mũi tên đứt nét màu đen, đầu mũi tên chạm đúng giữa đường dẫn) → **tự thoát chế độ** như Nối đường dẫn. Muốn điều tiết thêm đường khác thì bấm lại nút Biến điều tiết. Esc huỷ giữa chừng. Không có chữ trên mũi tên. Không cho điều tiết đường dẫn của chính nó. Bấm một đường dẫn, panel phải liệt kê biến điều tiết kèm nút "Bỏ điều tiết".
- **Ô vàng:** kéo để đổi chỗ; bấm đúp để sửa tên cột; bấm một lần là chọn (viền xanh).
- **Quét khối chọn nhiều:** nhấn giữ và kéo trên chỗ trống → khung chữ nhật xanh nhạt nét đứt; vòng tròn (tính theo tâm) và ô vàng nằm trong khung được chọn ngay khi kéo. Ctrl/Shift + quét để cộng vào nhóm cũ; Ctrl/Shift + bấm từng mục để thêm/bỏ. Panel phải ghi "Đã chọn X biến ẩn và Y biến quan sát". Kéo một mục trong nhóm → cả nhóm dời (ô vàng của biến ẩn được chọn tự đi theo); Delete xoá cả nhóm; Ctrl+Z hoàn tác một lần cho cả lần kéo. Bấm chỗ trống không kéo → bỏ chọn.
- **Sửa tên tại chỗ:** bấm vào tên biến ẩn, hoặc bấm đúp ô vàng → ô nhập hiện đúng chỗ → Enter lưu, Esc huỷ. Ô tên ở panel phải vẫn còn để sửa.
- **Kéo tên biến ẩn:** nhấn giữ tên và kéo quá 4px thì tên di chuyển (con trỏ bàn tay); thả ra thì tên nằm yên ở vị trí mới so với vòng tròn (đi theo khi kéo vòng tròn, giữ nguyên trên sơ đồ kết quả). Bấm nhanh không kéo thì mở ô sửa tên.
- **Biến bậc cao:** Shift + bấm ≥ 2 biến ẩn → "Tạo biến bậc cao" → vòng tròn viền đôi, đường đứt nét tới các biến con.
- **Panel phải, thẻ Thuộc tính:** chưa chọn → mẹo thao tác. Một biến ẩn → tên, Phản ánh / Cấu tạo (đổi chiều mũi tên, có câu giải thích), danh sách biến quan sát có nút ✕, đặt biến quan sát ở phía Trái/Trên/Phải/Dưới, Xoá biến ẩn. Một đường dẫn → "A → B", ghi chú nếu bị điều tiết, Xoá đường dẫn. Nhiều biến ẩn → nút tạo biến bậc cao.
- **Panel phải, thẻ Code R:** code seminr của mô hình đang vẽ, **tô màu kiểu RStudio** (chú thích xám nghiêng, chuỗi xanh lá, số cam, từ khoá tím, tên hàm xanh dương, tên tham số vàng, toán tử `<-` `=` `~` xanh ngọc), tự cập nhật sau mỗi thay đổi; nút biểu tượng làm mới và sao chép toàn bộ; panel rộng ra 420px khi mở thẻ này.
- **Panel phải, thẻ Tuỳ chọn chạy:** số lần bootstrap (gợi ý giới hạn admin), mức ý nghĩa, seed (giải thích vì sao cố định), khoảng tin cậy, cách tính trọng số, ô chọn phân tích kèm theo.
- **Kiểm tra mô hình:** khối đỏ góc dưới phải "Chưa chạy được: N lỗi" với từng dòng bấm được (chọn đúng vòng tròn đó); vòng tròn lỗi chuyển nền đỏ viền đứt. Ba loại lỗi: chưa có biến quan sát, bị tách rời, có vòng lặp. Hợp lệ → khối xanh "Mô hình hợp lệ" tự tắt.
- **Hộp chạy (modal khoá):** giai đoạn 1 "Đang khởi động máy tính toán…" + "Lần chạy đầu có thể mất 30 đến 60 giây… Đây không phải lỗi." Giai đoạn 2 "Đang chạy bootstrap…" + thanh tiến độ + "2.150 / 5.000 lần". Nút Huỷ.

### M4. Kết quả — bước 3.1 đến 3.9, 4.1 đến 4.6
- **Thanh công cụ:** ← Sửa mô hình · badge "Đã chạy xong" · Lưu · nút chính **Xuất ▾** (Excel; Word/PDF APA; Ảnh PNG/SVG mở hộp chọn định dạng, độ nét, kèm số; Code R mở hộp code).
- **Sơ đồ kết quả (theo ảnh mẫu SmartPLS người dùng gửi):** vòng tròn xanh #1E90FF đặc, R² chữ trắng đậm ở giữa, tên biến ẩn đậm màu đen bên dưới; ô biến quan sát vàng #FFFF00 không viền; mũi tên điều tiết đứt nét đen, giá trị tương tác trong ô xanh đậm #2F5D5D chữ trắng; mũi tên đen mảnh; nhãn đường dẫn chữ thường dạng "0.263 (0.002)" = hệ số (p); hệ số tải chữ nhỏ trên mũi tên đo lường. Nút phân đoạn **Hệ số (p) / Giá trị p / Giá trị t** đổi nhãn trên đường dẫn và ô tương tác.
- **Nút sao chép ảnh** (biểu tượng 28px nền trắng, góc trên trái khung sơ đồ, đối xứng với nút Hệ số/p/t bên phải): chép ảnh PNG nền trắng, nét gấp đôi, giống hệt sơ đồ đang hiện; nút đổi thành "✓ Đã sao chép ảnh" 2 giây. Trình duyệt chặn → dòng chữ cạnh nút gợi ý dùng Xuất ▸ Ảnh.
- **Chú thích:** số trong vòng tròn là R², ý nghĩa nhãn "hệ số (p)", vi phạm ngưỡng (đỏ), cần xem lại (cam).
- **10 thẻ**, mỗi thẻ: bảng → chú thích màu / ghi chú → khối **Kết quả dạng R gốc** (Thu gọn, nút biểu tượng sao chép hiện "Đã sao chép"); dòng lệnh `>` tô màu như code R, số màu cam, dấu sao ý nghĩa màu vàng.
- **Bảng kiểu Excel:** viền rõ mọi ô, tiêu đề nền xanh lá #217346 chữ trắng; nút biểu tượng sao chép ở góc trên phải mỗi bảng chép dạng TSV để dán vào Excel.

| # | Thẻ | Nội dung | Tô màu |
|---|---|---|---|
| 1 | PLS cơ bản | Hệ số đường dẫn; hệ số tải; R², R² hiệu chỉnh | tải < 0,708 cam, < 0,40 đỏ |
| 2 | Độ tin cậy | α, rho_A, CR, AVE | AVE < 0,5 đỏ; α/rho_A/CR < 0,7 hoặc > 0,95 cam |
| 3 | Giá trị phân biệt | Chuyển con: Fornell-Larcker / HTMT / Hệ số tải chéo | HTMT > 0,90 đỏ, > 0,85 cam; đường chéo in đậm |
| 4 | Đa cộng tuyến | VIF trong và VIF ngoài | > 5 đỏ, > 3 cam |
| 5 | Bootstrapping | Gốc, trung bình, SD, t, p, CI | p < 0,05 xanh; ghi chú seed |
| 6 | Trung gian | Tác động gián tiếp cụ thể + CI | p |
| 7 | Điều tiết | Hệ số tương tác + biểu đồ simple slope 3 đường | — |
| 8 | Bậc cao | Rỗng → nút mở màn vẽ; có → hệ số tải bậc cao | — |
| 9 | f², Q², PLSpredict | f² kèm nhãn lớn/vừa/nhỏ; Q²predict, RMSE/MAE PLS so LM | ô PLS tốt hơn LM xanh; ghi chú không có blindfolding |
| 10 | So sánh nhóm | Chọn cột chia nhóm, số dòng mỗi nhóm, bảng chênh lệch + p | p < 0,05 xanh |

- **Hộp code R:** mô tả ngắn, khối code tô màu kiểu RStudio (seminr: `constructs`, `relationships`, `estimate_pls`, `bootstrap_model`, `summary`, `plot`, `save_plot`), Sao chép, **Tải file .R**.

### M5. Hộp thoại Lưu — bước 5.2, 5.3, 2.7, 6.10
- **Trường:** tên mô hình (lấy sẵn tên ở góc trên phải; gợi ý "Ẩn danh dd-mm-yyyy hh:mm", bỏ trống thì dùng tên này).
- **Khi đã đăng nhập:** thêm nhóm **Ai xem được**: 🔒 Riêng tư (chọn sẵn; "Chỉ bạn và admin xem được") / 🔗 Có link chia sẻ. Chọn Riêng tư thì ẩn cảnh báo link. Nút chính đổi thành **Lưu vào tài khoản**. Lưu xong (riêng tư): khối xanh "Đã lưu … vào tài khoản của bạn", nút **Mô hình của tôi** và Xong. Lưu lại cùng tên thì cập nhật bản cũ.
- **Khi chưa đăng nhập:** khối xanh nhạt "Bạn đang dùng ẩn danh… Đăng nhập nếu muốn lưu riêng tư và lâu dài" kèm liên kết Đăng nhập.
- **Ba thẻ mức lưu** (chọn một): Chỉ sơ đồ / Sơ đồ + file dữ liệu / Sơ đồ + dữ liệu + kết quả. Mức chưa đủ điều kiện mờ đi kèm lý do ("Cần tải dữ liệu trước", "Cần chạy mô hình trước").
- **Cảnh báo cam** luôn hiện: "Ai có link đều xem được những gì bạn chọn lưu." Mức 2–3 thêm câu về dữ liệu khảo sát và thông tin cá nhân.
- **Chân:** ⬇ Tải về máy (.plsweb) bên trái; Huỷ và **Lưu và tạo link** bên phải.
- **Sau khi lưu:** khối xanh "Đã lưu …", ô link chỉ đọc + **Sao chép**, ghi chú "Mỗi lần Lưu tạo một link mới; link cũ vẫn giữ nguyên", nút Mở link, Xong.

### M6. Mô hình qua link — bước 5.3, 6.3
- **Đầu trang:** badge "Mô hình được chia sẻ", tên, "Lưu lúc … · mức lưu", nút **Sửa thành bản mới**, và **Xem kết quả** nếu có kết quả.
- **Mức 1:** khối xanh "Hãy tải file dữ liệu lên để chạy." + giải thích tên cột phải trùng + liên kết Tải dữ liệu lên.
- **Mức 3:** khối xanh lá "Mô hình này có kèm dữ liệu và kết quả." + sơ đồ có số.
- **Không tìm thấy / Link đã tắt:** trạng thái rỗng căn giữa với biểu tượng, tiêu đề, lý do, nút Về trang chủ.

### M7. Đăng nhập người dùng — bước 6.9
Thẻ giữa trang giống A1: "Đăng nhập tài khoản", câu giải thích (lưu lâu dài, chỉ bạn và admin xem), email, mật khẩu, nút **Đăng nhập**, nút phụ **Dùng tiếp không cần đăng nhập**, dòng "Chưa có tài khoản? Hãy liên hệ admin…" (không có tự đăng ký). Lỗi: sai mật khẩu, tài khoản bị khoá (khối đỏ). Đăng nhập xong → toast "Xin chào …" và vào M8.

### M8. Mô hình của tôi — bước 6.10
Tiêu đề + số lượng, nút **Tạo mô hình mới**, câu "Mô hình riêng tư chỉ bạn và admin xem được…". Bảng: Tên, Cập nhật, Mức lưu (badge), Ai xem được (🔒 Riêng tư xám / 🔗 Có link xanh), nút **Mở**, **Tạo link chia sẻ** hoặc **Chuyển về riêng tư**, **Xoá** (hộp xác nhận). Rỗng → "Bạn chưa lưu mô hình nào." Chưa đăng nhập → trạng thái rỗng "Bạn chưa đăng nhập" + nút Đăng nhập.

### A1. Đăng nhập admin — bước 6.1
Thẻ giữa trang: tiêu đề, "Chỉ dành cho chủ trang web", email, mật khẩu, nút **Đăng nhập** rộng hết thẻ, "Không có đăng ký tài khoản." Sai → khối đỏ "Email hoặc mật khẩu không đúng."

### A2. Danh sách mô hình — bước 6.2
Thanh bên: Mô hình, **Người dùng**, Thống kê, Cài đặt, Đăng xuất. Nội dung: tiêu đề + số lượng; ô tìm theo tên hoặc mã link; lọc mức lưu; lọc trạng thái link; **lọc chủ sở hữu** (Mọi chủ sở hữu / Ẩn danh / từng người dùng); bảng (Tên + mã link, **Chủ sở hữu** (tên đậm + email, hoặc badge "Ẩn danh"), Ngày tạo, Mức lưu dạng badge, Dung lượng, Link bật/tắt/🔒 Riêng tư dạng badge); bấm dòng → A3 (có dòng chủ sở hữu); ghi chú tự xoá **mô hình ẩn danh** sau N tháng, mô hình trong tài khoản không bị xoá. Không khớp → "Không có mô hình nào khớp."

### A3. Chi tiết mô hình — bước 6.2, 6.3
Quay lại; tên, ngày, dung lượng, mã link, badge mức lưu và link; nút **Tắt/Bật link chia sẻ** và **Xoá** (viền đỏ). Thẻ Sơ đồ / Dữ liệu / Kết quả (chỉ hiện thẻ có dữ liệu theo mức lưu). Xoá → hộp xác nhận nói rõ file dữ liệu cũng mất, link sẽ báo "không tìm thấy", không hoàn tác được; nút **Xoá** nền đỏ.

### A6. Người dùng — bước 6.8, 6.11
Tiêu đề + số lượng, nút **Tạo người dùng**, câu "Người dùng chỉ xem được mô hình của mình. Admin xem được tất cả.", ô tìm theo tên hoặc email. Bảng: Tên, Email, Vai trò (badge), Số mô hình, Ngày tạo, Trạng thái (Đang hoạt động xanh / Bị khoá đỏ), nút **Đặt lại mật khẩu** (toast "Đã gửi email…"), **Khoá / Mở khoá**, **Xoá** (dòng admin không có nút).
- **Hộp Tạo người dùng:** Họ tên, Email, Vai trò (Người dùng / Admin + giải thích), Cách đặt mật khẩu: **Gửi email mời** (mặc định) / **Mật khẩu tạm**. Lỗi thiếu tên hoặc email sai, email đã có tài khoản (khối đỏ). Xong: khối xanh "Đã tạo tài khoản cho …" và, nếu chọn mật khẩu tạm, ô mật khẩu chỉ đọc + Sao chép + "Mật khẩu này chỉ hiện một lần".
- **Hộp Xoá người dùng:** "Xoá tài khoản của …?" và hai lựa chọn khi họ có mô hình: Giữ N mô hình (chuyển sang admin, chọn sẵn) / Xoá luôn N mô hình; nút Xoá nền đỏ.

### A4. Thống kê — bước 6.6
4 thẻ KPI (lượt chạy hôm nay, thời gian chạy TB, kích thước file TB, tỉ lệ lỗi 14 ngày); biểu đồ cột lượt chạy 14 ngày; bảng theo loại phân tích; bảng lỗi gần đây (lúc, loại, nội dung).

### A5. Cài đặt — bước 6.4, 6.5, 7.1, 7.2
Bốn ô số có đơn vị và câu giải thích: kích thước file tối đa (MB), số lần chạy tối đa mỗi phút, số lần bootstrap tối đa, tự xoá mô hình ẩn danh cũ sau (tháng; 0 = không xoá; mô hình trong tài khoản không bị xoá). Nút **Lưu cài đặt**.

## 5. File ngôn ngữ

`prototype-creative/i18n.js` chứa 612 khoá, đủ cả `vi` và `en`, đặt tên theo màn hình (`home.*`, `upload.*`, `editor.*`, `props.*`, `results.*`, `tab.*`, `col.*`, `save.*`, `shared.*`, `user.*`, `tb.*`, `admin.*`, `set.*`, `toast.*`…). Khi dựng React, tách thành `vi.json` và `en.json` giữ nguyên tên khoá.

## 6. Chưa có trong bản thiết kế

- ~~Màn hình điện thoại và máy tính bảng.~~ Đã có trong `prototype-creative/` (xem `design-creative.md`, ảnh `screenshots-creative/phone-*`, `tablet-*`).
- Thông báo "Vui lòng đợi một chút" khi vượt giới hạn chạy (7.1) và thông báo chặn bootstrap quá lớn (7.2): dùng khối cảnh báo cam như M2.
- Mất kết nối giữa lúc chạy.
