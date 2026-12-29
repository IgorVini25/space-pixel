import type { EngineInterface, Register } from 'claude-code'
import { GENERATED, META } from './catalog'
import { HAND_EN } from './hand_en'

// Idioma da interface: um só por sessão, escolhido no botão 🌐 e guardado no salvamento.
export type Lang = 'en' | 'pt'
let lang: Lang = 'en'
export const setLang = (l: Lang) => { lang = l }
const t = (pt: string, en: string) => (lang === 'pt' ? pt : en)

// ═════════════════════════════════════════════════════════════════════════════
// Base: sorteio com semente, números e pixels
// ═════════════════════════════════════════════════════════════════════════════
const W = 150
const H = 36

type Rnd = () => number
// mulberry32: a mesma semente sempre desenha o mesmo corpo celeste.
export function rng(seed: number): Rnd {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const between = (r: Rnd, lo: number, hi: number) => lo + r() * (hi - lo)
const int = (r: Rnd, lo: number, hi: number) => Math.floor(between(r, lo, hi + 1))
function noise(x: number, y: number, s: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
// 12345.6 → "12.345,6" em português, "12,345.6" em inglês
export function num(n: number, dec = 0): string {
  const [i, d] = n.toFixed(dec).split('.')
  return i!.replace(/\B(?=(\d{3})+(?!\d))/g, t('.', ',')) + (d ? t(',', '.') + d : '')
}

function mix(a: string, b: string, t: number): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
  return '#' + [0, 1, 2].map(i => Math.round(p(a, i) * (1 - t) + p(b, i) * t).toString(16).padStart(2, '0')).join('')
}
const rect = (x: number, y: number, w: number, h: number, fill: string, op = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${op < 1 ? ` opacity="${op.toFixed(2)}"` : ''}/>`
const px = (x: number, y: number, fill: string, op = 1) => rect(Math.round(x), Math.round(y), 1, 1, fill, op)
const circle = (cx: number, cy: number, r: number, fill: string, op: number) =>
  `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="${fill}" opacity="${op}"/>`

// Sprite por letras: cada letra é uma cor, '.' é transparente.
type Pal = Record<string, string>
function spr(grid: string[], dx: number, dy: number, pal: Pal): string {
  let out = ''
  grid.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const c = row[x]!
      let n = 1
      while (row[x + n] === c) n++
      if (pal[c]) out += rect(dx + x, dy + y, n, 1, pal[c]!)
      x += n
    }
  })
  return out
}

// Disco em pixels; vizinhos da mesma cor viram um retângulo só.
type Col = (nx: number, ny: number, x: number, y: number) => string
function disc(cx: number, cy: number, r: number, col: Col): string {
  let out = ''
  for (let y = -r; y < r; y++) {
    let run = ''
    let from = 0
    for (let x = -r; x <= r; x++) {
      const inside = x < r && (x + 0.5) ** 2 + (y + 0.5) ** 2 <= r * r
      const c = inside ? col((x + 0.5) / r, (y + 0.5) / r, x, y) : ''
      if (c !== run) {
        if (run) out += rect(cx + from, cy + y, x - from, 1, run)
        run = c
        from = x
      }
    }
  }
  return out
}
// Luz vindo de cima à esquerda, em 4 tons. Cor com '!' na frente brilha sozinha (lava).
const LIT = [0.2, 0, -0.32, -0.6]
function shade(c: string, nx: number, ny: number): string {
  if (c.startsWith('!')) return c.slice(1)
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
  const l = -0.5 * nx - 0.4 * ny + 0.75 * nz
  const k = LIT[l > 0.8 ? 0 : l > 0.45 ? 1 : l > 0.1 ? 2 : 3]!
  return k > 0 ? mix(c, '#ffffff', k) : mix(c, '#000000', -k)
}
// Faixa elíptica (anel, disco de acreção): `front` desenha só a metade da frente.
function band(cx: number, cy: number, a: number, b: number, ks: number[], cols: string[], front: boolean): string {
  const seen = new Set<string>()
  let out = ''
  const steps = Math.ceil(a * 8)
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * 2 * Math.PI
    if (Math.sin(t) > 0 !== front) continue
    ks.forEach((k, j) => {
      const x = Math.round(cx + Math.cos(t) * a * k)
      const y = Math.round(cy + Math.sin(t) * b * k)
      const key = `${x},${y}`
      if (seen.has(key)) return
      seen.add(key)
      out += px(x, y, cols[j % cols.length]!)
    })
  }
  return out
}

// ═════════════════════════════════════════════════════════════════════════════
// Corpos celestes
// ═════════════════════════════════════════════════════════════════════════════
export type KindId =
  | 'rochoso' | 'oceano' | 'gelo' | 'lava' | 'gasoso' | 'estrela' | 'anabranca'
  | 'pulsar' | 'buraconegro' | 'nebulosa' | 'galaxia' | 'cometa' | 'asteroides'
type KindDef = { name: string; en: string; icon: string }

export const KINDS: Record<KindId, KindDef> = {
  rochoso: { name: 'Planeta rochoso', en: 'Rocky planet', icon: '🪨' },
  oceano: { name: 'Mundo com água', en: 'Water world', icon: '🌊' },
  gelo: { name: 'Mundo gelado', en: 'Icy world', icon: '🧊' },
  lava: { name: 'Mundo de lava', en: 'Lava world', icon: '🌋' },
  gasoso: { name: 'Gigante gasoso', en: 'Gas giant', icon: '🪐' },
  estrela: { name: 'Estrela', en: 'Star', icon: '⭐' },
  anabranca: { name: 'Anã branca', en: 'White dwarf', icon: '⚪' },
  pulsar: { name: 'Pulsar', en: 'Pulsar', icon: '💫' },
  buraconegro: { name: 'Buraco negro', en: 'Black hole', icon: '🕳' },
  nebulosa: { name: 'Nebulosa', en: 'Nebula', icon: '🌫' },
  galaxia: { name: 'Galáxia', en: 'Galaxy', icon: '🌌' },
  cometa: { name: 'Cometa', en: 'Comet', icon: '☄' },
  asteroides: { name: 'Região de asteroides', en: 'Asteroid', icon: '🌑' },
}
export const KIND_IDS = Object.keys(KINDS) as KindId[]
const PLANETS: KindId[] = ['rochoso', 'oceano', 'gelo', 'lava', 'gasoso']

// Objetos escritos à mão; o resto do catálogo vem de ./catalog (gerado de bases públicas).
// Cores de exoplanetas são ilustrativas, quase nenhuma foi fotografada.
type Entry = {
  label?: string; k: KindId; name: string; c: string[]; at: string; info: string[]; fact: string
  size?: number; ring?: boolean; spot?: boolean; moons?: number
}
const SOL_SYS = 'no Sistema Solar'
const HAND: Entry[] = [
  // Sistema Solar
  { k: 'rochoso', name: 'Mercúrio', c: ['#9a948c', '#6e6862', '#c8c2ba'], size: 0.5, at: '58 milhões de km do Sol',
    info: ['🌡 de -173 °C a 427 °C', '⚖ gravidade 0,38 g', '🌙 nenhuma lua', '🕐 um ano dura 88 dias'],
    fact: 'De um nascer do Sol ao seguinte passam 176 dias terrestres: dois anos inteiros de Mercúrio.' },
  { k: 'rochoso', name: 'Vênus', c: ['#e8d098', '#c8a868', '#f4e4b8'], size: 0.7, at: '108 milhões de km do Sol',
    info: ['🌡 464 °C, mais quente que Mercúrio', '⚖ 0,9 g', '☁ 96% de CO₂, pressão 92 vezes a da Terra', '🌙 nenhuma lua'],
    fact: 'Vênus gira ao contrário, e o dia dele (243 dias terrestres) é mais longo que o ano (225).' },
  { k: 'oceano', name: 'Terra', c: ['#2a6fd0', '#3f9a4a', '#ffffff'], size: 0.72, moons: 1, at: '150 milhões de km do Sol',
    info: ['🌡 15 °C em média', '⚖ 1 g', '🌙 1 lua', '☁ nitrogênio e oxigênio', '🌱 habitada'],
    fact: 'Até hoje, o único lugar do universo onde se sabe que existe vida.' },
  { k: 'rochoso', name: 'Lua', c: ['#b8b4ac', '#8a8680', '#e0dcd4'], size: 0.55, at: '384 mil km da Terra',
    info: ['🌡 de -173 °C a 127 °C', '⚖ 0,17 g', '👣 12 pessoas já andaram nela'],
    fact: 'Ela se afasta da Terra cerca de 3,8 cm por ano.' },
  { k: 'rochoso', name: 'Marte', c: ['#c8643a', '#8a3a22', '#e8b090'], size: 0.6, moons: 2, at: '228 milhões de km do Sol',
    info: ['🌡 -63 °C em média', '⚖ 0,38 g', '🌙 2 luas: Fobos e Deimos', '🕐 dia de 24 h 37 min'],
    fact: 'Tem o Olympus Mons, um vulcão de uns 22 km de altura, quase 2,5 vezes o Everest.' },
  { k: 'gasoso', name: 'Júpiter', c: ['#d8b088', '#b07a50', '#f0d8b8', '#c8322a'], size: 1, spot: true, moons: 95, at: '778 milhões de km do Sol',
    info: ['⚖ 318 vezes a massa da Terra', '🌙 mais de 90 luas', '🕐 dia de menos de 10 h', '🌀 Grande Mancha Vermelha'],
    fact: 'A Grande Mancha Vermelha é uma tempestade maior que a Terra, observada há mais de 150 anos.' },
  { k: 'gasoso', name: 'Saturno', c: ['#e8d098', '#c8a868', '#f4e8c8'], size: 0.92, ring: true, moons: 140, at: '1,4 bilhão de km do Sol',
    info: ['⚖ 95 vezes a massa da Terra', '🌙 mais de 140 luas', '💍 anéis de gelo e rocha', '🕐 dia de 10 h 33 min'],
    fact: 'É menos denso que a água: numa banheira grande o bastante, flutuaria.' },
  { k: 'gasoso', name: 'Urano', c: ['#9ad8e0', '#88ccd8', '#b0e4ea'], size: 0.82, ring: true, moons: 28, at: '2,9 bilhões de km do Sol',
    info: ['🌡 até -224 °C, a atmosfera mais fria do Sistema Solar', '🌙 28 luas', '💍 13 anéis finos', '🧭 eixo inclinado 98°'],
    fact: 'Gira deitado: cada polo passa cerca de 42 anos no sol e 42 no escuro.' },
  { k: 'gasoso', name: 'Netuno', c: ['#3a6ad8', '#2a50b0', '#6a90f0', '#1a2a6a'], size: 0.8, spot: true, moons: 16, at: '4,5 bilhões de km do Sol',
    info: ['💨 ventos de até 2.100 km/h', '🌙 16 luas', '🕐 um ano dura 165 anos terrestres'],
    fact: 'Foi achado pela matemática: Le Verrier calculou onde ele estava antes de alguém vê-lo, em 1846.' },
  { k: 'gelo', name: 'Plutão', c: ['#d8c0a0', '#8a5a3a', '#fff4e8'], size: 0.5, moons: 5, at: '5,9 bilhões de km do Sol, em média',
    info: ['🌡 cerca de -230 °C', '🌙 5 luas', '🕐 um ano dura 248 anos terrestres', '🏷 planeta anão desde 2006'],
    fact: 'Tem uma planície de gelo de nitrogênio em forma de coração, a Sputnik Planitia.' },
  { k: 'lava', name: 'Io', c: ['#d8c040', '#ff6a1a', '#ff3a1a'], size: 0.55, at: 'lua de Júpiter',
    info: ['🌋 mais de 400 vulcões ativos', '⚖ 0,18 g', '🧪 superfície coberta de enxofre'],
    fact: 'É o lugar com mais vulcões ativos do Sistema Solar, aquecido pelas marés de Júpiter.' },
  { k: 'gelo', name: 'Europa', c: ['#e8dcc8', '#a8643a', '#ffffff'], size: 0.55, at: 'lua de Júpiter',
    info: ['🌡 cerca de -160 °C', '🌊 oceano debaixo do gelo', '🧊 crosta de gelo de 15 a 25 km'],
    fact: 'O oceano debaixo do gelo pode ter mais que o dobro da água de todos os oceanos da Terra.' },
  { k: 'gelo', name: 'Titã', c: ['#d8a040', '#b07a28', '#e8c070'], size: 0.62, at: 'lua de Saturno',
    info: ['🌡 -179 °C', '☁ atmosfera de nitrogênio mais densa que a da Terra', '🏞 lagos de metano líquido', '📏 maior que Mercúrio'],
    fact: 'É o único lugar além da Terra com líquido parado na superfície: rios e mares de metano.' },
  { k: 'gelo', name: 'Encélado', c: ['#f4f8ff', '#a8c8e0', '#ffffff'], size: 0.45, at: 'lua de Saturno',
    info: ['📏 500 km de diâmetro', '⛲ gêiseres de água no polo sul', '🌊 oceano debaixo do gelo'],
    fact: 'Os gêiseres de Encélado alimentam um dos anéis de Saturno, o anel E.' },
  { k: 'asteroides', name: 'Cinturão de Asteroides', c: ['#9a8a7a', '#6a5a4a'], at: 'entre Marte e Júpiter',
    info: ['🪨 mais de 1 milhão de asteroides com 1 km ou mais', '📏 o maior é Ceres, com 940 km', '🧪 rocha, carbono e metal'],
    fact: 'Somando tudo, o cinturão tem só cerca de 3% da massa da Lua.' },
  { k: 'asteroides', name: 'Cinturão de Kuiper', c: ['#a8a8c0', '#7878a0'], at: 'de 30 a 50 vezes a distância Terra–Sol',
    info: ['🧊 gelo de água, metano e amônia', '🪐 lar de Plutão, Haumea e Makemake', '🛰 a New Horizons passou por Arrokoth em 2019'],
    fact: 'É de lá que vêm muitos cometas de período curto.' },
  { k: 'asteroides', name: 'Troianos de Júpiter', c: ['#8a6a5a', '#5a4a3a'], at: 'na órbita de Júpiter',
    info: ['🪨 mais de 10 mil conhecidos', '📍 60° à frente e atrás de Júpiter', '🛰 alvo da sonda Lucy, lançada em 2021'],
    fact: 'Ficam presos em pontos de equilíbrio gravitacional, os pontos de Lagrange.' },
  { k: 'asteroides', name: 'Nuvem de Oort', c: ['#c8d8e8', '#8aa0b8'], at: 'até mais de 1 ano-luz do Sol (estimado)',
    info: ['🧊 talvez trilhões de corpos gelados', '👁 nunca foi observada diretamente', '☄ origem dos cometas de período longo'],
    fact: 'É tão distante que a luz do Sol leva mais de um ano para chegar à borda dela.' },
  { k: 'cometa', name: 'Cometa Halley', c: ['#e8f8ff', '#6fd0ff', '#3a8ad8'], at: SOL_SYS,
    info: ['🔄 volta a cada ~76 anos', '📅 próxima visita em 2061', '🪨 núcleo de 15 km por 8 km'],
    fact: 'Mark Twain nasceu e morreu em anos de passagem do Halley: 1835 e 1910.' },
  { k: 'cometa', name: 'Cometa Hale-Bopp', c: ['#fff4d8', '#6fd0ff', '#3a8ad8'], at: SOL_SYS,
    info: ['👁 visível a olho nu por 18 meses (1996–97)', '🪨 núcleo de ~60 km', '🔄 volta a cada ~2.500 anos'],
    fact: 'Foi um dos cometas mais vistos da história.' },
  { k: 'cometa', name: 'Cometa 67P/Churyumov–Gerasimenko', c: ['#c8c4bc', '#9ae8c0', '#3aa88a'], at: SOL_SYS,
    info: ['🔄 volta a cada 6,4 anos', '🦆 núcleo de 4 km com formato de pato de borracha', '🛰 a sonda Rosetta pousou o robô Philae nele em 2014'],
    fact: 'Foi a primeira vez que uma sonda pousou num cometa.' },
  { k: 'cometa', name: 'Cometa Shoemaker–Levy 9', c: ['#e8f8ff', '#ffd94a', '#ff8a3a'], at: SOL_SYS,
    info: ['💥 bateu em Júpiter em 1994', '🧩 se partiu em 21 pedaços antes do impacto'],
    fact: 'Foi a primeira colisão entre dois corpos do Sistema Solar vista ao vivo.' },
  { k: 'cometa', name: 'Cometa NEOWISE', c: ['#fff4d8', '#ffd0a0', '#6fd0ff'], at: SOL_SYS,
    info: ['👁 visível a olho nu em julho de 2020', '🔄 volta daqui a ~6.800 anos'],
    fact: 'Foi o cometa mais brilhante do céu do hemisfério norte desde 1997.' },
  { k: 'estrela', name: 'Sol', c: ['#ffc81a', '#fff2a0'], size: 0.75, at: '8 minutos-luz da Terra',
    info: ['✦ anã amarela (G2V)', '🌡 5.500 °C na superfície', '⏳ 4,6 bilhões de anos', '🪐 8 planetas'],
    fact: 'Tem 99,8% de toda a massa do Sistema Solar.' },

  // Estrelas
  { k: 'estrela', name: 'Proxima Centauri', c: ['#e0402a', '#ff8a6a'], size: 0.5, at: '4,2 anos-luz',
    info: ['✦ anã vermelha', '🌡 cerca de 3.000 K', '⚖ 0,12 sol', '🪐 pelo menos 2 planetas'],
    fact: 'É a estrela mais próxima do Sol.' },
  { k: 'estrela', name: 'Alfa Centauri A', c: ['#ffc81a', '#fff2a0'], size: 0.78, at: '4,4 anos-luz',
    info: ['✦ anã amarela, parecida com o Sol', '⚖ 1,1 sol', '👯 sistema triplo com Alfa Centauri B e Proxima'],
    fact: 'Junto com a companheira B, aparece como um ponto só: a 3ª estrela mais brilhante do céu.' },
  { k: 'estrela', name: 'Sirius', c: ['#c8d8f0', '#ffffff'], size: 0.85, at: '8,6 anos-luz',
    info: ['✦ estrela branca (A1V)', '🌡 cerca de 9.900 K', '⚖ 2 sóis', '👯 tem uma anã branca de companheira'],
    fact: 'É a estrela mais brilhante do céu noturno.' },
  { k: 'anabranca', name: 'Sirius B', c: ['#c8dcff', '#f8fbff'], at: '8,6 anos-luz',
    info: ['🌡 cerca de 25.000 K', '⚖ 1 sol no tamanho da Terra', '🧱 uma colher de chá dela pesaria toneladas'],
    fact: 'Bessel previu que ela existia em 1844 pelo balanço de Sirius; só foi vista em 1862.' },
  { k: 'estrela', name: 'Betelgeuse', c: ['#d8402a', '#ff9a6a'], size: 1, at: '~550 anos-luz',
    info: ['✦ supergigante vermelha', '🌡 cerca de 3.500 K', '📏 raio de centenas de vezes o do Sol', '💥 vai virar supernova (em até ~100 mil anos)'],
    fact: 'Entre 2019 e 2020 escureceu tanto que se achou que ia explodir: era poeira que ela mesma soltou.' },
  { k: 'estrela', name: 'Rigel', c: ['#5a88ff', '#c8dcff'], size: 1, at: '~860 anos-luz',
    info: ['✦ supergigante azul', '🌡 cerca de 12.000 K', '💡 mais de 100 mil vezes o brilho do Sol'],
    fact: 'É um dos pés do caçador na constelação de Órion.' },
  { k: 'estrela', name: 'Vega', c: ['#c8d8f0', '#ffffff'], size: 0.82, at: '25 anos-luz',
    info: ['✦ estrela branca', '🌡 cerca de 9.600 K', '⚖ 2,1 sóis', '🔄 gira tão rápido que é achatada'],
    fact: 'Foi a estrela polar há uns 14 mil anos e volta a ser por volta do ano 13.700.' },
  { k: 'estrela', name: 'Polaris', c: ['#f0d890', '#fffbe8'], size: 0.95, at: '~430 anos-luz',
    info: ['✦ supergigante amarela', '👯 sistema triplo', '🧭 marca o norte'],
    fact: 'Fica quase em cima do polo norte celeste, por isso parece parada enquanto o céu gira.' },
  { k: 'estrela', name: 'Antares', c: ['#e0402a', '#ff8a5a'], size: 1, at: '~550 anos-luz',
    info: ['✦ supergigante vermelha', '📏 cerca de 700 vezes o raio do Sol', '🦂 o coração do Escorpião'],
    fact: 'O nome quer dizer "rival de Marte", por causa da cor avermelhada.' },
  { k: 'estrela', name: 'Eta Carinae', c: ['#8ab0ff', '#e8f0ff'], size: 1, at: '~7.500 anos-luz',
    info: ['✦ sistema de estrelas muito massivas', '⚖ mais de 100 sóis', '💡 milhões de vezes o brilho do Sol'],
    fact: 'Numa grande erupção em 1843, virou por um tempo a 2ª estrela mais brilhante do céu.' },
  { k: 'estrela', name: 'Estrela de Barnard', c: ['#e0402a', '#ff8a6a'], size: 0.5, at: '6 anos-luz',
    info: ['✦ anã vermelha', '⏳ cerca de 10 bilhões de anos', '🏃 a estrela que mais rápido muda de lugar no céu'],
    fact: 'É a estrela isolada mais próxima depois do sistema Alfa Centauri.' },
  { k: 'estrela', name: 'TRAPPIST-1', c: ['#c8322a', '#ff6a4a'], size: 0.45, at: '40 anos-luz',
    info: ['✦ anã vermelha ultrafria', '🌡 cerca de 2.550 K', '🪐 7 planetas do tamanho da Terra'],
    fact: 'Os sete planetas dela caberiam todos dentro da órbita de Mercúrio.' },
  { k: 'estrela', name: 'Aldebaran', c: ['#ff8a1a', '#ffc07a'], size: 0.95, at: '65 anos-luz',
    info: ['✦ gigante laranja', '📏 44 vezes o raio do Sol', '🐂 o olho do Touro'],
    fact: 'A sonda Pioneer 10 segue na direção dela; chegaria em uns 2 milhões de anos.' },
  { k: 'estrela', name: 'Arcturus', c: ['#ff8a1a', '#ffc07a'], size: 0.92, at: '37 anos-luz',
    info: ['✦ gigante laranja', '📏 25 vezes o raio do Sol', '💡 4ª estrela mais brilhante do céu noturno'],
    fact: 'A luz dela foi usada para acender a abertura da Feira Mundial de Chicago, em 1933.' },

  // Exoplanetas
  { k: 'rochoso', name: 'Proxima Centauri b', c: ['#a86040', '#6a3a28', '#d8a080'], size: 0.7, at: '4,2 anos-luz',
    info: ['⚖ pelo menos 1,07 vez a massa da Terra', '🕐 um ano dura 11,2 dias', '🌱 na zona habitável'],
    fact: 'É o exoplaneta conhecido mais próximo da Terra.' },
  { k: 'oceano', name: 'TRAPPIST-1e', c: ['#2a5ab0', '#6a7a4a', '#e8f4ff'], size: 0.65, at: '40 anos-luz',
    info: ['⚖ 0,69 vez a massa da Terra', '🕐 um ano dura 6,1 dias', '🌱 na zona habitável'],
    fact: 'É um dos favoritos para ter água líquida, e o telescópio James Webb está de olho nele.' },
  { k: 'gasoso', name: '51 Pegasi b', c: ['#e8a060', '#b06a3a', '#f4c890'], size: 0.9, at: '50 anos-luz',
    info: ['⚖ cerca de metade da massa de Júpiter', '🕐 um ano dura 4,2 dias', '🌡 cerca de 1.000 °C'],
    fact: 'Primeiro exoplaneta achado em volta de uma estrela como o Sol (1995), o que rendeu o Nobel de Física de 2019.' },
  { k: 'lava', name: '55 Cancri e', c: ['#2a2228', '#ff4a2a', '#ffb040'], size: 0.75, at: '41 anos-luz',
    info: ['⚖ 8 vezes a massa da Terra', '🕐 um ano dura 18 horas', '🌡 mais de 2.000 °C'],
    fact: 'Um ano lá dura menos que um dia de trabalho aqui.' },
  { k: 'gasoso', name: 'HD 189733 b', c: ['#3a70d8', '#2a50a8', '#6a9af0'], size: 0.92, at: '64 anos-luz',
    info: ['🔵 azul de verdade, cor medida pelo Hubble', '💨 ventos de milhares de km/h', '🌡 cerca de 1.000 °C'],
    fact: 'Pode chover vidro de lado, carregado pelos ventos.' },
  { k: 'gasoso', name: 'WASP-12b', c: ['#4a3a3a', '#2a2020', '#6a5050'], size: 1, at: '~1.400 anos-luz',
    info: ['🕐 um ano dura pouco mais de 1 dia', '🌡 mais de 2.500 °C', '🌑 reflete pouquíssima luz'],
    fact: 'Está tão perto da estrela que está sendo esticado e devorado por ela.' },
  { k: 'gasoso', name: 'Kepler-16b', c: ['#c8a0d8', '#8a60b0', '#f0d8f8'], size: 0.88, at: '~245 anos-luz',
    info: ['⚖ massa parecida com a de Saturno', '👯 orbita duas estrelas', '🕐 um ano dura 229 dias'],
    fact: 'Teria dois pores do sol, como num filme de ficção científica.' },
  { k: 'oceano', name: 'K2-18b', c: ['#3a8ad0', '#2a6aa0', '#e8f4ff'], size: 0.82, at: '124 anos-luz',
    info: ['⚖ 8,6 vezes a massa da Terra', '💧 vapor d’água detectado', '🌱 na zona habitável'],
    fact: 'Pode ser um mundo coberto de oceano debaixo de uma atmosfera de hidrogênio.' },
  { k: 'oceano', name: 'Kepler-22b', c: ['#1f8ab0', '#c8b070', '#ffffff'], size: 0.85, at: '~640 anos-luz',
    info: ['📏 2,4 vezes o tamanho da Terra', '🕐 um ano dura 290 dias', '🌱 na zona habitável'],
    fact: 'Primeiro planeta achado pelo telescópio Kepler na zona habitável de uma estrela parecida com o Sol (2011).' },
  { k: 'rochoso', name: 'TOI-700 d', c: ['#a89060', '#706040', '#4a3e28'], size: 0.7, at: '~100 anos-luz',
    info: ['📏 do tamanho da Terra', '🕐 um ano dura 37 dias', '🌱 na zona habitável'],
    fact: 'Primeiro planeta do tamanho da Terra em zona habitável achado pelo satélite TESS (2020).' },

  // Pulsares
  { k: 'pulsar', name: 'Pulsar do Caranguejo', c: ['#6fd0ff', '#e0f6ff'], at: '6.500 anos-luz',
    info: ['🔄 gira 30 vezes por segundo', '⚖ cerca de 1,4 sol em ~20 km', '💥 nasceu na supernova de 1054'],
    fact: 'Astrônomos chineses viram a explosão que o criou, em 1054: dava para ver de dia por semanas.' },
  { k: 'pulsar', name: 'PSR B1919+21', c: ['#6fd0ff', '#e0f6ff'], at: 'na constelação de Vulpécula',
    info: ['🔄 um pulso a cada 1,34 s', '📻 o primeiro pulsar descoberto (1967)'],
    fact: 'Jocelyn Bell Burnell achou o sinal tão regular que ele foi apelidado de LGM-1, "homenzinhos verdes".' },
  { k: 'pulsar', name: 'PSR J1748−2446ad', c: ['#6fd0ff', '#e0f6ff'], at: '~18.000 anos-luz',
    info: ['🔄 gira 716 vezes por segundo', '🏆 o pulsar mais rápido conhecido'],
    fact: 'A superfície dele gira a cerca de 24% da velocidade da luz.' },
  { k: 'pulsar', name: 'Pulsar de Vela', c: ['#6fd0ff', '#e0f6ff'], at: '~950 anos-luz',
    info: ['🔄 gira 11 vezes por segundo', '💥 restos de uma supernova de ~11 mil anos atrás'],
    fact: 'De vez em quando ele acelera de repente: são os chamados glitches.' },

  // Buracos negros
  { k: 'buraconegro', name: 'Sagitário A*', c: ['#ff8a1a', '#ffd94a', '#c8322a'], at: '26.000 anos-luz, no centro da Via Láctea',
    info: ['⚖ 4 milhões de sóis', '📷 fotografado em 2022'],
    fact: 'Estrelas em volta dele passam a milhares de km/s; foi estudando isso que veio o Nobel de Física de 2020.' },
  { k: 'buraconegro', name: 'M87*', c: ['#ff8a1a', '#ffd94a', '#c8322a'], at: '55 milhões de anos-luz',
    info: ['⚖ 6,5 bilhões de sóis', '📷 primeira foto de um buraco negro (2019)', '🚀 lança um jato de 5 mil anos-luz'],
    fact: 'A foto foi feita juntando radiotelescópios do mundo todo, como uma antena do tamanho da Terra.' },
  { k: 'buraconegro', name: 'Cygnus X-1', c: ['#6fd0ff', '#ffffff', '#3a6ad0'], at: '~7.200 anos-luz',
    info: ['⚖ cerca de 21 sóis', '👯 puxa gás de uma supergigante azul'],
    fact: 'Stephen Hawking apostou em 1974 que ele não era um buraco negro, e perdeu.' },
  { k: 'buraconegro', name: 'TON 618', c: ['#ff5a8a', '#ffd0e8', '#8a3ac0'], at: '~10 bilhões de anos-luz',
    info: ['⚖ dezenas de bilhões de sóis', '💡 alimenta um quasar, dos objetos mais brilhantes do universo'],
    fact: 'É um dos buracos negros mais massivos já medidos.' },

  // Nebulosas
  { k: 'nebulosa', name: 'Nebulosa de Órion', c: ['#ff5a8a', '#8a4fd8', '#6fd0ff'], at: '1.344 anos-luz',
    info: ['📏 24 anos-luz de largura', '⭐ cerca de 700 estrelas se formando', '👁 visível a olho nu'],
    fact: 'É a região de nascimento de estrelas grandes mais próxima da Terra.' },
  { k: 'nebulosa', name: 'Nebulosa da Águia', c: ['#3fd0a0', '#c8a060', '#ffd94a'], at: '~7.000 anos-luz',
    info: ['🏛 abriga os Pilares da Criação', '📷 famosa pela foto do Hubble de 1995'],
    fact: 'Os Pilares da Criação são colunas de gás frio onde estrelas novas estão nascendo.' },
  { k: 'nebulosa', name: 'Nebulosa do Caranguejo', c: ['#ff8a3a', '#3a8ad8', '#ffd94a'], at: '6.500 anos-luz',
    info: ['📏 11 anos-luz de largura', '💥 restos da supernova de 1054', '💫 tem um pulsar no centro'],
    fact: 'Ainda está se expandindo, a cerca de 1.500 km/s.' },
  { k: 'nebulosa', name: 'Nebulosa do Anel', c: ['#ff5a5a', '#3fd0a0', '#6fd0ff'], at: '~2.500 anos-luz',
    info: ['💨 nebulosa planetária', '⚪ anã branca no centro'],
    fact: 'É a casca de gás que uma estrela parecida com o Sol soltou no fim da vida.' },
  { k: 'nebulosa', name: 'Nebulosa Cabeça de Cavalo', c: ['#e0402a', '#8a1f3a', '#ff8a8a'], at: '~1.400 anos-luz',
    info: ['🌑 nebulosa escura', '🐴 tem o formato de uma cabeça de cavalo', '📍 na constelação de Órion'],
    fact: 'É escura porque a poeira bloqueia a luz do gás brilhante que está atrás dela.' },
  { k: 'nebulosa', name: 'Nebulosa da Hélice', c: ['#3a8ad8', '#ff5a3a', '#ffd94a'], at: '~650 anos-luz',
    info: ['💨 nebulosa planetária', '👁 apelidada de "Olho de Deus"'],
    fact: 'É uma das nebulosas planetárias mais próximas da Terra.' },
  { k: 'nebulosa', name: 'Nebulosa da Tarântula', c: ['#ff5a8a', '#c060f0', '#6fd0ff'], at: '160.000 anos-luz',
    info: ['📍 na Grande Nuvem de Magalhães', '📏 centenas de anos-luz de largura'],
    fact: 'É a região de nascimento de estrelas mais ativa do Grupo Local de galáxias.' },
  { k: 'nebulosa', name: 'Nebulosa de Carina', c: ['#ff8a3a', '#c8322a', '#ffd94a'], at: '~7.500 anos-luz',
    info: ['⭐ abriga Eta Carinae', '📷 a "Falésia Cósmica" do James Webb fica nela'],
    fact: 'Abriga algumas das estrelas mais massivas e brilhantes da Via Láctea.' },
  { k: 'nebulosa', name: 'Nebulosa Olho de Gato', c: ['#3fd0a0', '#c060f0', '#ff6ab0'], at: '~3.300 anos-luz',
    info: ['💨 nebulosa planetária', '🌀 camadas de gás em anéis'],
    fact: 'É uma das nebulosas com estrutura mais complexa já vistas.' },

  // Galáxias
  { k: 'galaxia', name: 'Via Láctea', c: ['#fff2c8', '#a8c8ff', '#6a8ad8'], at: 'você está aqui',
    info: ['🌀 espiral barrada', '⭐ 100 a 400 bilhões de estrelas', '📏 cerca de 100 mil anos-luz'],
    fact: 'O Sol leva cerca de 230 milhões de anos para dar uma volta nela.' },
  { k: 'galaxia', name: 'Andrômeda', c: ['#ffe0a8', '#c8d8ff', '#8a9ad8'], at: '2,5 milhões de anos-luz',
    info: ['🌀 espiral', '⭐ cerca de 1 trilhão de estrelas', '👁 visível a olho nu'],
    fact: 'Vem na nossa direção e pode se fundir com a Via Láctea daqui a bilhões de anos.' },
  { k: 'galaxia', name: 'Galáxia do Triângulo', c: ['#fff2c8', '#a8c8ff', '#ff8ab0'], at: '~2,7 milhões de anos-luz',
    info: ['🌀 espiral', '⭐ cerca de 40 bilhões de estrelas', '🏅 3ª maior do Grupo Local'],
    fact: 'Em céu bem escuro, é um dos objetos mais distantes que dá para ver a olho nu.' },
  { k: 'galaxia', name: 'Grande Nuvem de Magalhães', c: ['#e8f0ff', '#ff8ab0', '#a8c8ff'], at: '160.000 anos-luz',
    info: ['🛰 satélite da Via Láctea', '⭐ cerca de 30 bilhões de estrelas', '👁 visível do Brasil a olho nu'],
    fact: 'Em 1987 uma estrela explodiu nela: a supernova mais próxima vista em quase 400 anos.' },
  { k: 'galaxia', name: 'Galáxia do Rodamoinho', c: ['#fff2c8', '#6a9aff', '#ff6ab0'], at: '~23 milhões de anos-luz',
    info: ['🌀 espiral', '👯 puxa uma galáxia companheira menor'],
    fact: 'Foi a primeira galáxia em que alguém notou a forma espiral, em 1845.' },
  { k: 'galaxia', name: 'Galáxia do Sombrero', c: ['#fff2c8', '#c8a878', '#8a6a4a'], at: '~30 milhões de anos-luz',
    info: ['🌀 espiral vista quase de lado', '🎩 faixa de poeira que lembra um chapéu'],
    fact: 'Tem um buraco negro central de cerca de 1 bilhão de sóis.' },
  { k: 'galaxia', name: 'Galáxia Roda de Carro', c: ['#ffe0a8', '#6a9aff', '#ff6ab0'], at: '~500 milhões de anos-luz',
    info: ['⭕ galáxia em anel', '💥 formada por uma colisão'],
    fact: 'Uma galáxia menor atravessou o meio dela, e a onda de choque formou o anel.' },
]

// Raridade: primeiro se sorteia o nível pelo peso, depois um objeto dentro dele.
export const RARITY = [
  { name: 'Comum', plural: 'comuns', en: 'Common', enPlural: 'common', color: '#9aa4b2', weight: 60 },
  { name: 'Incomum', plural: 'incomuns', en: 'Uncommon', enPlural: 'uncommon', color: '#5fd068', weight: 28 },
  { name: 'Raro', plural: 'raros', en: 'Rare', enPlural: 'rare', color: '#4aa8ff', weight: 10 },
  { name: 'Lendário', plural: 'lendários', en: 'Legendary', enPlural: 'legendary', color: '#ffb020', weight: 2 },
] as const
const PITY = 12 // paradas sem raro ou lendário até o próximo ser garantido

type En = [name: string, label: string | null, at: string, info: string[], fact: string]
type Full = Entry & { r: number; p: number[]; en: En }
export const CATALOG: Full[] = [
  ...HAND.map(e => {
    const [name, at, info, fact] = HAND_EN[e.name]!
    return { ...e, ...META[e.name]!, en: [name, null, at, info, fact] as En }
  }),
  ...GENERATED.map(e => ({ ...e, k: e.k as KindId, c: e.c ?? ['#c8c8c8', '#8a8a8a', '#e8e8e8'] })),
]
const INDEX = new Map(CATALOG.map((e, i) => [e.name, i]))
export const TIERS: number[][] = RARITY.map((_, t) => CATALOG.flatMap((e, i) => (e.r === t ? [i] : [])))

// `dry` = paradas seguidas sem raro; objeto já visto ganha uma segunda chance de ser trocado.
export function pickSeed(seen: ReadonlySet<string>, dry: number, avoid: readonly number[], rnd: Rnd = Math.random): number {
  const min = dry >= PITY ? 2 : 0
  let x = rnd() * RARITY.slice(min).reduce((t, v) => t + v.weight, 0)
  let tier = RARITY.findIndex((v, t) => t >= min && (x -= v.weight) < 0)
  if (tier < 0) tier = min
  const pool = TIERS[tier]!
  const draw = () => pool[Math.floor(rnd() * pool.length)]!
  let i = draw()
  if (seen.has(CATALOG[i]!.name)) i = draw()
  for (let n = 0; n < 20 && avoid.includes(i); n++) i = draw()
  return i
}

export type Body = {
  seed: number // posição no catálogo
  kind: KindId
  label: string // tipo mostrado no título
  rarity: number
  pos: number[] // anos-luz, a partir do Sol
  name: string // identidade (nome em português), usada no salvamento
  title: string // nome no idioma atual
  info: string[]
  fact: string
  c: string[] // paleta
  size: number // 0..1, fração do tamanho máximo
  ring: boolean
  spot: boolean // tempestade gigante
  moons: number
}

export function bodyOf(seed: number): Body {
  const i = ((Math.floor(seed) % CATALOG.length) + CATALOG.length) % CATALOG.length
  const e = CATALOG[i]!
  const [title, label, at, info, fact] = lang === 'pt' ? [e.name, e.label, e.at, e.info, e.fact] : e.en
  return {
    seed: i, kind: e.k, label: label ?? t(KINDS[e.k].name, KINDS[e.k].en), rarity: e.r, pos: e.p, name: e.name, title, info: [`📍 ${at}`, ...info], fact, c: e.c,
    size: e.size ?? 0.75, ring: !!e.ring, spot: !!e.spot, moons: e.moons ?? 0,
  }
}

export const distance = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!)
export function fmtDist(ly: number): string {
  const big = (n: number, unit: string) => n >= 1e9 ? `${num(n / 1e9, 1)} ${t('bilhões de', 'billion')} ${unit}` : `${num(n / 1e6, 1)} ${t('milhões de', 'million')} ${unit}`
  if (ly < 0.01) {
    const km = ly * 9.4607e12
    return km >= 1e6 ? big(km, 'km') : `${num(km)} km`
  }
  const unit = t('anos-luz', 'light-years')
  return ly >= 1e6 ? big(ly, unit) : `${num(ly, ly < 10 ? 2 : ly < 100 ? 1 : 0)} ${unit}`
}

// ═════════════════════════════════════════════════════════════════════════════
// Desenho de cada corpo, centrado em (cx, cy), raio base R
// ═════════════════════════════════════════════════════════════════════════════
function planetSurface(b: Body, r: number): Col {
  const [a, b2, c3, d4] = b.c as [string, string, string, string?]
  const s = b.seed
  const k = Math.max(1, Math.round(r / (b.kind === 'lava' ? 7 : 5)))
  const n = (x: number, y: number) => noise(Math.floor((x + 99) / k), Math.floor((y + 99) / k), s)
  const bands = [a, b2, c3, b2, a, c3]
  const f: Record<string, (nx: number, ny: number, x: number, y: number) => string> = {
    rochoso: (_nx, _ny, x, y) => { const v = n(x, y); return v > 0.9 ? c3 : v < 0.35 ? b2 : a },
    oceano: (_nx, ny, x, y) => (Math.abs(ny) > 0.82 ? c3 : n(x, y) < 0.32 ? b2 : a),
    gelo: (_nx, ny, x, y) => (Math.abs(ny) > 0.7 ? c3 : n(x, y) > 0.8 ? b2 : a),
    lava: (_nx, _ny, x, y) => { const v = n(x, y); return v > 0.8 ? '!' + c3 : v > 0.55 ? '!' + b2 : a },
    gasoso: (nx, ny, _x, y) => {
      if (b.spot && d4 && (nx - 0.3) ** 2 / 0.05 + (ny - 0.3) ** 2 / 0.015 < 1) return d4
      return bands[Math.floor((ny + 1) * 3.5 + noise(0, y + 99, s) * 0.7) % bands.length]!
    },
  }
  const fn = f[b.kind]!
  return (nx, ny, x, y) => shade(fn(nx, ny, x, y), nx, ny)
}

export function art(b: Body, cx: number, cy: number, R: number): string {
  const [c0, c1, c2] = b.c as [string, string, string]
  const q = rng(b.seed ^ 0x5bd1e995)
  let out = ''
  switch (b.kind) {
    case 'rochoso': case 'oceano': case 'gelo': case 'lava': case 'gasoso': {
      if (b.kind === 'oceano') out += circle(cx, cy, R + 1.2, '#8ad0ff', 0.25)
      if (b.ring) out += band(cx, cy, R * 1.9, R * 0.42, [1, 0.88, 0.76], [c2, c1, c2], false)
      out += disc(cx, cy, R, planetSurface(b, R))
      if (b.ring) out += band(cx, cy, R * 1.9, R * 0.42, [1, 0.88, 0.76], [c2, c1, c2], true)
      return out
    }
    case 'estrela': case 'anabranca': {
      const r = b.kind === 'anabranca' ? Math.max(2, Math.round(R / 3)) : R
      out += `<g class="pul">${circle(cx, cy, r * 2.3, c0, 0.08)}${circle(cx, cy, r * 1.5, c0, 0.15)}</g>`
      return out + disc(cx, cy, r, (nx, ny, x, y) => (nx * nx + ny * ny > 0.7 || noise(x + 99, y + 99, b.seed) > 0.93 ? c0 : c1))
    }
    case 'pulsar': {
      const r = Math.max(2, Math.round(R / 4))
      let beam = ''
      for (let i = r; i < R * 3; i++) {
        const op = 1 - i / (R * 3)
        beam += px(cx + i * 0.5, cy - i, c1, op) + px(cx - i * 0.5, cy + i, c1, op) + px(cx + i * 0.5 + 1, cy - i, c0, op * 0.6) + px(cx - i * 0.5 - 1, cy + i, c0, op * 0.6)
      }
      return circle(cx, cy, r * 3, c0, 0.15) + `<g class="beam">${beam}</g>` + disc(cx, cy, r, () => c1)
    }
    case 'buraconegro': {
      const r = Math.max(3, Math.round(R * 0.6))
      const ks = [1, 0.9, 0.8, 0.7, 0.6]
      const cols = [c2, c0, c0, c1, c1]
      out += `<g class="pul">${circle(cx, cy, r * 3, c0, 0.1)}</g>`
      out += band(cx, cy, r * 2.4, r * 0.55, ks, cols, false)
      out += disc(cx, cy, r + 1, (nx, ny) => (nx * nx + ny * ny > 0.72 ? c1 : '#000000'))
      out += band(cx, cy, r * 2.4, r * 0.55, ks, cols, true)
      return out
    }
    case 'nebulosa': {
      const n = Math.round(R * R * 3.2)
      for (let i = 0; i < n; i++) {
        const ang = q() * 2 * Math.PI
        const d = R * 0.8 * Math.sqrt(-2 * Math.log(q() + 1e-6))
        const col = d < R * 0.5 ? c0 : q() < 0.5 ? c1 : c2
        out += px(cx + Math.cos(ang) * d * 1.5, cy + Math.sin(ang) * d * 0.8, col, between(q, 0.2, 0.6))
      }
      for (let i = 0; i < 6; i++) out += px(cx + (q() - 0.5) * R * 2, cy + (q() - 0.5) * R, '#ffffff')
      return out
    }
    case 'galaxia': {
      const turn = q() * 2 * Math.PI
      const n = R * 16
      out += circle(cx, cy, R * 0.8, c0, 0.18)
      for (const arm of [0, Math.PI]) {
        for (let i = 0; i < n; i++) {
          const t = i / n
          const ang = turn + arm + t * 3.4 * Math.PI / 1.4
          const rad = R * 0.25 + t * R * 1.9 + (q() - 0.5) * R * 0.35 * (0.4 + t)
          out += px(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 0.45, t < 0.3 ? c0 : q() < 0.6 ? c1 : c2, 1 - t * 0.65)
        }
      }
      return out + disc(cx, cy, Math.max(1, Math.round(R / 5)), () => '#fffbe8')
    }
    case 'cometa': {
      const r = Math.max(2, Math.round(R / 3))
      for (let i = 0; i < R * 22; i++) {
        const t = q()
        const spread = 1 + t * R * 0.55
        out += px(cx + r + t * R * 4.5, cy + (q() - 0.5) * spread, t < 0.3 ? c0 : q() < 0.5 ? c1 : c2, (1 - t) * 0.8)
      }
      for (let i = 0; i < R * 4; i++) out += px(cx + r + i, cy - i * 0.12, c1, 0.5 * (1 - i / (R * 4)))
      return out + circle(cx, cy, r * 1.8, c1, 0.2) + disc(cx, cy, r, (nx, ny) => shade(c0, nx, ny))
    }
    case 'asteroides': {
      const n = int(q, 7, 12)
      for (let i = 0; i < n; i++) {
        const rr = 1 + Math.floor(q() * R / 4)
        const s = b.seed + i
        out += disc(Math.round(cx + (q() - 0.5) * R * 4), Math.round(cy + (q() - 0.5) * R * 1.6), rr,
          (nx, ny, x, y) => shade(noise(x + 99, y + 99, s) > 0.6 ? c1 : c0, nx, ny))
      }
      return out
    }
  }
}
const radius = (b: Body, max: number) => Math.max(3, Math.round(max * b.size))

// ═════════════════════════════════════════════════════════════════════════════
// Cenas
// ═════════════════════════════════════════════════════════════════════════════
// Ônibus espacial visto de lado, bico para a direita.
const SHIP = [
  '..ss..................',
  '..sWs.................',
  '..sWWs................',
  '...sWWs...............',
  '.ggWWWWWWWWWWWWWWW....',
  'gggWWWssssssssWWWBBW..',
  'gggWWWWWWWWWWWWWWWWWkk',
  '.ggWWWWWWWWuurWWWWWkk.',
  '..kkkkWWWWWWkkkkkkk...',
  '...ssWWWWkkk..........',
  '..sssssss.............',
]
const SHIP_PAL: Pal = { s: '#aab3c2', W: '#eef1f6', B: '#3a5f8f', k: '#454c5a', g: '#7b8496', u: '#3b6fd4', r: '#e0402a' }
const FLAME_A = ['...r', '.rYW', 'rYWW', '.rYW', '...r']
const FLAME_B = ['....', '..rW', '.rYW', '..rW', '....']
const FLAME_PAL: Pal = { r: '#e0402a', Y: '#ffb040', W: '#fff2a0' }

const STYLE = `
@keyframes sc { to { transform: translateX(-${W}px) } }
@keyframes tw { 0%,100% { opacity: 1 } 50% { opacity: .25 } }
@keyframes pul { 0%,100% { opacity: 1 } 50% { opacity: .55 } }
@keyframes blink { 0%,80% { opacity: 1 } 81%,100% { opacity: 0 } }
@keyframes orb { to { transform: rotate(360deg) } }
@keyframes bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-1px) } }
@keyframes fa { 0%,49% { opacity: 1 } 50%,100% { opacity: 0 } }
@keyframes fb { 0%,49% { opacity: 0 } 50%,100% { opacity: 1 } }
.tw { animation: tw 3s steps(3, end) infinite }
.pul { animation: pul 2s steps(4, end) infinite }
.beam { animation: fa .4s infinite }
.blink { animation: blink 1.5s infinite }
.bob { animation: bob 1.6s steps(2, end) infinite }
.fa { animation: fa .2s infinite }
.fb { animation: fb .2s infinite }
`
const svg = (css: string, body: string, alt: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 3}" height="${H * 3}" shape-rendering="crispEdges"><title>${alt}</title><style>${css}</style>${rect(0, 0, W, H, '#070a18')}${body}</svg>`

