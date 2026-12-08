# GM Python 脚本

从 `../OldLua` 移植而来。GM 的脚本层已经从 Lua 换成 Python：源码在本地
解释器编译成 code object，再交给游戏解释器执行（游戏的 `compile()` 被阉割了，
只能这么办）。

## 怎么跑

脚本放进 `<游戏目录>\Scripts\`，在 UnityExplorer 的 GMPro 面板里选中执行。

把 `Utils.py` 和需要的业务脚本一起放进 `<游戏目录>\Scripts\`。业务脚本自己
导入依赖，不需要先手工执行 `Utils.py`：

```python
from Utils import Utils
Utils.addGSCash(heroId, 1000)
```

每个从 gm_web 单独复制的代码块都已经带上这行 import，可以直接执行。
`inspect_helper.py` 仍是可选工具，需要分析对象时再导入。

兼容入口也保留：`import Utils` 后可以直接调用 `Utils.addGSCash(...)`；GMPro 的
Scripts importer 会把 `import utils`（小写）解析到同一个 `Utils.py` 实现，目录里
不要再放一个只差大小写的 `utils.py`。旧脚本如果直接执行 `Utils.py`，`Utils` 类
仍会留在 `cl_interface.__dict__`，原来的 `Utils.xxx()` 调用方式不受影响。

`Utils.py` 不写 docstring，方法说明看下面的速查表。

## 脚本长度

2026-08-27 之前面板会把脚本截到 16000 字符（UniverseLib 给 Unity `InputField`
设的 `characterLimit`），超长的脚本尾巴没了，编译报 `unexpected EOF while parsing`。
`GMProPanel.cs` 已改：`characterLimit = 0`，并且执行时直接发文件的完整内容，
**换上新编的 GuGuMod 插件后没有长度限制**。

还在用旧插件的话，单个文件保持在 16000 字符以内（`Utils.py` 当前约 14000）。
打包脚本会顺带提醒：

```bash
python3 tools/pack_gm_scripts.py --check   # 语法（Python 3.6）/ 长度 / Utils 能否执行
python3 tools/pack_gm_scripts.py           # 打成 枪火脚本新.zip
```

面板把字符串按 LPStr（ANSI 代码页，中文系统是 GBK）传给 dll，GBK 里没有的字符
（emoji、少数符号）会变成 `?`，检查脚本会提醒。

## Utils 方法速查

倍率一律是**增量万分比**：`最终值 = 基础值 * (10000 + 倍率) // 10000 + 加值`，
0 不变、3000 = +30%、10000 翻倍。

