"""Gera hooks/catalog.ts a partir de bases astronômicas públicas.

Uso: python -I tools/build_catalog.py <pasta-com-os-dados>
Arquivos esperados na pasta (baixados com curl):
  hyg.csv  github.com/astronexus/HYG-Database (hygdata_v41.csv), CC BY-SA
  ngc.csv  github.com/mattiaverga/OpenNGC (NGC.csv), CC BY-SA
  exo.csv  NASA Exoplanet Archive, tabela ps (default_flag=1, sy_dist<400)
  ast.json / com.json  JPL Small-Body Database (asteroides > 90 km, cometas numerados)
  wd.csv   Wikidata: distâncias de objetos NGC/IC/M (code,dist,unit)
  wdn.csv  Wikidata: nebulosas (label,cls,dist,unit,ra,dec)
"""
import collections, csv, json, math, os, re, runpy, statistics, sys, zlib

DATA = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'hooks', 'catalog.ts')
AU = 1.581251e-5  # anos-luz
PC = 3.261564
COMUM, INCOMUM, RARO, LENDARIO = 0, 1, 2, 3

# Roda uma vez em português e, por dentro, outra em inglês; o nome em português é a identidade nas duas.
EN = globals().get('EN', False)
T = lambda pt, en: en if EN else pt
path = lambda f: os.path.join(DATA, f)
table = lambda f, **kw: list(csv.DictReader(open(path(f), encoding='utf-8'), **kw))


def br(n, dec=0):
    s = f'{n:,.{dec}f}'
    if EN:
        return s
    return s.replace(',', 'X').replace('.', ',').replace('X', '.')


def far(ly):
    ly_ = T('anos-luz', 'light-years')
    if ly >= 1e9:
        return f'{br(ly / 1e9, 1)} {T("bilhões de", "billion")} {ly_}'
    if ly >= 1e6:
        return f'{br(ly / 1e6, 1)} {T("milhões de", "million")} {ly_}'
    if ly >= 100:
        return f'{br(round(ly, -1))} {ly_}'
    return f'{br(ly, 1)} {ly_}'


def xyz(ra_deg, dec_deg, ly):
    ra, dec = math.radians(ra_deg), math.radians(dec_deg)
    return [ly * math.cos(dec) * math.cos(ra), ly * math.cos(dec) * math.sin(ra), ly * math.sin(dec)]


def orbit(a_au, ang_deg):
    a = math.radians(ang_deg)
    return [a_au * AU * math.cos(a), a_au * AU * math.sin(a), 0.0]


def sexa(s, hours):
    sign = -1 if s.startswith('-') else 1
    h, m, sec = (float(v) for v in s.lstrip('+-').split(':'))
    return sign * (h + m / 60 + sec / 3600) * (15 if hours else 1)


hyg = table('hyg.csv')
exo = table('exo.csv')
ngc = table('ngc.csv', delimiter=';')

# ── posição e raridade dos 72 objetos escritos à mão ────────────────────────
curated = {}


# Famoso é comum. Só o pouco conhecido sobe de nível (lendários vêm todos de exotic.py).
CUR_RARO = {'PSR J1748−2446ad', 'PSR B1919+21', 'TON 618'}
CUR_INCOMUM = {'Troianos de Júpiter', 'Nuvem de Oort', 'Cometa Shoemaker–Levy 9', 'Sirius B', 'Eta Carinae', 'Estrela de Barnard',
               'TRAPPIST-1', 'TRAPPIST-1e', '51 Pegasi b', '55 Cancri e', 'HD 189733 b', 'WASP-12b', 'Kepler-16b', 'K2-18b', 'Kepler-22b',
               'TOI-700 d', 'Cygnus X-1', 'Galáxia Roda de Carro'}


def cur(name, pos, _):
    curated[name] = (pos, RARO if name in CUR_RARO else INCOMUM if name in CUR_INCOMUM else COMUM)


ang = lambda n: zlib.crc32(n.encode()) % 360
for name, au, rar, host in [
    ('Mercúrio', .387, 1, None), ('Vênus', .723, 1, None), ('Terra', 1, 3, None), ('Lua', 1.00257, 1, 'Terra'),
    ('Marte', 1.524, 1, None), ('Júpiter', 5.203, 2, None), ('Saturno', 9.54, 2, None), ('Urano', 19.19, 1, None),
    ('Netuno', 30.07, 1, None), ('Plutão', 39.48, 2, None), ('Io', 5.2058, 1, 'Júpiter'), ('Europa', 5.2075, 2, 'Júpiter'),
    ('Titã', 9.548, 2, 'Saturno'), ('Encélado', 9.5416, 2, 'Saturno'), ('Cinturão de Asteroides', 2.7, 0, None),
    ('Cinturão de Kuiper', 43, 0, None), ('Troianos de Júpiter', 5.2, 1, None), ('Nuvem de Oort', 10000, 2, None),
    ('Cometa Halley', 17.9, 2, None), ('Cometa Hale-Bopp', 186, 2, None), ('Cometa 67P/Churyumov–Gerasimenko', 3.46, 1, None),
    ('Cometa Shoemaker–Levy 9', 5.21, 2, 'Júpiter'), ('Cometa NEOWISE', 358, 2, None), ('Sol', 0, 1, None),
]:
    cur(name, orbit(au, ang(host or name)), rar)

stars_by_name = {r['proper']: r for r in hyg if r['proper']}
star_pos = lambda r: xyz(float(r['ra']) * 15, float(r['dec']), float(r['dist']) * PC)
for name, hname, rar in [
    ('Proxima Centauri', 'Proxima Centauri', 2), ('Alfa Centauri A', 'Rigil Kentaurus', 1), ('Sirius', 'Sirius', 1),
    ('Sirius B', 'Sirius', 2), ('Betelgeuse', 'Betelgeuse', 2), ('Rigel', 'Rigel', 1), ('Vega', 'Vega', 1),
    ('Polaris', 'Polaris', 1), ('Antares', 'Antares', 1), ('Estrela de Barnard', "Barnard's Star", 1),
    ('Aldebaran', 'Aldebaran', 0), ('Arcturus', 'Arcturus', 0),
]:
    cur(name, star_pos(stars_by_name[hname]), rar)

exo_by_name = {r['pl_name']: r for r in exo}
exo_pos = lambda r: xyz(float(r['ra']), float(r['dec']), float(r['sy_dist']) * PC)
for name, ename, rar in [
    ('Proxima Centauri b', 'Proxima Cen b', 2),
    ('51 Pegasi b', '51 Peg b', 1), ('55 Cancri e', '55 Cnc e', 1), ('HD 189733 b', 'HD 189733 b', 1),
    ('Kepler-16b', 'Kepler-16 b', 2), ('K2-18b', 'K2-18 b', 2), ('Kepler-22b', 'Kepler-22 b', 1), ('TOI-700 d', 'TOI-700 d', 1),
]:
    cur(name, exo_pos(exo_by_name[ename]), rar)

