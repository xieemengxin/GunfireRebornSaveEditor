# GMPro 工作台

《枪火重生》的 GM **Python** 脚本生成器 + **纯前端**存档编辑器。

替代 `SafetyCTF/Gunfire/LuaScript/web`（Vue3 + Element Plus + Flask 后端）。
两处根本变化：脚本从 Lua 换成 Python；存档编辑不再走后端，全部在浏览器里做。

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # 产物在 dist/，纯静态，扔哪都能跑
npm test           # 完整回归测试
npm run typecheck
```

---

## 一、脚本从 Lua 换成 Python

脚本层对齐 `GMScripts/New_Python/Utils.py`。翻译规则：

| Lua | Python |
|---|---|
| `require("Utils")` | `from Utils import Utils` |
| `GMP.buildValue("[i,i,i]", a, b, c)` | `[a, b, c]` |
| `GMP.buildValue("{i:{s:(i,i)}}", ...)` | `{13804: {'AttSpeed': (3000, 0)}}` |
| `local x = 1` | `x = 1` |
| `-- 注释` | `# 注释` |
| `nil` | `None` |

十一个模块：武器、天赋、秘券、灵佑、令牌(S5)、骰子(S6)、符石符能(S7)、属性、NPC、**刷怪**、实用工具。
侧栏标签同时是 API 索引——每个模块旁边标着它产出的 `Utils.*` 接口。

把 `GMScripts/New_Python/Utils.py` 放进游戏的 `Scripts` 目录即可。生成的**每一个**
代码块都会自行执行 `from Utils import Utils`，单独复制或下载后都不需要预先运行
`Utils.py`，也不依赖前一次脚本留下的 globals。

**生成的每一段代码都过 CPython 的 `compile()`**（见 `test/python-syntax.test.ts`），
不是"看着像 Python"。

---

### 刷怪

`Utils.spawnMonsters(heroId, SID, 数量, 半径, 等级增量)` 把怪均匀铺在玩家周围的圆周上，
落点先经 `Scene_GetSpace` 校正。要点：

- **怪物是按战场配置的**。`m_ResMgr.CreateMonster` 先 `GetMonsterData(SID)`，
  当前战场没配这个怪就报「战场X未配置怪物」并返回 None。569 个怪分布在 5 个战场，
  面板会拦住跨战场的组合。
- **等级是增量**：`iGrade += GetMonsterBaseGrade(iScene)`，0 就是跟当前关卡同级。
- 类型和分类从 `怪物.json` 的 `FightType` 位掩码解出来：低 8 位是 `MONSTER_CLASSIFY_*`，
  高位带 `WARRIOR_ELITE` / `WARRIOR_BOSS`。
- `Utils.killAllMonsters(heroId[, SID])` 清场，走 `Die()` 会正常发 `MSG_WAR_DIE`，
  所以「杀光才开门」这类 `CKillGroupTrigger` 会跟着触发——**卡门时能用它解**。

**AI 强度**由 `Utils.buildMonsterAI(档位, 行为掩码, 是否叠加行为表, 覆盖项)` 拼出来，
写法照抄游戏自己那十几处调用点：

```python
dAI = {'AIParamLv': lv, 'AIMethod': method}
dAI.update(GetAIConfParam(MONSTERAI_TYPE_HATESEARCH, lv))
```

- `AIParamLv` 就是「AI 强度」，名字是**距离档 × 强度档**两维合一：
  `1 近·弱 / 5 近·强 / 6 中·弱 / 2 中·强 / 7 远·弱 / 3 远·强`。
  `PARAM_LEVEL_CUSTOM(0)` 和 `PARAM_LEVEL_DEF(4)` 有常量但**不在 `g_AITempParam` 里**，
  而 `GetAIConfParam` 对仇恨搜索表是直接下标取值、不兜底，传进去会 KeyError——面板会拦。
- 只用仇恨搜索表时，档位真正改到的只有 `DodgeMaxTimes`（闪避 强2/弱1）、
  `NearDis`、`PatrolFace` 三项。**`ViewR`/`GuardDis`/`SearchDis` 六档全是 99.0**，
  视野这维实际不变。
