---
name: adobe-photo-retouch
description: Chỉnh hình, sửa ảnh có sẵn, retouch và lọc ảnh trên Windows, từ một tấm đến cả bộ. Tự phân công subagent chỉnh màu RAW/ARW, JPG, làm da, tóc, cổ áo, xóa vật thừa, sửa viền, ghép mask và xuất PSD với Photoshop, Camera Raw, Lightroom Classic hoặc ImageGen. Cài, cập nhật và kiểm tra repo dinhsang1302/Adobe-connect khi nhận link kèm “cài cái này” hay yêu cầu tương đương.
---

# Adobe Photo Retouch

## Khi người dùng yêu cầu cài Adobe connect

Khi người dùng gửi [repo Adobe connect](https://github.com/dinhsang1302/Adobe-connect) kèm “cài cái này” hoặc yêu cầu tương đương, làm theo [quy trình cài đặt](references/install.md) rồi kiểm tra kết quả. Nếu vừa cài qua trình cài skill của Codex, hoàn tất bước kiểm tra tự động từ bản đã cài. Không lặp lại quy trình cài đặt trong các lượt chỉnh ảnh thông thường.

Dùng công cụ tại đường dẫn tuyệt đối của skill. Trong các ví dụ, đặt `$cli` bằng đường dẫn đầy đủ đến [scripts/adobe.cjs](scripts/adobe.cjs). Giữ thư mục làm việc tại dự án ảnh, không ghi đầu vào, log hay kết quả vào thư mục skill.

## Phân công khi xử lý ảnh

Giữ phiên chính và model người dùng đang chọn làm điều phối. Phiên chính hiểu yêu cầu, giao việc, kiểm tra và trả kết quả. Không đổi model chính, tốc độ, cấu hình Codex hay tạo phiên CLI khác. Nếu đang là subagent, chỉ thực hiện phần được giao, không tạo agent con.

Khi nhận việc chỉnh ảnh, kể cả một tấm trong chat mới, **hãy tự gọi subagent** theo [cách chọn model và giao việc](references/delegation.md). Không cần người dùng nhắc tên skill hoặc lặp yêu cầu phân công. Một ảnh chỉ cần một người thực hiện phù hợp. Nếu ảnh đính kèm hay công cụ chỉnh chỉ có ở phiên chính, giao phần kiểm tra độc lập khi có tệp để xem. Áp dụng quy trình này cả khi sửa tự động hóa Adobe.

Dùng `list_agent_models`, chạy `node $cli route` với các bước và model khả dụng, rồi dùng `spawn_agent` cho việc đã sẵn sàng. Đặt rõ `model`, `reasoning_effort` và `fork_turns="none"` khi công cụ hỗ trợ. Lệnh `route` chỉ lập kế hoạch. Kiểm tra kết quả gọi thực tế.

Tự làm trực tiếp khi chỉ cài đặt, dò kết nối, trả lời câu hỏi, khi người dùng yêu cầu làm một mình hoặc khi phiên thiếu công cụ phân công phù hợp. Tôn trọng lựa chọn model cụ thể của người dùng. Không tự gọi dịch vụ tính phí hay tạo ảnh thử để kiểm tra model.

## Kết nối khi cần

Khi bắt đầu công việc trên một máy, chạy `node $cli probe`. Nếu Node không có trong PATH, thử `$HOME\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe`. Bộ chạy tự tìm PowerShell 7, sharp của Codex, Photoshop đã đăng ký COM, Camera Raw, dnglab và plugin Lightroom. Kiểm tra riêng công cụ xem ảnh và ImageGen đang có trong phiên.

- Để kiểm tra thực sự, dùng `node $cli test` khi Photoshop đang tắt. Script tạo ảnh kiểm tra, tự mở phiên nền, chỉnh sáng trên layer, xuất JPG, mở lại PSD rồi đóng phiên. Dùng `node $cli test "đường-dẫn-ảnh.ARW"` để thử thêm Camera Raw. Phân biệt kết quả probe, xuất ảnh, xác minh XMP và trạng thái plugin.
- Nếu người dùng đang dùng Photoshop hoặc muốn mở Photoshop trong lúc xử lý, chủ động chọn `--parallel` cho `render`, `test` và `audit` theo [quy trình nền](references/photoshop.md). Khi thấy Photoshop đang mở, CLI tự chọn chế độ này. Camera Raw chạy qua After Effects trên desktop ẩn. Dùng `compose` cho JPG và PSD nhiều lớp. Giữ nguyên các phiên đang mở. Không yêu cầu đóng Photoshop chỉ để chỉnh RAW khi máy đủ điều kiện chạy song song.
- Phân biệt kiểm tra cấu trúc PSD với mở lại tệp trong Photoshop. Khi cần lệnh chỉ có trong Photoshop, dùng phiên Photoshop riêng lúc ứng dụng đang tắt. Nếu chưa thực hiện được, tiếp tục các bước độc lập và báo phần còn thiếu.
- Khi sửa vùng cụ thể, xem ảnh ở độ phân giải gốc. Dùng ImageGen cho chi tiết cần dựng lại rồi căn và ghép theo [retouch và mask](references/retouch.md). Không cần khởi động Adobe chỉ để ghép ảnh cục bộ. Dùng công cụ AI được phép trong phiên. Nếu thiếu công cụ, nêu rõ phần chưa thực hiện được.
- Chỉ dùng [Lightroom Classic](references/lightroom.md) khi cần làm việc với catalog. Nếu người dùng muốn xử lý RAW khi Lightroom đã thoát, dùng Camera Raw. Khi cần plugin mới, xác nhận quyền cài nếu người dùng chưa cho phép.

## Giao ảnh

Dùng đúng bản mới nhất tại đường dẫn được giao. Nếu ảnh đã được chia thư mục, xác định tên tệp trong phạm vi bộ ảnh và kiểm tra trùng tên. Giữ nguyên ảnh gốc. Với yêu cầu ghi đè, sao lưu, so mã băm nguồn trước khi ghi và mở lại sau khi ghi. Xác định riêng JPG, PSD và các bản xem trước cần cập nhật.

Đối chiếu ảnh tổng thể, vùng sửa ở 100–200%, kích thước, màu, logo, nét mặt và phần được yêu cầu giữ nguyên. Với ảnh nhóm, kiểm tra từng người. Chỉ báo hoàn tất những bước đã kiểm tra, kèm liên kết thư mục hoặc tệp theo yêu cầu.
