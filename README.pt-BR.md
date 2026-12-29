<p align="center">
  <img src="assets/banner.svg" alt="space-pixel" width="100%">
</p>

<p align="center">
  <b>Um ônibus espacial em pixel art que explora o universo real enquanto o Claude trabalha.</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/objetos_reais-1.133-6fd0ff?style=flat-square&labelColor=070a18" alt="1.133 objetos reais">
  <img src="https://img.shields.io/badge/lendários-35-ffb020?style=flat-square&labelColor=070a18" alt="35 lendários">
  <img src="https://img.shields.io/badge/licença-MIT-4aa8ff?style=flat-square&labelColor=070a18" alt="Licença MIT">
</p>

<p align="center">
  <a href="README.md">English</a> · <b>Português</b>
</p>

<p align="center">
  <img src="assets/demo.gif" width="640" alt="A nave sai de Saturno, cruza as estrelas e estaciona num buraco negro, onde um astronauta sai para flutuar">
</p>

O space-pixel coloca uma pequena cena acima do prompt no Claude Code. Enquanto o Claude trabalha, sua nave passa por estrelas, planetas, nebulosas e galáxias. Quando ele para, a nave estaciona, um astronauta sai para flutuar e você lê sobre o lugar.

<h2 align="center">Instalar</h2>

Em qualquer terminal:

```
claude plugin marketplace add IgorVini25/space-pixel
claude plugin install space-pixel@space-idle
```

Ou de dentro de uma sessão do Claude Code no terminal:

```
/plugin install space-pixel --marketplace IgorVini25/space-pixel
```

Depois recarregue o VS Code (`Developer: Reload Window`) ou reinicie o app. O jogo começa em inglês: com a nave parada, clique em **🌐 Português**.

> [!NOTE]
> **Sobre o aviso na instalação.** O Claude Code pode dizer que um hook "may approve or rewrite every tool call" (pode aprovar ou reescrever chamadas de ferramentas) e que "couldn't check what this hook does" (não conseguiu verificar o que ele faz). Isso aparece quando ele não consegue analisar o código de um plugin. O space-pixel não mexe em ferramentas nem em permissões. Ele só acompanha [quatro eventos](hooks/register.tsx): início da sessão, envio do prompt, fim da resposta e desenho da área acima do prompt. Ele não lê nem altera o que você digita.

<h2 align="center">O que dá para encontrar</h2>

<table align="center">
  <tr>
    <td align="center"><img src="assets/gallery/earth.png" width="200" alt="Terra"><br><b>Terra</b><br><sub>⚪ Comum</sub></td>
    <td align="center"><img src="assets/gallery/55-cancri-e.png" width="200" alt="55 Cancri e"><br><b>55 Cancri e</b><br><sub>🟢 Incomum</sub></td>
    <td align="center"><img src="assets/gallery/haumea.png" width="200" alt="Haumea"><br><b>Haumea</b><br><sub>🔵 Raro</sub></td>
    <td align="center"><img src="assets/gallery/j1407b.png" width="200" alt="J1407b"><br><b>J1407b</b><br><sub>🟠 Lendário</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/gallery/andromeda.png" width="200" alt="Andrômeda"><br><b>Andrômeda</b><br><sub>⚪ Comum</sub></td>
    <td align="center"><img src="assets/gallery/cartwheel.png" width="200" alt="Galáxia Roda de Carro"><br><b>Galáxia Roda de Carro</b><br><sub>🟢 Incomum</sub></td>
    <td align="center"><img src="assets/gallery/black-widow.png" width="200" alt="PSR B1957+20"><br><b>PSR B1957+20</b><br><sub>🔵 Raro</sub></td>
    <td align="center"><img src="assets/gallery/boomerang.png" width="200" alt="Nebulosa do Bumerangue"><br><b>Nebulosa do Bumerangue</b><br><sub>🟠 Lendário</sub></td>
  </tr>
</table>

<br>

<div align="center">

| Raridade | Objetos | Chance por parada | Exemplos |
|:---:|:---:|:---:|:---|
| ⚪ Comum | 636 | 60% | Planetas, estrelas brilhantes, galáxias conhecidas |
| 🟢 Incomum | 376 | 28% | Exoplanetas próximos, supergigantes, nebulosas |
| 🔵 Raro | 86 | 10% | Planetas fotografados, restos de supernova |
| 🟠 Lendário | 35 | 2% | Visitantes interestelares, um planeta que pode ser de diamante |

</div>

Os famosos são comuns; os estranhos são difíceis de achar. Depois de 12 paradas seguidas sem raro ou lendário, o próximo é garantido.

<h2 align="center">Como funciona</h2>

- **Distâncias reais.** Cada viagem soma a distância entre a última parada e a nova.
- **Coleção.** Suas descobertas continuam de uma sessão para outra.
- **▾ minimizar** recolhe tudo em uma linha.
- **🌐 English / Português** troca o idioma do jogo todo, sem perder o progresso.
- **↺ resetar histórico** apaga descobertas e distâncias, depois de pedir confirmação. Não dá para desfazer.

Os botões de idioma e de reset aparecem com a nave parada.

<h2 align="center">Onde funciona</h2>

<div align="center">

| Onde | Situação |
|:---|:---|
| Extensão do Claude Code no VS Code | ✅ Funciona |
| App desktop do Claude, sessões do Claude Code | 🧪 O código suporta, mas ainda não foi testado |
| Terminal | ❌ A cena não é desenhada; as paradas podem ser contadas |
| Chat do claude.ai | ❌ Não roda plugins |

</div>

<h2 align="center">Dá para confiar nos dados?</h2>

Nomes, posições e distâncias vêm, na maior parte, de bases astronômicas públicas. Algumas ressalvas:

- Desenhos e cores são ilustrativos. Quase nenhum exoplaneta foi fotografado.
- As descrições dos 72 objetos mais conhecidos e dos incomuns foram escritas com ajuda de IA e não foram conferidas uma por uma.
- 20 dos objetos incomuns usam posição ou distância aproximada.
- A distância de muitas galáxias é estimada pelo desvio para o vermelho, e isso aparece no texto.

Achou um erro? [Abra uma issue](https://github.com/IgorVini25/space-pixel/issues).

**Privacidade:** o jogo não faz nenhuma requisição de rede. O progresso fica no seu computador, guardado pelo Claude Code.

<h2 align="center">Desenvolvimento</h2>

```
claude plugin test .
claude plugin validate .
```

- `hooks/register.tsx`: o jogo (desenho, animação, raridade e interface)
- `hooks/catalog.ts`: gerado por `tools/build_catalog.py`, que lista no cabeçalho os arquivos de dados necessários
- `hooks/hand_en.ts`: textos em inglês dos objetos escritos à mão
- `design/logo.py`: desenha a logo e o banner

<h2 align="center">Créditos e licença</h2>

O código usa a [licença MIT](LICENSE). O catálogo gerado, `hooks/catalog.ts`, usa a [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br), porque adapta dados de:

- [HYG Database](https://github.com/astronexus/HYG-Database), CC BY-SA 4.0
- [OpenNGC](https://github.com/mattiaverga/OpenNGC), CC BY-SA 4.0
- [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/)
- [JPL Small-Body Database](https://ssd.jpl.nasa.gov/)
- [Wikidata](https://www.wikidata.org/), CC0

Os dados foram filtrados, convertidos em posições 3D em anos-luz e ganharam descrições e raridades.

<p align="center">
  <sub>Projeto independente, sem vínculo com a Anthropic ou a NASA.</sub>
</p>
