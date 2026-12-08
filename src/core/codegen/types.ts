export interface ScriptBlock {
  /** 步骤标题，多步脚本用 */
  title: string
  /** 可执行的 Python 代码 */
  code: string
  /** 执行提示 */
  note?: string
}

export interface GeneratedScript {
  blocks: ScriptBlock[]
  /** 建议的文件名（不含扩展名） */
  fileName: string
  /** 用到的 Utils 方法，用于在 UI 上提示依赖 */
  usedApis: string[]
  /** 校验发现的问题；有 error 就不该让用户复制 */
  issues: Array<{ level: 'error' | 'warn'; message: string }>
}

export const SCRIPT_HEADER = [
  '枪火重生 GM 脚本（Python）',
  '',
  '把 Utils.py 放进 <游戏目录>\\Scripts\\；每个代码块都会自行执行 from Utils import Utils。',
  '不需要预先执行 Utils.py，也不依赖前一次脚本留下的 globals。',
]