// Camadas de estrelas: cada uma repetida duas vezes para rolar sem emenda.
const LAYERS = [
  { n: 45, color: '#7a88b8', w: 1, dur: 60, seed: 11 },
  { n: 22, color: '#cfd8ff', w: 1, dur: 22, seed: 22 },
  { n: 7, color: '#ffffff', w: 3, dur: 6, seed: 33 },
].map(l => {
  const q = rng(l.seed)
  let s = ''
  for (let i = 0; i < l.n; i++) {
    const x = Math.floor(q() * W)
    const y = Math.floor(q() * H)
    // quatro cópias: deslocamento herdado + aceleração + uma volta nunca deixam buraco à direita
    for (let k = 0; k < 4; k++) s += rect(x + k * W, y, l.w, 1, l.color, l.w > 1 ? 0.7 : 1)
  }
  return { ...l, svg: s }
})
const WIDE: KindId[] = ['galaxia', 'nebulosa', 'asteroides']
export const passSeconds = (b: Body) => [8, 9, 11, 14][b.rarity]! + (WIDE.includes(b.kind) ? 2 : 0)

// Brilhos na cor da raridade, só para raro e lendário.
function sparkles(b: Body, cx: number, cy: number): string {
  if (b.rarity < 2) return ''
  const color = RARITY[b.rarity]!.color
  const q = rng(b.seed + 7)
  let out = ''
  for (let i = 0; i < (b.rarity === 3 ? 14 : 6); i++) {
    const a = q() * 2 * Math.PI
    const d = between(q, 15, 27)
    const x = Math.round(cx + Math.cos(a) * d)
    const y = Math.max(1, Math.min(H - 2, Math.round(cy + Math.sin(a) * d * 0.6)))
    const star = b.rarity === 3 ? px(x, y - 1, color) + px(x - 1, y, color) + px(x, y, '#ffffff') + px(x + 1, y, color) + px(x, y + 1, color) : px(x, y, color)
    out += `<g class="tw" style="animation-delay:-${(q() * 3).toFixed(2)}s">${star}</g>`
  }
  return out
}

