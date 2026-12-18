local D = import "LrDialogs"
local state = _G.codexLightroom
local text = "Chưa chạy"
if state and state.active then
    text = state.paused and "Đang tạm dừng" or "Đang kết nối cục bộ"
    text = text .. "\nSố lệnh đã xử lý trong phiên này   " .. state.count
    if state.fault then text = text .. "\n" .. state.fault end
    text = text .. "\n\n" .. (require "Link")
end
D.message("Codex Lightroom Bridge", text, "info")
