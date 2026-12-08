# 第七赛季：Module（符石）/ Crystal（符能）
#
# 合并自 OldLua 的 m_SeasonCon.lua / createMaxCrystal.lua /
# enhanceCrystal.lua / testEnhanceCrystal.lua / testUtilsAdd.lua
# 依赖：先执行 Utils.py
#
# ------------------------------------------------------------------
# 数据格式（靠 inspect_helper.save_format 从现有对象的 Save() 问出来的）
#
#   Module : {'SID': 符石SID, 'QL': 品质, 'SP': 起始点数}
#            SP 有效范围 0-30
#   Crystal: {'SID': 符能SID, 'TP': 总点数}
#            TP 正常范围 3-8；创建时只能给 3，多的靠 AddCrystalExtPoint 加
#
# 创建函数：
#   season7.CreateModule(oGame, oSeasonCon, dData, 0)
#   season7.CreateCrystal(oGame, oSeasonCon, dData, 0)
# 入包：
#   oSeasonCon.AddS7Item(obj, sReason)
# ------------------------------------------------------------------

heroId = 268437487


# ---------------------------------------------------------------- 常规添加
# 大多数情况用 Utils 里封好的就够了
oModule = Utils.AddS7Module(heroId, 2093, iQuality=1, iStartPoint=10)
oCrystal = Utils.AddS7Crystal(heroId, 1012, iTotalPoint=8)


# ---------------------------------------------------------------- 突破上限
# m_MaxPoint 必须在进容器**之前**改，进去之后再改不生效。
# oBig = Utils.AddS7Crystal(heroId, 1012, iTotalPoint=50,
#                           bBreakLimit=True, iTargetMaxPoint=999)


# ---------------------------------------------------------------- 手工流程
# 想自己控制每一步的话，展开下面这段（等价于 createMaxCrystal.lua）
#
# from cl_seasonplay import season7
#
# Master = Utils.getMaster(heroId)
# oGame = Master.m_Game
#
# # 1) 建基础 Crystal，TP 固定给 3
# oC = season7.CreateCrystal(oGame, Master.m_SeasonCon, {'SID': 1012, 'TP': 3}, 0)
# print('创建: ID=%s, 初始 m_MaxPoint=%s' % (oC.m_ID, oC.m_MaxPoint))
#
# # 2) 改上限（进容器前）
# oC.m_MaxPoint = 999
#
# # 3) 入包
# Master.m_SeasonCon.AddS7Item(oC, 'gm')
#
# # 4) 加点数到目标值
# Master.m_SeasonCon.AddCrystalExtPoint('gm_bonus', oC.m_ID, 47, 999)
#
# print('结果: TotalPoint=%s, PointInfo=%r, ExtPointInfo=%r'
#       % (oC.m_TotalPoint, oC.m_PointInfo, oC.m_ExtPointInfo))


# ---------------------------------------------------------------- 校验
# 原 testUtilsAdd.lua 的核心：确认对象真的进容器了
#
# Master = Utils.getMaster(heroId)
# if oModule:
#     print('Module 在容器中: %s' % (oModule.m_ID in Master.m_SeasonCon.m_Module))
#     print('  m_Point = %s' % oModule.m_Point)
# if oCrystal:
#     print('Crystal 在容器中: %s' % (oCrystal.m_ID in Master.m_SeasonCon.m_Crystal))
#     print('  m_TotalPoint = %s' % oCrystal.m_TotalPoint)


# ---------------------------------------------------------------- 摸索接口
# 不确定某个方法怎么用时（原 enhanceCrystal.lua 干的事）：
#
# sigs(oCrystal, 'AddPoint', 'AddExtPoint', 'SetPoint', 'Save')
# save_format(Master.m_SeasonCon.m_Crystal)
