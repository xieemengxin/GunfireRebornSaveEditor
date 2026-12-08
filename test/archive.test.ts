import { describe, expect, it } from 'vitest'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { decodeArchive, encodeArchive } from '../src/core/save/archive'
import { PyDict, PyTuple, pyEquals, pyTypeName, type PyValue } from '../src/core/marshal/types'
import { marshalDumps } from '../src/core/marshal/writer'
import { marshalLoadsExact } from '../src/core/marshal/reader'

const SAMPLE = resolve(__dirname, 'golden/user_1.dat')
const hasSample = existsSync(SAMPLE)
const load = () => new Uint8Array(readFileSync(SAMPLE))

describe.runIf(hasSample)('真实存档 user_1.dat', () => {
  it('解码：结构、accountId、DES 字段特征码全部正确', async () => {
    const a = await decodeArchive(load())
    expect(a.accountId).toBe('886393608')
    expect(a.originalCrc).toBe(0x7c16)
    expect(a.marshalLength).toBe(561894)
    expect(a.root.keys()).toEqual([
      '活动', '基础', '其他1', '其他2', '其他3', '英雄', '任务', '战绩', '图鉴',
    ])
    // 三个 DES 字段全部解开且特征码通过
    expect(a.desFields.map((f) => f.name).sort()).toEqual(['SeasonReward', 'SeasonTask', 'WeaponStore'])
    for (const f of a.desFields) {
      expect(f.error, `${f.name} 解密失败: ${f.error}`).toBeUndefined()
      expect(f.signatureValid, `${f.name} 特征码校验失败`).toBe(true)
    }
  })

  it('解码：元组键是一等公民，不再靠字符串猜', async () => {
    const a = await decodeArchive(load())
    const task = a.root.getPath(['其他3', 'SeasonTask']) as PyDict
    expect(task).toBeInstanceOf(PyDict)
    const keys = task.keys()
    expect(keys).toHaveLength(6)
    expect(keys[0]).toBeInstanceOf(PyTuple)
    expect((keys[0] as PyTuple).items).toEqual([1, 886393608])
    // 直接用元组取值
    const s3 = task.get(new PyTuple([3, 886393608])) as PyDict
    expect(s3).toBeInstanceOf(PyDict)
    expect(s3.keys().sort()).toEqual(['CT', 'DT', 'TI', 'UNT', 'WDT'])
  })

  it('解码：各赛季奖励的字段集确实不同（现有 UI 无条件绑 SG/CE/RG 的根因）', async () => {
    const a = await decodeArchive(load())
    const reward = a.root.getPath(['其他3', 'SeasonReward']) as PyDict
    const shape = (s: number) =>
      ((reward.get(new PyTuple([s, 886393608])) as PyDict).keys() as string[]).sort().join(',')
    expect(shape(1)).toBe('CE,RC,SG')
    expect(shape(2)).toBe('CE,RC,SG')
    expect(shape(3)).toBe('CE,RC,RG,SG,SGC')
    expect(shape(6)).toBe('CE,RC,RG,SG,SGC,SSG')
  })

  it('往返：encode -> decode 后对象树与原树深度相等', async () => {
    const a = await decodeArchive(load())
    const enc = await encodeArchive(a)
    const b = await decodeArchive(enc.bytes)
    expect(pyEquals(a.root, b.root)).toBe(true)
    expect(b.accountId).toBe(a.accountId)
    for (const f of b.desFields) {
      expect(f.error).toBeUndefined()
      expect(f.signatureValid).toBe(true)
    }
  })

  it('往返：重编码体积与原档接近（marshal v4 + 引用表生效）', async () => {
    const a = await decodeArchive(load())
    const enc = await encodeArchive(a)
    const ratio = enc.marshalLength / a.marshalLength
    // marshal v2 会 +26%；这里应该贴着原档
    expect(ratio).toBeLessThan(1.1)
    console.log(
      `  marshal 体积 ${a.marshalLength} -> ${enc.marshalLength} (${((ratio - 1) * 100).toFixed(2)}%)，` +
        `文件 ${a.originalBytes.length} -> ${enc.bytes.length}`,
    )
  })

  it('编辑后重新编码，改动确实落盘', async () => {
    const a = await decodeArchive(load())
    const base = a.root.get('基础') as PyDict
    base.set('Name', '测试改名')
    const huodong = a.root.get('活动') as PyDict
    huodong.set('Cash', 999999)
    const reward = a.root.getPath(['其他3', 'SeasonReward']) as PyDict
    ;(reward.get(new PyTuple([6, 886393608])) as PyDict).set('SG', 999)

    const enc = await encodeArchive(a)
    const b = await decodeArchive(enc.bytes)
    expect((b.root.get('基础') as PyDict).get('Name')).toBe('测试改名')
    expect((b.root.get('活动') as PyDict).get('Cash')).toBe(999999)
    expect(
      ((b.root.getPath(['其他3', 'SeasonReward']) as PyDict).get(new PyTuple([6, 886393608])) as PyDict).get('SG'),
    ).toBe(999)
  })

  it('encode 之后内存里的树仍然是明文（DES 字段没被留成密文）', async () => {
    const a = await decodeArchive(load())
    await encodeArchive(a)
    expect(pyTypeName(a.root.getPath(['基础', 'WeaponStore']) as PyValue)).toBe('dict')
    expect(pyTypeName(a.root.getPath(['其他3', 'SeasonTask']) as PyValue)).toBe('dict')
  })

  it('产出跨语言校验用的文件，交给 Python 参考实现比对', async () => {
    const a = await decodeArchive(load())
    const enc = await encodeArchive(a)
    writeFileSync(resolve(__dirname, 'golden/js_reencoded.dat'), enc.bytes)
    expect(enc.bytes.length).toBeGreaterThan(0)
  })
})

