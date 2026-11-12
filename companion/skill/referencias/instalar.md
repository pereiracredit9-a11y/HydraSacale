# R1 Instalar · R3 Marca · R4 Conectar (Zernio ou GoHighLevel) · Problemas comuns

## R1 Instalar (primeira vez, uns 10 minutos)

Diga antes: “Vou instalar o seu estúdio. São 4 partes: o programa, as ferramentas de vídeo, um teste e a sua marca. Te aviso em cada uma.” Faça um passo de cada vez e diga quando terminou.

1. **Node** (o motor que roda o estúdio): `node --version` precisa ser 20 ou mais novo.
   - Windows sem Node: `winget install OpenJS.NodeJS.LTS`. Mac: `brew install node`. Sem winget/brew: peça pra ela baixar em https://nodejs.org (botão LTS) e instalar com “Avançar” em tudo.
   - Depois de instalar, o Windows só enxerga o programa novo num terminal novo: **peça pra ela fechar e abrir o app do Claude** e confira de novo.
2. **Copie o estúdio**: a pasta `app` que vem **dentro desta skill** (`<pasta da skill>/app`, ao lado deste `referencias/`) vai pra `~/estudio-conteudo/app` (crie a pasta). Ela vem limpa, sem posts nem chaves: os 3 posts de exemplo nascem sozinhos na primeira abertura. Se já existir uma instalação, **não apague** `dados/`, `conteudo/`, `editar/` nem `postar/` dela: copie por cima só o resto.
3. **Copie esta skill** (a pasta `estudio-de-conteudo` inteira) pra `~/.claude/skills/estudio-de-conteudo`, pra funcionar em qualquer pasta. No Codex: `~/.codex/skills/`.
4. **Ferramentas de vídeo** (grátis):
   - **FFmpeg**: Windows `winget install Gyan.FFmpeg`; Mac `brew install ffmpeg`. De novo: fechar e abrir o app do Claude, conferir `ffmpeg -version`.
   - **Python 3.10+**: Windows `winget install Python.Python.3.12`; Mac `brew install python`. Depois: `python -m pip install faster-whisper piper-tts` (Mac: `python3 -m pip …`).
   - **Chrome ou Edge** (já vem no Windows o Edge): usado pra desenhar carrossel e capa.
   - O motor de animação (HyperFrames) baixa sozinho na primeira edição; precisa de internet.
   - **Recomendado**: chave grátis do Groq (https://console.groq.com/keys) deixa a transcrição muito mais rápida. Ela pode colar aqui só essa (não é chave de conta de rede social); grave em `ESTUDIO/dados/config.json` no campo `"groq"`, sem apagar o resto do arquivo. Chave da OpenAI no campo `"openai"` deixa a voz do narrado natural (centavos por vídeo).
   - Confira tudo: `node ferramentas/video/ferramentas.mjs`. Explique o que faltar em uma linha cada.
5. **Teste**: `node --test` dentro de ESTUDIO. Tem que terminar com `fail 0`. Se falhar, mostre o erro em português e não siga adiante.
6. **Abra o estúdio**: `node ferramentas/abrir.mjs`. Na primeira vez ele vem com 3 posts de **Exemplo** e no **modo demonstração**: nada é publicado de verdade até ela conectar a linha de publicação (R4). Os exemplos nunca entram na agenda e nunca vão pra rede. Mostre as abas (SKILL.md, R2).
7. **Marca** (R3) e depois **Conectar** (R4), que começa perguntando se ela já tem GoHighLevel.
8. Termine ensinando o básico em 3 linhas: “Pra editar um vídeo, me manda o arquivo aqui ou joga na pasta `editar` do estúdio. Vídeo ou imagem que já está pronto vai na pasta `postar` e vira post sozinho. Pra ideias, é só falar comigo. Pra ver e agendar, use a tela.” Abra as duas pastas pra ela ver onde ficam.

Se ela já tem o estúdio e só recebeu um kit novo (atualização, “atualiza meu estúdio”): faça os passos 2 e 3 por cima (sem apagar `dados/`, `conteudo/`, `editar/`, `postar/`), rode `node --test` e diga o que mudou em 3 linhas (leia a seção “O que mudou” do `COMECE-AQUI.md` da skill).

## R3 Marca (entrevista de até 8 perguntas)

Uma pergunta por mensagem, sempre com um exemplo de resposta. Quando a pessoa já mandou tudo de uma vez, não pergunte de novo: só confirme. Grave com `node ferramentas/estudio.mjs marca marca.json` (escreva o JSON com a sua ferramenta de arquivo, em UTF-8; o comando junta com o que já existe). Ela também edita em Ajustes → Sua marca. Os campos:

```json
{
  "nome": "Clínica Sorriso",
  "usuario": "clinicasorriso",
  "cor": "#0E9F6E",
  "nicho": "clínica odontológica em Campinas, foco em implante e clareamento",
  "publico": "adultos de 30 a 60 anos que adiam o dentista por medo ou preço",
  "oferta": "Avaliação gratuita com plano de tratamento em 1 consulta",
  "tom": "acolhedor, direto, sem termo técnico",
  "cta": "Comenta AVALIAÇÃO que eu te mando os horários",
  "linkBio": "https://…",
  "logo": "",
  "foto": ""
}
```

- A cor é `#RRGGBB`. Se ela não souber, sugira uma que combine com o nicho e mostre o estúdio já na cor (a tela inteira muda).
- `logo`/`foto` aceitam endereço de imagem (https).
- Ensine no fim: “Por que isso importa: com a marca preenchida, cada carrossel, capa e vídeo já sai com a sua cara, sem você pedir.”

## R4 Conectar: escolher a linha de publicação

O estúdio publica por uma de duas **linhas**. Quem escolhe é você com ela, aqui na conversa: a tela não tem botão de trocar a linha e nasce do jeito da linha gravada. Pergunte antes de tudo, uma vez:

**“Você já tem conta no GoHighLevel (GHL)?”**

- **Não tem** (a maioria): linha **Zernio**, a recomendada. Rode `node ferramentas/estudio.mjs linha zernio` (é o padrão; o comando só confirma) e siga **R4a**.
- **Tem**: explique em 3 linhas antes de ela escolher:
  > “Dá pra publicar pelo seu GoHighLevel: o estúdio agenda e publica no Instagram e no TikTok pelo Social Planner da sua subconta e mostra números básicos dos últimos 7 dias.
  > O que muda: o direct automático (“comenta QUERO”) e as respostas aos comentários ficam nos Workflows do GHL (gatilho Instagram Comment); Story, primeiro comentário, capa do Reels, melhores horários, mapa de calor e público não ficam no estúdio.
  > Se você quer o direct automático e os comentários aqui no estúdio, eu recomendo o Zernio mesmo assim (é grátis e dá pra ter os dois).”

  Escolheu Zernio: R4a. Escolheu GHL: `node ferramentas/estudio.mjs linha ghl` e siga **R4b**.
- Conferir a linha ligada a qualquer hora: `node ferramentas/estudio.mjs linha` (diz a linha, se está conectada e o que ela tem).

### R4a Zernio (grátis, recomendado: tudo funciona)

O Zernio é quem publica pra ela. O plano grátis dá 2 contas (Instagram + TikTok) e posts sem limite.

1. Ela cria a conta em https://zernio.com (não pede cartão).
2. Em https://zernio.com/dashboard/api-keys ela cria uma chave (começa com `sk_`).
3. **Ela mesma** cola a chave no estúdio: Ajustes → Contas → passo 2 → Salvar. Peça pra não colar aqui no chat.
4. Ainda em Ajustes ela clica em **Conectar** no Instagram (e no TikTok, se quiser) e faz o login normal. O Instagram precisa ser **conta profissional** (empresa ou criador); a troca é grátis no app: Configurações → Tipo de conta.
5. Confira: `node ferramentas/estudio.mjs contas` (`demo: false` e o Instagram na lista) e `node ferramentas/estudio.mjs saude`.
6. Ofereça apagar os 3 posts de Exemplo (botão Excluir em Posts).

**Modo demonstração** (sem chave): pra testar, ela clica em Conectar e o estúdio cria uma conta de mentira na hora. Dá pra agendar, arrastar e ver o feed; nada sai de verdade. Não mande criar conta no Zernio só pra testar. Se ela pedir pra você deixar tudo pronto pra testar: `node ferramentas/estudio.mjs conectar-demo` conecta as contas de mentira (só funciona no modo demonstração; elas já saem com o @ da marca).

### R4b GoHighLevel (pra quem já tem uma subconta)

Quem publica é o **Social Planner** da subconta dela. O estúdio fala com o GHL por uma **integração privada** (um token que começa com `pit-`).

1. **Criar a integração privada**: na subconta do GHL, Configurações → Integrações privadas → Criar nova integração. Nome: “Estúdio”. Marque os escopos (a tela mostra a mesma lista em Ajustes → Contas):
   - `socialplanner/post.readonly` e `socialplanner/post.write` (ver, criar, mudar e apagar posts)
   - `socialplanner/account.readonly` (ver as contas conectadas)
   - `medias.readonly` e `medias.write` (subir vídeo e imagem)
   - `users.readonly` (o estúdio descobre sozinho o usuário que assina os posts)
   - `locations.readonly` (nome da subconta)
   - se aparecer na lista, o de **estatísticas do Social Planner** (os números de Resultados)
   No GHL os escopos aparecem com nome em inglês (tipo “View Social Planner posts”); combine pelo começo do nome.
2. Ela copia o token na hora: o GHL mostra uma vez só.
3. **Ela mesma** cola em Ajustes → Contas: o token e o **ID da subconta** (o código de uns 20 caracteres que aparece no endereço do navegador depois de `/location/`) → **Conectar**. O ID do usuário fica vazio: o estúdio escolhe o admin da subconta (sem o escopo `users.readonly`, ela informa o ID). Peça pra não colar o token no chat. Se ela insistir: grave `{"token":"pit-...","locationId":"..."}` num arquivo, rode `node ferramentas/estudio.mjs ghl-conectar <arquivo>`, **apague o arquivo** e avise que vale gerar outro token depois.
4. **Instagram e TikTok ela conecta no próprio GHL**: Marketing → Social Planner → conectar as contas (Instagram precisa ser conta profissional). Depois, no estúdio, **Atualizar contas** (ou `node ferramentas/estudio.mjs contas`).
5. Confira: `contas` (`demo: false`, `linha: "ghl"` e o Instagram na lista) e `saude`.
6. Se ela quiser “comenta QUERO, recebe no direct”: ensine o Workflow do GHL (R12, `direct-e-comentarios.md`, parte “Na linha GoHighLevel”).

### Trocar de linha depois

Só pelo Claude: `node ferramentas/estudio.mjs linha zernio` ou `linha ghl`. Antes, diga em 3 linhas o que muda (o texto do começo do R4) e espere o “ok”.
- Os dados das duas linhas ficam guardados: voltar não pede a chave ou o token de novo.
- Se ficaram posts agendados pela outra linha, o comando avisa (`agendadosNaOutraLinha`): eles **saem normalmente por lá**, mas o estúdio só acompanha e só cancela esses posts quando voltar pra ela. Diga isso pra ela.
- Depois de trocar, `contas` e `saude`; se a linha nova ainda não está conectada, siga R4a ou R4b.
- Desligar o GHL do estúdio: `node ferramentas/estudio.mjs ghl-desconectar`.

## Problemas comuns

- **“Não achei o programa ffmpeg/python”**: faça o passo 4 e feche e abra o app do Claude.
- **Transcrição lenta**: coloque a chave grátis do Groq. **Render demorando**: normal levar 1 a 3 minutos por vídeo de 30 s; feche programas pesados.
- **“Não achei Chrome nem Edge”**: instale o Google Chrome ou passe o caminho na variável `NAVEGADOR`.
- **A tela não abre**: rode `node ferramentas/abrir.mjs`. Se der erro, rode `node server.mjs` dentro de ESTUDIO e leia a mensagem. Porta ocupada: ele tenta a seguinte sozinho (ou defina `PORTA=4800`).
- **“Conecte o Instagram antes de agendar”**: falta o R4. Na linha GHL: conectar no Social Planner do GHL e tocar em Atualizar contas.
- **Linha GHL: “O token do GoHighLevel não vale”**: token copiado pela metade, apagado ou de outra conta. Criar outra integração privada e colar de novo em Ajustes.
- **Linha GHL: “falta o escopo …”**: editar a integração privada no GHL e marcar o escopo que a mensagem cita (ela lista todos).
- **Linha GHL: “Esse token não tem acesso a essa subconta”**: o ID da subconta é de outra subconta; pegue o do endereço do navegador na subconta onde criou a integração.
- **Linha GHL: faixa vermelha de conta vencida**: reconectar a conta no Social Planner do GHL (não tem botão Reconectar no estúdio) e Atualizar contas.
- **“Esse post foi agendado pela linha …”**: o post foi agendado pela outra linha; volte pra ela (`linha …`) pra mudar ou cancelar, ou mexa direto no serviço.
- **“A chave do Zernio não vale mais”**: gerar outra em zernio.com/dashboard/api-keys e colar em Ajustes.
- **Faixa vermelha “Seu Instagram @… desconectou”**: clicar em Reconectar e fazer o login de novo; confira com `saude`.
- **“Esse mesmo texto já foi agendado”**: o Zernio bloqueia legenda repetida em 24 h; mude a legenda.
- **Post com erro depois de sair**: abrir em Posts, ler a mensagem em vermelho, corrigir e clicar em Salvar no agendamento.
- **Vídeo do iPhone com cor lavada**: o `preparar` já corrige (HDR); se ainda estiver estranho, mande a folha.jpg pra você olhar.
- **Acento quebrado no Windows**: escreva textos em arquivo (.txt/.json em UTF-8) e passe o arquivo pro comando, em vez de digitar o texto no terminal.
- **Espaço no disco**: `node ferramentas/video/limpar.mjs --dias 30` mostra quanto liberaria; com `--apagar`, apaga projetos antigos (o vídeo pronto continua no estúdio).
