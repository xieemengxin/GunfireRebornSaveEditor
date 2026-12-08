-- 创建最大化的 Crystal 并添加到背包
require("Utils")
local heroId = 268437487
local Master1 = Utils.getMaster(heroId)
local oGame = Master1.m_Game

-- 导入 season7 模块
local season7 = GMP.importModule("cl_seasonplay.season7")

print("=" .. string.rep("=", 70))
print("创建最大化 Crystal")
print("=" .. string.rep("=", 70))

-- 1. 创建基础 Crystal
print("\n[步骤 1] 创建基础 Crystal (SID=1012, TP=3)")
local crystalData = GMP.buildValue("{s:i,s:i}", "SID", 1012, "TP", 3)
local oCrystal = season7.CreateCrystal(oGame, Master1.m_SeasonCon, crystalData, 0)

if not oCrystal then
    print("  创建失败!")
    return
end

print("  创建成功! ID: " .. GMP.toString(oCrystal.m_ID))
print("  初始 m_MaxPoint: " .. GMP.toString(oCrystal.m_MaxPoint))

-- 2. 修改 m_MaxPoint 突破限制
print("\n[步骤 2] 修改 m_MaxPoint")
local success2, err2 = pcall(function()
    GMP.setattr(oCrystal, "m_MaxPoint", 999)
end)
if success2 then
    print("  修改成功! 新 m_MaxPoint: " .. GMP.toString(oCrystal.m_MaxPoint))
else
    print("  修改失败: " .. GMP.toString(err2))
end

-- 3. 使用 AddCrystalExtPoint 大量增加点数
print("\n[步骤 3] 添加到容器")
local success3, err3 = pcall(function()
    Master1.m_SeasonCon.AddS7Item(oCrystal, "lua_create")
end)
if success3 then
    print("  添加成功!")
else
    print("  添加失败: " .. GMP.toString(err3))
end

-- 4. 使用 AddCrystalExtPoint 增强到最大
print("\n[步骤 4] 使用 AddCrystalExtPoint 增强")
local crystalID = oCrystal.m_ID
local success4, err4 = pcall(function()
    -- 添加大量点数，超过原本的 8 点限制
    Master1.m_SeasonCon.AddCrystalExtPoint("max_bonus", crystalID, 100, 200)
end)
if success4 then
    print("  增强成功!")
else
    print("  增强失败: " .. GMP.toString(err4))
end

-- 5. 打印最终状态
print("\n[最终状态]")
print("  m_ID = " .. GMP.toString(oCrystal.m_ID))
print("  m_SID = " .. GMP.toString(oCrystal.m_SID))
print("  m_TotalPoint = " .. GMP.toString(oCrystal.m_TotalPoint))
print("  m_MaxPoint = " .. GMP.toString(oCrystal.m_MaxPoint))
print("  m_PointInfo = " .. GMP.toString(oCrystal.m_PointInfo))
print("  m_ExtPointInfo = " .. GMP.toString(oCrystal.m_ExtPointInfo))

-- 6. 尝试同步到客户端显示
print("\n[步骤 6] 尝试同步显示")
local success6, err6 = pcall(function()
    -- 尝试触发更新
    Master1.m_SeasonCon.SyncS7Info()
end)
if success6 then
    print("  同步成功!")
else
    print("  同步方法不存在或失败: " .. GMP.toString(err6))
end

-- 7. 检查 Crystal 是否在容器中
print("\n[步骤 7] 检查容器中的 Crystal")
local crystalContainer = Master1.m_SeasonCon.m_Crystal
if crystalContainer then
    local foundCrystal = crystalContainer[crystalID]
    if foundCrystal then
        print("  Crystal 已在容器中! ID: " .. GMP.toString(foundCrystal.m_ID))
    else
        print("  Crystal 不在容器中")
    end
else
    print("  无法访问 Crystal 容器")
end

print("\n" .. string.rep("=", 70))
print("创建完成! Crystal ID: " .. GMP.toString(oCrystal.m_ID))
print("请检查游戏背包是否显示")
print(string.rep("=", 70))
