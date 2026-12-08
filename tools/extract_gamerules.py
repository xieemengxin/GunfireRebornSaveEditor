#!/usr/bin/env python3
"""从反编译的游戏代码里抽取权威数值，产出 public/db/gamerules.json。

为什么要这个：db/*.json 是给客户端做展示用的，很多关键数值根本不在里面
——强化模组的属性和取值区间在 cl_perform/weaponenhance/p138xx.py，
灵佑/秘券/天赋的等级上限在 cl_platformdata/pc/*/pXXXX.py 的 m_MaxLevel，
令牌词条的浮动区间在 cl_wardata/wm3001.py 的赛季配置里。
之前照着 db 猜出来的默认值有一半是错的。

    python3 tools/extract_gamerules.py [反编译根目录] [输出文件]

默认从 ../decompiled_data1_full/clientlogic 读，写到 public/db/gamerules.json。
"""
import ast
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_SRC = os.path.normpath(os.path.join(HERE, '../../decompiled_data1_full/clientlogic'))
DEFAULT_OUT = os.path.normpath(os.path.join(HERE, '../public/db/gamerules.json'))


# ───────────────────────────────────────── 常量表

def collect_constants(root):
    """把 cl_commondefines / cl_cscommondef 里的模块级常量全收进一个字典。

    这些文件是 `NAME = 字面量` 的堆砌，按依赖顺序多跑几遍就能把互相引用的也解出来。
    """
    consts = {}
    files = []
    for pkg in ('cl_cscommondef', 'cl_commondefines'):
        d = os.path.join(root, pkg)
        if not os.path.isdir(d):
            continue
        files += [os.path.join(d, f) for f in sorted(os.listdir(d)) if f.endswith('.py')]

    for _ in range(4):  # 迭代收敛，处理常量之间的相互引用
        changed = False
        for path in files:
            try:
                tree = ast.parse(open(path, encoding='utf-8', errors='replace').read())
            except SyntaxError:
                continue
            for node in tree.body:
                if not isinstance(node, ast.Assign) or len(node.targets) != 1:
                    continue
                tgt = node.targets[0]
                if not isinstance(tgt, ast.Name):
                    continue
                if tgt.id in consts:
                    continue
                val = safe_eval(node.value, consts)
                if val is not UNRESOLVED:
                    consts[tgt.id] = val
                    changed = True
        if not changed:
            break
    return consts


UNRESOLVED = object()


def safe_eval(node, consts):
    """只求值字面量、已知常量和它们的简单组合。碰到函数调用之类一律放弃。"""
    try:
        return ast.literal_eval(node)
    except (ValueError, SyntaxError, TypeError):
        pass

    if isinstance(node, ast.Name):
        return consts.get(node.id, UNRESOLVED)
    if isinstance(node, ast.Attribute):
        return UNRESOLVED
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
        v = safe_eval(node.operand, consts)
        return -v if isinstance(v, (int, float)) else UNRESOLVED
    if isinstance(node, (ast.Tuple, ast.List)):
        out = []
        for e in node.elts:
            v = safe_eval(e, consts)
            if v is UNRESOLVED:
                return UNRESOLVED
            out.append(v)
        return tuple(out) if isinstance(node, ast.Tuple) else out
    if isinstance(node, ast.Dict):
        out = {}
        for k, v in zip(node.keys, node.values):
            if k is None:
                return UNRESOLVED
            kk = safe_eval(k, consts)
            vv = safe_eval(v, consts)
            if kk is UNRESOLVED or vv is UNRESOLVED:
                return UNRESOLVED
            out[kk] = vv
        return out
    if isinstance(node, ast.BinOp):
        l = safe_eval(node.left, consts)
        r = safe_eval(node.right, consts)
        if l is UNRESOLVED or r is UNRESOLVED:
            return UNRESOLVED
        try:
            if isinstance(node.op, ast.Add):
                return l + r
            if isinstance(node.op, ast.Sub):
                return l - r
            if isinstance(node.op, ast.Mult):
                return l * r
            if isinstance(node.op, ast.BitOr):
                return l | r
        except TypeError:
            return UNRESOLVED
    return UNRESOLVED


