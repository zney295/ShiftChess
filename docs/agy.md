# Đầu việc cho AGY

Mở AGY ở thư mục repo. Dùng từng đầu việc bên dưới và xem diff trước khi tiếp tục. Chạy `npm run build` sau mỗi thay đổi.

| Đầu việc | Tệp | Tiêu chí nghiệm thu |
|---|---|---|
| Cảnh và vật liệu | `src/models.ts` | Công viên có đá, cây và ghế. Thư viện có bàn gỗ, đèn, cửa sổ và kệ sách. Quân dễ phân biệt ở cả hai cảnh và hai phía. |
| Luật SHIFT | `src/rules.ts` | Ô giữ nguyên từ lúc báo đến lúc đổi. Kiểm tra khi ô trống, bị tốt/vua chiếm, cú đổi mở đường chiếu, và xe bị dời khỏi ô nhập thành. |
| Quân cờ và bàn tay | `src/models.ts`, `src/stage.ts` | Tay đi vào từ đúng phía, giữ quân qua cú gạt và rút ra sau khi đặt quân. Sáu loại quân dễ nhận ra từ tầm thấp. |
| Âm thanh | `src/audio.ts` | Nghe được sự khác nhau giữa tiếng quân chạm đá và chạm gỗ, âm báo SHIFT tách khỏi tiếng đi quân, nút tắt tiếng áp dụng cả ambience. |
| Camera và hiệu ứng | `src/stage.ts`, `src/main.ts` | Cả Trắng và Đen tự đổi góc nhìn sau lượt. Khi chọn mã, camera theo cung nhảy. Kiểm tra ăn quân và Đổi kép ở hai phía. |
| Token màu | `src/style.css` | Khai báo đủ token trong bảng màu của [LORE.md](LORE.md#bảng-màu-chính-thức) ở `:root`, thay hex lặp bằng `var(--…)`. Giao diện không đổi về thị giác, trừ cặp SHIFT B chuyển sang `--moon`. |
| Prologue | `src/template.ts`, `src/main.ts`, `src/copy.ts`, `src/style.css` | 4 thẻ chữ nguyên văn trong LORE.md §4, có vi/en, chỉ hiện lần đầu (`prologueSeen`), bỏ qua được bằng Esc/Enter/click, có link "Truyền thuyết" để mở lại. Playwright vẫn qua mà không cần sửa luồng test (tự đặt cờ đã xem trong test hoặc bỏ qua khi `navigator.webdriver`). |
| Flavor briefing và kết quả | `src/main.ts` (`drawBriefing`), `src/copy.ts` | Một dòng flavor theo map và tên truyện của SHIFT; câu kết ngẫu nhiên ở màn kết quả. Vừa màn 320×480. Giữ các key và `aria-valuetext` cũ. |
| Splash Nhịp Kép | `src/main.ts`, `src/style.css` | Banner "NHỊP KÉP / DOUBLE BEAT" khi vào lượt đồng thời, va chạm dùng `--oxblood`. Tôn trọng chế độ giảm chuyển động. |
| Âm thanh đồng hồ | `src/audio.ts` | Tiếng tích mỗi nước, tiếng bánh răng ăn khớp khi báo trước, chuông đồng khi SHIFT. Âm lượng theo slider hiệu ứng. |
| Cảnh 3D theo truyện | `src/models.ts`, `src/stage.ts` | Thư viện: ánh trăng xanh từ trái, đèn vàng bên phải, tủ đồng hồ đứng. Công viên: tháp đồng hồ ở hậu cảnh. Đồ họa thấp không giảm FPS. |

Đọc [LORE.md](LORE.md) trước khi viết lời thoại hoặc đổi màu. Mọi chuỗi mới phải có cả vi và en.

Ví dụ rà soát luật ở chế độ chỉ đọc:

```sh
agy --sandbox --mode plan -p "Review src/rules.ts for invalid SHIFT positions and turn sequencing. Do not modify files. Give reproducible board states for any findings."
```
