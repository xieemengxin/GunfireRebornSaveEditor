# Lua Utils 功能生成器

这是一个基于Vue3的纯前端工具，用于生成调用Utils.lua中功能的Lua代码。支持可视化配置游戏功能并自动生成对应的Lua脚本。

## ✨ 功能特性

- **🔫 武器管理**: 可视化武器选择、等级配置、铭刻选择和强化模组配置
- **🎯 天赋管理**: 基于英雄的天赋选择、等级配置和详细描述展示
- **🎴 秘券管理**: 秘券选择、稀有度筛选、等级选择和效果预览
- **✨ 灵佑管理**: 基于英雄的灵佑选择和配置
- **🎭 令牌管理**: 三步式令牌配置（令牌→魂玉→词条）
- **⚙️ 属性修改**: 角色和武器属性的精确修改
- **🛠️ 其他工具**: 复活、添加货币、NPC管理等实用功能

## 安装和运行

### 1. 安装依赖
```bash
cd web
npm install
```

### 2. 启动开发服务器
```bash
npm run dev
```

### 3. 构建生产版本
```bash
npm run build
```

## 使用方法

### 基本使用

1. 打开浏览器访问 `http://localhost:3000`
2. 选择需要的功能Tab页
3. 填写相应的配置参数
4. 点击"生成代码"按钮
5. 复制生成的Lua代码到游戏中使用

## 🎮 核心功能模块

### 🔫 武器管理
- **可视化选择**: 通过分页表格浏览和搜索武器
- **强化配置**: 8种强化模组可选（无强化、扩容、灵巧、神速等）
- **铭刻系统**: 支持6个铭刻位的配置
- **数据联动**: 基于`武器_ITEM.json`和`铭刻.json`数据

### 🎯 天赋管理  
- **英雄关联**: 天赋按英雄分类显示，而非通用职业
- **等级配置**: 支持单独设置每个天赋的等级（1-上限）
- **详细信息**: 鼠标悬停显示各等级天赋描述
- **数据源**: 集成`天赋.json`和`英雄.json`数据

### 🎴 秘券管理
- **稀有度系统**: 基于`ShopInfo.ItemQuality`显示稀有等级
- **双重效果**: 支持普通(1)和强化(2)两种效果等级
- **效果预览**: 鼠标悬停显示不同等级的效果描述
- **筛选功能**: 按稀有度筛选秘券

### ✨ 灵佑管理
- **英雄专属**: 灵佑按适用英雄分类（通用/英雄专属）
- **智能筛选**: 根据`UseHero`字段与英雄数据关联
- **去除分类**: 移除了原有的攻击类/防御类等分类

### 🎭 令牌管理（新增）
- **三步配置**:
  1. **添加令牌**: 选择令牌ID和等级
  2. **添加魂玉**: 选择魂玉类型、等级和数量  
  3. **添加词条**: 多词条选择，支持品质和浮动范围配置
- **分步代码**: 生成三个独立的Lua脚本，可分别执行
- **数据源**: 基于`S5_Wand.json`、`S5_WandComp.json`、`S5_WandAbilityData.json`

### ⚙️ 属性修改
- **角色属性**: 攻击力、生命值、移动速度等
- **武器属性**: 武器相关属性修改
- **预设模式**: 高伤害、坦克、高速度等快速配置

### 🛠️ 其他工具
- **复活系统**: 玩家复活功能
- **货币管理**: 精魄、金币添加
- **NPC控制**: NPC相关操作
- **实用功能**: 各种辅助工具

## 🌟 核心特性

### 📋 分页表格系统
- **统一组件**: `PaginatedTable`组件提供一致的数据浏览体验
- **智能搜索**: 支持多字段模糊搜索
- **灵活筛选**: 可配置的筛选选项
- **响应式设计**: 适配不同屏幕尺寸

### 🔗 数据关联系统
- **英雄-天赋关联**: 天赋按英雄分类，显示英雄名称而非职业
- **英雄-灵佑关联**: 灵佑根据UseHero字段关联到具体英雄
- **稀有度映射**: 秘券稀有度基于ItemQuality字段自动显示

### 💡 用户体验优化
- **即时反馈**: 操作后立即显示成功/错误消息
- **数据预览**: 鼠标悬停显示详细信息
- **一键复制**: 生成代码后可一键复制到剪贴板
- **分步执行**: 令牌管理支持分步骤执行脚本

## 📊 数据源集成

### 游戏数据文件
项目从`db/`目录加载以下游戏数据：

| 数据文件 | 用途 | 对应功能 |
|---------|------|---------|
| `武器_ITEM.json` | 武器基础数据 | 武器管理 |
| `铭刻.json` | 铭刻数据 | 武器管理 |
| `天赋.json` | 天赋数据 | 天赋管理 |
| `英雄.json` | 英雄信息 | 天赋/灵佑关联 |
| `秘券.json` | 秘券数据 | 秘券管理 |
| `灵佑.json` | 灵佑数据 | 灵佑管理 |
| `S5_Wand.json` | 令牌数据 | 令牌管理 |
| `S5_WandComp.json` | 魂玉数据 | 令牌管理 |
| `S5_WandAbilityData.json` | 令牌词条数据 | 令牌管理 |

### 数据处理特性
- **智能解析**: 自动处理复杂的嵌套数据结构
- **关联查询**: 支持跨文件的数据关联（如天赋-英雄关联）
- **缓存机制**: 数据加载后缓存，提升性能
- **错误处理**: 完善的数据加载错误处理

## 💻 生成代码示例

