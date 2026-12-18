# Photoshop và Adobe Camera Raw trên Windows

Đặt `$cli` theo SKILL.md. Chạy từ thư mục dự án có quyền ghi. Mỗi lệnh tạo một thư mục mới để bản sao đầu vào, log và kết quả nằm ngoài thư mục skill. Dùng các tên chưa tồn tại nếu chỉ định `--out`.

```powershell
node $cli probe
node $cli test
node $cli test "D:\Anh\Thu.ARW"
node $cli render "D:\Anh\A.ARW" "D:\Anh\B.ARW" --xmp "D:\Anh\Tone.xmp" --out "D:\Anh\Xuat-01"
node $cli audit "D:\Anh\Ghep\retouch.psd"
```

* `probe` đọc trạng thái tại môi trường thực thi hiện tại. Sandbox có thể không thấy phiên Adobe trên desktop người dùng. Xác minh lại khi chạy tác vụ trên máy thật. Yêu cầu quyền chạy ứng dụng nếu môi trường cần. Không thay chính sách bảo mật.
* `test` tạo ảnh kiểm tra nếu không truyền tệp. Khi truyền một ảnh RAW ngoài DNG, script thử thông số của `scripts/Photoshop/test.xmp`. Dùng bản JPG trước và sau, log PSD mở lại có hai lớp và các trường trong readback.xml để kiểm tra. Kết quả trong Test-… có lớp tăng sáng thử. Không giao làm ảnh thành phẩm.
* `render` mở bản sao bằng Photoshop với hộp thoại tắt, đưa ảnh về JPG sRGB 8-bit và kiểm tra kích thước khi mở lại. Kết quả nằm trong Render-… Nếu thiếu yêu cầu chỉnh màu, dùng thiết lập máy ảnh hoặc công thức đã được chọn. Không tự lấy thông số test làm tông khách hàng. Với tông khác nhau, chia lượt theo XMP hoặc gọi từng ảnh. Mỗi lượt dùng tên gốc khác nhau.
* `audit` kiểm tra PSD nhiều lớp bằng cách mở bản sao, bật tắt lớp trên cùng, đọc kích thước và profile. Bản gốc không bị ghi lại.

## RAW và XMP

Bộ chạy hỗ trợ thử trực tiếp ARW, CR2, CR3, NEF, RAF, RW2, ORF hoặc DNG bằng Camera Raw trên máy. Tệp thực tế phải được phiên bản Camera Raw đó đọc được. Với ARW, nếu tìm thấy dnglab, chương trình tự chuyển bản sao sang DNG, rồi nhúng XMP nếu có. Nhánh này đã dùng dnglab 0.8.0 và kiểm tra bố cục IFD. Nếu không có dnglab, script thử mở RAW trực tiếp, đặt XMP bên cạnh bản sao rồi đối chiếu readback. Nếu cần dùng dnglab đã cài ở vị trí khác, trỏ `$env:CODEX_DNGLAB` đến dnglab.exe tin cậy trong phiên hiện tại.

Truyền `--xmp` để sử dụng công thức cụ thể. Sidecar bên cạnh ảnh gốc không được tự sao chép. Với DNG đã có thiết lập nhúng, bỏ `--xmp`. Dùng tệp XMP Camera Raw hợp lệ do người dùng cung cấp hoặc chuẩn bị một bản theo ảnh mẫu. Kiểm tra cả ánh sáng, màu da và vùng cháy sáng. Script tự so một số thông số toàn ảnh có trong XMP. Nếu danh sách xác minh rỗng, kiểm tra các trường liên quan trong XML trước khi nói đã áp công thức. XMP không thay thế bước kiểm tra hình.

## Phiên nền

Windows cần Node.js, PowerShell 7 và Photoshop đã sẵn sàng cho COM. Bộ chạy chọn tệp thực thi theo đăng ký Photoshop.Application. Có thể chỉ định `$env:CODEX_PS_EXE` hoặc `$env:CODEX_PWSH` cho tiến trình khi cần. Không trỏ sang ứng dụng không khớp đăng ký COM.

Mỗi job khởi chạy Photoshop trên desktop riêng, xác nhận PID, thời điểm tạo, tệp thực thi và desktop. Không dùng phiên Photoshop cá nhân, không giành tiêu điểm và không tắt tiến trình bằng cưỡng bức. Chia lô vừa đủ để mỗi lệnh hoàn tất trong 10 phút. Nếu hết thời gian, kiểm tra log ACR_* trước khi thử lại. Để kiểm tra phiên còn sót, đặt CODEX_ADOBE_JOB trong tiến trình đúng thư mục job, chọn đúng Photoshop.exe và dùng Session.ps1 -Action Check. Close chỉ dành cho phiên được xác nhận thuộc công việc đó, không còn tài liệu và không còn tác vụ đang xử lý.