- 勾「叠加行为参数表」会再合并一层 `MONSTERAI_TYPE_DEFAULT` 的表，
  `GuerrillaInterval`/`GuerrillaProb`/`FuzzyInterval`/`RangedPosR` 等 12 项才会跟着档位变，
  怪明显更活跃。游戏自己在这些调用点没叠这层。
- 面板把最终字典摊开，标出哪些「随档位变」、哪些是时间值（agent 会 `Time2Frame` 转帧），
  参数中文名取自 `CAgent.m_ConfigKey`，可以逐项覆盖。档位还能逐只怪单独指定。

## 二、存档编辑：后端整个拿掉了

原来是 上传 → 服务端 session → 操作队列 → 下载。现在解密、编辑、加密、校验码全在浏览器。
服务器只发静态文件，没有会话，也就没有会话过期和排队。

### 存档格式（实测自 `user_1.dat`）

```
文件 = 'EF2S'(4) + 0x01(1) + CRC16(2, 小端) + AES-256-CBC(PKCS7(marshal.dumps(root)))
       AES key/iv 是游戏内写死的常量，CRC16 算的是 AES 密文

root 里三个字段是二次加密的 bytes：基础.WeaponStore / 其他3.SeasonTask / 其他3.SeasonReward
  = DES-CBC(PKCS7(marshal.dumps(值) + 特征码))
  DES key = md5("GUNFIRE" + accountId).hexdigest()[:8]
  DES iv  = "d3a6c141"
  特征码  = hex(crc32(b"GUNFIRE"+accountId, crc32(marshal数据)))[2:] 的 ASCII，长度 1-8 可变
  accountId 取自 基础.AllDlcInfo.Player
```

`src/core/` 里全套是从零实现的：Python marshal 读写器（v4 + 引用表）、DES、MD5、CRC16/CRC32。
AES 优先用 WebCrypto，但浏览器只在安全上下文（`https://` 或 `localhost`）暴露 `crypto.subtle`，通过 `http://IP` 打开页面时它是 `undefined`，解密会炸 `Cannot read properties of undefined (reading 'importKey')`。所以 `crypto/aes.ts` 自带纯 JS AES-256-CBC 兜底（FIPS-197 / NIST SP 800-38A 向量校验，真实存档上与 WebCrypto 逐字节一致），外层 400 KB 存档解码约 70 ms。

### 怎么证明游戏读得出来

三层验证，都能在本机跑：

1. **解析器完备** —— 手写 marshal reader 对真实存档消费 561894/561894 字节，零余数。
2. **往返一致** —— `decode(encode(decode(原档)))` 与原树深度相等，三个 DES 字段特征码全部通过。
3. **跨语言** —— `tools/verify_with_python.py` 用 **CPython 自己的 marshal** 读 JS 产出的文件，
   逐节点比对。游戏侧读档走的就是这条路径。

```bash
npm test
python3 tools/verify_with_python.py test/golden/user_1.dat test/golden/js_reencoded.dat
```

体积对照：原档 marshal 负载 561894 B，JS 重新编码 554610 B（−1.30%）。
用 marshal v2 会涨 26%，所以写入端对齐 v4 + FLAG_REF。

---

## 三、权威数值从反编译代码来，不从 db 猜

`public/db/gamerules.json` 由 `tools/extract_gamerules.py` 从
`decompiled_data1_full/clientlogic` 抽出来，`npm test` 会拿它做断言。

```bash
python3 tools/extract_gamerules.py                 # 默认读 ../decompiled_data1_full/clientlogic
python3 tools/extract_gamerules.py <反编译目录> <输出文件>
```

为什么必须这样：`db/` 下那 81 个 JSON 是给客户端做**展示**用的，
关键约束根本不在里面，全在游戏代码里：