const flames = (y: number) => `<g class="fa">${spr(FLAME_A, 10, y, FLAME_PAL)}</g><g class="fb">${spr(FLAME_B, 10, y, FLAME_PAL)}</g>`

// Astronauta (8x8) de frente para o corpo celeste, mochila à esquerda; dois quadros mexem braço e pernas.
const ASTRO_A = ['...WWW..', '..WWBBB.', '..WWBbB.', 'ggWWWWW.', 'ggWWuWWW', 'ggWWWW..', '..WW.WW.', '..gg..gg']
const ASTRO_B = ['...WWW..', '..WWBBB.', '..WWBbB.', 'ggWWWWWW', 'ggWWuW..', 'ggWWWW..', '..WWWW..', '...gggg.']
const ASTRO_PAL: Pal = { W: '#eef1f6', g: '#7b8496', B: '#3a5f8f', b: '#9fe0ff', u: '#d97757' }
const OUT = 2.5 // segundos para o astronauta sair da nave
export const BOARD = 1.5 // segundos para ele voltar antes da partida

// Sai da nave depois da chegada e fica flutuando. O fim do cabo (61,14) usa os mesmos tempos do astronauta,
// para os dois não se soltarem; a outra ponta fica por dentro do casco.
function spacewalk(mode: 'sai' | 'fora' | 'volta'): { css: string; cable: string; astro: string } {
  const go = mode === 'volta' ? `${BOARD}s ease-in-out 0s 1 reverse both` : `${OUT}s ease-in-out ${mode === 'sai' ? ARRIVE : -OUT}s 1 both`
  const float = `4s ease-in-out ${mode === 'sai' ? ARRIVE + OUT : 0}s infinite`
  const hover = mode === 'volta' ? '' : `, sway ${float}`
  const rest = 'path("M27 18 C32 4 48 24 61 14")'
  const css = `@keyframes exit { 0% { transform: translate(-34px,4px); opacity: 0 } 8% { opacity: 1 } 100% { transform: translate(0,0); opacity: 1 } }
@keyframes float { 0%,100% { transform: translate(0,0) } 50% { transform: translate(1px,-2px) } }
@keyframes reel { from { d: path("M27 18 C27 18 27 18 27 18") } to { d: ${rest} } }
@keyframes sway { 0%,100% { d: ${rest} } 50% { d: path("M27 18 C32 7 48 20 62 12") } }
@keyframes puff { from { transform: translate(0,0); opacity: .9 } to { transform: translate(-7px,4px); opacity: 0 } }
.exit { animation: exit ${go} } .float { animation: float ${float} } .cable { animation: reel ${go}${hover} }
.puff { animation: puff 1.5s linear infinite }
.ga { animation: fa 1.4s infinite } .gb { animation: fb 1.4s infinite }`
  const cable = `<path class="cable" d="M27 18 C32 4 48 24 61 14" fill="none" stroke="#8a93a6" stroke-width="0.7" shape-rendering="geometricPrecision"/>`
  const smoke = [0, 0.5, 1].map(t => `<g class="puff" style="animation-delay:-${t}s">${rect(59, 15, 2, 2, '#cfd8ff')}</g>`).join('')
  const astro = `<g class="exit"><g class="float">${smoke}<g class="ga">${spr(ASTRO_A, 60, 9, ASTRO_PAL)}</g><g class="gb">${spr(ASTRO_B, 60, 9, ASTRO_PAL)}</g></g></g>`
  return { css, cable, astro }
}