ngc_by = {r['Name']: r for r in ngc}
ngc_radec = lambda r: (sexa(r['RA'], True), sexa(r['Dec'], False))
for name, code, ly, rar in [
    ('Nebulosa de Órion', 'NGC1976', 1344, 2), ('Nebulosa da Águia', 'NGC6611', 7000, 3), ('Nebulosa do Caranguejo', 'NGC1952', 6500, 2),
    ('Nebulosa do Anel', 'NGC6720', 2500, 1), ('Nebulosa Cabeça de Cavalo', 'IC0434', 1400, 2), ('Nebulosa da Hélice', 'NGC7293', 650, 1),
    ('Nebulosa da Tarântula', 'NGC2070', 160000, 2), ('Nebulosa de Carina', 'NGC3372', 7500, 2), ('Nebulosa Olho de Gato', 'NGC6543', 3300, 1),
    ('Andrômeda', 'NGC0224', 2.5e6, 3), ('Galáxia do Triângulo', 'NGC0598', 2.7e6, 2), ('Galáxia do Rodamoinho', 'NGC5194', 2.3e7, 2),
    ('Galáxia do Sombrero', 'NGC4594', 3e7, 2),
]:
    cur(name, xyz(*ngc_radec(ngc_by[code]), ly), rar)

for name, ra, dec, ly, rar in [
    ('TRAPPIST-1', 346.622, -5.041, 40.7, 2), ('TRAPPIST-1e', 346.622, -5.041, 40.7, 2),
    ('Eta Carinae', 161.26, -59.68, 7500, 2), ('WASP-12b', 97.64, 29.67, 1400, 1), ('Grande Nuvem de Magalhães', 80.9, -69.76, 160000, 2),
    ('Galáxia Roda de Carro', 9.42, -33.72, 5e8, 2), ('Via Láctea', 266.42, -29.01, 26000, 3), ('Sagitário A*', 266.42, -29.01, 26000, 3),
    ('M87*', 187.71, 12.39, 5.5e7, 3), ('Cygnus X-1', 299.59, 35.2, 7200, 2), ('TON 618', 187.1, 31.48, 1e10, 3),
    ('Pulsar do Caranguejo', 83.63, 22.01, 6500, 2), ('PSR B1919+21', 290.44, 21.89, 1000, 3),
    ('PSR J1748−2446ad', 267.02, -24.78, 18000, 2), ('Pulsar de Vela', 128.84, -45.18, 950, 2),
]:
    cur(name, xyz(ra, dec, ly), rar)

# ── frases ──────────────────────────────────────────────────────────────────
GENERAL = {
    'rochoso': ['Sem vento nem chuva, uma cratera pode durar bilhões de anos.', 'Planetas rochosos se formam perto da estrela, onde o gelo não resiste.',
                'Muitos planetas assim mostram sempre a mesma face para a estrela, como a Lua para nós.', 'Um planeta mais pesado que a Terra e menor que Netuno é chamado de superterra.',
                'Ninguém nunca viu a superfície de um exoplaneta rochoso: o que se sabe vem da sombra ou do puxão que ele dá na estrela.'],
    'lava': ['Tão perto da estrela que a rocha derrete.', 'Pode chover pedra: a rocha evapora de um lado e condensa do outro.', 'À noite, mares de lava brilhariam no escuro.'],
    'gelo': ['Por baixo do gelo pode existir um oceano líquido.', 'Nesse frio, o nitrogênio cai como neve.', 'Gelo, a essa temperatura, é duro como rocha.'],
    'gasoso': ['Não há chão: descendo, o gás só fica cada vez mais denso.', 'Gigantes gasosos desviam cometas e bagunçam o sistema ao redor.',
               'Muitos gigantes encontrados orbitam mais perto da estrela que Mercúrio do Sol, algo que ninguém esperava.', 'Acredita-se que gigantes se formam longe e depois migram para perto.',
               'Planetas entre a Terra e Netuno são dos mais comuns na galáxia, e não temos nenhum.', 'Uma tempestade num mundo assim pode durar séculos.'],
    'estrela': ['A luz que sai do núcleo leva milhares de anos para chegar à superfície.', 'Toda estrela é um equilíbrio: a gravidade aperta e o calor do núcleo empurra de volta.', 'Toda estrela funde hidrogênio; quanto maior, mais rápido ela queima.',
                'Estrelas pequenas vivem trilhões de anos; as gigantes, só alguns milhões.', 'Os elementos do seu corpo foram forjados dentro de estrelas.',
                'Mais da metade das estrelas parecidas com o Sol tem companheira.', 'A cor de uma estrela entrega a temperatura: azul é quente, vermelha é fria.',
                'As constelações são só um efeito de perspectiva: as estrelas delas costumam estar muito distantes entre si.'],
    'anabranca': ['É o núcleo que sobrou de uma estrela sem combustível.', 'Uma colher de chá dela pesaria toneladas.', 'Daqui a bilhões de anos o Sol também vira uma.'],
    'asteroides': ['Ao contrário dos filmes, os asteroides ficam muito longe uns dos outros.', 'Asteroides são sobras de planetas que nunca se formaram.',
                   'Muitos são pilhas de entulho seguradas por uma gravidade fraquíssima.', 'Alguns guardam material intocado desde o começo do Sistema Solar.',
                   'Pular num corpo desse tamanho te levaria muito mais alto que na Terra.', 'Meteoritos são, quase sempre, pedaços de asteroides que caíram aqui.'],
    'cometa': ['A cauda aponta sempre para longe do Sol, empurrada pelo vento solar.', 'Cometas são bolas de gelo sujo.', 'Longe do Sol, um cometa não tem cauda nenhuma.',
               'Cada passagem perto do Sol gasta um pouco do cometa.', 'Chuvas de meteoros são a poeira que cometas deixaram pelo caminho.'],
    'galaxia': ['Galáxias colidem, mas as estrelas quase nunca se tocam.', 'Quase toda galáxia grande tem um buraco negro gigante no centro.',
                'A maior parte da massa de uma galáxia é matéria escura, que ninguém vê.', 'Os braços espirais são ondas de densidade, não estruturas fixas.',
                'Galáxias elípticas costumam ter estrelas velhas e quase nenhum gás.', 'Há mais galáxias no universo observável que segundos numa vida de mil anos.'],
    'nebulosa': ['Apesar das cores, uma nebulosa é mais rarefeita que o melhor vácuo de laboratório.', 'Nebulosas planetárias não têm nada a ver com planetas: o nome é um engano antigo.',
                 'O gás de hoje pode ser a estrela e o planeta de amanhã.', 'As cores das fotos revelam quais elementos estão ali.'],
}


