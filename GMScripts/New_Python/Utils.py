# GM 工具库（从 OldLua/Utils.lua 移植）
#
# 用法：把本文件放进 <游戏目录>\Scripts\，业务脚本里写：
#   from Utils import Utils
#   Utils.xxx()
# 也可以 import Utils 后调用模块级的 Utils.xxx() 兼容接口。直接执行本文件仍会
# 把 Utils 类留在当前 globals（cl_interface）里，兼容旧脚本。
#
# 本文件不写 docstring，各方法的参数含义见 README「Utils 方法速查」。
#
# ------------------------------------------------------------------
# 相对 Lua 版的变化
#
#   GMP.importModule("x")   ->  import x
#   GMP.dictItems(d)        ->  d.items()
#   GMP.tupleItems(t)       ->  直接迭代 t
#   GMP.toString(o)         ->  str(o)
#   GMP.buildValue(...)     ->  直接写字面量 {} [] ()
#   GMP.setattr(o,k,v)      ->  setattr(o, k, v)
#   #list / for i = 1,n     ->  len(list) / 直接迭代
#   pcall(f)                ->  try/except
#
# 【索引】Lua 桥接里 py_object_getitem 做过 -1 转换
#   （Py_ssize_t index = PyLong_AsSsize_t(key) - 1;）
# 所以 Lua 的 vDir[1] 对应 Python 的 vDir[0]。移植时已按这个换算，
# 别照着 Lua 的下标直抄。
# ------------------------------------------------------------------


