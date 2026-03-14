<template>
  <div class="home">
    <!-- 进入公告弹窗 -->
    <el-dialog
      v-model="showAnnouncement"
      title="欢迎使用 GMPro 代码生成器"
      width="600px"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      center
      destroy-on-close
    >
      <div class="announcement-content">
        <div class="welcome-section">
          <h3>🎉 欢迎使用</h3>
          <p>本项目基于Vue3开发，纯前端工具，用于生成调用Utils.lua中功能的Lua代码。</p>
          <p>GMPro 基于Cpython3.6 + Lua5.1开发。</p>
            <p>访问时在URL后添加 ?heroId=英雄ID 参数，如：{{ currentUrl }}?heroId=268437481 可自动填充英雄ID</p>
        </div>
        
        <div class="features-section">
          <h3>✨ 主要功能</h3>
          <ul>
            <li>🔫 武器管理 - 可视化武器配置</li>
            <li>🎯 天赋管理 - 基于英雄的天赋选择</li>
            <li>🎴 秘券管理 - 稀有度筛选和效果预览</li>
            <li>✨ 灵佑管理 - 英雄专属分类</li>
            <li>🎭 令牌管理 - 三步式令牌配置</li>
            <li>🎲 骰子管理 - S6赛季骰子配置</li>
            <li>💎 S7符石符能 - 4x4方格可视化配置，支持拖放和旋转</li>
            <li>⚙️ 属性修改 - 角色和武器属性</li>
            <li>🤖 NPC管理 - 生成和管理游戏NPC</li>
          </ul>
        </div>
        
        <div class="contact-section">
          <h3>💬 交流群</h3>
          <div class="qq-groups">
            <div class="qq-group">
              <span class="group-name">懒癌晚期的蛀虫①群</span>
              <span class="group-number">854546689</span>
              <el-button size="small" type="primary" @click="copyQQGroup('854546689')">
                复制群号
              </el-button>
            </div>
            <div class="qq-group">
              <span class="group-name">懒癌晚期的蛀虫②群</span>
              <span class="group-number">709040560</span>
              <el-button size="small" type="primary" @click="copyQQGroup('709040560')">
                复制群号
              </el-button>
            </div>
          </div>
        </div>
        
        <div class="copyright-section">
          <h3>📄 免责声明</h3>
          <p class="copyright-text">
            © 2024 GMPro 代码生成器<br>
            本工具仅供学习和研究使用, 请遵守相关法律法规，合理使用<br>
            本工具不提供任何技术支持，如有问题，请自行解决<br>
            邮件: comments@whitehouse.gov 
          </p>
        </div>
      </div>
      
      <template #footer>
        <div class="dialog-footer">
          <el-button type="primary" @click="closeAnnouncement">
            开始使用
          </el-button>
        </div>
      </template>
    </el-dialog>

    <el-container direction="vertical">
      <el-header class="header">
        <h1>GMPro 代码生成器 - 随游戏版本更新</h1>
        <p>基于 Utils.lua 的游戏功能调用生成工具(需要更新GMPro到最新版)</p>
      </el-header>
      
      <el-main class="main-content">
        <el-tabs v-model="activeTab" type="card" class="demo-tabs">
          <el-tab-pane label="武器管理" name="weapon">
            <WeaponTab />
          </el-tab-pane>
          
          <el-tab-pane label="天赋管理" name="talent">
            <TalentTab />
          </el-tab-pane>
          
          <el-tab-pane label="秘券管理" name="relic">
            <RelicTab />
          </el-tab-pane>
          
          <el-tab-pane label="灵佑管理" name="benediction">
            <BenedictionTab />
          </el-tab-pane>
          
          <el-tab-pane label="令牌管理" name="wand">
            <WandTab />
          </el-tab-pane>

          <el-tab-pane label="骰子管理" name="dice">
            <DiceTab />
          </el-tab-pane>

          <el-tab-pane label="S7符石符能" name="s7module">
            <S7ModuleGenerator />
          </el-tab-pane>

          <el-tab-pane label="属性修改" name="attribute">
            <AttributeTab />
          </el-tab-pane>
          
          <el-tab-pane label="NPC管理" name="npc">
            <NpcTab />
          </el-tab-pane>
          
          <el-tab-pane label="其他工具" name="tools">
            <ToolsTab />
          </el-tab-pane>

  

          <el-tab-pane label="存档编辑器" name="saveEditor">
            <SaveEditorCoreTab />
          </el-tab-pane>

        </el-tabs>
      </el-main>
    </el-container>
  </div>
</template>

