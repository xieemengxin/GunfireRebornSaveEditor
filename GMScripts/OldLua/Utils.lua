Utils = {}
--获取Game对象
function Utils.getGame()
    local cl_framegame = GMP.importModule("cl_framegame")
    local lstAllGame = cl_framegame.GetAllGame()
    local oGame = nil
    for id, game in GMP.dictItems(lstAllGame) do
        print("Current Game:", GMP.toString(game))
        oGame = game
        break;
    end
    
    return oGame
end    

--获取Master对象
function Utils.getMaster(heroId)
    local oGame = Utils.getGame()
    local playerId = oGame.m_WarMgr.GetPlayerIDByHeroID(heroId)
    local Master = oGame.m_WarMgr.GetHeroByPlayer(playerId)
    
    return Master
end



--添加武器
function Utils.addWeapon(heroId,iSID,iGrade,inscriptionList,m_Enhance)
    local cl_item = GMP.importModule("cl_item")
    local oGame = Utils.getGame()
    local playerId = oGame.m_WarMgr.GetPlayerIDByHeroID(heroId)
    local Master = oGame.m_WarMgr.GetHeroByPlayer(playerId)
    local oItem = cl_item.CreateEquip(oGame,iSID,iGrade)

    local oEnhanceCom = oItem.GetComponent('Enhance')
    oEnhanceCom.m_Enhance = m_Enhance
    oEnhanceCom.AddEnhance(1,"GM")

    local oInscriptionCom = oItem.GetComponent('Inscription')
    oInscriptionCom.m_Inscription.clear()

    -- 获取列表长度
    local length = #inscriptionList
    -- 使用数字索引遍历 Python 列表
    for i = 1, length do
        local iInscription = inscriptionList[i]  -- 使用下标访问
        oInscriptionCom.AppendInscription(iInscription)
    end
    oInscriptionCom.AddInscription()
    local targetContainer = oItem.GetTargetContainer(Master)
    oItem.PutToContainer(targetContainer, 'GM')
end

--添加天赋
function  Utils.addTalents(heroId,iGrade,talentList)
    iGrade = iGrade or 1
    local cl_perform = GMP.importModule("cl_perform")
    local Master = Utils.getMaster(heroId)
    local oTalentCon = Master.m_TalentCon
    
    -- 获取列表长度
    local length = #talentList
    for i = 1,length do
        local iTalent = talentList[i]
        oTalentCon.AddTalent(iTalent,iGrade,"gm")
    end

end

--添加秘券
function Utils.addRelics(heroId,relicList,iGrade)
    iGrade = iGrade or 1
    local Master = Utils.getMaster(heroId)
    local oRelicCon = Master.m_RelicCon

    -- 获取列表长度
    local length = #relicList
    for i = 1,length do
        local iRelic = relicList[i]
        oRelicCon.AddRelic(iRelic, 'gm',iGrade)
    end

end

--添加灵佑
function Utils.addBenedictions(heroId,BenedictionLst,benGrade)
    benGrade = benGrade or 99
    local Master = Utils.getMaster(heroId)
    local oBeCon = Master.m_BenedictionCon

    -- 获取列表长度
    local length = #BenedictionLst
    for i = 1,length do
        local iBenSID = BenedictionLst[i]
        oBeCon.AddBenediction(iBenSID, benGrade,'gm')
    end

end

--修改人物属性(id,属性名称,倍率,添加值)
function Utils.setHeroAttr(heroId,attrName,iMul,iAdd)
    local Master = Utils.getMaster(heroId)
    Master.AttrChange(attrName,iMul,iAdd,"GM")
end

--修改手持武器属性(id,属性名称,倍率,添加值)
function Utils.setHoldWeaponAttr(heroId,attrName,iMul,iAdd)
    local Master = Utils.getMaster(heroId)
    local oWeapon = Master.m_WieldCon.GetCurWeapon()
    oWeapon.AttrChange(attrName,iMul,iAdd,"GM")
end