// ── Continuidade entre cenas ────────────────────────────────────────────────
// Cada cena começa de onde a anterior parou: estrelas pelo deslocamento `off` (px por camada) e o corpo
// pela posição. Aceleração e freada são parábolas, então a velocidade também não salta.
export type Off = number[]
const STILL: Off = [0, 0, 0]
const SPEED = LAYERS.map(l => W / l.dur) // px por segundo
const ACC = 1.5 // segundos para a nave ganhar velocidade
export const ARRIVE = 3 // segundos para frear
const EASE_IN = 'cubic-bezier(.33,0,.67,.33)' // t²
const EASE_OUT = 'cubic-bezier(.33,.67,.67,1)' // 1-(1-t)²
const wrap = (x: number) => ((x % W) + W) % W
// Quanto as estrelas andaram (em segundos de velocidade cheia) `u` segundos depois do começo do trecho.
function travelled(u: number, departing: boolean): number {
  if (!departing) return u
  const r = Math.max(0, u - BOARD)
  return r < ACC ? (r * r) / (2 * ACC) : r - ACC / 2
}
export const advance = (off: Off, u: number, departing: boolean): Off => SPEED.map((v, i) => wrap(off[i]! + v * travelled(u, departing)))
// Deslocamento em que as estrelas estacionam, freando a partir de `off`.
export const brake = (off: Off): Off => SPEED.map((v, i) => wrap(off[i]! + (v * ARRIVE) / 2))

