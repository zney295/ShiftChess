# ShiftChess · Daylight Cartoon Studio

Thị trấn Valcourt có hai bàn cờ cơ khí của Aurel Maren. Giữ màu nền dịu để quân cờ, tín hiệu SHIFT và điều khiển nổi lên ngay khi nhìn vào. Ở sảnh, lời mời vào ván nằm cạnh bàn 3D và ví dụ SHIFT nằm ngay bên dưới.

## Nhận diện

Nền sảnh chuyển nhẹ từ trắng lam sang màu trời. Thẻ trắng dùng viền 1,5 px và bóng lam mềm. Màn chơi dùng Slate-Sky cho Park và màu đá ấm cho Library. Bốn ô bo tròn trên biểu tượng ứng dụng mang màu Swap, Slide, Double và Clash.

| Token | Giá trị | Vai trò |
| --- | --- | --- |
| `--background` / `--sky-depth` | `#EDF3FA` / `#DCE7F5` | Nền cửa sổ và thanh hệ thống |
| `--panel` / `--raised` / `--hover` | `#FFFFFF` / `#F4F7FC` / `#E8F0FA` | Thẻ, trường nhập và trạng thái rê chuột |
| `--line` / `--line-strong` | `#C8D5E8` / `#9AACC4` | Viền và đường phân cách |
| `--text` / `--muted` | `#14213D` / `#425475` | Chữ chính và thông tin phụ |
| `--accent` / `--accent-light` / `--accent-ink` | `#F97316` / `#FF9F1C` / `#A83708` | Bắt đầu, Swap và cặp A |
| `--action-top` / `--action-mid` / `--action-bottom` | `#FFBE3B` / `#FF7B14` / `#E85D04` | Dải cam nắng của nút chính |
| `--slide` / `--slide-light` / `--slide-ink` | `#0D9488` / `#14B8A6` / `#0C645C` | Slide, nước hợp lệ và ghép trận |
| `--double` / `--double-light` / `--shift-b` | `#6D28D9` / `#7C3AED` / `#5B21B6` | Đổi kép, cặp B, bot và đi cùng lúc |
| `--danger` / `--danger-text` | `#E11D48` / `#BE123C` | Chiếu tướng, Clash, nhận thua và thông báo lỗi |
| `--focus` | `#2563EB` | Vòng focus cho bàn phím và tay cầm |
| `--board-light` / ô tối Park / ô tối Library | `#E1CFAC` / `#759B8E` / `#658F8D` | Màu ô đồng bộ ở bàn 2D và 3D |

