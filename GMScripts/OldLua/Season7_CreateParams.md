# Season7 CreateCrystal 和 CreateModule 参数说明

根据 `m_SeasonCon.log` 中的对象结构分析。

## CreateCrystal 参数

### 函数签名
```lua
CreateCrystal(oGame, oCrystalCon, dData, iPointID=0, dTmp=None)
```

### dData 字典可用参数

#### 必需参数
- **`SID`** (integer) - 符能的 SID (Stone ID)
  - 示例: `1012`, `1126` 等
  - 可用的 SID 列表在 `m_SeasonCon.m_UnLockCrystal` 中

- **`TP`** (integer) - TotalPoint，总点数
  - 有效范围: 3-8 (根据 `m_MaxPoint` = 8)
  - 示例: `3`, `5`, `8`

#### 可选参数（推测）
- **`QL`** (integer) - Quality，品质等级
  - 默认值: 1
  - 示例: `1`, `2`, `3`

- **`PI`** (dict) - PointInfo，点数分布信息
  - 格式: `{(x, y): point_value, ...}`
  - 示例: `{(1, 0): 2, (1, -1): 1}`
  - 说明: 定义符能在网格中的点数分布

- **`EPI`** (dict) - ExtPointInfo，额外点数信息
  - 格式: 字典
  - 默认: `{}`

- **`R`** (integer) - Rotate，旋转状态
  - 范围: 0-3 (4个旋转方向)
  - 默认: 0

### 示例

#### 基础创建（最小参数）
```lua
local crystalData = GMP.buildValue("{s:i,s:i}", "SID", 1126, "TP", 5)
local oCrystal = season7.CreateCrystal(oGame, Master1.m_SeasonCon, crystalData)
```

#### 完整创建（含可选参数）
```lua
local crystalData = GMP.buildValue(
    "{s:i,s:i,s:i,s:i}",
    "SID", 1126,
    "TP", 8,
    "QL", 1,
    "R", 0
)
local oCrystal = season7.CreateCrystal(oGame, Master1.m_SeasonCon, crystalData)
```

### Crystal 对象的重要属性（创建后可用 setattr 修改）

从 dump 的 `__dict__` 中提取：
- `m_TotalPoint` - 总点数
- `m_PointInfo` - 点数分布
- `m_ExtPointInfo` - 额外点数
- `m_Rotate` - 旋转状态
- `m_MaxPoint` - 最大点数 (通常为8，只读配置)
- `m_Quality` - 品质等级
- `m_SID` - 符能 SID (只读)

---

## CreateModule 参数

### 函数签名
```lua
CreateModule(oGame, oModuleDataCon, dData, iPointID=0, dTmp=None)
```

### dData 字典可用参数

#### 必需参数
- **`SID`** (integer) - 符石的 SID (Stone ID)
  - 示例: `2093`, `2081` 等
  - 可用的 SID 列表在 `m_SeasonCon.m_UnLockModule` 中

- **`QL`** (integer) - Quality，品质等级
  - 有效值: 1, 2, 3, ...
  - 示例: `1`

- **`SP`** (integer) - StartPoint，起始点数
  - 默认值: 0
  - 示例: `0`, `5`, `10`

#### 可选参数（推测）
- **`PM`** (dict) - PointMax，最大点数配置
  - 格式: `{quality: max_point, ...}`
  - 示例: `{1: 10, 2: 20}`
  - 说明: 每个品质等级对应的最大点数

### 示例

#### 基础创建（最小参数）
```lua
local moduleData = GMP.buildValue("{s:i,s:i,s:i}", "SID", 2093, "QL", 1, "SP", 0)
local oModule = season7.CreateModule(oGame, Master1.m_SeasonCon, moduleData)
```

#### 带起始点数创建
```lua
local moduleData = GMP.buildValue("{s:i,s:i,s:i}", "SID", 2093, "QL", 1, "SP", 10)
local oModule = season7.CreateModule(oGame, Master1.m_SeasonCon, moduleData)
```

