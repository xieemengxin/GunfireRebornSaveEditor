# 令牌 / 魂玉 / 令牌词条
#
# 移植自 OldLua/wand.lua
# 依赖：先执行 Utils.py

heroId = 268437481
Master = Utils.getMaster(heroId)


# ---------------------------------------------------------------- 令牌
wandId = 1005      # 令牌 SID
wandLevel = 3      # 等级
Master.m_WandCon.AddWand(wandId, wandLevel, 'GM')


# ---------------------------------------------------------------- 魂玉
compId = 2033      # 魂玉 SID
compLevel = 3      # 等级
compNum = 99       # 个数
Master.m_WandCon.AddBagComp(compId, compLevel, compNum, 'GM')


# ---------------------------------------------------------------- 令牌词条
# 注意：得先装上令牌，m_CurWand 才有值。
# AddWandAbility(iWand, iAbility, iQuality=0, iFloatingRange=0, sReason='')
iWand = Master.m_WandCon.m_CurWand
iQuality = 4
iFloatingRange = 9999
for iAbility in (51251, 51252):
    Master.m_WandCon.AddWandAbility(iWand, iAbility, iQuality, iFloatingRange, 'GM')

print('[wand] 完成: 令牌 %s Lv%s, 魂玉 %s x%s' % (wandId, wandLevel, compId, compNum))
