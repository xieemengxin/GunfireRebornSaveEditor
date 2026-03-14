<template>
  <div class="tools-tab">
    <el-row :gutter="20">
      <!-- 复活功能 -->
      <el-col :span="12">
        <el-card class="tool-card">
          <template #header>
            <span>复活玩家</span>
          </template>
          <el-form :model="relifeForm" label-width="80px">
            <el-form-item label="英雄ID">
              <el-input v-model="relifeForm.heroId" type="number" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="generateRelifeCode">生成复活代码</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
      
      <!-- 添加货币 -->
      <el-col :span="12">
        <el-card class="tool-card">
          <template #header>
            <span>添加货币</span>
          </template>
          <el-form :model="cashForm" label-width="80px">
            <el-form-item label="英雄ID">
              <el-input v-model="cashForm.heroId" type="number" />
            </el-form-item>
            <el-form-item label="货币类型">
              <el-select v-model="cashForm.cashType">
                <el-option label="精魄 (GSCash)" value="gs" />
                <el-option label="金币 (WarCash)" value="war" />
              </el-select>
            </el-form-item>
            <el-form-item label="数量">
              <el-input-number v-model="cashForm.amount" :min="1" :step="1000" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="generateCashCode">生成货币代码</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
    </el-row>
    
    <el-row :gutter="20" style="margin-top: 20px;">
      <!-- 秘券刷新次数 -->
      <el-col :span="12">
        <el-card class="tool-card">
          <template #header>
            <span>秘券刷新次数</span>
          </template>
          <el-form :model="relicRollForm" label-width="80px">
            <el-form-item label="英雄ID">
              <el-input v-model="relicRollForm.heroId" type="number" />
            </el-form-item>
            <el-form-item label="增加次数">
              <el-input-number v-model="relicRollForm.count" :min="1" :max="999" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="generateRelicRollCode">生成刷新代码</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
      
      <!-- 添加NPC -->
      <el-col :span="12">
        <el-card class="tool-card">
          <template #header>
            <span>添加NPC</span>
          </template>
          <el-form :model="npcForm" label-width="80px">
            <el-form-item label="英雄ID">
              <el-input v-model="npcForm.heroId" type="number" />
            </el-form-item>
            <el-form-item label="NPC ID">
              <el-input v-model="npcForm.npcId" type="number" />
            </el-form-item>
            <el-form-item label="自动行动">
              <el-switch v-model="npcForm.autoAction" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="generateNpcCode">生成NPC代码</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
    </el-row>
    
    <el-row :gutter="20" style="margin-top: 20px;">
      <!-- 战场设置 -->
      <el-col :span="12">
        <el-card class="tool-card">
          <template #header>
            <span>战场设置</span>
          </template>
          <el-form :model="warForm" label-width="80px">
            <el-form-item label="战场人数">
              <el-input-number v-model="warForm.playerCount" :min="1" :max="100" />
            </el-form-item>
            <el-form-item label="周目数">
              <el-input-number v-model="warForm.round" :min="1" :max="999" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="generateWarCode">生成战场代码</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
      
      <!-- 快速预设 -->
      <el-col :span="12">
        <el-card class="tool-card">
          <template #header>
            <span>快速预设</span>
          </template>
          <div class="preset-buttons">
            <el-button 
              type="success" 
              @click="generatePresetCode('godmode')"
              style="width: 100%; margin-bottom: 10px;"
            >
              无敌模式
            </el-button>
            <el-button 
              type="warning" 
              @click="generatePresetCode('richman')"
              style="width: 100%; margin-bottom: 10px;"
            >
              富豪模式
            </el-button>
            <el-button 
              type="info" 
              @click="generatePresetCode('speedrun')"
              style="width: 100%;"
            >
              速通模式
            </el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>
    
    <!-- 生成的代码显示 -->
    <el-card class="code-card" v-if="generatedCode" style="margin-top: 20px;">
      <template #header>
        <div class="card-header">
          <span>生成的Lua代码</span>
          <el-button @click="copyCode" type="success">
            <el-icon><CopyDocument /></el-icon>
            复制代码
          </el-button>
        </div>
      </template>
      <pre class="code-block">{{ generatedCode }}</pre>
    </el-card>
  </div>
</template>

<script>
import { ref, reactive, inject, watch } from 'vue'
import { ElMessage } from 'element-plus'

