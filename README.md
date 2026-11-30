# RING Hub

Seu hub pessoal: tarefas, hábitos e dinheiro num lugar só. Ele roda no seu computador e vira app no seu celular,
sem conta, sem nuvem e sem mensalidade. O que você marca no celular aparece no computador na hora, e o contrário
também.

**Página do projeto:** https://isisalencastro.github.io/ring-hub/

<p align="center">
  <img src="docs/img/cel-hoje.webp" width="230" alt="Tela Hoje no celular">
  <img src="docs/img/cel-habitos.webp" width="230" alt="Tela Hábitos no celular">
  <img src="docs/img/cel-dinheiro.webp" width="230" alt="Tela Dinheiro no celular">
</p>

É a versão aberta e enxuta da RING, o assistente pessoal que eu uso todo dia. A RING completa tem IA, cofre
criptografado e muita coisa só minha; aqui ficou o coração dela: o computador como servidor (o "deck") e o celular
como app.

## O que tem

- **Hoje**: o que fazer hoje, os hábitos do dia e o saldo do mês numa tela.
- **Tarefas**: com data ou sem; atrasadas ficam em vermelho.
- **Hábitos**: um cartão colorido por hábito, com emoji, dias seguidos e os últimos 7 dias. Um toque marca o dia.
- **Dinheiro**: entrou, saiu e saldo do mês. Digite o valor do jeito brasileiro (`1.234,56`).
- **Celular**: QR code e código de 6 dígitos para conectar seus aparelhos, e a lista de quem está conectado.

## Do zero ao app no celular

### 1. Instale o Node.js (uma vez só)

Baixe a versão LTS em [nodejs.org](https://nodejs.org) e instale como qualquer programa. Para conferir, abra o
terminal (no Windows: menu Iniciar → "Terminal") e digite:

```bash
node -v
```

Se aparecer `v20` ou maior, está pronto.

### 2. Baixe e rode o hub

```bash
git clone https://github.com/isisalencastro/ring-hub.git
cd ring-hub
npm install
npm start
```

Sem git? Na página do repositório, clique em **Code → Download ZIP**, descompacte, abra o terminal dentro da pasta
e rode só `npm install` e `npm start`.

O terminal mostra algo assim:

```
  RING Hub rodando.

  Neste computador:  http://localhost:4747
  Na rede (celular): http://192.168.0.12:4747
```

Abra `http://localhost:4747` no navegador do computador. Pronto: o hub já funciona aqui.

### 3. Conecte o celular

1. Deixe o celular **no mesmo Wi-Fi** do computador.
2. No computador, abra a aba **Celular** (em tela larga ela já fica à direita).
3. Aponte a câmera do celular para o QR code. Ele abre o hub já com o código e conecta sozinho.

Sem câmera? Digite no navegador do celular o endereço "Na rede" que o terminal mostrou e depois o código de 6 dígitos.
O código vale 5 minutos e só uma vez.

> O Windows pode perguntar se o Node.js pode usar a rede. Marque **Redes privadas** e permita; sem isso o celular
> não alcança o computador.

### 4. Instale como app

- **iPhone (Safari):** botão Compartilhar → **Adicionar à Tela de Início**.
- **Android (Chrome):** menu ⋮ → **Instalar app** ou **Adicionar à tela inicial**.

O ícone azul aparece junto dos seus apps e abre em tela cheia, sem a barra do navegador.

### 5. Fora de casa (opcional)

Pelo Wi-Fi, o hub só funciona dentro de casa. Para usar na rua, o jeito mais simples é o
[Tailscale](https://tailscale.com) (grátis para uso pessoal), que liga seus aparelhos numa rede privada:

1. Instale o Tailscale no computador e no celular e entre com a mesma conta.
2. No computador, rode `tailscale serve --bg 4747`.
3. No celular, abra o endereço `https://<nome-do-computador>.<sua-rede>.ts.net` que o comando mostrar e conecte
   com o código, como no passo 3.

De bônus você ganha HTTPS, e o app passa a abrir mesmo quando a rede demora.

## Como funciona

```
 celular / tablet / outro PC                     seu computador (o deck)
 ┌────────────────────────┐   Wi-Fi ou Tailscale  ┌──────────────────────────┐
 │ app no navegador (PWA) │ ───────────────────▶  │ servidor.mjs (Node.js)    │
 │ cookie do aparelho     │ ◀── aviso ao vivo ──  │ dados/hub.json            │
 └────────────────────────┘     (SSE)             └──────────────────────────┘
```

- `servidor.mjs` serve o app e uma API pequena. Cada mudança é uma ação (`tarefa.criar`, `habito.marcar`...) que passa
  por `nucleo.mjs`, é validada, gravada em `dados/hub.json` e avisada a todos os aparelhos abertos.
- `nucleo.mjs` tem as regras (sequência de hábitos, saldo do mês, valores em reais) e é o mesmo arquivo no servidor e
  no navegador.
- `public/` é o app: HTML, CSS e JavaScript sem framework e sem etapa de build.
- Uma dependência só: [`qrcode`](https://www.npmjs.com/package/qrcode), para desenhar o QR.

### Seus dados

Tudo fica em `dados/hub.json`, um arquivo de texto no seu computador. Para fazer backup, copie a pasta `dados/`.
Para guardar em outro lugar, rode com `HUB_DADOS=/caminho/da/pasta npm start`. Para trocar a porta, `PORT=5000 npm start`.

### Segurança

- Quem abre `localhost` no próprio computador é dono. Qualquer outro aparelho precisa do código de 6 dígitos, que
  muda a cada 5 minutos, vale uma vez e trava depois de 5 tentativas erradas.
- Cada aparelho conectado recebe uma chave própria (cookie `HttpOnly`); o servidor guarda só o hash dela. Na aba
  **Celular** você desconecta qualquer aparelho.
- Pedido que chega por proxy (como o `tailscale serve`) nunca é tratado como dono, mesmo vindo de `127.0.0.1`.
- Escritas só da mesma origem e com JSON; tudo que chega da rede é validado no `nucleo.mjs`.
- Pelo Wi-Fi o tráfego é HTTP comum: use em redes em que você confia, ou o Tailscale fora delas.

## Desenvolvimento

```bash
npm test     # testes das regras (node --test)
npm start    # sobe em http://localhost:4747
```

## Licença

[MIT](LICENSE). Feito por [Isis Alencastro](https://isisalencastro.site).