<script>
import { ref, onMounted, provide, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useRoute } from 'vue-router'
import WeaponTab from '@/components/WeaponTab.vue'
import TalentTab from '@/components/TalentTab.vue'
import RelicTab from '@/components/RelicTab.vue'
import BenedictionTab from '@/components/BenedictionTab.vue'
import WandTab from '@/components/WandTab.vue'
import DiceTab from '@/components/DiceTab.vue'
import S7ModuleGenerator from '@/components/S7ModuleGenerator.vue'
import AttributeTab from '@/components/AttributeTab.vue'
import NpcTab from '@/components/NpcTab.vue'
import ToolsTab from '@/components/ToolsTab.vue'
import SaveEditorCoreTab from '@/components/SaveEditorCoreTab.vue'
export default {
  name: 'Home',
  components: {
    WeaponTab,
    TalentTab,
    RelicTab,
    BenedictionTab,
    WandTab,
    DiceTab,
    S7ModuleGenerator,
    AttributeTab,
    NpcTab,
    ToolsTab,
    SaveEditorCoreTab
  },
  setup() {
    const route = useRoute()
    const activeTab = ref('weapon')
    const showAnnouncement = ref(false)
    const dontShowAgain = ref(false)
    const globalHeroId = ref(null)
    const currentUrl = ref('')
    
    // 从URL参数读取heroId
    const initHeroId = () => {
      const heroIdFromUrl = route.query.heroId
      if (heroIdFromUrl) {
        const heroId = parseInt(heroIdFromUrl)
        if (!isNaN(heroId)) {
          globalHeroId.value = heroId
          ElMessage.success(`已从URL读取英雄ID: ${heroId}`)
        }
      }
    }
    
    // 检查是否需要显示公告
    const checkShowAnnouncement = () => {
      const hideAnnouncement = localStorage.getItem('gmpro-hide-announcement')
      if (!hideAnnouncement) {
        showAnnouncement.value = true
      }
    }
    
    // 关闭公告
    const closeAnnouncement = () => {
      if (dontShowAgain.value) {
        localStorage.setItem('gmpro-hide-announcement', 'true')
      }
      showAnnouncement.value = false
    }
    
    // 复制QQ群号
    const copyQQGroup = async (groupNumber) => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(groupNumber)
        } else {
          const textarea = document.createElement('textarea')
          textarea.value = groupNumber
          textarea.style.position = 'fixed'
          textarea.style.left = '-9999px'
          document.body.appendChild(textarea)
          textarea.select()
          document.execCommand('copy')
          document.body.removeChild(textarea)
        }
        ElMessage.success(`QQ群号 ${groupNumber} 已复制到剪贴板`)
      } catch (err) {
        console.error('复制失败:', err)
        ElMessage.error('复制失败，请手动复制群号')
      }
    }
    
    // 提供全局heroId给子组件
    provide('globalHeroId', globalHeroId)
    
    onMounted(() => {
      // 获取当前URL（不包含查询参数）
      currentUrl.value = window.location.origin + window.location.pathname
      initHeroId()
      checkShowAnnouncement()
    })
    
    return {
      activeTab,
      showAnnouncement,
      dontShowAgain,
      currentUrl,
      closeAnnouncement,
      copyQQGroup
    }
  }
}
</script>

<style scoped>
.home {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.home :deep(.el-container) {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  text-align: center;
  padding: 20px;
  height: auto !important;
  flex-shrink: 0;
}

.header h1 {
  margin: 0 0 10px 0;
  font-size: 2.5em;
  font-weight: bold;
}

.header p {
  margin: 0;
  font-size: 1.2em;
  opacity: 0.9;
}

.main-content {
  padding: 20px;
  max-width: 1200px;
  margin: 0 auto;
  flex: 1;
  overflow-y: auto;
}

.demo-tabs {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
}

:deep(.el-tabs__header) {
  margin: 0;
  background: #fafafa;
  border-radius: 8px 8px 0 0;
}

:deep(.el-tabs__content) {
  padding: 20px;
}

/* 公告弹窗样式 */
.announcement-content h3 {
  margin: 0 0 10px 0;
  color: #409eff;
  font-size: 16px;
}

.welcome-section,
.features-section,
.contact-section,
.copyright-section {
  margin-bottom: 20px;
  padding-bottom: 15px;
  border-bottom: 1px solid #f0f0f0;
}

.copyright-section {
  border-bottom: none;
  margin-bottom: 10px;
}

.features-section ul {
  margin: 10px 0;
  padding-left: 20px;
}

.features-section li {
  margin: 8px 0;
  line-height: 1.5;
}

.qq-groups {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.qq-group {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  background: #f8f9fa;
  border-radius: 6px;
  gap: 10px;
}

.group-name {
  font-weight: 500;
  color: #333;
  min-width: 140px;
}

.group-number {
  font-family: 'Courier New', monospace;
  font-weight: bold;
  color: #409eff;
  background: #e6f4ff;
  padding: 2px 6px;
  border-radius: 4px;
  flex: 1;
}

.copyright-text {
  text-align: center;
  color: #666;
  line-height: 1.6;
  margin: 10px 0;
}

.dialog-footer {
  display: flex;
  justify-content: center;
  align-items: center;
  padding-top: 5px;
}
</style>