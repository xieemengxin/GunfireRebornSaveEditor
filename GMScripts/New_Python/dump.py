# 把游戏运行时的东西导出到文件
#
# 移植自 OldLua 的 dump.lua / create_dump.lua
# 依赖：先执行 Utils.py（用到 getMaster 的部分才需要）
#
# 【注意】写文件是同步 I/O，几百个模块逐个写会很慢
# （selftest 早期版本就栽在这上面，跑了 205 秒）。
# 下面的函数都是攒好一次性写，别改回边算边写。

import os
import sys
import inspect

DUMP_DIR = os.path.join(os.getcwd(), 'Scripts', 'dump')


def _ensure_dir(path):
    if not os.path.isdir(path):
        os.makedirs(path)


def dump_text(name, text):
    """把一段文本写进 dump 目录。"""
    _ensure_dir(DUMP_DIR)
    path = os.path.join(DUMP_DIR, name)
    with open(path, 'w', encoding='utf-8', errors='replace') as f:
        f.write(text)
    return path


def dump_object(obj, name):
    """把一个对象的成员导出。"""
    return dump_text(name + '.txt', '\n'.join(
        '%-40s %r' % (k, v) for k, v in inspect.getmembers(obj)))


def dump_all_modules(name_filter=None):
    """把 sys.modules 里所有模块的成员逐个导出。

    name_filter: 只导出名字含该子串的，比如 'cl_' 只看游戏逻辑层。
                 不给的话几百个模块全导，会花一会儿。
    """
    _ensure_dir(DUMP_DIR)
    ok = 0
    failed = []
    for mod_name, mod in list(sys.modules.items()):
        if mod is None:
            continue
        if name_filter and name_filter not in mod_name:
            continue
        try:
            lines = ['%-40s %r' % (k, v) for k, v in inspect.getmembers(mod)]
            with open(os.path.join(DUMP_DIR, mod_name + '.txt'),
                      'w', encoding='utf-8', errors='replace') as f:
                f.write('\n'.join(lines))
            ok += 1
        except Exception as e:
            failed.append('%s: %r' % (mod_name, e))
    print('导出 %d 个模块 -> %s' % (ok, DUMP_DIR))
    if failed:
        print('失败 %d 个:' % len(failed))
        for x in failed[:10]:
            print('   ' + x)
    return ok


def dump_module_list(fileName='sys_modules.txt'):
    """只导出模块名清单，不含成员。快很多。"""
    return dump_text(fileName, '\n'.join(sorted(sys.modules.keys())))


# ---------------------------------------------------------------- 用例
# 取消注释使用
#
# dump_module_list()                      # 模块清单（快）
# dump_all_modules('cl_')                 # 只导游戏逻辑层
# dump_all_modules()                      # 全导（慢）
#
# heroId = 268437481
# Master = Utils.getMaster(heroId)
# dump_object(Master, 'Master')
# dump_object(Master.m_WandCon, 'WandCon')
# dump_object(Master.m_SeasonTaskMgr, 'SeasonTaskMgr')
#
# 令牌数据（原 create_dump.lua）
# print(Master.m_WandCon.GetCurWandData())
# dump_object(Master.m_WandCon.GetCurWand(), 'CurWand')


# ---------------------------------------------------------------- 反外挂相关
# 原 dump.lua 末尾那几段。留着是因为跟 docs/anticheat.md 的分析对得上。
#
# from steamlogin import defender
#
# print(defender.g_ScanRule)
#   -> 11 条窗口标题匹配规则：一修大师 / WeMod / Cheat Engine / 懒喵修改器 …
#      注意里面没有 bepinex，那条走的是 IL2CPP 侧的 scanruledata
#
# dump_object(defender.g_Defener, 'defender')       # 注意是 g_Defener，游戏拼错了
#
# 局内作弊检测组件
# oGame = Utils.getGame()
# checkcheat = oGame.m_WarMgr.m_Component.CheckCheatElement
# dump_object(checkcheat, 'CheckCheatElement')
# checkcheat.Release()        # 卸掉它。会不会被服务器发现没验证过，自己掂量
