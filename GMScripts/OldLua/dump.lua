local sys = GMP.importModule("sys")
local loaded_modules = sys.modules
local inspect = GMP.importModule("inspect")
local path = "G:\\SteamLibrary\\steamapps\\common\\Gunfire Reborn\\Scripts\\dump\\"
for name, m in GMP.dictItems(loaded_modules) do
    local fPath = path .. name .. ".txt"
    local file = io.open(fPath, "w")
    if file then
        file:write(GMP.toString(inspect.getmembers(m)))
        file:close() -- 必须关闭文件
        print("写入成功" .. name .. '路径' ..fPath)
    else
        print("无法打开文件")
    end
end


require("Utils")
local builtins = GMP.importModule("builtins")
local inspect = GMP.importModule("inspect")
local heroId = 268437481
local Master = Utils.getMaster(heroId)
-- local resMgr = Master.m_Game.m_ResMgr
local seasonTaskMgr = Master.m_SeasonTaskMgr
-- print(GMP.toString(builtins.vars(resMgr)))
print(GMP.toString(builtins.vars(seasonTaskMgr)))



local defender = GMP.importModule("steamlogin.defender")
local inspect = GMP.importModule("inspect")
print(GMP.toString(inspect.getmembers(defender.g_Defener)))


local defender = GMP.importModule("steamlogin.defender")

print(GMP.toString(defender.g_ScanRule))


require("Utils")
local oGame = Utils.getGame()
local checkcheat  = oGame.m_WarMgr.m_Component.CheckCheatElement
local inspect = GMP.importModule("inspect")
print(GMP.toString(inspect.getmembers(checkcheat)))
oGame.m_WarMgr.m_Component.CheckCheatElement.Release()


require("Utils")
local sys = GMP.importModule("sys")
local fPath = "G:\\SteamLibrary\\steamapps\\common\\Gunfire Reborn\\Scripts\\sys_modules.txt"
local file = io.open(fPath, "w")
if file then
    file:write(GMP.toString(sys.modules))
    file:close()
    print("写入成功到路径: " .. fPath)
else
    print("无法打开文件")
end