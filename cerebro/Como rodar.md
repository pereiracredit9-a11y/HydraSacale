# Como rodar

## Prévia segura (use esta)
```
node scripts/preview-seguro.mjs
```
Abre em http://127.0.0.1:4747/painel — modo demonstração, sem Supabase, dados em `dados/preview/`. Se a porta estiver ocupada, usa a seguinte: confira o endereço impresso.

⚠️ `npm start` / `Abrir Estudio.cmd` carregam o `.env.local` (que tem a chave de serviço do Supabase) e ligam tarefas a cada 2 minutos, incluindo Maturador automático e push de vendas. Só use quando quiser isso de verdade.

## Testes
```
npm test
```

## Equipe no Maestri
Presets `Sentinela`, `Pincel`, `Bolso`, `Funil` → `claude.cmd --model <modelo> --agent <nome>` (o `.cmd` é necessário porque o PowerShell bloqueia o `claude.ps1`).
Notas compartilhadas ficam no fichário `Central`.
Falar com um agente: `maestri ask "Sentinela" "tarefa"`.
Portais: `Hydra Desktop` (1440x900) e `Hydra Mobile` (390x844).

## Obsidian
Abrir Obsidian → "Abrir pasta como cofre" → pasta `cerebro/`.

Voltar: [[Início]]