const PASS_X = W + 28
const passSpan = () => PASS_X + 70
export const passX = (b: Body, u: number) => PASS_X - passSpan() * Math.min(1, Math.max(0, u / passSeconds(b)))
export const passV = (b: Body) => passSpan() / passSeconds(b)

const parkX = (b: Body) => (b.kind === 'cometa' ? 86 : 100)
// O corpo com luas e brilhos, igual na passagem e na parada. `age` mantém as órbitas na mesma fase.
function scenery(b: Body, cx: number, cy: number, age = 0): string {
  const R = radius(b, 14)
  let out = sparkles(b, cx, cy) + art(b, cx, cy, R)
  if (PLANETS.includes(b.kind)) {
    for (let i = 0; i < Math.min(3, b.moons); i++) {
      const d = Math.min(R + 4 + i * 3, 17)
      out += `<g style="transform-origin: ${cx}px ${cy}px; animation: orb ${(9 + i * 6)}s linear -${(i * 3 + age).toFixed(2)}s infinite">${disc(cx + d, cy, 1, (nx, ny) => shade('#c8c4bc', nx, ny))}</g>`
    }
  }
  return out
}

// Viagem: estrelas em paralaxe e um corpo cruzando a tela.
// Com `from` (partida de uma parada), o astronauta volta para a nave antes de ela arrancar.
export function travelSvg(b: Body, cy: number, off: Off = STILL, from: Body | null = null, age = 0): string {
  const wait = from ? BOARD : 0
  let css = STYLE + `@keyframes pass { to { transform: translateX(-${passSpan()}px) } } .pass { animation: pass ${passSeconds(b)}s linear ${wait}s 1 both }`
  const layers = LAYERS.map((l, i) => {
    css += `.l${i} { animation: sc ${l.dur}s linear ${from ? BOARD + ACC : 0}s infinite }`
    let g = `<g class="l${i}">${l.svg}</g>`
    if (from) {
      css += `@keyframes a${i} { to { transform: translateX(-${((SPEED[i]! * ACC) / 2).toFixed(2)}px) } } .a${i} { animation: a${i} ${ACC}s ${EASE_IN} ${BOARD}s 1 both }`
      g = `<g class="a${i}">${g}</g>`
    }
    g = `<g transform="translate(${-off[i]!.toFixed(2)},0)">${g}</g>`
    return from && i === 2 ? `<g class="ign">${g}</g>` : g
  })
  const walk = from ? spacewalk('volta') : null
  if (walk) {
    css += walk.css + `@keyframes leave { to { transform: translateX(-140px) } } .leave { animation: leave 3s ${EASE_IN} ${BOARD}s 1 both }
@keyframes ign { 0% { opacity: 0 } 100% { opacity: 1 } } .ign { animation: ign .4s linear ${BOARD}s 1 both }`
  }
  const old = from ? `<g class="leave">${scenery(from, parkX(from), 18, age)}</g>` : ''
  const ship = `<g class="bob">${spr(SHIP, 14, 13, SHIP_PAL)}<g class="ign">${flames(17)}</g></g>`
  const passing = `<g class="pass">${scenery(b, PASS_X, cy)}</g>`
  return svg(css, layers[0]! + layers[1]! + old + passing + layers[2]! + (walk?.cable ?? '') + ship + (walk?.astro ?? ''), t(`Nave passando por ${b.title}`, `Ship passing ${b.title}`))
}

