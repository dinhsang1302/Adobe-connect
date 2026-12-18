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

## Làm việc khi Photoshop đang mở

Khi người dùng muốn tiếp tục dùng Photoshop, thêm `--parallel` ngay cả khi chưa thấy tiến trình. Điều này cũng áp dụng nếu sandbox không thấy được phiên cá nhân. Dùng quyền chạy ứng dụng theo cơ chế của máy, không sửa quyền Windows. Nếu lệnh chạy trên máy thật thấy Photoshop đang mở, nó tự chuyển sang nhánh này.

```powershell
node $cli probe
node $cli test --parallel
node $cli render --parallel "D:\Anh\A.ARW" "D:\Anh\B.ARW" --xmp "D:\Anh\Tone.xmp" --out "D:\Anh\Xuat-02"
node $cli audit --parallel "D:\Anh\Ghep\retouch.psd"
```

* `render` và `test` cần PowerShell 7, sharp, After Effects có AfterFX.com và Camera Raw hỗ trợ tệp. Kiểm tra `afterEffectsConsole` và `afterEffectsRunning`. Giữ nguyên After Effects nếu đang được sử dụng. Khi phần mềm thiếu hoặc bận, vẫn có thể ghép PNG, JPG và tạo PSD từ ảnh đã chuyển đổi, hoặc kiểm tra cấu trúc PSD.
* Bộ chạy mở After Effects ở desktop ẩn với một mã phiên riêng. [Adobe mô tả cách After Effects đọc ảnh RAW và XMP](https://helpx.adobe.com/mena_en/after-effects/desktop/import-files/import-still-images/preparing-importing-still-images.html). Mỗi lượt nội bộ xử lý tối đa ba ảnh, đợi ghi xong từng khung PNG 8-bit và kiểm tra số lượng. Sau đó chương trình xuất JPG sRGB, ghi báo cáo `parallel.json`. So kết quả với ảnh mẫu, kiểm tra độ phân giải, màu và hướng ảnh trước khi giao. Tệp trung gian ở lại trong thư mục công việc.
* Với Sony ARW không được đọc trực tiếp, dùng dnglab 0.8.0 để chuyển bản sao sang DNG. Công cụ tự nhận đường dẫn `CODEX_DNGLAB`, bản Windows đã xác minh tại `$CODEX_HOME\tools\adobe-photo-retouch\dnglab-0.8.0\dnglab.exe`, thư mục cá nhân .local\bin hoặc PATH. Có thể đặt biến môi trường trỏ tới bản tin cậy cho riêng tiến trình. Tệp thực thi này không đi kèm bản ZIP.
* `test --parallel` xuất JPG trước và sau, tạo PSD hai lớp cục bộ rồi kiểm tra cấu trúc. `audit --parallel` đọc tiêu đề, kích thước, số lớp và phạm vi dữ liệu các kênh PSD. Cả hai đều không điều khiển Photoshop cá nhân. Nhánh này kiểm tra XMP đầu vào đã nhúng hoặc sao chép, không có XML đọc lại từ Photoshop. Đừng báo đã mở PSD trong Photoshop hoặc xác minh từng thông số cuối qua XML.
* Muốn chạy action, lệnh JSX dành cho Photoshop, mở lại PSD và bật tắt lớp thật, dùng nhánh Photoshop khi không có phiên cá nhân. Nếu cần làm việc ngay, hoàn thành các phần còn lại bằng nhánh song song và nêu chính xác phần chưa kiểm tra.

## RAW và XMP

Bộ chạy hỗ trợ thử trực tiếp ARW, CR2, CR3, NEF, RAF, RW2, ORF hoặc DNG bằng Camera Raw trên máy. Tệp thực tế phải được phiên bản Camera Raw đó đọc được. Với ARW, nếu tìm thấy dnglab, chương trình tự chuyển bản sao sang DNG, rồi nhúng XMP nếu có. Nhánh này đã dùng dnglab 0.8.0 và kiểm tra bố cục IFD. Nếu không có dnglab, script thử mở RAW trực tiếp, đặt XMP bên cạnh bản sao rồi đối chiếu readback. Nếu cần dùng dnglab đã cài ở vị trí khác, trỏ `$env:CODEX_DNGLAB` đến dnglab.exe tin cậy trong phiên hiện tại.

Truyền `--xmp` để sử dụng công thức cụ thể. Sidecar bên cạnh ảnh gốc không được tự sao chép. Với DNG đã có thiết lập nhúng, bỏ `--xmp`. Dùng tệp XMP Camera Raw hợp lệ do người dùng cung cấp hoặc chuẩn bị một bản theo ảnh mẫu. Kiểm tra cả ánh sáng, màu da và vùng cháy sáng. Script tự so một số thông số toàn ảnh có trong XMP. Nếu danh sách xác minh rỗng, kiểm tra các trường liên quan trong XML trước khi nói đã áp công thức. XMP không thay thế bước kiểm tra hình.

## Phiên Photoshop riêng khi ứng dụng đang tắt

Windows cần Node.js, PowerShell 7 và Photoshop đã sẵn sàng cho COM. Bộ chạy chọn tệp thực thi theo đăng ký Photoshop.Application. Có thể chỉ định `$env:CODEX_PS_EXE` hoặc `$env:CODEX_PWSH` cho tiến trình khi cần. Không trỏ sang ứng dụng không khớp đăng ký COM.

Mỗi job khởi chạy Photoshop trên desktop riêng, xác nhận PID, thời điểm tạo, tệp thực thi và desktop. Không dùng phiên Photoshop cá nhân, không giành tiêu điểm và không tắt tiến trình bằng cưỡng bức. Chia lô vừa đủ để mỗi lệnh hoàn tất trong 10 phút. Nếu hết thời gian, kiểm tra log ACR_* trước khi thử lại. Để kiểm tra phiên còn sót, đặt CODEX_ADOBE_JOB trong tiến trình đúng thư mục job, chọn đúng Photoshop.exe và dùng Session.ps1 -Action Check. Close chỉ dành cho phiên được xác nhận thuộc công việc đó, không còn tài liệu và không còn tác vụ đang xử lý.
