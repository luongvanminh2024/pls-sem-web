# Kế hoạch: PLS-SEM (SemInR) Web — web app phân tích PLS-SEM (giống SmartPLS 4)

> Ngày lập: 15/12/2026. Bản kế hoạch này viết bằng lời đơn giản, chưa có code.
> Mỗi bước nhỏ đều có mục **"Kiểm tra"** để bạn tự xác nhận bước đó đã xong.

---

## 1. Tóm tắt ý tưởng

Một trang web ai cũng dùng được **mà không cần đăng nhập**. Ai muốn lưu mô hình lâu dài trong tài khoản riêng thì nhờ admin tạo **tài khoản người dùng** (không bắt buộc). Web app cho phép:

1. Tải lên file dữ liệu khảo sát (Excel, CSV hoặc SPSS).
2. **Kéo thả** để vẽ mô hình: vòng tròn (biến ẩn), ô chữ nhật (biến quan sát), mũi tên (đường dẫn). Biến điều tiết được vẽ bằng mũi tên đứt nét màu đen chọc thẳng vào giữa đường dẫn (một biến điều tiết có thể điều tiết nhiều đường dẫn), giống SmartPLS 4.
3. Bấm "Chạy" để máy chủ R (gói **seminr**) tính **PLS-SEM**, rồi xem kết quả ngay trên sơ đồ và trong các bảng.
4. Xuất kết quả ra Excel, Word/PDF (chuẩn APA), ảnh sơ đồ và code R (code R vẽ được sơ đồ trong RStudio). Mỗi bảng kết quả có kèm ô hiện kết quả y như R in ra, có nút sao chép.
5. Lưu mô hình về máy dưới dạng file, đồng thời lưu lên mạng kèm một **đường link riêng** để mở lại hoặc chia sẻ.
6. Có **trang admin** để quản lý toàn bộ dữ liệu và **tạo tài khoản người dùng**. Người có tài khoản chỉ xem được mô hình của mình; admin xem được tất cả; người không đăng nhập vẫn dùng như bình thường.
7. Giao diện tiếng Việt, có nút chuyển sang tiếng Anh.

---

## 2. Công nghệ đã chọn (giải thích đơn giản)

Bạn hình dung web app như một **nhà hàng**:

| Phần | Công nghệ | Ví von | Việc nó làm |
|---|---|---|---|
| Giao diện | **React + React Flow** | Phòng ăn | Hiện trang web, vẽ sơ đồ kéo thả, hiện bảng kết quả. React Flow là bộ công cụ có sẵn để vẽ sơ đồ vòng tròn và mũi tên. |
| Đưa giao diện lên mạng | **Vercel** | Mặt bằng cửa hàng | Giữ giao diện để ai vào link cũng xem được. Gói miễn phí là đủ. |
| Tính toán | **R + seminr**, đóng gói bằng **Docker** | Nhà bếp | Đọc file dữ liệu, chạy PLS-SEM, trả kết quả. Docker là một cái "hộp" chứa sẵn R và các gói cần thiết, nên chạy trên máy bạn hay trên máy chủ đều cho kết quả giống hệt nhau. |
| Nơi đặt "nhà bếp" trên mạng | Render, Fly.io hoặc Google Cloud Run (chọn sau) | Bếp thuê ngoài | Vercel **không chạy được R và không chạy được Docker**, nên hộp R phải đặt ở nơi khác. Trước mắt bạn chạy hộp này trên máy mình. |
| Lưu trữ và đăng nhập admin | **Supabase** | Kho và sổ sách | Lưu mô hình, file dữ liệu, kết quả, nhật ký chạy; quản lý tài khoản admin và tài khoản người dùng (do admin tạo). |

**Những quyết định đã chốt trong buổi phỏng vấn:**

- Đổi giao diện từ Rust/Dioxus sang **React + React Flow** để có sẵn công cụ kéo thả.
- Dùng **R ở cả máy bạn lẫn máy chủ** (không dùng Python), vì Python không có gói tương đương seminr.
- Trước mắt chạy R trên máy bạn; việc chọn nơi đặt máy chủ R để sau (bước 8).

---

## 3. Các màn hình

### Phía người dùng (đăng nhập là tuỳ chọn)

**Thanh trên cùng (mọi màn hình phía người dùng)**
- Bên trái: logo và tên **PLS-SEM (SemInR) Web**.
- **Góc trên bên phải: tên mô hình đang làm** (ví dụ `Ẩn danh 15-12-2026 20:16` khi chưa đặt tên), bấm vào là sửa tên ngay; hiện ở màn Dữ liệu, Vẽ mô hình và Kết quả. Tên này cũng là tên mặc định trong hộp thoại Lưu.
- Cạnh đó là nút **Đăng nhập** (khi chưa đăng nhập) hoặc **ảnh đại diện + tên người dùng** (khi đã đăng nhập), bấm vào mở menu: Mô hình của tôi, Tạo mô hình mới, Đăng xuất.
- Nút chuyển **VI / EN**.

**M1. Trang chủ**
- Giới thiệu ngắn, nút "Tạo mô hình mới", nút "Mở file mô hình", ô dán link chia sẻ.
- Nút chuyển **VI / EN** ở góc trên (có mặt trên mọi màn hình).

