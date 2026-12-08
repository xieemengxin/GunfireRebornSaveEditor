# GMPro 工作台（gm_web）

本仓库是《枪火重生》GM 工具的第三版，替代 SMB 上的
`SafetyCTF/Gunfire/LuaScript/web`（Vue3 + Element Plus + Flask 后端）。

两处根本变化：

1. **脚本从 Lua 换成 Python**，对齐 `GMScripts/New_Python/Utils.py`。
2. **存档编辑器不再需要后端**，解密/编辑/加密/校验全在浏览器完成。

完整说明见 [`README.md`](../README.md)，这里只记录逆向出来的格式与几个坑。

## 存档格式

```
文件 = 'EF2S'(4) + 0x01(1) + CRC16(2, LE) + AES-256-CBC(PKCS7(marshal.dumps(root)))
```

- `AES key = 6A776E6E415339326E66653953617339326E72534464736E3833536432773820`
- `AES iv  = 6169396439766A6E534E536438663377`
- CRC16：多项式 `0xA002` 反射式，初值 0，算的是 AES **密文**
- marshal 版本 4（带 `FLAG_REF`）。写 v2 也能读，但体积涨 26%

内层三个字段是二次加密的 `bytes`：

| 路径 | 内容 |
|---|---|
| `基础.WeaponStore` | 武器仓库，键是槽位号 |
| `其他3.SeasonTask` | 赛季任务，键是 `(赛季号, accountId)` 元组 |
| `其他3.SeasonReward` | 赛季进度与奖励，键同上 |

```
密文 = DES-CBC(PKCS7(marshal.dumps(值) + 特征码))
DES key = md5("GUNFIRE" + accountId).hexdigest()[:8]      # ASCII，8 字节
DES iv  = b"d3a6c141"                                      # md5("QIANGHUO") 后 8 位
特征码  = hex(crc32(b"GUNFIRE"+accountId, crc32(marshal数据)))[2:] 的 ASCII
accountId = root['基础']['AllDlcInfo']['Player']
```

**特征码长度是可变的 1–8 字节**（`hex()` 不补前导零，crc32 小于 `0x10000000` 时只有 7 个字符）。
老后端固定砍 8 字节，约 1/16 的存档会校验失败。本工具从 8 往下逐个试。

**`accountId` 不能改**——它是 DES 密钥来源，改了三个加密字段就永久锁死。

## marshal 实测数据（user_1.dat，561911 字节）

实际用到的 opcode 只有 13 种：

```
REF 70736 / INT 32250 / DICT 8278 / LIST 2031 / SMALL_TUPLE 1825 /
SHORT_ASCII_INTERNED 633 / LONG 303 / SHORT_ASCII 203 / TRUE 173 /
FALSE 140 / UNICODE 9 / STRING 3 / BINARY_FLOAT 1
```

dict 键只有三种：`str 21812` / `int 30790` / `(int,int) 元组 461`。

引用表语义照 CPython `r_object`：**容器要在读子元素之前占好引用位**。
写入端只对不可变值（str/bytes/float/大整数/全不可变元组）按值去重，
绝不对 dict/list 去重——那会把两个恰好相等但独立的容器别名成同一个对象。

## 顶层分区

| 分区 | 内容 |
|---|---|
| `活动` | `Grade` 账号等级 · `Cash` 精魄 · `OnlineTime` · `QuitTime` · `Photo`(含义未确认) |
| `基础` | 昵称、当前英雄、建档信息、`WeaponStore`、`AllDlcInfo.Player`(accountId) |
| `其他1` `其他2` | 实测为空 dict |
| `其他3` | `SeasonTask` `SeasonReward` `SeasonTalent` `SeasonSuit` `SeasonContainerS5/S6` `Pet` `TransferData` |
| `英雄` | `Hero.Item[英雄ID].HG` 英雄等级 · `Hero.Hero` 当前英雄 |
| `任务` | `Guide` 新手引导 |
| `战绩` | `WarResult` `WarRecord` |
| `图鉴` | 16 张子表：武器/秘券/怪物图鉴、皮肤/表情/头像框/候场动作解锁、升华、灵魂模组… |

赛季奖励的**字段集逐赛季不同**（实测）：

| 赛季 | 字段 |
|---|---|
| S1 / S2 | `RC` `SG` `CE` |
| S3 / S4 / S5 | `+ SGC` `+ RG` |
| S6 / S7 | `+ SSG` |

