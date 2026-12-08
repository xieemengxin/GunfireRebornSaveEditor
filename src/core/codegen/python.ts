/** 生成 Python 字面量的小工具。生成的脚本要能直接贴进 GM 编辑器执行。 */

export function pyStr(s: string): string {
  const esc = s
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
  return `'${esc}'`
}

export function pyNum(n: number): string {
  return Number.isInteger(n) ? String(n) : String(n)
}

export function pyBool(b: boolean): string {
  return b ? 'True' : 'False'
}

export function pyList(items: string[]): string {
  if (items.length === 0) return '[]'
  const oneLine = `[${items.join(', ')}]`
  if (oneLine.length <= 88) return oneLine
  return `[\n    ${items.join(',\n    ')},\n]`
}

export function pyTuple(items: string[]): string {
  if (items.length === 0) return '()'
  if (items.length === 1) return `(${items[0]},)`
  return `(${items.join(', ')})`
}

export function pyDict(entries: Array<[string, string]>): string {
  if (entries.length === 0) return '{}'
  const parts = entries.map(([k, v]) => `${k}: ${v}`)
  const oneLine = `{${parts.join(', ')}}`
  if (oneLine.length <= 88) return oneLine
  return `{\n    ${parts.join(',\n    ')},\n}`
}

/** 把一段说明变成 Python 注释块 */
export function pyComment(lines: string[]): string {
  return lines
    .flatMap((l) => l.split('\n'))
    .map((l) => (l.trim() ? `# ${l}` : '#'))
    .join('\n')
}

/** 对齐尾部注释，让生成的代码看起来是人写的 */
export function alignTrailingComments(code: string): string {
  const lines = code.split('\n')
  const idx: number[] = []
  let max = 0
  lines.forEach((l, i) => {
    const m = l.match(/^([^#'"]*\S)\s+#\s(.*)$/)
    if (m && !l.trimStart().startsWith('#')) {
      idx.push(i)
      max = Math.max(max, m[1].length)
    }
  })
  if (!idx.length) return code
  const col = max + 2
  for (const i of idx) {
    const m = lines[i].match(/^([^#'"]*\S)\s+#\s(.*)$/)!
    lines[i] = m[1].padEnd(col) + '# ' + m[2]
  }
  return lines.join('\n')
}
