# 场景相关：NPC / 侍从 / 战场人数 / 周目
#
# 合并自 OldLua 的 addNpc.lua / servant.lua / gameDiff.lua
# 依赖：先执行 Utils.py

heroId = 268437481


# ---------------------------------------------------------------- NPC
# 在玩家前方 3 米生成。iAutoAction=1 会立刻触发它的 m_ActionFunc。
iNpc = 1018
iAutoAction = 0
Utils.CloneNpc(heroId, iNpc, iAutoAction)


# ---------------------------------------------------------------- 侍从（小玖）
# import cl_resmgr
# import cl_servant
#
# Master = Utils.getMaster(heroId)
# oGame = Master.m_Game
# # Lua 版是 GMP.buildValue("{s:i}", "Owner", heroId)
# servantInfo = {'Owner': heroId}
# oServant = oGame.m_ResMgr.CreateServant(Master.m_Scene, 301, servantInfo)


# ---------------------------------------------------------------- 战场人数
# 影响刷怪数量和掉落。Lua 版这两段要分开执行，Python 这边没这个限制。
# Utils.setWarNum(8)


# ---------------------------------------------------------------- 周目
# Utils.setRound(8)

print('[scene] 完成')