| 方法 | 说明 |
|---|---|
| `getGame()` | 当前 Game 对象，单机只有一个 |
| `getMaster(heroId)` | 英雄对象 |
| `addWeapon(heroId, iSID, iGrade, inscriptionList=None, m_Enhance=None)` | 造武器进背包。`inscriptionList` 铭刻 SID 列表最多 6 个，没填满的随机补齐。`m_Enhance`：`None` 不强化 / `'random'` 随机一个 / `{SID: {属性: (倍率, 加值)}}` 指定——指定时走 `_ApplyEnhance`，因为 `AddEnhance` 对已有 dict 一次都不跑、本局属性不生效 |
| 强化 SID 与区间 | 13801 猛攻 `Att` 倍率 3000~4500 · 13802 扩容 `MaxBullet` 4000~6000 · 13803 灵巧 `FillTime` -4000~-2000（负数才减装填）· 13804 神速 `AttSpeed` 2000~3000 · 13805 暴击 `CrazyEff` 加值 8000~12000 · 13806 多重 `Trajectory` 2000~3000 · 13807 幸运 `LuckyHit` 加值 40~60 · 13808 元素 `DebuffProb` 6000~8000 |
| `addTalents(heroId, iGrade, talentList)` | 上限是各天赋 `m_MaxLevel`（471 个里 347 个是 3、124 个是 1），越界首次夹回、已有的直接忽略 |
| `addRelics(heroId, relicList, iGrade=1)` | 1 普通 / 2 强化；36 个秘卷 MaxLevel 就是 1 |
| `addBenedictions(heroId, BenedictionLst, benGrade=1)` | 灵佑等级只能是 1（123 个全是），填 99 会被夹回或忽略 |
| `setHeroAttr(heroId, attrName, iMul, iAdd)` | 改人物属性。`iMul < -10000` 夹到 -10000。硬边界：`Att` (100, 1e8) · `AttSpeed` (20, 3000) · `CrazyEff` (10000, 9999999) · `MoveSpeed` (0.2, 50.0) · `FillTime` (4, 9999999) · `Toughness` (-90, 90) |
| `setHoldWeaponAttr(heroId, attrName, iMul, iAdd)` | 同上，作用于手持武器 |
| `relife(heroId)` | 原地复活 |
| `addGSCash(heroId, iCount)` / `addWarCash(heroId, iCount)` | 精魄（局外）/ 金币（局内） |
| `AddMaxRelicRollNum(heroId, iCount)` | 秘卷刷新次数上限 |
| `CloneNpc(heroId, iNpc, iAutoAction=0)` | 玩家前方 3 米生成 NPC，`iAutoAction=1` 立刻触发它的 `m_ActionFunc` |
| `buildMonsterAI(iAIParamLv=2, iAIMethod=0, bAggressive=False, dOverride=None)` | 拼怪物 AI 配置给 `spawnMonsters`。`iAIParamLv` 只能 1/2/3/5/6/7（1 近弱 · 5 近强 · 6 中弱 · 2 中强(默认) · 7 远弱 · 3 远强；0/4 会 KeyError）。强度只体现为闪避次数，距离体现为 `NearDis`，视野六档全 99。`bAggressive` 再叠 DEFAULT 表（游击/走位更活跃）。`iAIMethod` 位掩码：0 默认 / 1 游击 / 2 区域移动 / 4 守卫 / 8 躲藏 / 16 模糊 / 32 仇恨搜索。`dOverride` 逐参数覆盖，时间类参数填秒 |
| `spawnMonsters(heroId, iMonsterSID, iCount=1, fRadius=5.0, iGrade=0, fStartAngle=0.0, dAI=None, dExtInfo=None)` | 玩家周围刷一圈怪。SID 必须是**当前战场配过**的，否则返回 None。`iGrade` 是等级增量，0 = 同级。返回怪物对象列表 |
| `spawnMonsterAt(heroId, iMonsterSID, vPos, iGrade=0, tFace=None, dAI=None, dExtInfo=None)` | 指定坐标刷一只，`vPos` 是 `(x, y, z)` |
| `listSceneMonsters(heroId, bOnlyAlive=1)` | 当前场景怪物 ID 列表 |
| `killAllMonsters(heroId, iMonsterSID=0)` | 清场，SID 不为 0 只杀这一种。走 `Die()`，"杀光开门"触发器会跟着触发 |
| `setWarNum(iNum)` | 战场人数（影响怪物数量和掉落） |
| `setRound(iRound)` | 周目 1 普通 / 2 精英 / 3 噩梦 |
| `setCycle(iCycle)` | 轮回难度 0~10 |
| `AddDice(heroId, iDiceSID, iDiceQuality)` | 加骰子 |
| `SetDiceAnchorPoints(heroId, iAnchorPoints)` | roll 骰子的锚定点数（点数总和，周目 1/2/3 最高 6/12/18） |
| `SetDiceEnergy(heroId, iEnergy)` | 骰子货币 |
| `AddS7Module(heroId, iModuleSID, iQuality=1, iStartPoint=0)` | S7 符石。`iQuality` 必须在该符石 `m_QualityConfig` 里；`SP` 无全局上限，有效点数上限是 `m_PointMax[iQuality]`（常见 4~12） |
| `AddS7Crystal(heroId, iCrystalSID, iTotalPoint=5, bBreakLimit=False, iTargetMaxPoint=999)` | S7 符能。`TP` 必须在该符能 `m_CanChoosePoint` 里（237 个里 94 个为空，造不出来），多出的点数靠 `AddCrystalExtPoint` 补；`bBreakLimit` 改 `m_MaxPoint`，必须在进容器之前 |

## 相对 Lua 版的变化

