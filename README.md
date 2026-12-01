# Giá Vàng & Bạc Trực Tuyến

Trang xem giá vàng (XAU/USD), bạc (XAG/USD) theo thời gian thực: biểu đồ nến kiểu TradingView (12 khung, có khối lượng), chỉ báo kỹ thuật, cảnh báo, dự báo, quy đổi VND, giá vàng trong nước (SJC/PNJ), chatbot đọc tiếng Việt, chế độ TV, cài như app.

## CÁCH NHANH NHẤT: web tĩnh, không cần máy chủ, không cần mở máy tính

Trang tự lấy dữ liệu **trực tiếp từ trình duyệt**: giá và nến + khối lượng cùng lấy từ Binance (XAUUSDT, XAGUSDT) qua kênh WebSocket nhận **từng lệnh khớp**, nên giá nhảy theo giây và khớp với nến; giá trong nước lấy từ PNJ. Chatbot có thêm tín hiệu MUA/BÁN cho lệnh ngày và lệnh tuần (gõ "nên mua hay bán lệnh tuần"). Vì không có máy chủ nên **không bao giờ báo lỗi server, không bao giờ "ngủ"**: mở link là tự tải. Chỉ cần đưa file lên một nơi lưu web miễn phí:

**GitHub Pages (khuyên dùng)**
1. Vào https://github.com, đăng nhập, bấm **+ → New repository**, đặt tên `vang-bac-live`, chọn **Public**, bấm **Create repository**.
2. Bấm **uploading an existing file**, giải nén file zip rồi kéo thả TẤT CẢ file vào (kể cả file `.nojekyll`), bấm **Commit changes**.
3. Vào **Settings → Pages**. Ở mục **Build and deployment**, **Source** chọn **Deploy from a branch**, **Branch** chọn `main` và thư mục `/ (root)`, bấm **Save**.
4. Chờ 1 đến 2 phút, tải lại trang Settings → Pages sẽ hiện link dạng `https://TÊN-BẠN.github.io/vang-bac-live/`. Mở link là xong, dùng được trên điện thoại, máy tính, TV (thêm `#tv` sau link).

Cách khác cũng miễn phí và không ngủ: **Cloudflare Pages** hoặc **Netlify** (kéo thả thư mục vào trang Netlify Drop).

Thử nhanh không cần đưa lên mạng: bấm đúp `index.html` cũng chạy được.

**Khác biệt so với chế độ có máy chủ (mục bên dưới):** chế độ tĩnh lấy giá từ gold-api/Binance (giá hợp đồng vàng/bạc 24/7 của Binance, sát giá giao ngay), không có nguồn Kitco/Swissquote và không có lịch sử 5 năm của Yahoo nên một số ô như "Thay đổi 1 năm / 5 năm" có thể hiện "—". Nến 30 giây được gom từ lúc bạn mở trang. Lịch sử giá trong nước được ghi ngay trên trình duyệt của bạn.

---

## Chatbot đọc tiếng Việt

- Bot đọc số thành chữ ("ba nghìn sáu trăm năm mươi tư phẩy bảy mươi sáu") và đọc thuật ngữ (RSI, MACD, SJC...) tự nhiên.
- Tự chọn giọng Việt tốt nhất có trên máy (Edge: HoaiMy/NamMinh; macOS/iPhone: Linh; Android: Google). Có ô chọn giọng dưới khung chat.
- Máy không có giọng Việt: bot tự dùng **giọng Google tiếng Việt** (cần mạng), không còn im lặng.
- Trình duyệt chỉ cho đọc sau khi bạn chạm vào trang một lần. Nút 🔊 bật/tắt.

---

# Chế độ có máy chủ (nâng cao, không bắt buộc)

Dùng khi muốn thêm nguồn giá Kitco/Swissquote và lịch sử dài của Yahoo. Máy chủ ưu tiên Binance cho nến ngắn (có khối lượng), Yahoo cho nến dài, và **tự đổi nguồn khi một bên lỗi**. Nếu máy chủ tắt, trang tự chuyển sang lấy trực tiếp như trên, không báo lỗi.

## 1. Trong thư mục có gì

| File | Vai trò |
|---|---|
| `server.js` | Máy chủ: lấy giá từ internet, tính nến, trả dữ liệu cho trang web |
| `vn.js` | Đọc và chuẩn hoá giá vàng trong nước (PNJ, gồm dòng vàng miếng SJC). Dùng chung cho máy chủ và trình duyệt |
| `index.html` | Giao diện trang web |
| `feed.js` | Lấy nến, khối lượng, giá từ Binance/gold-api (dùng chung cho máy chủ và trình duyệt) |
| `sw.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png` | Giúp cài như app và mở nhanh |
| `package.json`, `render.yaml` | Khai báo để Render chạy được |
| `start.bat`, `start.command` | Chỉ để chạy thử trên máy tính (không cần khi đưa lên web) |
| `.gitignore` | Cấu hình cho GitHub |

---

## 2. Cách hoạt động (đọc 1 phút)

