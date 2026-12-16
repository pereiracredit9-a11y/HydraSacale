# Cloacker

A aba Cloacker fica dentro da área privada, entre Hydra Priv e Remarketing (`#cloacker`). O uso é de um toque: joga-se a imagem, o áudio ou o vídeo na zona de envio, o tipo é reconhecido sozinho e o botão já sai com o modo certo e o custo à vista. Imagem (0,5 crédito), áudio (1), vídeo visual com áudio (3, padrão), vídeo visual (2) ou vídeo clássico só com áudio (1). O White Script vem preenchido pela categoria: nenhum campo é obrigatório. Os ajustes finos ficam recolhidos em "Ajustes (opcional — já vem pronto)".

## Como um job anda

O navegador envia cada arquivo cru para `POST /api/cloacker/arquivo` (sem multipart) e recebe um id de asset. Depois manda `POST /api/cloacker/jobs` com o tipo, o id do arquivo principal, os ids opcionais (capa, decoy, intro, encerramento) e as opções. Para vídeo, o seletor de saída decide entre visual com áudio (3), visual (2) e clássico (1); a escolha inteira é um toque. O servidor valida as opções, confere o arquivo com `ffprobe`, cobra o crédito e só então coloca na fila. A tela consulta `GET /api/cloacker/jobs/:id` a cada 1,4 s, mostra a barra de progresso e libera `GET /api/cloacker/download/:id` quando o job conclui. `DELETE /api/cloacker/jobs/:id` apaga o job e os arquivos.

Toda rota confere o dono: o job de uma conta não aparece, não baixa e não é apagado por outra. Jobs e assets saem sozinhos depois de 24 horas, e job que estava na fila quando o servidor caiu volta como erro com o crédito devolvido em vez de ficar travado.

Abaixo da saída fica o **Nível do Cloacker**, o único controle do fluxo: **Baixo** (sutil: força 3, zoom 1,015, canais 1 px, ruído 2, decoy 10%, intro 1 s, encerramento 2 s), **Médio** (equilibrado: força 6, zoom 1,035, 2 px, ruído 4, decoy 16%, 1,5 s, 3 s) e **Agressivo** (máximo: força 9, zoom 1,055, 5 px, ruído 8, decoy 28%, 2 s, 4 s). O nível preenche todos os parâmetros de uma vez; mexer em um ajuste fino manualmente solta o seletor e o deixa sem marcação.

Depois de escolher o arquivo, a zona de envio vira a **prévia do próprio material**: o vídeo toca ali dentro (mudo em loop, com botão de play que liga o som), a imagem aparece inteira e o áudio ganha o player. Ao lado ficam nome, tamanho, duração, nível atual, a saída em cartões e o botão de trocar arquivo. A prévia sobrevive às repinturas da tela: `pintar()` guarda tempo, play e mudo e devolve depois de redesenhar.

Quando o job termina, esse mesmo espaço passa a mostrar o **resultado**: player do vídeo/áudio protegido (ou a imagem), o nome final (`original-cloacker.mp4`) e os botões Baixar e Proteger outro. O card "Seu job" da coluna da direita sai de cena para não duplicar.

Os ajustes finos usam controles próprios: sliders com trilha fina e bola em gradiente, selects com seta desenhada, caixas de marcar em gradiente com o visto escuro e botões de anexo em pílula (`Escolher`/`Trocar` + nome). Tudo definido em `public/css/cloacker.css` para a aba não depender do `app.css` do estúdio — a mesma folha vale no site e no pacote portátil.

A saída aparece em cartões (vídeo visual + áudio, visual, clássico) com o custo escrito em cada um, e o nível usa três cartões com barras de intensidade. Cada job pronto mostra uma prévia do resultado — miniatura da imagem, player do vídeo ou ícone de áudio — e um botão grande de baixar. A prévia usa `GET /api/cloacker/download/:id?inline=1` (sem `Content-Disposition: attachment`); o download normal sai com o nome original (`minha foto-cloacker.jpg`) via `disposicaoDownload` em `lib/util.mjs`, com fallback ASCII e `filename*` para acentos.

## Onde ele roda

No Estúdio aberto na sua máquina, a aba processa direto pelo servidor local (FFmpeg do sistema). No site publicado na Vercel a aba **usa o programa aberto na máquina da pessoa**: ela baixa uma vez o `Cloacker-Portable.zip` (85 MB), extrai, abre o `Cloacker.cmd` e deixa a janela preta aberta. A partir daí a própria aba do site detecta a ponte em `127.0.0.1:8790` (portas 8790–8793), manda o arquivo para o FFmpeg local e recebe o download de volta. O arquivo nunca sobe para a nuvem; o site só desenha a tela. Quando o programa está aberto, a aba esconde o saldo e mostra "local" no lugar dos créditos.

