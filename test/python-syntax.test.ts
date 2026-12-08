import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import {
  emitAttribute, emitBenediction, emitDice, emitNpc, emitRelic, emitS7,
  emitSpawn, emitTalent, emitTools, emitWand, emitWeapon,
} from '../src/core/codegen/emitters'

/**
 * 生成的东西必须是真能跑的 Python，不是"看着像"。
 * 这里把每一段丢给 CPython 的 compile() 过一遍语法。
 */
function pythonCompiles(code: string): { ok: boolean; err: string } {
  try {
    execFileSync('python3', ['-c', 'import sys; compile(sys.stdin.read(), "<gm>", "exec")'], {
      input: code,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    return { ok: true, err: '' }
  } catch (e: any) {
    return { ok: false, err: String(e.stderr || e.message) }
  }
}

/**
 * Run one copied block in a fresh globals dictionary.  The harmless in-memory
 * Utils module models the Scripts importer: the block still has to import the
 * class for itself instead of relying on a Utils name left by an earlier run.
 */
function pythonExecutesWithUtilsFixture(code: string): { ok: boolean; err: string } {
  const fixture = String.raw`
import sys
import types

class _Dummy(object):
    def __getattr__(self, _name):
        return self
    def __call__(self, *_args, **_kwargs):
        return self

_dummy = _Dummy()

def _fake(*_args, **_kwargs):
    return _dummy

class _UtilsMeta(type):
    def __getattr__(cls, _name):
        return _fake

class _FixtureUtils(object, metaclass=_UtilsMeta):
    pass

module = types.ModuleType('Utils')
module.Utils = _FixtureUtils
sys.modules['Utils'] = module

scope = {'__builtins__': __builtins__}
assert 'Utils' not in scope
source = sys.stdin.read()
exec(compile(source, '<gm>', 'exec'), scope, scope)
`
  try {
    execFileSync('python3', ['-c', fixture], {
      input: code,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    return { ok: true, err: '' }
  } catch (e: any) {
    return { ok: false, err: String(e.stderr || e.message) }
  }
}

let available = true
try {
  execFileSync('python3', ['--version'], { stdio: 'ignore' })
} catch {
  available = false
}

const HERO = 268437481
const SAMPLES = () => [
  ['武器', emitWeapon({
    heroId: HERO, weaponSID: 1402, weaponName: '和风', grade: 10, maxInscription: 6,
    inscriptions: [{ id: 13051, name: 'A' }, { id: 4820, name: 'B' }, { id: 4849, name: 'C' }],
    enhanceMode: 'fixed',
    enhance: {
      id: 13804, name: '神速',
      entries: [{ attr: 'AttSpeed', mul: 3000, add: 0, range: [2000, 3000, 0, 0] }],
    },
  })],
  ['武器·不要强化', emitWeapon({
    heroId: HERO, weaponSID: 1402, weaponName: '和风', grade: 10, maxInscription: 6,
    inscriptions: [], enhanceMode: 'none', enhance: null,
  })],
  ['武器·随机强化', emitWeapon({
    heroId: HERO, weaponSID: 1402, weaponName: '和风', grade: 10, maxInscription: 6,
    inscriptions: [], enhanceMode: 'random', enhance: null,
  })],
  ['天赋', emitTalent({
    heroId: HERO,
    talents: [
      { id: 1301, name: "带'单引号的名字", level: 3, maxLevel: 3 },
      { id: 1302, name: 'B', level: 1, maxLevel: 1 },
      { id: 1303, name: 'C', level: 3, maxLevel: 3 },
    ],
  })],
  ['秘券', emitRelic({
    heroId: HERO,
    relics: [{ id: 2001, name: '秘券\\反斜杠', level: 2, maxLevel: 2 }],
  })],
  ['灵佑', emitBenediction({
    heroId: HERO, items: [{ id: 3001, name: 'B', level: 1, maxLevel: 1 }],
  })],
  ['令牌', emitWand({
    heroId: HERO,
    compMax: 99,
    wand: { id: 1005, name: '护盾法杖', level: 3, levels: [1, 2, 3] },
    comps: [{ id: 2033, name: '增幅玉', level: 3, count: 99, levels: [1, 2, 3] }],
    abilities: [
      { id: 51251, name: '法杖冷却', quality: 4, floating: 200,
        allowedQualities: [1, 2, 3, 4], floatingOptions: [180, 190, 200], fixedValue: false },
      { id: 51252, name: '词条增幅', quality: 3, floating: 160,
        allowedQualities: [1, 2, 3, 4], floatingOptions: [120, 130, 140, 150, 160], fixedValue: false },
    ],
  })],
  ['骰子', emitDice({
    heroId: HERO,
    dice: [{ id: 1001, name: '重掷', quality: 3, qualities: [1, 2, 3] }],
    anchorPoints: 6, energy: 9999, pointBounds: [1, 18],
  })],
  ['S7', emitS7({
    heroId: HERO,
    modules: [{ id: 2011, name: '武器暴击-精准爆破', quality: 1, startPoint: 10,
                qualities: [1], pointMax: 12, defaultPoint: 0 }],
    crystals: [{ id: 1001, name: '素材水晶', totalPoint: 8,
                 canChoosePoint: [1, 2, 3, 4, 5, 6, 7, 8], maxPoint: 16,
                 breakLimit: true, targetMaxPoint: 999 }],
  })],
  ['属性', emitAttribute({
    heroId: HERO,
    hero: [
      { attr: 'Att', label: '攻击力', mul: 90000, add: 0, limit: [100, 100000000] },
      { attr: 'HPMax', label: '生命上限', mul: 90000, add: 0, limit: null },
    ],
    weapon: [{ attr: 'CrazyEff', label: '暴击倍率', mul: 10000, add: 0, limit: [10000, 9999999] }],
  })],
  ['NPC', emitNpc({
    heroId: HERO,
    npcs: [{ id: 5001, name: '宝箱', autoAction: true, count: 3 }, { id: 5002, name: '商店', autoAction: false, count: 1 }],
  })],
  ['刷怪', emitSpawn({
    heroId: HERO, clearFirst: true, clearOnly: false, killSid: 0,
    useAi: false,
    ai: { level: 2, method: 0, aggressive: false, override: {}, levelLabels: {}, timeParams: [] },
    monsters: [
      { id: 20011, name: "木灵'带引号", battlefield: '3001', classifyName: '小型近战',
        kind: '普通', count: 8, grade: 2, radius: 6, aiLevel: null },
      { id: 20021, name: '飞蛾', battlefield: '3001', classifyName: '飞行',
        kind: '精英', count: 2, grade: 0, radius: 8, aiLevel: null },
    ],
  })],
  ['清场', emitSpawn({
    heroId: HERO, clearFirst: false, clearOnly: true, killSid: 20011,
      useAi: false,
          ai: { level: 2, method: 0, aggressive: false, override: {}, levelLabels: {}, timeParams: [] }, monsters: [],
  })],
  ['工具', emitTools({
    heroId: HERO, relife: true, gsCash: 100000, warCash: 50000,
    relicRollNum: 10, warNum: 4, round: 3, cycle: 5, roundMax: 3, cycleMax: 10,
    cycleByRound: { 1: 0, 2: 0, 3: 10 },
  })],
] as const

describe.runIf(available)('生成的 Python 能通过 CPython 语法检查', () => {
  for (const [name] of SAMPLES()) {
    it(name, () => {
      const script = SAMPLES().find(([n]) => n === name)![1]
      expect(script.blocks.length).toBeGreaterThan(0)
      for (const b of script.blocks) {
        const r = pythonCompiles(b.code)
        expect(r.ok, `${name} / ${b.title} 语法错误：\n${r.err}\n----\n${b.code}`).toBe(true)
      }
    })
  }

  it('名字里的引号和反斜杠被正确转义', () => {
    const s = emitRelic({
      heroId: HERO,
      relics: [{ id: 1, name: "it's a \\ test", level: 1, maxLevel: 1 }],
    })
    expect(pythonCompiles(s.blocks[0].code).ok).toBe(true)
  })

  it('武器脚本里的 for 循环缩进是对的', () => {
    const s = SAMPLES().find(([n]) => n === '武器')![1]
    const code = s.blocks[0].code
    expect(code).toContain('for iEnhanceSID in list(m_Enhance):')
    expect(code).toContain('    oEnhanceCom._ApplyEnhance(iEnhanceSID)')
    expect(pythonCompiles(code).ok).toBe(true)
  })
})

describe.runIf(available)('生成的每个代码块都能独立执行', () => {
  for (const [name] of SAMPLES()) {
    it(name, () => {
      const script = SAMPLES().find(([n]) => n === name)![1]
      for (const b of script.blocks) {
        const r = pythonExecutesWithUtilsFixture(b.code)
        expect(r.ok, `${name} / ${b.title} 不能在干净 globals 中独立执行：\n${r.err}\n----\n${b.code}`).toBe(true)
      }
    })
  }
})
