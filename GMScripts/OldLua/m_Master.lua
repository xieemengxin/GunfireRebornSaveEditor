-- Master 分析
require("Utils")
local inspect = GMP.importModule("inspect")
local heroId = 268437488
local Master1 = Utils.getMaster(heroId)
local members = inspect.getmembers(Master1)
-- print(GMP.toString(members))

-- 分析AttrChange的参数
sig = inspect.signature( Master1.AttrChange)
print(GMP.toString(sig))
--Master1.AttrChange(sAttr, iMul, iAdd, sKey, iRefresh=1, iSave=0, iPreExclude=0)

-- 修改职业 无效
-- Master1.m_Career = 207