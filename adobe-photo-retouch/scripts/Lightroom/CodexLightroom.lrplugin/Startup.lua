local Tasks = import "LrTasks"
local Files = import "LrFileUtils"
local Path = import "LrPathUtils"
local Date = import "LrDate"
local UUID = import "LrUUID"
local localRoot = require "Link"
local inbox = Path.child(localRoot, "inbox")
local archive = Path.child(localRoot, "archive")
local outbox = Path.child(localRoot, "outbox")

-- A new session invalidates old requests on reload or on a switch of catalogs.
local run = { active = true, paused = false, session = UUID.generateUUID(), count = 0 }
if _G.codexLightroom then _G.codexLightroom.active = false end
_G.codexLightroom = run

local function respond(fileName, data)
    -- Lightroom on Windows can read Unicode paths via its SDK, but io.open
    -- may require an ASCII directory. Publish the completed response atomically.
    local temp = Path.child(_PLUGIN.path, "reply-" .. UUID.generateUUID() .. ".tmp")
    local h, err = io.open(temp, "wb")
    if not h then error(tostring(err)) end
    local ok, why = h:write(data)
    h:close()
    if not ok then error(tostring(why)) end
    local moved, reason = Files.move(temp, Path.child(outbox, fileName))
    if not moved then error("Could not publish response. " .. tostring(reason)) end
end

local function nextRequest()
    if not Files.exists(inbox) then return end
    local file, id
    for path in Files.directoryEntries(inbox) do
        local name = Path.leafName(path)
        local key = name:match("^([0-9a-f]+)%.job$")
        if key and #key == 32 then file, id = path, key; break end
    end
    if not file then return end
    local job = Path.child(archive, id .. ".claimed")
    if not Files.move(file, job) then return end
    local api = require "Actions"
    local ok, result = Tasks.pcall(function()
        local payload = Files.readFile(job)
        if not payload or #payload > 524288 then error("Invalid request size") end
        if not run.active then error("Session closed") end
        local args = api.parse(payload)
        local now = Date.timeToPosixDate(Date.currentTime())
        local expires = tonumber(args.expires)
        if not expires or now > expires or expires > now + 121 then error("Expired request") end
        return api.execute(args, run)
    end)
    local reply
    if ok then reply = {ok = true, result = result, id = id}
    else reply = {ok = false, message = tostring(result), id = id} end
    respond(id .. ".json", api.json(reply))
    run.count = run.count + 1
    run.fault = nil
    return true
end

Tasks.startAsyncTask(function()
    while run.active and _G.codexLightroom == run do
        local ok, busy = Tasks.pcall(nextRequest)
        if not ok then
            run.fault = tostring(busy)
            if not run.warned then
                run.warned = true
                local h = io.open(Path.child(_PLUGIN.path, "diagnostic-" .. run.session .. ".txt"), "wb")
                if h then h:write(run.fault); h:close() end
            end
        end
        Tasks.sleep(ok and (busy and 0.08 or 0.6) or 2)
    end
end)