**M2. Tải dữ liệu**
- Kéo file vào hoặc bấm chọn file: nhận **.xlsx, .csv, .sav**.
- Xem trước bảng dữ liệu: tên cột, số dòng, số cột.
- **Ô trống** được tự điền bằng **giá trị trung bình** của cột, đồng thời **tô màu cảnh báo** (ví dụ nền cam kèm biểu tượng ⚠). Có một hộp thông báo kiểu: "Có 5 ô trống ở 3 cột, đã thay bằng trung bình", bấm vào sẽ thấy danh sách các ô đó.
- Báo lỗi nếu cột không phải số, hoặc file quá lớn so với giới hạn admin đặt.
- **Chỉnh sửa dữ liệu trực tiếp trên web** (bấm nút "Chỉnh sửa dữ liệu", có thể mở lại bất cứ lúc nào từ màn hình vẽ):
  - Bấm vào một ô để **sửa số**. Chỉ cho nhập số; nhập chữ thì ô báo đỏ.
  - **Xoá một hoặc nhiều dòng** (đánh dấu rồi bấm Xoá).
  - **Ẩn cột** (chỉ ẩn khỏi bảng cho dễ nhìn, không xoá dữ liệu): đánh dấu cột rồi bấm "Ẩn cột đã chọn". Phía trên bảng có danh sách thả xuống "Cột đã ẩn (N)" để hiện lại từng cột hoặc "Hiện tất cả".
  - **Xoá một hoặc nhiều cột** (đánh dấu ô vuông cạnh tên cột rồi bấm "Xoá cột đã chọn"). Nếu cột đang dùng trong mô hình thì hiện cảnh báo; lưu xong, biến quan sát đó bị bỏ khỏi biến ẩn.
  - **Thêm dòng mới**, ở cuối bảng hoặc chèn vào giữa. Ô nào bỏ trống thì cũng được điền trung bình và tô màu cảnh báo như trên.
  - Ô đã sửa tay có **màu riêng** (ví dụ nền xanh nhạt). Ô cảnh báo trung bình mà người dùng sửa thành số thật thì hết cảnh báo.
  - Có **Hoàn tác / Làm lại**, nút **"Khôi phục dữ liệu gốc"**, và dòng tóm tắt kiểu "Đã sửa 4 ô, xoá 2 dòng, thêm 1 dòng, xoá 1 cột".
  - Sửa xong thì lần chạy sau dùng dữ liệu đã sửa. Kết quả cũ (nếu có) được đánh dấu "cần chạy lại".
  - Có thể **tải dữ liệu đã sửa về** dạng Excel/CSV.

**M3. Vẽ mô hình (màn hình chính)**
- Bên trái: danh sách biến quan sát (các cột trong file). **Chọn được nhiều cột cùng lúc** (Ctrl + bấm để chọn thêm, Shift + bấm để chọn một dải) rồi kéo một lần là thả cả nhóm vào khung (tạo một biến ẩn mới) hoặc lên một vòng tròn có sẵn.
- Ở giữa: khung vẽ.
  - Kéo một hoặc nhiều biến quan sát vào khung để tạo **biến ẩn** (vòng tròn), rồi đặt tên cho nó.
  - **Sửa tên ngay trên sơ đồ**: bấm thẳng vào tên biến ẩn (dưới vòng tròn), hoặc **bấm đúp** vào ô vàng (biến quan sát), là gõ sửa được luôn, Enter để lưu, Esc để huỷ; không cần sang ô bên phải. Đổi tên ô vàng là đổi tên cột dữ liệu.
  - Kéo từ vòng tròn này sang vòng tròn kia để tạo **đường dẫn**. Ở chế độ "Nối đường dẫn", sau khi bấm vào biến ẩn đầu, một **mũi tên nét đứt chạy theo con trỏ chuột** để biết đang nối tới đâu; rê tới gần vòng tròn đích thì mũi tên **bắt dính** vào vòng tròn đó (nét liền).
  - Chọn kiểu đo lường cho từng biến ẩn: **phản ánh** (reflective, mũi tên đi ra) hoặc **cấu tạo** (formative, mũi tên đi vào).
  - **Biến điều tiết**: kéo mũi tên **đứt nét màu đen** từ vòng tròn điều tiết **chọc vào giữa đường dẫn** (khi đang chọn, mũi tên đứt nét **chạy theo con trỏ chuột**; rê gần đường dẫn nào thì đường đó sáng lên và mũi tên bắt dính vào điểm giữa), **đầu mũi tên chạm đúng vào đường dẫn** (không dừng lơ lửng). Một biến điều tiết có thể điều tiết **nhiều đường dẫn**, mỗi đường một mũi tên riêng. Giống "Nối đường dẫn", **mỗi lần bấm nút Biến điều tiết chỉ nối một mũi tên**: nối xong là tự thoát chế độ (con trỏ và nhắc biến mất); muốn điều tiết thêm đường khác thì bấm lại nút. Trên mũi tên không ghi chữ gì; chỉ sau khi chạy mới hiện giá trị tương tác.
  - **Biến bậc cao**: tạo vòng tròn từ các vòng tròn khác.
  - **Chọn nhiều để di chuyển cùng lúc**: kéo chuột trên chỗ trống của khung vẽ để **quét khối** (hiện khung chữ nhật xanh nét đứt); mọi vòng tròn và ô vàng nằm trong khung được chọn. Ctrl hoặc Shift + bấm để chọn thêm hoặc bỏ chọn từng mục; Ctrl/Shift + quét để cộng thêm vào nhóm đang chọn. Kéo một mục bất kỳ trong nhóm là cả nhóm đi theo; Delete xoá cả nhóm; Esc bỏ chọn.
  - Di chuyển (cả vòng tròn, **từng ô vàng** biến quan sát, lẫn **tên biến ẩn**: kéo tên đi chỗ khác cho sơ đồ đẹp; bấm nhanh vào tên thì vẫn là sửa tên), xoá, phóng to/thu nhỏ, hoàn tác/làm lại. Kéo vòng tròn thì các ô vàng đi theo.
