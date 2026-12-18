# Lightroom Classic

Plugin Lua dùng hàng đợi tệp cục bộ. Lightroom Classic phải đang chạy với đúng catalog. Có thể thu nhỏ. Khi Lightroom đã thoát và mục tiêu là xử lý RAW, đi theo nhánh Camera Raw. Không tự mở giao diện Lightroom khi được yêu cầu chạy nền.

```powershell
node $cli probe
node $cli lr status
node $cli lr check
node $cli lr --help
```

Trạng thái linked cho biết 6 tệp Lua và liên kết tới hàng đợi có trên máy. Chỉ kết luận đã kết nối khi nhận được phản hồi status thật. Lệnh check đọc thêm danh sách chọn, preset và thông số một ảnh nếu có. Không đưa mã phiên hay tên catalog vào báo cáo công khai.

Khi chủ máy đã cho phép cài plugin và chưa có bản nào, dùng `node $cli setup-lightroom`. Bộ cài chuẩn bị hàng đợi tại %LOCALAPPDATA%\CodexAdobePhoto\Lightroom\.runtime và plugin tại %APPDATA%\Adobe\Lightroom\Modules\CodexLightroom.lrplugin. Lệnh không ghi đè bản có sẵn. Nếu plugin đã tồn tại nhưng khác phiên bản, kiểm tra bản hiện tại trước khi đề xuất thay đổi. Không sao chép Link.lua hoặc hàng đợi giữa các máy. Người có quyền ghi vào hàng đợi có thể gửi lệnh nên giữ thư mục này riêng tư. Sau khi plugin được Lightroom nạp, kiểm tra status.

Dùng --catalog và --uuid hoặc --file để chọn đúng ảnh. --selected gửi toàn bộ vùng chọn. Phải kiểm tra trước khi ghi. Các ví dụ ghi sau chỉ dành cho bản thử đã được cho phép. adjust đặt giá trị tuyệt đối. Lấy lại giá trị bằng inspect trước và sau, xem file xuất và kiểm tra complete, count, errors.

```powershell
node $cli lr inspect --catalog "D:\Thu\Thu.lrcat" --file "D:\Thu\Mau.ARW"
node $cli lr adjust --catalog "D:\Thu\Thu.lrcat" --file "D:\Thu\Mau.ARW" --set Exposure2012=0.25
node $cli lr export --catalog "D:\Thu\Thu.lrcat" --file "D:\Thu\Mau.ARW" --format JPEG --out "D:\Thu\Xuat-01"
```

Nếu lệnh được nhận nhưng chưa trả kết quả, kiểm tra tệp theo mã lệnh trong outbox trước khi gửi lại. Với PSD nhiều lớp ghép chi tiết, sử dụng nhánh compose và audit.