### 🔫 武器管理
```lua
require("Utils")
local heroId = 268437481
local iSID = 1402  -- 武器ID
local iGrade = 10  -- 武器等级
local inscriptionList = GMP.buildValue("[i,i,i,i,i,i]",13051,4820,4849,4904,4865,4819)
local m_Enhance = GMP.buildValue("{i:{s:(i,i)}}",13804,"AttSpeed",3000,0)  -- 神速强化
Utils.addWeapon(heroId,iSID,iGrade,inscriptionList,m_Enhance)
```

### 🎯 天赋管理
```lua
require("Utils")
local heroId = 268437481
-- 添加单个天赋，等级3
Utils.addTalent(heroId, 1301, 3)
-- 添加多个天赋，不同等级
Utils.addTalent(heroId, 1302, 5)
Utils.addTalent(heroId, 1303, 2)
```

### 🎴 秘券管理
```lua
require("Utils")
local heroId = 268437481
-- 添加普通等级秘券
Utils.addRelic(heroId, 2001, 1, 99)
-- 添加强化等级秘券
Utils.addRelic(heroId, 2002, 2, 99)
```

### 🎭 令牌管理（分步执行）
#### 第一步：添加令牌
```lua
require("Utils")
local inspect = GMP.importModule("inspect")
local builtins = GMP.importModule("builtins")
local heroId = 268437481
local Master = Utils.getMaster(heroId)

local wandId = 1005 --令牌SID: 护盾法杖
local wandLevel = 3  --令牌等级
Master.m_WandCon.AddWand(wandId,wandLevel,"GM")
```

#### 第二步：添加魂玉
```lua
require("Utils")
local inspect = GMP.importModule("inspect")
local builtins = GMP.importModule("builtins")
local heroId = 268437481
local Master = Utils.getMaster(heroId)

local compId = 2033 --魂玉SID: 增幅玉
local compLevel = 3 --魂玉等级
local compNum = 99 --魂玉个数
Master.m_WandCon.AddBagComp(compId, compLevel, compNum, "GM")
```

#### 第三步：添加令牌词条
```lua
require("Utils")
local inspect = GMP.importModule("inspect")
local builtins = GMP.importModule("builtins")
local heroId = 268437481
local Master = Utils.getMaster(heroId)

local iWand = Master.m_WandCon.m_CurWand
local iQuality = 4
local iFloatingRange = 9999
Master.m_WandCon.AddWandAbility(iWand, 51251, iQuality, iFloatingRange, 'GM') --法杖冷却
Master.m_WandCon.AddWandAbility(iWand, 51252, iQuality, iFloatingRange, 'GM') --词条增幅
```

## 🛠️ 技术栈

- **Vue 3** - 渐进式JavaScript框架，使用Composition API
- **Element Plus** - 基于Vue 3的桌面端组件库
- **Vite** - 下一代前端构建工具
- **JavaScript ES6+** - 现代JavaScript语法
- **CSS3** - 现代样式技术

## 📁 项目结构

```
web/
├── public/           # 静态资源
│   └── db/          # 游戏数据文件目录
├── src/
│   ├── components/   # Vue组件
│   │   ├── WeaponTab.vue         # 🔫 武器管理
│   │   ├── TalentTab.vue         # 🎯 天赋管理
│   │   ├── RelicTab.vue          # 🎴 秘券管理
│   │   ├── BenedictionTab.vue    # ✨ 灵佑管理
│   │   ├── WandTab.vue           # 🎭 令牌管理（新增）
│   │   ├── AttributeTab.vue      # ⚙️ 属性修改
│   │   ├── ToolsTab.vue          # 🛠️ 其他工具
│   │   └── PaginatedTable.vue    # 📋 通用分页表格组件
│   ├── services/     # 服务层
│   │   └── gameData.js           # 游戏数据加载和处理服务
│   ├── views/        # 页面组件
│   │   └── Home.vue              # 主页面
│   ├── router/       # 路由配置
│   ├── App.vue       # 根组件
│   └── main.js       # 应用入口
├── package.json      # 项目依赖配置
└── vite.config.js    # Vite构建配置
```

## 贡献指南

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 推送到分支
5. 创建 Pull Request

## 许可证

MIT License

## ❓ 常见问题

### Q: 如何加载游戏数据？
A: 将GameDumps中的JSON文件复制到`web/public/db/`目录下，项目会自动加载。

### Q: 生成的代码无法运行？
A: 请检查：
- 英雄ID是否正确（268437481/268437482等）
- 所选择的物品ID是否存在于游戏中
- 参数配置是否在有效范围内

### Q: 令牌管理的三个步骤必须都执行吗？
A: 不是必须的。每个步骤都是独立的Lua脚本，可以根据需要单独执行。

### Q: 如何添加新功能？
A: 可以：
1. 修改对应Tab组件添加新UI
2. 在`gameData.js`中添加数据处理逻辑
3. 更新代码生成函数

## 🚀 版本更新

### v2.0.0 (当前版本)
- ✨ **新增令牌管理**: 完整的三步式令牌配置系统
- 🎯 **天赋系统优化**: 英雄关联、等级配置、描述预览
- 🎴 **秘券系统增强**: 稀有度显示、双重效果、等级选择
- ✨ **灵佑系统改进**: 英雄专属分类、去除通用分类
- 📋 **通用组件**: 可复用的分页表格组件
- 🔧 **数据服务优化**: 更完善的数据加载和处理

### v1.0.0
- 🎉 初始版本发布
- 🔫 武器管理基础功能
- 🎯 天赋管理基础功能
- 🎴 秘券/灵佑管理基础功能
- ⚙️ 属性修改功能
- 🛠️ 其他实用工具