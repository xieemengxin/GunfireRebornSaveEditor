require("Utils")
local inspect = GMP.importModule("inspect")
local builtins = GMP.importModule("builtins")
local heroId = 268437481
local Master = Utils.getMaster(heroId)

--添加令牌
local wandId = 1005 --令牌SID
local wandLevel = 3  --令牌等级
Master.m_WandCon.AddWand(wandId,wandLevel,"GM")


--添加魂玉
local compId = 2033 --魂玉SID
local compLevel = 3 --魂玉等级
local compNum = 99 --魂玉个数
Master.m_WandCon.AddBagComp(compId, compLevel, compNum, "GM")

--添加令牌词条，需要装上令牌 AddWandAbility(iWand, iAbility, iQuality=0, iFloatingRange=0, sReason='')
local iWand = Master.m_WandCon.m_CurWand
local iQuality = 4
local iFloatingRange = 9999
Master.m_WandCon.AddWandAbility(iWand, 51251, iQuality, iFloatingRange, 'GM')
Master.m_WandCon.AddWandAbility(iWand, 51252, iQuality, iFloatingRange, 'GM')


