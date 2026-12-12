# Hydra Scale · Auxiliar local do Maturador

Requisitos: Windows, Google Chrome instalado e Node.js 22 ou mais recente. Não há dependências npm nem download de outro navegador.

1. Extraia o ZIP inteiro para uma pasta e abra **Iniciar auxiliar do Maturador.cmd**. Mantenha essa janela aberta.
2. No seu Chrome habitual, instale/atualize e ative o Companion desta versão. Entre no Hydra Scale uma vez.
3. Abra seu Gmail/Outlook nesse mesmo Chrome e permita o acesso pela extensão.
4. No Maturador, escolha a caixa e a quantidade de contas. Em **Trabalhe em paralelo**, selecione de 2 a 5 sessões.
5. Abra **Conectar auxiliar local** e cole o código de conexão de oito dígitos exibido na janela. Esse é um código do auxiliar, não o código recebido por e-mail.
6. Complete o perfil e a rotina, revise, autorize e inicie. O painel precisa continuar aberto para a extensão ler os códigos. Para quatro contas em paralelo, escolha quatro sessões (três sessões deixam a quarta conta na fila).

Ao atualizar uma fila da versão 4.148 ou anterior: cancele o lote antigo, encerre o auxiliar anterior, extraia o pacote 4.155.0 atualizado, abra o iniciador novamente e conecte o novo código. Extensão, painel e auxiliar precisam estar na mesma versão; o painel avisa se detectar auxiliar antigo.

O auxiliar abre um Chrome separado, sem usar nem alterar seus perfis habituais. Cada Instagram tem um contexto próprio de cookies e armazenamento. Não é necessário instalar a extensão ou entrar no Hydra em cada janela.

## Mesmo Gmail para cinco contas

É uma meta de até cinco cadastros, sujeita à aceitação do Instagram. O sistema conserva o endereço escolhido, sem inventar aliases. Todos os formulários são preenchidos em paralelo, incluindo a data de nascimento, antes de cada um aguardar sua vez de enviar. Para não misturar mensagens da mesma caixa, somente um cadastro por e-mail solicita/confirma código de cada vez. A próxima solicitação começa três segundos após a confirmação anterior; foto, bio e as outras etapas desse perfil continuam em paralelo. Caixas diferentes podem confirmar em paralelo.

Se ocorrer falha comum antes de solicitar código, a fila segue. Se houver código pendente ou sem confirmação, as outras contas desse e-mail são encerradas com aviso de conferência; outras caixas continuam. Confira o cadastro anterior antes de iniciar outra fila. Os códigos já utilizados são compartilhados entre as contas da caixa, na memória da extensão.

CAPTCHA, 2FA, alteração de sessão e verificações de identidade aguardam a pessoa na janela correspondente. **Continuar após conferir** retoma o motor; não resolve verificações automaticamente. Múltiplas sessões também não garantem que o Instagram aceite todos os cadastros.

## Depois do código

Preencher o código não significa finalizar a conta. O cadastro só fica confirmado após conferir a sessão autenticada do usuário esperado. A próxima confirmação pode iniciar enquanto foto, bio, conta profissional, Story, mensagem e navegação da anterior continuam, conforme as etapas escolhidas. O painel mostra separadamente cadastros confirmados, rotinas concluídas e cada etapa.

Se o Instagram voltar à tela normal de login depois de uma tentativa de confirmação ou durante a rotina, o motor pode retomar o acesso uma única vez com a senha temporária já autorizada, sem registrar a senha em logs. Se não confirmar a sessão em 30 segundos, ou se surgir CAPTCHA/2FA/checkpoint, aguarda sua conferência e preserva as etapas. Continuar após o login manual retoma a etapa pendente. Conta diferente nunca é substituída automaticamente.

Não reinicie como novo cadastro um usuário que já tenha sido criado; confira a conta e use a preparação de conta existente quando necessário.

## Pausar e encerrar

- **Pausar todas** interrompe as rotinas; **Continuar após conferir** retoma após sua revisão.
- **Cancelar fila** interrompe o lote e fecha seus contextos. As sessões finalizadas permanecem abertas para conferência. Use **Fechar janelas concluídas**, inicie outro lote ou encerre o auxiliar para fechá-las. Os resultados aparecem no painel e no histórico, e as credenciais seguem o mecanismo já existente de entrega/Cofre.
- Se o painel/licença/extensão deixar de responder por 45 segundos, o auxiliar pausa a fila. Reconecte o painel e continue após conferir.
- Ao terminar, encerre a janela do auxiliar. Um novo início gera outro código de conexão. O pareamento fica somente na sessão do Chrome.

