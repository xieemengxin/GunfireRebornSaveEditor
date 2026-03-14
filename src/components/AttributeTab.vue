<template>
  <div class="attribute-tab">
    <el-card class="form-card">
      <template #header>
        <div class="card-header">
          <span>角色属性修改</span>
        </div>
      </template>
      
      <el-form :model="attributeForm" label-width="120px" class="attribute-form">
        <el-form-item label="英雄ID">
          <el-input v-model="attributeForm.heroId" placeholder="请输入英雄ID" type="number" />
        </el-form-item>
        
        <!-- 属性修改类型 -->
        <el-form-item label="修改类型">
          <el-radio-group v-model="attributeForm.modifyType">
            <el-radio label="hero">角色属性</el-radio>
            <el-radio label="weapon">手持武器属性</el-radio>
          </el-radio-group>
        </el-form-item>
        
        <!-- 属性配置列表 -->
        <el-form-item label="属性配置">
          <div class="attribute-configs">
            <div 
              v-for="(config, index) in attributeForm.attributes" 
              :key="index"
              class="attribute-config-item"
            >
              <el-row :gutter="10">
                <el-col :span="8">
                  <el-select 
                    v-model="config.attrName" 
                    placeholder="选择属性"
                    filterable
                  >
                    <el-option-group
                      v-for="group in attributeGroups"
                      :key="group.label"
                      :label="group.label"
                    >
                      <el-option
                        v-for="item in group.options"
                        :key="item.value"
                        :label="item.label"
                        :value="item.value"
                      />
                    </el-option-group>
                  </el-select>
                </el-col>
                <el-col :span="6">
                  <el-input-number 
                    v-model="config.multiplier" 
                    placeholder="倍率"
                    :precision="2"
                    :step="0.1"
                    :min="0"
                  />
                </el-col>
                <el-col :span="6">
                  <el-input-number 
                    v-model="config.addValue" 
                    placeholder="添加值"
                    :step="100"
                  />
                </el-col>
                <el-col :span="4">
                  <el-button 
                    @click="removeAttribute(index)" 
                    type="danger" 
                    size="small"
                    :icon="Delete"
                  />
                </el-col>
              </el-row>
            </div>
            
            <el-button 
              @click="addAttribute" 
              type="primary" 
              :icon="Plus"
              class="add-attribute-btn"
            >
              添加属性
            </el-button>
          </div>
        </el-form-item>
        
        <!-- 预设配置 -->
        <el-form-item label="预设配置">
          <el-button-group>
            <el-button @click="applyPreset('damage')" type="warning">高伤害</el-button>
            <el-button @click="applyPreset('tank')" type="info">坦克</el-button>
            <el-button @click="applyPreset('speed')" type="success">高速度</el-button>
            <el-button @click="clearAllAttributes" type="danger">清空</el-button>
          </el-button-group>
        </el-form-item>
      </el-form>
    </el-card>
    
    <!-- 生成代码按钮 -->
    <div class="generate-btn-container">
      <el-button type="primary" @click="generateCode" size="large" class="generate-btn">
        <el-icon><Document /></el-icon>
        生成代码
      </el-button>
    </div>
    
    <!-- 生成的代码显示 -->
    <el-card class="code-card" v-if="generatedCode">
      <template #header>
        <div class="card-header">
          <span>生成的Lua代码</span>
          <div class="code-actions">
            <el-button @click="copyCode" type="success">
              <el-icon><CopyDocument /></el-icon>
              复制代码
            </el-button>
            <el-button @click="downloadCode" type="primary">
              <el-icon><Download /></el-icon>
              下载文件
            </el-button>
          </div>
        </div>
      </template>
      <pre class="code-block">{{ generatedCode }}</pre>
    </el-card>
  </div>
</template>

<script>
import { ref, reactive, inject, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus, Delete, Document, CopyDocument, Download } from '@element-plus/icons-vue'
import { copyCode as copyToClipboard, downloadLuaFile } from '@/utils/downloadUtils'

