local App = import "LrApplication"
local File = import "LrFileUtils"
local Path = import "LrPathUtils"
local Tasks = import "LrTasks"
local Session = import "LrExportSession"
local API = {}
local sequence = {}
local function array(a) return setmetatable(a or {},sequence) end

-- Only encode the plain values assembled here, never arbitrary SDK objects.
local function quote(s)
    return '"' .. s:gsub('[%z\1-\31\\"]', function(c)
        if c == '"' then return '\\"' elseif c == '\\' then return '\\\\' end
        return string.format("\\u%04x",c:byte())
    end) .. '"'
end
local function encode(x)
    local kind = type(x)
    if kind == "string" then return quote(x) end
    if kind == "boolean" or kind == "number" then return tostring(x) end
    if kind ~= "table" then return "null" end
    local items = {}
    if getmetatable(x) == sequence then
        for _,v in ipairs(x) do items[#items+1] = encode(v) end
        return "[" .. table.concat(items,",") .. "]"
    end
    for k,v in pairs(x) do items[#items+1] = quote(tostring(k)) .. ":" .. encode(v) end
    return "{" .. table.concat(items,",") .. "}"
end
API.json = encode

local ranges = {Exposure2012={-5,5},Temperature={2000,50000},Tint={-150,150},
    Vibrance={-100,100},Saturation={-100,100},Sharpness={0,150},LuminanceSmoothing={0,100},
    ColorNoiseReduction={0,100},IncrementalTemperature={-100,100},IncrementalTint={-100,100}}
for _,key in ipairs({"Contrast2012","Highlights2012","Shadows2012","Whites2012","Blacks2012",
    "Clarity2012","Texture","Dehaze","PostCropVignetteAmount"}) do ranges[key]={-100,100} end
for _,color in ipairs({"Red","Orange","Yellow","Green","Aqua","Blue","Purple","Magenta"}) do
    for _,channel in ipairs({"Hue","Saturation","Luminance"}) do
        ranges[channel .. "Adjustment" .. color] = {-100,100}
    end
end

local params={command=true,expires=true,session=true,catalog=true,preset=true,output=true,quality=true,format=true}
function API.parse(data)
    local args={paths={}, ids={},settings={}}
    for line in data:gmatch("[^\r\n]+") do
        local key,value = line:match("^([A-Za-z0-9_]+)=(.+)$")
        if not key or value:find("[%z\1-\31]") then error("Invalid field") end
        if key=="path" then table.insert(args.paths,value)
        elseif key=="uuid" then table.insert(args.ids,value)
        elseif ranges[key] then
            local v = tonumber(value)
            if not v or v~=v or v<ranges[key][1] or v>ranges[key][2] then error("Invalid value for "..key) end
            if args.settings[key] then error("Duplicate setting "..key) end
            args.settings[key]=v
        elseif params[key] and args[key]==nil then args[key]=value
        else error("Unknown or duplicate argument "..key) end
    end
    if #args.paths+#args.ids>1000 then error("Split the job into batches of at most 1000 photos") end
    return args
end

local function localPath(p)
    if not p or not p:match("^%a:[/\\]") or p:sub(3):find('[:*?"<>|]') or p:find("[%z\1-\31]") then
        error("Expected an absolute local Windows path")
    end
    for part in p:gmatch("[^/\\]+") do if part==".." or part=="." then error("Invalid path segment") end end
    return p
end
local extensions={jpg=true,jpeg=true,heic=true,heif=true,tif=true,tiff=true,png=true,psd=true,
    dng=true,arw=true,nef=true,cr2=true,cr3=true,orf=true,raf=true,rw2=true,pef=true,crw=true}
local function checkFile(path)
    localPath(path)
    local ext=path:match("%.([%w]+)$")
    if not ext or not extensions[ext:lower()] then error("Unsupported file type") end
    if File.exists(path)~="file" then error("Missing source file "..path) end
end
local function selected(cat)
    if not cat:getTargetPhoto() then return {} end
    return cat:getTargetPhotos() or {}
end
local function describe(photo, withSettings)
    local item={path=photo:getRawMetadata("path"),uuid=photo:getRawMetadata("uuid"),
        virtual=photo:getRawMetadata("isVirtualCopy") or false}
    if withSettings then
        local values=photo:getDevelopSettings()
        local settings={}
        for k,_ in pairs(ranges) do if type(values[k])=="number" then settings[k]=values[k] end end
        settings.WhiteBalance=values.WhiteBalance
        settings.ProcessVersion=values.ProcessVersion
        item.settings=settings
    end
    return item
end
local function describeAll(photos,withSettings)
    local result=array()
    for _,p in ipairs(photos) do table.insert(result,describe(p,withSettings)) end
    return {count=#result,photos=result}
end
local function resolve(cat,a)
    local photos,seen={},{}
    local function add(p)
        if not p then error("A target is not in this catalog") end
        local id=p:getRawMetadata("uuid")
        if not seen[id] then table.insert(photos,p);seen[id]=true end
    end
    for _,path in ipairs(a.paths) do add(cat:findPhotoByPath(localPath(path))) end
    for _,id in ipairs(a.ids) do add(cat:findPhotoByUuid(id)) end
    if #photos==0 then error("No explicit photo targets") end
    return photos
end
local function write(cat,title,op)
    local outcome=cat:withWriteAccessDo(title,op,{timeout=10})
    if outcome=="aborted" or outcome=="queued" then error("Catalog busy. No confirmed change.") end
end
local function addFiles(cat,a)
    if #a.paths==0 or #a.ids>0 then error("Supply paths to import") end
    local need,known={},{}
    for _,p in ipairs(a.paths) do
        checkFile(p)
        if not known[p:lower()] and not cat:findPhotoByPath(p) then table.insert(need,p) end
        known[p:lower()]=true
    end
    if #need>0 then
        write(cat,"Codex • Import",function()
            for _,path in ipairs(need) do if not cat:addPhoto(path) then error("Import failed for "..path) end end
        end)
    end
    local result=describeAll(resolve(cat,a),false)
    result.added=#need
    return result
end
local function listPresets()
    local result=array()
    for _,group in ipairs(App.developPresetFolders()) do
        for _,preset in ipairs(group:getDevelopPresets()) do
            table.insert(result,{folder=group:getName(),name=preset:getName(),uuid=preset:getUuid()})
        end
    end
    return {count=#result,presets=result}
end

local function export(photos,a)
    local out=localPath(a.output)
    local fmt=a.format or "JPEG"
    if fmt~="JPEG" and fmt~="TIFF" and fmt~="PSD" then error("Unsupported export format") end
    local quality=tonumber(a.quality or "96")
    if not quality or quality<1 or quality>100 then error("JPEG quality must be between 1 and 100") end
    if File.exists(out) then error("Use a new folder to avoid overwriting existing exports") end
    File.createAllDirectories(out)
    if File.exists(out)~="directory" then error("Cannot create output directory") end
    local settings={
        LR_export_destinationType="specificFolder", LR_export_destinationPathPrefix=out,
        LR_export_useSubfolder=false, LR_export_postProcessing="doNothing",
        LR_export_useParentFolder=false, LR_collisionHandling="rename",
        LR_format=fmt, LR_export_colorSpace="sRGB", LR_jpeg_quality=quality/100,
        LR_tiff_bitDepth=16, LR_psd_bitDepth=16, LR_size_doConstrain=false,
        LR_renamingTokensOn=false, LR_reimportExportedPhoto=false,
        LR_watermarking_enabled=false,LR_outputSharpeningOn=false,
        LR_useFileSizeLimit=false,LR_removeLocationMetadata=true,LR_removeFaceMetadata=true
    }
    local session=Session { photosToExport=photos, exportSettings=settings }
    local files=array()
    local failures=array()
    for index, rendition in session:renditions {stopIfCanceled=true} do
        local ok, value=rendition:waitForRender()
        if ok and value and File.exists(value)=="file" then table.insert(files,value)
        else table.insert(failures,{index=index,message=tostring(value)}) end
    end
    return {files=files,errors=failures,count=#files,expected=#photos,output=out,complete=(#files==#photos and #failures==0)}
end

function API.execute(a,state)
    local cat=App.activeCatalog()
    if not cat then error("No active catalog") end
    local name=cat:getPath()
    local cmd=a.command
    if cmd=="status" then
        return {version="1.0.0",lightroom=App.versionString(),catalog=name,
            session=state.session,paused=state.paused,selected=#selected(cat)}
    end
    if not state.active or state.paused then error("Bridge paused") end
    if a.session~=state.session or a.catalog~=name then error("Session or catalog changed") end
    if cmd=="selected" then return describeAll(selected(cat),false) end
    if cmd=="presets" then return listPresets() end
    if cmd=="import" then return addFiles(cat,a) end
    if cmd~="inspect" and cmd~="adjust" and cmd~="preset" and cmd~="export" then error("Unknown action") end
    local photos=resolve(cat,a)
    if cmd=="inspect" then return describeAll(photos,true) end
    for _,p in ipairs(photos) do checkFile(p:getRawMetadata("path")) end
    if cmd=="export" then return export(photos,a) end
    if cmd=="adjust" then
        if not next(a.settings) then error("Specify at least one adjustment") end
        if a.settings.Temperature or a.settings.Tint or a.settings.IncrementalTemperature or a.settings.IncrementalTint then
            a.settings.WhiteBalance="Custom"
        end
        write(cat,"Codex • Develop",function()
            for _,p in ipairs(photos) do p:applyDevelopSettings(a.settings,"Codex • Develop") end
        end)
    else
        local preset=a.preset and App.developPresetByUuid(a.preset)
        if not preset then error("Use the UUID of an installed preset") end
        write(cat,"Codex • "..preset:getName(),function()
            for _,p in ipairs(photos) do p:applyDevelopPreset(preset) end
        end)
    end
    Tasks.sleep(0.25)
    return describeAll(photos,true)
end
return API