GENERAL_EN = {
    'rochoso': ['With no wind or rain, a crater can last billions of years.', 'Rocky planets form close to their star, where ice cannot survive.',
                'Many planets like this always show the same face to their star, as the Moon does to us.', 'A planet heavier than Earth and smaller than Neptune is called a super-Earth.',
                'Nobody has ever seen the surface of a rocky exoplanet: what we know comes from the shadow or the tug it gives its star.'],
    'lava': ['So close to its star that rock melts.', 'It may rain rock: stone evaporates on one side and condenses on the other.', 'At night, seas of lava would glow in the dark.'],
    'gelo': ['Under the ice there may be a liquid ocean.', 'In this cold, nitrogen falls as snow.', 'At this temperature, ice is as hard as rock.'],
    'gasoso': ['There is no ground: going down, the gas just gets denser and denser.', 'Gas giants deflect comets and stir up the system around them.',
               'Many of the giants we found orbit closer to their star than Mercury does to the Sun, which nobody expected.', 'Giants are thought to form far out and then migrate inward.',
               'Planets between Earth and Neptune in size are among the most common in the galaxy, and we have none.', 'A storm on a world like this can last for centuries.'],
    'estrela': ['Light from the core takes thousands of years to reach the surface.', 'Every star is a balance: gravity squeezes and the heat of the core pushes back.', 'Every star starts by fusing hydrogen; the bigger it is, the faster it burns.',
                'Small stars live for trillions of years; giants, only a few million.', 'The elements in your body were forged inside stars.',
                'More than half of Sun-like stars have a companion.', 'A star\'s colour gives away its temperature: blue is hot, red is cold.',
                'Constellations are a trick of perspective: their stars are usually very far from one another.'],
    'anabranca': ['It is the core left over from a star that ran out of fuel.', 'A teaspoon of it would weigh tonnes.', 'Billions of years from now, the Sun will become one too.'],
    'asteroides': ['Unlike in the movies, asteroids are very far from one another.', 'Asteroids are leftovers of planets that never formed.',
                   'Many are rubble piles held together by very weak gravity.', 'Some hold material untouched since the birth of the Solar System.',
                   'Jumping on a body this size would take you far higher than on Earth.', 'Meteorites are almost always pieces of asteroids that fell here.'],
    'cometa': ['The tail always points away from the Sun, pushed by the solar wind.', 'Comets are dirty snowballs.', 'Far from the Sun, a comet has no tail at all.',
               'Each pass near the Sun uses up a bit of the comet.', 'Meteor showers are the dust comets left along the way.'],
    'galaxia': ['Galaxies collide, but their stars almost never touch.', 'Almost every large galaxy has a giant black hole at its centre.',
                'Most of a galaxy\'s mass is dark matter, which nobody can see.', 'Spiral arms are density waves, not fixed structures.',
                'Elliptical galaxies usually have old stars and hardly any gas.', 'There are more galaxies in the observable universe than seconds in a thousand-year life.'],
    'nebulosa': ['Despite the colours, a nebula is thinner than the best laboratory vacuum.', 'Planetary nebulae have nothing to do with planets: the name is an old mistake.',
                 'Today\'s gas may be tomorrow\'s star and planet.', 'The colours in photos reveal which elements are there.'],
}


def fact(name, kind, data):
    pool = [d for d in data if d] + T(GENERAL, GENERAL_EN)[kind]
    return pool[zlib.crc32((name + '?').encode()) % len(pool)]


def era(ly):
    t = far(ly).replace(T('anos-luz', 'light-years'), T('anos', 'years'))
    if ly > 4.6e9:
        return T(f'Essa luz saiu há {t}: a Terra ainda nem existia.', f'This light left {t} ago: Earth did not even exist yet.')
    if ly > 6e8:
        return T(f'Essa luz saiu há {t}, antes de existirem animais na Terra.', f'This light left {t} ago, before there were animals on Earth.')
    if ly > 2.4e8:
        return T(f'Essa luz saiu há {t}, antes do primeiro dinossauro.', f'This light left {t} ago, before the first dinosaur.')
    if ly > 6.6e7:
        return T(f'Quando essa luz saiu de lá, há {t}, os dinossauros ainda andavam pela Terra.', f'When this light set out, {t} ago, dinosaurs still walked the Earth.')
    if ly > 3e5:
        return T(f'Essa luz saiu há {t}: os dinossauros já tinham sumido e os humanos modernos nem existiam.', f'This light left {t} ago: dinosaurs were gone and modern humans did not exist yet.')
    if ly > 5000:
        return T(f'Essa luz saiu há cerca de {br(round(ly, -1))} anos, antes das pirâmides do Egito.', f'This light left about {br(round(ly, -1))} years ago, before the pyramids of Egypt.')
    n = br(ly, 0 if ly >= 10 else 1)
    return T(f'A luz que se vê hoje saiu de lá há cerca de {n} anos.', f'The light you see today left about {n} years ago.')


# ── objetos gerados ─────────────────────────────────────────────────────────
out = []


def add(k, name, rar, pos, at, info, fact, c=None, size=0.75, ring=False, label=None, shown=None):
    e = {'k': k, 'n': shown or name, 'name': name, 'r': rar, 'p': pos, 'at': at, 'info': info, 'fact': fact, 'size': round(size, 2)}
    if label:
        e['label'] = label
    if c:
        e['c'] = c
    if ring:
        e['ring'] = True
    out.append(e)


def pick_palette(name, pals):
    return pals[zlib.crc32(name.encode()) % len(pals)]


ROCK = [['#b07a52', '#7a5236', '#d8b090'], ['#9a9a9a', '#6a6a6a', '#c8c8c8'], ['#c8643a', '#8a3a22', '#e8a070'], ['#a89060', '#706040', '#c8b080']]
ICE = [['#cfe8f4', '#8ab8d0', '#ffffff'], ['#d8d0f0', '#9a90c8', '#ffffff'], ['#bfe8e0', '#78b0a8', '#ffffff']]
LAVA = [['#3a1a14', '#ff6a1a', '#ffd94a'], ['#2a2228', '#ff4a2a', '#ffb040']]
GAS = [['#d8b088', '#b07a50', '#f0d8b8', '#c8322a'], ['#8ab0d8', '#5a80b8', '#c8e0f4', '#ffffff'], ['#c8a0d8', '#8a60b0', '#f0d8f8', '#ff6a8a'],
       ['#a8c878', '#709a50', '#d8f0b8', '#ffd94a'], ['#e8c860', '#b89030', '#f8e8a0', '#ff8a3a']]
NEB = [['#ff5a8a', '#8a4fd8', '#6fd0ff'], ['#3fd0a0', '#2a6ad0', '#ffd94a'], ['#ff8a3a', '#c8322a', '#ffd94a'], ['#c060f0', '#3a8ad8', '#ff6ab0']]
GAL = [['#fff2c8', '#a8c8ff', '#6a8ad8'], ['#ffe0a8', '#ffb0d0', '#a87ad8'], ['#fff2c8', '#c8a878', '#8a6a4a']]