export default {
  name: 'AttributeTab',
  components: {
    Plus,
    Delete
  },
  setup() {
    // 注入全局heroId
    const globalHeroId = inject('globalHeroId', ref(268437481))
    
    const attributeForm = reactive({
      heroId: globalHeroId.value || 268437481,
      modifyType: 'hero',
      attributes: [
        {
          attrName: 'Att',
          multiplier: 1.0,
          addValue: 0
        }
      ]
    })
    
    const generatedCode = ref('')
    
    // 属性分组
    const attributeGroups = ref([
      {
        label: '基础属性',
        options: [
          { label: '攻击力 (Att)', value: 'Att' },
          { label: '生命值 (HP)', value: 'HP' },
          { label: '护甲 (Armor)', value: 'Armor' },
          { label: '移动速度 (MoveSpeed)', value: 'MoveSpeed' },
          { label: '攻击速度 (AttSpeed)', value: 'AttSpeed' }
        ]
      },
      {
        label: '暴击属性',
        options: [
          { label: '暴击率 (CrazyRate)', value: 'CrazyRate' },
          { label: '暴击倍率 (CrazyEff)', value: 'CrazyEff' }
        ]
      },
      {
        label: '特殊属性',
        options: [
          { label: '伤害减免 (DamageReduce)', value: 'DamageReduce' },
          { label: '生命回复 (HPRecover)', value: 'HPRecover' },
          { label: '经验倍率 (ExpMul)', value: 'ExpMul' },
          { label: '金币倍率 (CashMul)', value: 'CashMul' }
        ]
      }
    ])
    
    // 添加属性
    const addAttribute = () => {
      attributeForm.attributes.push({
        attrName: '',
        multiplier: 1.0,
        addValue: 0
      })
    }
    
    // 移除属性
    const removeAttribute = (index) => {
      if (attributeForm.attributes.length > 1) {
        attributeForm.attributes.splice(index, 1)
      } else {
        ElMessage.warning('至少需要保留一个属性配置')
      }
    }
    
    // 清空所有属性
    const clearAllAttributes = () => {
      attributeForm.attributes = [{
        attrName: '',
        multiplier: 1.0,
        addValue: 0
      }]
      ElMessage.success('已清空所有属性配置')
    }
    
    // 应用预设配置
    const applyPreset = (presetType) => {
      const presets = {
        damage: [
          { attrName: 'Att', multiplier: 10.0, addValue: 0 },
          { attrName: 'CrazyRate', multiplier: 1.0, addValue: 5000 },
          { attrName: 'CrazyEff', multiplier: 1.0, addValue: 10000 }
        ],
        tank: [
          { attrName: 'HP', multiplier: 20.0, addValue: 0 },
          { attrName: 'Armor', multiplier: 10.0, addValue: 0 },
          { attrName: 'DamageReduce', multiplier: 1.0, addValue: 5000 }
        ],
        speed: [
          { attrName: 'MoveSpeed', multiplier: 3.0, addValue: 0 },
          { attrName: 'AttSpeed', multiplier: 5.0, addValue: 0 }
        ]
      }
      
      if (presets[presetType]) {
        attributeForm.attributes = [...presets[presetType]]
        ElMessage.success(`已应用${presetType === 'damage' ? '高伤害' : presetType === 'tank' ? '坦克' : '高速度'}预设`)
      }
    }
    
    // 生成代码
    const generateCode = () => {
      const validAttributes = attributeForm.attributes.filter(attr => attr.attrName)
      
      if (validAttributes.length === 0) {
        ElMessage.warning('请至少配置一个有效的属性')
        return
      }
      
      const functionName = attributeForm.modifyType === 'hero' ? 'setHeroAttr' : 'setHoldWeaponAttr'
      
      let code = 'require("Utils")\n'
      code += `local heroId = ${attributeForm.heroId}\n\n`
      
      validAttributes.forEach((attr, index) => {
        code += `-- ${attr.attrName} 属性修改\n`
        code += `Utils.${functionName}(heroId, "${attr.attrName}", ${attr.multiplier}, ${attr.addValue})\n`
        if (index < validAttributes.length - 1) {
          code += '\n'
        }
      })
      
      code += '\n-- 属性说明:\n'
      validAttributes.forEach(attr => {
        const attrInfo = attributeGroups.value
          .flatMap(group => group.options)
          .find(option => option.value === attr.attrName)
        
        if (attrInfo) {
          code += `-- ${attrInfo.label}: 倍率 ${attr.multiplier}, 添加值 ${attr.addValue}\n`
        }
      })
      
      generatedCode.value = code
      ElMessage.success('代码生成成功！')
    }
    
    // 复制代码
    const copyCode = async () => {
      await copyToClipboard(generatedCode.value, '属性代码已复制到剪贴板！')
    }
    
    // 下载代码
    const downloadCode = async () => {
      const validAttributes = attributeForm.attributes.filter(attr => attr.attrName)
      const fileName = `属性配置_${validAttributes.length}个`
      await downloadLuaFile(generatedCode.value, fileName)
    }
    
    // 监听全局heroId的变化
    watch(globalHeroId, (newValue) => {
      if (newValue && newValue !== attributeForm.heroId) {
        attributeForm.heroId = newValue
        console.log('AttributeTab: 全局英雄ID已更新为:', newValue)
      }
    }, { immediate: true })
    
    return {
      attributeForm,
      generatedCode,
      attributeGroups,
      addAttribute,
      removeAttribute,
      clearAllAttributes,
      applyPreset,
      generateCode,
      copyCode,
      downloadCode,
      Plus,
      Delete,
      Document,
      CopyDocument,
      Download
    }
  }
}
</script>

<style scoped>
.attribute-tab {
  padding: 20px;
}

.form-card, .code-card {
  margin-bottom: 20px;
}

/* 生成代码按钮容器 */
.generate-btn-container {
  display: flex;
  justify-content: center;
  margin: 20px 0;
}

.generate-btn {
  width: 100%;
  height: 50px;
  font-size: 16px;
  font-weight: 500;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.code-actions {
  display: flex;
  gap: 10px;
}


.attribute-form {
  margin-top: 20px;
}

.attribute-configs {
  width: 100%;
}

.attribute-config-item {
  margin-bottom: 10px;
  padding: 10px;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  background-color: #fafafa;
}

.add-attribute-btn {
  width: 100%;
  margin-top: 10px;
}

.code-block {
  background: #f5f5f5;
  padding: 15px;
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  white-space: pre-wrap;
  word-wrap: break-word;
}
</style>