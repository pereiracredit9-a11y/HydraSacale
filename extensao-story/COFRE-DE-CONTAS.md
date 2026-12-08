# Hydra Scale Companion — Story com link sem conta logada

Esta versão publica o Story com link **sem aba do Instagram e sem login no navegador**.
A sessão de cada conta fica num cofre dentro da extensão; o Story é montado em um documento
offscreen e enviado pela API privada do Instagram (mesmo motor de antes, mesmas requisições).

## O que mudou

| Arquivo | Mudança |
|---|---|
| `account-vault.js` (novo) | Cofre de contas: importa cookies, valida a sessão, monta o token `IGT:2`, guarda `deviceId` por conta. |
| `contas.html` / `contas.css` / `contas.js` (novos) | Tela do cofre: adicionar, testar, escolher e remover contas, e o botão de publicar. |
| `story-compose.js` / `compose.html` / `compose.js` (novos) | Montagem da mídia (JPEG/MP4 + sticker de link + menção) fora da aba do Instagram. |
| `story-offscreen.js` (novo) | Cria e conversa com o documento offscreen que monta o Story. |
| `story-transport.js` | `session()` passou a aceitar a conta e a ler a sessão do cofre primeiro; os cookies do navegador viraram só o plano B. As checagens de "a conta mudou" na captura de perfil ignoram o cofre (não existe cookie local nesse modo). |
| `background.js` | Roteamento `ESTUDIO_CONTAS_*`, modo `cofre` no preparo (monta no offscreen) e publicação pela sessão guardada. |
| `story-padrao.js` | `info()`/`postar()` não consultam a aba quando a conta está no cofre. |
| `popup-story-padrao.js` / `popup.html` / `popup.css` | Botão **Contas do cofre** no popup e textos do novo modo. |
| `manifest.json` | Permissão `offscreen`. |

Nada novo sai do computador: o cofre é `chrome.storage.local`, sem backend, sem chave de API.

## Como usar

1. `chrome://extensions` → **Modo do desenvolvedor** → **Carregar sem compactação** → escolha esta pasta.
2. Clique no ícone da extensão → **Contas do cofre**.
3. Cole a sessão de uma conta, em qualquer um destes formatos:
   - JSON do **Cookie-Editor** (export de `instagram.com`);
   - JSON do **conector de cookies** do Post Easy;
   - objeto `{"sessionid": "...", "csrftoken": "..."}`;
   - ou só o valor do cookie **`sessionid`** (o id da conta vem dentro dele).
4. A extensão chama `accounts/current_user` e mostra `@usuario`, o id e se o sticker de link está liberado.
5. Escolha a conta na lista (radio) e toque em **Postar Story com link**.
   Publica o Story padrão salvo pelo painel, sem abrir aba do Instagram.

Para várias contas: importe todas, troque a selecionada e publique. A troca é uma escrita no
armazenamento — não existe mais "Trocar de conta" na interface do Instagram.

## O que foi verificado

Testes automáticos (`hydra-test/`, sem tocar no Instagram):

- `vault.test.js` — 23/23: formatos de importação, id extraído do `sessionid`, token `IGT:2`, regra de
  User-Agent, seleção, listagem, remoção e recusas (sessionid vazio / sem id numérico).
- `transport.test.js` — 8/8: sessão sai do cofre sem cookie no navegador; cai para o cookie do navegador
  quando a conta não está no cofre; erro claro quando não há nada; sessão expirada vira mensagem legível.
- `story-padrao.test.js` — 12/12: publica pela conta do cofre **sem abrir nenhuma aba**, monta no offscreen,
  bloqueia repetição em 6 h, trata envio sem confirmação.
- Sintaxe: `node --check` em todos os arquivos alterados/criados.

**Não testado**: uma publicação real no Instagram — exige uma sessão válida e uma conta com o sticker de
link liberado. O primeiro envio é o teste de verdade; o retorno diz se o Story apareceu no perfil
(`naoApareceu`) ou se o link foi confirmado na leitura da mídia.

## Limites reais

- `sessionid` expira (logout, troca de senha, checkpoint, muito tempo parado). O botão **Testar** avisa
  antes de tentar publicar.
- Quem tem o `sessionid` entra na conta: esse computador passa a valer como a própria conta. O cofre não
  guarda senha, mas guarda a sessão.
- Contas novas/sem aquecimento podem ter o Story aceito e o sticker de link descartado pelo Instagram —
  o transporte detecta isso e devolve `naoApareceu`.
- Uma conta por publicação. Chrome guarda um `sessionid` por domínio; por isso a sessão é enviada no
  cabeçalho `Authorization` e não em cookie.

## Compatibilidade

O modo antigo continua: sem conta no cofre, tudo funciona pela aba do Instagram exatamente como antes.
O cofre só é usado quando a conta está nele — e aí a aba não é consultada.