class Utils(object):

    # ---------------------------------------------------------- 基础对象
    @staticmethod
    def getGame():
        import cl_framegame
        for _id, game in cl_framegame.GetAllGame().items():
            print('Current Game: %s' % (game,))
            return game
        return None

    @staticmethod
    def getMaster(heroId):
        oGame = Utils.getGame()
        playerId = oGame.m_WarMgr.GetPlayerIDByHeroID(heroId)
        return oGame.m_WarMgr.GetHeroByPlayer(playerId)

    # ---------------------------------------------------------- 装备 / 词条
    @staticmethod
    def addWeapon(heroId, iSID, iGrade, inscriptionList=None, m_Enhance=None):
        import cl_item
        oGame = Utils.getGame()
        playerId = oGame.m_WarMgr.GetPlayerIDByHeroID(heroId)
        Master = oGame.m_WarMgr.GetHeroByPlayer(playerId)
        oItem = cl_item.CreateEquip(oGame, iSID, iGrade)

        oEnhanceCom = oItem.GetComponent('Enhance')
        if isinstance(m_Enhance, dict) and m_Enhance:
            oEnhanceCom.m_Enhance = dict(m_Enhance)
            for iEnhanceSID in list(m_Enhance):
                # 这一步才会真正调 AttrChange 把属性挂上去
                oEnhanceCom._ApplyEnhance(iEnhanceSID)
            oItem.GS2CItemPropChange('Enhance', oEnhanceCom.GetAllEnhance())
        elif m_Enhance == 'random':
            oEnhanceCom.m_Enhance = {}
            oEnhanceCom.AddEnhance(1, 'GM')
        else:
            oEnhanceCom.m_Enhance = {}

        oInscriptionCom = oItem.GetComponent('Inscription')
        oInscriptionCom.m_Inscription.clear()
        for iInscription in (inscriptionList or []):
            oInscriptionCom.AppendInscription(iInscription)
        oInscriptionCom.AddInscription()

        targetContainer = oItem.GetTargetContainer(Master)
        oItem.PutToContainer(targetContainer, 'GM')
        return oItem

    @staticmethod
    def addTalents(heroId, iGrade, talentList):
        Master = Utils.getMaster(heroId)
        oTalentCon = Master.m_TalentCon
        for iTalent in talentList:
            oTalentCon.AddTalent(iTalent, iGrade, 'gm')

    @staticmethod
    def addRelics(heroId, relicList, iGrade=1):
        Master = Utils.getMaster(heroId)
        oRelicCon = Master.m_RelicCon
        for iRelic in relicList:
            oRelicCon.AddRelic(iRelic, 'gm', iGrade)

    @staticmethod
    def addBenedictions(heroId, BenedictionLst, benGrade=1):
        Master = Utils.getMaster(heroId)
        oBeCon = Master.m_BenedictionCon
        for iBenSID in BenedictionLst:
            oBeCon.AddBenediction(iBenSID, benGrade, 'gm')

    # ---------------------------------------------------------- 属性
    @staticmethod
    def setHeroAttr(heroId, attrName, iMul, iAdd):
        Utils.getMaster(heroId).AttrChange(attrName, iMul, iAdd, 'GM')

    @staticmethod
    def setHoldWeaponAttr(heroId, attrName, iMul, iAdd):
        oWeapon = Utils.getMaster(heroId).m_WieldCon.GetCurWeapon()
        oWeapon.AttrChange(attrName, iMul, iAdd, 'GM')

    # ---------------------------------------------------------- 状态 / 资源
    @staticmethod
    def relife(heroId):
        from cl_cscommondef import cs_fight
        Master = Utils.getMaster(heroId)
        Master.Relife({'Type': cs_fight.TYPE_RELIFE_GM})

    @staticmethod
    def addGSCash(heroId, iCount):
        Utils.getMaster(heroId).AddGSCash(iCount, 'gm')

    @staticmethod
    def addWarCash(heroId, iCount):
        Utils.getMaster(heroId).AddCash(iCount, 'gm')

    @staticmethod
    def AddMaxRelicRollNum(heroId, iCount):
        Utils.getMaster(heroId).AddMaxRelicRollNum(iCount)

    # ---------------------------------------------------------- 场景
    @staticmethod
    def CloneNpc(heroId, iNpc, iAutoAction=0):
        import cl_math
        Master = Utils.getMaster(heroId)
        oGame = Master.m_Game

        vOwner = Master.GetPos()
        vDir = Master.GetFacing()
        vTarget = cl_math.Vec3DisplaceDir(vOwner, vDir, 3.0)

        # Scene_GetSpace 返回元组，取第一个元素当落点
        ret = oGame.Scene_GetSpace(Master.m_Scene, vTarget)
        for value in ret:
            vTarget = value
            break

        # Lua 原文是 vDir[1], 0, vDir[2]；桥接会把下标减一，
        # 所以对应 Python 的 vDir[0] 和 vDir[1]
        dAddInfo = {'Pos': vTarget, 'Facing': (vDir[0], 0.0, vDir[1])}
        oNpc = oGame.m_ResMgr.CreateNpc(Master.m_Scene, iNpc, dAddInfo)

        if iAutoAction == 1 and getattr(oNpc, 'm_ActionFunc', None) is not None:
            oNpc.m_ActionFunc(oNpc, Master)
        return oNpc

    # ---------------------------------------------------------- 刷怪
    @staticmethod
    def buildMonsterAI(iAIParamLv=2, iAIMethod=0, bAggressive=False, dOverride=None):
        from cl_commondefines import MONSTERAI_TYPE_HATESEARCH, MONSTERAI_TYPE_DEFAULT
        from cl_resmgr.aitempparam import GetAIConfParam

        if iAIParamLv not in (1, 2, 3, 5, 6, 7):
            print('警告: AIParamLv %s 不在 g_AITempParam 里（只有 1/2/3/5/6/7），改用 2' % iAIParamLv)
            iAIParamLv = 2

        dAI = {'AIParamLv': iAIParamLv, 'AIMethod': iAIMethod}
        if bAggressive:
            dAI.update(GetAIConfParam(MONSTERAI_TYPE_DEFAULT, iAIParamLv))
        dAI.update(GetAIConfParam(MONSTERAI_TYPE_HATESEARCH, iAIParamLv))
        if dOverride:
            dAI.update(dOverride)
        return dAI

    @staticmethod
    def spawnMonsters(heroId, iMonsterSID, iCount=1, fRadius=5.0,
                      iGrade=0, fStartAngle=0.0, dAI=None, dExtInfo=None):
        import cl_math
        from cl_cscommondef import cs_fight

        Master = Utils.getMaster(heroId)
        oGame = Master.m_Game
        iScene = Master.m_Scene
        vOwner = Master.GetPos()
        vDir = Master.GetFacing()

        lstMonster = []
        iCount = max(1, int(iCount))
        for i in range(iCount):
            # 绕 Y 轴转一圈，把落点均匀铺开
            fAngle = fStartAngle + 360.0 * i / iCount
            vRot = cl_math.RotateAroundVector(vDir, (0.0, 1.0, 0.0), fAngle)
            vTarget = cl_math.Vec3DisplaceDir(vOwner, vRot, fRadius)

            # 和 CloneNpc 一样，先把落点校正到能站的地方
            ret = oGame.Scene_GetSpace(iScene, vTarget)
            for value in ret:
                vTarget = value
                break

            tFace = (-vRot[0], 0.0, -vRot[1])   # 朝向玩家
            oMonster = oGame.m_ResMgr.CreateMonster(
                iScene, iMonsterSID, vTarget, tFace,
                cs_fight.SIDE_TYPE_MONSTER, iGrade, dAI, None, dExtInfo)
            if oMonster:
                lstMonster.append(oMonster)

        print('刷怪 %s x%d -> 实际生成 %d 只' % (iMonsterSID, iCount, len(lstMonster)))
        return lstMonster

    @staticmethod
    def spawnMonsterAt(heroId, iMonsterSID, vPos, iGrade=0, tFace=None,
                       dAI=None, dExtInfo=None):
        from cl_cscommondef import cs_fight

        Master = Utils.getMaster(heroId)
        oGame = Master.m_Game
        ret = oGame.Scene_GetSpace(Master.m_Scene, vPos)
        for value in ret:
            vPos = value
            break
        return oGame.m_ResMgr.CreateMonster(
            Master.m_Scene, iMonsterSID, vPos, tFace,
            cs_fight.SIDE_TYPE_MONSTER, iGrade, dAI, None, dExtInfo)

    @staticmethod
    def listSceneMonsters(heroId, bOnlyAlive=1):
        Master = Utils.getMaster(heroId)
        oGame = Master.m_Game
        oScene = oGame.m_SceneMgr.GetScene(Master.m_Scene)
        if not oScene:
            return []
        lstID = []
        for iMonster in oScene.GetObjectsByType('Monster'):
            oMonster = oGame.GetObject(iMonster)
            if not oMonster:
                continue
            if bOnlyAlive and oMonster.IsDead():
                continue
            lstID.append(iMonster)
        return lstID

    @staticmethod
    def killAllMonsters(heroId, iMonsterSID=0):
        import cl_object.reason

        Master = Utils.getMaster(heroId)
        oGame = Master.m_Game
        oScene = oGame.m_SceneMgr.GetScene(Master.m_Scene)
        if not oScene:
            print('清场失败: 拿不到场景 %s' % Master.m_Scene)
            return 0

        oReason = cl_object.reason.CStrReason('GM', None, {})
        iKilled = 0
        for iMonster in list(oScene.GetObjectsByType('Monster')):
            oMonster = oGame.GetObject(iMonster)
            if not oMonster or oMonster.IsDead():
                continue
            if iMonsterSID and oMonster.m_SID != iMonsterSID:
                continue
            oMonster.Die(0, oReason)
            iKilled += 1

        print('清场: 干掉 %d 只怪' % iKilled)
        return iKilled

    @staticmethod
    def setWarNum(iNum):
        Utils.getGame().m_WarMgr.Set('GMPlayerCnt', iNum)

    @staticmethod
    def setRound(iRound):
        if iRound < 1 or iRound > 3:
            print('警告: 周目只有 1-3（普通/精英/噩梦），收到 %s' % iRound)
        Utils.getGame().m_WarMgr.m_Round = iRound

    @staticmethod
    def setCycle(iCycle):
        if iCycle < 0 or iCycle > 10:
            print('警告: 轮回范围是 0-10，收到 %s' % iCycle)
        Utils.getGame().m_WarMgr.m_Cycle = iCycle

    # ---------------------------------------------------------- 骰子
    @staticmethod
    def AddDice(heroId, iDiceSID, iDiceQuality):
        Master = Utils.getMaster(heroId)
        diceInfo = Master.m_DiceCon.GetDiceInfo(iDiceSID, iDiceQuality)
        oDice = Master.m_DiceCon.CreateDice(diceInfo, 'gm')
        Master.m_DiceCon.AddDiceToContainer(oDice, 'gm')
        return oDice

    @staticmethod
    def SetDiceAnchorPoints(heroId, iAnchorPoints):
        Utils.getMaster(heroId).m_DiceCon.SetAnchoringPoint(iAnchorPoints)

    @staticmethod
    def SetDiceEnergy(heroId, iEnergy):
        Utils.getMaster(heroId).m_DiceCon.ChangeDiceEnergy(iEnergy, 'gm', 1)

    # ---------------------------------------------------------- 第七赛季
    @staticmethod
    def AddS7Module(heroId, iModuleSID, iQuality=1, iStartPoint=0):
        from cl_seasonplay import season7

        # SP 没有全局上限。真正的约束是：
        #   - iQuality 必须是该符石 m_QualityConfig 里的键，否则 CreateModule 返回 None
        #   - 有效点数上限是 m_PointMax[iQuality]，逐个符石不同（常见 4~12）
        # 老脚本写的 "0-30" 是编的。
        if iStartPoint < 0:
            print('警告: Module SP 不能是负数，改用 0')
            iStartPoint = 0

        Master = Utils.getMaster(heroId)
        moduleData = {'SID': iModuleSID, 'QL': iQuality, 'SP': iStartPoint}
        oModule = season7.CreateModule(Master.m_Game, Master.m_SeasonCon, moduleData, 0)

        if not oModule:
            print('添加 Module 失败: 创建返回 None')
            return None

        Master.m_SeasonCon.AddS7Item(oModule, 'gm')
        print('成功添加 Module: SID=%s, Quality=%s, StartPoint=%s'
              % (iModuleSID, iQuality, iStartPoint))
        return oModule

    @staticmethod
    def AddS7Crystal(heroId, iCrystalSID, iTotalPoint=5,
                     bBreakLimit=False, iTargetMaxPoint=999):
        from cl_seasonplay import season7

        # CreateCrystal 的唯一硬约束是 TP 必须落在该符能的 m_CanChoosePoint 里，
        # 每个符能都不一样（237 个里有 94 个这张表是空的，压根造不出来）。
        # 老脚本写死的 "3-8" 和 baseTP=3 只对其中 53 个成立，其余会静默失败。
        Master = Utils.getMaster(heroId)
        clsCrystal = season7.GetCrystalPerformCls(iCrystalSID)
        if not clsCrystal:
            print('添加 Crystal 失败: 没有 SID %s 这个符能' % iCrystalSID)
            return None
        lstCanChoose = sorted(clsCrystal.m_CanChoosePoint)
        if not lstCanChoose:
            print('添加 Crystal 失败: %s 的 m_CanChoosePoint 是空的，GM 造不出来' % iCrystalSID)
            return None

        # 从可选点数里挑一个不超过目标值的做起点，剩下的靠 AddCrystalExtPoint 补
        baseTP = lstCanChoose[0]
        for p in lstCanChoose:
            if p <= iTotalPoint:
                baseTP = p
        if iTotalPoint < lstCanChoose[0]:
            print('警告: TP %s 低于该符能的最小可选点数 %s，改用后者'
                  % (iTotalPoint, lstCanChoose[0]))
            iTotalPoint = lstCanChoose[0]

        oCrystal = season7.CreateCrystal(
            Master.m_Game, Master.m_SeasonCon,
            {'SID': iCrystalSID, 'TP': baseTP}, 0)

        if not oCrystal:
            print('添加 Crystal 失败: 创建返回 None')
            return None

        # 突破上限要赶在进容器之前改
        if bBreakLimit:
            try:
                oCrystal.m_MaxPoint = iTargetMaxPoint
                print('突破限制: m_MaxPoint 设为 %s' % iTargetMaxPoint)
            except Exception as e:
                print('修改 m_MaxPoint 失败: %r' % (e,))

        try:
            Master.m_SeasonCon.AddS7Item(oCrystal, 'gm')
        except Exception as e:
            print('添加到容器失败: %r' % (e,))
            return None

        if iTotalPoint > baseTP:
            try:
                Master.m_SeasonCon.AddCrystalExtPoint(
                    'gm_bonus', oCrystal.m_ID, iTotalPoint - baseTP, iTargetMaxPoint)
                print('成功添加 Crystal: SID=%s, TotalPoint=%s%s'
                      % (iCrystalSID, iTotalPoint, ' (突破限制)' if bBreakLimit else ''))
            except Exception as e:
                print('添加点数失败: %r' % (e,))
        else:
            print('成功添加 Crystal: SID=%s, TotalPoint=%s' % (iCrystalSID, iTotalPoint))

        return oCrystal


# 模块调用兼容层：import Utils / import utils 后都可以直接 Utils.addWeapon(...)
# 或 utils.addWeapon(...)。小写模块名由 GMPro 的 Scripts importer 映射到本文件，
# 这里不额外部署一个仅大小写不同的 utils.py。
#
# getattr(Utils, name) 会从 staticmethod 取出原始函数对象；模块别名直接引用该
# 对象而不是包一层，因此两种入口的身份和行为完全相同。
for _utils_name in vars(Utils):
    if _utils_name.startswith('_'):
        continue
    _utils_value = getattr(Utils, _utils_name)
    if callable(_utils_value):
        globals()[_utils_name] = _utils_value
del _utils_name
del _utils_value


print('[Utils] 就绪，%d 个方法'
      % len([k for k in vars(Utils) if not k.startswith('_')]))
