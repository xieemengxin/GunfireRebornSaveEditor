# 赛季任务
#
# 移植自 OldLua 的 season.lua / seaonTask.lua
# 依赖：先执行 Utils.py

heroId = 268437481
Master = Utils.getMaster(heroId)
seasonTaskMgr = Master.m_SeasonTaskMgr


# ---------------------------------------------------------------- 一键完成
# Lua 版是 50 行手写的 AddTaskValue(1001..1050)，Python 直接 range。
# 值给得夸张一点，保证越过任何档位的阈值。
TASK_ID_RANGE = range(1001, 1051)
BIG_VALUE = 10 ** 23

for iTaskID in TASK_ID_RANGE:
    seasonTaskMgr.AddTaskValue(iTaskID, BIG_VALUE)

print('[season] 已推进 %d 个任务' % len(TASK_ID_RANGE))


# ---------------------------------------------------------------- 查看任务
# 原 seaonTask.lua：遍历任务看奖励结构
#
# import inspect
# for iTaskID, task in seasonTaskMgr.m_SeasonTask.items():
#     print('%s -> %r' % (iTaskID, task.m_Reward))


# ---------------------------------------------------------------- 赛季模块总览
# import cl_season
# members(cl_season)          # 需要先执行 inspect_helper.py
