import { expect, mock, test } from 'claude-code/testing'
import type { Register } from 'claude-code'
import { ARRIVE, CATALOG, KIND_IDS, KINDS, TIERS, advance, arrive, brake, passX, bodyOf, distance, fmtDist, idleSvg, normalize, pickSeed, reset, rng, setLang, travelSvg } from './register'

const BAND = (isWorking: boolean) => ({
  component: 'AbovePrompt' as const,
  props: {
    hasSurvey: false, isCollapsed: false, isWorking, maxRows: 40, bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 39, totalRows: 0 }, view: {},
  },
})
const host = (on: Parameters<Register>[0]) => {
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1000 }))
  on('ui.toast', () => ({ value: undefined }))
}

test('catálogo: todo tipo aparece, nomes únicos e desenho sem NaN', async () => {
  const kinds = new Set<string>()
  for (let i = 0; i < CATALOG.length; i++) {
    const b = bodyOf(i)
    kinds.add(b.kind)
    const out = travelSvg(b, 18, [i % 150, 0, 0]) + idleSvg(b)
    expect(out.includes('NaN') || out.includes('undefined')).toBe(false)
  }
  expect(kinds.size).toBe(KIND_IDS.length)
  expect(new Set(CATALOG.map(e => e.name)).size).toBe(CATALOG.length)
  expect(bodyOf(CATALOG.length + 3).name).toBe(bodyOf(3).name)
})

const at = (name: string) => CATALOG.findIndex(e => e.name === name)

test('todo objeto tem posição, raridade e texto limpo', async () => {
  expect(CATALOG.length > 1000).toBe(true)
  expect(CATALOG.filter(e => !e.p || e.p.some(v => !Number.isFinite(v)) || !(e.r >= 0 && e.r <= 3)).map(e => e.name)).toEqual([])
  expect(CATALOG.filter(e => /NaN|undefined|null/.test(e.info.join() + e.fact + e.at)).map(e => e.name)).toEqual([])
})

test('distâncias batem com a astronomia', async () => {
  const d = (a: string, b: string) => distance(CATALOG[at(a)]!.p, CATALOG[at(b)]!.p)
  expect(Math.abs(d('Sol', 'Proxima Centauri') - 4.24) < 0.1).toBe(true)
  expect(Math.abs(d('Sol', 'Sirius') - 8.6) < 0.1).toBe(true)
  expect(d('Proxima Centauri', 'Proxima Centauri b') < 0.1).toBe(true)
  expect(fmtDist(d('Terra', 'Lua'))).toMatch(/km$/)
})

test('raridade: lendário é o mais difícil e há garantia depois de muitas paradas', async () => {
  const q = rng(1)
  const count = [0, 0, 0, 0]
  for (let i = 0; i < 5000; i++) count[bodyOf(pickSeed(new Set(), 0, [], q)).rarity]! += 1
  expect(count[0]! > count[1]! && count[1]! > count[2]! && count[2]! > count[3]! && count[3]! > 0).toBe(true)
  for (let i = 0; i < 200; i++) expect(bodyOf(pickSeed(new Set(), 12, [], q)).rarity >= 2).toBe(true)
  expect(TIERS.every(t => t.length > 0)).toBe(true)
})

test('parada soma a distância real e converte o salvamento antigo', async () => {
  const s = normalize(null)
  const a = arrive(s, at('Sirius'))
  expect(a.isNew).toBe(true)
  expect(Math.abs(s.leg - 8.6) < 0.1).toBe(true)
  arrive(s, at('Sol'))
  expect(Math.abs(s.ly - 17.2) < 0.2).toBe(true)
  expect(arrive(s, at('Sol')).isNew).toBe(false)
  expect(s.leg).toBe(0)
  expect(s.log[0]).toBe(`${KINDS.estrela.icon} Sol`)
  expect(normalize({ v: 1, ly: 99, here: 5, seen: [5, 5, 99999] })).toMatchObject({ v: 2, ly: 0, here: 'Júpiter', seen: ['Júpiter'] })
})

test('parado mostra detalhes; minimizar recolhe', async ($, on) => {
  const b = bodyOf(7)
  mock.store(on, { save: { v: 1, ly: 10, stops: 1, here: 7, log: [], seen: [7], min: false } })
  host(on)
  await $.session.start({ cwd: '/tmp', surface: 'vscode', isInteractive: true })
  let ui = await $.ui.mount({ plugin: 'space-pixel', surface: 'vscode', ...BAND(false) })
  expect(await ui.find({ type: 'Svg' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: new RegExp(b.name) })).toBeDefined()
  await ui.press({ key: 'min' })
  ui = await $.ui.mount({ plugin: 'space-pixel', surface: 'vscode', ...BAND(false) })
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /Estacionado em/ })).toBeDefined()
})

test('trabalhando mostra a viagem', async ($, on) => {
  mock.store(on, {})
  host(on)
  await $.session.start({ cwd: '/tmp', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ plugin: 'space-pixel', surface: 'desktop', ...BAND(true) })
  expect(await ui.find({ type: 'Svg' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Travelling/ })).toBeDefined()
})