| 数值 | 真正的出处 |
|---|---|
| 强化模组改哪个属性、区间多少 | `cl_perform/weaponenhance/p138xx.py` 的 `m_EnhanceAttr` |
| 天赋 / 秘券 / 灵佑的等级上限 | `cl_platformdata/pc/<类别>/pXXXX.py` 的 `m_MaxLevel` |
| 令牌本体的可用等级 | `cl_platformdata/pc/wand/wXXXX.py` 的 `m_LevelInfo` |
| 魂玉的可用等级 | `cl_platformdata/pc/wandcomp/wcXXXX.py` 的 `m_ActionInfo` |
| 令牌词条的浮动区间 | `cl_wardata/wm3001.py` 的 `CWandElement.m_Config` |
| 骰子的点数分档 | 同上，`CDiceElement.TempPointRange` |
| S7 符石的品质与点数上限 | `s7module/mXXXX.py` 的 `m_QualityConfig` / `m_PointMax` |
| S7 符能的可选点数 | `s7crystal/csXXXX.py` 的 `m_CanChoosePoint` |
| 属性倍率的基数与硬边界 | `cl_object/baseattr.py` 的算式与 `g_LimitInfo` |
| 周目 / 轮回 / 各种上限 | `cl_cscommondef/cs_playmode.py`、各组件的模块常量 |

### 一键秘卷档

把每条解锁的进度卡在**差一步**，进游戏边打边掉。这不是"全解锁"——局内完成解锁时
（`cl_progressunlock.AddProgress`）给的是真东西：

- **秘卷** 直接掉在怪物尸体旁，当场捡（除非它在本局的 `ForbidRelic` 里）
- **武器** 现造一把，等级 `GetWeaponRewardGrade + 1`，BOSS 关再 +1 级、多一条铭刻，
  还带 `m_UnlockInscription` 指定的优先铭刻

所以**不能直接写成目标值**：那样登录时 `ChangeProgressTarget` 会一次性判完成，
只点亮图鉴，局内什么都不掉。

两条机制决定了怎么写才有效：

1. `GetWarData` 只把 **PG 里的**条目带进战斗，`DN` 里的不会。已经解锁过的想重新刷，
   必须先从 DN 挪出来——所以这个操作**总是清 DN**。
2. `GetWarData` 还会按 `iRound < m_RoundLimit` 过滤。156 条里 **119 条门槛是周目 1**、
   **37 条要周目 2 及以上**，低周目下后者根本不会进战斗，写了也白写——面板按周目筛。

156 条解锁 = 110 秘卷 + 46 武器，其中 18 条目标值本来就是 1（差一步 = 0，第一次触发就掉）。
155/156 是击杀触发，要打到 `m_TargetMonsterBase` 里的怪才算数。

### 武器仓库的二级编辑页

`基础.WeaponStore` 的结构是 `{槽位: {SID, Com: {Enhance: {EH, TEHI}, Inscription: {Inscription, SealedIns}}}}`。
点「新增武器」或某行的「编辑」进二级页面，分三步：选武器 → 配铭刻 → 配强化。

**校验完全照游戏读档时的 `CheckWeapon` 来**，因为这些不是建议，`LoadEquip` 会真的丢东西：

| 违规 | 游戏的处理 |
|---|---|
| 武器不在 `g_WeaponPut` 投放池 / 是基础武器 | **整条记录丢掉** |
| 铭刻超 6 个、双子超 1 个、专属超 3 个 | **铭刻全清** |
| 铭刻在铭刻库里权重是 0（不投放） | 剔除该条 |
| 铭刻的限制/排斥不满足 | 剔除该条 |
| 强化超 1 个、属性名不对、数值越界 | **丢掉该强化** |

116 条武器投放记录里只有 73 条可投放，330 条铭刻里有 62 条权重是 0——
面板会把这些直接标红，不会让你写完了才发现进游戏没了。

## 四、修掉的老问题

