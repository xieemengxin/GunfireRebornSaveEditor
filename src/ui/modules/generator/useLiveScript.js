import { watchEffect } from 'vue'

/** 配置一变就重新生成脚本，不用点"生成代码"按钮 */
export function useLiveScript(emit, build) {
  watchEffect(() => {
    try {
      emit('script', build())
    } catch (e) {
      emit('script', {
        blocks: [],
        fileName: 'error',
        usedApis: [],
        issues: [{ level: 'error', message: `生成失败：${e.message || e}` }],
      })
    }
  })
}
