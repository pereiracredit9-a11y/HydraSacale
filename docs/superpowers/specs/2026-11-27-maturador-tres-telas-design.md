# Maturador em três telas e menos recarregamentos

Aprovado em 2026-11-27. Entrega: Companion 4.123.0.

## Intenção
Deixar o Maturador mais direto para quem trabalha nele e fazer a extensão recarregar o Instagram só quando precisar.

## Metas, não metas e o que seria falha
- Meta: três telas (Começar, Perfil, Ações), com a revisão junto do botão Iniciar.
- Meta: foto e bio na mesma página; nome e @ numa única visita à Central de Contas; navegação pelos menus do Instagram.
- Meta: na criação, comprar o e-mail Hydra SMS um por vez, na hora de usar.
- Fora do escopo: disfarces contra detecção de automação, troca de IP ou proxy, reescrever o motor da extensão, Gmail via Hydra SMS.
- Falha: perder uma função existente; publicar Story, enviar DM ou comprar duas vezes; cobrar sem a pessoa ter confirmado o total; dar como salvo o que não foi conferido.

## Abordagens
| Caminho | Troca | Resultado |
|---|---|---|
| Só redesenhar a tela | Rápido, mas os recarregamentos continuam | Recusado |
| Reescrever a extensão | Liberdade total, alto risco de quebrar etapas | Recusado |
| Tela nova com ajustes pontuais na extensão | Mantém o motor que já funciona | **Escolhido** |

## Decididas
1. **Começar:** Maturar conta (escolhe o Instagram aberto) ou Criar conta (quantas de 1 a 5, nascimento, senha).
2. **Perfil:** foto, nome, @usuário e bio, com prévia. Foto e bio valem para o lote todo.
3. **Ações:** Story com menção e link, curtir, salvar posts, DM para a própria conta, resumo e Iniciar.
- Mais opções: colar lista Gmail/Outlook, conta profissional, seguir perfis, Zernio.
- E-mail do Hydra SMS: R$ 0,50, mail.com ou email.com.
- As pausas atuais continuam; esperas seguem o carregamento da tela.

## Fica com quem constrói
Desenho visual, nomes internos e ordem das tarefas.
