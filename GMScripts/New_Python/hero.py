# 英雄相关：武器 / 天赋 / 秘卷 / 灵佑 / 属性 / 复活 / 货币
#
# 合并自 OldLua 的 weapon.lua / talent.lua / weaponAttr.lua / demo.lua
# 依赖：先执行 Utils.py
#
# 用法：改下面的参数，然后整个文件执行。不需要的段落删掉或注释掉。

heroId = 268437481


# ---------------------------------------------------------------- 武器
# Lua 版这里要 GMP.buildValue("[i,i,i,i,i,i]", ...) 和
# GMP.buildValue("{i:{s:(i,i)}}", 13804, "AttSpeed", 3000, 0)
# 才能造出 Python 的 list/dict，现在直接写字面量。
iSID = 1010                 # 武器 SID
iGrade = 10                 # 品质
inscriptionList = [13051, 4820, 4849, 4904, 4865, 4819]     # 铭文
m_Enhance = {13804: {'AttSpeed': (3000, 0)}}                # 强化：属性 -> (值, ?)

Utils.addWeapon(heroId, iSID, iGrade, inscriptionList, m_Enhance)


# ---------------------------------------------------------------- 天赋
# Utils.addTalents(heroId, 10, [1301, 1302])


# ---------------------------------------------------------------- 秘卷 / 灵佑
# Utils.addRelics(heroId, [5856, 5857], iGrade=1)
# Utils.addBenedictions(heroId, [2001, 2002], benGrade=99)


# ---------------------------------------------------------------- 属性
# AttrChange(sAttr, iMul, iAdd, sKey, iRefresh=1, iSave=0, iPreExclude=0)
# Utils.setHoldWeaponAttr(heroId, 'Att', 1, 1)        # 手持武器攻击
# Utils.setHeroAttr(heroId, 'HP', 9999999, 999999)    # 血量


# ---------------------------------------------------------------- 状态 / 货币
# Utils.relife(heroId)                    # 原地复活
# Utils.addGSCash(heroId, 999999)         # 精魄（局外）
# Utils.addWarCash(heroId, 999999)        # 金币（局内）
# Utils.AddMaxRelicRollNum(heroId, 99)    # 秘卷刷新次数上限

print('[hero] 完成')
