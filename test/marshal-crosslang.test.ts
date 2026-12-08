import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { marshalDumps } from '../src/core/marshal/writer'
import { marshalLoadsExact } from '../src/core/marshal/reader'
import { PyBytes, PyDict, PyFloat, PyTuple, pyEquals, type PyValue } from '../src/core/marshal/types'

let available = true
try {
  execFileSync('python3', ['--version'], { stdio: 'ignore' })
} catch {
  available = false
}

/** 把 JS 写出的 marshal 交给 CPython 反序列化，再让它自报结构 */
function pythonRepr(bytes: Uint8Array): string {
  return execFileSync(
    'python3',
    ['-c', 'import sys,marshal;d=marshal.loads(sys.stdin.buffer.read());print(repr(d))'],
    { input: Buffer.from(bytes), encoding: 'utf-8' },
  ).trim()
}

describe.runIf(available)('JS 写的 marshal，CPython 读得出来', () => {
  const cases: Array<[string, PyValue, string]> = [
    ['小整数', 42, '42'],
    ['负整数', -2147483648, '-2147483648'],
    ['超 int32 的整数', 1597971268281, '1597971268281'],
    ['大整数走 BigInt', 12345678901234567890123456789n, '12345678901234567890123456789'],
    ['浮点', new PyFloat(1.0), '1.0'],
    ['非整浮点', new PyFloat(0.5), '0.5'],
    ['布尔与 None', new PyTuple([true, false, null]), '(True, False, None)'],
    ['ASCII 字符串', 'WeaponStore', "'WeaponStore'"],
    ['中文字符串', '基础', "'基础'"],
    ['长字符串走 ASCII 而不是 SHORT_ASCII', 'x'.repeat(300), `'${'x'.repeat(300)}'`],
    ['bytes', new PyBytes(new Uint8Array([0, 1, 255, 128])), "b'\\x00\\x01\\xff\\x80'"],
    ['list', [1, 2, 3], '[1, 2, 3]'],
    ['嵌套元组', new PyTuple([new PyTuple([1, 2]), 'a']), "((1, 2), 'a')"],
    [
      '元组键的 dict（赛季数据就是这个形状）',
      new PyDict([[new PyTuple([6, 886393608]), new PyDict([['SG', 65000]])]]),
      "{(6, 886393608): {'SG': 65000}}",
    ],
    ['空容器', new PyTuple([new PyDict(), [], new PyTuple([])]), '({}, [], ())'],
  ]

  for (const [name, value, expected] of cases) {
    it(name, () => {
      const bytes = marshalDumps(value, 4)
      expect(pythonRepr(bytes)).toBe(expected)
      // JS 自己也要能读回来
      expect(pyEquals(marshalLoadsExact(bytes), value)).toBe(true)
    })
  }

  it('引用表：重复字符串复用同一个引用，CPython 读出来仍然相等', () => {
    const d = new PyDict([
      ['a', new PyDict([['SID', 1], ['Com', 2]])],
      ['b', new PyDict([['SID', 3], ['Com', 4]])],
      ['c', new PyDict([['SID', 5], ['Com', 6]])],
    ])
    const bytes = marshalDumps(d, 4)
    expect(pythonRepr(bytes)).toBe(
      "{'a': {'SID': 1, 'Com': 2}, 'b': {'SID': 3, 'Com': 4}, 'c': {'SID': 5, 'Com': 6}}",
    )
    // 复用生效：整体比"每个 key 都完整写一遍"要短
    const naive = marshalDumps(d, 2)
    expect(bytes.length).toBeLessThan(naive.length)
  })

  it('CPython 写的 marshal，JS 读得出来（反向）', () => {
    const py = execFileSync(
      'python3',
      [
        '-c',
        'import sys,marshal;sys.stdout.buffer.write(marshal.dumps('
          + '{"基础":{"WeaponStore":{5:{"SID":1701,"Com":{}}},"n":-1,"big":1597971268281,'
          + '"f":1.5,"b":b"\\x00\\xff","t":(1,2),"l":[1,[2,[3]]],"none":None,"T":True},'
          + '(6,886393608):{"SG":65000}}, 4))',
      ],
      { encoding: 'buffer' },
    )
    const v = marshalLoadsExact(new Uint8Array(py)) as PyDict
    expect(v.getPath(['基础', 'WeaponStore', 5, 'SID'])).toBe(1701)
    expect(v.getPath(['基础', 'big'])).toBe(1597971268281)
    expect((v.getPath(['基础', 'f']) as PyFloat).value).toBe(1.5)
    expect((v.getPath(['基础', 'b']) as PyBytes).toHex()).toBe('00ff')
    expect((v.get(new PyTuple([6, 886393608])) as PyDict).get('SG')).toBe(65000)
  })
})
