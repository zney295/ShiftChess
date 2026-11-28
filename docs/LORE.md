# Cốt truyện & Bối cảnh ShiftChess

Tài liệu ngắn gọn quy định câu chuyện nền, giọng văn và cách gắn cốt truyện vào bàn cờ gỗ ShiftChess.

## 1. Câu chuyện ngắn (4 thẻ mở đầu)

Ở thị trấn **Valcourt** xưa có một xưởng mộc nổi tiếng với những bàn cờ gỗ thủ công. Người thợ cả **Aurel Maren** đã lắp một hệ bánh răng đồng ẩn ngay bên dưới mặt gỗ phong và gỗ óc chó: mỗi nước cờ đẩy bánh răng nhích một nấc, và cứ đủ **20 nước**, hai ô trên bàn lại tự động đổi chỗ cho nhau.

Ông rời xưởng, để lại bàn cờ vẫn đều đặn chạy ở **Thư viện** và ngoài **Công viên**. Người chơi bước vào bàn cờ, nhìn trước hai nước để biến nhịp đổi chỗ thành lợi thế.

## 2. Nguyên tắc ngôn ngữ (Đơn giản & Dễ hiểu)

- **Nói thẳng vào luật chơi**: Dùng từ ngữ quen thuộc hằng ngày (*"Đổi chỗ"*, *"Trượt ô"*, *"Đi cùng lúc"*, *"Báo trước 2 nước"*), tránh từ ngữ cầu kỳ hoặc văn phong sáo rỗng.
- **Mỗi câu một ý**: Giải thích luật dưới 25 chữ để người mới đọc lướt 3 giây là hiểu ngay cách chơi.
- ** Song ngữ tự nhiên**: Cả tiếng Việt (`vi`) và tiếng Anh (`en`) trong `src/copy.ts` đều ưu tiên sự mạch lạc, thân thiện.

## 3. Sự ăn khớp giữa Bàn cờ gỗ & Luật chơi

| Luật trong game | Cách thể hiện trực quan |
| --- | --- |
| **Chu kỳ 20 nước (10 lượt)** | 10 vạch gỗ/đất nung trên thanh HUD đầy dần theo từng lượt và bánh răng nhích nhẹ mỗi nước. |
| **Báo trước ở nước 18** | Hai ô sắp đổi hiện khung viền rõ chữ `A` / `B` kèm vòng cung nối trên mặt bàn gỗ trước 2 nước. |
| **Đổi Mã ↔ Tượng khi khác màu ô** | Ô gỗ sáng và ô gỗ tối là hai thế đứng khác nhau; Mã hoặc Tượng nhảy sang màu ô ngược sẽ tự đổi vai cho nhau. |
| **Đi cùng lúc ở nước 20** | Hai bên cùng chọn nước kín; nếu hai quân lao vào chung một ô hoặc cắt ngang đường nhau thì cả hai cùng văng khỏi bàn. |
