<template>
  <div class="npc-tab">
    <!-- 配置表单 -->
    <el-card class="config-card">
      <template #header>
        <span>🤖 NPC管理配置</span>
      </template>
      
      <el-form :model="npcForm" label-width="100px" class="npc-form">
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="英雄ID">
              <el-input 
                v-model="npcForm.heroId" 
                type="number" 
                placeholder="输入英雄ID"
              />
            </el-form-item>
          </el-col>
          
          <el-col :span="8">
            <el-form-item label="NPC ID">
              <el-input 
                v-model="npcForm.npcId" 
                type="number" 
                placeholder="输入NPC ID"
              />
            </el-form-item>
          </el-col>
          
          <el-col :span="8">
            <el-form-item label="自动行动">
              <el-switch 
                v-model="npcForm.autoAction"
                active-text="开启"
                inactive-text="关闭"
              />
            </el-form-item>
          </el-col>
        </el-row>
        
        <el-row>
          <el-col :span="24" class="button-row">
            <el-button 
              type="primary" 
              @click="generateNpcCode"
              :disabled="!npcForm.heroId || !npcForm.npcId"
            >
              生成NPC代码
            </el-button>
            <el-button @click="resetForm">重置表单</el-button>
          </el-col>
        </el-row>
      </el-form>
    </el-card>

    <!-- NPC数据表格 -->
    <el-card class="table-card" style="margin-top: 20px;">
      <template #header>
        <div class="card-header">
          <span>🗃️ 常用NPC列表</span>
          <div class="header-controls">
            <el-select
              v-model="typeFilter"
              placeholder="筛选类型"
              style="width: 120px; margin-right: 10px;"
              clearable
              @change="handleTypeFilter"
            >
              <el-option label="全部" value="" />
              <el-option label="商店/服务" value="商店/服务" />
              <el-option label="宝箱" value="宝箱" />
              <el-option label="传送" value="传送" />
              <el-option label="挑战" value="挑战" />
              <el-option label="任务" value="任务" />
              <el-option label="其他" value="其他" />
            </el-select>
            <el-input
              v-model="searchText"
              placeholder="搜索NPC名称或ID"
              style="width: 300px;"
              clearable
            />
          </div>
        </div>
      </template>

      <div v-if="loading" style="text-align: center; padding: 50px;">
        <el-icon class="is-loading" style="font-size: 24px;">
          <Loading />
        </el-icon>
        <p style="margin-top: 10px;">正在加载NPC数据...</p>
      </div>
      
      <PaginatedTable
        v-else
        :data="filteredNpcData"
        :table-height="400"
        search-placeholder="搜索NPC名称或ID"
        :search-fields="['name', 'id', 'type', 'description']"
        @row-click="selectNpc"
      >
        <template #columns>
          <el-table-column prop="id" label="NPC ID" width="100" />
          <el-table-column prop="name" label="NPC名称" width="150" />
          <el-table-column prop="type" label="类型" width="120">
            <template #default="{ row }">
              <el-tag size="small" :type="getTypeTagType(row.type)">
                {{ row.type }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="description" label="描述" show-overflow-tooltip />
          <el-table-column prop="categoryId" label="类别ID" width="100" />
        </template>
      </PaginatedTable>
    </el-card>

    <!-- 生成的代码显示 -->
    <el-card class="code-card" v-if="generatedCode" style="margin-top: 20px;">
      <template #header>
        <div class="card-header">
          <span>📄 生成的Lua代码</span>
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
import { ref, reactive, computed, inject, onMounted, watch } from 'vue'
import { ElMessage } from 'element-plus'
import PaginatedTable from './PaginatedTable.vue'
import gameDataService from '@/services/gameData.js'

export default {
  name: 'NpcTab',
  components: {
    PaginatedTable
  },
  setup() {
    // 注入全局heroId
    const globalHeroId = inject('globalHeroId', ref(null))
    
    // 表单数据
    const npcForm = reactive({
      heroId: globalHeroId.value || 268437481,
      npcId: 1001,
      autoAction: false
    })
    
    const searchText = ref('')
    const typeFilter = ref('')
    const generatedCode = ref('')
    const loading = ref(false)
    const npcData = ref([])
    
    // 加载NPC数据
    const loadNpcData = async () => {
      loading.value = true
      try {
        await gameDataService.loadAllData()
        console.log('NPCTab: gameDataService.npcs =', gameDataService.npcs)
        console.log('NPCTab: npcs数量 =', gameDataService.npcs?.length)
        const result = gameDataService.searchNPCs('', 1, 1000) // 加载所有NPC
        console.log('NPCTab: searchNPCs结果 =', result)
        npcData.value = result.data
      } catch (error) {
        console.error('加载NPC数据失败:', error)
        ElMessage.error('加载NPC数据失败，使用默认数据')
        // 使用默认数据
        npcData.value = [
      { id: 1001, name: '商店NPC', type: '商店', description: '基础商店NPC' },
      { id: 1002, name: '铁匠NPC', type: '强化', description: '武器强化NPC' },
      { id: 1003, name: '传送NPC', type: '传送', description: '关卡传送NPC' },
      { id: 1004, name: '宝箱NPC', type: '宝箱', description: '物品箱子NPC' },
      { id: 1005, name: '篝火NPC', type: '恢复', description: '休息点NPC' },
      { id: 1006, name: '秘券商店', type: '商店', description: '秘券购买NPC' },
      { id: 1007, name: '灵佑NPC', type: '商店', description: '灵佑选择NPC' },
      { id: 1008, name: '挑战NPC', type: '挑战', description: '特殊挑战NPC' },
      { id: 1009, name: '武器库NPC', type: '武器', description: '武器存储NPC' },
      { id: 1010, name: '事件NPC', type: '事件', description: '随机事件NPC' },
      { id: 1011, name: '金杯NPC', type: '宝箱', description: '黄金宝箱NPC' },
      { id: 1012, name: '魔法箱', type: '宝箱', description: '魔法宝箱NPC' },
      { id: 1013, name: '上锁箱子', type: '宝箱', description: '需要钥匙的箱子' },
      { id: 1014, name: '通行箱', type: '宝箱', description: '通关奖励箱' },
      { id: 1015, name: '刷新NPC', type: '功能', description: '刷新商店NPC' },
      { id: 1016, name: '电梯NPC', type: '传送', description: '楼层电梯NPC' },
      { id: 1017, name: '大炮NPC', type: '功能', description: '大炮发射NPC' },
      { id: 1018, name: '汽车NPC', type: '功能', description: '载具NPC' },
      { id: 1019, name: '钩绳NPC', type: '功能', description: '钩爪绳索NPC' },
      { id: 1020, name: '宠物商店', type: '商店', description: '宠物购买NPC' },
      { id: 2001, name: '精魄商店', type: '商店', description: '精魄购买NPC' },
      { id: 2002, name: '阶段商店', type: '商店', description: '阶段性商店NPC' },
      { id: 2003, name: '阶段铁匠', type: '强化', description: '阶段性强化NPC' },
      { id: 2004, name: '限时金杯', type: '宝箱', description: '限时黄金宝箱' },
      { id: 2005, name: '稀有金杯', type: '宝箱', description: '稀有黄金宝箱' },
      { id: 3001, name: '秘券滚动箱', type: '宝箱', description: '秘券抽奖箱' },
      { id: 3002, name: '秘券彩票', type: '宝箱', description: '秘券彩票NPC' },
      { id: 4001, name: '令牌商店', type: '商店', description: '令牌购买NPC' },
          { id: 5001, name: '任务NPC', type: '任务', description: '任务发布NPC' }
        ]
      } finally {
        loading.value = false
      }
    }
    
    
    // 筛选后的NPC数据
    const filteredNpcData = computed(() => {
      let results = npcData.value
      
      // 类型筛选
      if (typeFilter.value) {
        results = results.filter(npc => npc.type === typeFilter.value)
      }
      
      // 文本搜索
      if (searchText.value) {
        const search = searchText.value.toLowerCase()
        results = results.filter(npc => 
          npc.name.toLowerCase().includes(search) ||
          npc.id.toString().includes(search) ||
          npc.type.toLowerCase().includes(search) ||
          npc.description.toLowerCase().includes(search)
        )
      }
      
      return results
    })

    // 处理类型筛选
    const handleTypeFilter = (value) => {
      typeFilter.value = value
      ElMessage.success(value ? `已筛选类型: ${value}` : '已清除类型筛选')
    }
    
    // 获取类型标签颜色
    const getTypeTagType = (type) => {
      const typeMap = {
        '商店/服务': 'success',
        '宝箱': 'warning',
        '传送': 'info',
        '挑战': 'danger',
        '任务': 'primary',
        '其他': ''
      }
      return typeMap[type] || ''
    }
    
    // 生成NPC代码
    const generateNpcCode = () => {
      if (!npcForm.heroId || !npcForm.npcId) {
        ElMessage.warning('请填写英雄ID和NPC ID')
        return
      }
      
      const selectedNpc = npcData.value.find(npc => npc.id === npcForm.npcId.toString())
      const npcName = selectedNpc ? selectedNpc.name : `NPC_${npcForm.npcId}`
      const autoActionValue = npcForm.autoAction ? 1 : 0
      
      generatedCode.value = `require("Utils")
local heroId = ${npcForm.heroId}
local npcId = ${npcForm.npcId}  -- ${npcName}
local autoAction = ${autoActionValue}  -- 自动行动: ${npcForm.autoAction ? '开启' : '关闭'}

Utils.CloneNpc(heroId, npcId, autoAction)

-- 在玩家附近生成NPC: ${npcName}
-- 自动行动设置: ${npcForm.autoAction ? '开启 - NPC将自动执行其行动函数' : '关闭 - NPC需要手动触发'}`
      
      ElMessage.success(`${npcName} 代码生成成功！`)
    }
    
    // 选择NPC (从表格点击)
    const selectNpc = (row) => {
      npcForm.npcId = row.id
      ElMessage.success(`已选择 ${row.name} (ID: ${row.id})`)
    }
    
    // 重置表单
    const resetForm = () => {
      npcForm.heroId = globalHeroId.value || 268437481
      npcForm.npcId = 1001
      npcForm.autoAction = false
      generatedCode.value = ''
      ElMessage.success('表单已重置')
    }
    
    // 复制代码
    const copyCode = async () => {
      if (!generatedCode.value) {
        ElMessage.warning('没有可复制的代码')
        return
      }
      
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
    
    // 监听全局heroId的变化
    watch(globalHeroId, (newValue) => {
      if (newValue && newValue !== npcForm.heroId) {
        npcForm.heroId = newValue
        console.log('NpcTab: 全局英雄ID已更新为:', newValue)
      }
    }, { immediate: true })
    
    // 监听全局heroId变化并加载数据
    onMounted(async () => {
      if (globalHeroId.value) {
        npcForm.heroId = globalHeroId.value
      }
      await loadNpcData()
    })
    
    // 暴露给全局使用的函数
    window.selectNpcFromTable = (npcId) => {
      selectNpc({ id: npcId })
    }
    
    return {
      npcForm,
      searchText,
      typeFilter,
      generatedCode,
      loading,
      npcData,
      filteredNpcData,
      getTypeTagType,
      handleTypeFilter,
      loadNpcData,
      generateNpcCode,
      selectNpc,
      resetForm,
      copyCode
    }
  }
}
</script>

<style scoped>
.npc-tab {
  padding: 20px;
}

.config-card {
  margin-bottom: 20px;
}

.npc-form {
  padding: 10px 0;
}

.button-row {
  text-align: center;
  margin-top: 20px;
}

.table-card {
  margin-top: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-controls {
  display: flex;
  align-items: center;
  gap: 10px;
}

.code-card {
  margin-top: 20px;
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
  line-height: 1.5;
}

:deep(.el-form-item) {
  margin-bottom: 20px;
}

:deep(.el-tag) {
  font-size: 12px;
}
</style>