def class_attrs(path, consts, want):
    """把一个 pXXXX.py 里 class 的指定类属性解出来。"""
    try:
        tree = ast.parse(open(path, encoding='utf-8', errors='replace').read())
    except SyntaxError:
        return None
    for node in tree.body:
        if not isinstance(node, ast.ClassDef):
            continue
        out = {}
        for stmt in node.body:
            if not isinstance(stmt, ast.Assign) or len(stmt.targets) != 1:
                continue
            tgt = stmt.targets[0]
            if not isinstance(tgt, ast.Name) or tgt.id not in want:
                continue
            v = safe_eval(stmt.value, consts)
            if v is not UNRESOLVED:
                out[tgt.id] = v
        if out:
            return out
    return None


def module_consts(path, consts, want):
    """模块级常量（比如 comenhance.py 的 MAX_ENHANCE_NUM）。"""
    out = {}
    try:
        tree = ast.parse(open(path, encoding='utf-8', errors='replace').read())
    except (SyntaxError, FileNotFoundError):
        return out
    for node in tree.body:
        if not isinstance(node, ast.Assign) or len(node.targets) != 1:
            continue
        tgt = node.targets[0]
        if isinstance(tgt, ast.Name) and tgt.id in want:
            v = safe_eval(node.value, consts)
            if v is not UNRESOLVED:
                out[tgt.id] = v
    return out


def brace_block(src, marker):
    """从 `marker = {` 起按花括号配对截出整块内容。

    不能用 `\n    }` 这种缩进规则找结尾——w1001.py 里 m_LevelInfo 的收尾是
    `}) }` 挤在同一行的。
    """
    i = src.find(marker)
    if i < 0:
        return ''
    i = src.find('{', i)
    if i < 0:
        return ''
    depth = 0
    for j in range(i, len(src)):
        c = src[j]
        if c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                return src[i + 1:j]
    return ''


def top_level_int_keys(block):
    """取一层花括号内的顶层整数键（跳过嵌套的括号里的数字）。"""
    keys = []
    depth = 0
    i = 0
    n = len(block)
    while i < n:
        c = block[i]
        if c in '([{':
            depth += 1
        elif c in ')]}':
            depth -= 1
        elif depth == 0 and c.isdigit():
            j = i
            while j < n and block[j].isdigit():
                j += 1
            k = j
            while k < n and block[k] in ' \t':
                k += 1
            if k < n and block[k] == ':':
                keys.append(int(block[i:j]))
            i = j
            continue
        i += 1
    return sorted(set(keys))


def module_consts_call(path, consts, name):
    """取模块级常量，允许它被 ReadOnly({...}) 这类调用包一层。"""
    try:
        tree = ast.parse(open(path, encoding='utf-8', errors='replace').read())
    except (SyntaxError, FileNotFoundError):
        return None
    for node in tree.body:
        if not isinstance(node, ast.Assign) or len(node.targets) != 1:
            continue
        tgt = node.targets[0]
        if not isinstance(tgt, ast.Name) or tgt.id != name:
            continue
        val = node.value
        # ReadOnly({...}) / dict({...}) —— 只关心里面那个字面量
        if isinstance(val, ast.Call) and val.args:
            val = val.args[0]
        v = safe_eval(val, consts)
        return None if v is UNRESOLVED else v
    return None


