---
name: motion-studio-music
description: Etapa de música de uma peça do Motion Studio. Use ao reunir, medir e alinhar músicas candidatas para audição no Studio, ou ao aplicar a música escolhida na mixagem.
---

# Música no Motion Studio

Parte de `motion-studio`. Esta etapa prepara músicas candidatas para audição em contexto no Studio; a mixagem final ocorre apenas quando a renderização for solicitada explicitamente (`motion-studio-render`).

Pedidos de "Novo som" podem pedir mais opções além das já listadas. Acrescente novas candidatas preservando a música, o `offset` e os ajustes já escolhidos no manifesto.

## Preparando candidatas

1. **Reunir faixas:** salve entre 3 e 10 faixas com licença comercial clara (como Mixkit ou catálogo próprio) em `assets/<peca>/audio/` (ou reutilize faixas da biblioteca compartilhada em `assets/_sounds/music/` se existir).
2. **Medir:** meça duração, andamento (BPM) e o ponto de entrada do grave ou virada principal (drop, detectável pelo ataque após filtro passa-baixa em 100 Hz). Registre origem, licença e medições em `assets/<peca>/audio/FONTES.md`.
3. **Alinhar ao momento de valor:** calcule `offset = drop_na_faixa - momento_de_valor_no_video`. Esse `offset` define qual ponto da música toca em `t = 0` do vídeo. Descarte faixas em que `offset < 0` ou `offset + duration > duracao_da_faixa`.
4. **Registrar no `motion.json`:** grave em `audition.music` na ordem recomendada:

```json
{
  "file": "assets/<peca>/audio/faixa.mp3",
  "label": "Nome da faixa",
  "description": "Gênero · clima · BPM",
  "offset": 12.8
}
```

Se `audition.track` estiver vazio, preencha `track` e `offset` com a primeira candidata recomendada. Para peças com abertura contida até o momento de valor, habilite `audition.muffle` (`enabled: true`, `until` no tempo do momento de valor, `cutoff: 2200`). Nunca sobrescreva uma música já escolhida no Studio.

## Níveis e mixagem

Para que o vídeo final soe fiel à prévia do Studio (`studio/src/lib/audio.ts`), a mixagem usa as mesmas referências:

- **Música:** normalizada em **-18,3 LUFS** antes de multiplicar por `audition.volume`.
- **Envelope e filtro:** aplique `fadeIn`, `fadeOut` e o passa-baixa de `muffle` (`until`, `cutoff`, `again`, abrindo suavemente em ~0,05 s).
- **Master:** soma final (música + efeitos) masterizada em **-14 LUFS integrado**, pico real até **-1,5 dBTP**, em modo linear (`loudnorm` em duas passadas) para preservar o contraste entre trechos abafados e abertos.

Ao aplicar a escolha na mixagem, leia `track`, `offset`, `volume`, `fadeIn`, `fadeOut` e `muffle` diretamente do `motion.json` e registre em `assets/<peca>/audio/FONTES.md` a faixa, o trecho usado e a versão.
