require("Utils")
GMP.importModule("cl_resmgr")
GMP.importModule("cl_servant")

local heroId = 268437481
local oGame = Utils.getGame(heroId)
local Master = Utils.getMaster(heroId)

--构建小玖主人信息
local servantInfo = GMP.buildValue("{s:i}","Owner",heroId)
local iScene = Master.m_Scene
local oServant = oGame.m_ResMgr.CreateServant(iScene, 301, servantInfo)