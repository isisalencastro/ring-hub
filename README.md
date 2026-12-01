# RING Hub

Seu hub pessoal e o **harness da sua IA**: tarefas, agenda, estudos, uma KnowledgeBase de dev, diário, metas,
finanças e saúde num lugar só, com um **servidor MCP** para a sua IA pessoal (Claude, Cursor, Hermes ou qualquer
agente) ler a sua vida, agir nela e **guardar o que aprende sobre você** em Markdown que você controla.
Roda no seu computador e vira app no seu celular, sem conta, sem nuvem e sem mensalidade.

**Página do projeto:** https://isisalencastro.github.io/ring-hub/ · **Vídeo demo:** [docs/img/demo.mp4](docs/img/demo.mp4) · **Marca:** https://isisalencastro.github.io/ring-hub/marca/

<p align="center">
  <img src="docs/img/cel-hoje.webp" width="200" alt="Tela Hoje no celular">
  <img src="docs/img/cel-estudos.webp" width="200" alt="Revisão de cartões no celular">
  <img src="docs/img/cel-financas.webp" width="200" alt="Finanças no celular">
  <img src="docs/img/cel-metas.webp" width="200" alt="Metas no celular">
</p>

É a versão aberta da RING, o assistente pessoal que eu uso todo dia. Ficaram todas as áreas que servem para qualquer
pessoa. Saiu o que era só meu: cofre criptografado, empresa, redes sociais e integrações pessoais.

## O que tem

| Área | O que faz |
| --- | --- |
| **Hoje** | O dia numa tela: saudação com relógio e o Ringo, os quatro números do dia (tarefas, hábitos, foco, água), avisos de prova e revisão, a captura em linguagem natural, "Sua semana", o próximo compromisso e as tarefas. |
| **Tarefas** | Prioridade, etiquetas, data e hora, pessoal ou profissional, repetição (todo dia, dias da semana, todo mês), nota, lista agrupada e quadro A fazer / Em andamento / Feito. |
| **Agenda** | Compromissos com hora e local, repetição e exceções ("tirar só este dia"), semana e mês, lembretes diários, exportar e importar `.ics` (Google, Apple, Outlook). |
| **Estudos** | Matérias com cor, provas e entregas, links, minutos estudados, quadro de tópicos (A estudar → Dominado), cartões com revisão espaçada (SM-2) e páginas na KnowledgeBase. |
| **KnowledgeBase** | Notas em Markdown no seu disco (`dados/kb`), compatíveis com o Obsidian: `[[links]]`, `#tags`, avisos `> [!tip]`, caixas `- [ ]`, tabelas e código. Árvore de pastas, busca no texto, backlinks, grafo e modelos para quem programa: TIL, snippet, decisão técnica (ADR), bug resolvido, resumo de aula, projeto e glossário. |
| **Diário** | Uma nota por dia (`Diário/AAAA-MM-DD.md`), com humor e calendário do mês. |
| **Metas** | Metas que se medem sozinhas: vezes que fez um hábito, minutos de estudo, tarefas de uma etiqueta, dinheiro que sobrou, treinos, ou um número que você atualiza. Pilares da vida e roda da vida. |
| **Finanças** | Lançamentos com categoria sugerida, contas fixas e parcelas que entram como previsto, botão Paguei, saldo dia a dia, gastos por categoria, últimos 6 meses e patrimônio (reserva, investimentos, dívidas, quantos meses a reserva cobre). |
| **Bem-estar** | Hábitos com emoji, cor, dias da semana e sequência; foco (pomodoro) com ou sem matéria; água; humor; peso. |
| **Treinos** | Treino com exercícios e séries (`3x12 40`), esforço, plano da semana, meta semanal, "repetir" e recordes (1RM estimado). |
| **Calorias** | Refeições com alimentos e macros e metas do dia. Com a IA ligada, a foto do prato ou a descrição vira a lista de alimentos para você conferir. |
| **Marcos** | Mapa de calor da atividade, conquistas automáticas e a linha do tempo dos seus marcos. |
| **Agentes (MCP)** | Conecte qualquer agente de IA com uma chave própria (só leitura ou leitura e escrita). Veja e edite a memória que a IA guarda sobre você e tudo o que cada agente fez. |
| **Ringo (IA)** | Opcional. Conversa sabendo do seu dia e, se você deixar, consulta suas notas. Propõe tarefas, compromissos, cartões e lançamentos; nada é criado sem o seu toque em Fazer. |
| **Celular, Busca, Ajustes** | QR code para conectar aparelhos, busca em tudo, backup e restauração num arquivo. |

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
2. No computador, abra a área **Celular**.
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

