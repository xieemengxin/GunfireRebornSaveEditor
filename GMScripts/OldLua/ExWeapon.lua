--  m_ExWeaponCon
-- 分析
require("Utils")
local inspect = GMP.importModule("inspect")
local heroId = 268437487
local Master1 = Utils.getMaster(heroId)
local members = inspect.getmembers(Master1.m_ExWeaponCon)
print(GMP.toString(members))