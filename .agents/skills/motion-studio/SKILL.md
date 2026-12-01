---
name: motion-studio
description: Use ao criar, revisar ou evoluir um vídeo ou animação feita em código no Motion Studio. Encaminha cada etapa da construção (cenas, música, efeitos sonoros, render) para a skill da etapa.
---

# Motion Studio

Workspace local de vídeos e animações feitos em código, na raiz deste repositório. Cada peça é desenhada por código, pré-visualizada ao vivo no navegador, renderizada em vídeo e guardada com o contexto que a originou, para que uma versão nova parta da intenção original e não do zero.

O Motion Studio (`studio/`, por padrão em `http://127.0.0.1:4318`) é onde quem revisa acompanha a construção: a prévia, o mapa de cenas com as faixas de som embaixo, as opções de cada decisão aberta e as anotações marcadas no tempo do vídeo. O agent prepara a composição e as opções; a escolha acontece no Studio, e a entrega seguinte parte da escolha gravada. Se o Studio não estiver aberto, rode `bun run build && bun run start` na raiz do repositório (ou `bun run dev` em desenvolvimento).

## Pastas de uma peça

| Pasta | Conteúdo |
| --- | --- |
| `projects/<peca>/motion.json` | manifesto que o Studio lê e grava |
| `projects/<peca>/context/` | briefing, roteiro e documentos de apoio |
| `scenes/<peca>/` | código da composição (`core.js`, `scene.js`, `index.html`) e scripts de áudio |
| `assets/<peca>/` | imagens, fontes e áudios com origem e licença (`audio/FONTES.md`) |
| `renders/<peca>/vN/` | cada entrega renderizada, sem sobrescrever a anterior |

`tools/` contém os utilitários portáteis (Windows e Linux) de render (`render.ts`), stills (`still.ts`) e checagem de saltos (`jumps.py`). `scenes/starter-demo/` mostra o contrato mínimo de uma cena compatível com o Studio e o render.

## motion.json

O schema é `manifestSchema` em `studio/shared/contracts.ts`. Um manifesto fora dele aparece como erro na biblioteca do Studio. Cada parte tem dono:

| Campo | Agent | Usuário, no Studio |
| --- | --- | --- |
| `name`, `description`, `duration`, `width`, `height`, `fps`, `settings`, `contextPaths`, `references` | escreve ou atualiza conforme o pedido | edita configurações e contexto |
| `scenes[]` | tempos, direção, `variants` | edita tempos e textos, escolhe a alternativa (`selected`) |
| `audition.music`, `audition.effects[]` | candidatas, momentos e opções de som | escolhe música, trecho, volumes e `selected` de cada camada |
| `notes` | lê e marca `resolved` ao atender | escreve e gerencia anotações no tempo do vídeo |
| `status`, `approvedFile` | define `review` ao entregar | aprova e escolhe o render final |

Grave apenas os campos que pertencem ao pedido: leia o arquivo, altere o necessário e escreva de volta mantendo intactas as escolhas já feitas no Studio. Depois de gravar, valide a leitura pelo Studio (`http://127.0.0.1:4318/api/projects/<peca>`) ou verificando contra o schema em `studio/shared/contracts.ts`.

## Edição e renderização

Pedidos de edição, anotações e novos sons entregam a composição HTML ao vivo e opções para escolher no Studio. Os botões "Copiar ajustes" e "Pedir ajustes" exportam o estado atual; "Novo som" permite reutilizar a biblioteca ou pedir novas candidatas de música ou efeito.

O botão "Renderizar", no topo do projeto, copia o retrato completo das decisões da interface (cenas, escolhas de áudio e anotações pendentes, inclusive ajustes ainda não salvos). Releia o `motion.json` para preservar materiais e candidatas adicionados depois do pedido, e carregue `motion-studio-render` somente quando a renderização for solicitada explicitamente.

Os botões On/Off das faixas no mapa servem apenas para escuta local na prévia. A mixagem final usa `selected`, `volume` e os ajustes de música. "Sem música", "Sem som" ou volume zero são decisões reais de mixagem.

Os campos em `settings` (`videoType`, `visualStyle`, `pace`, `averageSceneDuration`, `transition`, `music`, `soundEffects`, `narration`, `captions`, `audience`, `goal`, `visualDirection`, `callToAction`) orientam a direção da peça. Quando `music` ou `soundEffects` estiverem desligados, deixe essas faixas fora da composição e da mixagem preservando o histórico no manifesto.

## Etapas

Carregue a skill correspondente à etapa em que a peça está:

1. **Projeto:** crie pelo Studio ("Novo projeto") ou monte `projects/<peca>/motion.json` e o briefing em `projects/<peca>/context/brief.md`.
2. **Cenas:** mapa de cenas, stills de storyboard e alternativas visuais: `motion-studio-scene`.
3. **Música:** candidatas medidas e alinhadas ao momento de valor: `motion-studio-music`.
4. **Efeitos sonoros:** camadas, momentos gerados por código e opções de som: `motion-studio-sound-effects`.
5. **Render:** apenas com pedido explícito de renderização, nova versão `vN/`, mixagem e checagens: `motion-studio-render`.

## Boas práticas de colaboração

- Resolva decisões de gosto (cena, ritmo, música, efeitos) oferecendo opções visíveis e audíveis no Studio, em contexto, em vez de apenas descrever em texto.
- Nunca sobrescreva uma versão entregue em `renders/<peca>/vN/`.
- Termine cada entrega informando o que mudou e o link `http://127.0.0.1:4318/#/projects/<peca>/workspace` com o que deve ser conferido ou escolhido lá.
