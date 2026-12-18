# Adobe connect

Skill `$adobe-photo-retouch` giúp Codex trên Windows tìm Photoshop, Camera Raw và Lightroom Classic, xử lý ảnh RAW, ghép vùng retouch và xuất JPG, PSD nhiều lớp. Bạn có thể giao việc bằng tiếng Việt ngay trong Codex.

## Cài trên máy khác

1. Đăng nhập tài khoản GitHub có quyền xem kho này. Vào [bản phát hành mới nhất](https://github.com/dinhsang1302/Adobe-connect/releases/latest) và tải **Adobe-connect-Windows.zip** trong mục **Assets**.
2. Giải nén toàn bộ, mở thư mục **Adobe-connect** và chạy **Cai-skill.cmd** bằng tài khoản Windows đang dùng Codex.
3. Nếu có tùy chọn Lightroom Classic, nhấn **K** để bỏ qua hoặc **C** để cài thêm plugin quản lý catalog. Bạn có thể cài plugin sau.
4. Mở cuộc trò chuyện Codex mới. Nếu chưa thấy skill, khởi động lại Codex. Thử gửi yêu cầu sau.

> $adobe-photo-retouch Kiểm tra kết nối trên máy này. Chỉ dò công cụ và báo phần nào sẵn sàng, giữ nguyên các ứng dụng đang mở.

Để kiểm tra xuất ảnh thật, lưu công việc và thoát Photoshop trước khi gửi yêu cầu này.

> $adobe-photo-retouch Chạy thử Photoshop nền bằng ảnh kiểm tra có sẵn, xác minh JPG, mở lại PSD kiểm tra các lớp rồi báo kết quả.

## Giao một bộ ảnh

Mở thư mục dự án trong Codex, đính kèm ảnh mẫu nếu cần và nói rõ những vùng phải giữ nguyên. Ví dụ

> $adobe-photo-retouch Chỉnh thử một ảnh ARW trong thư mục này theo màu mẫu. Giữ đúng màu đồng phục và nền, da sáng tự nhiên, giữ khối và chi tiết vùng sáng. Chạy nền, lưu JPG vào thư mục mới, giữ nguyên ảnh gốc.

> $adobe-photo-retouch Dùng ImageGen chỉnh riêng cổ áo cho cân, giữ logo và nếp vải tự nhiên. Ghép bằng mask lên đúng ảnh gốc, xuất JPG và PSD có lớp cổ áo riêng. Soi lại ở 100%.

## Điều kiện hoạt động

| Công việc | Cần có trên từng máy |
| --- | --- |
| Dò ứng dụng | Codex trên Windows, Node.js 18 trở lên, PowerShell 7. Ưu tiên bộ chạy đi kèm Codex. |
| Mở RAW và xuất JPG hàng loạt | Photoshop đã đăng nhập, có đăng ký COM và Camera Raw hỗ trợ máy ảnh. Tùy chọn dnglab cho ARW. Bộ chạy tạo phiên Photoshop nền trên desktop riêng và dừng nếu Photoshop cá nhân đang mở. Lightroom có thể đóng. |
| Ghép ảnh và xuất PSD | Thư viện sharp tương thích với Node.js. Vùng ghép là lớp có độ trong suốt. Có thể kiểm tra lại PSD bằng Photoshop. |
| Tạo chi tiết bằng AI | Phiên Codex trên máy đó cần có công cụ ImageGen và quyền sử dụng. Bạn cũng có thể dùng ảnh ghép PNG có sẵn. |
| Đọc hoặc chỉnh catalog | Lightroom Classic đang mở đúng catalog, plugin đã nạp và lệnh status trả lời. Cài thêm plugin bằng yêu cầu `$adobe-photo-retouch Cài plugin Lightroom Classic trên máy này rồi kiểm tra trạng thái`. |

## Cài thủ công và kiểm tra

Trong PowerShell tại thư mục vừa giải nén, nếu đã có Node trên PATH, chạy

```powershell
node .\adobe-photo-retouch\scripts\install.cjs
```

Bộ cài kiểm tra SHA-256 của các tệp trong manifest rồi đặt skill ở `%CODEX_HOME%\skills\adobe-photo-retouch` hoặc `%USERPROFILE%\.codex\skills\adobe-photo-retouch`. Chạy lại cùng bản sẽ xác minh các tệp. Khi gặp phiên bản khác, bộ cài dừng để giữ nguyên các chỉnh sửa trên máy. Không cần quyền quản trị cho thư mục cá nhân.

Gói chỉ chứa mã và tài liệu hướng dẫn. Từng máy dùng tài khoản, giấy phép và công cụ của máy đó. Kiểm tra kết quả `probe` trước khi làm việc. Muốn xác nhận từng tính năng, chạy thử với bản sao và kiểm tra ảnh xuất.

Xem [hướng dẫn cho Codex](adobe-photo-retouch/SKILL.md), [Photoshop và Camera Raw](adobe-photo-retouch/references/photoshop.md), [Lightroom Classic](adobe-photo-retouch/references/lightroom.md) và [ghép ảnh](adobe-photo-retouch/references/retouch.md).