# Exoplanetas
METHOD = {'Transit': ('trânsito', 'transit'), 'Radial Velocity': ('velocidade radial', 'radial velocity'), 'Imaging': ('imagem direta', 'direct imaging'),
          'Microlensing': ('microlente gravitacional', 'gravitational microlensing'), 'Transit Timing Variations': ('variação no tempo dos trânsitos', 'transit timing variations'),
          'Astrometry': ('astrometria', 'astrometry')}
f = lambda r, k: float(r[k]) if r[k] else None
skip_exo = {'Proxima Cen b', 'TRAPPIST-1 e', '51 Peg b', '55 Cnc e', 'HD 189733 b', 'Kepler-16 b', 'K2-18 b', 'Kepler-22 b', 'TOI-700 d', 'WASP-12 b'}
pool = sorted((r for r in exo if r['pl_name'] not in skip_exo and r['disc_year'] and (r['pl_rade'] or r['pl_bmasse'])), key=lambda r: float(r['sy_dist']))
temperate = [r for r in pool if (f(r, 'pl_rade') or 99) < 1.8 and 180 <= (f(r, 'pl_eqt') or 0) <= 320]
hot = sorted((r for r in pool if r['pl_eqt']), key=lambda r: -float(r['pl_eqt']))[:25]
big = sorted((r for r in pool if r['pl_rade']), key=lambda r: -float(r['pl_rade']))[:15]
first = sorted(pool, key=lambda r: int(r['disc_year']))[:30]
special = {r['pl_name']: r for r in temperate + hot + big + first}
chosen = dict(special)
for r in pool:
    if len(chosen) >= 210:
        break
    chosen.setdefault(r['pl_name'], r)
for name, r in chosen.items():
    rad, mass, teq, per = f(r, 'pl_rade'), f(r, 'pl_bmasse'), f(r, 'pl_eqt'), f(r, 'pl_orbper')
    ly = float(r['sy_dist']) * PC
    gas = rad >= 1.8 if rad else mass >= 5
    kind = 'gasoso' if gas else 'lava' if teq and teq > 1000 else 'gelo' if teq and teq < 180 else 'rochoso'
    info = []
    if rad:
        info.append(T(f'📏 {br(rad, 1)} vezes o raio da Terra', f'📏 {br(rad, 1)} times Earth\'s radius'))
    if mass:
        # sem raio medido, o que se conhece costuma ser só a massa mínima
        info.append(f'⚖ {"~" if rad else T("massa mínima ", "minimum mass ")}{br(mass, 1 if mass < 20 else 0)} {T("massas da Terra", "Earth masses")}')
    if per:
        info.append(T(f'🕐 um ano dura {br(per, 1)} dias', f'🕐 a year lasts {br(per, 1)} days') if per < 1000 else T(f'🕐 um ano dura {br(per / 365.25, 1)} anos', f'🕐 a year lasts {br(per / 365.25, 1)} years'))
    if teq:
        info.append(f'🌡 ~{br(teq - 273.15)} °C ({T("estimada", "estimated")})')
    how = T(*METHOD.get(r['discoverymethod'], ('outra técnica', 'another technique')))
    temp = r in temperate
    if temp:
        info.append(T('🌱 temperatura parecida com a da Terra', '🌱 temperature similar to Earth\'s'))
    odd = r['discoverymethod'] in ('Imaging', 'Microlensing', 'Pulsar Timing', 'Astrometry') or (teq or 0) >= 2000
    data = [T(f'Descoberto em {r["disc_year"]} pelo método de {how}.', f'Discovered in {r["disc_year"]} using {how}.'), era(ly)]
    if per and per < 2:
        data.append(T(f'Um ano lá dura só {br(per * 24, 1)} horas: daria {br(365.25 / per)} aniversários por ano terrestre.', f'A year there lasts only {br(per * 24, 1)} hours: that is {br(365.25 / per)} birthdays per Earth year.'))
    elif per and per < 200:
        data.append(T(f'Lá você faria {br(365.25 / per, 1)} aniversários a cada ano da Terra.', f'There you would have {br(365.25 / per, 1)} birthdays every Earth year.'))
    if rad and rad > 1.5:
        data.append(T(f'Caberiam umas {br(rad ** 3)} Terras dentro dele.', f'About {br(rad ** 3)} Earths would fit inside it.'))
    if teq and teq - 273 > 660:
        data.append(T(f'É quente o bastante para derreter {"ferro" if teq - 273 > 1538 else "alumínio"}.', f'It is hot enough to melt {"iron" if teq - 273 > 1538 else "aluminium"}.'))
    why, text = None, None
    if r['discoverymethod'] == 'Imaging':
        why, text = T('Planeta fotografado', 'Photographed planet'), T('Quase todo exoplaneta é achado por sinais indiretos; este apareceu numa imagem.', 'Almost every exoplanet is found through indirect signals; this one showed up in an image.')
    elif r['discoverymethod'] == 'Microlensing':
        why, text = T('Achado por microlente', 'Found by microlensing'), T('Só foi percebido porque a gravidade dele entortou a luz de uma estrela ao fundo, uma única vez.', 'It was noticed only because its gravity bent the light of a background star, just once.')
    elif r['discoverymethod'] == 'Pulsar Timing':
        why, text = T('Planeta de pulsar', 'Pulsar planet'), T('Orbita o cadáver de uma estrela, e foi achado por atrasos nos pulsos dele.', 'It orbits the corpse of a star, and was found through delays in its pulses.')
    elif r['discoverymethod'] == 'Astrometry':
        why, text = T('Achado pelo balanço da estrela', 'Found by the star\'s wobble'), T('Foi descoberto medindo a estrela rebolar no céu, um método que quase nunca dá certo.', 'It was found by measuring its star wobbling in the sky, a method that almost never works.')
    elif odd:
        why, text = T('Mundo ultraquente', 'Ultra-hot world'), T(f'Perto de {br(round(teq - 273.15, -1))} °C, quente o bastante para vaporizar metais.', f'Close to {br(round(teq - 273.15, -1))} °C, hot enough to vaporise metals.')
    add(kind, name, RARO if odd else INCOMUM if temp or ly < 60 else COMUM, exo_pos(r), far(ly), info, text or fact(name, kind, data),
        pick_palette(name, {'gasoso': GAS, 'lava': LAVA, 'gelo': ICE, 'rochoso': ROCK}[kind]),
        max(0.55, min(1, 0.55 + (rad or 1) / 30)),
        label=why or None if not gas or (rad and rad >= 6) or (not rad and mass >= 50) else T('Mini-Netuno', 'Mini-Neptune') if (rad and rad < 3.5) or (not rad and mass < 10) else T('Planeta tipo Netuno', 'Neptune-like planet'))