`SeasonData.MaxLevel`：S1/S2 = 999，S3–S7 = 65000。

## 解锁表的键类型

所有解锁表在游戏里用的是**整数键**：

| 路径 | 值的约定 |
|---|---|
| `图鉴.weaponskincon[acc].UL` | ID ≥ 10000 记 2，否则记 1 |
| `图鉴.emotion.RD[acc].RU` | 记 5 |
| `图鉴.cheek.RD[acc].RU` | 记 2 |
| `图鉴.cheek.UL` | 记元组 `(12, accountId)`；默认框是 `(0, 0)` |
| `图鉴.standbyaction[acc].UL` | ID ≥ 10000 记 2，否则记 1 |

赛季商店买到的记 `"BuyGoods-<商品ID>"`。
老后端写 `str(id)` 字符串键，游戏按 int 查不到——"解锁成功"但进游戏看不到东西。

## 解锁进度（一键秘卷档）

两套并存的系统：

| 存档路径 | 容器 | 内容 |
|---|---|---|
| `图鉴.unlockprogress` | `scriptclient/container/unlockprogresscon.py` | `PG` 进度 / `DN` 已完成 / `KMI` 累计击杀 |
| `图鉴.newunlockprogress` | `scriptclient/newunlockprogress/mobject.py` | `PV` 进度 / `DN` 已完成 |

老系统 156 条（110 秘卷 + 46 武器），数据在 `pc/progressunlock/uXXXX.py`：
`m_TargetValue` 目标值、`m_RoundLimit` 周目门槛、`m_RewardSID` 奖励、
`m_TargetMonsterBase` 要杀的怪、`m_TriggerType`（155 条是 `UNLOCK_TRIGGER_KILL`）。
新系统 81 条（44 灵魂模组 + 37 表情），数据在
`decompiled_data3_full/scriptclient/newunlockprogress/pc/load.py` 的 `g_AllNewUnlockProgress`。

### 为什么是「差一步」而不是「写满」

**局内**完成（`cl_progressunlock.AddProgress`）才有掉落：

```python
if self.m_Progress[iSID] >= clsData.m_TargetValue:
    if iType == PROGRESSUNLOCK_RELIC:
        dReward = {'item': VIRTUAL_ITEM_DROP,
                   'info': {'DropType': NWARRIOR_DROP_RELIC, 'DropInfo': [iRewardSID],
                            'DropPos': vDropPos}}          # 掉在怪物尸体旁
    elif iType == PROGRESSUNLOCK_WEAPON:
        iGrade = cl_reward.GetWeaponRewardGrade(oGame) + 1  # BOSS 关再 +1，铭刻数也 +1
        oWeapon = cl_item.CreateEquip(oGame, iRewardSID, iGrade, ...,
                                      dExtraAttr={'PriorInscription': clsItem.m_UnlockInscription})
```

**登录时**完成（`OnLogin` → `ChangeProgressTarget` → `CheckDoneProgress`）走的是
`reward.RewardPlayerItem`，只做账号级解锁，局内什么都不掉。
所以进度写成目标值 = 白白浪费掉落；要写 `目标值 − 1`。

### 两条门槛

```python
def GetWarData(self, dWarInfo):
    for iSID, iValue in self.m_Progress.items():      # 只有 PG，DN 里的不带进战斗
        if iRound < clsProgressData.m_RoundLimit:     # 周目门槛
            continue
        dData[iSID] = iValue
```

- **DN 必须清**，否则已解锁的条目根本不会进战斗。
- **周目门槛**：119 条门槛 1、37 条门槛 2。

### KMI 要不要清

`OnLogin` 顺序是 `FixData` → `ChangeProgressTarget` → `RefreshDoneIllus`。
`FixData` 只遍历 `m_Done`，把「已完成但奖励不在图鉴里」的条目 `PG = 0` 并塞进 `m_AddProgress`，
`RefreshDoneIllus` 再对这些调 `UpdateProgressByData`（从 `KMI` 重算进度）。

既然 DN 已经清空，`FixData` 没有条目可遍历，这条重算路径就不会走。
**所以清 KMI 和清图鉴都没必要**——老版本连这些一起清是多余的，而且清图鉴会丢收集记录。

## 武器仓库的读档校验

`基础.WeaponStore` 结构：

