--设置战场人数  两段代码分开执行
require("Utils")
local iCnt = 8
local heroId = 268437481
local Master = Utils.getMaster(heroId)
local oWarMgr = Master.m_Game.m_WarMgr
oWarMgr.Set('GMPlayerCnt', iCnt)



--设置周目  两段代码分开执行
require("Utils")
local iRound = 8
local heroId = 268437481
local Master = Utils.getMaster(heroId)
Master.m_Game.m_WarMgr.m_Round = iRound