- Máy chủ Node.js chạy trên **Render** (dịch vụ chạy web miễn phí). Giá thế giới là **giá giao ngay (spot)**, lấy cùng lúc từ 3 nguồn: Swissquote (ưu tiên, báo giá bid/ask thời gian thực), gold-api.com và Yahoo Finance (XAUUSD=X). Nếu một nguồn lệch xa hai nguồn còn lại (hơn 0,4%) thì bị loại. Biểu đồ nến lấy từ Yahoo Finance cũng theo giá spot (trước đây dùng hợp đồng tương lai GC=F, SI=F nên cao hơn spot vài đến vài chục USD).
- **Giá vàng trong nước** (khung "Giá vàng trong nước · trực tiếp") lấy từ API công khai của PNJ, cùng nguồn với trang giavang.pnj.com.vn: vàng miếng SJC 999.9, nhẫn trơn PNJ 999.9, nữ trang 24K. Máy chủ tải lại mỗi 60 giây khi có người dùng. Nếu máy chủ không lấy được, trình duyệt tự gọi thẳng PNJ để dự phòng. Nếu cả hai đều lỗi, trang báo lỗi rõ ràng chứ không hiện số cũ như số mới (dữ liệu quá 15 phút có cảnh báo "có thể đã cũ").
- **Nút chọn xem giá:** đầu khung chính có hai nút "Giá thế giới" và "Giá trong nước" (nhớ lựa chọn lần sau, hoặc mở thẳng bằng địa chỉ kèm `/#vn`). Mục trong nước có biểu đồ mua/bán theo từng loại vàng. Lịch sử biểu đồ do máy chủ ghi từ lúc khởi động nên sẽ trống lại khi máy chủ ngủ rồi dậy (gói miễn phí).
- **Vì sao không lấy thẳng từ SJC, DOJI, Bảo Tín Minh Châu:** trang SJC chặn truy cập tự động (Cloudflare, lỗi 403), API DOJI đã ngừng, API Bảo Tín Minh Châu cần khoá riêng, Phú Quý chặn kết nối. PNJ niêm yết cả giá vàng miếng SJC nên đây là nguồn trực tiếp ổn định nhất hiện có.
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
| Giá thế giới lệch so với Kitco, Investing.com, TradingView | Mở `https://TÊN-CỦA-BẠN.onrender.com/api/spot-debug` để thấy từng nguồn đang báo bao nhiêu và nguồn nào được chọn. Các sàn lệch nhau vài USD là bình thường vì mỗi nơi báo giá riêng |
| Khung "Giá vàng trong nước" báo lỗi hoặc không hiện | Mở `https://TÊN-CỦA-BẠN.onrender.com/api/vn-debug` để xem lý do và dữ liệu thô PNJ trả về. Nếu thấy HTTP 403 hoặc 503, PNJ đang chặn hoặc quá tải, đợi vài phút. Nếu báo "không đọc được dòng giá nào", PNJ đã đổi định dạng, cần chỉnh `vn.js` |
| Giá trong nước chênh vài trăm nghìn so với tiệm | PNJ cập nhật vài lần mỗi giờ, mỗi hãng niêm yết khác nhau chút ít. Bảng này lấy theo niêm yết của PNJ (khu vực TP.HCM) |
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
- Khung "Quy đổi từ giá thế giới" là giá thế giới đổi theo tỷ giá (1 lượng = 37,5 gam), chưa gồm thuế, phí, chênh lệch giá trong nước nên thấp hơn giá niêm yết SJC, PNJ. Muốn xem giá niêm yết thật, dùng khung "Giá vàng trong nước" bên trên. Bạc trong nước hiện chưa có nguồn công khai ổn định nên bạc chỉ hiện giá quy đổi.
- App dùng các nguồn dữ liệu miễn phí công khai, không đảm bảo hoạt động mãi mãi. API PNJ không có tài liệu chính thức nên có thể đổi bất cứ lúc nào. Nếu nguồn đổi hoặc chặn, cần cập nhật `server.js` hoặc `vn.js`.
- Muốn dùng tên miền riêng (ví dụ `giavang.tenban.com`): Render → dịch vụ → **Settings → Custom Domains**.


## 11. Cập nhật giá mỗi 1 giây và Chatbot AI (bản mới)

**Giá nhảy mỗi giây.** Máy chủ quét Webgia (Kitco) và Swissquote mỗi 1 giây, có giá mới là đẩy thẳng về trình duyệt qua kênh `/api/stream` (SSE). Gold-api và Yahoo chỉ là nguồn dự phòng, quét mỗi 5 giây. Muốn xem từng nguồn đang đổi giá bao lâu một lần, mở `/api/spot-debug` và đọc mục `nguon` (`doi_gia_cach_day_giay`, `so_lan_doi_gia`). Nếu Webgia đứng yên quá 30 giây trong khi Swissquote vẫn nhảy, máy chủ tự dùng Swissquote.

**Chatbot AI hỏi tự do.** Gõ câu hỏi bất kỳ vào ô chat rồi Gửi, AI trả lời dựa trên số liệu đang hiển thị (giá vàng/bạc, RSI, tín hiệu, giá PNJ/SJC, tỷ giá). Để bật:
1. Lấy khoá API tại console.anthropic.com.
2. Render > dịch vụ vang-bac-live > Environment > thêm biến `ANTHROPIC_API_KEY` = khoá của bạn, rồi Save (Render tự chạy lại).
3. Tuỳ chọn: `CHAT_MODEL` (mặc định `claude-haiku-5-5`, rẻ và nhanh), `CHAT_MAX_PER_HOUR` (mặc định 300 lượt/giờ toàn trang; mỗi người tối đa 8 câu/phút).
Chưa có khoá thì ô chat tự quay về trả lời theo từ khoá như cũ. Các nút nhanh (Cảnh báo, RSI, Lệnh ngày...) vẫn trả lời tức thì, không tốn lượt AI.
