# Giá Vàng & Bạc Trực Tuyến

Trang web xem giá vàng (XAU/USD) và bạc (XAG/USD) thế giới theo thời gian thực: biểu đồ 12 khung thời gian, chỉ báo kỹ thuật, cảnh báo, dự báo, quy đổi VND, chatbot đọc tiếng Việt, chế độ TV và cài được như app.

Sau khi làm theo hướng dẫn này, trang web chạy trên mạng 24/7. **Bạn không cần mở máy tính.** Giá tự cập nhật mỗi khi có người mở trang.

---

## 1. Trong thư mục có gì

| File | Vai trò |
|---|---|
| `server.js` | Máy chủ: lấy giá từ internet, tính nến, trả dữ liệu cho trang web |
| `index.html` | Giao diện trang web |
| `sw.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png` | Giúp cài như app và mở nhanh |
| `package.json`, `render.yaml` | Khai báo để Render chạy được |
| `start.bat`, `start.command` | Chỉ để chạy thử trên máy tính (không cần khi đưa lên web) |
| `.gitignore` | Cấu hình cho GitHub |

---

## 2. Cách hoạt động (đọc 1 phút)

- Máy chủ Node.js chạy trên **Render** (dịch vụ chạy web miễn phí). Nó lấy giá live từ gold-api.com và dữ liệu biểu đồ từ Yahoo Finance.
- Khi có người mở trang, máy chủ **tự thức dậy**, tự tải giá, tự cập nhật mỗi 3 giây.
- Khi không ai dùng khoảng 15 phút, máy chủ ngừng tải giá và (gói miễn phí) tự ngủ để tiết kiệm.
- Người xem chỉ cần mở link, không phải cài gì.

---

## 3. PHẦN A: Đưa lên GitHub (làm trên trình duyệt, không cần cài gì)

**Bước 1. Giải nén.** Giải nén file `vang-bac-live.zip` ra một thư mục. Bên trong phải thấy ngay các file `server.js`, `index.html`... (không nằm trong thư mục con).

**Bước 2. Tạo tài khoản GitHub.** Vào https://github.com, bấm **Sign up**, nhập email, mật khẩu, tên người dùng, xác minh email. Nếu đã có tài khoản thì đăng nhập.

**Bước 3. Tạo kho chứa (repository).**
1. Bấm dấu **+** góc trên bên phải, chọn **New repository**.
2. **Repository name:** `vang-bac-live`
3. Chọn **Public** (công khai, đơn giản nhất) hoặc **Private** (riêng tư, Render vẫn kết nối được). Trong code không có mật khẩu hay khoá bí mật nào.
4. Không tick thêm gì. Bấm **Create repository**.

**Bước 4. Tải file lên.**
1. Ở trang vừa tạo, bấm liên kết **uploading an existing file**.
2. Mở thư mục đã giải nén, bấm **Ctrl + A** chọn tất cả các file, rồi **kéo thả vào khung** trên GitHub. (Nếu dùng nút "choose your files" thì cũng chọn tất cả file.)
3. Đợi tải xong, kéo xuống cuối trang, bấm **Commit changes**.
4. Kiểm tra: vào lại trang kho, thấy danh sách file nằm ngay ở ngoài cùng (không nằm trong thư mục con). Nếu thấy chỉ có một thư mục `vang-bac-live` thì đã tải nhầm cả thư mục, hãy xoá kho rồi làm lại bước 3 và 4.

---

## 4. PHẦN B: Chạy trên Render

**Bước 1. Tạo tài khoản.** Vào https://render.com, bấm **Get Started**, chọn **GitHub** để đăng nhập, bấm cho phép (Authorize).

**Bước 2. Tạo dịch vụ.**
1. Bấm **New +** rồi chọn **Web Service**.
2. Mục **Git Provider** chọn kho `vang-bac-live`. Nếu chưa thấy, bấm **Configure account** để cho phép Render xem kho đó. Bấm **Connect**.

**Bước 3. Điền thông tin.**

| Ô | Điền |
|---|---|
| Name | Tên bạn muốn, ví dụ `gia-vang-bac-cua-toi` (tên này thành địa chỉ web) |
| Region | **Singapore** (gần Việt Nam, nhanh nhất) |
| Branch | `main` |
| Runtime / Language | **Node** |
| Build Command | `npm install` |
| Start Command | `node server.js` |
| Instance Type | **Free** |

Kéo xuống mục **Advanced** → **Add Environment Variable** (không bắt buộc):
- Key: `KEEP_HOURS`, Value: `3` (giữ máy chủ thức thêm 3 giờ sau lần có người dùng cuối)

Bấm **Create Web Service** (hoặc Deploy).

**Bước 4. Chờ và lấy link.**
1. Màn hình hiện nhật ký (Logs). Chờ 2 đến 4 phút.
2. Khi thấy dòng `Đã chạy: http://localhost:...` và trạng thái **Live** màu xanh là xong.
3. Link nằm ở đầu trang, dạng `https://gia-vang-bac-cua-toi.onrender.com`. Mở link đó, đây là trang web của bạn.

---

## 5. PHẦN C: Giữ bảng giá luôn sẵn sàng

Gói **miễn phí** của Render cho máy chủ **ngủ sau khoảng 15 phút không ai dùng**. Người mở link lúc đó phải chờ khoảng 30 đến 60 giây để máy chủ dậy. Trang đã được làm để đỡ chờ:
- Người từng vào rồi sẽ thấy giao diện và số liệu cũ ngay lập tức, có thanh vàng "Server đang khởi động…" rồi tự cập nhật.
- Sau khi có người dùng, máy chủ tự giữ thức thêm `KEEP_HOURS` giờ.

