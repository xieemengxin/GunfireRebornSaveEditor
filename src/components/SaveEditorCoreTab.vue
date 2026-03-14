<template>
  <div class="save-editor-core">
    <!-- 上传区域 -->
    <el-card v-if="!sessionId" class="upload-card">
      <template #header>
        <div class="card-header">
          <span>Gunfire存档编辑器</span>
          <el-tag type="success">Marshal真实格式支持</el-tag>
        </div>
      </template>

      <el-form :model="uploadForm" label-width="100px">
        <el-form-item label="存档文件" required>
          <el-upload
            ref="uploadRef"
            :auto-upload="false"
            :limit="1"
            :on-change="handleFileChange"
            :before-upload="beforeUpload"
            accept=".dat"
            class="upload-demo"
            drag
          >
            <el-icon class="el-icon--upload"><upload-filled /></el-icon>
            <div class="el-upload__text">
              将 user_x.dat 文件拖到此处，或<em>点击上传</em>
            </div>
            <template #tip>
              <div class="el-upload__tip">
                请上传 Gunfire Reborn 的存档文件 (user_x.dat)
              </div>
            </template>
          </el-upload>
        </el-form-item>

        <el-form-item>
          <el-button type="primary" @click="handleUpload" :loading="uploading">
            上传并解密
          </el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 编辑区域 -->
    <div v-else class="editor-area">
      <!-- 工具栏 -->
      <el-card class="toolbar-card">
        <el-space>
          <el-button @click="resetData">重新上传</el-button>
          <el-button type="success" @click="handleDownload" :loading="downloading">
            保存并下载
          </el-button>
          <el-button type="info" @click="refreshData">刷新数据</el-button>
          <el-button type="success" @click="unlockprogress">一键秘券档</el-button>
          <el-button type="success" @click="unlockAllResources">一键解锁皮肤</el-button>
          <el-tag type="info">玩家ID: {{ uploadForm.accountId }}</el-tag>
          <el-tag type="success">操作队列: {{ operationQueue.length }}</el-tag>
        </el-space>
      </el-card>

      <!-- 编辑选项卡 -->
      <el-tabs v-model="activeTab" class="editor-tabs">
        <!-- 基础信息 -->
        <el-tab-pane label="基础信息" name="basic">
          <el-card>
            <div v-if="saveData">
              <el-form :model="editableBasicData" label-width="120px">
                <el-row :gutter="20">
                  <el-col :span="12">
                    <el-form-item label="角色名称" v-if="saveData['基础']">
                      <el-input v-model="editableBasicData.name" style="width: 300px" />
                    </el-form-item>
                    <el-form-item label="等级" v-if="saveData['活动']">
                      <el-input-number
                        v-model="editableBasicData.grade"
                        :min="1"
                        :max="200"
                        style="width: 200px"
                      />
                    </el-form-item>
                    <el-form-item label="精魄" v-if="saveData['活动']">
                      <el-input-number
                        v-model="editableBasicData.cash"
                        :min="0"
                        :max="999999999"
                        style="width: 200px"
                      />
                    </el-form-item>
                  </el-col>
                  <el-col :span="12">
                    <el-form-item label="在线时间">
                      <el-input-number
                        v-model="editableBasicData.onlineTime"
                        :min="0"
                        style="width: 200px"
                      />
                      <div class="time-display">
                        {{ formatTime(editableBasicData.onlineTime) }}
                      </div>
                    </el-form-item>
                    <el-form-item label="当前英雄ID">
                      <el-input-number
                        v-model="editableBasicData.lastHero"
                        :min="201"
                        :max="219"
                        style="width: 200px"
                      />
                    </el-form-item>
                  </el-col>
                </el-row>
                <el-form-item>
                  <el-button type="primary" @click="updateBasicInfo">更新基础信息</el-button>
                </el-form-item>
              </el-form>
            </div>
          </el-card>
        </el-tab-pane>

        <!-- 武器管理 -->
        <el-tab-pane label="武器管理" name="weapons">
          <el-card>
            <template #header>
              <div class="card-header">
                <span>武器仓库管理</span>
                <el-button type="primary" @click="showAddWeaponDialog">添加武器</el-button>
              </div>
            </template>

            <!-- 武器列表 -->
            <div v-if="weaponList.length > 0">
              <el-table :data="weaponList" style="width: 100%">
                <el-table-column prop="slot" label="槽位" width="80" />
                <el-table-column label="武器名称" width="200">
                  <template #default="{ row }">
                    <div>
                      <el-tag type="primary">{{ row.weaponName || '未知武器' }}</el-tag>
                      <div style="font-size: 12px; color: #999; margin-top: 2px;">
                        SID: {{ row.sid }}
                      </div>
                    </div>
                  </template>
                </el-table-column>
                <el-table-column label="强化" width="250">
                  <template #default="{ row }">
                    <div v-if="row.enhances.length > 0">
                      <el-tag
                        v-for="enhance in row.enhances"
                        :key="enhance.id"
                        size="small"
                        type="success"
                        style="margin-right: 5px; margin-bottom: 5px;"
                      >
                        {{ enhance.name }}: {{ enhance.value }}
                      </el-tag>
                    </div>
                    <span v-else style="color: #999;">无强化</span>
                  </template>
                </el-table-column>
                <el-table-column label="装备铭刻" width="300">
                  <template #default="{ row }">
                    <div v-if="row.inscriptions.length > 0">
                      <el-tag
                        v-for="(insId, index) in row.inscriptions"
                        :key="index"
                        size="small"
                        :type="getInscriptionType(getInscriptionInfo(insId))"
                        style="margin-right: 3px; margin-bottom: 3px;"
                      >
                        {{ getInscriptionName(insId) }}
                      </el-tag>
                    </div>
                    <span v-else style="color: #999;">无铭刻</span>
                  </template>
                </el-table-column>
                <el-table-column label="封印铭刻" width="200">
                  <template #default="{ row }">
                    <div v-if="row.sealedInscriptions.length > 0">
                      <el-tag
                        v-for="(insId, index) in row.sealedInscriptions"
                        :key="index"
                        size="small"
                        :type="getInscriptionType(getInscriptionInfo(insId))"
                        style="margin-right: 3px; margin-bottom: 3px;"
                      >
                        {{ getInscriptionName(insId) }}
                      </el-tag>
                    </div>
                    <span v-else style="color: #999;">无封印</span>
                  </template>
                </el-table-column>
                <el-table-column label="操作" width="200">
                  <template #default="{ row }">
                    <el-space>
                      <el-button size="small" @click="editWeapon(row)">编辑</el-button>
                      <el-button size="small" type="danger" @click="deleteWeapon(row)">删除</el-button>
                      <el-button size="small" type="success" @click="cloneWeapon(row)">复制</el-button>
                    </el-space>
                  </template>
                </el-table-column>
              </el-table>
            </div>

            <div v-else style="text-align: center; padding: 40px; color: #999;">
              <p>武器仓库为空</p>
              <el-button type="primary" @click="showAddWeaponDialog">添加第一把武器</el-button>
            </div>
          </el-card>
        </el-tab-pane>

        <!-- 令牌管理 -->
        <el-tab-pane label="令牌管理" name="tokens">
          <el-card>
            <template #header>
              <div class="card-header">
                <span>第五赛季令牌系统</span>
                <el-space>
                  <el-tag type="info">当前配置: {{ seasonContainerData.CRT }}</el-tag>
                  <el-tag type="warning">当前武器槽: {{ seasonContainerData.CWS }}</el-tag>
                </el-space>
              </div>
            </template>

            <!-- 当前配置管理 -->
            <el-row :gutter="20">
              <el-col :span="12">
                <el-card class="config-card">
                  <template #header>全局配置</template>
                  <el-form label-width="120px">
                    <el-form-item label="当前令牌配置">
                      <el-input-number v-model="editableTokenData.CRT" :min="1" :max="10" />
                    </el-form-item>
                    <el-form-item label="当前武器槽">
                      <el-input-number v-model="editableTokenData.CWS" :min="1000" :max="9999" />
                    </el-form-item>
                    <el-form-item>
                      <el-button type="primary" @click="updateTokenGlobalConfig">更新全局配置</el-button>
                    </el-form-item>
                  </el-form>
                </el-card>
              </el-col>
              <el-col :span="12">
                <el-card class="stats-card">
                  <template #header>统计信息</template>
                  <el-descriptions :column="1" border>
                    <el-descriptions-item label="令牌配置数">{{ tokenConfigList.length }}</el-descriptions-item>
                    <el-descriptions-item label="已解锁令牌">{{ unlockedTokenCount }}</el-descriptions-item>
                    <el-descriptions-item label="已解锁组件">{{ unlockedComponentCount }}</el-descriptions-item>
                    <el-descriptions-item label="活跃令牌">{{ activeTokenCount }}</el-descriptions-item>
                  </el-descriptions>
                </el-card>
              </el-col>
            </el-row>

            <!-- 令牌配置列表 -->
            <el-card style="margin-top: 20px;">
              <template #header>
                <div class="card-header">
                  <span>令牌配置预设</span>
                  <el-button type="primary" @click="showAddTokenConfigDialog">添加配置</el-button>
                </div>
              </template>

              <el-table :data="tokenConfigList" style="width: 100%">
                <el-table-column prop="configId" label="配置ID" width="80" />
                <el-table-column label="令牌" width="200">
                  <template #default="{ row }">
                    <div>
                      <el-tag type="primary">{{ getWandName(row.wandSID) }}</el-tag>
                      <div style="font-size: 12px; color: #999;">SID: {{ row.wandSID }}</div>
                    </div>
                  </template>
                </el-table-column>
                <el-table-column label="魂玉组件" width="300">
                  <template #default="{ row }">
                    <div v-if="row.components && row.components.length > 0">
                      <el-tag
                        v-for="(comp, index) in row.components"
                        :key="index"
                        size="small"
                        style="margin-right: 5px; margin-bottom: 3px;"
                      >
                        槽位{{ comp[0] }}: {{ getWandCompName(comp[1]) }}
                      </el-tag>
                    </div>
                    <span v-else style="color: #999;">无组件</span>
                  </template>
                </el-table-column>
                <el-table-column label="令牌能力" width="250">
                  <template #default="{ row }">
                    <div v-if="row.abilities && row.abilities.length > 0">
                      <el-tag
                        v-for="(ability, index) in row.abilities"
                        :key="index"
                        size="small"
                        :type="getAbilityQualityType(ability[1])"
                        style="margin-right: 3px; margin-bottom: 3px;"
                      >
                        {{ getWandAbilityName(ability[0]) }} Q{{ ability[1] }}:{{ ability[2] }}
                      </el-tag>
                    </div>
                    <span v-else style="color: #999;">无能力</span>
                  </template>
                </el-table-column>
                <el-table-column label="操作" width="200">
                  <template #default="{ row }">
                    <el-space>
                      <el-button size="small" @click="editTokenConfig(row)">编辑</el-button>
                      <el-button size="small" type="danger" @click="deleteTokenConfig(row)">删除</el-button>
                      <el-button size="small" type="success" @click="setAsCurrentConfig(row)">设为当前</el-button>
                    </el-space>
                  </template>
                </el-table-column>
              </el-table>
            </el-card>
          </el-card>
        </el-tab-pane>

        <!-- 赛季奖励管理 -->
        <el-tab-pane label="赛季奖励" name="rewards">
          <el-card>
            <template #header>
              <div class="card-header">
                <span>赛季奖励管理</span>
                <el-select v-model="selectedSeason" @change="loadSeasonData" style="width: 200px;">
                  <el-option
                    v-for="season in availableSeasons"
                    :key="season.id"
                    :label="season.name"
                    :value="season.id"
                  />
                </el-select>
              </div>
            </template>

            <div v-if="currentSeasonReward">
              <el-row :gutter="20">
                <el-col :span="12">
                  <el-card class="season-info">
                    <template #header>{{ currentSeasonName }}</template>
                    <el-form label-width="120px">
                      <el-form-item label="赛季等级">
                        <el-input-number v-model="editableSeasonData.SG" :min="0" :max="500" />
                      </el-form-item>
                      <el-form-item label="当前经验">
                        <el-input-number v-model="editableSeasonData.CE" :min="0" :max="99999" />
                      </el-form-item>
                      <el-form-item label="奖励等级">
                        <el-input-number v-model="editableSeasonData.RG" :min="0" :max="500" />
                      </el-form-item>
                      <el-form-item>
                        <el-button type="primary" @click="updateSeasonBasicInfo">更新信息</el-button>
                      </el-form-item>
                    </el-form>
                  </el-card>
                </el-col>
                <el-col :span="12">
                  <el-card class="quick-actions">
                    <template #header>快速操作</template>
                    <el-space direction="vertical" style="width: 100%;">
                      <el-button type="success" @click="setMaxSeasonLevel">设置满级 (300级)</el-button>
                      <el-button type="success" @click="unlockAllRewards">解锁所有奖励</el-button>
                      <el-button type="warning" @click="resetSeasonProgress">重置赛季</el-button>
                    </el-space>
                  </el-card>
                </el-col>
              </el-row>

              <!-- 奖励状态管理 -->
              <el-card style="margin-top: 20px;">
                <template #header>
                  <div class="card-header">
                    <span>奖励收集状态 ({{ rewardCount }}个已领取)</span>
                    <el-space>
                      <el-button size="small" @click="showRewardManager = !showRewardManager">
                        {{ showRewardManager ? '隐藏' : '显示' }}奖励管理
                      </el-button>
                      <el-button size="small" type="success" @click="collectRewardRange">批量领取奖励</el-button>
                    </el-space>
                  </div>
                </template>

                <div v-show="showRewardManager">
                  <el-row :gutter="10" style="margin-bottom: 15px;">
                    <el-col :span="8">
                      <el-input-number v-model="rewardRangeStart" placeholder="开始奖励ID" :min="1001" :max="9999" />
                    </el-col>
                    <el-col :span="8">
                      <el-input-number v-model="rewardRangeEnd" placeholder="结束奖励ID" :min="1001" :max="9999" />
                    </el-col>
                    <el-col :span="8">
                      <el-button type="primary" @click="addRewardRange">添加范围奖励</el-button>
                    </el-col>
                  </el-row>

                  <div class="reward-grid">
                    <div
                      v-for="(status, rewardId) in currentSeasonReward.RC"
                      :key="rewardId"
                      class="reward-item"
                      :class="{ collected: status === 1 }"
                      @click="toggleReward(rewardId)"
                    >
                      <span class="reward-id">{{ rewardId }}</span>
                      <span class="reward-status">{{ status === 1 ? '✓' : '✗' }}</span>
                    </div>
                  </div>
                </div>
              </el-card>
            </div>

            <div v-else style="text-align: center; padding: 40px; color: #999;">
              <p>未找到第{{ selectedSeason }}赛季数据</p>
              <el-button type="primary" @click="createSeasonData">创建赛季数据</el-button>
            </div>
          </el-card>
        </el-tab-pane>

        <!-- 赛季任务管理 -->
        <el-tab-pane label="赛季任务" name="tasks">
          <el-card>
            <template #header>
              <div class="card-header">
                <span>第{{ selectedSeason }}赛季任务</span>
                <el-space>
                  <el-tag type="success">已完成: {{ completedTaskCount }}</el-tag>
                  <el-tag type="warning">未完成: {{ uncompletedTaskCount }}</el-tag>
                </el-space>
              </div>
            </template>

            <div v-if="currentSeasonTask">
              <!-- 快速操作 -->
              <el-card class="quick-actions">
                <el-space>
                  <el-button type="success" @click="completeAllTasks">完成所有任务</el-button>
                  <el-button type="warning" @click="resetAllTasks">重置所有任务</el-button>
                  <el-button type="info" @click="showTaskGenerator = !showTaskGenerator">
                    {{ showTaskGenerator ? '隐藏' : '显示' }}任务生成器
                  </el-button>
                </el-space>
              </el-card>

              <!-- 任务生成器 -->
              <el-card v-show="showTaskGenerator" style="margin-top: 15px;">
                <template #header>批量任务生成器</template>
                <el-row :gutter="20">
                  <el-col :span="6">
                    <el-form-item label="开始任务ID">
                      <el-input-number v-model="taskRangeStart" :min="1001" :max="9999" />
                    </el-form-item>
                  </el-col>
                  <el-col :span="6">
                    <el-form-item label="结束任务ID">
                      <el-input-number v-model="taskRangeEnd" :min="1001" :max="9999" />
                    </el-form-item>
                  </el-col>
                  <el-col :span="6">
                    <el-form-item label="基础时间戳">
                      <el-input-number v-model="taskBaseTime" :min="1700000000" />
                    </el-form-item>
                  </el-col>
                  <el-col :span="6">
                    <el-form-item label=" ">
                      <el-space direction="vertical">
                        <el-button type="primary" @click="generateTaskRange">生成任务</el-button>
                        <el-button size="small" @click="taskBaseTime = Math.floor(Date.now() / 1000)">
                          使用当前时间
                        </el-button>
                      </el-space>
                    </el-form-item>
                  </el-col>
                </el-row>

                <!-- 预览将要生成的任务 -->
                <div v-if="taskRangeStart <= taskRangeEnd" style="margin-top: 15px;">
                  <el-divider content-position="left">预览 ({{ taskRangeEnd - taskRangeStart + 1 }} 个任务)</el-divider>
                  <div class="task-preview">
                    <div
                      v-for="taskId in getTaskRange(taskRangeStart, Math.min(taskRangeStart + 9, taskRangeEnd))"
                      :key="taskId"
                      class="preview-task-item"
                    >
                      <span class="preview-task-id">{{ taskId }}:</span>
                      <span class="preview-task-desc">{{ getTaskDescription(taskId) }}</span>
                    </div>
                    <div v-if="taskRangeEnd - taskRangeStart > 9" class="more-tasks">
                      ... 还有 {{ taskRangeEnd - taskRangeStart - 9 }} 个任务
                    </div>
                  </div>
                </div>
              </el-card>

              <!-- 任务浏览器 -->
              <el-card style="margin-top: 20px;">
                <template #header>
                  <div class="card-header">
                    <span>第{{ selectedSeason }}赛季可用任务</span>
                    <el-button size="small" type="success" @click="showTaskBrowser = !showTaskBrowser">
                      {{ showTaskBrowser ? '隐藏' : '显示' }}任务浏览器
                    </el-button>
                  </div>
                </template>

                <div v-show="showTaskBrowser">
                  <el-input
                    v-model="taskSearchText"
                    placeholder="搜索任务描述或ID"
                    style="margin-bottom: 15px;"
                    clearable
                  />

                  <div class="available-tasks-grid">
                    <div
                      v-for="(task, taskId) in filteredAvailableTasks"
                      :key="taskId"
                      class="task-item"
                      :class="{ completed: isTaskCompleted(taskId) }"
                      @click="toggleTaskCompletion(taskId, task)"
                    >
                      <div class="task-header">
                        <span class="task-id">{{ taskId }}</span>
                        <el-tag :type="getDifficultyTagType(task.difficulty)" size="small">
                          {{ getDifficultyText(task.difficulty) }}
                        </el-tag>
                      </div>
                      <div class="task-description">{{ task.desc }}</div>
                      <div class="task-reward" v-if="task.trip">
                        <el-icon><Trophy /></el-icon>
                        {{ task.trip }} 点
                      </div>
                      <div class="task-status">
                        {{ isTaskCompleted(taskId) ? '✓ 已完成' : '○ 未完成' }}
                      </div>
                    </div>
                  </div>

                  <div v-if="Object.keys(filteredAvailableTasks).length === 0" style="text-align: center; padding: 20px; color: #999;">
                    {{ taskSearchText ? '没有找到匹配的任务' : '没有可用的任务数据' }}
                  </div>
                </div>
              </el-card>

              <!-- 已完成任务列表 -->
              <el-card style="margin-top: 20px;">
                <template #header>
                  <span>已完成任务 ({{ completedTaskList.length }})</span>
                </template>

                <div v-if="completedTaskList.length > 0">
                  <el-table :data="completedTaskList" style="width: 100%" max-height="300">
                    <el-table-column prop="taskId" label="任务ID" width="80" />
                    <el-table-column label="任务描述" min-width="300">
                      <template #default="{ row }">
                        <div>
                          <div style="font-weight: bold; margin-bottom: 4px;">
                            {{ getTaskDescription(row.taskId) }}
                          </div>
                          <div style="font-size: 12px; color: #999;">
                            <el-tag :type="getDifficultyTagType(getTaskInfo(row.taskId)?.difficulty)" size="small" style="margin-right: 5px;">
                              {{ getDifficultyText(getTaskInfo(row.taskId)?.difficulty) }}
                            </el-tag>
                            <span v-if="getTaskInfo(row.taskId)?.trip">
                              奖励: {{ getTaskInfo(row.taskId).trip }} 点
                            </span>
                          </div>
                        </div>
                      </template>
                    </el-table-column>
                    <el-table-column label="完成时间" width="160">
                      <template #default="{ row }">
                        <div>
                          <div>{{ formatTimestamp(row.timestamp) }}</div>
                          <div style="font-size: 12px; color: #999;">{{ row.timestamp }}</div>
                        </div>
                      </template>
                    </el-table-column>
                    <el-table-column label="操作" width="150">
                      <template #default="{ row }">
                        <el-space>
                          <el-button size="small" @click="editTaskTime(row)">改时间</el-button>
                          <el-button size="small" type="danger" @click="uncompleteTask(row.taskId)">
                            取消完成
                          </el-button>
                        </el-space>
                      </template>
                    </el-table-column>
                  </el-table>
                </div>

                <div v-else style="text-align: center; padding: 20px; color: #999;">
                  暂无已完成任务
                </div>
              </el-card>
            </div>

            <div v-else style="text-align: center; padding: 40px; color: #999;">
              <p>未找到第{{ selectedSeason }}赛季任务数据</p>
              <el-button type="primary" @click="createSeasonTaskData">创建任务数据</el-button>
            </div>
          </el-card>
        </el-tab-pane>

        <!-- 操作队列 -->
        <el-tab-pane label="操作队列" name="operations">
          <el-card>
            <template #header>
              <div class="card-header">
                <span>待应用的操作 ({{ operationQueue.length }})</span>
                <el-space>
                  <el-button
                    type="primary"
                    @click="applyAllOperations"
                    :loading="applying"
                    :disabled="operationQueue.length === 0"
                  >
                    应用所有操作
                  </el-button>
                  <el-button @click="clearOperationQueue">清空队列</el-button>
                </el-space>
              </div>
            </template>

            <el-table :data="operationQueue" style="width: 100%" max-height="400">
              <el-table-column prop="operation" label="操作" width="80">
                <template #default="{ row }">
                  <el-tag :type="getOperationTagType(row.operation)">
                    {{ row.operation }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="path" label="字段路径" />
              <el-table-column prop="value" label="值" width="200">
                <template #default="{ row }">
                  <span v-if="row.operation === 'delete'">-</span>
                  <span v-else>{{ formatValue(row.value) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="时间" width="150">
                <template #default="{ row }">
                  {{ new Date(row.timestamp).toLocaleTimeString() }}
                </template>
              </el-table-column>
              <el-table-column label="操作" width="100">
                <template #default="{ row, $index }">
                  <el-button type="danger" size="small" @click="removeOperation($index)">移除</el-button>
                </template>
              </el-table-column>
            </el-table>

            <div v-if="operationQueue.length === 0" style="text-align: center; padding: 40px; color: #999;">
              没有待应用的操作
            </div>
          </el-card>
        </el-tab-pane>
      </el-tabs>
    </div>

    <!-- 添加/编辑武器对话框 -->
    <el-dialog
      v-model="showWeaponDialog"
      :title="editingWeapon ? '编辑武器' : '添加武器'"
      width="1000px"
      @closed="resetWeaponDialog"
    >
      <el-form :model="weaponForm" label-width="100px">
        <!-- 基础信息 -->
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="槽位编号">
              <el-input-number
                v-model="weaponForm.slot"
                :min="1"
                :max="20"
                :disabled="editingWeapon"
                style="width: 200px"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="武器等级">
              <el-input-number
                v-model="weaponForm.grade"
                :min="1"
                :max="20"
                style="width: 200px"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <!-- 武器选择 -->
        <el-form-item label="选择武器">
          <div v-if="selectedWeaponForAdd" class="selected-weapon">
            <el-tag type="success" size="large" closable @close="clearSelectedWeaponForAdd">
              {{ selectedWeaponForAdd.name }} (SID: {{ selectedWeaponForAdd.id }})
            </el-tag>
          </div>
          <div v-else>
            <span style="color: #999;">请从下方表格选择武器</span>
          </div>

          <PaginatedTable
            :data="weaponTableData"
            :table-height="300"
            search-placeholder="搜索武器名称、ID或描述"
            :search-fields="['name', 'id', 'desc']"
            :default-page-size="8"
            @row-click="selectWeaponForAdd"
          >
            <template #columns>
              <el-table-column prop="id" label="SID" width="80" />
              <el-table-column prop="name" label="武器名称" width="150" />
              <el-table-column prop="desc" label="描述" min-width="300">
                <template #default="{ row }">
                  <div class="desc-cell">{{ row.desc }}</div>
                </template>
              </el-table-column>
              <el-table-column prop="shape" label="形状ID" width="80" />
            </template>
          </PaginatedTable>
        </el-form-item>

        <!-- 强化配置 -->
        <el-form-item label="强化配置">
          <div class="enhance-config">
            <el-table
              :data="enhanceOptions"
              @row-click="handleEnhanceRowClick"
              style="width: 100%"
              :row-class-name="getEnhanceRowClass"
            >
              <el-table-column width="50" align="center">
                <template #default="{ row }">
                  <el-radio
                    v-model="weaponForm.selectedEnhanceId"
                    :label="row.id"
                    @change="selectEnhance"
                  />
                </template>
              </el-table-column>
              <el-table-column prop="name" label="强化模组" width="120" />
              <el-table-column prop="id" label="ID" width="80">
                <template #default="{ row }">
                  [{{ row.id }}]
                </template>
              </el-table-column>
              <el-table-column prop="attrName" label="属性" min-width="100">
                <template #default="{ row }">
                  <span v-if="row.attrName">{{ row.attrName }}</span>
                  <span v-else class="no-attr">-</span>
                </template>
              </el-table-column>
            </el-table>

            <!-- 自定义数值配置 -->
            <div class="enhance-values" v-if="weaponForm.selectedEnhanceId !== '0'">
              <el-row :gutter="10" style="margin-top: 15px;">
                <el-col :span="12">
                  <el-form-item label="强化数值">
                    <el-input-number
                      v-model="weaponForm.enhanceValue1"
                      placeholder="强化数值"
                      :min="0"
                      :step="100"
                    />
                  </el-form-item>
                </el-col>
                <el-col :span="12">
                  <el-form-item label="次要数值">
                    <el-input-number
                      v-model="weaponForm.enhanceValue2"
                      placeholder="次要数值"
                      :min="0"
                      :step="10"
                    />
                  </el-form-item>
                </el-col>
              </el-row>
            </div>
          </div>
        </el-form-item>

        <!-- 铭刻配置 -->
        <el-form-item label="装备铭刻">
          <div class="inscription-config">
            <div class="selected-inscriptions">
              <el-tag
                v-for="(inscription, index) in selectedInscriptionsForAdd"
                :key="index"
                closable
                @close="removeInscriptionForAdd(index)"
                class="inscription-tag"
                :type="getInscriptionType(inscription)"
              >
                {{ inscription.name }} (ID: {{ inscription.id }})
              </el-tag>
              <div v-if="selectedInscriptionsForAdd.length === 0" style="color: #999; margin-bottom: 10px;">
                点击下方表格添加铭刻（最多6个）
              </div>
            </div>

            <!-- 品质筛选 -->
            <div style="margin-bottom: 10px; display: flex; align-items: center; gap: 10px;">
              <label style="font-weight: 500; color: #606266;">品质筛选：</label>
              <el-select v-model="inscriptionQualityFilter" placeholder="选择品质筛选" style="width: 200px;">
                <el-option label="全部品质" :value="0" />
                <el-option label="白色品质 (1)" :value="1" />
                <el-option label="绿色品质 (2)" :value="2" />
                <el-option label="蓝色品质 (3)" :value="3" />
                <el-option label="金色品质 (4)" :value="4" />
              </el-select>
            </div>

            <!-- 铭刻选择表格 -->
            <PaginatedTable
              :data="filteredInscriptionTableData"
              :table-height="250"
              search-placeholder="搜索铭刻名称、ID或效果"
              :search-fields="['name', 'id', 'desc']"
              :default-page-size="8"
              @row-click="selectInscriptionForAdd"
            >
              <template #columns>
                <el-table-column prop="id" label="ID" width="80" />
                <el-table-column label="铭刻名称" width="150">
                  <template #default="{ row }">
                    <el-tag :type="getInscriptionType(row)" size="small">
                      {{ row.name }}
                    </el-tag>
                  </template>
                </el-table-column>
                <el-table-column prop="desc" label="效果" min-width="300">
                  <template #default="{ row }">
                    <div class="desc-cell">{{ row.desc }}</div>
                  </template>
                </el-table-column>
                <el-table-column prop="weight" label="权重" width="80" />
              </template>
            </PaginatedTable>
          </div>
        </el-form-item>

        <!-- 封印铭刻配置 -->
        <el-form-item label="封印铭刻">
          <div class="sealed-inscription-config">
            <div class="selected-sealed-inscriptions">
              <el-tag
                v-for="(inscription, index) in selectedSealedInscriptionsForAdd"
                :key="index"
                closable
                @close="removeSealedInscriptionForAdd(index)"
                :type="getInscriptionType(inscription)"
                style="margin-right: 5px; margin-bottom: 5px;"
              >
                {{ inscription.name }} (ID: {{ inscription.id }})
              </el-tag>
              <div v-if="selectedSealedInscriptionsForAdd.length === 0" style="color: #999;">
                可选择封印的铭刻
              </div>
            </div>
          </div>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="showWeaponDialog = false">取消</el-button>
        <el-button type="primary" @click="saveWeapon">
          {{ editingWeapon ? '保存修改' : '添加武器' }}
        </el-button>
      </template>
    </el-dialog>

    <!-- 添加令牌配置对话框 -->
    <el-dialog
      v-model="showTokenConfigDialog"
      :title="editingTokenConfig ? '编辑令牌配置' : '添加令牌配置'"
      width="800px"
      @closed="resetTokenConfigDialog"
    >
      <el-form :model="tokenConfigForm" label-width="100px">
        <el-form-item label="配置ID">
          <el-input-number
            v-model="tokenConfigForm.configId"
            :min="1"
            :max="10"
            :disabled="editingTokenConfig"
          />
        </el-form-item>

        <!-- 令牌选择 -->
        <el-form-item label="选择令牌">
          <div v-if="selectedWandForConfig" class="selected-wand">
            <el-tag type="primary" size="large" closable @close="clearSelectedWandForConfig">
              {{ selectedWandForConfig.name }} (SID: {{ selectedWandForConfig.id }})
            </el-tag>
          </div>

          <PaginatedTable
            :data="wandTableData"
            :table-height="200"
            search-placeholder="搜索令牌名称或ID"
            :search-fields="['name', 'id']"
            :default-page-size="6"
            @row-click="selectWandForConfig"
          >
            <template #columns>
              <el-table-column prop="id" label="ID" width="80" />
              <el-table-column prop="name" label="令牌名称" width="150" />
              <el-table-column label="描述" prop="desc" show-overflow-tooltip />
            </template>
          </PaginatedTable>
        </el-form-item>

        <!-- 魂玉组件配置 -->
        <el-form-item label="魂玉组件">
          <div class="component-config">
            <!-- 已选组件显示 -->
            <div class="selected-components">
              <div
                v-for="(comp, index) in tokenConfigForm.components"
                :key="index"
                class="component-item"
              >
                <el-tag type="success" size="large" class="component-tag">
                  槽位{{ comp.slot }}: {{ getWandCompName(comp.compId) }} ({{ comp.compId }})
                </el-tag>
                <el-button
                  size="small"
                  type="danger"
                  @click="removeComponent(index)"
                  style="margin-left: 10px;"
                >
                  删除
                </el-button>
              </div>
              <div v-if="tokenConfigForm.components.length === 0" style="color: #999; padding: 10px;">
                点击下方表格添加魂玉组件
              </div>
            </div>

            <!-- 魂玉选择表格 -->
            <div style="margin-top: 15px;">
              <PaginatedTable
                :data="wandCompTableData"
                :table-height="200"
                search-placeholder="搜索魂玉名称或ID"
                :search-fields="['name', 'id', 'desc']"
                :default-page-size="6"
                @row-click="selectComponentForConfig"
              >
                <template #columns>
                  <el-table-column prop="id" label="ID" width="80" />
                  <el-table-column prop="name" label="魂玉名称" width="150" />
                  <el-table-column prop="desc" label="描述" show-overflow-tooltip />
                  <el-table-column label="类型" width="80">
                    <template #default="{ row }">
                      <el-tag :type="row.type === '0' ? 'primary' : 'success'" size="small">
                        {{ row.type === '0' ? '条件' : '行为' }}
                      </el-tag>
                    </template>
                  </el-table-column>
                </template>
              </PaginatedTable>
            </div>
          </div>
        </el-form-item>

        <!-- 令牌能力配置 -->
        <el-form-item label="令牌能力">
          <div class="ability-config">
            <!-- 已选能力显示 -->
            <div class="selected-abilities">
              <div
                v-for="(ability, index) in tokenConfigForm.abilities"
                :key="index"
                class="ability-item"
              >
                <div class="ability-info">
                  <el-tag type="warning" size="large" class="ability-name-tag">
                    {{ getWandAbilityName(ability.abilityId) }} ({{ ability.abilityId }})
                  </el-tag>
                  <div class="ability-config">
                    <el-row :gutter="10" style="margin-top: 8px;">
                      <el-col :span="12">
                        <div class="config-label">品质:</div>
                        <el-input-number v-model="ability.quality" :min="1" :max="4" size="small" />
                      </el-col>
                      <el-col :span="12">
                        <div class="config-label">数值:</div>
                        <el-input-number v-model="ability.value" :min="0" :max="9999" size="small" />
                      </el-col>
                    </el-row>
                  </div>
                </div>
                <el-button
                  type="danger"
                  size="small"
                  @click="removeAbility(index)"
                  style="margin-left: 10px;"
                >
                  删除
                </el-button>
              </div>
              <div v-if="tokenConfigForm.abilities.length === 0" style="color: #999; padding: 10px;">
                点击下方表格添加令牌能力
              </div>
            </div>

            <!-- 能力选择表格 -->
            <div style="margin-top: 15px;">
              <PaginatedTable
                :data="wandAbilityTableData"
                :table-height="200"
                search-placeholder="搜索能力名称或ID"
                :search-fields="['name', 'id', 'desc']"
                :default-page-size="6"
                @row-click="selectAbilityForConfig"
              >
                <template #columns>
                  <el-table-column prop="id" label="ID" width="80" />
                  <el-table-column prop="name" label="能力名称" width="150" />
                  <el-table-column prop="desc" label="描述" show-overflow-tooltip />
                </template>
              </PaginatedTable>
            </div>
          </div>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="showTokenConfigDialog = false">取消</el-button>
        <el-button type="primary" @click="saveTokenConfig">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { UploadFilled, Trophy } from '@element-plus/icons-vue'
import axios from 'axios'
import gameDataService from '@/services/gameData'
import PaginatedTable from './PaginatedTable.vue'
import { createSeasonKey } from '@/utils/marshalDataUtils'

// API配置
//const API_BASE = 'http://localhost:5002'
const API_BASE = 'http://115.191.35.21/editor'

// 辅助函数：从可能的tuple格式中提取数组
const extractArrayFromTuple = (data) => {
  if (!data) return []

  // 如果是tuple格式对象，提取data数组
  if (data && typeof data === 'object' && data.__type__ === 'tuple') {
    return Array.isArray(data.data) ? data.data : []
  }

  // 如果已经是数组，直接返回
  if (Array.isArray(data)) {
    return data
  }

  // 其他情况返回空数组
  return []
}

// 响应式数据
const sessionId = ref(null)
const saveData = ref(null)
const activeTab = ref('basic')
const uploading = ref(false)
const downloading = ref(false)
const applying = ref(false)
const operationQueue = ref([])

// 上传表单
const uploadForm = reactive({
  file: null,
  accountId: null
})

// 基础数据编辑
const editableBasicData = reactive({
  name: '',
  grade: 1,
  cash: 0,
  onlineTime: 0,
  lastHero: 216
})

// 武器相关数据
const weaponList = ref([])
const showWeaponDialog = ref(false)
const editingWeapon = ref(null)
const selectedWeaponForAdd = ref(null)
const selectedInscriptionsForAdd = ref([])
const selectedSealedInscriptionsForAdd = ref([])
const inscriptionQualityFilter = ref(0) // 铭刻品质筛选：0=全部, 1-4=对应品质

// 武器表单
const weaponForm = reactive({
  slot: 1,
  sid: 1415,
  grade: 10,
  selectedEnhanceId: '0',
  enhanceValue1: 3000,
  enhanceValue2: 0
})

// 令牌相关数据
const seasonContainerData = ref({ CRT: 1, CWS: 1009 })
const tokenConfigList = ref([])
const showTokenConfigDialog = ref(false)
const editingTokenConfig = ref(null)
const selectedWandForConfig = ref(null)

// 令牌表单
const tokenConfigForm = reactive({
  configId: 1,
  wandSID: 1012,
  components: [],
  abilities: []
})

// 赛季相关数据
const selectedSeason = ref(5)
const currentSeasonReward = ref(null)
const currentSeasonTask = ref(null)
const showRewardManager = ref(false)
const showTaskGenerator = ref(false)
const showTaskBrowser = ref(false)
const taskSearchText = ref('')
const rewardRangeStart = ref(1001)
const rewardRangeEnd = ref(1020)
const taskRangeStart = ref(1001)
const taskRangeEnd = ref(1050)
const taskBaseTime = ref(Math.floor(Date.now() / 1000))

// 可编辑的赛季数据
const editableSeasonData = reactive({
  SG: 0,
  CE: 0,
  RG: 0
})

const editableTokenData = reactive({
  CRT: 1,
  CWS: 1009
})

// 游戏数据
const weaponTableData = ref([])
const inscriptionTableData = ref([])
const enhanceTableData = ref([])
const wandTableData = ref([])
const wandCompTableData = ref([])
const wandAbilityTableData = ref([])

// 强化选项
const enhanceOptions = ref([
  { id: '0', name: '无强化', attrName: null }
])

// 可用赛季 - 从SeasonData.json动态加载
const availableSeasons = computed(() => {
  return gameDataService.seasons.map(season => ({
    id: season.id,
    name: season.name,
    maxLevel: season.maxLevel,
    desc: season.desc
  }))
})

// 计算属性
const currentSeasonName = computed(() => {
  const season = availableSeasons.value.find(s => s.id === selectedSeason.value)
  return season ? season.name : `第${selectedSeason.value}赛季`
})

const rewardCount = computed(() => {
  return Object.keys(currentSeasonReward.value?.RC || {}).length
})

const completedTaskCount = computed(() => {
  return Object.keys(currentSeasonTask.value?.DT || {}).length
})

const uncompletedTaskCount = computed(() => {
  return Object.keys(currentSeasonTask.value?.UNT || {}).length
})

const completedTaskList = computed(() => {
  if (!currentSeasonTask.value?.DT) return []

  return Object.entries(currentSeasonTask.value.DT).map(([taskId, timestamp]) => ({
    taskId: parseInt(taskId),
    timestamp: timestamp
  })).sort((a, b) => b.timestamp - a.timestamp)
})

const unlockedTokenCount = computed(() => {
  return Object.keys(seasonContainerData.value?.ULI?.[0] || {}).length
})

const unlockedComponentCount = computed(() => {
  return Object.keys(seasonContainerData.value?.ULI?.[1] || {}).length
})

const activeTokenCount = computed(() => {
  return Object.entries(seasonContainerData.value?.WUA || {}).filter(([id, count]) => count > 0).length
})

// 当前赛季可用任务
const availableTasks = computed(() => {
  return gameDataService.seasonTasks[selectedSeason.value] || {}
})

// 筛选后的可用任务
const filteredAvailableTasks = computed(() => {
  const tasks = availableTasks.value

  if (!taskSearchText.value) {
    return tasks
  }

  const searchTerm = taskSearchText.value.toLowerCase()
  const filtered = {}

  for (const [taskId, task] of Object.entries(tasks)) {
    if (
      taskId.includes(taskSearchText.value) ||
      task.desc.toLowerCase().includes(searchTerm)
    ) {
      filtered[taskId] = task
    }
  }

  return filtered
})

// 检查任务是否已完成
const isTaskCompleted = (taskId) => {
  return currentSeasonTask.value?.DT?.[taskId] !== undefined
}

// 根据品质过滤可用铭刻（不限制武器类型）
const filteredInscriptionTableData = computed(() => {
  let filtered = inscriptionTableData.value

  // 品质筛选
  if (inscriptionQualityFilter.value > 0) {
    filtered = filtered.filter(inscription => inscription.itemType === inscriptionQualityFilter.value)
  }

  return filtered
})

// 生命周期
onMounted(async () => {
  await loadGameData()
})

// 加载游戏数据
const loadGameData = async () => {
  try {
    await gameDataService.loadAllData()

    // 处理武器数据
    weaponTableData.value = gameDataService.weapons.map(weapon => ({
      id: weapon.id,
      name: weapon.name,
      desc: weapon.desc || '无描述',
      shape: weapon.shape,
      weaponType: weapon.weaponType, // 保留武器类型
      categoryLabel: weapon.categoryLabel || [] // 添加分类标签用于铭刻过滤
    }))

    // 处理铭刻数据
    inscriptionTableData.value = gameDataService.inscriptions.map(inscription => ({
      id: inscription.id,
      name: inscription.name,
      desc: inscription.desc || '无描述',
      weight: inscription.weight,
      itemType: inscription.itemType || 1,
      limitWeapon: inscription.limitWeapon || [],
      excludeWeapon: inscription.excludeWeapon || [],
      limitWeaponType: inscription.limitWeaponType || [],
      excludeWeaponType: inscription.excludeWeaponType || []
    }))

    // 处理令牌数据
    wandTableData.value = gameDataService.wands.map(wand => ({
      id: wand.id,
      name: wand.name,
      desc: wand.desc || '无描述'
    }))

    // 处理魂玉数据
    wandCompTableData.value = gameDataService.wandComps.map(comp => ({
      id: comp.id,
      name: comp.name,
      desc: comp.desc || '无描述',
      type: comp.type
    }))

    // 处理能力数据
    wandAbilityTableData.value = gameDataService.wandAbilities.map(ability => ({
      id: ability.id,
      name: ability.name,
      desc: ability.desc || '无描述'
    }))

    // 加载强化数据
    await loadEnhanceData()

    console.log('游戏数据加载完成')
  } catch (error) {
    console.error('加载游戏数据失败:', error)
    ElMessage.error('加载游戏数据失败，部分功能可能不可用')
  }
}

// 加载强化数据
const loadEnhanceData = async () => {
  try {
    const response = await fetch('/db/强化.json')
    if (response.ok) {
      const enhanceData = await response.json()

      // 构建强化选项
      const options = [{ id: '0', name: '无强化', attrName: null }]

      for (const [enhanceId, enhance] of Object.entries(enhanceData)) {
        const propertyEnhance = enhance.PropertyEnhance?.['0']
        if (propertyEnhance) {
          options.push({
            id: enhanceId,
            name: enhance.Name || `强化${enhanceId}`,
            attrName: propertyEnhance.AddedProperty || 'Unknown'
          })
        }
      }

      enhanceOptions.value = options
      console.log('强化数据加载完成:', options.length)
    } else {
      console.warn('加载强化数据失败')
    }
  } catch (error) {
    console.error('加载强化数据错误:', error)
  }
}

// 文件处理
const handleFileChange = (file) => {
  uploadForm.file = file.raw
}

const beforeUpload = (file) => {
  const isDat = file.name.toLowerCase().endsWith('.dat')
  if (!isDat) {
    ElMessage.error('只能上传.dat格式的存档文件!')
  }
  return isDat
}

// 上传存档
const handleUpload = async () => {
  if (!uploadForm.file) {
    ElMessage.error('请选择存档文件')
    return
  }

  uploading.value = true

  try {
    const formData = new FormData()
    formData.append('file', uploadForm.file)

    const response = await axios.post(`${API_BASE}/api/upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    })

    if (response.data.success) {
      sessionId.value = response.data.session_id
      uploadForm.accountId = response.data.info.account_id
      ElMessage.success('存档解密成功')
      await loadArchiveData()
    } else {
      ElMessage.error('上传失败: ' + response.data.error)
    }
  } catch (error) {
    console.error('上传错误:', error)
    ElMessage.error('上传失败: ' + error.message)
  } finally {
    uploading.value = false
  }
}

// 加载存档数据
const loadArchiveData = async () => {
  if (!sessionId.value) return

  try {
    console.log('[loadArchiveData] 使用session_id:', sessionId.value)
    const response = await axios.post(`${API_BASE}/api/get_archive_json`, {
      session_id: sessionId.value
    })

    if (response.data.success) {
      saveData.value = response.data.data
      console.log('存档数据加载成功', saveData.value)

      // 加载基础数据到可编辑表单
      loadBasicDataToForm()

      // 加载武器数据
      loadWeaponsFromSave()

      // 加载令牌数据
      loadTokenDataFromSave()

      // 加载赛季数据
      loadSeasonData()

    } else {
      ElMessage.error('获取存档数据失败: ' + response.data.error)
    }
  } catch (error) {
    console.error('加载存档数据错误:', error)
    ElMessage.error('加载存档数据失败: ' + error.message)
  }
}

// 加载基础数据到表单
const loadBasicDataToForm = () => {
  if (!saveData.value) return

  const basic = saveData.value['基础'] || {}
  const activity = saveData.value['活动'] || {}

  editableBasicData.name = basic.Name || ''
  editableBasicData.grade = activity.Grade || 1
  editableBasicData.cash = activity.Cash || 0
  editableBasicData.onlineTime = activity.OnlineTime || 0
  editableBasicData.lastHero = basic.LastHero || 216
}

// 加载武器数据
const loadWeaponsFromSave = () => {
  if (!saveData.value?.['基础']?.['WeaponStore']) return

  const weaponStore = saveData.value['基础']['WeaponStore']
  weaponList.value = Object.entries(weaponStore).map(([slot, weapon]) => {
    // 使用辅助函数提取铭刻数组（处理tuple格式）
    const inscriptions = extractArrayFromTuple(weapon.Com?.Inscription?.Inscription)
    const sealedInscriptions = extractArrayFromTuple(weapon.Com?.Inscription?.SealedIns)

    console.log(`加载武器槽位 ${slot}:`, weapon)
    console.log(`  - 原始铭刻:`, weapon.Com?.Inscription?.Inscription)
    console.log(`  - 提取后铭刻:`, inscriptions)

    return {
      slot: parseInt(slot),
      sid: weapon.SID,
      weaponName: getWeaponName(weapon.SID),
      enhances: parseWeaponEnhances(weapon.Com?.Enhance?.EH || {}),
      inscriptions: inscriptions,
      sealedInscriptions: sealedInscriptions,
      rawData: weapon
    }
  })

  console.log('加载的武器列表:', weaponList.value)
}

// 加载令牌数据
const loadTokenDataFromSave = () => {
  if (!saveData.value?.['其他3']?.['SeasonContainerS5']) return

  const containerData = saveData.value['其他3']['SeasonContainerS5']
  seasonContainerData.value = { ...containerData }

  editableTokenData.CRT = containerData.CRT || 1
  editableTokenData.CWS = containerData.CWS || 1009

  // 解析令牌配置
  tokenConfigList.value = Object.entries(containerData.CTP || {}).map(([configId, config]) => ({
    configId: parseInt(configId),
    wandSID: config.WandSID || 0,
    components: parseTokenComponents(config.WandComp || []),
    heroes: config.lstHero || [],
    abilities: parseTokenAbilities(containerData.WA?.[config.WandSID] || {}),
    rawData: config
  }))

  console.log('令牌数据加载完成:', {
    configCount: tokenConfigList.value.length,
    currentConfig: editableTokenData.CRT,
    currentWeaponSlot: editableTokenData.CWS
  })
}

// 加载赛季数据
const loadSeasonData = () => {
  if (!saveData.value || !uploadForm.accountId) return

  const seasonRewardData = saveData.value?.['其他3']?.['SeasonReward'] || {}
  const seasonTaskData = saveData.value?.['其他3']?.['SeasonTask'] || {}

  console.log('Available season reward keys:', Object.keys(seasonRewardData))
  console.log('Available season task keys:', Object.keys(seasonTaskData))

  // 尝试多种键格式
  const possibleKeys = [
    `(${selectedSeason.value}, ${uploadForm.accountId})`,
    `__tuple__(${selectedSeason.value}, ${uploadForm.accountId})`,
    `(${selectedSeason.value},${uploadForm.accountId})`,
    `[${selectedSeason.value}, ${uploadForm.accountId}]`
  ]

  let foundRewardData = null
  let foundTaskData = null

  // 尝试找到正确的键
  for (const key of possibleKeys) {
    if (seasonRewardData[key]) {
      foundRewardData = seasonRewardData[key]
      console.log(`Found season reward data with key: ${key}`)
      break
    }
  }

  for (const key of possibleKeys) {
    if (seasonTaskData[key]) {
      foundTaskData = seasonTaskData[key]
      console.log(`Found season task data with key: ${key}`)
      break
    }
  }

  currentSeasonReward.value = foundRewardData
  currentSeasonTask.value = foundTaskData

  if (currentSeasonReward.value) {
    editableSeasonData.SG = currentSeasonReward.value.SG || 0
    editableSeasonData.CE = currentSeasonReward.value.CE || 0
    editableSeasonData.RG = currentSeasonReward.value.RG || 0
  }

  console.log('Loaded season data:', {
    reward: currentSeasonReward.value,
    task: currentSeasonTask.value
  })
}

// 解析武器强化
const parseWeaponEnhances = (enhanceData) => {
  const enhances = []
  for (const [enhanceId, enhanceConfig] of Object.entries(enhanceData)) {
    for (const [attrName, attrValue] of Object.entries(enhanceConfig)) {
      const enhance = enhanceOptions.value.find(e => e.id === enhanceId)
      if (enhance) {
        let value = 0
        if (Array.isArray(attrValue)) {
          value = attrValue[0] || 0
        } else if (attrValue && typeof attrValue === 'object' && attrValue.__type__ === 'tuple') {
          value = attrValue.data[0] || 0
        }

        enhances.push({
          id: enhanceId,
          name: enhance.name,
          attr: attrName,
          value: value
        })
      }
    }
  }
  return enhances
}

// 解析令牌组件
const parseTokenComponents = (compData) => {
  console.log('Parsing token components:', compData)
  if (!Array.isArray(compData)) return []

  const result = compData.map(comp => {
    if (Array.isArray(comp)) {
      return comp
    } else if (comp && typeof comp === 'object' && comp.__type__ === 'tuple') {
      return comp.data || []
    }
    return []
  }).filter(comp => comp.length >= 2)

  console.log('Parsed components:', result)
  return result
}

// 解析令牌能力
const parseTokenAbilities = (abilityData) => {
  const abilities = []
  for (const [level, levelAbilities] of Object.entries(abilityData)) {
    if (Array.isArray(levelAbilities)) {
      levelAbilities.forEach(ability => {
        if (Array.isArray(ability)) {
          abilities.push(ability)
        } else if (ability && typeof ability === 'object' && ability.__type__ === 'tuple') {
          abilities.push(ability.data || [])
        }
      })
    }
  }
  return abilities
}

// 工具函数
const getWeaponName = (weaponSID) => {
  const weapon = weaponTableData.value.find(w => parseInt(w.id) === parseInt(weaponSID))
  return weapon?.name || `武器${weaponSID}`
}

const getInscriptionName = (inscriptionId) => {
  const inscription = inscriptionTableData.value.find(i => parseInt(i.id) === parseInt(inscriptionId))
  return inscription?.name || `铭刻${inscriptionId}`
}

// 获取完整的铭刻信息
const getInscriptionInfo = (inscriptionId) => {
  return inscriptionTableData.value.find(i => parseInt(i.id) === parseInt(inscriptionId))
}

// 根据铭刻的 ItemType 和 desc 返回颜色类型
const getInscriptionType = (inscription) => {
  if (!inscription) return ''

  // ItemType 3 且 desc 包含"双子"时显示紫色
  if (inscription.itemType === 3 && inscription.desc && inscription.desc.includes('双子')) {
    return 'danger' // 使用 danger 类型表示紫色（Element Plus 的紫色）
  }

  // 根据 ItemType 返回对应颜色
  switch (inscription.itemType) {
    case 1: return 'info'    // 灰色
    case 2: return 'success' // 绿色
    case 3: return 'primary' // 蓝色
    case 4: return 'warning' // 金色
    default: return 'info'
  }
}

const getWandName = (wandSID) => {
  const wand = wandTableData.value.find(w => parseInt(w.id) === parseInt(wandSID))
  return wand?.name || `令牌${wandSID}`
}

const getWandCompName = (compId) => {
  const comp = wandCompTableData.value.find(c => parseInt(c.id) === parseInt(compId))
  return comp?.name || `组件${compId}`
}

const getWandAbilityName = (abilityId) => {
  const ability = wandAbilityTableData.value.find(a => parseInt(a.id) === parseInt(abilityId))
  return ability?.name || `能力${abilityId}`
}

const getTaskDescription = (taskId, seasonId = null) => {
  const season = seasonId || selectedSeason.value
  return gameDataService.getTaskDescription(taskId, season)
}

const getTaskInfo = (taskId, seasonId = null) => {
  const season = seasonId || selectedSeason.value
  return gameDataService.getTaskInfo(taskId, season)
}

const getDifficultyText = (difficulty) => {
  switch (difficulty) {
    case 1: return '简单'
    case 2: return '普通'
    case 3: return '困难'
    case 4: return '极难'
    default: return '未知'
  }
}

const getDifficultyTagType = (difficulty) => {
  switch (difficulty) {
    case 1: return 'success'
    case 2: return 'primary'
    case 3: return 'warning'
    case 4: return 'danger'
    default: return 'info'
  }
}

const formatTime = (seconds) => {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return `${hours}小时${minutes}分钟`
}

const formatTimestamp = (timestamp) => {
  return new Date(timestamp * 1000).toLocaleString()
}

const getOperationTagType = (operation) => {
  switch (operation) {
    case 'set': return 'primary'
    case 'delete': return 'danger'
    case 'add': return 'success'
    default: return 'info'
  }
}

const getAbilityQualityType = (quality) => {
  switch (quality) {
    case 1: return 'info'
    case 2: return 'success'
    case 3: return 'warning'
    case 4: return 'danger'
    default: return 'info'
  }
}

const formatValue = (value) => {
  if (value === null || value === undefined) return 'null'
  if (typeof value === 'object') return JSON.stringify(value).slice(0, 50) + '...'
  return String(value)
}

const getTaskRange = (start, end) => {
  const range = []
  for (let i = start; i <= end; i++) {
    range.push(i)
  }
  return range
}

// 基础信息操作 - 立即更新显示数据
const updateBasicInfo = () => {
  // 立即更新saveData中的显示数据
  if (saveData.value) {
    if (saveData.value['基础']) {
      saveData.value['基础']['Name'] = editableBasicData.name
      saveData.value['基础']['LastHero'] = editableBasicData.lastHero
    }
    if (saveData.value['活动']) {
      saveData.value['活动']['Grade'] = editableBasicData.grade
      saveData.value['活动']['Cash'] = editableBasicData.cash
      saveData.value['活动']['OnlineTime'] = editableBasicData.onlineTime
    }
  }

  const operations = [
    { operation: 'set', path: '基础.Name', value: editableBasicData.name },
    { operation: 'set', path: '活动.Grade', value: editableBasicData.grade },
    { operation: 'set', path: '活动.Cash', value: editableBasicData.cash },
    { operation: 'set', path: '活动.OnlineTime', value: editableBasicData.onlineTime },
    { operation: 'set', path: '基础.LastHero', value: editableBasicData.lastHero }
  ]

  addOperationsToQueue(operations)
  ElMessage.success('基础信息已更新并加入操作队列')
}

// 武器操作
const showAddWeaponDialog = () => {
  editingWeapon.value = null
  resetWeaponForm()
  showWeaponDialog.value = true
}

const editWeapon = (weapon) => {
  editingWeapon.value = weapon
  weaponForm.slot = weapon.slot
  weaponForm.sid = weapon.sid

  // 设置选中的武器
  selectedWeaponForAdd.value = weaponTableData.value.find(w => parseInt(w.id) === weapon.sid)

  // 设置铭刻 - 确保是数组
  const inscriptions = Array.isArray(weapon.inscriptions) ? weapon.inscriptions : []
  const sealedInscriptions = Array.isArray(weapon.sealedInscriptions) ? weapon.sealedInscriptions : []

  selectedInscriptionsForAdd.value = inscriptions.map(id =>
    inscriptionTableData.value.find(i => parseInt(i.id) === parseInt(id))
  ).filter(Boolean)

  selectedSealedInscriptionsForAdd.value = sealedInscriptions.map(id =>
    inscriptionTableData.value.find(i => parseInt(i.id) === parseInt(id))
  ).filter(Boolean)

  // 设置强化
  if (weapon.enhances.length > 0) {
    const enhance = weapon.enhances[0]
    weaponForm.selectedEnhanceId = enhance.id
    weaponForm.enhanceValue1 = enhance.value
  }

  showWeaponDialog.value = true
}

const deleteWeapon = async (weapon) => {
  try {
    await ElMessageBox.confirm(`确定要删除槽位 ${weapon.slot} 的武器吗？`, '确认删除', {
      type: 'warning'
    })

    // 立即从列表中移除
    const index = weaponList.value.findIndex(w => w.slot === weapon.slot)
    if (index !== -1) {
      weaponList.value.splice(index, 1)
    }

    // 立即从saveData中删除
    if (saveData.value && saveData.value['基础'] && saveData.value['基础']['WeaponStore']) {
      delete saveData.value['基础']['WeaponStore'][weapon.slot]
    }

    addOperationToQueue('delete', `基础.WeaponStore.${weapon.slot}`, null)
    ElMessage.success('武器已删除并加入操作队列')
  } catch {
    // 用户取消
  }
}

const cloneWeapon = (weapon) => {
  editingWeapon.value = null
  weaponForm.slot = findNextAvailableSlot()
  weaponForm.sid = weapon.sid

  selectedWeaponForAdd.value = weaponTableData.value.find(w => parseInt(w.id) === weapon.sid)

  // 确保铭刻是数组
  const inscriptions = Array.isArray(weapon.inscriptions) ? weapon.inscriptions : []
  selectedInscriptionsForAdd.value = [...inscriptions.map(id =>
    inscriptionTableData.value.find(i => parseInt(i.id) === parseInt(id))
  ).filter(Boolean)]

  showWeaponDialog.value = true
}

const saveWeapon = () => {
  if (!selectedWeaponForAdd.value) {
    ElMessage.error('请选择武器')
    return
  }

  // 构建武器数据
  const weaponData = {
    SID: parseInt(selectedWeaponForAdd.value.id),
    Com: {
      Enhance: {
        EH: {},
        TEHI: {}
      },
      Inscription: {
        Inscription: selectedInscriptionsForAdd.value.map(ins => parseInt(ins.id)),
        SealedIns: selectedSealedInscriptionsForAdd.value.map(ins => parseInt(ins.id))
      }
    }
  }

  // 添加强化配置
  if (weaponForm.selectedEnhanceId !== '0') {
    const enhance = enhanceOptions.value.find(e => e.id === weaponForm.selectedEnhanceId)
    if (enhance && enhance.attrName) {
      weaponData.Com.Enhance.EH[parseInt(weaponForm.selectedEnhanceId)] = {
        [enhance.attrName]: [weaponForm.enhanceValue1, weaponForm.enhanceValue2]
      }
    }
  }

  // 立即更新显示数据
  if (saveData.value && saveData.value['基础'] && saveData.value['基础']['WeaponStore']) {
    saveData.value['基础']['WeaponStore'][weaponForm.slot] = weaponData
  }

  // 立即更新武器列表
  const newWeapon = {
    slot: weaponForm.slot,
    sid: weaponData.SID,
    weaponName: getWeaponName(weaponData.SID),
    enhances: parseWeaponEnhances(weaponData.Com?.Enhance?.EH || {}),
    inscriptions: extractArrayFromTuple(weaponData.Com?.Inscription?.Inscription),
    sealedInscriptions: extractArrayFromTuple(weaponData.Com?.Inscription?.SealedIns),
    rawData: weaponData
  }

  const operation = editingWeapon.value ? 'set' : 'add'
  if (operation === 'add') {
    weaponList.value.push(newWeapon)
  } else {
    const index = weaponList.value.findIndex(w => w.slot === weaponForm.slot)
    if (index !== -1) {
      weaponList.value[index] = newWeapon
    }
  }

  addOperationToQueue(operation, `基础.WeaponStore.${weaponForm.slot}`, weaponData)

  showWeaponDialog.value = false
  ElMessage.success(`武器已${operation === 'add' ? '添加' : '修改'}并加入操作队列`)
}

const resetWeaponForm = () => {
  weaponForm.slot = findNextAvailableSlot()
  weaponForm.sid = 1415
  weaponForm.grade = 10
  weaponForm.selectedEnhanceId = '0'
  weaponForm.enhanceValue1 = 3000
  weaponForm.enhanceValue2 = 0
  selectedWeaponForAdd.value = null
  selectedInscriptionsForAdd.value = []
  selectedSealedInscriptionsForAdd.value = []
}

const resetWeaponDialog = () => {
  editingWeapon.value = null
  resetWeaponForm()
}

const findNextAvailableSlot = () => {
  const usedSlots = weaponList.value.map(w => w.slot)
  for (let i = 1; i <= 20; i++) {
    if (!usedSlots.includes(i)) {
      return i
    }
  }
  return 1
}

// 武器选择
const selectWeaponForAdd = (weapon) => {
  selectedWeaponForAdd.value = weapon
  weaponForm.sid = parseInt(weapon.id)
}

const clearSelectedWeaponForAdd = () => {
  selectedWeaponForAdd.value = null
}

// 铭刻选择
const selectInscriptionForAdd = (inscription) => {
  if (selectedInscriptionsForAdd.value.length < 6) {
    const exists = selectedInscriptionsForAdd.value.some(ins => ins.id === inscription.id)
    if (!exists) {
      selectedInscriptionsForAdd.value.push(inscription)
    }
  } else {
    ElMessage.warning('最多只能装备6个铭刻')
  }
}

const removeInscriptionForAdd = (index) => {
  selectedInscriptionsForAdd.value.splice(index, 1)
}

const removeSealedInscriptionForAdd = (index) => {
  selectedSealedInscriptionsForAdd.value.splice(index, 1)
}

// 强化选择
const handleEnhanceRowClick = (row) => {
  weaponForm.selectedEnhanceId = row.id
  selectEnhance()
}

// 强化默认值映射 {enhanceId: [value1, value2]}
const enhanceDefaults = {
  13801: [4500, 0],    // 猛攻 Att: (3000, 4500, 0, 0)
  13802: [6000, 0],    // 扩容 MaxBullet: (4000, 6000, 0, 0)
  13803: [-4000, 0],   // 灵巧 FillTime: (-4000, -2000, 0, 0)
  13804: [3000, 0],    // 神速 AttSpeed: (2000, 3000, 0, 0)
  13805: [0, 12000],   // 暴击 CrazyEff: (0, 0, 8000, 12000)
  13806: [3000, 0],    // 多重 Trajectory: (2000, 3000, 0, 0)
  13807: [0, 60],      // 幸运 LuckyHit: (0, 0, 40, 60)
  13808: [8000, 0],    // 元素 DebuffProb: (6000, 8000, 0, 0)
}

const selectEnhance = () => {
  if (weaponForm.selectedEnhanceId !== '0') {
    const defaults = enhanceDefaults[weaponForm.selectedEnhanceId] || [3000, 0]
    weaponForm.enhanceValue1 = defaults[0]
    weaponForm.enhanceValue2 = defaults[1]
  }
}

const getEnhanceRowClass = ({ row }) => {
  return weaponForm.selectedEnhanceId === row.id ? 'selected-enhance' : ''
}

// 令牌配置操作
const showAddTokenConfigDialog = () => {
  editingTokenConfig.value = null
  resetTokenConfigForm()
  showTokenConfigDialog.value = true
}

const editTokenConfig = (config) => {
  editingTokenConfig.value = config
  tokenConfigForm.configId = config.configId
  tokenConfigForm.wandSID = config.wandSID
  tokenConfigForm.components = config.components.map(comp => ({ slot: comp[0], compId: comp[1] }))

  // 加载能力数据
  tokenConfigForm.abilities = (config.abilities || []).map(ability => ({
    abilityId: ability[0],
    quality: ability[1],
    value: ability[2]
  }))

  selectedWandForConfig.value = wandTableData.value.find(w => parseInt(w.id) === config.wandSID)
  showTokenConfigDialog.value = true

  console.log('编辑令牌配置:', {
    configId: config.configId,
    wandSID: config.wandSID,
    components: tokenConfigForm.components,
    abilities: tokenConfigForm.abilities
  })
}

const deleteTokenConfig = async (config) => {
  try {
    await ElMessageBox.confirm(`确定要删除配置 ${config.configId} 吗？`, '确认删除', {
      type: 'warning'
    })

    // 立即从列表中移除
    const index = tokenConfigList.value.findIndex(c => c.configId === config.configId)
    if (index !== -1) {
      tokenConfigList.value.splice(index, 1)
    }

    // 立即从seasonContainerData中删除
    if (seasonContainerData.value?.CTP) {
      delete seasonContainerData.value.CTP[config.configId]
    }

    if (seasonContainerData.value?.WA?.[config.wandSID]) {
      delete seasonContainerData.value.WA[config.wandSID]
    }

    // 立即从saveData中删除
    if (saveData.value?.['其他3']?.['SeasonContainerS5']?.['CTP']) {
      delete saveData.value['其他3']['SeasonContainerS5']['CTP'][config.configId]
    }

    // 删除相关的能力数据
    if (saveData.value?.['其他3']?.['SeasonContainerS5']?.['WA']?.[config.wandSID]) {
      delete saveData.value['其他3']['SeasonContainerS5']['WA'][config.wandSID]
    }

    addOperationToQueue('delete', `其他3.SeasonContainerS5.CTP.${config.configId}`, null)
    addOperationToQueue('delete', `其他3.SeasonContainerS5.WA.${config.wandSID}`, null)
    ElMessage.success('令牌配置已删除并加入操作队列')
  } catch {
    // 用户取消
  }
}

const setAsCurrentConfig = (config) => {
  editableTokenData.CRT = config.configId
  updateTokenGlobalConfig()
  ElMessage.success(`已设置配置 ${config.configId} 为当前配置`)
}

const saveTokenConfig = () => {
  if (!selectedWandForConfig.value) {
    ElMessage.error('请选择令牌')
    return
  }

  const wandSID = parseInt(selectedWandForConfig.value.id)

  // 创建配置数据
  const configData = {
    Idx: 1,
    WandSID: wandSID,
    WandComp: tokenConfigForm.components.map(comp => [comp.slot, comp.compId]),
    lstHero: []
  }

  // 立即更新显示数据
  const newConfig = {
    configId: tokenConfigForm.configId,
    wandSID: wandSID,
    components: tokenConfigForm.components.map(comp => [comp.slot, comp.compId]),
    heroes: [],
    abilities: tokenConfigForm.abilities.map(ability => [
      ability.abilityId,
      ability.quality,
      ability.value
    ]),
    rawData: configData
  }

  const operation = editingTokenConfig.value ? 'set' : 'add'
  if (operation === 'add') {
    tokenConfigList.value.push(newConfig)
  } else {
    const index = tokenConfigList.value.findIndex(c => c.configId === tokenConfigForm.configId)
    if (index !== -1) {
      tokenConfigList.value[index] = newConfig
    }
  }

  // 立即更新seasonContainerData
  if (seasonContainerData.value) {
    if (!seasonContainerData.value.CTP) {
      seasonContainerData.value.CTP = {}
    }
    seasonContainerData.value.CTP[tokenConfigForm.configId] = configData

    if (tokenConfigForm.abilities.length > 0) {
      if (!seasonContainerData.value.WA) {
        seasonContainerData.value.WA = {}
      }
      seasonContainerData.value.WA[wandSID] = {
        1: tokenConfigForm.abilities.map(ability => [
          ability.abilityId,
          ability.quality,
          ability.value
        ])
      }
    }
  }

  // 立即更新saveData
  if (saveData.value?.['其他3']?.['SeasonContainerS5']) {
    if (!saveData.value['其他3']['SeasonContainerS5']['CTP']) {
      saveData.value['其他3']['SeasonContainerS5']['CTP'] = {}
    }
    saveData.value['其他3']['SeasonContainerS5']['CTP'][tokenConfigForm.configId] = configData

    // 更新能力数据
    if (tokenConfigForm.abilities.length > 0) {
      if (!saveData.value['其他3']['SeasonContainerS5']['WA']) {
        saveData.value['其他3']['SeasonContainerS5']['WA'] = {}
      }
      saveData.value['其他3']['SeasonContainerS5']['WA'][wandSID] = {
        1: tokenConfigForm.abilities.map(ability => [
          ability.abilityId,
          ability.quality,
          ability.value
        ])
      }
    }
  }

  const operations = []

  // 添加配置数据
  operations.push({
    operation,
    path: `其他3.SeasonContainerS5.CTP.${tokenConfigForm.configId}`,
    value: configData
  })

  // 如果有能力配置，也保存能力数据
  if (tokenConfigForm.abilities.length > 0) {
    const abilityData = {
      1: tokenConfigForm.abilities.map(ability => [
        ability.abilityId,
        ability.quality,
        ability.value
      ])
    }

    operations.push({
      operation: 'set',
      path: `其他3.SeasonContainerS5.WA.${wandSID}`,
      value: abilityData
    })
  }

  addOperationsToQueue(operations)
  showTokenConfigDialog.value = false
  ElMessage.success(`令牌配置已${operation === 'add' ? '添加' : '修改'}并加入操作队列`)
}

const resetTokenConfigForm = () => {
  tokenConfigForm.configId = getNextConfigId()
  tokenConfigForm.wandSID = 1012
  tokenConfigForm.components = []
  tokenConfigForm.abilities = []
  selectedWandForConfig.value = null
}

const resetTokenConfigDialog = () => {
  editingTokenConfig.value = null
  resetTokenConfigForm()
}

const getNextConfigId = () => {
  const usedIds = tokenConfigList.value.map(config => config.configId)
  for (let i = 1; i <= 10; i++) {
    if (!usedIds.includes(i)) {
      return i
    }
  }
  return 1
}

const selectWandForConfig = (wand) => {
  selectedWandForConfig.value = wand
  tokenConfigForm.wandSID = parseInt(wand.id)
}

const clearSelectedWandForConfig = () => {
  selectedWandForConfig.value = null
}

// 魂玉组件选择
const selectComponentForConfig = (comp) => {
  // 自动分配槽位
  const nextSlot = tokenConfigForm.components.length
  tokenConfigForm.components.push({
    slot: nextSlot,
    compId: parseInt(comp.id)
  })
  ElMessage.success(`已添加魂玉组件: ${comp.name}`)
}

const addComponent = () => {
  const nextSlot = tokenConfigForm.components.length
  tokenConfigForm.components.push({ slot: nextSlot, compId: 2027 })
}

const removeComponent = (index) => {
  tokenConfigForm.components.splice(index, 1)
  // 重新分配槽位号
  tokenConfigForm.components.forEach((comp, idx) => {
    comp.slot = idx
  })
}

// 令牌能力选择
const selectAbilityForConfig = (ability) => {
  // 检查是否已存在
  const exists = tokenConfigForm.abilities.some(a => a.abilityId === parseInt(ability.id))
  if (!exists) {
    tokenConfigForm.abilities.push({
      abilityId: parseInt(ability.id),
      quality: 4, // 默认最高品质
      value: 100  // 默认数值
    })
    ElMessage.success(`已添加令牌能力: ${ability.name}`)
  } else {
    ElMessage.warning('该能力已存在')
  }
}

const removeAbility = (index) => {
  tokenConfigForm.abilities.splice(index, 1)
}

const updateTokenGlobalConfig = () => {
  // 立即更新显示数据
  if (seasonContainerData.value) {
    seasonContainerData.value.CRT = editableTokenData.CRT
    seasonContainerData.value.CWS = editableTokenData.CWS
  }

  // 立即更新saveData
  if (saveData.value?.['其他3']?.['SeasonContainerS5']) {
    saveData.value['其他3']['SeasonContainerS5']['CRT'] = editableTokenData.CRT
    saveData.value['其他3']['SeasonContainerS5']['CWS'] = editableTokenData.CWS
  }

  const operations = [
    { operation: 'set', path: '其他3.SeasonContainerS5.CRT', value: editableTokenData.CRT },
    { operation: 'set', path: '其他3.SeasonContainerS5.CWS', value: editableTokenData.CWS }
  ]

  addOperationsToQueue(operations)
  ElMessage.success('令牌全局配置已更新并加入操作队列')
}

// 赛季操作 - 立即更新显示数据
const updateSeasonBasicInfo = () => {
  // 立即更新显示数据
  if (currentSeasonReward.value) {
    currentSeasonReward.value.SG = editableSeasonData.SG
    currentSeasonReward.value.CE = editableSeasonData.CE
    currentSeasonReward.value.RG = editableSeasonData.RG
    currentSeasonReward.value.SGC = editableSeasonData.SG
  }

  const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)

  const operations = [
    { operation: 'set', path: `其他3.SeasonReward.${seasonKey}.SG`, value: editableSeasonData.SG },
    { operation: 'set', path: `其他3.SeasonReward.${seasonKey}.CE`, value: editableSeasonData.CE },
    { operation: 'set', path: `其他3.SeasonReward.${seasonKey}.RG`, value: editableSeasonData.RG },
    { operation: 'set', path: `其他3.SeasonReward.${seasonKey}.SGC`, value: editableSeasonData.SG }
  ]

  addOperationsToQueue(operations)
  ElMessage.success('赛季基础信息已更新并加入操作队列')
}

const setMaxSeasonLevel = () => {
  editableSeasonData.SG = 300
  editableSeasonData.CE = 9999
  editableSeasonData.RG = 300
  updateSeasonBasicInfo()
  ElMessage.success('已设置满级赛季')
}

const unlockAllRewards = () => {
  const rewards = {}

  // 生成奖励ID范围
  for (let i = 1001; i <= 1050; i++) {
    rewards[i] = 1
  }

  // 立即更新显示数据
  if (currentSeasonReward.value) {
    currentSeasonReward.value.RC = { ...currentSeasonReward.value.RC, ...rewards }
  }

  const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)
  addOperationToQueue('set', `其他3.SeasonReward.${seasonKey}.RC`, rewards)
  ElMessage.success('所有奖励已解锁并加入操作队列')
}

const resetSeasonProgress = async () => {
  try {
    await ElMessageBox.confirm('确定要重置当前赛季的所有进度吗？', '确认重置', {
      type: 'warning'
    })

    const resetData = { RC: {}, SG: 0, SGC: 0, CE: 0, RG: 0 }

    // 立即更新显示数据
    currentSeasonReward.value = resetData
    editableSeasonData.SG = 0
    editableSeasonData.CE = 0
    editableSeasonData.RG = 0

    const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)
    addOperationToQueue('set', `其他3.SeasonReward.${seasonKey}`, resetData)
    ElMessage.success('赛季进度已重置并加入操作队列')
  } catch {
    // 用户取消
  }
}

const collectRewardRange = () => {
  const rewards = {}

  for (let i = rewardRangeStart.value; i <= rewardRangeEnd.value; i++) {
    rewards[i] = 1
  }

  // 立即更新显示数据
  if (currentSeasonReward.value) {
    if (!currentSeasonReward.value.RC) {
      currentSeasonReward.value.RC = {}
    }
    Object.assign(currentSeasonReward.value.RC, rewards)
  }

  const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)
  addOperationToQueue('set', `其他3.SeasonReward.${seasonKey}.RC`, {
    ...currentSeasonReward.value?.RC,
    ...rewards
  })
  ElMessage.success(`奖励 ${rewardRangeStart.value}-${rewardRangeEnd.value} 已领取并加入操作队列`)
}

const addRewardRange = () => {
  collectRewardRange()
}

const toggleReward = (rewardId) => {
  const currentStatus = currentSeasonReward.value?.RC?.[rewardId] || 0
  const newStatus = currentStatus === 1 ? 0 : 1

  // 立即更新显示数据
  if (currentSeasonReward.value) {
    if (!currentSeasonReward.value.RC) {
      currentSeasonReward.value.RC = {}
    }

    if (newStatus === 0) {
      delete currentSeasonReward.value.RC[rewardId]
    } else {
      currentSeasonReward.value.RC[rewardId] = 1
    }
  }

  const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)

  if (newStatus === 0) {
    addOperationToQueue('delete', `其他3.SeasonReward.${seasonKey}.RC.${rewardId}`, null)
  } else {
    addOperationToQueue('set', `其他3.SeasonReward.${seasonKey}.RC.${rewardId}`, 1)
  }

  ElMessage.success(`${newStatus === 1 ? '已领取' : '已取消领取'}奖励 ${rewardId}`)
}

// 任务操作
const completeAllTasks = () => {
  const tasks = {}

  for (let i = taskRangeStart.value; i <= taskRangeEnd.value; i++) {
    tasks[i] = taskBaseTime.value + (i - taskRangeStart.value) * 60
  }

  // 立即更新显示数据
  if (currentSeasonTask.value) {
    if (!currentSeasonTask.value.DT) {
      currentSeasonTask.value.DT = {}
    }
    Object.assign(currentSeasonTask.value.DT, tasks)
  }

  const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)
  addOperationToQueue('set', `其他3.SeasonTask.${seasonKey}.DT`, tasks)
  ElMessage.success('所有任务已完成并加入操作队列')
}

const resetAllTasks = async () => {
  try {
    await ElMessageBox.confirm('确定要重置所有任务吗？', '确认重置', {
      type: 'warning'
    })

    const resetData = { UNT: {}, DT: {}, WDT: {}, TI: {}, CT: {} }

    // 立即更新显示数据
    currentSeasonTask.value = resetData

    const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)
    addOperationToQueue('set', `其他3.SeasonTask.${seasonKey}`, resetData)
    ElMessage.success('所有任务已重置并加入操作队列')
  } catch {
    // 用户取消
  }
}

const generateTaskRange = () => {
  const tasks = {}

  for (let i = taskRangeStart.value; i <= taskRangeEnd.value; i++) {
    tasks[i] = taskBaseTime.value + (i - taskRangeStart.value) * 60
  }

  // 立即更新显示数据
  if (currentSeasonTask.value) {
    if (!currentSeasonTask.value.DT) {
      currentSeasonTask.value.DT = {}
    }
    Object.assign(currentSeasonTask.value.DT, tasks)
  }

  const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)
  addOperationToQueue('set', `其他3.SeasonTask.${seasonKey}.DT`, tasks)
  ElMessage.success(`任务 ${taskRangeStart.value}-${taskRangeEnd.value} 已生成并加入操作队列`)
}

const uncompleteTask = (taskId) => {
  // 立即从显示数据中删除
  if (currentSeasonTask.value && currentSeasonTask.value.DT) {
    delete currentSeasonTask.value.DT[taskId]
  }

  const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)
  addOperationToQueue('delete', `其他3.SeasonTask.${seasonKey}.DT.${taskId}`, null)
  ElMessage.success(`任务 ${taskId} 已取消完成并加入操作队列`)
}

const editTaskTime = async (task) => {
  try {
    const { value } = await ElMessageBox.prompt(
      `当前时间戳: ${task.timestamp}\n当前时间: ${formatTimestamp(task.timestamp)}\n\n请输入新的时间戳:`,
      '修改任务完成时间',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        inputValue: task.timestamp.toString(),
        inputType: 'text',
        inputValidator: (val) => {
          const num = parseInt(val)
          return !isNaN(num) && num > 1600000000 ? true : '请输入有效的时间戳'
        }
      }
    )

    const newTimestamp = parseInt(value)

    // 立即更新显示数据
    if (currentSeasonTask.value && currentSeasonTask.value.DT) {
      currentSeasonTask.value.DT[task.taskId] = newTimestamp
    }

    const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)
    addOperationToQueue('set', `其他3.SeasonTask.${seasonKey}.DT.${task.taskId}`, newTimestamp)

    ElMessage.success(`任务 ${task.taskId} 完成时间已修改为 ${formatTimestamp(newTimestamp)}`)
  } catch {
    // 用户取消
  }
}

const createSeasonData = () => {
  const rewardData = { RC: {}, SG: 0, SGC: 0, CE: 0, RG: 0 }
  const taskData = { UNT: {}, DT: {}, WDT: {}, TI: {}, CT: {} }

  // 立即更新显示数据
  currentSeasonReward.value = rewardData
  currentSeasonTask.value = taskData
  editableSeasonData.SG = 0
  editableSeasonData.CE = 0
  editableSeasonData.RG = 0

  const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)
  const operations = [
    { operation: 'add', path: `其他3.SeasonReward.${seasonKey}`, value: rewardData },
    { operation: 'add', path: `其他3.SeasonTask.${seasonKey}`, value: taskData }
  ]

  addOperationsToQueue(operations)
  ElMessage.success(`第${selectedSeason.value}赛季数据已创建并加入操作队列`)
}

const createSeasonTaskData = () => {
  const taskData = { UNT: {}, DT: {}, WDT: {}, TI: {}, CT: {} }

  // 立即更新显示数据
  currentSeasonTask.value = taskData

  const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)
  addOperationToQueue('add', `其他3.SeasonTask.${seasonKey}`, taskData)
  ElMessage.success(`第${selectedSeason.value}赛季任务数据已创建并加入操作队列`)
}

// 切换任务完成状态
const toggleTaskCompletion = (taskId, task) => {
  const isCompleted = isTaskCompleted(taskId)
  const timestamp = Math.floor(Date.now() / 1000)

  if (isCompleted) {
    // 取消完成
    if (currentSeasonTask.value && currentSeasonTask.value.DT) {
      delete currentSeasonTask.value.DT[taskId]
    }

    const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)
    addOperationToQueue('delete', `其他3.SeasonTask.${seasonKey}.DT.${taskId}`, null)
    ElMessage.success(`任务 ${taskId} 已取消完成`)
  } else {
    // 标记为完成
    if (currentSeasonTask.value) {
      if (!currentSeasonTask.value.DT) {
        currentSeasonTask.value.DT = {}
      }
      currentSeasonTask.value.DT[taskId] = timestamp
    }

    const seasonKey = createSeasonKey(selectedSeason.value, uploadForm.accountId)
    addOperationToQueue('set', `其他3.SeasonTask.${seasonKey}.DT.${taskId}`, timestamp)
    ElMessage.success(`任务 ${taskId} 已标记为完成`)
  }
}

// 操作队列管理
const addOperationToQueue = (operation, path, value) => {
  operationQueue.value.push({
    operation,
    path,
    value,
    timestamp: Date.now()
  })
}

const addOperationsToQueue = (operations) => {
  operations.forEach(op => addOperationToQueue(op.operation, op.path, op.value))
}

const removeOperation = (index) => {
  operationQueue.value.splice(index, 1)
}

const clearOperationQueue = () => {
  operationQueue.value = []
  ElMessage.info('操作队列已清空')
}

// 一键秘券档
const unlockprogress = async () => {
  if (!sessionId.value ) {
    return
  }

  try {
    const response = await axios.post(`${API_BASE}/api/unlockprogress`, {
      session_id: sessionId.value
    })

    if (response.data.success) {
      

      ElMessage.success(`一键秘券档成功`)

      await loadArchiveData()
    } else {
      ElMessage.error('一键秘券档失败: ' + response.data.error)
    }
  } catch (error) {
    console.error('一键秘券档错误:', error)
    ElMessage.error('一键秘券档失败: ' + error.message)
  } finally {
   
  }
}

// 一键解锁皮肤
const unlockAllResources = async () => {
  if (!sessionId.value ) {
    return
  }

  try {
    const response = await axios.post(`${API_BASE}/api/unlockAllResources`, {
      session_id: sessionId.value
    })

    if (response.data.success) {
      

      ElMessage.success(`所有资源解锁成功`)

      await loadArchiveData()
    } else {
      ElMessage.error('资源解锁失败: ' + response.data.error)
    }
  } catch (error) {
    console.error('资源解锁错误:', error)
    ElMessage.error('资源解锁失败: ' + error.message)
  } finally {
   
  }
}



// 应用所有操作
const applyAllOperations = async () => {
  if (!sessionId.value || operationQueue.value.length === 0) {
    return
  }

  applying.value = true

  try {
    const response = await axios.post(`${API_BASE}/api/apply_operations`, {
      session_id: sessionId.value,
      operations: operationQueue.value
    })

    if (response.data.success) {
      const successful = response.data.successful_operations
      const total = response.data.total_operations

      ElMessage.success(`成功应用 ${successful}/${total} 个操作`)

      // 检查失败的操作
      const failedOps = response.data.results?.filter(r => !r.success) || []
      if (failedOps.length > 0) {
        console.warn('失败的操作:', failedOps)
        ElMessage.warning(`${failedOps.length} 个操作失败，请检查控制台`)
      }

      // 清空成功的操作
      if (successful === total) {
        operationQueue.value = []
      }

      // 刷新数据
      await loadArchiveData()
    } else {
      ElMessage.error('应用操作失败: ' + response.data.error)
    }
  } catch (error) {
    console.error('应用操作错误:', error)
    ElMessage.error('应用操作失败: ' + error.message)
  } finally {
    applying.value = false
  }
}

// 下载存档
const handleDownload = async () => {
  // 先应用所有操作
  if (operationQueue.value.length > 0) {
    await applyAllOperations()
  }

  downloading.value = true

  try {
    const response = await axios.post(
      `${API_BASE}/api/download`,
      {
        session_id: sessionId.value,
        filename: 'user_modified_core.dat'
      },
      {
        responseType: 'blob'
      }
    )

    // 创建下载链接
    const url = window.URL.createObjectURL(new Blob([response.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', 'user_modified_core.dat')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)

    ElMessage.success('存档下载成功')
  } catch (error) {
    console.error('下载错误:', error)
    ElMessage.error('下载失败: ' + error.message)
  } finally {
    downloading.value = false
  }
}

// 重置数据
const resetData = async () => {
  try {
    await ElMessageBox.confirm('这将清空所有未保存的修改，确定要重新上传吗？', '确认', {
      type: 'warning'
    })

    if (sessionId.value) {
      try {
        await axios.post(`${API_BASE}/api/delete_session`, {
          session_id: sessionId.value
        })
      } catch (error) {
        console.error('删除会话错误:', error)
      }
    }

    sessionId.value = null
    saveData.value = null
    uploadForm.file = null
    uploadForm.accountId = null
    operationQueue.value = []
    activeTab.value = 'basic'
  } catch {
    // 用户取消
  }
}

// 刷新数据
const refreshData = async () => {
  await loadArchiveData()
  ElMessage.success('数据已刷新')
}

// 监听赛季选择变化
watch(selectedSeason, () => {
  loadSeasonData()
})
</script>

<style scoped>
.save-editor-core {
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
}

/* 描述单元格样式 - 允许换行完整显示 */
.desc-cell {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.5;
  padding: 5px 0;
}

.upload-card {
  max-width: 600px;
  margin: 0 auto;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.editor-area {
  width: 100%;
}

.toolbar-card {
  margin-bottom: 20px;
}

.editor-tabs {
  background: white;
  border-radius: 4px;
  padding: 20px;
}

.config-card, .stats-card, .season-info, .quick-actions {
  height: 100%;
}

.time-display {
  font-size: 12px;
  color: #999;
  margin-top: 5px;
}

.enhance-config {
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  padding: 15px;
}

.enhance-values {
  margin-top: 15px;
  padding-top: 15px;
  border-top: 1px solid #eee;
}

.inscription-config, .sealed-inscription-config {
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  padding: 15px;
}

.selected-inscriptions, .selected-sealed-inscriptions {
  margin-bottom: 15px;
  min-height: 40px;
  padding: 10px;
  background-color: #f5f7fa;
  border-radius: 4px;
}

.inscription-tag {
  margin-right: 8px;
  margin-bottom: 8px;
}

.component-config, .ability-config {
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  padding: 15px;
  max-height: 400px;
  overflow-y: auto;
}

.selected-components, .selected-abilities {
  margin-bottom: 15px;
  min-height: 60px;
  padding: 10px;
  background-color: #f5f7fa;
  border-radius: 4px;
}

.component-item, .ability-item {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  padding: 10px;
  background-color: #ffffff;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
}

.component-tag, .ability-name-tag {
  flex-grow: 1;
}

.ability-info {
  flex-grow: 1;
}

.ability-config {
  margin-top: 8px;
}

.config-label {
  font-size: 12px;
  color: #606266;
  margin-bottom: 5px;
}

.reward-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(80px, 1fr));
  gap: 8px;
  margin-top: 15px;
}

.reward-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  cursor: pointer;
  background-color: #f9f9f9;
  transition: all 0.3s;
}

.reward-item:hover {
  background-color: #e6f7ff;
  border-color: #409eff;
}

.reward-item.collected {
  background-color: #e7f5e7;
  border-color: #67c23a;
}

.reward-id {
  font-size: 12px;
  font-weight: bold;
}

.reward-status {
  font-size: 14px;
  margin-top: 2px;
}

.selected-weapon, .selected-wand {
  margin-bottom: 15px;
}

.no-selection {
  color: #999;
  font-style: italic;
}

.no-attr {
  color: #999;
}

:deep(.selected-enhance) {
  background-color: #e6f7ff !important;
}

:deep(.el-table__row:hover) {
  background-color: #f5f7fa;
}

.el-upload {
  width: 100%;
}

.el-upload__tip {
  margin-top: 10px;
  color: #606266;
}

/* 任务浏览器样式 */
.available-tasks-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 15px;
  margin-top: 15px;
  max-height: 400px;
  overflow-y: auto;
}

.task-item {
  border: 1px solid #dcdfe6;
  border-radius: 8px;
  padding: 15px;
  cursor: pointer;
  background-color: #ffffff;
  transition: all 0.3s ease;
  position: relative;
}

.task-item:hover {
  border-color: #409eff;
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.2);
  transform: translateY(-2px);
}

.task-item.completed {
  background-color: #f0f9ff;
  border-color: #67c23a;
}

.task-item.completed:hover {
  border-color: #85ce61;
  box-shadow: 0 2px 8px rgba(103, 194, 58, 0.2);
}

.task-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.task-id {
  font-weight: bold;
  font-size: 14px;
  color: #409eff;
}

.task-description {
  font-size: 14px;
  line-height: 1.5;
  margin-bottom: 8px;
  color: #303133;
}

.task-reward {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #e6a23c;
  margin-bottom: 8px;
}

.task-status {
  font-size: 12px;
  font-weight: bold;
  text-align: right;
}

.task-item.completed .task-status {
  color: #67c23a;
}

.task-item:not(.completed) .task-status {
  color: #909399;
}

/* 任务预览样式 */
.task-preview {
  background-color: #f5f7fa;
  border-radius: 4px;
  padding: 15px;
  max-height: 200px;
  overflow-y: auto;
}

.preview-task-item {
  display: flex;
  margin-bottom: 8px;
  padding: 5px 0;
  border-bottom: 1px solid #e4e7ed;
}

.preview-task-item:last-child {
  border-bottom: none;
  margin-bottom: 0;
}

.preview-task-id {
  font-weight: bold;
  color: #409eff;
  min-width: 60px;
  margin-right: 10px;
}

.preview-task-desc {
  color: #606266;
  flex: 1;
}

.more-tasks {
  text-align: center;
  color: #909399;
  font-style: italic;
  margin-top: 10px;
}
</style>