### Module 对象的重要属性（创建后可用 setattr 修改）

从 dump 的 `__dict__` 中提取：
- `m_Point` - 当前点数（对应 SP）
- `m_Quality` - 品质等级（对应 QL）
- `m_PointMax` - 最大点数配置（字典）
- `m_SID` - 符石 SID (只读)
- `m_QualityConfig` - 品质配置（只读）

---

## 容器 (oCrystalCon / oModuleDataCon) 可设置的属性

实际上 `oCrystalCon` 和 `oModuleDataCon` 都指向 `m_SeasonCon` 容器对象。

### m_SeasonCon 的可修改属性

从 dump 的 `__dict__` (214-362行) 中提取：

- `m_RowNum` - 行数 (默认: 4)
- `m_ColNum` - 列数 (默认: 4)
- `m_UnlockRowNum` - 解锁行数 (默认: 4)
- `m_UnlockColNum` - 解锁列数 (默认: 4)
- `m_UnLockModule` - 已解锁的符石字典 `{SID: 1, ...}`
- `m_UnLockCrystal` - 已解锁的符能字典 `{SID: 1, ...}`
- `m_Module` - 符石容器 `{ID: oModule, ...}`
- `m_Crystal` - 符能容器 `{ID: oCrystal, ...}`
- `m_EquipMap` - 装备映射字典
- `m_Item2Pos` - 物品到位置的映射
- `m_PointMap` - 点数映射 `{(row, col): point, ...}`
- `m_ExtraPoint` - 额外点数
- `m_ExtraPointInfo` - 额外点数信息
- `m_BeneCrystal` - 灵佑符能

### 示例：修改容器属性

```lua
-- 解锁所有行列
GMP.setattr(Master1.m_SeasonCon, "m_UnlockRowNum", 10)
GMP.setattr(Master1.m_SeasonCon, "m_UnlockColNum", 10)

-- 解锁新的符石/符能
local unlockModules = Master1.m_SeasonCon.m_UnLockModule
unlockModules[2999] = 1  -- 解锁 SID 2999 的符石
```

---

## 注意事项

1. **SID 必须已解锁**: 创建前确保 SID 在 `m_UnLockModule` 或 `m_UnLockCrystal` 中
2. **点数范围**: Crystal 的 TP 应在 3-8 之间（具体范围看 `m_MaxPoint`）
3. **容器参数**: `oCrystalCon` 和 `oModuleDataCon` 都传递 `Master1.m_SeasonCon`
4. **iPointID 参数**: 通常传递 0 即可
5. **dTmp 参数**: 临时数据，通常不传或传 None

## 完整创建流程示例

```lua
require("Utils")
local season7 = GMP.importModule("cl_seasonplay.season7")
local heroId = 268437487
local Master1 = Utils.getMaster(heroId)
local oGame = Master1.m_Game

-- 创建符石
local moduleData = GMP.buildValue("{s:i,s:i,s:i}", "SID", 2093, "QL", 1, "SP", 0)
local oModule = season7.CreateModule(oGame, Master1.m_SeasonCon, moduleData, 0)

if oModule then
    -- 可选: 修改符石属性
    GMP.setattr(oModule, "m_Point", 10)

    -- 添加到容器
    Master1.m_SeasonCon.AddS7Item(oModule, "lua_create")
end

-- 创建符能
local crystalData = GMP.buildValue("{s:i,s:i}", "SID", 1126, "TP", 8)
local oCrystal = season7.CreateCrystal(oGame, Master1.m_SeasonCon, crystalData, 0)

if oCrystal then
    -- 可选: 修改符能属性
    GMP.setattr(oCrystal, "m_Rotate", 2)

    -- 添加到容器
    Master1.m_SeasonCon.AddS7Item(oCrystal, "lua_create")
end
```
