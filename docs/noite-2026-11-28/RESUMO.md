# Resumo da noite · 28/11/2026

Sem commit, push, deploy, versão nova, ZIP ou compra.

## Entregas
| Agente | Tarefa | Resultado |
|---|---|---|
| Pincel | Tema 3 "Mono Bots" | Aplicado como opção em Ajustes > Aparência. Prévia em `docs/mono-bots/previa.html`; capturas na mesma pasta |
| Funil | 3 falhas antigas do Machine Studio | Teste estava desatualizado; atualizado sem remover testes |
| Bolso | Popup lento | Medido em Chrome headless: o desfoque não é a causa. Nada alterado |
| Sentinela | Segurança e servidor | Nenhum segredo real no repositório; endereço reserva e `WEBHOOK_INVALID` corrigidos. Ver `Sentinela.md` |

## Teste (rodado pelo Cérebro)
`npm test`: 1293 testes, 1288 passaram, 0 falhas, 5 ignorados. Nenhuma alteração em `extensao-story`, `public/js/maturador*`, ZIPs ou `.env`.

## Segunda rodada (após 03:30)
- Sentinela: em `/midia/`, corrigidas duas falhas (busca de endereços internos e queda do servidor com URL malformada) e a regressão de áudio. Ver `Sentinela.md`, seção 5.
- Pincel: ícones azuis neutralizados no Mono Bots; cache do app `v170`. Outras partes ainda são azuis (Cofre, chave do Story, Canvas, textos do Maturador, gráficos).
- `npm test` mais recente (Cérebro): 1300 testes, 1295 passaram, 0 falhas, 5 ignorados.
- Sem correção: `.svg` aceito como mídia e janela de DNS rebinding.

## Falta (dono)
1. Revisar o tema e fazer commit + push. Pelo `AGENTS.md`, toda entrega sobe a versão do Companion; isso não foi feito porque o ZIP novo levaria junto a automação do Maturador.
2. Popup: dizer se o que demora é a janela abrir ou o "Verificando…", e quantas abas do Instagram estavam abertas.
3. Conferir `SITE_URL` na Vercel e os webhooks cadastrados com o domínio antigo.
4. `.github/workflows/alertas.yml` ainda cai no domínio antigo se `ESTUDIO_URL` não existir.
5. Trocar a chave do SMSBear exposta no chat.
6. Suspeita baixa: `X-Forwarded-For` confiável fora da Vercel (detalhe em `Sentinela.md`).

## Fora do escopo
Automação de contas no Maturador e e-mail temporário: não trabalhados nem revisados.