| Lua | Python |
|---|---|
| `GMP.importModule("x")` | `import x` |
| `GMP.dictItems(d)` | `d.items()` |
| `GMP.tupleItems(t)` / `GMP.listItems(l)` | 直接迭代 |
| `GMP.toString(o)` | `str(o)` / `%r` |
| `GMP.buildValue("{s:i}", "k", 1)` | `{'k': 1}` |
| `GMP.list(...)` / `GMP.tuple(...)` / `GMP.dict(...)` | `[]` / `()` / `{}` |
| `GMP.setattr(o, k, v)` | `setattr(o, k, v)` / `o.k = v` |
| `#list` | `len(list)` |
| `for i = 1, n do list[i]` | `for x in list` |
| `pcall(f)` | `try/except` |
| `x or default` | 默认参数 |
| `nil` | `None` |
| `..`（字符串拼接） | `%` 格式化 |

**索引要注意**：Lua 桥接里 `py_object_getitem` 做过 `-1` 转换
（`Py_ssize_t index = PyLong_AsSsize_t(key) - 1;`），所以 Lua 的 `v[1]`
对应 Python 的 `v[0]`。移植 `Utils.CloneNpc` 的朝向计算时按这个换算过了，
照着 Lua 下标直抄会错位。

## 文件映射

| 新文件 | 来自 |
|---|---|
| `Utils.py` | `Utils.lua` |
| `inspect_helper.py` | `m_Master.lua` `Pet.lua` `ExWeapon.lua` `s7Stone.lua` `cl_item.lua` `create_dump.lua` `testSaveFormat.lua` |
| `hero.py` | `weapon.lua` `talent.lua` `weaponAttr.lua` `demo.lua` |
| `scene.py` | `addNpc.lua` `servant.lua` `gameDiff.lua` |
| `state.py` | `state.lua` |
| `wand.py` | `wand.lua` |
| `dice.py` | `Dice.lua` |
| `season.py` | `season.lua` `seaonTask.lua` |
| `season7.py` | `m_SeasonCon.lua` `createMaxCrystal.lua` `enhanceCrystal.lua` `testEnhanceCrystal.lua` `testUtilsAdd.lua` |
| `dump.py` | `dump.lua` `create_dump.lua` |

原来那批 `inspect.getmembers` 脚本干的是同一件事，合并成
`inspect_helper.py` 的 `members` / `sig` / `sigs` / `save_format` 四个函数。
`demo.lua` 是讲 `GMP.buildValue` 怎么构造 Python 容器的，Python 版直接写
字面量就行，那部分没有移植价值，要点已经并进上面的对照表。

`gogo.py` 是纯算术，不涉及游戏，原样可用。
`selftest.log` / `sys_modules.txt` / `Season7_CreateParams.md` 是数据和笔记，
不是脚本。

## 改游戏逻辑

单纯调用游戏接口用上面这些就够。要**替换游戏自己的函数实现**（比如改刷怪
规则），用 `<游戏目录>\Scripts\gm_patch.py`，它换的是函数的 `__code__`。

为什么不是直接赋值替换函数对象：游戏里大量 `from cl_resmgr import GetMonsterSID`
这种写法，会在调用方模块里存独立绑定，改 `cl_resmgr.GetMonsterSID` 那边看不见。
但所有绑定指向同一个函数对象，改它的 `__code__` 就全部生效。

两个坑：

**配置放 `gmpro`，别用脚本的全局变量。** 补丁函数的全局名字是在**目标模块**
的命名空间里解析的，脚本这边定义的变量它看不见，运行时会 `NameError`。
`gmpro` 是 GM 注入进游戏 runtime 的空模块，两边 `import` 到同一个对象。

```python
import gmpro
gmpro.monster_sid = 2063

def _new_GetMonsterSID(iRound, iLayer, iClassify, bElite=False):
    import gmpro                  # 函数体内 import 一定可用
    return {gmpro.monster_sid: 100}
```

**闭包结构必须一致**（`co_freevars`），不一致会读错 cell 变量，是能崩进程
的那种错。`patch_code` 会挡住，别绕过它。

## 性能

输出走 `print` 时留意：如果装了 `00_selftest.py` 的重定向，每行会写多条流。
大批量输出要攒进 list 最后一次 `write`，别在循环里 `print`——早期版本
一条条 flush，几百行跑了 205 秒。

长循环会占着游戏的 GIL（I/O 和 sleep 不会）。真要跑重活，把工作切片，
或者包成闭包交给 `C_logic.TimerCall` 让游戏按帧调度。