- **Thu gọn / mở lại hai panel bên**: mỗi mép khung vẽ có một nút nhỏ (‹ ›) để thu gọn danh sách biến quan sát bên trái hoặc panel bên phải; góc dưới khung vẽ có nút **⤢ Mở rộng khung vẽ** thu gọn cả hai một lần (bấm lại **⤡ Hiện lại hai bên**). Thu gọn xong bấm "Vừa khung" để sơ đồ phóng to theo diện tích mới.
- Bên phải: ba thẻ **Thuộc tính**, **Tuỳ chọn chạy** (số lần bootstrap, mức ý nghĩa, v.v.) và **Code R**.
- **Thẻ Code R**: hiện code seminr khai báo mô hình đang vẽ (mô hình đo lường, mô hình cấu trúc, biến điều tiết, lệnh ước lượng). Code **tô màu như RStudio** (chú thích, chữ, số, tên hàm, tên tham số mỗi loại một màu) cho dễ đọc, **tự cập nhật** mỗi khi sửa sơ đồ; có nút **làm mới** (biểu tượng ↻) để tạo lại cho chắc, và nút **sao chép** (biểu tượng) để chép toàn bộ code.
- Thanh trên: nút **Chỉnh sửa dữ liệu** (mở cửa sổ sửa dữ liệu như ở M2), **Chạy**, **Lưu**, **Tải về**, **Xuất**.
- Kiểm tra mô hình trước khi chạy: báo lỗi nếu biến ẩn chưa có biến quan sát, có vòng lặp, hoặc có biến ẩn bị tách rời.

**Kiểu dáng sơ đồ: giống SmartPLS 4** (hình mẫu chính: [mau-giao-dien-so-do.png](mau-giao-dien-so-do.png); riêng phần biến điều tiết xem [mau-bien-dieu-tiet.png](mau-bien-dieu-tiet.png))
- **Biến ẩn**: vòng tròn **xanh dương** đặc. Tên viết chữ thường, màu đen, đặt **ngay bên dưới** vòng tròn (tên dài thì tự xuống dòng). Sau khi chạy, **R²** hiện bằng chữ trắng ngay giữa vòng tròn (chỉ với biến bị tác động).
- **Biến quan sát**: ô chữ nhật nhỏ **màu vàng**, **không có viền**, chữ đen, xếp thành cột hoặc hàng ở phía trên, dưới, trái hoặc phải của biến ẩn. Có thể chọn hướng xếp, giống SmartPLS.
- Không vẽ vòng tròn sai số nhỏ cạnh các biến. Các vòng tròn đó chỉ xuất hiện khi SmartPLS 4 chạy **CB-SEM** (như trong hình mẫu biến điều tiết); app này chỉ chạy **PLS-SEM**, nên sơ đồ gọn như hình mẫu chính.
- **Mũi tên**: màu đen, đầu nhọn đặc. Mũi tên giữa các biến ẩn hiện **hệ số đường dẫn** ở giữa; mũi tên đo lường hiện **hệ số tải** (hoặc trọng số nếu là kiểu cấu tạo).
- **Biến điều tiết**: vòng tròn xanh dương như biến ẩn thường, nối bằng **mũi tên đứt nét màu đen** chọc vào giữa mỗi đường dẫn bị điều tiết (một mũi tên cho mỗi đường, như biến GPI có 3 mũi tên trong hình mẫu). Không có chữ "biến điều tiết" hay "hiệu ứng tương tác" trên sơ đồ. Sau khi chạy, giá trị tương tác hiện trong một **ô nhỏ nền xanh đậm, chữ trắng** nằm trên mũi tên đứt nét.
- Nền trắng, có thể bật lưới mờ để căn chỉnh; tự động căn thẳng hàng khi kéo gần.
- Ảnh PNG/SVG xuất ra cũng theo đúng kiểu dáng này.

**M4. Kết quả**
- **Trên sơ đồ**: hệ số trên mũi tên, R² trong vòng tròn, hệ số tải trên mũi tên đo lường. Có nút chuyển hiển thị giữa **hệ số / giá trị p / giá trị t**.
- **Nút sao chép ảnh sơ đồ** (biểu tượng, góc trên bên trái khung sơ đồ): bấm là chép nguyên ảnh sơ đồ kèm các số đang hiện (hệ số, p, R²…) vào bộ nhớ tạm dạng ảnh PNG nét gấp đôi, nền trắng; dán thẳng vào Word, PowerPoint, Zalo… mà không cần Xuất rồi tải về. Nút đổi thành "✓ Đã sao chép ảnh" trong chốc lát. Nếu trình duyệt không cho chép ảnh thì báo và gợi ý dùng Xuất ▸ Ảnh.
- **Các thẻ (tab) kết quả**, mỗi phân tích một thẻ:
  1. PLS cơ bản: hệ số đường dẫn, hệ số tải, trọng số, R², R² hiệu chỉnh
  2. Độ tin cậy và giá trị hội tụ: Cronbach's Alpha, rho_A, CR, AVE
  3. Giá trị phân biệt: Fornell-Larcker, HTMT, hệ số tải chéo
  4. Đa cộng tuyến: VIF
  5. Bootstrapping: t, p, khoảng tin cậy
  6. Trung gian: tác động gián tiếp, tác động tổng
  7. Điều tiết: hệ số tương tác, biểu đồ simple slope
  8. Biến bậc cao
  9. f², Q² và PLSpredict
  10. So sánh nhóm (MGA)
