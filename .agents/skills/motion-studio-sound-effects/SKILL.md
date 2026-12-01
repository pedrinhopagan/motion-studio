---
name: motion-studio-sound-effects
description: Etapa de efeitos sonoros de uma peça do Motion Studio. Use ao criar camadas de efeito, derivar momentos a partir da cena e preparar opções de som para audição no Studio ou aplicar na mixagem.
---

# Efeitos sonoros no Motion Studio

Parte de `motion-studio`. No Studio, cada categoria de efeito aparece como uma faixa sob o mapa de cenas com marcadores em cada instante (`hits`) e seletor de opções (`options`). Tudo vem de `audition.effects` no `motion.json`.

Quando um pedido de "Novo som" apontar para uma camada existente, acrescente opções apenas nessa camada e preserve `id`, `hits`, `selected` e `volume`.

## Estrutura de uma camada

```json
{
  "id": "cliques",
  "name": "Cliques",
  "description": "Quando toca e por quê, em uma frase.",
  "hits": [{ "time": 3.7333, "pan": 0.23, "gain": 0, "label": "opcional" }],
  "options": [
    {
      "file": "assets/<peca>/audio/sfx/clique-mouse.wav",
      "label": "Mouse",
      "start": 0,
      "attack": 0.011,
      "duration": 0.2,
      "gain": -0.5,
      "stem": false
    }
  ],
  "selected": "assets/<peca>/audio/sfx/clique-mouse.wav",
  "volume": 0.5
}
```

- `hits`: instantes em segundos do vídeo, sempre derivados do código da cena (nunca posicionados a ouvido). `gain` em dB e `pan` de `-1` (esquerda) a `1` (direita) variam por evento.
- `options`: de duas a quatro opções por camada. `start` corta o início; `attack` é o tempo do ataque após `start` (alinhado exatamente em `hit.time`); `duration` limita o fim; `gain` em dB equilibra o peso da categoria.
- **Som contínuo (`"stem": true`):** faixa completa do vídeo (ex.: movimento proporcional à velocidade da câmera) salva em `assets/<peca>/audio/stems/<camada>-<opcao>.wav`, tocada alinhada a `t = 0`. Os `hits` servem como atalhos de navegação para os picos.
- `selected` (vazio para "Sem som") e `volume` pertencem a quem revisa no Studio. Em camadas novas, proponha uma opção inicial e volume equilibrado.

## Passos

1. **Exportar eventos da cena:** gere a lista de instantes diretamente do código da cena (cliques, transições, destaques, trajetória de câmera/cursor).
2. **Medir opções:** guarde arquivos com licença comercial em `assets/<peca>/audio/sfx/`. Meça o `attack` de cada arquivo (primeiro pico acima de 30% do máximo) e documente origem, licença e ataque em `assets/<peca>/audio/FONTES.md`.
3. **Atualizar `motion.json`:** grave `audition.effects` preservando `selected` e `volume` já escolhidos para cada `id`. Reexecute sempre que tempos da cena mudarem.
4. **Conferir no Studio:** verifique se cada marcador toca alinhado ao quadro certo na prévia.

## Níveis de referência

O Studio reproduz os sons com as mesmas referências esperadas pela mixagem final (`studio/src/lib/audio.ts`):

| Tipo | Normalização base | Ajustes aplicados depois |
| --- | --- | --- |
| Efeito pontual | pico de RMS em janela de 30 ms, mono, em **-24 dBFS** | `option.gain`, `hit.gain`, `layer.volume` |
| Stem contínuo | mesma referência de pico RMS em 30 ms em **-24 dBFS** | `option.gain`, `layer.volume` |
| Música | **-18,3 LUFS** | `audition.volume` |

A soma final vai para o master em **-14 LUFS** (pico real até -1,5 dBTP). Na verificação pós-mixagem, o ataque de cada efeito deve ficar a até 10 ms do evento visual correspondente.