```
{槽位: {'SID': 武器SID,
        'Com': {'Enhance':     {'EH': {强化SID: {属性名: (倍率, 加值)}}, 'TEHI': {}},
                'Inscription': {'Inscription': [最多6个铭刻SID], 'SealedIns': []}}}}
```

`CItemContainer.LoadEquip` 会先跑 `CheckWeaponData` → `CheckWeapon`
（`cl_container/itemcon.py`），不合规的部分**直接丢掉**：

| 检查 | 失败后果 | 依据 |
|---|---|---|
| `SID in cl_putdata.GetAllPutWeapon()` | 整条记录丢掉 | `g_WeaponPut`，116 条里 73 条可投放 |
| `m_Type != EQUIP_TYPE_FUNDAMENTALWEAPON` | 整条记录丢掉 | 基础武器不入库 |
| 铭刻数 ≤ `MAX_INSCRIPTION_NUM(6)` | 铭刻全清 | `CheckInscription` |
| 双子铭刻 ≤ `GEMINI_NUM(1)` | 铭刻全清 | 同上 |
| 专属铭刻 ≤ `EXCLUSIVE_NUM(3)` | 铭刻全清 | 同上 |
| 铭刻在 `g_InscriptionLibrary[类型]` 且权重非 0 | 剔除该条 | 330 条里 62 条权重是 0 |
| `CheckValidItem(武器, 已接受的铭刻)` | 剔除该条 | 见下 |
| 强化数 ≤ `MAX_ENHANCE_NUM(1)` | 强化全丢 | `CheckEnhance` |
| 属性名在 `m_EnhanceAttr` 里 | 丢掉该强化 | 同上 |
| `iMinMul ≤ iMul ≤ iMaxMul` 且 `iMinAdd ≤ iAdd ≤ iMaxAdd` | 丢掉该强化 | 同上 |

### 铭刻的限制规则是两个三元组

`cl_perform/inscription/__init__.py`：

```python
m_LimitList   = (limitTag, limitWeapon, anyTag)
m_ExcludeList = (excludeTag, excludeInscription, excludeWeapon)
```

`CheckValidItemByWeapon` + `CheckValidItemByInscription` 一共六条：

1. `limitWeapon` 非空 → 武器 SID 必须在里面
2. `limitTag` 里的标签必须**全部**命中 `m_ClassifyTag`（是 AND）
3. `excludeTag` 命中任意一个就不行
4. 武器 SID 在 `excludeWeapon` 里就不行
5. `anyTag` 非空 → 至少命中其中一个（这个才是 OR）
6. 已装的铭刻里出现 `excludeInscription` 里的就不行

`怪物.json` 之外，`铭刻.json` 只暴露了其中 4 段（`LimitWeapon` / `ExcludeWeapon` /
`LimitWeaponType` / `ExcludeWeaponType`），**`anyTag` 和 `excludeInscription` 在 JSON 里根本没有**。
335 条铭刻里 28 条有 `anyTag`、33 条有铭刻互斥、6 条要求多标签全中。

判定顺序有意义：游戏是逐条遍历、对着**已接受的列表**判互斥，所以铭刻的排列顺序会影响结果。

真实存档里的强化值正好印证区间：`13804 AttSpeed (2800, 0)`、`13801 Att (3900, 0)`、
`13807 LuckyHit (0, 58)` —— 幸运的值确实在**加值位**。

## 权威数值只能从反编译代码取

`public/db/gamerules.json` 由 `tools/extract_gamerules.py` 从
`decompiled_data1_full/clientlogic` 抽出来。**不要手改**，游戏更新后重跑一次。

`db/` 下的 81 个 JSON 是给客户端做展示的，关键约束一个都没有。逐条对照：

### 强化模组 `m_EnhanceAttr`

出处 `cl_perform/weaponenhance/p138xx.py`，格式是
`{属性名: (倍率下限, 倍率上限, 加值下限, 加值上限)}`：

| SID | 名称 | 属性 | 倍率区间 | 加值区间 |
|---|---|---|---|---|
| 13801 | 猛攻 | `Att` | 3000 ~ 4500 | — |
| 13802 | 扩容 | `MaxBullet` | 4000 ~ 6000 | — |
| 13803 | 灵巧 | `FillTime` | **−4000 ~ −2000** | — |
| 13804 | 神速 | `AttSpeed` | 2000 ~ 3000 | — |
| 13805 | 暴击 | `CrazyEff` | — | **8000 ~ 12000** |
| 13806 | 多重 | `Trajectory` | 2000 ~ 3000 | — |
| 13807 | 幸运 | `LuckyHit` | — | **40 ~ 60** |
| 13808 | 元素 | `DebuffProb` | 6000 ~ 8000 | — |

