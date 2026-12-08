require("Utils")
local inspect = GMP.importModule("inspect")
local builtins = GMP.importModule("builtins")
local heroId = 268437481
local Master = Utils.getMaster(heroId)
local cl_state = GMP.importModule("cl_state")
local cl_only = GMP.importModule("cl_only")
local cl_commondefines = GMP.importModule("cl_commondefines")
local cl_object = GMP.importModule("cl_object")
--[11:23:35] cl_state.AddState(oTarget, iState, iTimeType, iTime, dState, bIsFollowState=False)
--[11:23:35] cl_state.AddCount(oState, oTarget, iCnt)

local SID = 33625
--如果是限时的 这里设置0
local iTime = 0
local iTimeType = cl_commondefines.STATE_TIME_LIMIT
local reason = cl_object.reason.CStrReason("GM")
local arg = GMP.buildValue("{}")
local dState = GMP.buildValue("{s:O,s:O,s:O}","AID",Master.m_ID,"RS",reason,"arg",arg)
local frame = cl_only.Time2Frame(iTime)


--如果是限时的
if iTime == 0 then
    iTimeType = cl_commondefines.STATE_TIME_FOREVER
end 

local oState = cl_state.AddState(Master, SID, iTimeType, frame, dState)
oState.Enable(Master)

--如果是计数的，打开这一条
cl_state.AddCount(oState, Master, 999999)
