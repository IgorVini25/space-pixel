<p align="center">
  <img src="assets/banner.svg" alt="space-pixel" width="100%">
</p>

<p align="center">
  <b>A pixel art shuttle that explores the real universe while Claude works.</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/real_objects-1,133-6fd0ff?style=flat-square&labelColor=070a18" alt="1,133 real objects">
  <img src="https://img.shields.io/badge/legendaries-35-ffb020?style=flat-square&labelColor=070a18" alt="35 legendaries">
  <img src="https://img.shields.io/badge/license-MIT-4aa8ff?style=flat-square&labelColor=070a18" alt="MIT license">
</p>

<p align="center">
  <b>English</b> · <a href="README.pt-BR.md">Português</a>
</p>

<p align="center">
  <img src="assets/demo.gif" width="640" alt="The shuttle leaves Saturn, crosses the stars and parks at a black hole, where an astronaut floats out">
</p>

space-pixel adds a small scene above the prompt in Claude Code. While Claude is working, your ship travels past stars, planets, nebulae and galaxies. When Claude stops, the ship parks, an astronaut floats out, and you get to read about the place.

<h2 align="center">Install</h2>

From any shell:

```
claude plugin marketplace add IgorVini25/space-pixel
claude plugin install space-pixel@space-idle
```

Or from inside a Claude Code terminal session:

```
/plugin install space-pixel --marketplace IgorVini25/space-pixel
```

Then reload VS Code (`Developer: Reload Window`) or restart the app.

> [!NOTE]
> **About the install warning.** Claude Code may say that a hook "may approve or rewrite every tool call" and that it "couldn't check what this hook does". It shows this when it cannot analyse a plugin's code. space-pixel does not touch tools or permissions. It only listens for [four events](hooks/register.tsx): session start, prompt sent, end of the reply, and drawing the area above the prompt. It does not read or change what you type.

<h2 align="center">What is out there</h2>

<table align="center">
  <tr>
    <td align="center"><img src="assets/gallery/earth.png" width="200" alt="Earth"><br><b>Earth</b><br><sub>⚪ Common</sub></td>
    <td align="center"><img src="assets/gallery/55-cancri-e.png" width="200" alt="55 Cancri e"><br><b>55 Cancri e</b><br><sub>🟢 Uncommon</sub></td>
    <td align="center"><img src="assets/gallery/haumea.png" width="200" alt="Haumea"><br><b>Haumea</b><br><sub>🔵 Rare</sub></td>
    <td align="center"><img src="assets/gallery/j1407b.png" width="200" alt="J1407b"><br><b>J1407b</b><br><sub>🟠 Legendary</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/gallery/andromeda.png" width="200" alt="Andromeda"><br><b>Andromeda</b><br><sub>⚪ Common</sub></td>
    <td align="center"><img src="assets/gallery/cartwheel.png" width="200" alt="Cartwheel Galaxy"><br><b>Cartwheel Galaxy</b><br><sub>🟢 Uncommon</sub></td>
    <td align="center"><img src="assets/gallery/black-widow.png" width="200" alt="PSR B1957+20"><br><b>PSR B1957+20</b><br><sub>🔵 Rare</sub></td>
    <td align="center"><img src="assets/gallery/boomerang.png" width="200" alt="Boomerang Nebula"><br><b>Boomerang Nebula</b><br><sub>🟠 Legendary</sub></td>
  </tr>
</table>

<br>

<div align="center">

| Rarity | Objects | Chance per stop | Examples |
|:---:|:---:|:---:|:---|
| ⚪ Common | 636 | 60% | Planets, bright stars, well-known galaxies |
| 🟢 Uncommon | 376 | 28% | Nearby exoplanets, supergiants, nebulae |
| 🔵 Rare | 86 | 10% | Photographed planets, supernova remnants |
| 🟠 Legendary | 35 | 2% | Interstellar visitors, a planet that may be diamond |

</div>

The famous ones are common; the strange ones are hard to find. After 12 stops in a row without a rare or legendary, the next one is guaranteed.

<h2 align="center">How it works</h2>

- **Real distances.** Each trip adds the distance between the last stop and the new one.
- **Collection.** Your discoveries are kept from one session to the next.
- **▾ minimize** folds everything into one line.
- **🌐 English / Português** switches the language of the whole game and keeps your progress.
- **↺ reset history** erases discoveries and distances, after asking you to confirm. This cannot be undone.

The language and reset buttons show up while the ship is parked.

<h2 align="center">Where it works</h2>

<div align="center">

| Where | Status |
|:---|:---|
| Claude Code extension for VS Code | ✅ Works |
| Claude desktop app, Claude Code sessions | 🧪 Supported by the code, not tested yet |
| Terminal | ❌ The scene is not drawn; stops may still be counted |
| claude.ai chat | ❌ Does not run plugins |

</div>

<h2 align="center">How accurate is it?</h2>

Names, positions and distances come mostly from public astronomical databases. Some caveats:

- Drawings and colours are illustrative. Almost no exoplanet has ever been photographed.
- The descriptions of the 72 best-known objects and of the unusual ones were written with the help of AI, and have not been checked one by one.
- 20 of the unusual objects use approximate positions or distances.
- Distances to many galaxies are estimated from redshift, and the game says so.

Found a mistake? [Open an issue](https://github.com/IgorVini25/space-pixel/issues).

**Privacy:** the game makes no network requests. Your progress is stored on your computer by Claude Code.

<h2 align="center">Development</h2>

```
claude plugin test .
claude plugin validate .
```

- `hooks/register.tsx`: the game (drawing, animation, rarity and interface)
- `hooks/catalog.ts`: generated by `tools/build_catalog.py`, whose header lists the data files it needs
- `hooks/hand_en.ts`: English texts for the hand-written objects
- `design/logo.py`: draws the logo and the banner

<h2 align="center">Credits and license</h2>

The code is under the [MIT license](LICENSE). The generated catalog, `hooks/catalog.ts`, is under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), because it adapts data from:

- [HYG Database](https://github.com/astronexus/HYG-Database), CC BY-SA 4.0
- [OpenNGC](https://github.com/mattiaverga/OpenNGC), CC BY-SA 4.0
- [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/)
- [JPL Small-Body Database](https://ssd.jpl.nasa.gov/)
- [Wikidata](https://www.wikidata.org/), CC0

The data was filtered, converted to 3D positions in light-years, and given descriptions and rarities.

<p align="center">
  <sub>An independent project, not affiliated with Anthropic or NASA.</sub>
</p>
