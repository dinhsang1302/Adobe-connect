# Adobe connect

## Cài bằng một câu trong Codex

Sao chép nguyên dòng dưới đây vào Codex trên máy Windows mới.

```text
Cài cái này https://github.com/dinhsang1302/Adobe-connect
```

Codex sẽ lấy phiên bản trên nhánh mặc định, cài skill `adobe-photo-retouch` vào tài khoản hiện tại và kiểm tra bằng ảnh mẫu tự tạo. Có thể dùng “cài repo này” hoặc “cài skill này” cùng link. Nếu máy yêu cầu đăng nhập hoặc cấp quyền, thực hiện bước đó trên máy.

**Dành cho Codex khi nhận yêu cầu cài repo này** — Đọc [AGENTS.md](AGENTS.md) và [quy trình cài](adobe-photo-retouch/references/install.md). Tự lấy mã từ repo, chạy `.\Cai-skill.cmd --auto` trên Windows nếu được phép, kiểm tra báo cáo và xử lý các bước còn thiếu. Nếu dùng `skill-installer`, chọn `--repo dinhsang1302/Adobe-connect --ref codex/adobe-connect --path adobe-photo-retouch`, rồi thực hiện bước kiểm tra trong thư mục đã cài. Chỉ dùng một đường cài cho mỗi lượt.

Chế độ tự động cài thêm plugin cá nhân khi tìm thấy Lightroom Classic phù hợp và chưa có plugin. Photoshop chạy thử trên desktop riêng khi không có phiên đang mở. Tác vụ kiểm tra dùng ảnh tổng hợp, giữ nguyên catalog và không gọi AI. Dùng `--offline` nếu chỉ cần cài skill và thử ghép cục bộ.

## Chỉnh ảnh trong chat mới

Mở chat Codex mới, đính kèm ảnh hoặc chỉ đường dẫn và nói như bình thường. Ví dụ

> Tấm này chỉnh cho da sáng tự nhiên, sửa tóc bên trái, giữ logo và xuất một bản JPG mới.

Khi nhận việc chỉnh ảnh có sẵn, kể cả một tấm, Codex được hướng dẫn tự dùng Adobe connect và giao phần thực hiện cho subagent. Quy tắc này không áp dụng cho câu hỏi, viết prompt hoặc tạo ảnh mới từ đầu.

