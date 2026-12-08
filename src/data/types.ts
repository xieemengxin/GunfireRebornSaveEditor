export interface Entry {
  id: number
  idText: string
  name: string
  desc: string
  [k: string]: any
}

export interface HeroEntry extends Entry {
  career: string
  iconID?: number
}

export interface SeasonEntry {
  /** 赛季号，存档里元组键的第一位 */
  season: number
  /** SeasonData.json 的键（1000 + 赛季号） */
  dataId: number
  name: string
  desc: string
  maxLevel: number
  heroIds: number[]
}

export interface TaskEntry extends Entry {
  season: number
  difficulty: number
  trip: number
  award: Record<string, any>
  serialNumber: number
}
