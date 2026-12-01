# Vídeo demo

O vídeo da página é gravado do app de verdade e montado com motion design, quadro a quadro.

1. Suba um hub vazio: `HUB_DADOS=/tmp/demo node servidor.mjs`
2. Preencha com dados de exemplo: `node scripts/video/semear.mjs`
3. Gere um código de pareamento em **Celular** e grave as duas telas (computador e celular pareado):
   `HUB_IP=<ip do pc na rede> node scripts/video/gravar.mjs /tmp/gravacao <codigo>`
4. Monte e renderize: `scripts/video/fazer.sh /tmp/gravacao`

Precisa de Chromium e ffmpeg. As cenas, os textos e as curvas de movimento ficam em `motion.html`.
