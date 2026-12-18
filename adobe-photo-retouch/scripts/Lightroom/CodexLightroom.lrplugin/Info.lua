return {
    LrSdkVersion = 14.0,
    LrSdkMinimumVersion = 12.0,
    LrToolkitIdentifier = "local.codex.lightroom.bridge",
    LrPluginName = "Codex Lightroom Bridge",
    VERSION = { major = 1, minor = 0, revision = 0, build = 1 },
    LrForceInitPlugin = true,
    LrInitPlugin = "Startup.lua",
    LrShutdownPlugin = "Shutdown.lua",
    LrExportMenuItems = {
        { title = "Codex Lightroom • Trạng thái kết nối", file = "Status.lua" },
        { title = "Codex Lightroom • Tạm dừng / Tiếp tục", file = "Pause.lua" }
    }
}