// De onde a chegada começa: posição e velocidade do corpo na tela; `gone` é um corpo que já tinha passado.
export type Arrival = { x: number; y: number; v: number; age?: number; gone?: { body: Body; x: number; y: number } }
const FAR: Arrival = { x: PASS_X, y: 18, v: 50 }

// Chegada e parada: a nave continua à esquerda, o corpo vem de onde estava e a cena freia até parar.
export function idleSvg(b: Body | null, arriving: boolean | Arrival = true, off: Off = STILL): string {
  const from = typeof arriving === 'object' ? arriving : FAR
  let css = STYLE + `@keyframes off { 0%,70% { opacity: 1 } 100% { opacity: 0 } } .off { animation: off ${ARRIVE}s linear 1 both }`
  const layers = LAYERS.map((l, i) => {
    const d = (SPEED[i]! * ARRIVE) / 2
    css += `@keyframes br${i} { to { transform: translateX(-${d.toFixed(2)}px) } } .br${i} { animation: br${i} ${ARRIVE}s ${EASE_OUT} 1 both }`
    const g = `<g transform="translate(${-wrap(off[i]! - d).toFixed(2)},0)"><g class="br${i}">${l.svg}</g></g>`
    return i === 2 ? `<g class="off">${g}</g>` : g
  }).join('')
  let body = ''
  if (b) {
    const cx = parkX(b)
    const dur = Math.min(ARRIVE, Math.max(1, (2 * (from.x - cx)) / from.v))
    css += `@keyframes come { from { transform: translate(${(from.x - cx).toFixed(2)}px,${from.y - 18}px) } to { transform: translate(0,0) } } .come { animation: come ${dur.toFixed(2)}s ${EASE_OUT} 1 both }`
    body = `<g class="come">${scenery(b, cx, 18, from.age)}</g>`
    if (from.gone) {
      const g = from.gone
      css += `@keyframes gone { to { transform: translateX(-${(g.x + 40).toFixed(2)}px) } } .gone { animation: gone ${((g.x + 40) / from.v).toFixed(2)}s linear 1 both }`
      body = `<g class="gone">${scenery(g.body, g.x, g.y, from.age)}</g>` + body
    }
  }
  const walk = b ? spacewalk(arriving ? 'sai' : 'fora') : null
  css += walk?.css ?? ''
  // fora da chegada, as animações de uma vez só começam já no fim
  if (!arriving) css += `.come,.off,.br0,.br1,.br2,.gone { animation-delay: -60s } .blink { animation-delay: 0s }`
  const light = `<g class="lit"><g class="blink">${px(16, 13, '#5fd068')}</g></g>`
  css += `@keyframes lit { 0% { opacity: 0 } 100% { opacity: 1 } } .lit { animation: lit .3s linear ${arriving ? ARRIVE : -ARRIVE}s 1 both }`
  const ship = `<g class="bob">${spr(SHIP, 14, 13, SHIP_PAL)}<g class="off">${flames(17)}</g></g>${light}`
  return svg(css, layers + body + (walk?.cable ?? '') + ship + (walk?.astro ?? ''), b ? t(`Nave chegando em ${b.title}`, `Ship arriving at ${b.title}`) : t('Nave parada no espaço', 'Ship parked in space'))
}