### 6. IA (opcional)

Tudo funciona sem IA. Para ligar o Ringo e a foto do prato, vá em **Ajustes** no computador do hub:

- **Grátis e sem sair de casa:** instale o [Ollama](https://ollama.com), rode `ollama pull llama3.2` e use o endereço
  `http://localhost:11434/v1`. Para foto do prato, um modelo com visão, como `llava`.
- **Na nuvem:** qualquer serviço compatível com a API da OpenAI (OpenRouter, DeepSeek, OpenAI…). A chave fica só em
  `dados/ia.json`, no computador do hub, e nunca vai para o celular.

## Sua IA pessoal, conectada (MCP)

O hub é **AI native** sem obrigar ninguém a usar IA: tudo funciona sem ela, e quem usa ganha um agente que conhece a
própria vida. O caminho é o [Model Context Protocol](https://modelcontextprotocol.io).

1. Abra **Agentes** no computador do hub, dê um nome (ex.: Claude Code) e crie a chave.
2. Cole no seu agente o trecho que aparece:

   ```bash
   # Claude Code
   claude mcp add --transport http ring-hub http://localhost:4747/mcp --header "Authorization: Bearer <chave>"
   ```

   ```json
   // Cursor, Windsurf e clientes com HTTP
   { "mcpServers": { "ring-hub": { "url": "http://localhost:4747/mcp", "headers": { "Authorization": "Bearer <chave>" } } } }
   ```

   ```json
   // Claude Desktop e clientes só stdio (a ponte vem no repositório)
   { "mcpServers": { "ring-hub": { "command": "node", "args": ["/caminho/ring-hub/mcp-stdio.mjs"],
     "env": { "HUB_CHAVE": "<chave>", "HUB_URL": "http://localhost:4747" } } } }
   ```

3. Peça: *“leia minhas memórias no RING Hub e me diga o que tenho hoje”*.

### O que o agente pode fazer

| Lê (qualquer chave) | Escreve (chave de leitura e escrita) |
| --- | --- |
| `resumo_do_dia`, `listar_tarefas`, `agenda`, `estudos`, `financas`, `habitos_e_metas`, `buscar`, `listar_notas`, `ler_nota`, `memorias` | `capturar` (frase em português), `criar_tarefa`, `concluir_tarefa`, `criar_compromisso`, `marcar_habito`, `criar_cartao`, `escrever_nota`, `lembrar` |

Nada apaga. Cada chamada fica em **Agentes → Atividade**, e o que um agente criar aparece no app com o nome dele.

### A memória da IA

O que os agentes aprendem sobre você vira nota na pasta `Memória/` da KnowledgeBase: `Perfil.md` (você escreve quem é
e como quer ser tratado) e um arquivo por assunto (`Estudos.md`, `Rotina.md`…) com um fato por linha, a fonte e o dia.
Fato repetido não entra de novo, e o hub recusa guardar o que parece senha ou segredo. Você lê, corrige e apaga em
**Agentes → Memória** ou no próprio Obsidian. O Ringo, a IA de dentro do app, lê e propõe memórias do mesmo jeito.

## Como funciona

```
 celular / tablet / outro PC                      seu computador (o deck)
 ┌────────────────────────┐   Wi-Fi ou Tailscale  ┌────────────────────────────┐
 │ app no navegador (PWA) │ ───────────────────▶  │ servidor.mjs (Node.js)     │
 │ cookie do aparelho     │ ◀── aviso ao vivo ──  │ dados/hub.json + dados/kb/ │
 └────────────────────────┘     (SSE)             └────────────────────────────┘
```

```
servidor.mjs   servidor HTTP: app, API, pareamento, tempo real, backup
kb.mjs         a KnowledgeBase: arquivos .md, índice de links e tags, busca, lixeira
ia.mjs         ponte opcional para a IA (API compatível com OpenAI)
mcp.mjs        o servidor MCP: ferramentas, escopos e instruções para os agentes
mcp-stdio.mjs  ponte stdio → HTTP para clientes MCP que só abrem processo
scripts/video/ como o vídeo demo é gravado e montado (veja o README de lá)
nucleo/        as regras, usadas igual no servidor e no navegador
  esquemas.mjs   formato de cada coleção e a validação de toda ação que chega da rede
  vida.mjs       tarefas, recorrência, agenda, hábitos
  estudos.mjs    revisão espaçada, provas, minutos
  financas.mjs   valores em reais, contas fixas, previsto, saldo dia a dia, patrimônio
  metas.mjs      progresso das metas, mapa de calor, conquistas
  corpo.mjs      treinos (séries, 1RM) e calorias
  markdown.mjs   Markdown do jeito do Obsidian para HTML seguro, modelos de nota
  ics.mjs        exportar e importar agenda
  memoria.mjs    a memória da IA: um fato por linha, sem repetir
  linguagem.mjs  a captura em português: "dentista sexta 14:30", "gastei 30 no mercado" (a mesma da RING)
public/        o app: HTML, CSS e JavaScript sem framework e sem etapa de build
  app.js         casca: navegação, folhas, lembretes, tempo real, busca rápida (Ctrl K)
  telas/         uma tela por área
  marca.js       a marca e o Ringo em SVG
  icones.js      ícones Lucide usados no app
  fontes/        Geist e Geist Mono (OFL)
```

- Cada mudança é uma ação (`criar`, `mudar`, `apagar` numa coleção) que passa por `nucleo/esquemas.mjs`, é gravada em
  `dados/hub.json` de forma atômica e avisada a todos os aparelhos abertos.
- Uma dependência só: [`qrcode`](https://www.npmjs.com/package/qrcode), para desenhar o QR.
- O visual é o da RING ("Engaste"): fundo sálvia, cartões brancos, preto na ação e cobalto no destaque. Fonte
  [Geist](https://vercel.com/font) (OFL) e ícones [Lucide](https://lucide.dev) (ISC), servidos pelo próprio hub.

### Seus dados

Tudo fica na pasta `dados/` do computador do hub: `hub.json` (tarefas, agenda, finanças…) e `kb/` (as notas). Para
fazer backup, copie a pasta, ou use **Ajustes → Baixar backup**. Notas apagadas vão para `dados/lixeira`.
Para guardar em outro lugar, rode com `HUB_DADOS=/caminho/da/pasta npm start`. Para trocar a porta, `PORT=5000 npm start`.

### Segurança

- Quem abre `localhost` no próprio computador é dono. Qualquer outro aparelho precisa do código de 6 dígitos, que
  muda a cada 5 minutos, vale uma vez e trava depois de 5 tentativas erradas.
- Cada aparelho conectado recebe uma chave própria (cookie `HttpOnly`); o servidor guarda só o hash dela. Na área
  **Celular** você desconecta qualquer aparelho. Configurar a IA, backup e restauração só no computador do hub.
- Pedido que chega por proxy (como o `tailscale serve`) nunca é tratado como dono, mesmo vindo de `127.0.0.1`.
- Escritas só da mesma origem e com JSON; tudo que chega da rede é validado. Caminhos de nota não saem de `dados/kb`.
- O Markdown vira HTML com todo texto escapado; links externos só `http(s)`.
- Agentes entram em `/mcp` só com chave própria (`Authorization: Bearer`), com escopo ler ou escrever; pedido com
  `Origin` de outro site é recusado. Nenhuma ferramenta apaga.
- Pelo Wi-Fi o tráfego é HTTP comum: use em redes em que você confia, ou o Tailscale fora delas.

### Limites

- Lembretes tocam no aparelho em que o hub estiver aberto. Notificação com o app fechado precisaria de um servidor de
  push na internet, e o hub não usa nenhum de propósito.
- O pomodoro vive no aparelho em que foi ligado.

## Desenvolvimento

```bash
npm test     # testes das regras e da KnowledgeBase (node --test)
npm start    # sobe em http://localhost:4747
```

## Licença

[MIT](LICENSE). Feito por [Isis Alencastro](https://isisalencastro.site).