掷值逻辑（`comenhance.ApplyEnhanceAttr`）：

```python
iMul = Random(iMulMax - iMulMin + 1) + iMulMin
iMul = iMul // 100 * 100          # 倍率取整到 100 的倍数
iAdd = Random(iAddMax - iAddMin + 1) + iAddMin
# iMulMin >= iMulMax 时 iMul 直接是 0，加值同理
```

**暴击和幸运的倍率区间是 (0,0)** ——它们的值必须写在加值位，写倍率完全不生效。
这就是老工具"默认值和位置不对"的根源。

### `Utils.addWeapon` 里两个隐藏的坑

```python
oEnhanceCom.m_Enhance = m_Enhance
oEnhanceCom.AddEnhance(1, 'GM')
```

1. `m_Enhance` 传 `None` → `AddEnhance` 里 `len(None)` 直接 TypeError。
2. 传了一个 dict → `iNum = min(1, MAX_ENHANCE_NUM - len(m_Enhance)) = min(1, 1-1) = 0`，
   循环一次都不跑，`_ApplyEnhance` 没被调用 → `AttrChange` 没被调用 →
   **强化只存进了数据、本局属性根本不生效**（要重新读档才会被 `Load` 应用）。

正确做法是自己补一次：

```python
oItem = Utils.addWeapon(heroId, iSID, iGrade, inscriptionList, m_Enhance)
oEnhanceCom = oItem.GetComponent('Enhance')
for iEnhanceSID in list(m_Enhance):
    oEnhanceCom._ApplyEnhance(iEnhanceSID)
oItem.GS2CItemPropChange('Enhance', oEnhanceCom.GetAllEnhance())
```

要"不带强化"只能先让它随机装一个再 `RemoveEnhance(1)`。

### 等级上限 `m_MaxLevel`

出处 `cl_platformdata/pc/<类别>/pXXXX.py`：

| 类别 | 分布 |
|---|---|
| 天赋 | 347 个是 3 级，124 个是 1 级 |
| 秘券 | 206 个是 2 级，**36 个是 1 级** |
| 灵佑 | **123 个全是 1 级** |
| 铭刻 | 335 个全是 1 级 |

越界的后果分两种（`cl_perform/mobject.py`）：
首次添加走 `__init__`，打一条 err 日志再夹回 `m_MaxLevel`；
已经在身上的走 `SetLevel`，越界**直接 return，等级纹丝不动**。
所以老脚本 `benGrade = 99` 不是"取最大"，是无效操作。

### 令牌（S5）

| 项 | 约束 | 出处 |
|---|---|---|
| 令牌等级 | `m_LevelInfo` 的键，20 个是 1–3，初始令牌只有 1 | `pc/wand/wXXXX.py` |
| 魂玉等级 | `m_ActionInfo` 的键：34 个只有 1、45 个只有 2、25 个只有 3、19 个 1–3 全有 | `pc/wandcomp/wcXXXX.py` |
| 魂玉单档持有上限 | `COMP_ONELEVEL_MAX = 99` | `cl_container/wandcon.py` |
| 词条品质 | `FLOATING_ABILITY_QUALITY = [1,2,3,4]`；`m_QualityValue` 非空的 7 个词条只认表里那几档 | `cs_fight.py` / `pc/wandability` |
| 词条浮动 | 正向 Q1 0–20 / Q2 40–100 / Q3 120–160 / Q4 180–200，反向反过来，步长 10 | `wm3001.CWandElement.m_Config` |
| 令牌品质门槛 | `ValidAddWandAbility` 要求令牌是 `WAND_QUALITY_TALE`(3) | `cl_wand/mobject.py` |

词条最终值 `m_FinalValue = m_BaseValue * (100 + 浮动) / 100`。
浮动值在联机协议里是 `PacketAddI(iFloatingRange, 1)` —— **只有 1 个字节**，
老脚本那个 `9999` 会溢出。

### S7 符石 / 符能