| 问题 | 老版本 | 现在 |
|---|---|---|
| 赛季元组键 | 依次猜 `(5, id)` / `__tuple__(5, id)` / `(5,id)` / `[5, id]` 四种字符串 | `PyTuple` 是一等公民，直接定位 |
| 赛季字段集 | 无条件绑 `SG/CE/RG` | 按赛季声明：S1/S2 只有 `RC/SG/CE`，S3 起多 `SGC/RG`，S6 起多 `SSG` |
| 赛季满级 | 写死 300 | 读 `SeasonData.MaxLevel`（S1/S2 是 999，S3 起是 65000） |
| 第七赛季 | 存档侧完全缺席 | 任务读合并版 `Season_Task.json`（7 个赛季齐全），奖励读 `Season_Reward2.json` |
| 一键解锁 | 写 `str(id)` 字符串键，游戏按 int 查不到 → 提示成功但进游戏没反应 | 写整数键，和游戏自己写的一致 |
| 一键秘卷档 | 清掉 `relic.I` / `weapon.I` / `KMI`，且没有周目筛选 | 清图鉴其实没必要（DN 一清，`FixData` 就没条目可遍历，不会拿 KMI 把进度重算回去）；改成按周目门槛筛 |
| 铭刻适配 | 拿武器的 `WeaponType`(1001…) 去比 `LimitWeaponType`(1–26) | 比 `m_ClassifyTag`（就是 `CategoryLabel`），两边是同一个命名空间 |
| 铭刻限制规则 | 只用 JSON 里的 4 段，且把「全部命中」当成了「命中其一」 | 真实是两个**三元组**共 6 条：`limitTag` 必须**全部**命中、`anyTag` 命中其一、还有**铭刻互斥**。28 条有 anyTag、33 条有互斥、6 条要求多标签全中 |
| 铭刻投放 | 没判断 | 铭刻库里权重 0 的 62 条读档会被剔除 |
| 灵佑归类 | 拿英雄 ID(201…) 去匹配 `UseHero` | `UseHero` 存的是 `Career`(101…)，按 Career 匹配 |
| 武器类型 | 显示裸数字 | 由 `物品种类_ITEM.json` 的 `ItemType` 反查中文类别 |
| 富文本 | `#NT#隐秘海蛇`、`<sprite name=...>` 直接显示 | 统一清洗 |
| 批量操作 | 点完不知道发生了什么 | 先出清单：写哪些路径、多少条、值按什么约定 |
| `http://IP` 打开解密报错 | `AES解密失败 … reading 'importKey'`（非安全上下文没有 `crypto.subtle`） | 纯 JS AES 兜底，页面真正做到扔哪都能跑 |

### 强化那一块（这次重点修的）

| # | 老版本 | 实际 |
|---|---|---|
| 1 | 强化属性名读 `强化.json` 的 `PropertyEnhance.AddedProperty` | 真值在 `m_EnhanceAttr`，还带取值区间 |
| 2 | 倍率一律默认 3000 | 逐个模组不同：猛攻 3000–4500、扩容 4000–6000、元素 6000–8000 |
| 3 | 灵巧也填正数 | `FillTime` 是 **−4000 ~ −2000**，正数方向就反了 |
| 4 | 暴击 / 幸运的值填在**倍率**位 | 这两个 `倍率区间是 (0,0)`，值必须填**加值**位（8000–12000 / 40–60），填倍率完全不生效 |
| 5 | 倍率随便填 | 游戏掷出来的值会 `// 100 * 100` 取整 |
| 6 | `m_Enhance = None` 表示不加强化 | `Utils.addWeapon` 会对它 `len()`，直接 TypeError |
| 7 | 传了 dict 就以为生效了 | `AddEnhance(1)` 此时 `iNum = min(1, 1-1) = 0`，`_ApplyEnhance` 根本没跑，**属性本局不生效** |
| 8 | 铭刻适配拿 `WeaponType` 比 | 比的是 `CategoryLabel` 标签 |

### 其他同类错误

