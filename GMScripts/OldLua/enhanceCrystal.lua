-- 创建并增强 Crystal 对象
require("Utils")
local inspect = GMP.importModule("inspect")
local heroId = 268437487
local Master1 = Utils.getMaster(heroId)
local oGame = Master1.m_Game

-- 导入 season7 模块
local season7 = GMP.importModule("cl_seasonplay.season7")

print("=" .. string.rep("=", 70))
print("测试 Crystal 对象的增强方法")
print("=" .. string.rep("=", 70))

-- 1. 先创建一个基础的 Crystal
print("\n[步骤 1] 创建基础 Crystal (SID=1012, TP=3)")
local crystalData = GMP.buildValue("{s:i,s:i}", "SID", 1012, "TP", 3)
local oCrystal = season7.CreateCrystal(oGame, Master1.m_SeasonCon, crystalData, 0)

if not oCrystal then
    print("  创建失败!")
    return
end

print("  创建成功!")
print("  初始状态:")
print("    m_ID = " .. GMP.toString(oCrystal.m_ID))
print("    m_SID = " .. GMP.toString(oCrystal.m_SID))
print("    m_TotalPoint = " .. GMP.toString(oCrystal.m_TotalPoint))
print("    m_MaxPoint = " .. GMP.toString(oCrystal.m_MaxPoint))
print("    m_PointInfo = " .. GMP.toString(oCrystal.m_PointInfo))
print("    m_ExtPointInfo = " .. GMP.toString(oCrystal.m_ExtPointInfo))

-- 2. 查看 Crystal 对象的增强方法签名
print("\n[步骤 2] 查看 Crystal 对象的方法签名")

print("\n  oCrystal.AddPoint:")
local success2, addPointSig = pcall(function()
    return inspect.signature(oCrystal.AddPoint)
end)
if success2 then
    print("    " .. GMP.toString(addPointSig))
else
    print("    无法获取签名: " .. GMP.toString(addPointSig))
end

print("\n  oCrystal.AddExtPoint:")
local success3, addExtPointSig = pcall(function()
    return inspect.signature(oCrystal.AddExtPoint)
end)
if success3 then
    print("    " .. GMP.toString(addExtPointSig))
else
    print("    无法获取签名: " .. GMP.toString(addExtPointSig))
end

print("\n  oCrystal.AddExtGrade:")
local success4, addExtGradeSig = pcall(function()
    return inspect.signature(oCrystal.AddExtGrade)
end)
if success4 then
    print("    " .. GMP.toString(addExtGradeSig))
else
    print("    无法获取签名: " .. GMP.toString(addExtGradeSig))
end

-- 3. 查看 m_SeasonCon 的增强方法签名
print("\n[步骤 3] 查看 m_SeasonCon 的方法签名")

print("\n  m_SeasonCon.AddCrystalPoint:")
local success5, addCrystalPointSig = pcall(function()
    return inspect.signature(Master1.m_SeasonCon.AddCrystalPoint)
end)
if success5 then
    print("    " .. GMP.toString(addCrystalPointSig))
else
    print("    无法获取签名: " .. GMP.toString(addCrystalPointSig))
end

print("\n  m_SeasonCon.AddCrystalExtPoint:")
local success6, addCrystalExtPointSig = pcall(function()
    return inspect.signature(Master1.m_SeasonCon.AddCrystalExtPoint)
end)
if success6 then
    print("    " .. GMP.toString(addCrystalExtPointSig))
else
    print("    无法获取签名: " .. GMP.toString(addCrystalExtPointSig))
end

print("\n  m_SeasonCon.AddExtraPoint:")
local success7, addExtraPointSig = pcall(function()
    return inspect.signature(Master1.m_SeasonCon.AddExtraPoint)
end)
if success7 then
    print("    " .. GMP.toString(addExtraPointSig))
else
    print("    无法获取签名: " .. GMP.toString(addExtraPointSig))
end

-- 4. 查看所有可用方法
print("\n[步骤 4] Crystal 对象的所有可用方法")
local builtins = GMP.importModule("builtins")
local crystalAttrs = builtins.dir(oCrystal)
local methods = {}
for i, attr in GMP.listItems(crystalAttrs) do
    local attrName = GMP.toString(attr)
    -- 只显示以 Add, Set, Get 开头的方法
    if string.match(attrName, "^Add") or string.match(attrName, "^Set") or string.match(attrName, "^Get") then
        table.insert(methods, attrName)
    end
end

print("  关键方法列表:")
for _, method in ipairs(methods) do
    print("    - " .. method)
end

-- 5. 查看 m_SeasonCon 的所有增强相关方法
print("\n[步骤 5] m_SeasonCon 的所有增强相关方法")
local seasonConAttrs = builtins.dir(Master1.m_SeasonCon)
local seasonMethods = {}
for i, attr in GMP.listItems(seasonConAttrs) do
    local attrName = GMP.toString(attr)
    -- 只显示包含 Crystal, Extra, Point 的方法
    if string.match(attrName, "Crystal") or string.match(attrName, "Extra") or string.match(attrName, "^Add.*Point") then
        table.insert(seasonMethods, attrName)
    end
end

print("  相关方法列表:")
for _, method in ipairs(seasonMethods) do
    print("    - " .. method)
end

-- 6. 清理测试对象
print("\n[清理测试对象]")
local success10, err10 = pcall(function()
    Master1.m_SeasonCon.RemoveS7Item(oCrystal.m_ID)
end)
if success10 then
    print("  已清理测试对象 ID: " .. GMP.toString(oCrystal.m_ID))
else
    print("  清理失败: " .. GMP.toString(err10))
end

print("\n" .. string.rep("=", 70))
print("测试完成")
print(string.rep("=", 70))