- **Bảng kết quả kiểu Excel**: đường kẻ chia ô rõ ràng ở mọi cạnh, hàng tiêu đề **nền xanh lá kiểu Excel (#217346), chữ trắng**. Góc trên bên phải mỗi bảng có **nút biểu tượng sao chép**: bấm vào là chép cả bảng (kể cả tiêu đề) dạng cột cách nhau bằng Tab, dán thẳng vào Excel thành đúng các ô; nút đổi thành "✓ Đã sao chép" trong chốc lát.
- **Tô màu theo ngưỡng** (ví dụ AVE < 0.5 tô đỏ, HTMT > 0.85 tô vàng, VIF > 5 tô đỏ), có chú thích giải nghĩa từng màu.
- **Kết quả dạng R gốc**: trong mỗi thẻ, bên dưới bảng kết quả trình bày đẹp có một ô code (chữ đơn cách, nền tối) hiện kết quả **y hệt như R in ra trong RStudio** (ví dụ kết quả của `summary()`), có tô màu nhẹ (dòng lệnh, số, dấu sao mức ý nghĩa), kèm **nút sao chép dạng biểu tượng**; bấm vào thì nút đổi thành "✓ Đã sao chép". Ô này có thể thu gọn hoặc mở ra.
- Nút xuất: **Excel**, **Word/PDF (APA)**, **ảnh sơ đồ PNG/SVG**, **code R**.
- **Code R** xuất ra có kèm lệnh `plot()` của seminr. Mở trong RStudio sẽ vẽ ra sơ đồ mô hình theo đúng kiểu hình trong sách *PLS-SEM Using R* (Hair và cộng sự), kèm lệnh lưu hình đó thành PNG hoặc SVG.

**M5. Hộp thoại "Lưu"**
- Ô đặt tên (bỏ trống thì tên tự động là `Ẩn danh 15-12-2026 20:16`).
- Chọn **mức lưu**:
  1. Chỉ sơ đồ
  2. Sơ đồ + file dữ liệu
  3. Sơ đồ + file dữ liệu + kết quả
- **Khi đã đăng nhập**: thêm lựa chọn **Ai xem được**: **Riêng tư** (mặc định, chỉ chủ và admin xem) hoặc **Có link chia sẻ**. Nút đổi thành "Lưu vào tài khoản". Lưu lại một mô hình đã có (cùng chủ) thì **cập nhật** bản đó, không tạo bản mới.
- **Khi chưa đăng nhập**: như cũ, lưu ẩn danh kèm link; có dòng nhắc "Đăng nhập nếu muốn lưu riêng tư và lâu dài".
- Cảnh báo rõ (khi lưu có link): "Ai có link đều xem được những gì bạn chọn lưu."
- Sau khi lưu: hiện **link riêng** kèm nút sao chép (nếu lưu riêng tư thì báo "Đã lưu vào tài khoản", xem lại trong Mô hình của tôi).
- Nút **Tải về máy** lưu toàn bộ thành một file (ví dụ `ten-mo-hinh.plsweb`) để lần sau mở lại.

**M7. Đăng nhập người dùng** (không bắt buộc)
- Email + mật khẩu. **Không có nút tự đăng ký**: tài khoản do admin tạo; trang có dòng "Chưa có tài khoản? Hãy liên hệ admin".
- Có nút "Dùng tiếp không cần đăng nhập". Sai mật khẩu hoặc tài khoản bị khoá thì báo lỗi dễ hiểu.

**M8. Mô hình của tôi** (chỉ khi đã đăng nhập)
- Danh sách mô hình **của chính người đó**: tên, ngày cập nhật, mức lưu, **ai xem được** (🔒 Riêng tư hoặc 🔗 Có link).
- Mỗi dòng có nút **Mở**, **Tạo link chia sẻ / Chuyển về riêng tư**, **Xoá**.
- Chưa đăng nhập mà vào trang này thì thấy lời nhắc đăng nhập (vẫn dùng app bình thường được).

**M6. Mở mô hình qua link**
- Mở link sẽ thấy sơ đồ (và dữ liệu, kết quả nếu khi lưu có kèm). Nếu không kèm dữ liệu thì có nhắc: "Hãy tải file dữ liệu lên để chạy."

### Phía admin

**A1. Đăng nhập admin**: email + mật khẩu qua Supabase. Không có nút đăng ký. (Admin là tài khoản có vai trò `admin`.)

**A2. Danh sách mô hình**: tên, **chủ sở hữu** (tên + email, hoặc "Ẩn danh"), ngày tạo, mức lưu, dung lượng, link (bật / tắt / 🔒 riêng tư); có tìm kiếm và lọc, thêm bộ lọc **theo chủ sở hữu**. Admin xem được **mọi** mô hình, kể cả mô hình riêng tư.

**A3. Chi tiết mô hình**: xem sơ đồ, dữ liệu, kết quả; nút **Xoá** và nút **Tắt/Bật link chia sẻ**.

**A4. Thống kê**: số lượt chạy theo ngày, thời gian chạy trung bình, kích thước file, danh sách lỗi gần đây.

**A5. Cài đặt**: kích thước file tối đa, số lần chạy tối đa mỗi phút, số lần bootstrap tối đa, thời hạn **tự xoá mô hình ẩn danh cũ** (ví dụ 6 tháng). Mô hình trong tài khoản người dùng không bị tự xoá.

**A6. Người dùng**
- Danh sách tài khoản: họ tên, email, vai trò (Người dùng / Admin), số mô hình, ngày tạo, trạng thái (Đang hoạt động / Bị khoá); có ô tìm kiếm.
- Nút **Tạo người dùng**: nhập họ tên, email, vai trò, rồi chọn cách đặt mật khẩu:
  - **Gửi email mời** (mặc định): người dùng tự đặt mật khẩu qua link trong email.
  - **Mật khẩu tạm**: app tạo mật khẩu ngẫu nhiên, **chỉ hiện một lần** để admin gửi riêng; người dùng phải đổi ở lần đăng nhập đầu.
  - Báo lỗi nếu thiếu tên, email sai, hoặc email đã có tài khoản.
- Mỗi dòng: **Đặt lại mật khẩu** (gửi email), **Khoá / Mở khoá** (bị khoá thì không đăng nhập được, mô hình vẫn còn), **Xoá** (hỏi: chuyển các mô hình của họ sang admin, hay xoá luôn).

---

## 4. Dữ liệu cần lưu (trong Supabase)

Bạn hình dung mỗi "bảng" như một sheet Excel.

**Bảng `models` (mô hình đã lưu)** — mỗi dòng là một mô hình

| Cột | Ý nghĩa |
|---|---|
| id | Mã nội bộ |
| share_code | Mã ngẫu nhiên, khó đoán, dùng làm đường link chia sẻ |
| name | Tên mô hình (hoặc "Ẩn danh + ngày giờ") |
| save_level | 1 = chỉ sơ đồ, 2 = + dữ liệu, 3 = + kết quả |
| diagram | Sơ đồ: các vòng tròn, mũi tên, vị trí (của vòng tròn, từng ô vàng và tên biến ẩn), kiểu đo lường, biến điều tiết, biến bậc cao |
| run_settings | Tuỳ chọn khi chạy (số lần bootstrap, v.v.) |
| data_file | Đường dẫn tới file dữ liệu trong kho (nếu mức 2 hoặc 3) |
| imputed_cells | Danh sách các ô trống đã thay bằng trung bình |
| data_edits | Nhật ký chỉnh sửa dữ liệu trên web (ô đã sửa, dòng đã xoá, dòng đã thêm). File lưu trong kho là **dữ liệu sau khi sửa**; nhật ký này giúp biết chỗ nào đã thay đổi so với file gốc |
| results | Kết quả đã chạy (nếu mức 3) |
| owner_id | Chủ sở hữu (tài khoản người dùng). **Để trống = mô hình ẩn danh** |
| visibility | `private` (chỉ chủ và admin xem) hoặc `link` (ai có link cũng xem). Mô hình ẩn danh luôn là `link` |
| share_enabled | Link đang bật hay đã bị admin tắt |
| size_bytes | Dung lượng, để thống kê và tự dọn |
| created_at, updated_at | Ngày giờ tạo và lần lưu gần nhất |
| format_version | Phiên bản định dạng, để sau này nâng cấp không làm hỏng mô hình cũ |

**Kho file `datasets`**: chứa file Excel/CSV/SPSS gốc mà người dùng chọn lưu. Kho này không công khai; chỉ người có link mô hình (với mô hình `link`), chủ mô hình, hoặc admin mới tải được.

**Bảng `runs` (nhật ký chạy)** — mỗi lần bấm "Chạy" thêm một dòng. **Không lưu nội dung dữ liệu.**

| Cột | Ý nghĩa |
|---|---|
| id, created_at | Mã và thời điểm |
| analysis | Loại phân tích (PLS, bootstrap, MGA…) |
| rows, columns, file_size | Kích thước dữ liệu |
| duration_ms | Thời gian chạy |
| status, error_message | Thành công hay lỗi, nội dung lỗi |
| model_id | Mô hình liên quan (nếu có) |

**Bảng `app_settings` (cài đặt)**: kích thước file tối đa, số lần chạy mỗi phút, số bootstrap tối đa, số tháng tự xoá (chỉ áp dụng cho mô hình ẩn danh).

**Bảng `profiles` (tài khoản)** — mỗi dòng là một người có tài khoản (gắn với Supabase Auth)

| Cột | Ý nghĩa |
|---|---|
| id | Trùng với mã tài khoản trong Supabase Auth |
| email | Email đăng nhập |
| display_name | Họ tên hiện trên giao diện |
| role | `user` (người dùng) hoặc `admin` |
| active | Đang hoạt động hay bị khoá |
| created_at | Ngày tạo |

**Quy tắc ai xem được gì** (quy tắc bảo mật của Supabase, áp dụng ngay trong cơ sở dữ liệu, không chỉ ở giao diện):
- **Người dùng** chỉ đọc, sửa, xoá được mô hình có `owner_id` là chính mình. Không xem được danh sách mô hình của người khác.
- **Admin** đọc, sửa, xoá được **mọi** mô hình và mọi tài khoản; chỉ admin tạo, khoá, xoá được tài khoản.
- **Người không đăng nhập** chỉ mở được một mô hình khi có đúng `share_code` và mô hình đó là `link` + `share_enabled`. Không ai xem được danh sách mô hình nếu không phải admin.
- Tài khoản bị khoá thì không đăng nhập được.
- Việc tạo tài khoản dùng "khoá quản trị" của Supabase, khoá này **chỉ nằm ở máy chủ** (biến môi trường), không bao giờ nằm trong code giao diện.

**File tải về máy (`.plsweb`)**: chứa sơ đồ + tuỳ chọn, và tuỳ người dùng chọn có kèm dữ liệu, kết quả hay không. Đây là file chữ (JSON), mở lại được bằng nút "Mở file mô hình".

---

## 5. Thứ tự làm: các bước nhỏ, bước nào cũng kiểm tra được

**Bộ dữ liệu dùng để kiểm tra**: gói seminr có sẵn bộ dữ liệu mẫu **`mobi`** (khảo sát khách hàng điện thoại di động), cùng một mô hình mẫu có kết quả đã công bố. Ở mỗi bước phân tích, ta so kết quả web app với kết quả chạy seminr trực tiếp trong R (và nếu có thể thì so thêm với SmartPLS). Các số phải khớp nhau tới 3 chữ số thập phân.

### Giai đoạn 0: Dựng khung

| # | Việc | Kiểm tra |
|---|---|---|
| 0.1 | Tạo kho code trên GitHub và khung giao diện React chạy trên máy bạn | Mở trình duyệt thấy trang chủ trống có chữ "Xin chào" |
| 0.2 | Thêm nút chuyển **VI/EN** (mọi chữ trên giao diện đều lấy từ hai "từ điển" Việt và Anh) | Bấm nút thì chữ đổi ngôn ngữ; tải lại trang vẫn giữ ngôn ngữ đã chọn |
| 0.3 | Tạo hộp Docker chứa R + seminr, có một "cửa" kiểm tra sức khoẻ | Chạy hộp trên máy, mở địa chỉ `/health` thấy chữ "ok" |
| 0.4 | Hộp R chạy được mô hình mẫu `mobi` khi được gọi | Gọi thử thì nhận về hệ số đường dẫn, khớp với khi chạy seminr trực tiếp |
| 0.5 | Đưa giao diện lên Vercel | Mở link Vercel từ điện thoại thấy trang chủ |

### Giai đoạn 1: Tải dữ liệu

| # | Việc | Kiểm tra |
|---|---|---|
| 1.1 | Màn hình M2: chọn file, gửi cho R đọc (.xlsx, .csv, .sav), hiện bảng xem trước | Thử 3 file cùng nội dung ở 3 định dạng, cả 3 đều hiện đúng số dòng và số cột |
| 1.2 | Ô trống: điền giá trị trung bình, tô màu cảnh báo, hiện danh sách ô | Dùng file mẫu có đúng 3 ô trống: thấy 3 ô tô màu, giá trị điền vào đúng bằng trung bình cột |
| 1.3 | Báo lỗi cột chữ và file quá lớn | Thử file có cột chữ và file vượt giới hạn: hiện thông báo dễ hiểu bằng cả hai ngôn ngữ |
| 1.4 | **Sửa ô trực tiếp**: bấm vào ô để sửa số, ô đã sửa có màu riêng, nhập chữ thì báo đỏ | Sửa 2 ô: thấy 2 ô đổi màu; sửa một ô cảnh báo trung bình thành số thật thì ô đó hết cảnh báo |
| 1.5 | **Xoá dòng, thêm dòng, xoá cột** (một hoặc nhiều cột cùng lúc), **ẩn cột** và hiện lại qua danh sách thả xuống | Xoá 2 dòng, thêm 1 dòng: số dòng ở phần xem trước giảm 1; dòng mới bỏ trống vài ô thì các ô đó được điền trung bình và tô cảnh báo. Chọn 2 cột rồi xoá: số cột giảm 2; nếu một cột đang dùng trong biến ẩn thì thấy cảnh báo, lưu xong biến quan sát đó biến mất khỏi sơ đồ. Ẩn 2 cột: bảng không còn 2 cột đó, danh sách ghi "Cột đã ẩn (2)"; chọn "Hiện tất cả" thì 2 cột quay lại, dữ liệu không đổi |
| 1.6 | Hoàn tác / Làm lại, "Khôi phục dữ liệu gốc", dòng tóm tắt thay đổi | Hoàn tác từng thao tác thì bảng quay lại đúng như trước; bấm Khôi phục thì về y như lúc mới tải file |
| 1.7 | Tải dữ liệu đã sửa về dạng Excel/CSV | Mở file tải về, thấy đúng các thay đổi |

*Bước 1.8 sẽ làm sau khi có bước 3.1:* sửa dữ liệu thì kết quả cũ bị đánh dấu "cần chạy lại". **Kiểm tra:** chạy mô hình, sửa một ô, thấy dòng nhắc "cần chạy lại"; chạy lại thì hệ số thay đổi.

### Giai đoạn 2: Vẽ mô hình

| # | Việc | Kiểm tra |
|---|---|---|
| 2.1 | Danh sách biến quan sát bên trái; kéo vào khung để tạo vòng tròn, đặt tên. Vẽ ngay theo kiểu dáng SmartPLS 4 (vòng tròn xanh dương, ô vàng không viền). Bấm vào tên trên sơ đồ để sửa tên tại chỗ | Vẽ được 3 biến ẩn của mô hình `mobi`; đặt cạnh hình mẫu thấy cùng kiểu dáng; bấm vào tên "Value" gõ tên mới, Enter thì tên trên sơ đồ và ở panel phải cùng đổi; kéo tên sang chỗ khác thì tên nằm yên ở chỗ mới, kể cả trên sơ đồ kết quả |
| 2.2 | Nối mũi tên giữa các vòng tròn (có mũi tên chạy theo chuột khi đang nối); **quét khối chọn nhiều** vòng tròn và ô vàng rồi kéo cả nhóm; di chuyển vòng tròn và từng ô vàng, xoá, hoàn tác; chọn nhiều cột bên trái để kéo một lần | Vẽ lại đủ mô hình `mobi`; xoá một mũi tên rồi hoàn tác thì mũi tên quay lại; kéo một ô vàng sang chỗ khác thì mũi tên đo lường bám theo; chọn 3 cột bằng Ctrl/Shift rồi kéo một lần, thấy cả 3 vào cùng một biến ẩn; quét khối quanh một biến ẩn và các ô vàng của nó, kéo đi thì cả nhóm dời theo và giữ nguyên hình dạng; Ctrl + Z đưa cả nhóm về chỗ cũ |
| 2.3 | Chọn kiểu phản ánh hoặc cấu tạo | Đổi kiểu thì mũi tên đo lường đổi chiều |
| 2.4 | **Biến điều tiết**: kéo **mũi tên đứt nét màu đen** chọc vào giữa đường dẫn (có mũi tên chạy theo chuột, bắt dính vào đường dẫn); mỗi lần dùng nối một mũi tên rồi tự thoát; một biến điều tiết nối được nhiều đường dẫn (bấm nút lại cho mỗi đường) | Cho một biến điều tiết 2 đường dẫn: thấy 2 mũi tên đứt nét, không có chữ; sau khi chạy mỗi mũi tên có ô nền xanh đậm ghi giá trị; kéo vòng tròn thì mũi tên vẫn bám theo |
| 2.5 | Biến bậc cao | Tạo được một vòng tròn bậc cao gồm 2 vòng tròn con |
| 2.6 | Kiểm tra lỗi mô hình trước khi chạy | Cố tình để một biến ẩn không có biến quan sát: nút Chạy báo lỗi chỉ rõ chỗ sai |
| 2.6b | Nút **Chỉnh sửa dữ liệu** trên thanh công cụ màn vẽ mở cùng cửa sổ sửa dữ liệu như M2 | Đang ở màn vẽ, bấm nút, sửa một ô, Lưu: quay lại màn vẽ, mô hình không mất |
| 2.6d | Nút thu gọn / mở lại panel trái, panel phải và nút "Mở rộng khung vẽ" | Bấm "Mở rộng khung vẽ": hai panel ẩn, khung vẽ rộng hết màn hình; bấm "Vừa khung" thì sơ đồ to ra; bấm lại thì hai panel hiện như cũ, mô hình không đổi |
| 2.6c | Thẻ **Code R** ở panel phải màn vẽ: tô màu kiểu RStudio, tự cập nhật, nút làm mới, nút sao chép | Thêm một đường dẫn thì code có thêm dòng `paths(...)` ngay; bấm sao chép rồi dán vào RStudio, chạy được không lỗi (khi đã có file dữ liệu) |
| 2.7 | **Tải về** / **Mở file** `.plsweb` | Tải về, đóng trình duyệt, mở lại file: sơ đồ y hệt như cũ |
| 2.8 | Hoàn thiện kiểu dáng SmartPLS 4: chọn hướng xếp ô vàng, tên biến ẩn nằm dưới vòng tròn, lưới và căn thẳng hàng | Vẽ lại đúng mô hình trong hình mẫu chính (4 biến ẩn, 20 biến quan sát), đặt hai hình cạnh nhau thấy giống về màu, hình khối và vị trí số |

### Giai đoạn 3: Phân tích (mỗi bước so với seminr chạy trực tiếp)

| # | Việc | Kiểm tra |
|---|---|---|
| 3.1 | Chạy PLS cơ bản; hiện số trên sơ đồ và thẻ kết quả 1 (bảng kiểu Excel, có nút sao chép từng bảng) | Hệ số đường dẫn, hệ số tải, R² khớp với seminr; bấm nút sao chép một bảng rồi dán vào Excel thì số nằm đúng từng ô |
| 3.2 | Độ tin cậy, giá trị hội tụ, giá trị phân biệt (thẻ 2, 3) và tô màu ngưỡng | Alpha, rho_A, CR, AVE, HTMT khớp; ô vượt ngưỡng được tô đúng màu |
| 3.3 | VIF (thẻ 4) | VIF khớp với seminr |
| 3.4 | Bootstrapping (thẻ 5) + nút chuyển hệ số/p/t trên sơ đồ; có thanh tiến độ khi chạy | Giá trị t, p gần khớp với seminr khi dùng cùng "seed" (bootstrap có tính ngẫu nhiên, nên cố định seed để so được) |
| 3.5 | Trung gian (thẻ 6) | Tác động gián tiếp và khoảng tin cậy khớp với seminr |
| 3.6 | Điều tiết + biểu đồ simple slope (thẻ 7) | Hệ số tương tác khớp; biểu đồ có 3 đường (thấp, trung bình, cao) |
| 3.7 | Biến bậc cao (thẻ 8) | Kết quả khớp với seminr |
| 3.8 | f², Q² và PLSpredict (thẻ 9) | Các số khớp với seminr. *Lưu ý: seminr không có "blindfolding" như SmartPLS, nên Q² sẽ lấy theo Q²predict của PLSpredict. Trên giao diện sẽ ghi chú điều này.* |
| 3.9 | So sánh nhóm MGA (thẻ 10): chọn cột phân nhóm, chạy cho từng nhóm và kiểm định sự khác biệt. Phần này phải tự viết thêm vì seminr không có sẵn | Chia `mobi` thành 2 nhóm; so sánh với SmartPLS hoặc tính tay trong R |

### Giai đoạn 4: Xuất kết quả

| # | Việc | Kiểm tra |
|---|---|---|
| 4.1 | Xuất **Excel** (mỗi thẻ một sheet) | Mở file bằng Excel, đủ sheet, số khớp với màn hình |
| 4.2 | Tải sơ đồ dạng **PNG/SVG**, và **nút sao chép ảnh** ở góc trên trái sơ đồ kết quả | Ảnh rõ nét, có số trên sơ đồ; bấm nút sao chép rồi dán vào Word: ra đúng ảnh sơ đồ, giống trên màn hình |
| 4.3 | Xem và tải **code R** tương ứng | Dán code vào RStudio chạy ra đúng kết quả như trên web |
| 4.4 | Code R kèm lệnh **`plot()`** của seminr để vẽ sơ đồ trong RStudio, và lệnh lưu hình ra PNG/SVG | Chạy code trong RStudio: khung Plots hiện sơ đồ giống kiểu hình trong sách của Hair và cộng sự; thư mục làm việc có thêm file PNG/SVG |
| 4.5 | Ô **"Kết quả dạng R gốc"** trong mỗi thẻ kết quả, kèm nút sao chép dạng biểu tượng (bấm hiện "Đã sao chép") | Bấm Sao chép rồi dán vào Notepad: nội dung giống từng chữ với kết quả `summary()` in ra trong RStudio khi chạy code ở bước 4.3 |
| 4.6 | Xuất **Word/PDF** chuẩn APA, theo ngôn ngữ đang chọn | Mở Word, bảng có định dạng APA, dán thẳng vào luận văn được |

### Giai đoạn 5: Lưu lên mạng và chia sẻ (Supabase)

| # | Việc | Kiểm tra |
|---|---|---|
| 5.1 | Tạo dự án Supabase, các bảng và kho file như mục 4 (bảng `profiles` và cột chủ sở hữu tạo sẵn, nhưng màn hình tài khoản làm ở giai đoạn 6), cùng quy tắc bảo mật | Mở Supabase thấy đủ bảng; thử đọc danh sách mô hình khi chưa đăng nhập thì bị chặn |
| 5.2 | Hộp thoại Lưu (M5): 3 mức lưu, tên ẩn danh tự động, cảnh báo | Lưu ở cả 3 mức: Supabase có đúng phần đã chọn, không thừa |
| 5.3 | Tạo link riêng và mở link (M6) | Mở link trên máy khác thấy đúng mô hình; link đoán bừa thì báo "không tìm thấy" |
| 5.4 | Ghi nhật ký mỗi lần chạy vào bảng `runs` | Chạy 3 lần thấy 3 dòng nhật ký, không chứa nội dung dữ liệu |

### Giai đoạn 6: Trang admin

| # | Việc | Kiểm tra |
|---|---|---|
| 6.1 | Đăng nhập admin (A1) | Đăng nhập đúng thì vào được; sai mật khẩu bị chặn; không có cách tự đăng ký |
| 6.2 | Danh sách + chi tiết mô hình (A2, A3) | Thấy các mô hình đã lưu ở bước 5, mở xem được dữ liệu và kết quả |
| 6.3 | Xoá, tắt/bật link | Tắt link rồi mở link đó thì báo "link đã bị tắt"; xoá thì file trong kho cũng mất |
| 6.4 | Cài đặt giới hạn (A5) và áp dụng thật | Hạ giới hạn file xuống 1 MB, tải file 2 MB thì bị từ chối |
| 6.5 | Tự xoá mô hình cũ theo thời hạn | Đặt thời hạn 1 ngày, tạo mô hình có ngày tạo cũ: hôm sau mô hình đó tự mất |
| 6.6 | Thống kê (A4) | Số lượt chạy và lỗi khớp với bảng `runs` |
| 6.7 | Bảng `profiles`, cột `owner_id` và `visibility` trong `models`, quy tắc ai xem được gì (mục 4) | Dùng 2 tài khoản thử A và B: A không đọc được mô hình riêng tư của B kể cả khi gọi thẳng vào Supabase; admin đọc được cả hai |
| 6.8 | Màn **Người dùng** (A6): tạo tài khoản bằng email mời hoặc mật khẩu tạm | Tạo tài khoản thử: nhận được email mời (hoặc thấy mật khẩu tạm một lần); tạo lại cùng email thì báo "đã có tài khoản" |
| 6.9 | Đăng nhập người dùng (M7) và nút tài khoản trên thanh trên cùng; tên mô hình ở góc trên phải sửa được | Đăng nhập tài khoản thử: góc phải hiện tên người dùng; đăng xuất thì về nút "Đăng nhập"; sửa tên mô hình ở góc phải thì hộp thoại Lưu dùng đúng tên đó |
| 6.10 | Lưu vào tài khoản (M5 riêng tư / có link) và màn **Mô hình của tôi** (M8) | Lưu riêng tư: mở link khi chưa đăng nhập thì bị chặn; chủ thấy trong "Mô hình của tôi"; lưu lại thì cập nhật bản cũ, không tạo bản mới. Bật "Có link" thì người khác mở được |
| 6.11 | Khoá / mở khoá, đặt lại mật khẩu, xoá người dùng (chuyển mô hình sang admin hoặc xoá luôn); A2 có cột và bộ lọc chủ sở hữu | Khoá tài khoản thử: đăng nhập bị chặn, mô hình vẫn còn. Xoá và chọn "chuyển sang admin": mô hình hiện chủ sở hữu là admin |
| 6.12 | Tự xoá (6.5) bỏ qua mô hình trong tài khoản | Mô hình ẩn danh cũ bị xoá, mô hình cũ trong tài khoản vẫn còn |

### Giai đoạn 7: Chống quá tải

| # | Việc | Kiểm tra |
|---|---|---|
| 7.1 | Giới hạn số lần chạy mỗi phút (theo cài đặt admin) | Bấm Chạy liên tục quá giới hạn thì hiện "Vui lòng đợi một chút" |
| 7.2 | Giới hạn số lần bootstrap và thời gian chạy tối đa | Đặt 100000 lần bootstrap thì bị chặn kèm giải thích |

### Giai đoạn 8: Đưa máy chủ R lên mạng (khi bạn sẵn sàng)

| # | Việc | Kiểm tra |
|---|---|---|
| 8.1 | So sánh và chọn nơi đặt hộp R: Render, Fly.io hoặc Cloud Run (miễn phí hay trả phí, tốc độ ra sao) | Bạn chốt một nơi |
| 8.2 | Đưa hộp Docker lên đó, nối giao diện Vercel với nó | Mở link Vercel trên điện thoại, chạy mô hình `mobi` thành công khi máy bạn đang tắt |
| 8.3 | Chạy lại toàn bộ phần kiểm tra của giai đoạn 3 trên máy chủ | Kết quả giống hệt khi chạy trên máy bạn |

---

## 6. Những lưu ý quan trọng

- **Quyền riêng tư**: khi lưu ẩn danh (hoặc chọn "Có link") ở mức 2 hoặc 3, ai có link là xem được dữ liệu khảo sát. Giao diện phải cảnh báo rõ điều này, và link phải là mã ngẫu nhiên dài, khó đoán. Muốn kín hơn thì đăng nhập và lưu **Riêng tư**.
- **Tài khoản**: quyền xem được kiểm tra trong cơ sở dữ liệu (Supabase), không chỉ ẩn nút trên giao diện. Khoá quản trị Supabase dùng để tạo tài khoản chỉ để ở máy chủ, trong biến môi trường.
- **Kết quả khác SmartPLS một chút là bình thường** ở một số chỉ số (bootstrap ngẫu nhiên, Q² không dùng blindfolding, cách tính một vài chỉ số theo seminr). Mỗi chỗ khác biệt sẽ có ghi chú trên giao diện.
- **MGA là phần khó nhất** vì phải tự viết thêm, nên để cuối giai đoạn 3.
- **Máy chủ R miễn phí sẽ "ngủ"** khi ít người dùng, nên lần chạy đầu có thể phải đợi khoảng 30 đến 60 giây. Cần hiện thông báo "Đang khởi động máy tính toán…" để người dùng không tưởng là lỗi.

---

## 7. Câu hỏi còn mở (đã tạm chọn cách mặc định, bạn có thể đổi)

1. **Sửa mô hình đã lưu**: người **không đăng nhập** bấm Lưu thì mỗi lần tạo **một link mới** (không ghi đè bản gốc). Người **đã đăng nhập** lưu lại mô hình của chính mình thì **cập nhật** bản đó. Người mở link của người khác có thể sửa rồi lưu thành bản mới của mình.
4. **Tài khoản người dùng**: chỉ admin tạo được (không cho tự đăng ký); mặc định gửi email mời. Nếu sau này muốn cho người dùng tự đăng ký thì thêm sau.
2. **Tên miền**: tạm dùng tên miền miễn phí của Vercel (dạng `ten-app.vercel.app`); có thể mua tên miền riêng sau.
3. **Tên web app**: đã chốt ngày 15-12-2026 là **PLS-SEM (SemInR) Web**.
