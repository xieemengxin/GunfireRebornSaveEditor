# 给英雄挂状态（buff/debuff）
#
# 移植自 OldLua/state.lua
# 依赖：先执行 Utils.py
#
# 相关签名：
#   cl_state.AddState(oTarget, iState, iTimeType, iTime, dState, bIsFollowState=False)
#   cl_state.AddCount(oState, oTarget, iCnt)

import cl_state
import cl_only
import cl_commondefines
import cl_object

heroId = 268437481
SID = 33625
iTime = 0          # 0 = 永久；非 0 = 限时（单位秒，会转成帧）
iCount = 999999    # 计数型状态的层数，不需要就把最后那段注释掉

Master = Utils.getMaster(heroId)

# iTime 为 0 走永久，否则走限时
iTimeType = (cl_commondefines.STATE_TIME_FOREVER if iTime == 0
             else cl_commondefines.STATE_TIME_LIMIT)
frame = cl_only.Time2Frame(iTime)

# Lua 版是 GMP.buildValue("{s:O,s:O,s:O}", "AID",..., "RS",..., "arg",...)
dState = {
    'AID': Master.m_ID,
    'RS': cl_object.reason.CStrReason('GM'),
    'arg': {},
}

oState = cl_state.AddState(Master, SID, iTimeType, frame, dState)
oState.Enable(Master)

# 计数型状态才需要这句
cl_state.AddCount(oState, Master, iCount)

print('[state] 已挂 SID=%s, %s' % (SID, '永久' if iTime == 0 else '%s 秒' % iTime))
