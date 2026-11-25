# Machine Studio — configuração (fal.ai)

O Machine Studio recria os workflows da NEIA dentro do Seu Estúdio, rodando na API do **fal.ai**:

| Workflow | O que faz | Modelo padrão (fal) |
|---|---|---|
| **Motion Clone** | Foto do personagem + vídeo de referência → vídeo com o movimento clonado | `fal-ai/wan/v2.2-14b/animate/move` |
| **Motion Transfer** | Transfere a performance de um vídeo-guia para a imagem | `fal-ai/wan-motion` |
| **Upscale V.2** | Aumenta resolução/nitidez de um vídeo | `fal-ai/topaz/upscale/video` |

> Os endpoints acima são editáveis no painel (Machine Studio › Configuração). Se o fal renomear um modelo, você troca ali sem mexer no código. Confira os slugs atuais em https://fal.ai/models.

## 1. Criar a chave do fal

1. Acesse **https://fal.ai** e crie a conta.
2. Adicione crédito (pré-pago, paga só o que usar). Custo do Motion Clone: **US$0,08/s** em 720p.
3. Em **Settings › API Keys**, gere uma chave (começa com `key-…` ou formato `id:secret`).

## 2. Aplicar a migração no Supabase

Abra o **SQL Editor** do Supabase (mesmo projeto do login) e rode uma vez o arquivo:

```
supabase/migracao-020-machine-studio.sql
```

Isso cria a tabela `estudio_plataforma_config`, onde a chave do fal fica guardada **cifrada** pelo servidor.

## 3. Configurar a chave

Duas formas — escolha uma:

- **Pelo painel (recomendado):** entre como admin, abra **Machine Studio** no menu (grupo *Automatizar*), role até **Configuração (admin)**, cole a chave e clique **Salvar**.
- **Por variável de ambiente:** defina `FAL_KEY` no `.env.local` (local) ou nas Environment Variables da Vercel (produção) e faça o deploy. O painel detecta e mostra "Chave ativa (ambiente)".

A chave **nunca** vai para o navegador da turma. Todas as chamadas ao fal saem do servidor.

## 4. Pronto pra turma usar

Qualquer usuário logado vê o **Machine Studio** no menu e usa os 3 workflows:

1. Envia a imagem do personagem (foto) e/ou o vídeo de referência.
2. Escolhe a resolução (quando houver) e clica **Gerar**.
3. O vídeo aparece no card quando fica pronto, com botão de **Baixar**.

O custo de cada geração vai para a **sua** conta do fal (uma chave para toda a turma). Não há cobrança por usuário nesta versão.

## Limites e notas

- Imagem até **12 MB**, vídeo até **90 MB** (enviados ao fal como data URI).
- A rota `/api/machine-studio/run` aceita corpo maior (até ~48 MB) por causa do vídeo em base64.
- Só URLs do próprio fal (`queue.fal.run`, `fal.run`) são consultadas pelo servidor — proteção contra uso indevido do proxy.
- Próximos passos possíveis (v2): sistema de créditos por usuário, histórico de gerações, envio direto do resultado para o editor/publicação.