- `CreateModule`：`iQuality` 必须是 `m_QualityConfig` 的键，否则返回 `None`。
  `SP` 存的是额外点数，实际生效点数 = `SP + DP`，有效上限是 `m_PointMax[品质]`（常见 4~12）。
  **没有"0-30"这个范围。**
- `CreateCrystal`：`TP` 必须是 `m_CanChoosePoint` 的键，否则返回 `None`。
  237 个符能里 **94 个这张表是空的**，`CreateCrystal` 对它们永远返回 None。
  **也没有"3-8"这个范围**，`baseTP = 3` 只对其中 53 个成立。

### 属性

`cl_object/baseattr.py`：

```python
iVal = iVal * (10000 + iMul) // 10000
```

倍率是**增量**万分比，不是乘数：`0` 不变，`3000` 是 +30%，`10000` 是翻倍，`90000` 才是十倍。
小于 `-10000` 会被夹到 `-10000` 并发一条 err 告警。

`g_LimitInfo` 给了 13 个属性的硬边界，最终值会被夹回去：

```
AttSpeed (20, 3000)      Att (100, 1e8)        CrazyEff (10000, 9999999)
MoveSpeed (0.2, 50.0)    FillTime (4, 9999999) Toughness (-90, 90)
HPMax/ShieldMax/ArmorMax (…, 21474836000000)   Radius (0.8, 99)
ColdTime (0, 9999999)    TriggerTimes (0, 100) MinUseEnergy (0, 9999999)
```

### 周目与轮回

`cl_cscommondef/cs_playmode.py`：

```
ROUND_MAX = 3        # m_Round：1 普通 / 2 精英 / 3 噩梦
CYCLE_MAX = 10       # m_Cycle：轮回难度
MAX_CYCLE = {1: 0, 2: 0, 3: CYCLE_MAX}   # 只有噩梦周目能开轮回
MAX_MEMBERNUM = {PLAYMODE_ROGUELIKE: 4}  # setWarNum 的上限
```

老工具只有一个"周目"、范围写成 0-10，把两个字段混成了一个。

### 刷怪

```python
oGame.m_ResMgr.CreateMonster(iScene, iMonsterSID, tPos, tFace,
                             iSide=0, iGrade=0, dAI=None, tLineIdx=None, dExtInfo=None)
```

- 先 `GetMonsterData(iMonsterSID)`，**怪物是按战场（WarMgr SID）配置的**，
  数据在 `cl_wardata/w30xx/monster.py`，当前战场没配就报
  「战场%d未配置怪物 %d」并返回 None。`怪物.json` 的顶层键就是战场号，共 5 个、569 只怪。
- `iGrade` 是**增量**：`dAddInfo['AddGrade'] = iGrade; iGrade += GetMonsterBaseGrade(iScene); iGrade = max(1, iGrade)`。
- `iSide` 用 `SIDE_TYPE_MONSTER = 2`。
- `FightType` 是位掩码：`& 255` 是 `MONSTER_CLASSIFY_*`（1 獾类 / 2 小型近战 / … / 13 首领 / 19 大型召唤 / 20 骑乘），
  高位 `WARRIOR_ELITE = WARRIOR_MONSTER | 8192`、`WARRIOR_BOSS = | 16384`。
  实测 569 只里 432 普通、106 精英、31 BOSS。

清场：`oScene.GetObjectsByType('Monster')` 拿到 ID 列表，逐个
`oMonster.Die(0, CStrReason('GM', None, {}))`。`Die` 会发 `MSG_WAR_DIE`，
所以 `CKillGroupTrigger`（杀光房间里的怪才开门）会跟着触发，卡门时可以用它解。

### 怪物 AI 强度

`CreateMonster` 的 `dAI` 参数。游戏自己有十几处调用点，写法完全一致：

```python
dAI = {'AIParamLv': lv, 'AIMethod': MONSTERAI_TYPE_DEFAULT}
dAI.update(GetAIConfParam(MONSTERAI_TYPE_HATESEARCH, lv))   # 都传 PARAM_LEVEL_MEDIUM_HIGH
```

表在 `cl_resmgr/aitempparam.py` 的 `g_AITempParam`，两张：
`MONSTERAI_TYPE_DEFAULT(0)` 和 `MONSTERAI_TYPE_HATESEARCH(32)`，各 6 档。

`AIParamLv` 的名字是**距离档 × 强度档**两维合一（`cl_commondefines/cd_other.py`）：