**Muốn luôn có giá ngay, 24/7, không chờ (vẫn miễn phí):** dùng UptimeRobot.
1. Vào https://uptimerobot.com, tạo tài khoản miễn phí.
2. Bấm **Add New Monitor**.
3. **Monitor Type:** HTTP(s). **Friendly Name:** Gia vang bac.
4. **URL:** `https://TÊN-CỦA-BẠN.onrender.com/api/health` (thay đúng địa chỉ của bạn).
5. **Monitoring Interval:** 5 phút. Bấm **Create Monitor**.

Cách này giữ máy chủ không ngủ. Gói miễn phí của Render có khoảng 750 giờ chạy mỗi tháng, đủ cho một dịch vụ chạy liên tục.

**Lưu ý:** UptimeRobot chỉ giữ máy chủ thức. Việc tải giá từ internet vẫn chỉ chạy khi có người dùng (để tiết kiệm). Người đầu tiên mở trang sẽ thấy giá cập nhật trong khoảng vài giây.

**Muốn chắc chắn không bao giờ ngủ, không giới hạn:** nâng cấp Instance Type lên gói **Starter** (khoảng 7 USD mỗi tháng) trong mục Settings của Render.

---

## 6. PHẦN D: Dùng trên điện thoại, máy tính, TV

Dùng địa chỉ `https://...onrender.com` của bạn. Vì có HTTPS nên cài được như app thật.

- **Android (Chrome):** menu ⋮ → **Cài đặt ứng dụng** (hoặc Thêm vào màn hình chính).
- **iPhone / iPad (Safari):** nút **Chia sẻ** → **Thêm vào Màn hình chính**.
- **Máy tính (Chrome / Edge):** bấm biểu tượng cài đặt ở cuối thanh địa chỉ, hoặc nút **Cài app** trên trang.
- **TV:** mở trình duyệt trên TV, nhập địa chỉ kèm `/#tv`, ví dụ `https://...onrender.com/#tv`. Màn hình lớn, nền tối, tự đổi vàng và bạc mỗi 20 giây. Bấm Esc để thoát (trên máy tính).
- **Chatbot đọc tiếng Việt:** thiết bị cần có giọng đọc tiếng Việt. Nếu không có, bot sẽ nhắn hướng dẫn cài giọng "Vietnamese" trong cài đặt hệ thống. Trình duyệt chỉ cho đọc sau khi bạn chạm vào trang một lần.
- **Cảnh báo giá:** bấm biểu tượng chuông trên cùng, nhập mức giá. Cảnh báo chỉ hoạt động khi trang đang mở.

---

## 7. PHẦN E: Cập nhật phiên bản sau này

1. Vào kho GitHub của bạn, bấm vào file cần sửa (hoặc **Add file → Upload files** để thay file mới).
2. Bấm **Commit changes**.
3. Render tự cài lại sau 2 đến 4 phút. Không cần làm gì thêm.
4. Nếu mở trang vẫn thấy bản cũ, tải lại trang 1 đến 2 lần (Ctrl + F5).

---

## 8. PHẦN F: Xử lý lỗi thường gặp

| Hiện tượng | Nguyên nhân và cách xử lý |
|---|---|
| Render báo build lỗi, không thấy `package.json` | Các file bị nằm trong thư mục con trên GitHub. Tải lại sao cho file nằm ngoài cùng của kho |
| Thanh vàng "Server đang khởi động" hiện hơn 2 phút | Vào Render → dịch vụ → **Logs** xem lỗi. Thử bấm **Manual Deploy → Deploy latest commit** |
| Trang mở nhưng giá hiện dấu "…" | Máy chủ chưa lấy được giá. Mở **Logs** trên Render, nếu thấy `gold-api lỗi` hoặc `Yahoo lỗi` thì nguồn dữ liệu đang chặn hoặc quá tải, đợi vài phút thử lại |
| Biểu đồ khung 30 giây trống | Bình thường, cần vài phút để máy chủ gom đủ dữ liệu |
| Giá hơi lệch so với Investing.com hoặc giá trong nước | Nguồn khác nhau. App dùng hợp đồng tương lai (Yahoo) và giá từ gold-api.com |
| Không thấy nút Cài app | Dùng Chrome hoặc Edge qua địa chỉ `https`. Trên iPhone dùng Safari và chọn Thêm vào Màn hình chính |
| Giá đứng yên khi chuyển sang tab khác | Trình duyệt giảm tốc tab nền. Quay lại tab là tiếp tục |
| Vẫn thấy bản cũ sau khi cập nhật | Tải lại trang bằng Ctrl + F5 |

---

## 9. Chạy thử trên máy tính (không bắt buộc)

1. Cài Node.js bản LTS tại https://nodejs.org.
2. Bấm đúp `start.bat` (Windows) hoặc `start.command` (Mac). Trình duyệt tự mở trang.
3. Giữ cửa sổ đen mở trong lúc dùng. Điện thoại hoặc TV cùng Wi-Fi mở địa chỉ `http://192.168.x.x:3000` hiện trong cửa sổ đen.

---

## 10. Lưu ý quan trọng

- Toàn bộ giá, tín hiệu Mua/Bán, dự báo và quy đổi VND **chỉ để tham khảo, không phải lời khuyên đầu tư**. Dữ liệu có thể chậm hoặc sai lệch.
- Quy đổi VND là giá thế giới đổi theo tỷ giá (1 lượng = 37,5 gam), chưa gồm thuế, phí, chênh lệch giá trong nước nên sẽ khác giá SJC, PNJ.
- App dùng các nguồn dữ liệu miễn phí công khai, không đảm bảo hoạt động mãi mãi. Nếu nguồn đổi hoặc chặn, cần cập nhật `server.js`.
- Muốn dùng tên miền riêng (ví dụ `giavang.tenban.com`): Render → dịch vụ → **Settings → Custom Domains**.
