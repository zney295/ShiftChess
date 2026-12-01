# ShiftChess tại GitHub Game Off 2026

Hạn nộp là **04:37 ngày 02/12/2026 theo giờ Việt Nam**. Hồ sơ gồm mã nguồn trên GitHub công khai và bản chơi đã gửi vào jam trên itch.io. Biểu mẫu yêu cầu ghi rõ cách dùng AI. [Thể lệ Game Off 2026](https://itch.io/jam/game-off-2026) · [FAQ của ban tổ chức](https://itch.io/jam/game-off-2026/topic/7290154/frequently-asked-questions-faq)

## Sáu hạng mục chấm

| Hạng mục | Trải nghiệm trong ShiftChess |
| --- | --- |
| Tổng thể | Nút **Thử SHIFT** vào thẳng một thử thách hai nước, có thử lại và chuyển sang ván đầy đủ. Giao diện Việt/Anh, chế độ bàn cờ tập trung và bàn 2D dự phòng giúp người chơi mở game bằng thiết bị sẵn có. |
| Gameplay | Trong thử thách, chặn Xe Đen bằng lượt đi cùng lúc, rồi dùng Tượng vừa biến hình để bắt Hậu. Các ván đầy đủ có bot ba mức, hai người cùng máy và nhiều kiểu SHIFT. |
| Đồ họa | Công viên Valcourt và xưởng của Aurel Maren có mô hình 3D cách điệu. Vòng A/B chỉ vị trí SHIFT, còn va chạm và biến hình có hiệu ứng riêng. |
| Âm thanh | Khi bước vào thử thách, tiếng lên dây cót báo SHIFT. Tiếng chốt nước, va chạm, biến hình và bắt quân giúp nhận ra từng kết quả. Nhạc nền chuyển nhịp theo ván và có chỉnh âm lượng riêng. |
| Sáng tạo | Người chơi chọn nước đồng thời trong nhịp Swap. Hai đường đi có thể va nhau, còn Mã/Tượng đổi loại nếu sang ô khác màu. Cả hai luật đều có tác dụng chiến thuật trong thử thách. |
| Thể hiện chủ đề | Bàn cờ của nghệ nhân đồng hồ đổi vị trí quân ngay trong ván. Muốn bắt Hậu ở thử thách, người chơi phải tận dụng đường đi mới của quân sau khi đổi ô. |

## Gói HTML5

Trên Windows, chạy trong thư mục dự án.

```powershell
npm.cmd ci
.\scripts\package-itch.ps1
```

Tệp `output/game-off/ShiftChess-Game-Off-2026.zip` có `index.html` ở thư mục gốc. Trên itch.io, chọn dự án HTML và đánh dấu ZIP là bản chạy trong trình duyệt. Chọn chế độ mở rộng toàn màn hình và hỗ trợ điện thoại. Thử nút **Try SHIFT** và kiểm tra tiếng trước khi gửi trang dự án vào jam. [Hướng dẫn upload HTML5 của itch.io](https://itch.io/docs/creators/html5)

Gói mặc định có Thử SHIFT, đấu bot và hai người cùng máy. Nếu có máy chủ WebSocket công khai, cấu hình `VITE_SERVER_URL` trước khi đóng gói để hiện Online. Xem [hướng dẫn backend](backend.md) về origin được phép. Ảnh bìa xem trước nằm ở `public/social-preview.jpg` và trailer ở `public/media/shiftchess-intro.webm`.

## Mô tả trang itch.io

**Short description**

Play chess on Aurel Maren’s clockwork board, where marked squares trade pieces and a knight can become a bishop.

**Game description**

Aurel Maren built a chessboard for Valcourt with a habit of rearranging its pieces. When the gears wind up, marked squares swap or slide. On a Swap turn, both sides lock a move at once. If two pieces collide, both can be knocked off the board.

Start with **Try SHIFT**. Head off an incoming rook and use the piece your knight becomes to take the black queen. The challenge takes two moves and has no timer.

Play a full match against one of three computer difficulty levels or share the board with a friend. Tap a piece and its destination, or drag it. Keyboard players can use the arrow keys and Enter on the board, or press **G** to move by coordinate. The game supports English and Vietnamese and can fall back to a flat board.

Made for GitHub Game Off 2026, themed **SHIFT**. [Source code](https://github.com/zney295/ShiftChess)

## Ghi công và khai báo AI

Game sử dụng Three.js và chess.js. Gói HTML5 kèm giấy phép của hai thư viện và các phông chữ. Mô hình bàn cờ, hiệu ứng và âm thanh trong ván được tạo bằng mã nguồn. [Three.js](https://github.com/mrdoob/three.js) · [chess.js](https://github.com/jhlywa/chess.js)

Phần khai báo có thể xác nhận từ công việc này. “OpenAI Codex assisted with implementation, UI iteration, and automated testing. The in-game music and sound effects are synthesized in code with Web Audio.” Bổ sung vào biểu mẫu các công cụ đã dùng cho tranh minh họa hoặc tài sản được tạo ngoài phần công việc này nếu có.
