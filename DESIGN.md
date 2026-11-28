# Thiết kế giao diện ShiftChess

Phong cách: **Kem Ấm & Gỗ Thủ Công (Warm Cream & Crafted Wood)**.
- **Bàn cờ**: Luôn là bàn cờ gỗ thật (ô sáng gỗ phong `#f2e1c4`, ô tối gỗ óc chó mật ong `#86593b`, viền gỗ trầm `#634028`) có đường vân gỗ rõ ràng trên cả bàn 3D, bàn 2D và bàn mô phỏng.
- **Giao diện game**: Tông nền kem ấm (`#f7f1e5` / `#fcf9f2`) phủ họa tiết vân gỗ SVG mảnh nhẹ, phân tách khối rõ ràng bằng đường viền gỗ (`#d2bfa3` / `#ad906b`) và gờ nổi vật lý nhẹ — tuyệt đối không dùng hiệu ứng neon, bóng mờ lòe loẹt hay chồng chéo nhiều huy hiệu rối mắt.
- **Ngôn ngữ**: Ngắn gọn, đời thường, đọc hiểu ngay lần đầu.

## Bảng màu chính thức

| Token | Hex | Vai trò |
| --- | --- | --- |
| `--cream-bg` | `#ebe0ce` | Nền tổng thể & ánh sáng phòng |
| `--cream-panel` | `#f7f1e5` | Mặt bảng chính phủ vân gỗ nhẹ |
| `--cream-card` | `#fcf9f2` | Khối nội dung nổi, nút phụ, thẻ chế độ |
| `--cream-well` | `#ebe0cc` | Khối nền chìm cho thanh chọn tab, hồ sơ Elo, ô mã phòng |
| `--wood-light` / `--wood-dark` | `#f2e1c4` / `#86593b` | Hai màu ô gỗ sáng/tối trên mọi bàn cờ |
| `--wood-frame` | `#634028` | Khung viền bàn cờ gỗ |
| `--ink` / `--ink-muted` | `#231a13` / `#635141` | Chữ chính nâu đen sắc nét & chữ phụ nâu ấm |
| `--accent` / `--accent-lip` | `#c6532c` / `#8c3416` | Nút hành động chính (đỏ đất nung ấm), cặp SHIFT A |
| `--sage` | `#287356` | Điểm Elo, trạng thái kết nối, trượt ô / cặp SHIFT B |
| `--crimson` | `#be3a3a` | Báo chiếu tướng, lượt Đi cùng lúc, va chạm loại đôi |

## Phân khối bố cục rõ ràng (Unslopped Layout)

1. **Màn hình chính (`#start-screen`)** chia làm **3 khối tách biệt** bằng đường kẻ gỗ:
   - *Khối 1 — Tiêu đề*: Biểu tượng bàn cờ gỗ, tên `ShiftChess`, 1 câu mô tả ngắn và nút mở `Câu chuyện`.
   - *Khối 2 — Bàn gỗ minh họa (`#shift-showcase`)*: Bàn cờ gỗ 6×3 chạy hình động 3 luật (`Đổi chỗ`, `Trượt ô`, `Đi cùng lúc`), 1 câu giải thích dễ hiểu và thanh chuyển 3 tab gọn gàng.
   - *Khối 3 — Hành động & Hồ sơ*: Nút lớn `Bắt đầu`, hàng đôi `Cách chơi` / `Cài đặt`, và dải điểm Elo lưu trên máy.
2. **Màn chọn chế độ (`#mode-screen`)**: Thanh tiêu đề kem vân gỗ phía trên và 3 thẻ chế độ độc lập (`Hai người 1 máy`, `Đấu với máy`, `Chơi trực tuyến`) kèm hình bàn cờ gỗ minh họa.
3. **Thanh HUD trong ván (`#play-screen`)**: 3 cụm gọn ở mép trên (Lượt đi bên trái · Thanh 10 vạch tiến độ SHIFT ở giữa · Nút công cụ bên phải), cộng huy hiệu hiệu ứng nổi (`#fx-callout`) khi ăn quân, chiếu tướng, báo SHIFT hoặc va chạm.

## Âm nhạc & Hiệu ứng

- **Nhạc nền thủ tục (`src/music.ts`)**: Bộ phát nhạc Web Audio tự tổng hợp tiếng đàn gỗ marimba, bass gảy pizzicato và hợp âm phím ấm, tự chuyển mượt giữa 3 trạng thái: *Sảnh chờ*, *Đang tính cờ*, và *Cao trào sắp SHIFT / Đi cùng lúc*.
- **Hiệu ứng thị giác & âm thanh (`src/stage.ts`, `src/audio.ts`)**: Quân cờ nảy nhẹ khi chọn, vệt sáng khi bay, độ nhún khi đáp xuống mặt gỗ, sóng xung kích kép & mảnh gỗ bay khi ăn quân hoặc va chạm, và tiếng gõ gỗ đổi cao độ tự nhiên.
