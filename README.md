<div align="center">

<img src="studio/public/icon.svg" width="88" alt="Logo do Motion Studio">

# Motion Studio

**Estúdio local para criar, revisar e versionar vídeos feitos em código.**<br>
Prévia ao vivo, áudio em contexto, anotações por tempo e render portátil para Windows e Linux.

![TypeScript](https://img.shields.io/badge/TypeScript-1d1f25?style=flat-square&logo=typescript&logoColor=white)
![Bun](https://img.shields.io/badge/Bun-1d1f25?style=flat-square&logo=bun&logoColor=white)
![React](https://img.shields.io/badge/React-19-1d1f25?style=flat-square&logo=react&logoColor=white)
![FFmpeg](https://img.shields.io/badge/FFmpeg-1d1f25?style=flat-square&logo=ffmpeg&logoColor=white)

[Instalação](#instalação-windows-e-linux) · [Testar com o exemplo](#testar-com-o-projeto-de-exemplo) · [Estrutura de pastas](#estrutura-de-pastas) · [Skills para agentes](#skills-para-agentes-de-código)

</div>

## O que o Motion Studio faz

- **Prévia ao vivo e renders no mesmo palco:** alterne entre a composição HTML ao vivo, alternativas de cena e vídeos MP4 renderizados sem perder volume, velocidade ou repetição.
- **Mapa de cenas e faixas de áudio sincronizados:** visualize cada cena junto da forma de onda da música e dos marcadores de efeito sonoro, ajustando trecho (`offset`), fades e abafamento em tempo real.
- **Revisão no tempo exato:** registre anotações presas ao segundo do vídeo, compare dois renders lado a lado e copie o resumo de ajustes ou o pedido de renderização pronto para um agente de código.
- **Histórico de versões e exportação:** cada render vive em `renders/<projeto>/vN/`, com compressão em duas passadas para compartilhar arquivos menores.

## Instalação (Windows e Linux)

### 1. Pré-requisitos

- **[Bun](https://bun.sh)** (obrigatório para rodar o Studio e as ferramentas)
- **[FFmpeg e ffprobe](https://ffmpeg.org/download.html)** no `PATH` (necessário para miniaturas, metadados de mídia, exportação comprimida e render MP4)
- **Chromium do Playwright** (opcional, necessário apenas para gerar stills e renderizar MP4 pela linha de comando)

<details>
<summary>Comandos rápidos de instalação no Windows (PowerShell)</summary>

```powershell
# Bun
powershell -c "irm bun.sh/install.ps1 | iex"

# FFmpeg (inclui ffprobe)
winget install Gyan.FFmpeg
```

Reinicie o terminal após instalar para atualizar o `PATH`.

</details>

<details>
<summary>Comandos rápidos de instalação no Linux</summary>

```bash
# Bun
curl -fsSL https://bun.sh/install | bash

# FFmpeg (Debian / Ubuntu)
sudo apt update && sudo apt install -y ffmpeg

# Opcional para copiar arquivos direto para a área de transferência no Linux:
# Wayland: sudo apt install -y wl-clipboard
# X11:     sudo apt install -y xclip
```

</details>

### 2. Clonar e rodar

```bash
git clone https://github.com/pedrinhopagan/motion-studio.git
cd motion-studio
bun run setup
bun run build
bun run start
```

Abra **[http://127.0.0.1:4318](http://127.0.0.1:4318)** no navegador.

Para desenvolvimento com hot reload na interface:

```bash
bun run dev
```

A interface abre em `http://127.0.0.1:4317`, a API local roda em `4318` e o servidor de prévia em `4319`.

### 3. Preparar renderização de vídeo e stills (opcional)

Se quiser renderizar MP4 e capturar stills pela CLI (`tools/`), instale o Chromium gerenciado pelo Playwright uma única vez:

```bash
bun run setup:render
```

## Testar com o projeto de exemplo

O repositório já inclui o projeto neutro **`starter-demo`** (`1280×720`, 60 fps, 6 segundos, 3 cenas mapeadas):

1. Abra o Studio e clique em **Starter Demo** para testar a prévia ao vivo e o mapa de cenas.
2. Gere stills das três cenas:

```bash
bun tools/still.ts starter-demo renders/starter-demo/v1/stills abertura=1 destaque=3.1 fechamento=5.1
```

3. Renderize o vídeo MP4:

```bash
bun tools/render.ts starter-demo renders/starter-demo/v1/starter-demo.mp4
```

O render aparece automaticamente na aba **Versões** do Studio (a interface atualiza a cada 5 segundos).

### Opções de renderização (Windows e Linux)

- No **Linux** com `/dev/dri/renderD128` e `h264_vaapi`, o encoder usa VAAPI automaticamente; em qualquer outro ambiente (**Windows**, macOS ou Linux sem VAAPI), usa **`libx264`** automaticamente.
- Se a máquina não tiver GPU acelerada para WebGL2 no Chromium headless, `tools/browser.ts` alterna automaticamente para renderização por software.
- Variáveis opcionais de controle:

| Variável | Valores | Uso |
| --- | --- | --- |
| `STUDIO_PORT` | padrão `4318` | Porta do servidor principal |
| `STUDIO_PREVIEW_PORT` | padrão `4319` | Porta do servidor de prévia das composições |
| `STUDIO_ROOT` | caminho absoluto | Aponta o Studio para outra pasta de workspace |
| `MOTION_ENCODER` | `auto`, `vaapi`, `x264` | Força o encoder FFmpeg em `tools/render.ts` |
| `MOTION_SOFTWARE` | `1` | Força renderização por software no Chromium |
| `MOTION_CHROME` | caminho do executável | Usa um binário Chromium específico |
| `MOTION_PARAMS` | ex.: `opcao=b` | Passa parâmetros de query para renderizar variantes de cena |

## Estrutura de pastas

Cada projeto compartilha o mesmo identificador (`<projeto>`) em quatro pastas:

| Caminho | Conteúdo |
| --- | --- |
| `projects/<projeto>/motion.json` | Manifesto com cenas, escolhas de áudio, anotações e aprovação |
| `projects/<projeto>/context/` | Briefings, roteiros e documentos editáveis na interface |
| `scenes/<projeto>/` | Código HTML/JS da composição (`core.js`, `scene.js`, `index.html`) |
| `assets/<projeto>/` | Imagens, fontes, músicas e efeitos sonoros |
| `renders/<projeto>/vN/` | Vídeos renderizados, stills e snapshots da fonte |

Se quiser manter um catálogo compartilhado de músicas e efeitos entre projetos, adicione arquivos em `assets/_sounds/` com um `assets/_sounds/catalog.json` (opcional; o Studio funciona normalmente sem ele).

Por padrão, o `.gitignore` mantém seus novos projetos locais, renders e organização de pastas (`.motion-studio/`) fora do Git, versionando apenas o app e o exemplo `starter-demo`.

## Skills para agentes de código

O repositório inclui cinco skills prontas em `.agents/skills/` para trabalhar com agentes de código (Codex, Claude Code, Antigravity, entre outros):

| Skill | Quando usar |
| --- | --- |
| `motion-studio` | Fluxo geral, manifesto `motion.json` e organização das etapas |
| `motion-studio-scene` | Mapa de cenas, contrato do código, stills e alternativas visuais |
| `motion-studio-music` | Curadoria, medição de drop e alinhamento de músicas |
| `motion-studio-sound-effects` | Camadas de efeito, tempos por código e níveis de referência |
| `motion-studio-render` | Renderização explícita, mixagem final e checagens de entrega |

Agentes compatíveis com `.agents/skills/` descobrem essas skills automaticamente ao abrir o repositório. Caso sua ferramenta leia apenas uma pasta global (como `~/.claude/skills/` ou `~/.agents/skills/`), copie ou crie links simbólicos para as pastas dentro de `.agents/skills/`.

## Scripts disponíveis

| Comando | Ação |
| --- | --- |
| `bun run setup` | Instala dependências de `studio/` e `tools/` |
| `bun run setup:render` | Instala o Chromium do Playwright para `tools/` |
| `bun run build` | Gera o bundle de produção do Studio |
| `bun run start` | Inicia o Studio em `http://127.0.0.1:4318` |
| `bun run dev` | Inicia API + Vite em modo de desenvolvimento |
| `bun run check` | Roda verificação de tipos (`tsc --noEmit`) em `studio/` e `tools/` |