// ═════════════════════════════════════════════════════════════════════════════
// Salvamento
// ═════════════════════════════════════════════════════════════════════════════
export type Save = {
  v: 2
  ly: number // anos-luz percorridos, somando a distância entre uma parada e a outra
  leg: number // distância da última viagem
  stops: number // paradas feitas
  dry: number // paradas seguidas sem raro ou lendário
  here: string | null // nome do objeto onde a nave está
  log: string[] // últimas paradas
  seen: string[] // nomes já visitados
  min: boolean // faixa minimizada
  lang: Lang
}
const n0 = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0)
export function normalize(raw: unknown): Save {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  // v1 guardava a posição no catálogo antigo (os objetos escritos à mão, na mesma ordem).
  const name = (v: unknown) => {
    const n = typeof v === 'number' ? HAND[v]?.name : v
    return typeof n === 'string' && INDEX.has(n) ? n : null
  }
  const v2 = r.v === 2
  return {
    v: 2,
    ly: v2 ? n0(r.ly) : 0, // a v1 contava por tempo, não por distância
    leg: v2 ? n0(r.leg) : 0,
    stops: n0(r.stops),
    dry: n0(r.dry),
    here: name(r.here),
    log: Array.isArray(r.log) ? r.log.filter((l): l is string => typeof l === 'string').slice(0, 5) : [],
    seen: Array.isArray(r.seen) ? [...new Set(r.seen.map(name).filter((n): n is string => n !== null))] : [],
    min: r.min === true,
    // salvamento de antes dos idiomas é de quem jogava em português
    lang: r.lang === 'en' || r.lang === 'pt' ? r.lang : r.v ? 'pt' : 'en',
  }
}
// Apaga o progresso e mantém as preferências.
export const reset = (s: Save): Save => ({ ...normalize(null), min: s.min, lang: s.lang })
// Sem parada anterior, a viagem começa na Terra.
const posOf = (name: string | null) => CATALOG[INDEX.get(name ?? 'Terra')!]!.p
// Estaciona no objeto `seed` do catálogo: conta a parada, a descoberta e a distância desde a parada anterior.
export function arrive(s: Save, seed: number): { body: Body; isNew: boolean } {
  const body = bodyOf(seed)
  const isNew = !s.seen.includes(body.name)
  if (isNew) s.seen.push(body.name)
  s.leg = distance(posOf(s.here), body.pos)
  s.ly += s.leg
  s.here = body.name
  s.stops += 1
  s.dry = body.rarity >= 2 ? 0 : s.dry + 1
  s.log = [`${KINDS[body.kind].icon} ${body.name}`, ...s.log].slice(0, 5)
  return { body, isNew }
}

