# Dựng và ghép chi tiết

Mở ảnh nguồn mới nhất và ảnh mẫu với công cụ xem ảnh. Xác định phần cần thay và các điểm cần giữ. Đo tọa độ trên ảnh đủ độ phân giải, gốc tại góc trái phía trên. Ảnh nền cho công cụ ghép phải là RGB 8-bit sRGB đúng chiều, không có alpha. Dùng bản làm việc nếu cần chuyển đổi.

```powershell
node $cli crop "D:\Anh\A.jpg" "D:\Anh\Vung-01" 1200 810 900 760
node $cli compose "D:\Anh\Vung-01\job.json" "D:\Anh\Ghep-01"
node $cli audit "D:\Anh\Ghep-01\retouch.psd"
```

1. `crop` nhận lần lượt ảnh, thư mục mới, trái, trên, rộng, cao. Nó tạo original.png và job.json. Chừa khoảng quanh mép ghép để thấy mốc nối. Ưu tiên dùng vùng cắt vừa đủ khi cần bảo vệ danh tính.
2. Đối với yêu cầu gen, xem original.png trước khi dùng công cụ ImageGen của phiên. Đưa vùng cắt làm ảnh đích đầu tiên và ảnh mẫu làm tham chiếu nếu có. Mô tả đúng vật liệu, hướng sáng, góc máy, phần cần giữ. Yêu cầu trả lại đúng bố cục và tỷ lệ. Mỗi ảnh cần căn riêng. Quyền sử dụng công cụ và khả năng gửi ảnh do môi trường cùng yêu cầu của người dùng quyết định. Bộ mã không chứa mô hình hay khóa AI.
3. So khớp kích thước, màu và hạt, căn vùng mới theo điểm mốc. Đặt kết quả đã căn vào aligned.png. Tạo mask.png xám, không có alpha, cùng kích thước. Trắng lấy lớp mới, đen giữ ảnh nền. Tạo mask theo biên thật, làm mềm phù hợp độ nét và che các chi tiết phải giữ. Với PNG có alpha sẵn, bỏ khóa mask nếu không dùng thêm mặt nạ. Điều chỉnh left và top nếu vùng thay đổi. Có thể thêm phần tử vào layers theo thứ tự dưới lên.
4. `compose` xuất retouch.psd, retouch.jpg và check.png vào thư mục mới. Dữ liệu alpha đã áp lên từng lớp riêng. Giữ bản mask ngoài để sửa tiếp. Nếu người dùng cần layer mask chỉnh sửa trực tiếp trong Photoshop, tạo thêm layer mask bằng Photoshop. Bộ ghi PSD hỗ trợ RGB 8-bit và giới hạn gần 2 GB.
5. JPG có thể được mã hóa lại toàn ảnh. Với ảnh JPEG nền tương thích, bộ ghép tự giữ các khối nén ngoài vùng sửa. Trường encoding cho biết nhánh đã dùng. Muốn từ chối mã hóa toàn ảnh, thêm `"requireLocalJpeg": true` vào cấp ngoài cùng của job.json. So sánh check.png với ảnh gốc, bao gồm ngoài vùng sửa, rồi kiểm tra JPG thực tế.

## Tiêu chí thị giác

- Cổ áo cần cân theo trục cổ và tư thế, độ rộng hai vạt hợp lý, đường may nối liền. Bảo vệ ghim, logo, chữ, phụ kiện và nếp vải tự nhiên.
- Tóc cần khớp hướng mẫu, độ phồng, chân tóc, thái dương và bóng trên trán. Tôn trọng phần tóc muốn giữ. Không dùng chung một mảng tóc cho nhiều tư thế.
- Da cần giữ khối và vân. Sửa cục bộ vùng đỏ trong lòng trắng, tránh mống mắt và điểm bắt sáng. Xem lại mọi người khi ảnh có nhiều khuôn mặt.
- Kiểm tra viền đôi quanh vai, kính, cánh tay và vật thể. Giữ độ bóng tự nhiên khi giảm phản chiếu. Không áp các ví dụ thành yêu cầu thay đổi ngoài phạm vi người dùng giao.