describe('marshal 编解码器', () => {
  const roundTrip = (v: PyValue) => marshalLoadsExact(marshalDumps(v, 4))

  it('标量类型不丢失', () => {
    expect(roundTrip(null)).toBe(null)
    expect(roundTrip(true)).toBe(true)
    expect(roundTrip(false)).toBe(false)
    expect(roundTrip(0)).toBe(0)
    expect(roundTrip(-1)).toBe(-1)
    expect(roundTrip(2147483647)).toBe(2147483647)
    expect(roundTrip(-2147483648)).toBe(-2147483648)
    expect(roundTrip(2147483648)).toBe(2147483648)
    expect(roundTrip(1597971268281)).toBe(1597971268281)
    expect(roundTrip(-1597971268281)).toBe(-1597971268281)
    expect(roundTrip(12345678901234567890123456789n)).toBe(12345678901234567890123456789n)
    expect(roundTrip('')).toBe('')
    expect(roundTrip('ascii')).toBe('ascii')
    expect(roundTrip('中文字段名')).toBe('中文字段名')
    expect(roundTrip('x'.repeat(300))).toBe('x'.repeat(300))
  })

  it('容器与元组键', () => {
    const d = new PyDict([
      ['a', [1, 2, 3]],
      [42, new PyTuple([1, 2])],
      [new PyTuple([5, 886393608]), new PyDict([['SG', 300]])],
    ])
    const r = roundTrip(d) as PyDict
    expect(pyEquals(d, r)).toBe(true)
    expect(r.get(new PyTuple([5, 886393608]))).toBeInstanceOf(PyDict)
    expect(pyTypeName(r.get(42) as PyValue)).toBe('tuple')
    expect(pyTypeName(r.get('a') as PyValue)).toBe('list')
  })

  it('相等但独立的 dict 不会被引用表别名成同一个对象', () => {
    const inner1 = new PyDict([['k', 1]])
    const inner2 = new PyDict([['k', 1]])
    const r = roundTrip(new PyDict([['a', inner1], ['b', inner2]])) as PyDict
    const a = r.get('a') as PyDict
    const b = r.get('b') as PyDict
    expect(a).not.toBe(b)
    a.set('k', 2)
    expect(b.get('k')).toBe(1)
  })
})