// ═════════════════════════════════════════════════════════════════════════════
// Viagem em tempo real
// ═════════════════════════════════════════════════════════════════════════════
type Pass = { body: Body; start: number; dur: number; cy: number; departing: boolean; svg: string }
type World = {
  save: Save
  working: boolean
  pass: Pass | null
  off: Off // deslocamento das estrelas no começo da cena atual
  idleAt: number // quando a parada atual foi desenhada (fase das luas)
  arrival: Arrival | null
  idle: { key: string; svg: string }
  confirm: boolean // esperando confirmar o reset
  arrived: string | null // parada cuja chegada ainda deve ser animada
}
function nextSeed(w: World): number {
  const avoid = [w.pass?.body.seed ?? -1, INDEX.get(w.save.here ?? '') ?? -1]
  return pickSeed(new Set(w.save.seen), w.save.dry, avoid)
}
function startPass(w: World, now: number, from: Body | null = null) {
  const body = bodyOf(nextSeed(w))
  const cy = 14 + Math.floor(Math.random() * 9)
  const age = from && w.idleAt ? (now - w.idleAt) / 1000 : 0
  w.pass = { body, start: now, dur: passSeconds(body) + (from ? BOARD : 0), cy, departing: from !== null, svg: travelSvg(body, cy, w.off, from, age) }
}

async function change($: EngineInterface, w: World, fn: (s: Save) => Save | void) {
  try {
    const fresh = normalize(await $.store.get('save'))
    const out = fn(fresh) ?? fresh
    await $.store.set('save', out)
    w.save = out
  } catch {
    w.save = fn(w.save) ?? w.save
  }
  $.ui.invalidate('ui.render')
}

// ═════════════════════════════════════════════════════════════════════════════
// Hooks
// ═════════════════════════════════════════════════════════════════════════════
export const register: Register = on => {
  const w: World = { save: normalize(null), working: false, pass: null, off: [0, 0, 0], idleAt: 0, arrival: null, idle: { key: '', svg: '' }, confirm: false, arrived: null }

  on('session.start', async ($, e, next) => {
    try {
      w.save = normalize(await $.store.get('save'))
    } catch {
      // sem salvamento: começa do zero
    }
    $.clock.every(250, async () => {
      if (!w.working || !w.pass) return
      const now = await $.clock.now()
      if (now - w.pass.start < w.pass.dur * 1000) return
      w.off = advance(w.off, (now - w.pass.start) / 1000, w.pass.departing)
      startPass(w, now)
      $.ui.invalidate('ui.render')
    })
    $.ui.invalidate('ui.render')
    return next(e)
  })

  on('prompt.submit', ($, e, next) => {
    w.working = true
    w.arrived = null
    w.confirm = false
    $.ui.invalidate('ui.render')
    return next(e)
  })

  // Fim do turno: a nave para no corpo que está passando na tela.
  on('turn.complete', async ($, e, next) => {
    setLang(w.save.lang)
    if (e.agentId === undefined && w.working) {
      w.working = false
      // para no corpo que está na tela; se ele já passou do ponto de parada, segue saindo e vem outro
      let seed = w.pass?.body.seed
      let arrival: Arrival | null = null
      if (w.pass) {
        const p = w.pass
        const u = (await $.clock.now() - p.start) / 1000
        const t = u - (p.departing ? BOARD : 0)
        const x = passX(p.body, t)
        const v = passV(p.body)
        const age = Math.max(0, u)
        w.off = advance(w.off, u, p.departing)
        if (x >= parkX(p.body) + 4) arrival = { x, y: p.cy, v, age }
        else {
          seed = nextSeed(w)
          arrival = { x: PASS_X, y: 18, v, gone: { body: p.body, x, y: p.cy } }
        }
      }
      seed ??= nextSeed(w)
      w.arrival = arrival
      w.off = brake(w.off)
      w.pass = null
      let got: { body: Body; isNew: boolean } | null = null
      await change($, w, s => { got = arrive(s, seed!); w.arrived = `${s.here}|${s.stops}` })
      const g = got as { body: Body; isNew: boolean } | null
      if (g) {
        const rank = g.body.rarity >= 2 ? ` · ${t(RARITY[g.body.rarity]!.name, RARITY[g.body.rarity]!.en)}` : ''
        $.ui.toast(`🔭 ${g.isNew ? t('Nova descoberta', 'New discovery') : t('Parada repetida', 'Visited again')}: ${KINDS[g.body.kind].icon} ${g.body.title}${rank}`)
      }
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (e.surface !== 'vscode' && e.surface !== 'desktop')) return next(e)
    const { Box, Button, Svg, Text } = $.ui.resolve(e)
    const s = w.save
    setLang(s.lang)
    const working = e.props.isWorking
    if (working) {
      w.working = true
      // o primeiro trecho do turno parte de onde a nave estava estacionada
      if (!w.pass) startPass(w, await $.clock.now(), s.here !== null ? bodyOf(INDEX.get(s.here)!) : null)
    }
    const b = working ? bodyOf(w.pass!.body.seed) : s.here !== null ? bodyOf(INDEX.get(s.here)!) : null
    const tag = b ? `${KINDS[b.kind].icon} ${b.title}` : ''
    const status = working ? t(`🚀 Viajando · passando por ${tag}`, `🚀 Travelling · passing ${tag}`) : b ? t(`🛰 Estacionado em ${tag}`, `🛰 Parked at ${tag}`) : t('🛰 Nave pronta para a primeira viagem', '🛰 Ship ready for its first trip')
    const toggle = (
      <Button key="min" label={s.min ? t('▴ abrir', '▴ open') : t('▾ minimizar', '▾ minimize')} plain onPress={() => { w.arrived = null; w.idle.key = ''; return change($, w, f => { f.min = !f.min }) }} />
    )
    const badge = b ? <Text color={RARITY[b.rarity]!.color}>● {t(RARITY[b.rarity]!.name, RARITY[b.rarity]!.en)}</Text> : null
    const row = (text: string) => (
      <Box flexDirection="row" flexWrap="wrap" alignItems="center" gap={1}>
        <Text dimColor>{text}</Text>
        {badge}
        {toggle}
      </Box>
    )

    if (s.min) return row(status)

    if (working) {
      const p = w.pass!
      return (
        <Box flexDirection="column" gap={1}>
          <Svg source={p.svg} alt={t(`Nave em pixel art passando por ${b!.title}`, `Pixel art ship passing ${b!.title}`)} />
          {row(`${status} — ${b!.label}`)}
        </Box>
      )
    }

    const key = `${s.here}|${s.stops}`
    if (w.idle.key !== key) {
      w.idle = { key, svg: idleSvg(b, w.arrived === key ? (w.arrival ?? true) : false, w.off) }
      w.idleAt = await $.clock.now()
    }
    const seen = new Set(s.seen)
    return (
      <Box flexDirection="column" gap={1}>
        <Svg source={w.idle.svg} alt={b ? t(`Nave estacionada perto de ${b.title}`, `Ship parked near ${b.title}`) : t('Nave estacionada no espaço', 'Ship parked in space')} />
        {b ? (
          <Box flexDirection="column" gap={0}>
            <Box flexDirection="row" flexWrap="wrap" gap={1}>
              <Text bold>{tag} — {b.label}</Text>
              {badge}
              {toggle}
            </Box>
            <Text>{b.info.join(' · ')}</Text>
            <Text dimColor>💡 {b.fact}</Text>
          </Box>
        ) : row(status)}
        <Text dimColor>🧭 {t('última viagem', 'last trip')}: {fmtDist(s.leg)} · total: {fmtDist(s.ly)} · {num(s.stops)} {t('paradas', 'stops')} · 📖 {num(seen.size)}/{num(CATALOG.length)} {t('descobertos', 'discovered')}</Text>
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {RARITY.map((r, tier) => (
            <Text key={`r${tier}`} color={r.color}>● {t(r.plural, r.enPlural)} {TIERS[tier]!.filter(i => seen.has(CATALOG[i]!.name)).length}/{TIERS[tier]!.length}</Text>
          ))}
        </Box>
        <Box flexDirection="row" flexWrap="wrap" alignItems="center" gap={1}>
          <Button key="lang" label={t('🌐 English', '🌐 Português')} plain onPress={() => change($, w, f => { f.lang = f.lang === 'pt' ? 'en' : 'pt' })} />
          {w.confirm ? (
            <Text color="#ffb020">{t('Apagar todas as descobertas e distâncias?', 'Erase all discoveries and distances?')}</Text>
          ) : (
            <Button key="reset" label={t('↺ resetar histórico', '↺ reset history')} plain onPress={() => { w.confirm = true; $.ui.invalidate('ui.render') }} />
          )}
          {w.confirm ? <Button key="reset-yes" label={t('sim, apagar', 'yes, erase')} plain onPress={() => { w.confirm = false; w.arrived = null; w.idle.key = ''; return change($, w, reset) }} /> : null}
          {w.confirm ? <Button key="reset-no" label={t('cancelar', 'cancel')} plain onPress={() => { w.confirm = false; $.ui.invalidate('ui.render') }} /> : null}
        </Box>
      </Box>
    )
  })
}