# Estrelas com nome próprio
CON = dict(x.split(':') for x in (
    'And:Andrômeda,Ant:Máquina Pneumática,Aps:Ave-do-Paraíso,Aqr:Aquário,Aql:Águia,Ara:Altar,Ari:Áries,Aur:Cocheiro,Boo:Boieiro,Cae:Cinzel,'
    'Cam:Girafa,Cnc:Câncer,CVn:Cães de Caça,CMa:Cão Maior,CMi:Cão Menor,Cap:Capricórnio,Car:Carina,Cas:Cassiopeia,Cen:Centauro,Cep:Cefeu,'
    'Cet:Baleia,Cha:Camaleão,Cir:Compasso,Col:Pomba,Com:Cabeleira de Berenice,CrA:Coroa Austral,CrB:Coroa Boreal,Crv:Corvo,Crt:Taça,Cru:Cruzeiro do Sul,'
    'Cyg:Cisne,Del:Golfinho,Dor:Dourado,Dra:Dragão,Equ:Cavalo Menor,Eri:Erídano,For:Fornalha,Gem:Gêmeos,Gru:Grou,Her:Hércules,Hor:Relógio,Hya:Hidra,'
    'Hyi:Hidra Macho,Ind:Índio,Lac:Lagarto,Leo:Leão,LMi:Leão Menor,Lep:Lebre,Lib:Libra,Lup:Lobo,Lyn:Lince,Lyr:Lira,Men:Mesa,Mic:Microscópio,'
    'Mon:Unicórnio,Mus:Mosca,Nor:Esquadro,Oct:Oitante,Oph:Ofiúco,Ori:Órion,Pav:Pavão,Peg:Pégaso,Per:Perseu,Phe:Fênix,Pic:Pintor,Psc:Peixes,'
    'PsA:Peixe Austral,Pup:Popa,Pyx:Bússola,Ret:Retículo,Sge:Flecha,Sgr:Sagitário,Sco:Escorpião,Scl:Escultor,Sct:Escudo,Ser:Serpente,Sex:Sextante,'
    'Tau:Touro,Tel:Telescópio,Tri:Triângulo,TrA:Triângulo Austral,Tuc:Tucano,UMa:Ursa Maior,UMi:Ursa Menor,Vel:Vela,Vir:Virgem,Vol:Peixe Voador,Vul:Raposa'
).split(','))
CON_EN = dict(zip(CON, (
    'Andromeda,Antlia,Apus,Aquarius,Aquila,Ara,Aries,Auriga,Boötes,Caelum,Camelopardalis,Cancer,Canes Venatici,Canis Major,Canis Minor,Capricornus,'
    'Carina,Cassiopeia,Centaurus,Cepheus,Cetus,Chamaeleon,Circinus,Columba,Coma Berenices,Corona Australis,Corona Borealis,Corvus,Crater,Crux,Cygnus,'
    'Delphinus,Dorado,Draco,Equuleus,Eridanus,Fornax,Gemini,Grus,Hercules,Horologium,Hydra,Hydrus,Indus,Lacerta,Leo,Leo Minor,Lepus,Libra,Lupus,Lynx,'
    'Lyra,Mensa,Microscopium,Monoceros,Musca,Norma,Octans,Ophiuchus,Orion,Pavo,Pegasus,Perseus,Phoenix,Pictor,Pisces,Piscis Austrinus,Puppis,Pyxis,'
    'Reticulum,Sagitta,Sagittarius,Scorpius,Sculptor,Scutum,Serpens,Sextans,Taurus,Telescopium,Triangulum,Triangulum Australe,Tucana,Ursa Major,'
    'Ursa Minor,Vela,Virgo,Volans,Vulpecula').split(',')))
assert len(CON_EN) == len(CON) and CON_EN['Ori'] == 'Orion' and CON_EN['Vul'] == 'Vulpecula'
con = lambda k: T(CON, CON_EN)[k]
SPEC = {'O': ['#5a88ff', '#c8dcff'], 'B': ['#8ab0ff', '#e8f0ff'], 'A': ['#c8d8f0', '#ffffff'], 'F': ['#f0d890', '#fffbe8'],
        'G': ['#ffc81a', '#fff2a0'], 'K': ['#ff8a1a', '#ffc07a'], 'M': ['#e0402a', '#ff8a6a']}
COLOR = T({'O': 'azul', 'B': 'azul-branca', 'A': 'branca', 'F': 'branco-amarelada', 'G': 'amarela', 'K': 'laranja', 'M': 'vermelha'},
          {'O': 'blue', 'B': 'blue-white', 'A': 'white', 'F': 'yellow-white', 'G': 'yellow', 'K': 'orange', 'M': 'red'})
used = {'Sol', 'Proxima Centauri', 'Rigil Kentaurus', 'Sirius', 'Betelgeuse', 'Rigel', 'Vega', 'Polaris', 'Antares', "Barnard's Star", 'Aldebaran', 'Arcturus'}
named = sorted((r for r in hyg if r['proper'] and r['proper'] not in used and float(r['dist']) < 100000 and r['spect']), key=lambda r: float(r['mag']))
for r in named[:230]:
    sp, ly, mag = r['spect'], float(r['dist']) * PC, float(r['mag'])
    m = re.match(r'^D[ABCOQZ]?', sp)
    cls = sp[0].upper() if sp[0].upper() in SPEC else None
    if not cls and not m:
        continue
    lum = re.search(r'(Ia|Ib|III|II|IV|V|I)', sp[2:])
    lum = lum.group(1) if lum else ''
    name = r['proper']
    info = []
    if m:
        kind, color, size, desc, rar = 'anabranca', ['#c8dcff', '#f8fbff'], 0.6, T('anã branca', 'white dwarf'), RARO
    else:
        kind, color = 'estrela', SPEC[cls]
        role, size = (('supergigante', 1) if lum in ('Ia', 'Ib', 'I') else ('gigante', 0.9) if lum in ('II', 'III')
                      else ('subgigante', 0.8) if lum == 'IV' else ('estrela', 0.55 + 'MKGFABO'.index(cls) * 0.05))
        desc = T(f'{role} {COLOR[cls]}', f"{COLOR[cls]} {dict(supergigante='supergiant', gigante='giant', subgigante='subgiant', estrela='star')[role]}")
        rar = COMUM if mag < 2 else INCOMUM if role == 'supergigante' or ly < 30 else COMUM
    info.append(f'✦ {desc} ({sp})')
    if r['con'] in CON:
        info.append(f'🔭 {T("constelação", "constellation")}: {con(r["con"])}')
    if r['lum']:
        L = float(r['lum'])
        info.append(T(f'💡 {br(L, 1 if L < 10 else 0)} vezes o brilho do Sol', f'💡 {br(L, 1 if L < 10 else 0)} times as bright as the Sun'))
    info.append(T('👁 visível a olho nu', '👁 visible to the naked eye') if mag <= 6 else T('🔭 só com telescópio', '🔭 telescope only'))
    data = [era(ly), T(f'De carro, a 100 km/h, a viagem até lá levaria {br(ly * 10.8, 0)} milhões de anos.', f'Driving at 100 km/h, the trip there would take {br(ly * 10.8, 0)} million years.')]
    if r['lum'] and float(r['lum']) > 50:
        data.append(T(f'Se trocasse de lugar com o Sol, a Terra receberia {br(float(r["lum"]))} vezes mais luz.', f'If it swapped places with the Sun, Earth would get {br(float(r["lum"]))} times more light.'))
    add(kind, name, rar, star_pos(r), far(ly), info, fact(name, kind, data), color, size)

