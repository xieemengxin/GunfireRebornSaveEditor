-- 测试 Utils 函数添加 Crystal 和 Module
require("Utils")
local heroId = 268437487

print("=" .. string.rep("=", 70))
print("测试 Utils 函数")
print("=" .. string.rep("=", 70))

-- 测试添加 Module
print("\n[测试 1] 添加普通 Module (SID=2093, Quality=1, StartPoint=10)")
local oModule = Utils.AddS7Module(heroId, 2093, 1, 10)
if oModule then
    print("  返回对象: ID=" .. GMP.toString(oModule.m_ID))
    print("  m_Point = " .. GMP.toString(oModule.m_Point))

    -- 检查是否在容器中
    local Master = Utils.getMaster(heroId)
    local moduleInContainer = Master.m_SeasonCon.m_Module[oModule.m_ID]
    if moduleInContainer then
        print("  ✓ Module 在容器中!")
    else
        print("  ✗ Module 不在容器中!")
    end
else
    print("  返回 nil!")
end

-- 测试添加普通 Crystal
print("\n[测试 2] 添加普通 Crystal (SID=1012, TP=8)")
local oCrystal1 = Utils.AddS7Crystal(heroId, 1012, 8)
if oCrystal1 then
    print("  返回对象: ID=" .. GMP.toString(oCrystal1.m_ID))
    print("  m_TotalPoint = " .. GMP.toString(oCrystal1.m_TotalPoint))
    print("  m_PointInfo = " .. GMP.toString(oCrystal1.m_PointInfo))
    print("  m_ExtPointInfo = " .. GMP.toString(oCrystal1.m_ExtPointInfo))

    -- 检查是否在容器中
    local Master = Utils.getMaster(heroId)
    local crystalInContainer = Master.m_SeasonCon.m_Crystal[oCrystal1.m_ID]
    if crystalInContainer then
        print("  ✓ Crystal 在容器中!")
    else
        print("  ✗ Crystal 不在容器中!")
    end
else
    print("  返回 nil!")
end

-- 测试添加突破限制的 Crystal
print("\n[测试 3] 添加突破限制 Crystal (SID=1012, TP=50, 突破到999)")
local oCrystal2 = Utils.AddS7Crystal(heroId, 1012, 50, true, 999)
if oCrystal2 then
    print("  返回对象: ID=" .. GMP.toString(oCrystal2.m_ID))
    print("  m_TotalPoint = " .. GMP.toString(oCrystal2.m_TotalPoint))
    print("  m_MaxPoint = " .. GMP.toString(oCrystal2.m_MaxPoint))
    print("  m_PointInfo = " .. GMP.toString(oCrystal2.m_PointInfo))
    print("  m_ExtPointInfo = " .. GMP.toString(oCrystal2.m_ExtPointInfo))

    -- 检查是否在容器中
    local Master = Utils.getMaster(heroId)
    local crystalInContainer = Master.m_SeasonCon.m_Crystal[oCrystal2.m_ID]
    if crystalInContainer then
        print("  ✓ Crystal 在容器中!")
    else
        print("  ✗ Crystal 不在容器中!")
    end
else
    print("  返回 nil!")
end

-- 查看容器状态
print("\n[容器状态]")
local Master = Utils.getMaster(heroId)
local builtins = GMP.importModule("builtins")

local moduleCount = builtins.len(Master.m_SeasonCon.m_Module)
local crystalCount = builtins.len(Master.m_SeasonCon.m_Crystal)
print("  m_Module 容器大小: " .. GMP.toString(moduleCount))
print("  m_Crystal 容器大小: " .. GMP.toString(crystalCount))

-- 测试添加配置脚本中的内容（Utils 会自动解锁）
print("\n[测试 4] 添加配置脚本中的 Crystal (SID=1053, TP=5, 突破)")
local oCrystal3 = Utils.AddS7Crystal(268437487, 1053, 5, true, 999)
if oCrystal3 then
    print("  创建成功! ID=" .. GMP.toString(oCrystal3.m_ID))
else
    print("  创建失败!")
end

print("\n[测试 5] 添加配置脚本中的 Module (SID=2016, Quality=1, SP=30)")
local oModule2 = Utils.AddS7Module(268437487, 2016, 1, 30)
if oModule2 then
    print("  创建成功! ID=" .. GMP.toString(oModule2.m_ID))
else
    print("  创建失败!")
end

print("\n" .. string.rep("=", 70))
print("测试完成 - 请检查游戏背包")
print(string.rep("=", 70))
