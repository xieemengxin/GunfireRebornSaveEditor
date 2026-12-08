-- 测试增强 Crystal 对象的方法
require("Utils")
local inspect = GMP.importModule("inspect")
local heroId = 268437487
local Master1 = Utils.getMaster(heroId)
local oGame = Master1.m_Game

-- 导入 season7 模块
local season7 = GMP.importModule("cl_seasonplay.season7")

print("=" .. string.rep("=", 70))
print("测试 Crystal 增强方法")
print("=" .. string.rep("=", 70))

-- 1. 创建基础 Crystal
print("\n[步骤 1] 创建基础 Crystal (SID=1012, TP=3)")
local crystalData = GMP.buildValue("{s:i,s:i}", "SID", 1012, "TP", 3)
local oCrystal = season7.CreateCrystal(oGame, Master1.m_SeasonCon, crystalData, 0)

if not oCrystal then
    print("  创建失败!")
    return
end

print("  创建成功!")
print("  Crystal ID: " .. GMP.toString(oCrystal.m_ID))
print("  初始状态:")
print("    m_TotalPoint = " .. GMP.toString(oCrystal.m_TotalPoint))
print("    m_MaxPoint = " .. GMP.toString(oCrystal.m_MaxPoint))
print("    m_PointInfo = " .. GMP.toString(oCrystal.m_PointInfo))
print("    m_ExtPointInfo = " .. GMP.toString(oCrystal.m_ExtPointInfo))

local crystalID = oCrystal.m_ID

-- 2. 先将 Crystal 添加到容器
print("\n[步骤 2] 将 Crystal 添加到容器")
local success2, err2 = pcall(function()
    Master1.m_SeasonCon.AddS7Item(oCrystal, "lua_test")
end)
if success2 then
    print("  添加成功!")
else
    print("  添加失败: " .. GMP.toString(err2))
end

-- 3. 测试 AddCrystalPoint - 尝试空列表
print("\n[步骤 3] 测试 AddCrystalPoint (空列表)")
print("  调用: AddCrystalPoint(" .. GMP.toString(crystalID) .. ", 1, GMP.list(), 0)")
local success3, err3 = pcall(function()
    Master1.m_SeasonCon.AddCrystalPoint(crystalID, 1, GMP.list(), 0)
end)
if success3 then
    print("  成功!")
    print("    新 m_TotalPoint = " .. GMP.toString(oCrystal.m_TotalPoint))
    print("    新 m_PointInfo = " .. GMP.toString(oCrystal.m_PointInfo))
else
    print("  失败: " .. GMP.toString(err3))
end

-- 4. 测试 AddCrystalPoint - 尝试增加更多点数
print("\n[步骤 4] 测试 AddCrystalPoint (增加点数到最大)")
local currentTP = tonumber(GMP.toString(oCrystal.m_TotalPoint))
local maxTP = tonumber(GMP.toString(oCrystal.m_MaxPoint))
local pointsToAdd = maxTP - currentTP
if pointsToAdd > 0 then
    print("  当前点数: " .. currentTP .. ", 最大点数: " .. maxTP .. ", 需要增加: " .. pointsToAdd)
    print("  调用: AddCrystalPoint(" .. GMP.toString(crystalID) .. ", " .. pointsToAdd .. ", GMP.list(), 0)")
    local success4, err4 = pcall(function()
        Master1.m_SeasonCon.AddCrystalPoint(crystalID, pointsToAdd, GMP.list(), 0)
    end)
    if success4 then
        print("  成功!")
        print("    新 m_TotalPoint = " .. GMP.toString(oCrystal.m_TotalPoint))
        print("    新 m_PointInfo = " .. GMP.toString(oCrystal.m_PointInfo))
    else
        print("  失败: " .. GMP.toString(err4))
    end
else
    print("  已达到最大点数，跳过")
end

-- 5. 测试 AddCrystalExtPoint
print("\n[步骤 5] 测试 AddCrystalExtPoint")
print("  调用: AddCrystalExtPoint(\"bonus\", " .. GMP.toString(crystalID) .. ", 3, 5)")
local success5, err5 = pcall(function()
    Master1.m_SeasonCon.AddCrystalExtPoint("bonus", crystalID, 3, 5)
end)
if success5 then
    print("  成功!")
    print("    新 m_ExtPointInfo = " .. GMP.toString(oCrystal.m_ExtPointInfo))
else
    print("  失败: " .. GMP.toString(err5))
end

-- 6. 尝试另一个 key
print("\n[步骤 6] 测试 AddCrystalExtPoint (另一个key)")
print("  调用: AddCrystalExtPoint(\"extra\", " .. GMP.toString(crystalID) .. ", 2, 3)")
local success6, err6 = pcall(function()
    Master1.m_SeasonCon.AddCrystalExtPoint("extra", crystalID, 2, 3)
end)
if success6 then
    print("  成功!")
    print("    新 m_ExtPointInfo = " .. GMP.toString(oCrystal.m_ExtPointInfo))
else
    print("  失败: " .. GMP.toString(err6))
end

-- 7. 打印最终状态
print("\n[最终状态]")
print("  m_ID = " .. GMP.toString(oCrystal.m_ID))
print("  m_SID = " .. GMP.toString(oCrystal.m_SID))
print("  m_TotalPoint = " .. GMP.toString(oCrystal.m_TotalPoint))
print("  m_MaxPoint = " .. GMP.toString(oCrystal.m_MaxPoint))
print("  m_PointInfo = " .. GMP.toString(oCrystal.m_PointInfo))
print("  m_ExtPointInfo = " .. GMP.toString(oCrystal.m_ExtPointInfo))

-- 8. 清理测试对象
print("\n[清理测试对象]")
local success8, err8 = pcall(function()
    Master1.m_SeasonCon.RemoveS7Item(oCrystal.m_ID)
end)
if success8 then
    print("  已清理测试对象 ID: " .. GMP.toString(oCrystal.m_ID))
else
    print("  清理失败: " .. GMP.toString(err8))
end

print("\n" .. string.rep("=", 70))
print("测试完成")
print(string.rep("=", 70))
