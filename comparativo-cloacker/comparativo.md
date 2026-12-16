# Cloacker do Estúdio x CloakAds — mesma entrada, mesma configuração

Entrada: `entrada.mp4` (h264 360x640, 6.0s) e `entrada.jpg`.

## Vídeo

| Item | CloakAds (deles) | Cloacker (nosso) |
|---|---|---|
| Clássico — vídeo copiado sem reencode | sim | sim |
| Clássico — codec do áudio | aac 198097 bps | aac 196140 bps |
| Clássico — duração | 6.0 s | 6.0 s |
| Clássico — tamanho | 719085 B | 717578 B |
| Clássico — corr(L,R) | -0.985 | -0.984 |
| Clássico — antifase detectada | sim | sim |
| Clássico — corr(L,original) | 0.867 | 0.886 |
| Clássico — corr(R,original) | -0.866 | -0.885 |
| Visual — resolução/fps | 360x640 / 25/1 | 360x640 / 25/1 |
| Visual — bitrate do vídeo | 752957 bps | 689244 bps |
| Visual — duração | 6.0 s | 6.023 s |
| Visual — segundos extras (intro+tail) | 0.0 | 0.02 |
| Visual — diferença média por pixel (MAE 0–255) | 15.17 | 18.43 |
| Visual — zoom estimado | 1.035 | 1.035 |
| Visual — áudio camuflado | não | não |
| Metadados (tags do container) | 4 tags | 3 tags |

## Imagem

| Item | CloakAds (deles) | Cloacker (nosso) |
|---|---|---|
| Formato/tamanho | JPEG 900x900 | JPEG 900x900 |
| Bytes | 124488 | 122296 |
| Diferença média por pixel (MAE) | 6.02 | 16.78 |
| Semelhança com a entrada (PSNR) | 23.88 dB | 15.32 dB |

## Veredito (o que isso significa)

| Pergunta | CloakAds (deles) | Cloacker (nosso) | Igual? |
|---|---|---|---|
| O vídeo do clássico perde qualidade? | Não (stream copiado) | Não (stream copiado) | **igual** |
| Áudio fica em antifase (cancela no mono)? | Sim, corr -0.985 | Sim, corr -0.984 | **igual** |
| O áudio original continua audível no estéreo? | Sim, corr 0.867 | Sim, corr 0.886 | **igual** |
| Zoom aplicado no vídeo visual | 1.035 | 1.035 | **igual** |
| Quanto a imagem muda (vídeo visual, MAE) | 15.17 | 18.43 | parecido, nosso um pouco mais forte |
| Intro/encerramento alongam o vídeo sem imagem? | Não | Não | **igual** |
| Deixa rastro do exportador nos metadados? | Sim (`encoder=Lavf62.3.100`) | Não | **nosso melhor** |
| Imagem: mexe nos pixels | Sim (MAE 6,02) | Sim (MAE 16,78) | nosso mexe mais |
| Imagem: estampa o White Script | Sim, mas bem discreto | Sim, em mosaico e legível | **nosso mais forte** |

Resumo em uma linha: no áudio e no vídeo clássico o nosso entrega o mesmo resultado do CloakAds com o mesmo peso de arquivo; no visual a diferença medida é pequena; na imagem o nosso aplica mais camadas (texto + canais) e não deixa a assinatura do FFmpeg no arquivo.


## Como ler

- `corr(L,R)` perto de **-1** significa áudio em antifase: o som existe no estéreo, mas cancela quando o aparelho soma os canais. É o núcleo do cloaking de áudio.
- `video copiado sem reencode = sim` quer dizer que o stream de vídeo é idêntico bit a bit ao original (nenhuma perda de qualidade).
- MAE é a diferença média por pixel (0 = idêntico, 255 = oposto). Para vídeo visual, valores altos mostram que a imagem realmente mudou.
- `zoom estimado` vem do melhor encaixe entre o quadro de saída e um recorte central da entrada.