test('famosos são comuns, lendários são os exóticos e as frases variam', async () => {
  const rar = (n: string) => CATALOG[at(n)]!.r
  expect(['Terra', 'Sol', 'Júpiter', 'Saturno', 'Andrômeda', 'Via Láctea', 'Sagitário A*', 'M87*', 'Sirius', 'Betelgeuse', 'Nebulosa de Órion'].filter(n => rar(n) !== 0)).toEqual([])
  expect(['ʻOumuamua', 'Gaia BH1', 'Estrela de Tabby'].filter(n => rar(n) !== 3)).toEqual([])
  expect(['Psyche', 'Kleopatra'].filter(n => at(n) >= 0)).toEqual([])
  const uses = new Map<string, number>()
  for (const e of CATALOG) uses.set(e.fact, (uses.get(e.fact) ?? 0) + 1)
  expect([...uses].filter(([, n]) => n > CATALOG.length * 0.03)).toEqual([])
})

test('astronauta só sai quando a nave para num corpo', () => {
  expect(idleSvg(bodyOf(0))).toContain('class="exit"')
  expect(idleSvg(null)).not.toContain('class="exit"')
})

test('astronauta embarca antes da partida', () => {
  expect(travelSvg(bodyOf(1), 18, [0, 0, 0], bodyOf(0))).toContain('1 reverse both')
  expect(travelSvg(bodyOf(1), 18)).not.toContain('class="exit"')
})

test('cenas emendam: estrelas e corpo seguem de onde estavam', () => {
  // parado no embarque: nada anda
  expect(advance([10, 20, 30], 1, true)).toEqual([10, 20, 30])
  // freada de ARRIVE segundos percorre metade do que percorreria em velocidade cheia
  const cruise = advance([0, 0, 0], ARRIVE / 2, false)
  expect(brake([0, 0, 0])).toEqual(cruise)
  expect(passX(bodyOf(0), 0)).toBeGreaterThan(passX(bodyOf(0), 2))
  const out = idleSvg(bodyOf(0), { x: 130, y: 20, v: 30 })
  expect(out).toContain('translate(30.00px,2px)')
  expect(out).not.toContain('NaN')
})

test('fim do turno: a chegada começa de onde o corpo estava', async ($, on) => {
  let now = 1000
  mock.store(on, {})
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.now', () => ({ value: now }))
  on('ui.toast', () => ({ value: undefined }))
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/tmp', surface: 'vscode', isInteractive: true })
  await $.ui.mount({ plugin: 'space-pixel', surface: 'vscode', ...BAND(true) })
  now += 2000
  await $.turn.complete({ answer: '', durationMs: 2000 } as never)
  const ui = await $.ui.mount({ plugin: 'space-pixel', surface: 'vscode', ...BAND(false) })
  const source = String((await ui.find({ type: 'Svg' }))!.props.source)
  expect(source).toContain('class="come"')
  expect(source).toContain('@keyframes come')
  expect(source).not.toContain('NaN')
})

test('idiomas: inglês completo, português preservado e salvamento antigo segue em português', () => {
  setLang('en')
  const en = CATALOG.map((_, i) => bodyOf(i))
  expect(en.filter(b => !b.title || !b.fact || /undefined|null|NaN|\b(anos|vezes|Terra)\b/.test([b.title, b.label, b.fact, ...b.info].join(' '))).map(b => b.name)).toEqual([])
  expect(bodyOf(at('Terra')).title).toBe('Earth')
  expect(fmtDist(1234.5)).toBe('1,235 light-years')
  setLang('pt')
  expect(bodyOf(at('Terra')).title).toBe('Terra')
  expect(fmtDist(1234.5)).toBe('1.235 anos-luz')
  setLang('en')
  expect(normalize(null).lang).toBe('en')
  expect(normalize({ v: 2 }).lang).toBe('pt')
})

test('botões: troca o idioma e só apaga o histórico depois de confirmar', async ($, on) => {
  mock.store(on, { save: { v: 2, ly: 10, stops: 3, here: 'Júpiter', seen: ['Júpiter', 'Terra'], lang: 'en' } })
  host(on)
  await $.session.start({ cwd: '/tmp', surface: 'vscode', isInteractive: true })
  const mount = () => $.ui.mount({ plugin: 'space-pixel', surface: 'vscode', ...BAND(false) })
  let ui = await mount()
  expect(await ui.find({ type: 'Text', text: /Jupiter/ })).toBeDefined()
  await ui.press({ key: 'lang' })
  ui = await mount()
  expect(await ui.find({ type: 'Text', text: /Júpiter/ })).toBeDefined()
  await ui.press({ key: 'reset' })
  ui = await mount()
  expect(await ui.find({ type: 'Text', text: /3 paradas/ })).toBeDefined()
  await ui.press({ key: 'reset-yes' })
  ui = await mount()
  expect(await ui.find({ type: 'Text', text: / 0 paradas/ })).toBeDefined()
  expect(reset({ ...normalize(null), stops: 9, lang: 'pt', min: true })).toMatchObject({ stops: 0, seen: [], here: null, lang: 'pt', min: true })
})
