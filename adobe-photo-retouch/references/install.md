# Cài Adobe connect trên Windows

## Nhận link từ người dùng

“Cài cái này” kèm link `https://github.com/dinhsang1302/Adobe-connect` là yêu cầu cài skill `adobe-photo-retouch` cho tài khoản hiện tại, có kiểm tra sau khi cài. Tự thực hiện các bước trong phạm vi được phép. Dùng thư mục tạm mới, không ghi vào dự án đang làm của người dùng. Nếu đã có bản tải từ link, dùng bản đó để cài.

- Dùng phiên GitHub đã đăng nhập có quyền đọc repo. Có thể lấy bản mặc định bằng `gh repo clone dinhsang1302/Adobe-connect <thư-mục-mới> -- --depth 1` hoặc `git clone --depth 1 https://github.com/dinhsang1302/Adobe-connect.git <thư-mục-mới>`. Nếu GitHub CLI thiếu quyền, thử quyền Git đã có. Nếu cả hai không có quyền, dùng ZIP người dùng đã cung cấp hoặc hướng dẫn đăng nhập GitHub trên máy. Giữ thông tin xác thực ngoài chat.
- Nếu dùng trình `skill-installer` với máy mới, chạy `install-skill-from-github.py --repo dinhsang1302/Adobe-connect --ref codex/adobe-connect --path adobe-photo-retouch` bằng Python. Link gốc cần bổ sung đường dẫn bên trong repo. Dùng tên nhánh mặc định thực tế nếu nhánh đó đã đổi. Tiếp tục bằng lệnh kiểm tra từ thư mục skill đã chép. Nếu đã cài bản cũ, lấy mã từ repo để nâng cấp.
- Nếu không có quyền cài plugin hoặc chạy Adobe, chọn `--offline` và hoàn thành phần cài skill, thử ghép. Khi cần quyền hệ thống, dùng cơ chế cấp quyền của môi trường. Giữ nguyên cấu hình bảo mật, tài khoản, giấy phép và phiên cá nhân.

## Cài và kiểm tra trong một lượt

Tại thư mục gốc của repo hoặc ZIP đã giải nén, dùng `.\Cai-skill.cmd --auto`. Cờ này bỏ qua menu tương tác. Không chạy lại bộ cài nếu lượt này đã có báo cáo. Nếu chỉ có thư mục skill, vào thư mục chứa SKILL.md, kiểm tra các script và chạy tương đương bằng PowerShell.

```powershell
$node = Join-Path $HOME '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
if (!(Test-Path -LiteralPath $node)) { $node = (Get-Command node.exe -ErrorAction Stop).Source }
& $node .\scripts\install.cjs --auto
```

Thư mục đích là `$env:CODEX_HOME\skills\adobe-photo-retouch` nếu đã đặt CODEX_HOME, mặc định là `$HOME\.codex\skills\adobe-photo-retouch`. Chạy lại cùng bản sẽ xác minh. Bản 1.0.0, 1.1.0, 1.2.0 hoặc 1.3.0 chưa sửa được chuyển sang thư mục sao lưu riêng trước khi cập nhật. Nếu gặp khác biệt, kiểm tra và giữ các thay đổi cục bộ.

## Tự nhận yêu cầu ở chat mới

Khi cài, nêu rõ cả `--auto` và `--offline` đều thêm [quy tắc chỉnh ảnh](photo-requests.md) vào hướng dẫn chung của Codex để dùng cho các dự án. Khi chỉ được phép chép skill hoặc người dùng không muốn sửa hướng dẫn chung, thêm `--skip-chat-rules` vào lệnh Node ở trên. Chỉ chép thư mục skill sẽ không thêm quy tắc.

Xem dòng `Adobe connect chat rules`. Trạng thái `added` là đã thêm, `present` là đã có. Tệp đích là `AGENTS.override.md` nếu có nội dung, còn lại là `AGENTS.md` trong Codex home. Giữ các hướng dẫn đã có, kể cả khi khối có chỉnh sửa riêng hoặc báo `opted-out`. Nếu cần tắt, thay đúng đoạn từ `<!-- adobe-connect:begin -->` đến `<!-- adobe-connect:end -->` bằng `<!-- adobe-connect:off -->`. Tôn trọng lựa chọn đó khi nâng cấp.

## Đọc kết quả

- `routing` kiểm tra quy tắc phân công bằng danh sách model mẫu cục bộ. Không gọi subagent khi cài đặt. Từng phiên Codex sẽ tự kiểm tra model và quyền phân công khi bắt đầu làm ảnh.
- Kiểm tra mã thoát, phiên bản và báo cáo JSON. Cả hai chế độ dò ứng dụng và kiểm tra JPG, PSD hai lớp từ mẫu tổng hợp nếu có sharp. Đọc `composite`, `errors` và `results.json` tại đường dẫn `folder`. Kiểm tra công cụ xem ảnh, ImageGen trong phiên Codex hiện tại. Không dùng credit để thử.
- `--auto` thử Photoshop trên desktop riêng khi đủ điều kiện và Photoshop đang tắt. Khi Photoshop đang mở, trình cài giữ phiên đó và thử ảnh mẫu qua After Effects nếu ứng dụng sẵn sàng. Xem `parallelTest`. Phân biệt `photoshopTest` với kiểm tra ghép cục bộ. Camera Raw được dò phiên bản. Chỉ kiểm tra mở RAW khi có ảnh thử đã được cho phép theo [quy trình RAW](photoshop.md).
- Nếu có Lightroom Classic tương thích, `--auto` cài plugin cá nhân còn thiếu và giữ nguyên plugin hiện có. Chỉ gửi lệnh đọc trạng thái khi Lightroom đang mở và plugin đã liên kết. `linked` chưa xác nhận Lightroom phản hồi. Không mở Lightroom hay ghi catalog khi cài. Xem [hướng dẫn Lightroom](lightroom.md) nếu cần.
- Xử lý lỗi đường dẫn, thiếu bộ chạy hoặc lỗi quyền bằng công cụ có sẵn được phép. Nếu cần cài thêm phần mềm ngoài gói, đăng nhập, phát sinh phí hoặc thay cấu hình máy, nêu đúng bước cần người dùng quyết định. Chỉ chạy lại phần cần kiểm tra.
- Báo ngắn gọn tình trạng từng phần. Skill dùng được từ lượt kế tiếp sau khi Codex nhận diện. Nếu chưa thấy, mở phiên mới hoặc khởi động lại Codex. Khi người dùng muốn chỉnh ảnh ngay, có thể đọc SKILL.md từ thư mục vừa cài.
