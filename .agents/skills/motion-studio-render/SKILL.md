---
name: motion-studio-render
description: Use quando houver pedido explícito para renderizar uma peça do Motion Studio (incluindo o prompt do botão Renderizar), mixar a trilha final e entregar uma nova versão verificada.
---

# Render e revisão no Motion Studio

Parte de `motion-studio`. Execute esta etapa somente quando a renderização for solicitada explicitamente. Pedidos comuns de edição, anotações ou novas opções de som terminam na prévia HTML.

O prompt copiado pelo botão "Renderizar" traz um retrato completo das decisões da interface, inclusive ajustes ainda não salvos. Aplique essas escolhas na composição e na mixagem preservando materiais e candidatas novos do `motion.json`. Os controles On/Off do mapa afetam apenas a prévia local e ficam fora da mixagem final.

## Passos

1. **Revisar anotações pendentes:** leia `notes` com `resolved: false` em `projects/<peca>/motion.json`. Para anotações com `time`, inspecione o quadro antes de alterar o código:
   ```bash
   bun tools/still.ts <peca> renders/<peca>/vN/stills nota=<time>
   ```
2. **Criar versão sem sobrescrever:** escolha a próxima pasta livre `renders/<peca>/vN/`. Antes de modificar o código de uma versão já entregue, copie o código-fonte anterior para `renders/<peca>/vN-anterior/fonte/` (ou salve o snapshot da nova entrega em `renders/<peca>/vN/fonte/`).
3. **Aplicar escolhas:** incorpore a alternativa de cena escolhida (`scenes[].selected`), a música (`motion-studio-music`) e os efeitos (`motion-studio-sound-effects`) lendo diretamente do `motion.json` e do retrato do pedido.
4. **Gerar trilha (quando houver áudio):** monte a mixagem seguindo as referências de nível (-18,3 LUFS música, -24 dBFS pico RMS 30 ms efeitos, master linear em -14 LUFS / -1,5 dBTP) e salve `renders/<peca>/vN/trilha.wav`.
5. **Renderizar o vídeo:** use o pipeline portátil (Windows e Linux):
   ```bash
   bun tools/render.ts <peca> renders/<peca>/vN/<peca>.mp4 2 --audio renders/<peca>/vN/trilha.wav
   ```
   Sem áudio, omita `--audio`. Para renderizar quadros PNG em vez de MP4 (útil para inspeção quadro a quadro ou checagem de saltos), passe uma pasta como saída:
   ```bash
   bun tools/render.ts <peca> renders/<peca>/vN/frames 2
   ```
   Se a máquina não tiver VAAPI ou GPU acelerada, `tools/render.ts` seleciona `libx264` automaticamente (também configurável com `MOTION_ENCODER=x264` e `MOTION_SOFTWARE=1`).
6. **Executar checagens:**

| Checagem | Comando / método | Critério |
| --- | --- | --- |
| Saltos de um quadro e loop | `python tools/jumps.py <frames-dir> <fps>` (opcional quando gerar PNGs) | sem salto inexplicado acima de 3× a vizinhança; costura suave em loops |
| Loudness (com áudio) | `ffmpeg -hide_banner -nostats -i <video.mp4> -af ebur128=peak=true:framelog=quiet -f null -` (use `NUL` no Windows ou `-` com `ffmpeg`) | ~-14 LUFS integrado, pico real até -1,5 dBTP |
| Sincronia de áudio | conferir ataque do drop e dos cliques contra os tempos da cena | diferença até 10 ms |
| Legibilidade | conferir stills das cenas principais | textos legíveis e sem sobreposição |

7. **Atualizar manifesto:** atualize `duration` e `scenes[]` se tempos mudaram, marque como `resolved: true` apenas as anotações atendidas e defina `status: "review"`. Preserve `approvedFile` para a aprovação final no Studio.

## Entrega

Informe para cada anotação o que mudou, as medições obtidas nas checagens, eventuais itens pendentes e o link `http://127.0.0.1:4318/#/projects/<peca>/workspace`.
