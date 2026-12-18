local D = import "LrDialogs"
local state = _G.codexLightroom
if state and state.active then
    state.paused = not state.paused
    state.session = (import "LrUUID").generateUUID()
    D.message("Codex Lightroom Bridge", state.paused and "Đã tạm dừng nhận lệnh. Lệnh đang xử lý sẽ hoàn tất." or "Đã tiếp tục nhận lệnh cục bộ.", "info")
end