# Asteroides
ast = json.load(open(path('ast.json'), encoding='utf-8'))['data']
CLS = T({'MBA': 'cinturão principal', 'IMB': 'cinturão interno', 'OMB': 'cinturão externo', 'TJN': 'troiano de Júpiter',
         'CEN': 'centauro', 'TNO': 'além de Netuno', 'MCA': 'cruza a órbita de Marte', 'APO': 'próximo da Terra', 'AMO': 'próximo da Terra'},
        {'MBA': 'main belt', 'IMB': 'inner belt', 'OMB': 'outer belt', 'TJN': 'Jupiter trojan',
         'CEN': 'centaur', 'TNO': 'beyond Neptune', 'MCA': 'crosses the orbit of Mars', 'APO': 'near-Earth', 'AMO': 'near-Earth'})
ast = sorted((x for x in ast if x[1] and x[2]), key=lambda x: -float(x[2]))
for full, a, d, cls, inc, om in ast[:150]:
    full = full.strip()
    m = re.match(r'^(\d+)\s+([^(]+?)\s*(\(|$)', full)
    if not m:
        continue
    num, nm = m.groups()[:2]
    a, d = float(a), float(d)
    years = a ** 1.5
    info = [T(f'📏 ~{br(d)} km de diâmetro', f'📏 ~{br(d)} km across'), f'🏷 {T("número", "number")} {num}, {CLS.get(cls, T("asteroide", "asteroid"))}', T(f'🕐 uma volta no Sol leva {br(years, 1)} anos', f'🕐 one trip around the Sun takes {br(years, 1)} years')]
    if inc:
        info.append(T(f'📐 órbita inclinada {br(float(inc), 1)}°', f'📐 orbit tilted {br(float(inc), 1)}°'))
    data = [T(f'Dar a volta nele de carro, a 100 km/h, levaria {br(math.pi * d / 100, 1)} horas.', f'Driving around it at 100 km/h would take {br(math.pi * d / 100, 1)} hours.'),
            T(f'Em 100 anos, ele completa cerca de {br(100 / years, 1)} voltas no Sol.', f'In 100 years, it goes around the Sun about {br(100 / years, 1)} times.'),
            T(f'Foi o {num}º asteroide a ganhar número no catálogo.', f'It was asteroid number {num} in the official catalogue.')]
    add('asteroides', nm, RARO if cls == 'CEN' else INCOMUM if cls in ('TNO', 'TJN') else COMUM, orbit(a, float(om or 0)),
        T(f'{br(a, 2)} vezes a distância Terra–Sol', f'{br(a, 2)} times the Earth–Sun distance'), info,
        T('Meio asteroide, meio cometa: vaga entre os gigantes numa órbita instável, que não vai durar.', 'Half asteroid, half comet: it wanders among the giants on an unstable orbit that will not last.') if cls == 'CEN' else fact(nm, 'asteroides', data),
        pick_palette(nm, [['#9a8a7a', '#6a5a4a'], ['#a8a098', '#787068'], ['#8a6a5a', '#5a4a3a']]),
        label=T('Centauro', 'Centaur') if cls == 'CEN' else None)

# Cometas periódicos
com = json.load(open(path('com.json'), encoding='utf-8'))['data']
seen_com, n = {'1P', '67P'}, 0
for full, a, e, per, om in com:
    m = re.match(r'^(\d+P)/(.+)$', full.strip())
    if not m or m.group(1) in seen_com or not (a and e and per) or n >= 110:
        continue
    seen_com.add(m.group(1))
    a, e, per = float(a), float(e), float(per)
    if a <= 0:
        continue
    n += 1
    name = f'Cometa {m.group(1)}/{m.group(2)}'
    data = [T(f'No ritmo atual, são cerca de {br(100 / per, 1)} voltas no Sol a cada século.', f'At this pace, it goes around the Sun about {br(100 / per, 1)} times per century.'),
            T(f'No ponto mais distante, chega a {br(a * (1 + e), 1)} vezes a distância Terra–Sol.', f'At its farthest, it reaches {br(a * (1 + e), 1)} times the Earth–Sun distance.'),
            T(f'No ponto mais distante fica {br((1 + e) / (1 - e), 0)} vezes mais longe do Sol que no mais próximo.', f'At its farthest it is {br((1 + e) / (1 - e), 0)} times farther from the Sun than at its closest.'),
            T('Quem vir este cometa hoje dificilmente estará aqui na próxima volta.', 'Whoever sees this comet today will hardly be around for its next visit.') if per > 70 else
            T(f'Alguém de 80 anos pode ter visto {br(80 / per)} passagens dele.', f'An 80-year-old may have seen it come by {br(80 / per)} times.')]
    add('cometa', name, COMUM if per < 70 else INCOMUM, orbit(a, float(om or 0)), T('no Sistema Solar', 'in the Solar System'),
        [T(f'🔄 volta a cada {br(per, 1)} anos', f'🔄 returns every {br(per, 1)} years'),
         T(f'📍 chega a {br(a * (1 - e), 2)} vezes a distância Terra–Sol do Sol', f'📍 gets as close as {br(a * (1 - e), 2)} Earth–Sun distances to the Sun'),
         T(f'🛤 excentricidade da órbita: {br(e, 2)}', f'🛤 orbital eccentricity: {br(e, 2)}')],
        fact(name, 'cometa', data),
        pick_palette(name, [['#e8f8ff', '#6fd0ff', '#3a8ad8'], ['#fff4d8', '#9ae8c0', '#3aa88a']]), shown=T(name, name.replace('Cometa ', 'Comet ', 1)))

# Galáxias
GAL_PT = {'Antennae Galaxies': 'Galáxias das Antenas', "Barnard's Galaxy": 'Galáxia de Barnard', 'Black Eye Galaxy': 'Galáxia do Olho Negro',
          "Bode's Galaxy": 'Galáxia de Bode', 'Butterfly Galaxies': 'Galáxias Borboleta', 'Centaurus A': 'Centaurus A', 'Cigar Galaxy': 'Galáxia do Charuto',
          'Cocoon Galaxy': 'Galáxia Casulo', 'Fireworks Galaxy': 'Galáxia dos Fogos de Artifício', 'Fornax A': 'Fornax A', 'Fornax B': 'Fornax B',
          'Needle Galaxy': 'Galáxia da Agulha', 'Perseus A': 'Perseu A', 'Southern Pinwheel Galaxy': 'Cata-vento do Sul',
          'Sunflower Galaxy': 'Galáxia do Girassol', 'Umbrella Galaxy': 'Galáxia do Guarda-chuva'}