export default {
  name: 'ToolsTab',
  setup() {
    // 注入全局heroId
    const globalHeroId = inject('globalHeroId', ref(268437481))
    
    // 各个功能的表单数据
    const relifeForm = reactive({
      heroId: globalHeroId.value || 268437481
    })
    
    const cashForm = reactive({
      heroId: globalHeroId.value || 268437481,
      cashType: 'gs',
      amount: 10000
    })
    
    const relicRollForm = reactive({
      heroId: globalHeroId.value || 268437481,
      count: 10
    })
    
    const npcForm = reactive({
      heroId: globalHeroId.value || 268437481,
      npcId: 1001,
      autoAction: false
    })
    
    const warForm = reactive({
      playerCount: 4,
      round: 1
    })
    
    const generatedCode = ref('')
    
    // 生成复活代码
    const generateRelifeCode = () => {
      generatedCode.value = `require("Utils")
local heroId = ${relifeForm.heroId}
Utils.relife(heroId)

-- 复活指定玩家`
      
      ElMessage.success('复活代码生成成功！')
    }
    
    // 生成货币代码
    const generateCashCode = () => {
      const functionName = cashForm.cashType === 'gs' ? 'addGSCash' : 'addWarCash'
      const cashTypeName = cashForm.cashType === 'gs' ? '精魄' : '金币'
      
      generatedCode.value = `require("Utils")
local heroId = ${cashForm.heroId}
local amount = ${cashForm.amount}
Utils.${functionName}(heroId, amount)

-- 添加${cashTypeName}: ${cashForm.amount}`
      
      ElMessage.success('货币代码生成成功！')
    }
    
    // 生成秘券刷新代码
    const generateRelicRollCode = () => {
      generatedCode.value = `require("Utils")
local heroId = ${relicRollForm.heroId}
local count = ${relicRollForm.count}
Utils.AddMaxRelicRollNum(heroId, count)

-- 增加秘券刷新次数: ${relicRollForm.count}`
      
      ElMessage.success('秘券刷新代码生成成功！')
    }
    
    // 生成NPC代码
    const generateNpcCode = () => {
      const autoActionValue = npcForm.autoAction ? 1 : 0
      
      generatedCode.value = `require("Utils")
local heroId = ${npcForm.heroId}
local npcId = ${npcForm.npcId}
local autoAction = ${autoActionValue}
Utils.CloneNpc(heroId, npcId, autoAction)

-- 添加NPC: ${npcForm.npcId}, 自动行动: ${npcForm.autoAction ? '是' : '否'}`
      
      ElMessage.success('NPC代码生成成功！')
    }
    
    // 生成战场代码
    const generateWarCode = () => {
      generatedCode.value = `require("Utils")
-- 设置战场人数
Utils.setWarNum(${warForm.playerCount})

-- 设置周目数
Utils.setRound(${warForm.round})

-- 战场配置: 人数 ${warForm.playerCount}, 周目 ${warForm.round}`
      
      ElMessage.success('战场代码生成成功！')
    }
    
    // 生成预设代码
    const generatePresetCode = (presetType) => {
      const heroId = 268437481 // 默认英雄ID
      
      const presets = {
        godmode: `require("Utils")
local heroId = ${heroId}

-- 无敌模式设置
Utils.setHeroAttr(heroId, "HP", 999.0, 0)        -- 超高生命值
Utils.setHeroAttr(heroId, "Att", 50.0, 0)        -- 超高攻击力
Utils.setHeroAttr(heroId, "Armor", 100.0, 0)     -- 超高护甲
Utils.setHeroAttr(heroId, "DamageReduce", 1.0, 9500)  -- 95%伤害减免
Utils.setHeroAttr(heroId, "MoveSpeed", 3.0, 0)   -- 3倍移动速度

-- 添加大量货币
Utils.addGSCash(heroId, 999999)
Utils.addWarCash(heroId, 999999)`,
        
        richman: `require("Utils")
local heroId = ${heroId}

-- 富豪模式设置
Utils.addGSCash(heroId, 999999)     -- 大量精魄
Utils.addWarCash(heroId, 999999)    -- 大量金币
Utils.AddMaxRelicRollNum(heroId, 999) -- 大量秘券刷新次数

-- 增加经验和金币倍率
Utils.setHeroAttr(heroId, "ExpMul", 10.0, 0)
Utils.setHeroAttr(heroId, "CashMul", 10.0, 0)`,
        
        speedrun: `require("Utils")
local heroId = ${heroId}

-- 速通模式设置
Utils.setHeroAttr(heroId, "MoveSpeed", 5.0, 0)    -- 5倍移动速度
Utils.setHeroAttr(heroId, "AttSpeed", 10.0, 0)    -- 10倍攻击速度
Utils.setHeroAttr(heroId, "Att", 20.0, 0)         -- 20倍攻击力
Utils.setHeroAttr(heroId, "ExpMul", 50.0, 0)      -- 50倍经验

-- 添加货币用于快速购买
Utils.addGSCash(heroId, 100000)
Utils.addWarCash(heroId, 100000)`
      }
      
      if (presets[presetType]) {
        generatedCode.value = presets[presetType]
        const presetNames = {
          godmode: '无敌模式',
          richman: '富豪模式', 
          speedrun: '速通模式'
        }
        ElMessage.success(`${presetNames[presetType]}代码生成成功！`)
      }
    }
    
    // 复制代码
    const copyCode = async () => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(generatedCode.value)
        } else {
          const textarea = document.createElement('textarea')
          textarea.value = generatedCode.value
          textarea.style.position = 'fixed'
          textarea.style.left = '-9999px'
          document.body.appendChild(textarea)
          textarea.select()
          document.execCommand('copy')
          document.body.removeChild(textarea)
        }
        ElMessage.success('代码已复制到剪贴板！')
      } catch (error) {
        ElMessage.error('复制失败，请手动复制')
      }
    }
    
    // 监听全局heroId的变化，更新所有表单
    watch(globalHeroId, (newValue) => {
      if (newValue) {
        relifeForm.heroId = newValue
        cashForm.heroId = newValue
        relicRollForm.heroId = newValue
        npcForm.heroId = newValue
        warForm.heroId = newValue
        console.log('ToolsTab: 全局英雄ID已更新为:', newValue)
      }
    }, { immediate: true })
    
    return {
      relifeForm,
      cashForm,
      relicRollForm,
      npcForm,
      warForm,
      generatedCode,
      generateRelifeCode,
      generateCashCode,
      generateRelicRollCode,
      generateNpcCode,
      generateWarCode,
      generatePresetCode,
      copyCode
    }
  }
}
</script>

<style scoped>
.tools-tab {
  padding: 20px;
}

.tool-card {
  height: 280px;
}

.code-card {
  margin-bottom: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.preset-buttons {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.code-block {
  background: #f5f5f5;
  padding: 15px;
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  white-space: pre-wrap;
  word-wrap: break-word;
  max-height: 400px;
  overflow-y: auto;
}
</style>