| 值 | 常量 | 距离 | 强度 |
|---|---|---|---|
| 1 | `PARAM_LEVEL_CLOSE_LOW` | 近 | 弱 |
| 5 | `PARAM_LEVEL_CLOSE_HIGH` | 近 | 强 |
| 6 | `PARAM_LEVEL_MEDIUM_LOW` | 中 | 弱 |
| 2 | `PARAM_LEVEL_MEDIUM_HIGH` | 中 | 强 |
| 7 | `PARAM_LEVEL_FAR_LOW` | 远 | 弱 |
| 3 | `PARAM_LEVEL_FAR_HIGH` | 远 | 强 |

`PARAM_LEVEL_CUSTOM(0)` 和 `PARAM_LEVEL_DEF(4)` 有常量但**表里没有**。
`GetAIConfParam` 对 `HATESEARCH` 是 `return g_AITempParam[iAIType][iAILevel]`——
不兜底，传 0 或 4 直接 KeyError。（`DEFAULT` 那条分支倒是有 `PARAM_LEVEL_CLOSE_LOW` 兜底。）

各档实际差异：

- **仇恨搜索表**：`DodgeMaxTimes` 2(强)/1(弱)、`NearDis` 4.0(近档)/2.0、`PatrolFace`。
  `SceneAttentionArea` 和 `ShowPosID` 是 `[]` vs `None`，都是空，不算差异。
  **`ViewR` / `GuardDis` / `SearchDis` 六档全是 99.0**，视野这维根本不变。
- **默认行为表**（游戏在这些调用点没用）：`GuerrillaInterval` 200/400、
  `GuerrillaProb` 100/50、`FuzzyInterval` 200/400、`HideTime` 200/400，
  `RangedPosMinDis` 3/4/5、`RangedPosMaxDis` 5/6/7、`RangedPosR` 10/15/20。
  这张表才是"走位和游击有多凶"的来源。

`AIMethod` 是 `MONSTERAI_TYPE_*` 位掩码：
`0 默认 / 1 游击 / 2 区域移动 / 4 守卫 / 8 躲藏 / 16 模糊攻击 / 32 仇恨搜索 /
64 幸存者追击 / 128 幸存者区域移动`。

参数的中文名在 `cl_betree/monsteragent.py` 的 `CAgent.m_ConfigKey`（22 条），
默认值在 `m_DefaultConfig`，`m_Time2FrameConfig` 列的 7 个参数填的是时间、
agent 会再 `Time2Frame` 转成帧。

### 骰子

`wm3001.CDiceElement.TempPointRange` = `{周目: {品质: [可出的点数]}}`：
周目 1 最高 6 点、周目 2 最高 12、周目 3 最高 18。
`SetAnchoringPoint` 设的是**点数总和**，不是骰子面数，roll 的下限会变成
`max(锚定, 上次生效点数) + 1`。

## 游戏数据文件里的几个陷阱

- 81 个 JSON **全部带 UTF-8 BOM**，`JSON.parse` 直接吃会报错。
- 铭刻的 `LimitWeaponType` / `ExcludeWeaponType` 装的是武器的 **`CategoryLabel`** 标签值（1–26），
  不是 `WeaponType`（1001…）。
- 灵佑的 `UseHero` 和天赋的 `Career` 存的是英雄的 **`Career`**（101…），不是英雄 ID（201…）。
- 武器的 `ItemType`（69633…）要到 `物品种类_ITEM.json` 里反查才有中文类别。
- 赛季任务有两份源：`Season_Task.json` 是 `{赛季号: {任务ID}}` 二级结构，**7 个赛季齐全**；
  `Season{N}_Task.json` 只出到 S6。奖励定义在 `Season_Reward1.json`(S1-2) 和 `Season_Reward2.json`(S3-7)。
- 名称和描述里混着 `#NT#`（不翻译标记）和 `<sprite name=...>`（内嵌图标），要清洗。

## 验证方式

```bash
python3 tools/extract_gamerules.py             # 反编译产物变了就重跑
npm test                                       # 133 个测试，会拿 gamerules.json 做断言
python3 tools/verify_with_python.py test/golden/user_1.dat test/golden/js_reencoded.dat
```

最后一条是关键：用 **CPython 自己的 marshal** 读 JS 产出的存档并逐节点比对，
游戏侧读档走的就是这条路径。
