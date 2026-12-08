-- Dice 分析
require("Utils")
local inspect = GMP.importModule("inspect")
local heroId = 268437488
-- 骰子ID
local iDiceSID = 51301
-- 骰子等级
local iDiceQuality = 3

local Master1 = Utils.getMaster(heroId)
-- local members = inspect.getmembers(Master1.m_DiceCon)
-- print(GMP.toString(members))


--自定义骰子
-- local diceInfo = Master1.m_DiceCon.GetDiceInfo(iDiceSID,iDiceQuality)
-- local oDice = Master1.m_DiceCon.CreateDice(diceInfo, "fuck")
-- Master1.m_DiceCon.AddDiceToContainer(oDice, "fuck")

-- --给roll能量
-- Master1.m_DiceCon.ChangeDiceEnergy(9999,"fuck",1)
-- -- 设置自己roll骰子的最低点数
-- Master1.m_DiceCon.SetAnchoringPoint(18)

-- --给骰子设置点数(不可用，会报错)
-- for key, v in GMP.dictItems(Master1.m_DiceCon.m_Dice) do
--     print(GMP.toString(key))
--     print(GMP.toString(v))
   
--     Master1.m_DiceCon.SetDicePoint(key,18,"1")
-- end

-- -- AddDice(oDice, sReason)
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.AddDice)))
-- -- AddDicePoints(iDice, iAddPoints, sReason, iDirectSpItem=0)
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.AddDicePoints)))
-- -- AddDiceToContainer(oDice, sReason)
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.AddDiceToContainer)))

-- CreateDice(dDiceInfo, sReason)
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.CreateDice)))


-- --GetDiceBySID(iDiceSID, bAssemble=False)
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.GetDiceBySID)))

-- --GetDiceData
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.GetDiceData)))

-- --GetDiceInfo(iDiceSID, iDiceQuality)
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.GetDiceInfo)))

-- --ChangeDiceEnergy(iNum, sReason, iSyncChangeReason=1)
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.ChangeDiceEnergy)))

-- local diceData = Master1.m_DiceCon.GetDiceBySID(51301)
-- print(GMP.toString(diceData))

-- local diceData = Master1.m_DiceCon.GetDiceBySID(51301)
-- print(GMP.toString(diceData))

-- SetDicePoint(iDice, iPoint, sReason, cbfunc=None, lstSpItem=None, bAddDiceEnergy=False)
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.SetDicePoint)))



-- -- RewardDice(dDiceInfo, sReason, bAccumulatedRollPoint=False)
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.RewardDice)))

-- -- RollDice(iDice, sReason, cbfunc=None, iDirectSpItem=0, dExcludePoints=None, dExtraInfo=None)
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.RollDice)))

-- -- SetAnchoringPoint(iPoint)
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.SetAnchoringPoint)))


-- -- AutoChoosePoint(iDice, sReason, oHero, _dMsgInfo)
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.AutoChoosePoint)))



-- AddCarrySpecItem(lstCarryInSpecItem, iIsAI=0)  添加改运灵宝
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.AddCarrySpecItem)))
-- print(GMP.toString(Master1.m_DiceCon.m_SpecialItemInfo))

-- AddAssembleNum(iSID) 修改某个骰子的可装备数量
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.AddAssembleNum)))
-- Master1.m_DiceCon.AddAssembleNum(51311)
-- AddMaxAssemblyNum(iAdd) 设置可装备的最大骰子数量
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.AddMaxAssemblyNum)))
-- Master1.m_DiceCon.AddMaxAssemblyNum(99)

-- -- GetSpecialItemInfo() 已装备的特殊物品
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.GetSpecialItemInfo)))


-- AssembleDice(iDice, iPos, iOption, dInfo=None)  装备骰子
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.AssembleDice)))


-- -- GS2CDiceSpecialItemGrooveInfo(oHero) 
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.GS2CDiceSpecialItemGrooveInfo)))

-- -- EffectSpecialItem()
-- print(GMP.toString(inspect.signature(Master1.m_DiceCon.EffectSpecialItem)))