O motivo é técnico: a função da Vercel não tem FFmpeg, o disco é efêmero e cada execução tem 60 segundos, o que não cobre upload de vídeo, fila e download. O pacote é gerado por `node ferramentas/cloacker-portable/montar.mjs`, que copia o motor, a interface, o `node.exe` e o `ffmpeg.exe`, e publica `public/Cloacker-Portable.zip`. O servidor do pacote (`ferramentas/cloacker-portable/servidor.mjs`) responde a `GET /api/cloacker/ponte` e libera CORS apenas para o Estúdio (`hydrascale.com.br`, `hydrascale.vercel.app` e localhost), com `Access-Control-Allow-Private-Network` para o Chrome aceitar a chamada a partir de um site HTTPS. A mesma janela também serve a interface em `http://127.0.0.1:8790`, que funciona sozinha, sem o site. Sem `ffprobe` no pacote, a leitura do arquivo cai no próprio FFmpeg (`-i`), então o app funciona só com um binário.

A partir do Chrome 159 o site também precisa da permissão **acesso à rede local** (`local-network-access`/`loopback-network`): sem ela a chamada a `127.0.0.1` fica pendurada em vez de falhar na hora. A aba trata isso: a tentativa automática usa 1,2 s, o botão "conectar" espera 12 s e, se a permissão ainda estiver em "prompt", o aviso explica que é preciso tocar em **Permitir**; se estiver "denied", orienta a liberar no cadeado do endereço. A permissão fica salva por site depois do primeiro aceite. Se a ponte continuar bloqueada, a tela ainda oferece **Usar o programa direto (sem o site)**, que abre `http://127.0.0.1:8790` — o pacote tem interface própria e processa sozinho.

## O que cada modo faz

Imagem: reescala, reenquadra e desloca os canais R e B em direções opostas, espelha se pedido e desenha o White Script em mosaico sobre a arte. Os parâmetros saem de uma semente derivada do id do job, então o mesmo job dá sempre o mesmo resultado e a força (1 a 10) aumenta o efeito de forma monotônica em vez de sortear. A capa opcional é misturada sobre a imagem (46% original, 54% capa) antes dos efeitos.

Áudio: separa o original, reduz para mono, inverte a fase do canal direito e soma a voz do White Script normalizada por plataforma. O resultado é estéreo com os canais em antifase (correlação em torno de -0,98), o que atrapalha detecção automática sem mudar o que a pessoa ouve em aparelho estéreo. O modo `compat` usa inversão parcial para não sumir em aparelho mono.

Vídeo: copia o fluxo de vídeo sem recodificar (`-c copy`) e troca só o áudio pelo mesmo tratamento antifase. É o modo mais rápido e o único que preserva a qualidade original do vídeo.

Vídeo visual: aplica zoom com corte central, deslocamento de canais, ruído por quadro (semente fixa por job), espelho opcional, decoy em baixa opacidade, intro e encerramento com imagem, extensão de preto com ruído no fim e, se ligado, o áudio antifase. O encerramento aceita movimento de zoom lento, que anima de verdade (o CloakAds anuncia o mesmo recurso e entrega quadro parado).

A voz do White Script é sintetizada localmente: SAPI no Windows, `espeak-ng` no Linux/macOS, e ruído branco como último recurso quando nenhum dos dois existe. `lib/cloacker-tts.mjs` escolhe a voz pela cultura e ajusta a velocidade; o arquivo é gerado por job, no idioma pedido.

## Créditos

Cada conta começa com 300 créditos (`CLOACKER_CREDITS`). O saldo fica em `dados/cloacker/<usuario>/estado.json`, junto com os jobs. Falha no processamento devolve o crédito automaticamente e a mensagem na tela diz isso. Só o administrador adiciona créditos, por `POST /api/cloacker/creditos`. A cobrança acontece depois da validação, nunca antes: arquivo inválido, formato errado ou saldo insuficiente não consomem crédito.

## Limites e configuração

`CLOACKER_MAX_MB` (padrão 200) limita o tamanho de cada arquivo; `CLOACKER_CONCORRENCIA` (padrão 1, máximo 3) define quantos jobs rodam ao mesmo tempo. `CLOACKER_FFMPEG` e `CLOACKER_FFPROBE` apontam para binários fora do PATH. Formatos aceitos: JPG, PNG, WebP, MP3, WAV, M4A, OGG, MP4, MOV, WebM e MKV.

## Dados no disco

`dados/cloacker/<usuario>/assets` guarda os uploads, `<job>` guarda a entrada copiada, os temporários e a saída. `erro.log` fica no servidor apenas para diagnóstico: o cliente recebe uma mensagem genérica com o estorno, sem stderr do FFmpeg.

## Validação

`node --test tests/cloacker.test.mjs` cobre validação de opções, custos, determinismo e monotonia dos parâmetros de imagem, montagem dos filtros de áudio, vídeo e texto, e as garantias de saldo e de posse do job. Os quatro pipelines foram executados de ponta a ponta contra mídia real (imagem, áudio, vídeo e vídeo visual com intro, encerramento e extensão) antes da entrega.
