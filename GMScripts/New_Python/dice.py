# 骰子系统
#
# 移植自 OldLua/Dice.lua（那份大部分是注释掉的 signature 调用，
# 已整理成下方的"方法速查"，要看签名用 inspect_helper.sigs）
# 依赖：先执行 Utils.py

heroId = 268437488
iDiceSID = 51301
iDiceQuality = 3

Master = Utils.getMaster(heroId)


# ---------------------------------------------------------------- 加骰子
Utils.AddDice(heroId, iDiceSID, iDiceQuality)


# ---------------------------------------------------------------- roll 相关
# Utils.SetDiceEnergy(heroId, 9999)        # roll 的能量
# Utils.SetDiceAnchorPoints(heroId, 18)    # 锚定点数（roll 出来的最低点）


# ---------------------------------------------------------------- 装备数量
# Master.m_DiceCon.AddAssembleNum(51311)   # 某个骰子的可装备数
# Master.m_DiceCon.AddMaxAssemblyNum(99)   # 可装备骰子总数上限


# ---------------------------------------------------------------- 方法速查
# 原 Lua 版靠一堆 inspect.signature 问出来的，直接记在这儿：
#
#   AddDice(oDice, sReason)
#   AddDicePoints(iDice, iAddPoints, sReason, iDirectSpItem=0)
#   AddDiceToContainer(oDice, sReason)
#   CreateDice(dDiceInfo, sReason)
#   GetDiceBySID(iDiceSID, bAssemble=False)
#   GetDiceInfo(iDiceSID, iDiceQuality)
#   ChangeDiceEnergy(iNum, sReason, iSyncChangeReason=1)
#   SetDicePoint(iDice, iPoint, sReason, cbfunc=None, lstSpItem=None,
#                bAddDiceEnergy=False)
#   RewardDice(dDiceInfo, sReason, bAccumulatedRollPoint=False)
#   RollDice(iDice, sReason, cbfunc=None, iDirectSpItem=0,
#            dExcludePoints=None, dExtraInfo=None)
#   SetAnchoringPoint(iPoint)
#   AutoChoosePoint(iDice, sReason, oHero, _dMsgInfo)
#   AddCarrySpecItem(lstCarryInSpecItem, iIsAI=0)     # 改运灵宝
#   AddAssembleNum(iSID)
#   AddMaxAssemblyNum(iAdd)
#   GetSpecialItemInfo()
#   AssembleDice(iDice, iPos, iOption, dInfo=None)
#
# 【已知不可用】直接给已有骰子设点数会报错：
#   for key in Master.m_DiceCon.m_Dice:
#       Master.m_DiceCon.SetDicePoint(key, 18, 'gm')   # <- 会抛异常
# 想控制点数用 SetAnchoringPoint 锚定，再 roll。

print('[dice] 完成: SID=%s Q=%s' % (iDiceSID, iDiceQuality))