UNIT = {'Q531': 1.0, 'Q12129': PC, 'Q11929860': PC * 1000, 'Q3773454': PC * 1e6}
wd = collections.defaultdict(list)
for r in table('wd.csv'):
    u = (r.get('unit') or '').rsplit('/', 1)[-1]
    if u in UNIT:
        wd[r['code'].replace(' ', '')].append(float(r['dist']) * UNIT[u])
skip_gal = {'NGC0224', 'NGC0598', 'NGC5194', 'NGC4594', 'NGC0292'}
HUBBLE = T({'S': 'espiral', 'SB': 'espiral barrada', 'E': 'elíptica', 'I': 'irregular'}, {'S': 'spiral', 'SB': 'barred spiral', 'E': 'elliptical', 'I': 'irregular'})
gals = []
for r in ngc:
    if r['Type'] != 'G' or r['Name'] in skip_gal or not r['RA']:
        continue
    code = f'M{int(r["M"])}' if r['M'] else re.sub(r'^(NGC|IC)0*', r'\1', r['Name'])
    ds = wd.get(code) or wd.get(re.sub(r'^(NGC|IC)0*', r'\1', r['Name']))
    z = float(r['Redshift']) if r['Redshift'] else 0
    if ds:
        ly, estimated = statistics.median(ds), False
    elif z > 0.003:
        ly, estimated = z * 299792.458 / 70 * 1e6 * PC, True
    else:
        continue
    if not 5e5 < ly < 5e9:
        continue
    mag = float(r['V-Mag'] or r['B-Mag'] or 99)
    gals.append((0 if r['M'] else 1 if r['Common names'] else 2, mag, code, r, ly, estimated))
gals.sort(key=lambda g: g[:3])
for prio, mag, code, r, ly, estimated in gals[:150]:
    h = r['Hubble']
    shape = HUBBLE.get(h[:2] if h.startswith('SB') else h[:1], 'lenticular' if h.startswith('S0') else '')
    if h.startswith('S0'):
        shape = T('lenticular', 'lenticular')
    name = 'Galáxia ' + re.sub(r'^(NGC|IC)', r'\1 ', code)
    info = []
    if shape:
        info.append(f'🌀 {shape}')
    english = r['Common names'].split(',')[0]
    nick = GAL_PT.get(english) and T(GAL_PT[english], english)
    if nick:
        info.append(T(f'🏷 conhecida como {nick}', f'🏷 known as the {nick}' if 'Galax' in nick else f'🏷 known as {nick}'))
    if r['Const'] in CON:
        info.append(f'🔭 {T("constelação", "constellation")}: {con(r["Const"])}')
    if mag < 99:
        info.append(f'✨ magnitude {br(mag, 1)}')
    if estimated:
        info.append(T('📐 distância estimada pelo desvio para o vermelho', '📐 distance estimated from redshift'))
    add('galaxia', name, COMUM if prio == 0 or mag > 11 else INCOMUM, xyz(*ngc_radec(r), ly), far(ly), info,
        fact(name, 'galaxia', [era(ly), era(ly), era(ly)]), pick_palette(name, GAL), 0.8, shown=T(name, name.replace('Galáxia ', 'Galaxy ', 1)))

# Nebulosas (Wikidata)
NCLS = {'Q11282': (T('região de formação de estrelas (H II)', 'star-forming region (H II)'), INCOMUM), 'Q13632': (T('nebulosa planetária', 'planetary nebula'), INCOMUM),
        'Q204194': (T('nebulosa escura', 'dark nebula'), RARO), 'Q207436': (T('resto de supernova', 'supernova remnant'), RARO), 'Q42372': (T('nebulosa', 'nebula'), INCOMUM)}
neb = {}
for r in table('wdn.csv'):
    u, cls = r['unit'].rsplit('/', 1)[-1], r['cls'].rsplit('/', 1)[-1]
    label = r['label']
    if u not in UNIT or cls not in NCLS or re.match(r'^(Q\d|2XMM|NAME|\[|GAL |IRAS|G\d|S Andromedae|Supernova remnant)', label):
        continue
    neb.setdefault(label, [cls, [], float(r['ra']), float(r['dec'])])[1].append(float(r['dist']) * UNIT[u])
dup = {'Crab Nebula', 'Ring Nebula', 'Helix Nebula', 'Horsehead Nebula', 'Orion Nebula', 'Eagle Nebula', 'Carina Nebula', "Cat's Eye Nebula",
       'Tarantula Nebula', 'NGC 6543', 'NGC 6720', 'NGC 7293', 'NGC 1952', 'NGC 1976', 'NGC 6611', 'NGC 3372', 'NGC 2070', 'IC 434', 'Messier 42'}
NEB_PT = {'California': 'Califórnia', 'Cave': 'da Caverna', 'Dumbbell': 'do Haltere', 'Honeycomb': 'Favo de Mel', 'Hourglass': 'da Ampulheta',
          'Iris': 'da Íris', 'Keyhole': 'da Fechadura', 'Lagoon': 'da Lagoa', 'Little Dumbbell': 'do Pequeno Haltere', 'Little Ghost': 'do Fantasminha',
          "Lower's": 'de Lower', 'Medusa': 'da Medusa', 'North America': 'América do Norte', 'Omega': 'Ômega', 'Owl': 'da Coruja', 'Pelican': 'do Pelicano',
          'Prawn': 'do Camarão', 'Saturn': 'Saturno', 'Soap Bubble': 'Bolha de Sabão', 'Soul': 'da Alma', 'Southern Owl': 'da Coruja do Sul',
          'Spirograph': 'do Espirógrafo', 'Trifid': 'Trífida', 'Taurus Molecular Cloud': 'Nuvem Molecular de Touro', 'Cassiopeia A': 'Cassiopeia A',
          'Monogem Ring': 'Anel de Monogem', 'Celestial Snow Angel': 'Anjo de Neve'}
cands = []
for label, (cls, ds, ra, dec) in neb.items():
    ly = statistics.median(ds)
    if label in dup or not 100 < ly < 200000:
        continue
    cands.append((0 if label.endswith('Nebula') else 1 if label.startswith(('NGC', 'IC ', 'Messier')) else 2, label, cls, ly, ra, dec))
