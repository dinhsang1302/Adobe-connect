# Giao việc theo model trong Codex

Chỉ phiên chính phân công. Nếu người dùng chọn Astra, chính Astra điều phối. Nếu chọn Sol 6.2, Sol 6.2 điều phối. Không cần đoán tên model chính khi ứng dụng không hiển thị. Ưu tiên chỉ dẫn cụ thể của người dùng về model, chi phí và phạm vi công việc.

## Chọn theo từng bước

Trong phiên có công cụ chỉ định model cho subagent, lấy danh sách bằng `list_agent_models` hoặc công cụ tương đương. Chỉ truyền các ID thực sự có trong phiên và phù hợp yêu cầu. Gom các bước cần làm vào một lần lập kế hoạch. Ví dụ khi cả Terra và Sol đều có sẵn

```powershell
node $cli route review raw retouch review --models 'gpt-6.1-terra,gpt-6.2-sol'
```

| Bước | Công việc | Ưu tiên |
| --- | --- | --- |
| `review` | Lọc ảnh, xem độ nét, ánh sáng, lỗi tóc, viền, logo, so sánh trước và sau | Terra 6.1 Medium |
| `raw` | Cắt, xoay, chỉnh sáng hoặc màu một ảnh JPG hay RAW, XMP, xuất cả lô theo công thức | Terra 6.1 Medium |
| `retouch` | Retouch da, sửa tóc, cổ áo, xóa vật thừa, tính tọa độ, tạo mask, ghép và kiểm tra chi tiết | Sol 6.2 High |
| `script` | Sửa script, xử lý lỗi kết nối và tự động hóa Adobe | Sol 6.2 Medium |
| `rescue` | Một lỗi khó vẫn còn sau khi Sol đã thử các cách khắc phục khác nhau | Astra 6.3 High khi được phép |

Thiếu Terra thì ưu tiên Sol 6.2. Sol 6.1 là phương án dự phòng cho Sol 6.2. Dùng `--models none` khi không có model con khả dụng. Nếu phiên chính đã là Astra, tự xử lý lỗi khó và bỏ cờ `--allow-astra`. Chỉ thêm `--allow-astra` cho `rescue` khi người dùng cho phép dùng thêm Astra. Không dùng Astra làm subagent dự phòng cho các bước khác.

Khi người dùng yêu cầu tiết kiệm, thêm `--economy` để giới hạn subagent ở Medium và gom việc cùng model. Không kết hợp với `--allow-astra`. Nếu người dùng yêu cầu không gọi subagent, phiên chính tự làm.

## Thực thi và kiểm tra

1. Với `executor: subagent`, gọi `spawn_agent` bằng đúng `model`, `reasoning_effort`, `fork_turns` của bước đó, kèm tên tác vụ và yêu cầu độc lập. Nếu công cụ không có tùy chọn chia sẻ lịch sử, dùng ngữ cảnh riêng khi có thể. Nếu thiếu mức suy luận, chọn mức hỗ trợ gần nhất không cao hơn. Với `executor: current`, không xác định được model khả dụng hoặc không chỉ định được model, phiên chính tự làm. Nếu gọi thất bại, loại lựa chọn không dùng được và lập lại kế hoạch cho riêng bước còn thiếu. Không báo đã phân công khi mới lập kế hoạch.
2. Gửi đường dẫn tuyệt đối của skill và ảnh liên quan, các chi tiết cần giữ nguyên, vùng cần sửa, thư mục xuất riêng và tiêu chí kiểm tra. Dặn subagent chỉ làm phần được giao, không tạo thêm agent, có người cùng làm nên không hoàn tác hay sửa kết quả của nhau. Không gửi cả lịch sử. Nếu ảnh tham chiếu hoặc ImageGen chỉ có ở phiên chính, giữ phần đó ở phiên chính. Mọi tác vụ phải nằm trong quyền đã được cấp.
3. Mỗi mã `worker` trong kế hoạch tương ứng một subagent. Lưu ID thực sau lần gọi đầu, dùng lại qua `followup_task` khi mã lặp. Ở ví dụ trên, một Terra lọc ảnh, xử lý RAW và quay lại kiểm tra sau khi Sol sửa xong. Gom ảnh cùng yêu cầu, không tạo một agent cho mỗi ảnh. Có thể chạy song song các phần độc lập. Phiên chính giữ `maxConcurrentAdobeJobs` bằng 1, chỉ giao một bên điều khiển Adobe hoặc hàng đợi Lightroom tại một thời điểm. Không cho hai bên ghi cùng tệp. Chờ kết quả của bước trước khi bước sau cần tệp đó. Cờ `--parallel` của Camera Raw độc lập với phân công subagent.
4. Yêu cầu trả danh sách tệp, kết quả kiểm tra và lỗi còn lại. Chờ hoàn tất, đối chiếu số lượng, xem vùng khó và xử lý lỗi cụ thể trước khi giao. Chỉ phiên chính chốt ghi đè khi người dùng đã yêu cầu, theo quy tắc giao ảnh trong SKILL.md. Không tự gọi lại cả lô khi chỉ một vài ảnh lỗi.
