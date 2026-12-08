# 对象分析工具
#
# 合并自 OldLua 的 m_Master.lua / Pet.lua / ExWeapon.lua / s7Stone.lua /
# cl_item.lua / create_dump.lua / testSaveFormat.lua ——
# 那几个文件干的是同一件事：inspect.getmembers + inspect.signature。
# 整理成几个能复用的函数，比每次复制粘贴强。
#
# 依赖：先执行 Utils.py

import inspect


def members(obj, filter_prefix=None, show_value=False, limit=0):
    """列出对象的成员。

    filter_prefix: 只看某个前缀的，比如 'm_' 看数据成员、'Add' 看添加类方法
    show_value:    连值一起打（对象多时会很长）
    limit:         最多打几个，0 表示不限
    """
    rows = []
    for name, val in inspect.getmembers(obj):
        if name.startswith('__'):
            continue
        if filter_prefix and not name.startswith(filter_prefix):
            continue
        if callable(val):
            try:
                rows.append('%-38s %s' % (name, inspect.signature(val)))
            except (TypeError, ValueError):
                rows.append('%-38s (取不到签名)' % name)
        elif show_value:
            s = repr(val)
            rows.append('%-38s = %s' % (name, s[:120] + ('...' if len(s) > 120 else '')))
        else:
            rows.append('%-38s : %s' % (name, type(val).__name__))
        if limit and len(rows) >= limit:
            rows.append('... (还有更多，limit=%d 截断)' % limit)
            break
    print('\n'.join(rows))
    return len(rows)


def sig(func):
    """打一个方法的签名。取不到就说取不到，不抛异常。"""
    try:
        s = '%s%s' % (getattr(func, '__name__', '?'), inspect.signature(func))
        print(s)
        return s
    except (TypeError, ValueError) as e:
        print('取不到签名: %r' % (e,))
        return None


def sigs(obj, *names):
    """一次打多个方法的签名。

    用例：sigs(Master.m_DiceCon, 'AddDice', 'RollDice', 'SetAnchoringPoint')
    """
    for n in names:
        f = getattr(obj, n, None)
        if f is None:
            print('%-30s <不存在>' % n)
            continue
        try:
            print('%-30s %s' % (n, inspect.signature(f)))
        except (TypeError, ValueError):
            print('%-30s (取不到签名)' % n)


def save_format(container, limit=1):
    """看容器里对象的 Save() 输出格式。

    造数据前先拿这个确认字段名 —— S7 的 Module/Crystal 就是靠它
    问出 SID / QL / SP / TP 这几个键的。

    用例：save_format(Master.m_SeasonCon.m_Module)
    """
    n = 0
    for key, obj in container.items():
        print('--- ID: %r ---' % (key,))
        try:
            print('Save 签名: %s' % inspect.signature(obj.Save))
        except (TypeError, ValueError, AttributeError):
            print('Save 签名: 取不到')
        try:
            print('Save() 返回: %r' % (obj.Save(),))
        except Exception as e:
            print('Save() 调用失败: %r' % (e,))
        n += 1
        if limit and n >= limit:
            break
    if n == 0:
        print('容器是空的')
    return n


# ---------------------------------------------------------------- 用例
# 下面几行是原来那批分析脚本的等价写法，取消注释即可用。
#
# heroId = 268437487
# Master = Utils.getMaster(heroId)
#
# members(Master)                                  # 英雄全部成员（很长）
# members(Master, filter_prefix='m_')              # 只看数据成员
# members(Master.m_HeroSidePetCon)                 # 宠物容器（原 Pet.lua）
# members(Master.m_ExWeaponCon)                    # 副武器容器（原 ExWeapon.lua）
# members(Master.m_WandCon)                        # 令牌容器（原 create_dump.lua）
#
# sig(Master.AttrChange)
#   -> AttrChange(sAttr, iMul, iAdd, sKey, iRefresh=1, iSave=0, iPreExclude=0)
#
# import cl_item
# sig(cl_item.CreateTemp)                          # 原 cl_item.lua
#   -> CreateTemp(oGame, iItemSID, dData=None)
#
# 骰子容器的一堆方法（原 Dice.lua 里那串注释掉的 signature 调用）
# sigs(Master.m_DiceCon,
#      'AddDice', 'AddDicePoints', 'AddDiceToContainer', 'CreateDice',
#      'GetDiceBySID', 'GetDiceData', 'GetDiceInfo', 'ChangeDiceEnergy',
#      'SetDicePoint', 'RewardDice', 'RollDice', 'SetAnchoringPoint',
#      'AutoChoosePoint', 'AddCarrySpecItem', 'AddAssembleNum',
#      'AddMaxAssemblyNum', 'GetSpecialItemInfo', 'AssembleDice')
#
# save_format(Master.m_SeasonCon.m_Module)         # 原 testSaveFormat.lua
# save_format(Master.m_SeasonCon.m_Crystal)

print('[inspect_helper] 就绪: members / sig / sigs / save_format')