- Bricolage Grotesque ExtraBold dành cho tiêu đề, tên chế độ và banner, với khoảng ký tự `-0.02em` và chiều cao dòng tiếng Việt tối thiểu `1.16`. Nunito dành cho HUD, điều khiển và nội dung. Đồng hồ, Elo, mã phòng và tọa độ dùng monospace. Hai font được đóng gói Latin và tiếng Việt với giấy phép OFL. [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) · [Nunito](https://github.com/google/fonts/blob/main/ofl/nunito/METADATA.pb)
- Trên thẻ trắng, chữ chính đạt 15,97:1 và chữ phụ 7,62:1. Chữ nâu đậm `#2C1809` đạt tối thiểu 4,83:1 trên dải cam ở trạng thái mặc định. Nút ghép nhanh dùng chữ trắng trên nền ngọc đậm. Icon điều khiển dùng hình đơn giản, nét tròn 2,2 và kích thước hiển thị 20 px.
- Nút và trường nhập dùng kích thước chạm tối thiểu `2.75rem`. Ô cờ chia đều theo cạnh bàn. Bảng tọa độ cung cấp nút và danh sách có kích thước chạm đầy đủ khi bàn nhỏ.
- Nút phụ có mặt trắng và đế lam xám cao 3 px. Nút chính có mép sáng, đế cam đậm cao 4 px và lún 2 px khi nhấn. Tab SHIFT dùng chấm cam, ngọc hoặc tím theo luật, với đế 3 px khi được chọn. Thẻ chọn chế độ có viền nhấn và đế 4 px. Bàn phím và tay cầm hiển thị viền cobalt 2 px với khoảng cách 2 px.
- Dùng ký hiệu và văn bản cùng màu trạng thái. Cặp SHIFT có chữ A hoặc B, chiếu tướng có nhãn trong lượt đi, nước kín đã chốt có dấu ✓.

## Luồng chơi

| Màn hình | Nội dung và hành động |
| --- | --- |
| Màn chính | Cho thấy đặc trưng SHIFT, bàn 3D và nút Bắt đầu ở vùng đầu tiên. Cẩm nang, truyện và cài đặt nằm trên thanh đầu trang. Các tab Swap, Slide và Đi cùng lúc mở ví dụ tương ứng theo yêu cầu của người chơi. |
| Chọn chế độ | Chọn luật SHIFT cho ván cùng máy hoặc đấu bot và đọc mô tả ngay cạnh lựa chọn. Hai người cùng máy mở thẳng phần xác nhận luật. Đấu bot cho chọn độ khó và màu quân. Chơi online đi tiếp tới thiết lập kết nối. |
| Online | Dùng tên hiển thị chung. Trình bày ghép nhanh và phòng riêng thành hai nhóm. Mã phòng phục vụ cả tham gia và xem trận. Địa chỉ máy chủ là mục có thể mở rộng. Máy chủ xác định luật ván online. |
| Phòng chờ | Đặt trạng thái kết nối, mã phòng, người chơi và hành động sẵn sàng ở cùng một khu vực. Nút rời phòng đưa về thiết lập online. |
| Xác nhận luật | Cho đọc biến thể, thời điểm SHIFT, địa điểm và quy tắc đồng hồ trước khi bàn nhận nước đi. Nếu trình duyệt hỗ trợ, chờ mở toàn màn hình xong mới bắt đầu. Hiện trạng thái chờ khi phía online đã xác nhận. |
| Ván cờ | Chế độ tập trung đưa lượt đi và SHIFT lên thanh gọn, nhường phần lớn khung hình cho bàn cờ. Nút thanh bên đổi giữa bố cục tập trung và đầy đủ. Lịch sử nước đi luôn mở được từ thanh công cụ. |
| Kết quả | Cho biết bên thắng hoặc hòa và Elo khi ván có tính điểm. Người chơi có thể xem lại thế cờ, mở lại kết quả, đấu lại hoặc về sảnh. |
| Cẩm nang và truyện | Dùng video, ảnh và ví dụ trong các tab. Trình đọc chương mở theo yêu cầu. Khi truy cập từ một ván, người chơi có thể đọc và trở lại bàn cờ. |

HUD giữ tên lượt, 10 viên năng lượng có gờ sáng trên một hàng, số nước còn lại và chữ cặp ô khi đã công bố. Viên năng lượng nảy theo nhịp trong giai đoạn báo trước và SHIFT. Đồng hồ và huy hiệu chênh lệch quân nằm trong thẻ chân dung. Khi chọn nước cùng lúc, hai bên thấy trạng thái khóa. Trong ván cùng máy, nút chuyển ghế hiện sau khi Trắng chốt nước.

## Co giãn theo khung nhìn

- Dùng Grid, Flexbox và kích thước theo nội dung. Màn chính giới hạn bề rộng ở `88rem`, ván cờ ở `101rem`. Bàn 3D lấy tỷ lệ từ khung bàn thực tế do `ResizeObserver` báo.
- Từ `44rem` trở xuống, nút Bắt đầu chiếm hàng đầu ở sảnh. Thử SHIFT và Cách chơi chia đều hàng dưới. Nội dung thiết lập và Cẩm nang xếp thành một cột. Ở màn hình dọc, đưa lượt đi và SHIFT lên đầu, tiếp theo là ghế trên, bàn và ghế dưới.
- Ở màn hình ngang thấp, chế độ tập trung dùng biểu tượng SHIFT cạnh số nước còn lại. Camera 3D lấy 64 ô làm khung chính để phóng to bàn. Bàn DOM giữ tỷ lệ 1:1 theo cạnh ngắn hơn của khung.
- Điện thoại ưu tiên chế độ tập trung và góc 3D cao hơn. Khi cầm dọc, thanh công cụ nằm dưới bàn với vùng chạm ít nhất 48 px. Ở khung ngang thấp, hai thẻ người chơi nằm cạnh bàn để tăng chiều cao vùng chơi. Nút Đi mở bảng tọa độ, Cài đặt nằm trong Menu.
- Dùng `100dvh` và chừa `env(safe-area-inset-*)` cho màn hình và hộp thoại. Để danh sách, cài đặt dài và nội dung đọc cuộn trong vùng của chúng.
- Tùy chọn **Cỡ giao diện** trong Đồ họa tăng cỡ gốc lên 112,5% và được lưu trên thiết bị. Nhãn dài gói dòng, điều khiển đủ chỗ cho cả hai ngôn ngữ.

## Điều khiển và focus

- Chuột và cảm ứng chọn hoặc kéo quân trực tiếp. `Tab` đi giữa các điều khiển. Trong lưới bàn, dùng phím mũi tên để chọn ô và Enter hoặc Space để chọn quân hay đích.
- Trên bàn 3D, thao tác chạm xác nhận khi nhấc ngón tay. Bàn chỉ nới nhẹ vùng chạm ở rìa ô trống nếu chỉ có một đích hợp lệ sát điểm chạm.
- Lần vào màn đầu tiên, đặt focus tại điều khiển có ích cho luồng hiện tại. Vòng hiển thị khi người chơi dùng bàn phím hoặc tay cầm. Với các tab, giữ một điểm dừng Tab và cho phép mũi tên, Home và End đổi tab.
- Hộp thoại mở theo tầng bằng `DialogStack`. Hộp trên cùng nhận thao tác. Đóng Cài đặt từ Menu đưa focus về nút Cài đặt trong Menu. Thoát từ Cẩm nang đưa focus về màn đã mở nó.
- Tay cầm theo sơ đồ chuẩn dùng D-pad hoặc cần trái để đi theo hướng, A để chọn, B để quay lại và LB/RB để chuyển giữa các điều khiển. Trái/phải thay đổi giá trị danh sách và thanh trượt. Tên và mã phòng dùng bàn phím hoặc cơ chế nhập liệu của thiết bị.
- Trong ván, Esc mở Menu, H mở lịch sử, G mở bảng tọa độ, F chuyển toàn màn hình, M bật hoặc tắt tiếng và ? mở hướng dẫn.

## Phản hồi và dữ liệu

- Cập nhật HUD khi trạng thái ván, lựa chọn, kết nối hoặc ngôn ngữ thay đổi. Các đồng hồ dùng deadline để tính thời gian hiển thị giữa các sự kiện.
- Giữ thông báo ngắn cạnh bàn khi hết giờ tự đi, đổi ô, mất kết nối hoặc chuyển sang 2D. Với trạng thái cần quyết định ngay, ưu tiên văn bản rõ và nút tiếp theo.
- Bàn 3D ở sảnh có nút dừng/phát. Dừng phần trình diễn khi mở hộp thoại hoặc rời sảnh. Với `prefers-reduced-motion`, giữ tư thế xem tĩnh và dùng phản hồi SHIFT bằng chữ, hình dạng và trạng thái ô.
- Khi WebGL mất, chuyển sang bàn DOM và giữ cách chọn ô bằng chuột, cảm ứng, bàn phím và tay cầm.
- Văn bản giao diện song ngữ đặt trong `src/copy.ts`, nội dung truyện đặt trong `src/story-data.ts`. Bảng màu và các điểm gãy nằm trong `src/style.css`. Dùng trạng thái và khóa dịch để điều khiển bố cục.

## Hình ảnh, chuyển động và âm thanh

- Quân Trắng dùng sứ ngà `#F5EBD4`, nhấn đồng `#CF8734` và đế `#74624C`. Quân Đen dùng xanh đá phiến `#394868`, nhấn bạc `#D0DCF0` và đế `#222C42`. Bàn 2D dùng chung bảng màu. Sáu dáng Staunton tăng dần từ Tốt 0,78 đến Vua 1,48 đơn vị. Từ góc cao, phân biệt đầu tròn của Tốt, vành miệng tháp của Xe, sống bờm của Mã, chóp cầu và rãnh chéo của Tượng, sáu hạt trên vương miện Hậu và chữ thập của Vua.
- Thân sứ satin dùng `MeshPhysicalMaterial` với độ kim loại 0,065. Quân Trắng có độ nhám 0,50 và lớp phủ 0,14, quân Đen có độ nhám 0,44 và lớp phủ 0,22. Chi tiết kim loại có độ nhám 0,32 và độ kim loại 0,42. Bản đồ phản xạ studio giữ cường độ 0,80. Đèn chính và đèn hộp phía trên dịu hơn, đèn bán cầu nâng vùng tối và đèn viền trắng lam bắt mép từ phía sau. Bóng tiếp xúc rộng 0,67 ô và có alpha tối đa 0,58. Park dùng cỏ xanh ấm và tháp nghiêng. Library dùng kệ sách, đèn đồng và khung bàn nâu.
- Khi ăn quân hoặc Clash, tư thế va chạm dừng 45 ms rồi đến vòng xung kích, sao và khói. Viền chiếu tướng có trạng thái tĩnh khi giảm chuyển động. Tùy chọn Rung màn hình điều khiển riêng camera.
- Web Audio tổng hợp nhạc và hiệu ứng tại chỗ. Ba bản phối marimba, dây gảy và bộ gõ nhẹ dùng chung nhịp và hòa âm, nên khi có SHIFT hoặc chiếu tướng, nhạc tăng nhịp gõ mà vẫn tiếp tục đúng ô nhịp. Tiếng đặt quân thay đổi theo trọng lượng và chất bàn. Bus Master đi qua limiter. Bus Effects phát tiếng quân và giao diện. Bus Ambient trộn nhạc và âm cảnh rồi hạ âm lượng khi có hiệu ứng quan trọng.
- `node scripts/capture-clash-3d.mjs` xuất ảnh bàn, ảnh luật, biểu tượng, ảnh chia sẻ và ba sơ đồ PNG cho thanh Luật SHIFT. `node scripts/render-intro-video.mjs` dựng lại trailer với sáu mốc chung cho video và Cẩm nang.

## Tiêu chí kiểm tra

| Trường hợp | Hành vi cần quan sát |
| --- | --- |
| 320×480 và 390×844 dọc | Bắt đầu và cài đặt tiếp cận được. Thử SHIFT và Cách chơi nằm cùng hàng. Trong ván thấy cả hai ghế, bàn, SHIFT và công cụ. |
| 667×375 ngang | Bàn và SHIFT cùng nằm trong khung. Hộp tọa độ và nút xác nhận nước đi dùng được. |
| 1280×720, 1440×900 và 2560×1080 | Footer hồ sơ nằm trong khung sảnh. Bàn cờ giữ tỷ lệ, có khoảng cách với HUD. |
| Bàn phím và tay cầm | Focus thấy được, đi nước từ lưới, đổi tab, mở hộp thoại con rồi trở về đúng điều khiển. |
| Tiếng Việt, tiếng Anh và cỡ Lớn | Nhãn qua được mỗi luồng. Khu vực đọc và thiết lập cuộn được khi cần. |
| Giảm chuyển động và WebGL mất | Bản xem tĩnh mở được. Có đường vào ván và đi nước trên bàn DOM. |
