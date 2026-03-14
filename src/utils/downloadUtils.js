import { ElMessageBox, ElMessage } from 'element-plus'

/**
 * 下载Lua文件
 * @param {string} content - Lua代码内容
 * @param {string} defaultFileName - 默认文件名
 */
export const downloadLuaFile = async (content, defaultFileName = 'script.lua') => {
  try {
    // 弹出输入框让用户自定义文件名
    const { value: fileName } = await ElMessageBox.prompt(
      '请输入文件名（不需要输入.lua后缀）',
      '下载Lua文件',
      {
        confirmButtonText: '下载',
        cancelButtonText: '取消',
        inputValue: defaultFileName.replace('.lua', ''),
        inputPattern: /^[^<>:"/\\|?*\x00-\x1f]+$/,
        inputErrorMessage: '文件名不能包含特殊字符'
      }
    )
    
    if (!fileName) {
      ElMessage.warning('文件名不能为空')
      return
    }
    
    // 确保文件名以.lua结尾
    const finalFileName = fileName.endsWith('.lua') ? fileName : `${fileName}.lua`
    
    // 创建Blob对象
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    
    // 创建下载链接
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = finalFileName
    
    // 触发下载
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    
    // 清理URL对象
    URL.revokeObjectURL(url)
    
    ElMessage.success(`文件 ${finalFileName} 下载成功`)
  } catch (error) {
    if (error !== 'cancel') {
      console.error('下载失败:', error)
      ElMessage.error('下载失败，请重试')
    }
  }
}

/**
 * 复制代码到剪贴板（兼容非安全上下文）
 * @param {string} code - 要复制的代码
 * @param {string} successMessage - 成功消息
 */
export const copyCode = async (code, successMessage = '代码已复制到剪贴板') => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(code)
    } else {
      // fallback: 使用 textarea + execCommand 兼容非安全上下文
      const textarea = document.createElement('textarea')
      textarea.value = code
      textarea.style.position = 'fixed'
      textarea.style.left = '-9999px'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    ElMessage.success(successMessage)
  } catch (err) {
    console.error('复制失败:', err)
    ElMessage.error('复制失败，请手动复制')
  }
}

/**
 * 复制代码或下载文件的组合操作
 * @param {string} code - 代码内容
 * @param {string} fileName - 默认文件名
 * @param {string} copyMessage - 复制成功消息
 */
export const copyOrDownload = async (code, fileName = 'script.lua', copyMessage = '代码已复制到剪贴板') => {
  try {
    const { value: action } = await ElMessageBox.confirm(
      '请选择操作方式',
      '代码操作',
      {
        confirmButtonText: '下载文件',
        cancelButtonText: '复制代码',
        distinguishCancelAndClose: true,
        type: 'info'
      }
    )
    
    // 用户选择下载
    await downloadLuaFile(code, fileName)
  } catch (action) {
    if (action === 'cancel') {
      // 用户选择复制
      await copyCode(code, copyMessage)
    }
    // 如果是close，则什么都不做
  }
}