--复活某个玩家(id)
function Utils.relife(heroId)
    local cs_fight = GMP.importModule("cl_cscommondef.cs_fight")
    local Master = Utils.getMaster(heroId)
    local TYPE_RELIFE_GM = cs_fight.TYPE_RELIFE_GM
    local relifeReason = GMP.buildValue("{s:O}","Type",TYPE_RELIFE_GM)
    Master.Relife(relifeReason)
end


--添加精魄，金币
function Utils.addGSCash(heroId,iCount)
    local Master = Utils.getMaster(heroId)
    Master.AddGSCash(iCount,'gm')

end
function Utils.addWarCash(heroId,iCount)
    local Master = Utils.getMaster(heroId)
    Master.AddCash(iCount,'gm')
end

--增加秘券刷新次数
function Utils.AddMaxRelicRollNum(heroId,iCount)
    local Master = Utils.getMaster(heroId)
    Master.AddMaxRelicRollNum(iCount)
end


--添加NPC
function Utils.CloneNpc(heroId,iNpc,iAutoAction)
    iAutoAction = iAutoAction or 0
    local Master = Utils.getMaster(heroId)
    local oGame = Master.m_Game
    local oScene = oGame.m_SceneMgr.GetScene(Master.m_Scene)
    local cl_math = GMP.importModule("cl_math")
    local vOwner = Master.GetPos()
    local vDir = Master.GetFacing()
    local vTarget = cl_math.Vec3DisplaceDir(vOwner, vDir, 3.0)
    local ret = oGame.Scene_GetSpace(Master.m_Scene, vTarget)
    for key,value in GMP.tupleItems(ret) do
        vTarget = value
        break
    end 
    local dAddInfo = GMP.buildValue("{s:O, s:(OfO)}","Pos",vTarget,"Facing",vDir[1],0,vDir[2])
    local iScene = Master.m_Scene
    local oNpc = oGame.m_ResMgr.CreateNpc(iScene, iNpc, dAddInfo)
    if iAutoAction == 1 then 
        if oNpc.m_ActionFunc ~= nil then
            oNpc.m_ActionFunc(oNpc, Master)
        end
    end

end

-- 设置战场人数
function Utils.setWarNum(iNum)
    local oGame = Utils.getGame()
    local oWarMgr = oGame.m_WarMgr
    oWarMgr.Set('GMPlayerCnt', iNum)
end


-- 设置周目
function Utils.setRound(iRound)
    local oGame = Utils.getGame()
    local oWarMgr = oGame.m_WarMgr
    oWarMgr.m_Round = iRound
end


-- 添加骰子
function Utils.AddDice(heroId,iDiceSID,iDiceQuality)
    local Master1 = Utils.getMaster(heroId)
    --自定义骰子
    local diceInfo = Master1.m_DiceCon.GetDiceInfo(iDiceSID,iDiceQuality)
    local oDice = Master1.m_DiceCon.CreateDice(diceInfo, "fuck")
    Master1.m_DiceCon.AddDiceToContainer(oDice, "fuck")
end

-- 设置自己rool骰子的锚定点数
function Utils.SetDiceAnchorPoints(heroId,iAnchorPoints)
    local Master1 = Utils.getMaster(heroId)
    Master1.m_DiceCon.SetAnchoringPoint(iAnchorPoints)
end

-- 设置自己的骰子货币数量
function Utils.SetDiceEnergy(heroId,iEnergy)
    local Master1 = Utils.getMaster(heroId)
    Master1.m_DiceCon.ChangeDiceEnergy(iEnergy,"fuck",1)
end

