# 🟣 Design — Pincel (Sonnet)

Levantamento inicial de 27/11/2026.

## Medido
- 50 arquivos CSS (~741 KB); `index.html` carrega 49 folhas de estilo.
- 303 usos de `!important`; 37 valores diferentes de breakpoint (mais comuns: 760, 700, 900, 560).
- JavaScript em `public/js` (nível principal): ~1,6 MB sem empacotamento.

## Visto na prévia
- Tela Semana abre bem em desktop e celular, com aviso de conta desconectada no topo.
- O Chrome mostrou o tema azul e o portal do Maestri o tema vermelho (cada navegador guarda o seu): conferir os dois.

## Pendências
- 3 testes do Machine Studio falham: esperam `4 nós`, `ms-no-proc` e `Processando…`, que a tela nova não gera. Decidir se muda a tela ou o teste.
- Consolidar CSS por área antes de criar folhas novas.

Voltar: [[Início]] · Junto com: [[Mobile]]