Trình cài thêm [một đoạn hướng dẫn dành cho ảnh](adobe-photo-retouch/references/photo-requests.md) vào [hướng dẫn chung của Codex](https://learn.chatgpt.com/docs/agent-configuration/agents-md), thường là `%USERPROFILE%\.codex\AGENTS.md`. Nếu `AGENTS.override.md` đang có hiệu lực, trình cài dùng tệp đó. Trình cài sao lưu tệp có sẵn cạnh bản gốc trước khi thêm và tránh chèn trùng. Nếu chỉ chép thư mục skill, hãy chạy bộ cài để có quy tắc này. Xem [cách bỏ qua hoặc tắt quy tắc](adobe-photo-retouch/references/install.md).

## Chọn model một lần, giao việc theo từng bước

Model anh chọn trong Codex nhận yêu cầu, điều phối và kiểm tra kết quả. Anh chọn Astra thì Astra điều phối. Anh chọn Sol 6.2 thì Sol 6.2 điều phối. Skill yêu cầu Codex tự gọi [subagent](https://learn.chatgpt.com/docs/agent-configuration/subagents) theo từng việc.

| Công việc | Model ưu tiên cho subagent |
| --- | --- |
| Lọc ảnh, rà lỗi, chỉnh RAW, xuất ảnh hàng loạt | Terra 6.1 Medium |
| Retouch tóc, da, cổ áo, ghép bằng mask | Sol 6.2 High |
| Sửa script và kết nối Adobe | Sol 6.2 Medium |

Ví dụ, sau khi chọn Sol 6.2, anh có thể gửi

> Lọc bộ RAW này, chỉnh màu theo ảnh mẫu rồi sửa tóc cho các ảnh chân dung đã chọn. Kiểm tra viền ở 100%. Xuất sang thư mục mới.

Codex gom việc cho cùng một subagent khi phù hợp. Mỗi subagent dùng thêm token. Anh có thể nói “ưu tiên tiết kiệm” để giới hạn subagent ở Medium hoặc “chỉ dùng phiên chính”. Skill chỉ gọi thêm Astra khi anh cho phép, chẳng hạn “cho phép dùng thêm Astra khi Sol gặp lỗi khó”. Nếu máy thiếu model hoặc tính năng phân công, skill chọn phương án dự phòng trong [hướng dẫn phân công](adobe-photo-retouch/references/delegation.md). Cài đặt và kiểm tra kết nối đơn giản không cần gọi subagent.

## Anh vẫn có thể làm việc trong Photoshop

Khi thấy Photoshop đang chạy, Adobe connect tự chuyển sang Camera Raw trong After Effects trên desktop ẩn. Có thể nói trước “Anh sẽ dùng Photoshop, cứ xử lý nền” để Codex chọn `--parallel` ngay từ đầu. Chế độ này xuất JPG, hỗ trợ ghép ảnh thành PSD nhiều lớp và kiểm tra cấu trúc PSD. Photoshop của người dùng vẫn giữ các tài liệu đang mở.

Máy cần After Effects, Camera Raw và sharp để xuất RAW song song. Một số máy ảnh Sony cần thêm dnglab. Xem [cách chạy và kiểm tra](adobe-photo-retouch/references/photoshop.md). Các thao tác riêng của Photoshop như chạy action hoặc mở lại PSD để bật tắt lớp cần phiên Photoshop riêng khi ứng dụng cá nhân đã đóng.

## Chức năng

Skill `$adobe-photo-retouch` giúp Codex trên Windows tìm Photoshop, Camera Raw và Lightroom Classic, xử lý ảnh RAW, ghép vùng retouch và xuất JPG, PSD nhiều lớp. Bạn có thể giao việc bằng tiếng Việt ngay trong Codex.

## Cài thủ công bằng tệp ZIP

1. Đăng nhập tài khoản GitHub có quyền xem kho này. Vào [bản phát hành mới nhất](https://github.com/dinhsang1302/Adobe-connect/releases/latest) và tải **Adobe-connect-Windows.zip** trong mục **Assets**.
2. Giải nén toàn bộ, mở thư mục **Adobe-connect** và chạy **Cai-skill.cmd** bằng tài khoản Windows đang dùng Codex.
3. Nếu có tùy chọn Lightroom Classic, nhấn **K** để bỏ qua hoặc **C** để cài thêm plugin quản lý catalog. Bạn có thể cài plugin sau.
4. Mở cuộc trò chuyện Codex mới. Nếu chưa thấy skill, khởi động lại Codex. Thử gửi yêu cầu sau.

> $adobe-photo-retouch Kiểm tra kết nối trên máy này. Chỉ dò công cụ và báo phần nào sẵn sàng, giữ nguyên các ứng dụng đang mở.

Để kiểm tra xuất ảnh thật, lưu công việc và thoát Photoshop trước khi gửi yêu cầu này.

> $adobe-photo-retouch Chạy thử Photoshop nền bằng ảnh kiểm tra có sẵn, xác minh JPG, mở lại PSD kiểm tra các lớp rồi báo kết quả.

## Giao một bộ ảnh

Mở thư mục dự án trong Codex, đính kèm ảnh mẫu nếu cần và nói rõ những vùng phải giữ nguyên. Ví dụ

> Chỉnh thử một ảnh ARW trong thư mục này theo màu mẫu. Giữ đúng màu đồng phục và nền, da sáng tự nhiên, giữ khối và chi tiết vùng sáng. Chạy nền, lưu JPG vào thư mục mới, giữ nguyên ảnh gốc.

> Dùng ImageGen chỉnh riêng cổ áo cho cân, giữ logo và nếp vải tự nhiên. Ghép bằng mask lên đúng ảnh gốc, xuất JPG và PSD có lớp cổ áo riêng. Soi lại ở 100%.

## Điều kiện hoạt động

| Công việc | Cần có trên từng máy |
| --- | --- |
| Dò ứng dụng | Codex trên Windows, Node.js 18 trở lên, PowerShell 7. Ưu tiên bộ chạy đi kèm Codex. |
| Mở RAW và xuất JPG hàng loạt | Camera Raw hỗ trợ máy ảnh. Dùng Photoshop đã đăng nhập có COM khi ứng dụng đang tắt. Khi Photoshop đang mở, chọn After Effects chạy nền. Lightroom có thể đóng. |
| Ghép ảnh và xuất PSD | Thư viện sharp tương thích với Node.js. Vùng ghép là lớp có độ trong suốt. Có thể kiểm tra lại PSD bằng Photoshop. |
| Tạo chi tiết bằng AI | Phiên Codex trên máy đó cần có công cụ ImageGen và quyền sử dụng. Bạn cũng có thể dùng ảnh ghép PNG có sẵn. |
| Đọc hoặc chỉnh catalog | Lightroom Classic đang mở đúng catalog, plugin đã nạp và lệnh status trả lời. Cài thêm plugin bằng yêu cầu `$adobe-photo-retouch Cài plugin Lightroom Classic trên máy này rồi kiểm tra trạng thái`. |

## Kiểm tra bằng dòng lệnh

Trong PowerShell tại thư mục vừa giải nén, nếu đã có Node trên PATH, chạy

```powershell
node .\adobe-photo-retouch\scripts\install.cjs --auto
```

Bộ cài kiểm tra SHA-256 của các tệp trong manifest rồi đặt skill ở `%CODEX_HOME%\skills\adobe-photo-retouch` hoặc `%USERPROFILE%\.codex\skills\adobe-photo-retouch`. Chạy lại cùng bản sẽ xác minh các tệp. Chế độ `--auto` và `--offline` sao lưu bản 1.0.0, 1.1.0, 1.2.0 hoặc 1.3.0 nguyên vẹn trước khi nâng cấp. Nếu phát hiện tệp đã sửa, bộ cài dừng và giữ bản trên máy. Không cần quyền quản trị cho thư mục cá nhân.

Gói chỉ chứa mã và tài liệu hướng dẫn. Từng máy dùng tài khoản, giấy phép và công cụ của máy đó. Kiểm tra kết quả `probe` trước khi làm việc. Muốn xác nhận từng tính năng, chạy thử với bản sao và kiểm tra ảnh xuất.

Xem [hướng dẫn cho Codex](adobe-photo-retouch/SKILL.md), [Photoshop và Camera Raw](adobe-photo-retouch/references/photoshop.md), [Lightroom Classic](adobe-photo-retouch/references/lightroom.md) và [ghép ảnh](adobe-photo-retouch/references/retouch.md).