-- 添加 S7 Module (符石/铭刻石头)
-- iStartPoint: 起始点数，有效范围 0-30
function Utils.AddS7Module(heroId, iModuleSID, iQuality, iStartPoint)
    iQuality = iQuality or 1
    iStartPoint = iStartPoint or 0

    -- 验证 SP 范围
    if iStartPoint < 0 or iStartPoint > 30 then
        print("警告: Module SP 超出有效范围 (0-30)，使用默认值 0")
        iStartPoint = 0
    end

    local Master = Utils.getMaster(heroId)
    local oGame = Master.m_Game
    local season7 = GMP.importModule("cl_seasonplay.season7")

    -- 构建 Module 数据字典
    -- 使用 Save() 返回的键名格式: 'SID', 'QL' (Quality), 'SP' (Start Point)
    local moduleData = GMP.buildValue("{s:i,s:i,s:i}", "SID", iModuleSID, "QL", iQuality, "SP", iStartPoint)

    -- 创建 Module 对象
    local oModule = season7.CreateModule(oGame, Master.m_SeasonCon, moduleData, 0)

    if oModule then
        -- 添加到容器
        Master.m_SeasonCon.AddS7Item(oModule, "lua_test")
        print("成功添加 Module: SID=" .. iModuleSID .. ", Quality=" .. iQuality .. ", StartPoint=" .. iStartPoint)
        return oModule
    else
        print("添加 Module 失败: 创建返回 None")
        return nil
    end
end

-- 添加 S7 Crystal (符能/槽位石头)
-- iTotalPoint: 总点数，默认范围 3-8
-- bBreakLimit: 是否突破最大限制，默认 false
-- iTargetMaxPoint: 突破限制时的目标最大点数，默认 999
function Utils.AddS7Crystal(heroId, iCrystalSID, iTotalPoint, bBreakLimit, iTargetMaxPoint)
    iTotalPoint = iTotalPoint or 5  -- 默认使用中间值 5
    bBreakLimit = bBreakLimit or false
    iTargetMaxPoint = iTargetMaxPoint or 999

    -- 验证 TP 范围（仅在不突破限制时）
    if not bBreakLimit then
        if iTotalPoint < 3 or iTotalPoint > 8 then
            print("警告: Crystal TP 超出有效范围 (3-8)，使用默认值 5")
            iTotalPoint = 5
        end
    end

    local Master = Utils.getMaster(heroId)
    local oGame = Master.m_Game
    local season7 = GMP.importModule("cl_seasonplay.season7")

    -- 构建 Crystal 数据字典（基础点数始终从 3 开始）
    local baseTP = 3
    local crystalData = GMP.buildValue("{s:i,s:i}", "SID", iCrystalSID, "TP", baseTP)

    -- 创建 Crystal 对象
    local oCrystal = season7.CreateCrystal(oGame, Master.m_SeasonCon, crystalData, 0)

    if not oCrystal then
        print("添加 Crystal 失败: 创建返回 None")
        return nil
    end

    -- 如果需要突破限制，在添加到容器前修改 m_MaxPoint
    if bBreakLimit then
        local success2, err2 = pcall(function()
            GMP.setattr(oCrystal, "m_MaxPoint", iTargetMaxPoint)
        end)
        if success2 then
            print("突破限制: m_MaxPoint 设置为 " .. iTargetMaxPoint)
        else
            print("修改 m_MaxPoint 失败: " .. GMP.toString(err2))
        end
    end

    -- 添加到容器
    local success3, err3 = pcall(function()
        Master.m_SeasonCon.AddS7Item(oCrystal, "lua_test")
    end)
    if not success3 then
        print("添加到容器失败: " .. GMP.toString(err3))
        return nil
    end

    -- 使用 AddCrystalExtPoint 增加点数到目标值
    if iTotalPoint > baseTP then
        local pointsToAdd = iTotalPoint - baseTP
        local success4, err4 = pcall(function()
            Master.m_SeasonCon.AddCrystalExtPoint("gm_bonus", oCrystal.m_ID, pointsToAdd, iTargetMaxPoint)
        end)
        if success4 then
            print("成功添加 Crystal: SID=" .. iCrystalSID .. ", TotalPoint=" .. iTotalPoint .. (bBreakLimit and " (突破限制)" or ""))
        else
            print("添加点数失败: " .. GMP.toString(err4))
        end
    else
        print("成功添加 Crystal: SID=" .. iCrystalSID .. ", TotalPoint=" .. iTotalPoint)
    end

    return oCrystal
end

return Utils