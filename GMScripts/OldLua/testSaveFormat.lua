-- 测试不同的 dict 键名
require("Utils")
local inspect = GMP.importModule("inspect")
local heroId = 268437487
local Master1 = Utils.getMaster(heroId)
local season7 = GMP.importModule("cl_seasonplay.season7")

print("=== 查看现有 Module 的 Save 方法 ===")
for key, v in GMP.dictItems(Master1.m_SeasonCon.m_Module) do
    print("Module ID: " .. GMP.toString(key))
    print("Save 签名:")
    print(GMP.toString(inspect.signature(v.Save)))

    print("\n尝试调用 Save 方法查看保存格式:")
    local saveData = v.Save()
    print("Save() 返回:")
    print(GMP.toString(saveData))
    break
end

print("\n=== 查看现有 Crystal 的 Save 方法 ===")
for key, v in GMP.dictItems(Master1.m_SeasonCon.m_Crystal) do
    print("Crystal ID: " .. GMP.toString(key))
    print("Save 签名:")
    print(GMP.toString(inspect.signature(v.Save)))

    print("\n尝试调用 Save 方法查看保存格式:")
    local saveData = v.Save()
    print("Save() 返回:")
    print(GMP.toString(saveData))
    break
end
