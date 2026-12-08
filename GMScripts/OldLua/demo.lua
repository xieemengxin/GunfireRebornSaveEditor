
--组参1
require("Utils")
local heroId = 268437481
local iSID = 1010
local iGrade = 10
local inscriptionList = GMP.buildValue("[i,i,i,i,i,i]",13051,4820,4849,4904,4865,4819)
local m_Enhance = GMP.buildValue("{i:{s:(i,i)}}",13804,"AttSpeed",3000,0)
Utils.addWeapon(heroId,iSID,iGrade,inscriptionList,m_Enhance)



--组参2
require("Utils")
local heroId = 268437481
local iSID = 1010
local iGrade = 10

local inscriptionList1 = GMP.toPyAuto({13051,4820,4849,4904,4865,4819})
local inscriptionList2 = GMP.list(13051,4820,4849,4904,4865,4819)
print(GMP.toString(inscriptionList1))
print(GMP.toString(inscriptionList2))

local attrTuple1 = GMP.toPyAuto({3000,0},'tuple')
local attrTuple2 = GMP.tuple(3000,0)
print(GMP.toString(attrTuple1))
print(GMP.toString(attrTuple2))

--不生效
local m_EnhanceDict1 = GMP.toPyAuto({
    [13804]={
        AttSpeed = attrTuple1
    }
})
--生效
local m_EnhanceDict2 = GMP.dict(
    13804,GMP.dict(
        "AttSpeed",attrTuple1
    )
)
print(GMP.toString(m_EnhanceDict1))
print(GMP.toString(m_EnhanceDict2))


---假设 python dict如下 {13804: {'AttSpeed': (999999, 999999)}} 则lua代码如下
local d1 = GMP.dict(
    13804, GMP.dict(
        "AttSpeed",GMP.tuple(999999,999999)
    )
)
---假设 python dict如下 {13804: {'AttSpeed': [999999, 999999]}} 则lua代码如下
local d2 = GMP.dict(
    13804, GMP.dict(
        "AttSpeed",GMP.list(999999,999999)
    )
)



-------------定义模块语法，推荐文件名与模块名相同
Utils = {}

--获取Master对象
function Utils.getMaster(heroId)
    local cl_framegame = GMP.importModule("cl_framegame")
    local lstAllGame = cl_framegame.GetAllGame()
    local oGame = lstAllGame[1]
    local playerId = oGame.m_WarMgr.GetPlayerIDByHeroID(heroId)
    local Master = oGame.m_WarMgr.GetHeroByPlayer(playerId)
    
    return Master
end

--获取Game对象
function Utils.getGame(heroId)
    local cl_framegame = GMP.importModule("cl_framegame")
    local lstAllGame = cl_framegame.GetAllGame()
    local oGame = lstAllGame[1]
    
    return oGame
end    

--添加武器
function Utils.addWeapon(heroId,iSID,iGrade,inscriptionList,m_Enhance)
    local cl_framegame = GMP.importModule("cl_framegame")
    local cl_item = GMP.importModule("cl_item")
    local lstAllGame = cl_framegame.GetAllGame()
    local oGame = lstAllGame[1]
    local playerId = oGame.m_WarMgr.GetPlayerIDByHeroID(heroId)
    local Master = oGame.m_WarMgr.GetHeroByPlayer(playerId)
    local oItem = cl_item.CreateEquip(oGame,iSID,iGrade)

    local oEnhanceCom = oItem.GetComponent('Enhance')
    oEnhanceCom.m_Enhance = m_Enhance
    oEnhanceCom.AddEnhance(1,"Test")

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


return Utils


---遍历迭代器
-- 使用方法示例
local sys = GMP.importModule("sys")
local modules = sys.modules

-- 检查对象类型
print("模块字典类型:", GMP.pyType(modules))

-- 迭代字典
for name, module in GMP.dictItems(modules) do
    print("模块名:", GMP.toString(name))
    print("模块类型:", GMP.pyType(module))
end

for name, module in GMP.dictItems(modules) do
    print("模块名:", GMP.toString(name))
    print("模块类型:", GMP.pyType(module))
end

-- 处理列表
local builtins = GMP.importModule("builtins")
local dir_list = builtins.dir(modules)
for i, name in GMP.listItems(dir_list) do
    print(i, ":", GMP.toString(name))
end

-- 自动选择迭代器
for k, v in GMP.items(modules) do
    -- 处理任何Python可迭代对象
    print(k, v)
end
-----------------模块结束-------------------