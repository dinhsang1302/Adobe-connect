# Adobe connect

Khi người dùng đưa link `https://github.com/dinhsang1302/Adobe-connect` hoặc thư mục này và yêu cầu “cài cái này”, “cài repo này”, “cài skill này” hay cách nói tương đương, đích cài là skill Windows [adobe-photo-retouch](adobe-photo-retouch/SKILL.md). Thực hiện việc cài đặt và kiểm tra trong phạm vi người dùng cho phép.

1. Đọc [quy trình cài và kiểm tra](adobe-photo-retouch/references/install.md). Với link repo, tự lấy bản từ nhánh mặc định bằng quyền GitHub hiện có. Chỉ cần thư mục `adobe-photo-retouch` và bộ chạy `Cai-skill.cmd`. Nếu trình cài Codex đã chép skill, tiếp tục ngay từ bản đã chép.
2. Dùng `.\Cai-skill.cmd --auto` khi có bộ chạy hoặc `node .\scripts\install.cjs --auto` từ thư mục skill. Chọn `--offline` nếu phạm vi chỉ gồm cài tệp và kiểm tra ghép ảnh. Tôn trọng quyền chạy ứng dụng trên máy.
3. Đọc kết quả thật, báo riêng phần sẵn sàng, phần chưa kiểm tra và lỗi cần người dùng xử lý. Giữ nguyên phiên Adobe đang mở, ảnh cá nhân, quyền máy và thông tin đăng nhập.

Trình cài thêm [quy tắc cho chat mới](adobe-photo-retouch/references/photo-requests.md) vào tệp hướng dẫn chung đang có hiệu lực của tài khoản Codex. Nêu rõ thay đổi này khi cài. Nếu phạm vi chỉ cho phép chép skill hoặc người dùng muốn giữ nguyên hướng dẫn chung, dùng `node .\adobe-photo-retouch\scripts\install.cjs --offline --skip-chat-rules`. Không đưa nội dung hướng dẫn cá nhân lên repo.

Chỉ thực hiện thủ tục này khi có yêu cầu cài đặt hoặc nâng cấp. Khi người dùng chỉ hỏi tính năng hay yêu cầu chỉnh mã, làm theo yêu cầu cụ thể đó.