| 项 | 老版本 | 实际 |
|---|---|---|
| 灵佑等级 | 默认 99 | 123 个灵佑 `m_MaxLevel` **全是 1**；99 首次会被夹回并打 err，已在身上时 `SetLevel` 直接 return |
| 秘券等级 | 全局 1/2 二选一 | 242 个里 36 个 `m_MaxLevel` 就是 1，逐条按上限来 |
| 令牌等级 | 输入框 1–10 | `m_LevelInfo` 的键：20 个令牌是 1–3，初始令牌只有 1 |
| 魂玉等级 | 默认 3 | `m_ActionInfo` 的键逐个不同：34 个只有 1、45 个只有 2、25 个只有 3，只有 19 个全有 |
| 令牌词条品质 | 输入框 1–6 | 只有 1–4；7 个词条有固定品质表，只认表里那几档 |
| 词条浮动 | 默认 9999 | 按品质分档、步长 10（Q4 正向是 180–200），而且**协议里只占 1 字节**，9999 会溢出 |
| S7 符石 SP | 写死 0–30 | 上限是该品质的 `m_PointMax`，逐个不同；品质必须在 `m_QualityConfig` 里 |
| S7 符能 TP | 写死 3–8 | 必须落在该符能的 `m_CanChoosePoint` 里；**237 个里 94 个这张表是空的，GM 造不出来** |
| 属性倍率 | 注释写"10000 不变、20000 翻倍" | 算式是 `基础值 × (10000 + 倍率) ÷ 10000`，**0 才是不变，10000 是翻倍** |
| 属性上限 | 无提示 | `g_LimitInfo` 有硬边界；倍率低于 −10000 会被夹住并告警 |
| 周目 | 输入框 0–10 | `ROUND_MAX = 3`（普通/精英/噩梦）。0–10 那个是**轮回** `m_Cycle`，另一个字段 |
| 轮回 | 完全没有 | 新增 `Utils.setCycle`；`MAX_CYCLE = {1:0, 2:0, 3:10}`，只有噩梦周目能开 |
| 骰子锚定点数 | 输入框 1–6 | 是点数**总和**，按周目分档最高到 18 |

`GMScripts/New_Python/Utils.py` 里对应的实现也一起修了（`addWeapon` 的强化应用、
`addBenedictions` 的默认等级、`AddS7Crystal` 的起始点数、新增 `setCycle`）。

---

## 五、目录

```
src/
  core/                    纯逻辑，无 UI 依赖，全部可单测
    marshal/               types(PyDict/PyTuple/PyBytes/PyFloat) · reader · writer · opcodes
    crypto/                des · md5 · crc · aes(WebCrypto，缺失时回退纯 JS) · bytes
    save/                  constants · archive(编解码) · schema(字段说明) · ops(批量操作) · diff
    codegen/               python(字面量) · emitters(十个生成器) · types
  data/                    loader(剥 BOM) · gameData(游戏数据目录)
  ui/
    design/                tokens.css · base.css
    components/            DataTable · FieldRow · TheSeal · CodeCard · Modal · Callout · SelectedList
    modules/generator/     十个脚本面板
    modules/save/          存档工作台与七个分区面板
public/db/                 81 个游戏数据 JSON（全部带 UTF-8 BOM，loader 会剥掉）
test/                      crypto · aes · archive · ops · codegen · python-syntax
tools/verify_with_python.py 跨语言校验脚本
```

## 六、设计

「漆器工作台」，不用组件库，`src/ui/design/tokens.css` 是唯一的颜色/字体来源。
两套主题共用同一组变量名，顶栏可切、记在 localStorage：

- **温木**（默认）暖褐暗色，比纯黑亮一大截，长时间盯着不压抑
- **宣纸** 浅色版

命名约定：`-bright` 是「更醒目的文字色」，`-dim` 是「更弱的描边色」。
浅色主题里 `-bright` 比基色更深、`-dim` 更浅——语义一致，明度反过来，
所以组件一行都不用改。实心强调面（主按钮、选中态）另有 `--solid-*` 一组，
保证两套主题的对比度都够。

颜色带语义，不是装饰：**朱砂**=写入/危险，**青瓷**=只读/已验证，**鎏金**=结构与游戏 ID。

因为部署在国内服务器，**不用 Google Fonts**，全部走系统字体栈。
排版人格来自角色分工：宋体字标、系统无衬线做界面、**所有游戏数据（ID / 数值 / 路径）一律等宽 + 表格数字**。

签名元素是**印章**：脚本面板上盖的是这段代码依赖的 `Utils.*` 接口；
存档面板上盖的是三个 DES 字段的特征码验签结果。两处都是真实机制的可视化。

## 七、更新游戏数据

把新的 dump 覆盖到 `public/db/`，带不带 BOM 都行。
`SeasonData.json` 里多一个赛季，赛季选择器自动多一项；
`src/core/save/schema.ts` 的 `SEASON_REWARD_FIELDS` 给新赛季加一行 `seasons: [...]` 就够了。

游戏更新之后，反编译产物变了要重跑一次提取器：

```bash
python3 tools/extract_gamerules.py && npm test
```

测试会拿 `gamerules.json` 做断言，数值对不上会直接失败——这就是防止再次"照着 db 猜"的闸门。