def jsonable(v):
    """dict 的键可能是 int/tuple，转成 JSON 能吃的形式。"""
    if isinstance(v, dict):
        return {str(k): jsonable(x) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [jsonable(x) for x in v]
    return v


def scan_dir(root, sub, prefix, consts, want):
    d = os.path.join(root, 'cl_platformdata/pc', sub)
    out = {}
    if not os.path.isdir(d):
        return out
    for fn in sorted(os.listdir(d)):
        if not fn.startswith(prefix) or not fn.endswith('.py'):
            continue
        rec = class_attrs(os.path.join(d, fn), consts, want)
        if not rec or 'm_SID' not in rec:
            continue
        out[int(rec['m_SID'])] = rec
    return out


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_SRC
    out_path = sys.argv[2] if len(sys.argv) > 2 else DEFAULT_OUT
    if not os.path.isdir(root):
        raise SystemExit(f'找不到反编译目录：{root}')

    consts = collect_constants(root)
    print(f'常量表 {len(consts)} 项')

    rules = {}

    # ── 强化模组：属性名和 (倍率下限, 倍率上限, 加值下限, 加值上限)
    enh_dir = os.path.join(root, 'cl_perform/weaponenhance')
    enhance = {}
    for fn in sorted(os.listdir(enh_dir)):
        if not fn.startswith('p') or not fn.endswith('.py'):
            continue
        rec = class_attrs(os.path.join(enh_dir, fn), consts,
                          {'m_SID', 'm_Name', 'm_EnhanceAttr', 'm_ExcludeList', 'm_LimitList'})
        if not rec or 'm_SID' not in rec:
            continue
        attrs = rec.get('m_EnhanceAttr') or {}
        excl = rec.get('m_ExcludeList') or ()
        lim = rec.get('m_LimitList') or ()
        enhance[str(rec['m_SID'])] = {
            'name': rec.get('m_Name', ''),
            # {属性名: [mulMin, mulMax, addMin, addMax]}
            'attrs': {k: list(v) for k, v in attrs.items()},
            # ExcludeList / LimitList 的第 1 项是 CategoryLabel 标签，第 3 项是武器 SID
            'excludeCategory': list(excl[0]) if len(excl) > 0 else [],
            'excludeWeapon': list(excl[2]) if len(excl) > 2 else [],
            'limitCategory': list(lim[0]) if len(lim) > 0 else [],
        }
    rules['enhance'] = enhance
    print(f'强化模组 {len(enhance)} 个')

    # ── 各类 perform 的真实等级上限
    lv = {}
    for key, sub, prefix in (('talent', 'talent', 'p'), ('relic', 'relic', 'p'),
                             ('benediction', 'benediction', 'p'), ('inscription', 'inscription', 'p')):
        got = scan_dir(root, sub, prefix, consts, {'m_SID', 'm_Name', 'm_MaxLevel'})
        lv[key] = {str(sid): int(r.get('m_MaxLevel', 1)) for sid, r in got.items()}
        print(f'{key} 等级上限 {len(lv[key])} 条')
    rules['maxLevel'] = lv

    # ── 令牌词条：能不能浮动、正反向、可选品质
    wa = scan_dir(root, 'wandability', 'p', consts,
                  {'m_SID', 'm_Name', 'm_AbilityType', 'm_BaseValue',
                   'm_IsReverseFloting', 'm_QualityValue'})
    rules['wandAbility'] = {
        str(sid): {
            'name': r.get('m_Name', ''),
            'abilityType': r.get('m_AbilityType', 0),
            'baseValue': r.get('m_BaseValue', 0),
            'reverse': int(r.get('m_IsReverseFloting', 0)),
            # 非空时只有列出的品质可用，且该词条不参与浮动
            'qualityValue': jsonable(r.get('m_QualityValue') or {}),
        }
        for sid, r in wa.items()
    }
    print(f'令牌词条 {len(wa)} 条')

    # ── S7 符石 / 符能
    mods = scan_dir(root, 's7module', 'm', consts,
                    {'m_SID', 'm_Name', 'm_QualityConfig', 'm_PointMax',
                     'm_DefaultPoint', 'm_EquipNumMax', 'm_MaxEffectExtraPoint'})
    rules['s7Module'] = {
        str(sid): {
            'name': r.get('m_Name', ''),
            'qualities': sorted(int(q) for q in (r.get('m_QualityConfig') or {})),
            'pointMax': jsonable(r.get('m_PointMax') or {}),
            'defaultPoint': r.get('m_DefaultPoint', 0),
            'equipNumMax': r.get('m_EquipNumMax', 1),
            'thresholds': jsonable(r.get('m_QualityConfig') or {}),
        }
        for sid, r in mods.items()
    }
    crys = scan_dir(root, 's7crystal', 'cs', consts,
                    {'m_SID', 'm_Name', 'm_MaxPoint', 'm_CanChoosePoint', 'm_CanRotate',
                     'm_CrystalType'})
    rules['s7Crystal'] = {
        str(sid): {
            'name': r.get('m_Name', ''),
            'maxPoint': r.get('m_MaxPoint', 0),
            # CreateCrystal 会检查 TP 必须是这里面的键，否则直接返回 None
            'canChoosePoint': sorted(int(p) for p in (r.get('m_CanChoosePoint') or {})),
            'canRotate': bool(r.get('m_CanRotate', False)),
            'crystalType': r.get('m_CrystalType', 0),
        }
        for sid, r in crys.items()
    }
    n_dead = sum(1 for v in rules['s7Crystal'].values() if not v['canChoosePoint'])
    print(f'  其中 {n_dead} 个 m_CanChoosePoint 为空 —— CreateCrystal 对它们永远返回 None')
    print(f'S7 符石 {len(mods)} 个，符能 {len(crys)} 个')

    # ── 令牌本体 / 魂玉：等级不是 1-10，逐个不同
    wands = {}
    wd = os.path.join(root, 'cl_platformdata/pc/wand')
    if os.path.isdir(wd):
        for fn in sorted(os.listdir(wd)):
            if not fn.startswith('w') or not fn.endswith('.py'):
                continue
            rec = class_attrs(os.path.join(wd, fn), consts, {'m_SID', 'm_Name', 'm_LevelInfo'})
            if not rec or 'm_SID' not in rec:
                continue
            # m_LevelInfo 里有形如 (Action, None) 的引用，safe_eval 会整体放弃，
            # 所以退回正则只取顶层的等级键
            src = open(os.path.join(wd, fn), encoding='utf-8', errors='replace').read()
            levels = top_level_int_keys(brace_block(src, 'm_LevelInfo'))
            wands[str(rec['m_SID'])] = {'name': rec.get('m_Name', ''), 'levels': levels}
    rules['wand'] = wands
    print(f'令牌 {len(wands)} 个')

    comps = {}
    cd = os.path.join(root, 'cl_platformdata/pc/wandcomp')
    if os.path.isdir(cd):
        for fn in sorted(os.listdir(cd)):
            if not fn.startswith('wc') or not fn.endswith('.py'):
                continue
            src = open(os.path.join(cd, fn), encoding='utf-8', errors='replace').read()
            m = re.search(r'm_SID = (\d+)', src)
            if not m:
                continue
            name = re.search(r"m_Name = '([^']*)'", src)
            # ValidAddComp 要求 iLevel in m_ActionInfo，不在里面直接返回 0
            levels = top_level_int_keys(brace_block(src, 'm_ActionInfo'))
            comps[m.group(1)] = {'name': name.group(1) if name else '', 'levels': levels}
    rules['wandComp'] = comps
    from collections import Counter as _C
    print(f'魂玉 {len(comps)} 个，等级档分布 {dict(_C(tuple(v["levels"]) for v in comps.values()))}')

    # ── 赛季元素配置（令牌浮动区间、骰子点数区间）
    wm = os.path.join(root, 'cl_wardata/wm3001.py')
    season = {}
    if os.path.isfile(wm):
        try:
            tree = ast.parse(open(wm, encoding='utf-8', errors='replace').read())
            for node in ast.walk(tree):
                if not isinstance(node, ast.ClassDef):
                    continue
                for stmt in node.body:
                    if (isinstance(stmt, ast.Assign) and len(stmt.targets) == 1
                            and isinstance(stmt.targets[0], ast.Name)
                            and stmt.targets[0].id == 'm_Config'):
                        cfg = safe_eval(stmt.value, consts)
                        if cfg is not UNRESOLVED and isinstance(cfg, dict):
                            season[node.name] = jsonable(cfg)
        except SyntaxError:
            pass
    rules['wandFloating'] = {
        'normal': season.get('CWandElement', {}).get('AbilityQualityFloatingRange', {}),
        'reverse': season.get('CWandElement', {}).get('ReverseAbilityFloatingRange', {}),
        'qualityWeight': season.get('CWandElement', {}).get('AbilityChooseRatio', {}),
    }
    rules['dice'] = {
        'tempPointRange': season.get('CDiceElement', {}).get('TempPointRange', {}),
    }
    print('赛季元素配置:', list(season.keys()))

    # ── 属性硬边界（g_LimitInfo）
    ba = os.path.join(root, 'cl_object/baseattr.py')
    limits = module_consts(ba, consts, {'g_LimitInfo'})
    rules['attrLimit'] = jsonable(limits.get('g_LimitInfo', {}))
    print(f'属性边界 {len(rules["attrLimit"])} 条')

    # ── 怪物：分类枚举与阵营标记，用来解 怪物.json 里的 FightType
    monster = {'classify': {}, 'flags': {}}
    for name, val in consts.items():
        if name.startswith('MONSTER_CLASSIFY_') and isinstance(val, int):
            monster['classify'][name[len('MONSTER_CLASSIFY_'):]] = val
        elif name in ('WARRIOR_MONSTER', 'WARRIOR_NORMAL', 'WARRIOR_ELITE',
                      'WARRIOR_BOSS', 'WARRIOR_HERO', 'WARRIOR_SUMMON'):
            monster['flags'][name] = val
    for name in ('SIDE_TYPE_HERO', 'SIDE_TYPE_MONSTER', 'MONSTERAI_TYPE_DEFAULT',
                 'MONSTERAI_TYPE_HATESEARCH'):
        if name in consts:
            monster['flags'][name] = consts[name]
    rules['monster'] = monster
    print(f'怪物分类 {len(monster["classify"])} 项，阵营标记 {len(monster["flags"])} 项')

    # ── 铭刻：限制/排斥是三元组，JSON 里只有其中 4 段，漏掉的两段在这里
    insc = {}
    idir = os.path.join(root, 'cl_platformdata/pc/inscription')
    if os.path.isdir(idir):
        for fn in sorted(os.listdir(idir)):
            if not fn.startswith('p') or not fn.endswith('.py'):
                continue
            rec = class_attrs(os.path.join(idir, fn), consts,
                              {'m_SID', 'm_Name', 'm_InscriptionType',
                               'm_LimitList', 'm_ExcludeList'})
            if not rec or 'm_SID' not in rec:
                continue
            # m_LimitList  = (限定标签[全部命中], 限定武器SID, 任一标签[命中其一])
            # m_ExcludeList = (排斥标签, 排斥铭刻, 排斥武器SID)
            L = rec.get('m_LimitList') or ((), (), ())
            E = rec.get('m_ExcludeList') or ((), (), ())
            pad = lambda t, i: list(t[i]) if len(t) > i and t[i] else []
            insc[str(rec['m_SID'])] = {
                'name': rec.get('m_Name', ''),
                'type': rec.get('m_InscriptionType', 1),
                'limitTag': pad(L, 0),
                'limitWeapon': pad(L, 1),
                'anyTag': pad(L, 2),
                'excludeTag': pad(E, 0),
                'excludeInscription': pad(E, 1),
                'excludeWeapon': pad(E, 2),
            }
    rules['inscription'] = insc
    n_any = sum(1 for v in insc.values() if v['anyTag'])
    n_exc = sum(1 for v in insc.values() if v['excludeInscription'])
    n_and = sum(1 for v in insc.values() if len(v['limitTag']) > 1)
    print(f'铭刻 {len(insc)} 条（任一标签 {n_any} / 铭刻互斥 {n_exc} / 多标签必须全中 {n_and}）')

    # ── 铭刻库：{类型: {SID: 权重}}。权重 0 的铭刻 CheckInscription 会拒收
    pcinit = os.path.join(root, 'cl_platformdata/pc/__init__.py')
    lib = module_consts_call(pcinit, consts, 'g_InscriptionLibrary')
    rules['inscriptionLib'] = jsonable(lib or {})
    zero = sum(1 for byType in (lib or {}).values() for w in byType.values() if not w)
    print(f'铭刻库 {sum(len(v) for v in (lib or {}).values())} 条，其中权重 0（不投放）{zero} 条')

    # ── 武器投放池：不在池子里的武器，仓库读档时整条会被丢掉
    put = module_consts_call(pcinit, consts, 'g_WeaponPut') or {}
    rules['weaponPut'] = {str(k): v for k, v in put.items()}
    print(f'武器投放表 {len(put)} 条，可投放 {sum(1 for v in put.values() if v)} 条')

    # ── 武器的分类标签（铭刻适配比的就是它）与装备类型
    weap = {}
    wdir = os.path.join(root, 'cl_platformdata/pc/weapon')
    if os.path.isdir(wdir):
        for fn in sorted(os.listdir(wdir)):
            if not fn.startswith('i') or not fn.endswith('.py'):
                continue
            rec = class_attrs(os.path.join(wdir, fn), consts,
                              {'m_SID', 'm_Name', 'm_Type', 'm_ClassifyTag'})
            if not rec or 'm_SID' not in rec:
                continue
            weap[str(rec['m_SID'])] = {
                'name': rec.get('m_Name', ''),
                'type': rec.get('m_Type', 0),
                'classifyTag': list(rec.get('m_ClassifyTag') or ()),
            }
    rules['weapon'] = weap
    print(f'武器 {len(weap)} 条')

    # ── 解锁进度：一键秘卷档要用的目标值
    unlock = {}
    udir = os.path.join(root, 'cl_platformdata/pc/progressunlock')
    if os.path.isdir(udir):
        for fn in sorted(os.listdir(udir)):
            if not fn.startswith('u') or not fn.endswith('.py'):
                continue
            rec = class_attrs(os.path.join(udir, fn), consts,
                              {'m_SID', 'm_Type', 'm_TargetValue', 'm_RoundLimit',
                               'm_RewardSID', 'm_TriggerType', 'm_TargetMonsterBase'})
            if not rec or 'm_SID' not in rec:
                continue
            unlock[str(rec['m_SID'])] = {
                'type': rec.get('m_Type', 0),
                'target': rec.get('m_TargetValue', 0),
                'roundLimit': rec.get('m_RoundLimit', 0),
                'rewardSid': rec.get('m_RewardSID', 0),
                'trigger': rec.get('m_TriggerType', 0),
                'monsterBase': list(rec.get('m_TargetMonsterBase') or []),
            }
    rules['unlockProgress'] = unlock
    from collections import Counter as _C2
    print(f'解锁进度 {len(unlock)} 条，奖励类型分布 '
          f'{dict(_C2(v["type"] for v in unlock.values()))}')

    # ── 新版解锁进度（图鉴.newunlockprogress）。和老系统一样，登录时 PV 达标就直接完成
    newu = {}
    d3 = os.path.normpath(os.path.join(root, '../../decompiled_data3_full/scriptclient'))
    nload = os.path.join(d3, 'newunlockprogress/pc/load.py')
    tbl = module_consts(nload, consts, {'g_AllNewUnlockProgress'})
    for sid, info in (tbl.get('g_AllNewUnlockProgress') or {}).items():
        newu[str(sid)] = {
            'item': info.get('Item', 0),
            'itemType': info.get('ItemType', 0),
            'target': info.get('Target', 0),
            'playMode': list(info.get('LimitPlayMode') or []),
        }
    rules['newUnlockProgress'] = newu
    print(f'新版解锁进度 {len(newu)} 条')

    # ── 怪物 AI：强度档位表 + 参数中文名 + 默认值
    ai = {}
    ap = os.path.join(root, 'cl_resmgr/aitempparam.py')
    if os.path.isfile(ap):
        tbl = module_consts(ap, consts, {'g_AITempParam'})
        ai['tempParam'] = jsonable(tbl.get('g_AITempParam', {}))
    agent = os.path.join(root, 'cl_betree/monsteragent.py')
    rec = class_attrs(agent, consts,
                      {'m_ConfigKey', 'm_DefaultConfig', 'm_Time2FrameConfig'}) or {}
    # m_ConfigKey 是 中文名 -> 参数名，这里翻过来给 UI 用
    ai['label'] = {v: k for k, v in (rec.get('m_ConfigKey') or {}).items()}
    ai['default'] = jsonable(rec.get('m_DefaultConfig') or {})
    ai['timeParam'] = sorted((rec.get('m_Time2FrameConfig') or {}).keys())
    ai['paramLevel'] = {
        k[len('PARAM_LEVEL_'):]: v
        for k, v in consts.items()
        if k.startswith('PARAM_LEVEL_') and isinstance(v, int)
    }
    ai['method'] = {
        k[len('MONSTERAI_TYPE_'):]: v
        for k, v in consts.items()
        if k.startswith('MONSTERAI_TYPE_') and isinstance(v, int)
    }
    rules['ai'] = ai
    lv = list((ai.get('tempParam') or {}).keys())
    print(f'AI 参数表 {lv}，档位 {len(ai["paramLevel"])} 个，'
          f'行为 {len(ai["method"])} 种，参数中文名 {len(ai["label"])} 条')

    # ── 零散上限
    misc = {}
    misc.update(module_consts(os.path.join(root, 'cl_item/component/comenhance.py'),
                              consts, {'MAX_ENHANCE_NUM'}))
    misc.update(module_consts(os.path.join(root, 'cl_item/component/cominscription.py'),
                              consts, {'MAX_INSCRIPTION_NUM'}))
    misc.update(module_consts(os.path.join(root, 'cl_container/wandcon.py'),
                              consts, {'COMP_ONELEVEL_MAX'}))
    misc.update(module_consts(os.path.join(root, 'cl_container/itemcon.py'),
                              consts, {'GEMINI_NUM', 'EXCLUSIVE_NUM'}))
    for name in ('ROUND_MAX', 'CYCLE_MAX', 'MAX_CYCLE', 'MAX_MEMBERNUM', 'ITEM_GRADE_MIN',
                 'INSCRIPTION_TYPE_NORMAL', 'INSCRIPTION_TYPE_RARE', 'INSCRIPTION_TYPE_GEMINI',
                 'INSCRIPTION_TYPE_EXCLUSIVE', 'EQUIP_TYPE_FUNDAMENTALWEAPON',
                 'PROGRESSUNLOCK_WEAPON', 'PROGRESSUNLOCK_RELIC', 'REWARD_UNLOCK_HERO', 'ABILITY_QUALITY_ONE', 'ABILITY_QUALITY_FOUR',
                 'FLOATING_ABILITY_QUALITY', 'WAND_QUALITY_TALE', 'QUALITY_NORMAL',
                 'QUALITY_RARE', 'QUALITY_TALE', 'ABILITY_TYPE_NEGATIVE',
                 'ABILITY_TYPE_POSITIVE', 'ABILITY_TYPE_EXCLUSIVE', 'ROUND_NORMAL',
                 'ROUND_ELITE', 'ROUND_NIGHTMARE', 'ATTR_MUL_BASE'):
        if name in consts:
            misc[name] = jsonable(consts[name])
    misc['ATTR_MUL_BASE'] = 10000  # baseattr: iVal * (10000 + iMul) // 10000
    rules['misc'] = misc
    print('零散常量:', {k: v for k, v in misc.items() if not isinstance(v, (list, dict))})

    rules['_meta'] = {
        'source': os.path.relpath(root, os.path.dirname(out_path)),
        'note': '由 tools/extract_gamerules.py 从反编译代码生成，不要手改',
    }

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(rules, f, ensure_ascii=False, indent=1, sort_keys=True)
    print(f'\n写出 {out_path} ({os.path.getsize(out_path)} 字节)')


if __name__ == '__main__':
    main()
