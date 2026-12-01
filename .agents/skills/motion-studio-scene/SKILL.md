---
name: motion-studio-scene
description: Etapa de cenas de uma peça do Motion Studio. Use ao montar ou alterar o mapa de cenas, construir o código da composição, gerar stills para storyboard ou criar alternativas visuais de uma cena.
---

# Cenas no Motion Studio

Parte de `motion-studio`, que define `motion.json` e a estrutura de pastas.

## Mapa de cenas

`scenes[]` divide o vídeo em partes: `id` (slug), `name`, `start` e `end` em segundos, `description` com a direção da parte e `thumbnail` opcional. As partes cobrem o vídeo inteiro sem sobreposição e o `end` da última coincide com `duration`.

O mapa espelha os tempos reais do código: qualquer mudança de tempo na cena atualiza o mapa na mesma entrega.

## Contrato da cena em código

A cena vive em `scenes/<peca>/` como uma função pura do tempo `draw(ctx, t)`:

| Arquivo | Papel |
| --- | --- |
| `core.js` | exporta `W`, `H`, `S`, `FPS`, `DUR` e utilitários compartilhados (cores, curvas, câmera, layout) |
| `scene.js` | exporta `load()`, `draw(ctx, t)` e `subframes(t)` |
| `index.html` | conecta o `<canvas id="c">` ao `../../tools/motion-blur.js`, expõe `window.motionRenderer`, `window.seek`, `window.seekBlur`, `window.subframes` e marca `window.ready = true` |

Regras importantes para funcionar tanto na prévia quanto no render (Windows e Linux):

- Largura `W` múltipla de 4 e altura `H` par, entre 64 e 7680 px.
- Com `?render` na URL, esconda controles locais (`body.render .bar { display: none }`).
- Com `?t=<segundos>`, abra diretamente naquele instante.
- Se a cena precisar carregar recursos assíncronos por instante, exponha `window.prepare = async (t) => ...`.
- Use `scenes/starter-demo/` como referência mínima do contrato.

## Storyboard com stills antes do render

Antes de renderizar o vídeo completo, gere um still no meio de cada cena:

```bash
bun tools/still.ts <peca> renders/<peca>/vN/stills <cena>=<tempo> ...
```

Aponte `scenes[].thumbnail` para o caminho relativo de cada still (`renders/<peca>/vN/stills/<cena>.png`). Assim o mapa de cenas vira o storyboard para aprovação no Studio antes do render completo.

## Alternativas de uma cena

Para decisões visuais abertas (composição, transição, câmera, destaque), entregue duas ou três alternativas testáveis no Studio com o áudio atual:

1. **Parâmetro:** leia a opção via `new URLSearchParams(location.search).get("opcao")`; sem parâmetro, renderize a versão padrão. Preserve `start` e `end` da cena para manter sincronia com a trilha.
2. **Entradas HTML:** crie páginas em `scenes/<peca>/variantes/<opcao>.html` apontando para o mesmo código e assets com o parâmetro da opção. Cada página deve respeitar o controle de tempo do Studio.
3. **Registro no manifesto:** preencha `scenes[].variants[]` com `file` (caminho da entrada HTML), `label`, `description` (o que muda e onde observar) e `thumbnail` opcional.
4. **Escolha:** a escolha no Studio fica gravada em `scenes[].selected`.

Quando a alternativa escolhida for incorporada como comportamento padrão da cena, remova a ramificação de parâmetro do código e esvazie `variants` e `selected` dessa cena no manifesto (mantendo os arquivos anteriores como histórico).