cands.sort()
for prio, label, cls, ly, ra, dec in cands[:170]:
    what, rar = NCLS[cls]
    short = label[:-7] if label.endswith(' Nebula') else label
    name = f'Nebulosa {NEB_PT.get(short, short)}'
    famous = short in ('California', 'Omega', 'Lagoon', 'Trifid', 'Dumbbell', 'North America')
    tier = COMUM if famous else RARO if rar == RARO else INCOMUM if prio < 2 else COMUM
    why, text = None, None
    shown = label
    if cls == 'Q207436':
        name, why = NEB_PT.get(short, short), T('Resto de supernova', 'Supernova remnant')
        text = T(f'São os destroços de uma estrela que explodiu. {era(ly)}', f'The wreckage of a star that exploded. {era(ly)}')
    elif cls == 'Q204194':
        why, text = T('Nebulosa escura', 'Dark nebula'), T(f'Poeira tão densa que apaga as estrelas atrás dela. {era(ly)}', f'Dust so thick it blots out the stars behind it. {era(ly)}')
    add('nebulosa', name, tier, xyz(ra, dec, ly), far(ly), [f'🌫 {what}'],
        text or fact(name, 'nebulosa', [era(ly), era(ly), era(ly)]), pick_palette(name, NEB), 0.8, label=why, shown=T(name, shown))

# ── objetos exóticos (exotic.py): lendários e raros ─────────────────────────
wdx = {}
for r in table('exotic_wd.csv'):
    e = wdx.setdefault(r['l'], {'ra': float(r['ra']), 'dec': float(r['dec']), 'd': []})
    u = (r.get('unit') or '').rsplit('/', 1)[-1]
    if u in UNIT and r['dist']:
        e['d'].append(float(r['dist']) * UNIT[u])
nasa = {r['pl_name'].replace(' ', ''): r for r in table('exo_x.csv')}
HOST = {'Miranda': 'Urano', 'Jápeto': 'Saturno', 'Hipérion': 'Saturno'}
PAL = {'gasoso': GAS, 'lava': LAVA, 'gelo': ICE, 'rochoso': ROCK, 'nebulosa': NEB, 'galaxia': GAL,
       'estrela': [['#ff8a1a', '#ffc07a'], ['#e0402a', '#ff8a6a'], ['#8ab0ff', '#e8f0ff']], 'anabranca': [['#c8dcff', '#f8fbff']],
       'pulsar': [['#6fd0ff', '#e0f6ff'], ['#c060f0', '#f0d8ff']], 'buraconegro': [['#ff8a1a', '#ffd94a', '#c8322a'], ['#6fd0ff', '#ffffff', '#3a6ad0']],
       'cometa': [['#e8f8ff', '#6fd0ff', '#3a8ad8'], ['#fff4d8', '#9ae8c0', '#3aa88a']], 'asteroides': [['#a8a098', '#787068'], ['#8a6a5a', '#5a4a3a']]}
key = lambda n: re.sub(r'^(nebulosa|galáxia|cometa)|[\s’\'-]', '', n.lower())
taken, extra, approx = set(), [], []
exotic = runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'exotic.py'))
for tier, kind, label, name, wname, ra, dec, ly, datum, text in exotic['EXOTIC']:
    taken |= {key(name), key(wname), key(re.sub(r'^\d+\s+', '', wname))}
    if ra is None:
        pos, at = orbit(ly, ang(HOST.get(name, name))), T('no Sistema Solar', 'in the Solar System')
    else:
        ascii_name = wname.replace('−', '-')
        n = nasa.get(ascii_name.replace(' ', ''))
        w = wdx.get(wname) or wdx.get(ascii_name)
        # só aceita a base se bater com a reserva (evita homônimo)
        near = lambda a, b: abs(b - dec) < 1 and abs((a - ra + 180) % 360 - 180) * math.cos(math.radians(dec)) < 1
        d = 0
        if n and near(float(n['ra']), float(n['dec'])):
            ra, dec = float(n['ra']), float(n['dec'])
            d = float(n['sy_dist']) * PC if n['sy_dist'] else 0
        elif w and near(w['ra'], w['dec']):
            ra, dec = w['ra'], w['dec']
            d = statistics.median(w['d']) if w['d'] else 0
        elif (n or w) and not EN:
            print('rejeitado (coordenada não bate):', name.encode('ascii', 'replace').decode())
        if d and ly / 2 < d < ly * 2:
            ly = d
        else:
            approx.append(name)
        pos, at = xyz(ra, dec, ly), far(ly)
    size = 0.55 if label in ('Menor estrela', 'Anãs marrons') else 1 if 'colossal' in label or 'Hipergigante' in label else 0.8
    label_en, shown, datum_en, text_en = exotic['EXOTIC_EN'][name]
    label, datum, text = T(label, label_en), T(datum, datum_en), T(text, text_en)
    extra.append({'k': kind, 'n': T(name, shown), 'name': name, 'r': tier, 'p': pos, 'at': at, 'info': [datum], 'fact': text, 'label': label,
                  'size': size, 'c': pick_palette(name, PAL[kind])})
    if name in ('J1407b', 'Haumea'):
        extra[-1]['ring'] = True
out = [e for e in out if key(e['name']) not in taken] + extra
if not EN:
    print('posição/distância aproximada:', len(approx))

# ── saída ───────────────────────────────────────────────────────────────────
num6 = lambda v: float(f'{v:.7g}')
names = set(curated)
final = []
for e in out:
    if e['name'] in names:
        continue
    names.add(e['name'])
    e['p'] = [num6(v) for v in e['p']]
    final.append(e)
if not EN:
    english = {e['name']: e for e in runpy.run_path(os.path.abspath(__file__), init_globals={'EN': True})['final']}
    assert set(english) == {e['name'] for e in final}
    for e in final:
        x = english[e['name']]
        e.pop('n')
        e['en'] = [x['n'], x.get('label'), x['at'], x['info'], x['fact']]
    meta = {n: {'p': [num6(v) for v in p], 'r': r} for n, (p, r) in curated.items()}
    js = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write('// GERADO por tools/build_catalog.py. Não edite à mão.\n'
                 '// Fontes: NASA Exoplanet Archive, JPL Small-Body Database, HYG Database (CC BY-SA),\n'
                 '// OpenNGC (CC BY-SA) e Wikidata (CC0). Este arquivo: CC BY-SA 4.0.\n')
        fh.write('export type Row = {\n  label?: string; k: string; name: string; r: number; p: number[]; at: string; info: string[]; fact: string\n'
                 '  c?: string[]; size?: number; ring?: boolean\n  en: [name: string, label: string | null, at: string, info: string[], fact: string]\n}\n')
        fh.write('// posição (anos-luz, a partir do Sol) e raridade dos objetos escritos à mão\n')
        fh.write('export const META: Record<string, { p: number[]; r: number }> = {\n' + ''.join(f'  {js(n)}: {js(v)},\n' for n, v in meta.items()) + '}\n')
        fh.write('export const GENERATED: Row[] = [\n' + ''.join(f'  {js(e)},\n' for e in final) + ']\n')

    print('curados', len(curated), 'gerados', len(final), 'total', len(curated) + len(final))
    print(collections.Counter(e['k'] for e in final))
    print('raridade', sorted(collections.Counter([e['r'] for e in final] + [r for _, r in curated.values()]).items()))
