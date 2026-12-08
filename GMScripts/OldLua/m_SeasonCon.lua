--  m_SeasonCon
-- 分析
-- Crystal 符能/槽位石头
-- 给module添加分数,所以需要修改符石的point点

-- Module  符石/铭刻石头
-- 不同point 激活不同的效果

require("Utils")
local inspect = GMP.importModule("inspect")
local heroId = 268437487
local Master1 = Utils.getMaster(heroId)
local oGame = Master1.m_Game

-- 导入 season7 模块
local season7 = GMP.importModule("cl_seasonplay.season7")

local oModule = season7.CreateModule(oGame,Master1.m_SeasonCon)

-- cl_seasonply.season7
-- [17:14:33] CreateModule(oGame, oModuleDataCon, dData, iPointID=0, dTmp=None)
-- [17:14:33] CreateCrystal(oGame, oCrystalCon, dData, iPointID=0, dTmp=None)

-- m_SeasonCon
-- [16:33:48] AddCrystalExtPoint(sKey, iCrystalID, iPoint, iMaxPoint)
-- [16:33:48] AddCrystalPoint(iCrystalID, iPoint, lstGrid, iRandomDir=0)
-- [16:33:48] AddExtraPoint(sKey, dSetExtraPoint)
-- [16:33:48] AddS7Item(oS7Item, sReason='', dExtInfo=None)
-- [16:33:48] GetCrystal(iCrystal)
-- [16:33:48] GetCrystalData()
-- [16:33:48] GetCrystalExtInfo(oCrystal)
-- [16:33:48] GetModule(iModule)
-- [16:33:48] GetModuleData()
-- [16:33:49] GetModuleExtInfo(oModule)
-- [16:33:49] RewardCrystal(dCrystalData, sReason='', dExtInfo=None)
-- [16:33:49] RewardModule(dModuleData, sReason='')

-- local AddCrystalExtPointSig = inspect.signature(Master1.m_SeasonCon.AddCrystalExtPoint)
-- print('AddCrystalExtPoint' .. GMP.toString(AddCrystalExtPointSig))
-- -- (sKey, iCrystalID, iPoint, iMaxPoint)


-- local AddCrystalPointSig = inspect.signature(Master1.m_SeasonCon.AddCrystalPoint)
-- print('AddCrystalPoint' .. GMP.toString(AddCrystalPointSig))
-- -- (iCrystalID, iPoint, lstGrid, iRandomDir=0)

-- local AddExtraPointSig = inspect.signature(Master1.m_SeasonCon.AddExtraPoint)
-- print('AddExtraPoint' .. GMP.toString(AddExtraPointSig))
-- -- (sKey, dSetExtraPoint)

-- local AddS7ItemSig = inspect.signature(Master1.m_SeasonCon.AddS7Item)
-- print('AddS7Item' .. GMP.toString(AddS7ItemSig))
-- -- (oS7Item, sReason='', dExtInfo=None)


-- local GetCrystalSig = inspect.signature(Master1.m_SeasonCon.GetCrystal)
-- print('GetCrystal' .. GMP.toString(GetCrystalSig))


-- local GetCrystalDataSig = inspect.signature(Master1.m_SeasonCon.GetCrystalData)
-- print('GetCrystalData' .. GMP.toString(GetCrystalDataSig))



-- local GetCrystalExtInfoSig = inspect.signature(Master1.m_SeasonCon.GetCrystalExtInfo)
-- print('GetCrystalExtInfo' .. GMP.toString(GetCrystalExtInfoSig))


-- local GetModuleSig = inspect.signature(Master1.m_SeasonCon.GetModule)
-- print('GetModule' .. GMP.toString(GetModuleSig))


-- local GetModuleDataSig = inspect.signature(Master1.m_SeasonCon.GetModuleData)
-- print('GetModuleData' .. GMP.toString(GetModuleDataSig))


-- local GetModuleExtInfoSig = inspect.signature(Master1.m_SeasonCon.GetModuleExtInfo)
-- print('GetModuleExtInfo' .. GMP.toString(GetModuleExtInfoSig))


-- local RewardCrystalSig = inspect.signature(Master1.m_SeasonCon.RewardCrystal)
-- print('RewardCrystal' .. GMP.toString(RewardCrystalSig))


-- local RewardModuleSig = inspect.signature(Master1.m_SeasonCon.RewardModule)
-- print('RewardModule' .. GMP.toString(RewardModuleSig))