O servidor aceita apenas conexões locais em 127.0.0.1:4777, com origem de extensão, pareamento de uso único e token. Senhas, códigos de confirmação e o armazenamento dos motores ficam em memória; não são escritos em arquivos nem logs. A única exceção são os cookies de sessão de cada conta, guardados em disco para a conta continuar logada (veja **Cookies e sessão**). O Chrome pode manter arquivos técnicos temporários, removidos ao encerrar normalmente.

## Cookies e sessão (4.196.0)

- Cada conta tem um pote de cookies próprio em `%LOCALAPPDATA%\HydraMaturador\cookies`, com um arquivo por conta (e-mail + @). O pote é gravado ao fim de cada navegação, a cada 15 segundos e ao fechar a sessão.
- O Chrome do auxiliar continua usando perfil temporário por execução, mas os cookies da conta são restaurados no contexto novo. Fechar o auxiliar, fechar o Chrome ou reiniciar o computador não desloga mais a conta criada.
- Contas diferentes não compartilham o pote: o arquivo é derivado do e-mail e do nome de usuário. Apagar os cookies de uma conta (`clearCookies`) apaga também o arquivo dela.
- O que fica em disco é somente o cookie (incluindo `sessionid`, que é a sessão). Senha, código de e-mail e conteúdo dos formulários continuam apenas em memória.
- No fluxo do Companion, a sessão também já era guardada no Cofre de contas (`chrome.storage.local`) assim que o cadastro termina; ela sobrevive ao fechamento do navegador do mesmo jeito.

## Cloaker e proxy (4.195.0)

Cada conta abre com o aparelho escolhido no Criador (iOS, MacBook ou Android): user-agent, tela, toque, idioma, fuso, núcleos, memória, WebGL, canvas, áudio e WebRTC vêm de um perfil estável derivado da própria conta. A mesma conta mantém a mesma impressão digital ao retomar a sessão; contas diferentes não compartilham perfil.

Quando o lote reserva proxy no pool, o auxiliar abre o Chrome da conta com essa saída e responde o desafio de senha do proxy. Sem proxy no plano (modo direto), a conta usa a conexão do computador. O painel só entrega a URL da proxy reservada; o endereço não fica no histórico nem no relatório da fila.

Quem já tinha o auxiliar antigo precisa baixar o ZIP 4.196.0 no cartão **Auxiliar local**, encerrar a janela anterior e conectar o código novo. O painel e o Companion avisam quando o auxiliar conectado não é dessa versão.

## Estado de validação desta entrega

Fila, motor real do Companion com adaptador simulado, ponte da extensão, isolamento de comandos/contextos e API local têm testes automatizados. A interface foi conferida em prévias de 390 e 1200 pixels.

A tentativa de testar cinco contextos no Chrome local deste ambiente falhou por erro de GPU/acesso negado do sandbox. Isso não foi contornado. Ainda falta validar as cinco janelas, a coleta real de Gmail/Outlook e o cadastro real completo fora desse ambiente. Esta entrega não representa cinco contas reais criadas ou um fluxo real homologado.


### Acompanhamento em segundo plano (4.155.0)
Após iniciar a fila, a extensão principal acompanha o auxiliar por alarme a cada 30 segundos, inclusive quando o painel está sem foco. Mantenha o Chrome principal, suas caixas de e-mail e o auxiliar abertos, com a extensão e licença ativas. Se a conexão ficar sem resposta por 2 minutos, o auxiliar pausa com esse motivo e aguarda você reconectar/continuar. Uma pausa manual não é retomada sozinha. Erros ordinários em foto e outras etapas posteriores ao cadastro ficam no relatório sem descartar todas as etapas seguintes.

## Gmail Sirius (4.181.0)
Escolha de 1 a 5 contas com o mesmo e-mail. Para sobrepor perfil/maturação com os próximos cadastros, use 2 a 5 sessões e pareie este auxiliar. Não é necessário abrir nem fazer login no Gmail comprado. O painel prepara a Sirius antes de cada solicitação no Instagram e libera um código pago por conta/reenvio pelo preço do pedido. Mantenha o painel aberto. Uma única sessão no Chrome principal termina toda a rotina antes de trocar a conta.

## Atualização 4.181.0

A abertura dos motores é organizada em sequência; depois de iniciar, cada sessão continua em paralelo. Falhas antes de solicitar um código não bloqueiam o Gmail das demais contas. O painel prepara a Sirius antes de reenviar um código atrasado (75 segundos, até duas renovações automáticas). Atualize também o Companion e recarregue o painel para usar esse fluxo.
