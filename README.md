# RING Hub

🇺🇸 English · 🇧🇷 [Leia em português](README.pt-BR.md)

[![License: MIT](https://img.shields.io/badge/license-MIT-2350ff.svg)](LICENSE)
![Node.js 20+](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)
![MCP server](https://img.shields.io/badge/MCP-server-000000)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8)
![Local-first](https://img.shields.io/badge/local--first-no%20cloud-2350ff)

Your personal hub and the **harness for your AI**: tasks, calendar, studies, a developer KnowledgeBase, journal, goals,
finance and health in one place, with an **MCP server** so your personal AI (Claude, Cursor, Hermes or any agent)
can read your life, act on it and **keep what it learns about you** in Markdown you control.
It runs on your computer and installs as an app on your phone. No account, no cloud, no subscription.

**Project page:** https://isisalencastro.github.io/ring-hub/ · **Demo video:** [docs/img/demo.mp4](docs/img/demo.mp4) · **Brand:** https://isisalencastro.github.io/ring-hub/marca/

<p align="center">
  <img src="docs/img/cel-hoje.webp" width="200" alt="Today screen on a phone">
  <img src="docs/img/cel-estudos.webp" width="200" alt="Flashcard review on a phone">
  <img src="docs/img/cel-financas.webp" width="200" alt="Finance on a phone">
  <img src="docs/img/cel-metas.webp" width="200" alt="Goals on a phone">
</p>

This is the open version of RING, the personal assistant I use every day. It keeps every area that is useful to
anyone and drops what was only mine: the encrypted vault, company tools, social media and personal integrations.

> The app interface and the natural-language capture are in Brazilian Portuguese.

## Highlights

- **MCP server built in** (HTTP and stdio): read/write scopes per agent key, an activity log, and no tool that deletes.
- **AI memory as Markdown**: facts the agent learns go to plain `.md` files you can read, fix and delete (Obsidian compatible).
- **RAG-ready export**: the whole KnowledgeBase as heading-aware JSONL chunks with stable ids and metadata.
- **Local-first and private**: data lives in one folder on your machine; phones pair by QR code over Wi-Fi or Tailscale.
- **No framework, no build step**: vanilla JavaScript PWA, a single runtime dependency (`qrcode`), tested with `node --test`.
- **Offline speech-to-text**: Whisper runs on the hub machine, the audio never leaves it.
- **AI is optional**: everything works without it; with it, any OpenAI-compatible API or a local Ollama model.

## Features

| Area | What it does |
| --- | --- |
| **Today** | The day on one screen: greeting with clock and Ringo (the mascot), the four numbers of the day (tasks, habits, focus, water), exam and review reminders, natural-language capture, "Your week", the next event and tasks. |
| **Tasks** | Priority, labels, date and time, personal or work, recurrence (daily, weekdays, monthly), notes, grouped list and a To do / In progress / Done board. |
| **Calendar** | Events with time and place, recurrence and exceptions ("skip just this day"), week and month views, daily reminders, `.ics` import and export (Google, Apple, Outlook). |
| **Studies** | Color-coded subjects, exams and deadlines, links, minutes studied, a topic board (To study → Mastered), flashcards with spaced repetition (SM-2) and KnowledgeBase pages. |
| **KnowledgeBase** | Where everything you write and everything your AI learns lives, in tabs: **Notes**, **Journal**, **Studies**, work **Sessions** and **AI learnings**. Plain Markdown files on your disk (`dados/kb`), Obsidian compatible and ready for RAG: `[[links]]`, `#tags`, `> [!tip]` callouts, `- [ ]` checkboxes, tables and code. Folder tree, full-text search, backlinks, graph and templates for developers: TIL, snippet, ADR, bug fixed, lecture notes, project and glossary. |
| **Journal** | One note per day (`Diário/YYYY-MM-DD.md`), with mood and a month calendar. |
| **Goals** | Goals that measure themselves: times a habit was done, study minutes, tasks with a label, money saved, workouts, or a number you update. Life pillars and wheel of life. |
| **Finance** | Transactions with suggested categories, fixed bills and installments as forecast entries, a "Paid" button, day-by-day balance, spending by category, last 6 months and net worth (emergency fund, investments, debts, how many months the fund covers). |
| **Wellbeing** | Habits with emoji, color, weekdays and streaks; focus (pomodoro) with or without a subject; water; mood; weight. |
| **Workouts** | Workouts with exercises and sets (`3x12 40`), effort, weekly plan, weekly goal, "repeat" and personal records (estimated 1RM). |
| **Calories** | Meals with foods and macros plus daily targets. With AI enabled, a photo or description of the plate becomes a food list for you to confirm. |
| **Milestones** | Activity heatmap, automatic achievements and a timeline of your milestones. |
| **Agents (MCP)** | Connect any AI agent with its own key (read-only or read/write). See and edit the memory the AI keeps about you and everything each agent did. |
| **Ringo (AI)** | Optional. Chats with knowledge of your day and, if you allow it, your notes. Proposes tasks, events, flashcards and transactions; nothing is created until you tap Do it. |
| **Phone, Search, Settings** | QR code to pair devices, global search, backup and restore to a single file. |

## From zero to an app on your phone

### 1. Install Node.js (once)

Download the LTS version from [nodejs.org](https://nodejs.org) and install it like any program. To check, open a
terminal (on Windows: Start menu → "Terminal") and type:

```bash
node -v
```

If you see `v20` or higher, you are ready.

### 2. Download and run the hub

```bash
git clone https://github.com/isisalencastro/ring-hub.git
cd ring-hub
npm install
npm start
```

No git? On the repository page, click **Code → Download ZIP**, unzip it, open a terminal inside the folder and run
`npm install` and `npm start`.

The terminal shows something like this:

```
  RING Hub rodando.

  Neste computador:  http://localhost:4747
  Na rede (celular): http://192.168.0.12:4747
```

Open `http://localhost:4747` in your computer's browser. The hub already works there.

### 3. Connect your phone

1. Put the phone **on the same Wi-Fi** as the computer.
2. On the computer, open the **Celular** (Phone) area.
3. Point the phone camera at the QR code. It opens the hub with the code and pairs automatically.

No camera? Type the network address the terminal showed into the phone's browser, then the 6-digit code.
The code is valid for 5 minutes and only once.

> Windows may ask whether Node.js can use the network. Check **Private networks** and allow it; otherwise the phone
> cannot reach the computer.

### 4. Install as an app

- **iPhone (Safari):** Share button → **Add to Home Screen**.
- **Android (Chrome):** ⋮ menu → **Install app** or **Add to Home screen**.

The blue icon shows up next to your apps and opens full screen, without the browser bar.

### 5. Away from home (optional)

Over Wi-Fi, the hub only works at home. To use it anywhere, the simplest way is
[Tailscale](https://tailscale.com) (free for personal use), which links your devices in a private network:

1. Install Tailscale on the computer and the phone and sign in with the same account.
2. On the computer, run `tailscale serve --bg 4747`.
3. On the phone, open the `https://<computer-name>.<your-tailnet>.ts.net` address the command prints and pair with
   the code, as in step 3.

As a bonus you get HTTPS, and the app opens even when the network is slow.

### 6. AI (optional)

Everything works without AI. To enable Ringo and plate photos, go to **Ajustes** (Settings) on the hub computer:

- **Free and fully local:** install [Ollama](https://ollama.com), run `ollama pull llama3.2` and use the address
  `http://localhost:11434/v1`. For plate photos, use a vision model such as `llava`.
- **Cloud:** any OpenAI-compatible API (OpenRouter, DeepSeek, OpenAI...). The key stays only in `dados/ia.json` on the
  hub computer and never goes to the phone.

## Your personal AI, connected (MCP)

The hub is **AI native** without forcing anyone to use AI: everything works without it, and those who use it get an
agent that knows their own life. The bridge is the [Model Context Protocol](https://modelcontextprotocol.io).

1. Open **Agentes** (Agents) on the hub computer, give it a name (e.g. Claude Code) and create the key.
2. Paste the snippet shown into your agent:

   ```bash
   # Claude Code
   claude mcp add --transport http ring-hub http://localhost:4747/mcp --header "Authorization: Bearer <key>"
   ```

   ```json
   // Cursor, Windsurf and HTTP clients
   { "mcpServers": { "ring-hub": { "url": "http://localhost:4747/mcp", "headers": { "Authorization": "Bearer <key>" } } } }
   ```

   ```json
   // Claude Desktop and stdio-only clients (the bridge ships with the repository)
   { "mcpServers": { "ring-hub": { "command": "node", "args": ["/path/ring-hub/mcp-stdio.mjs"],
     "env": { "HUB_CHAVE": "<key>", "HUB_URL": "http://localhost:4747" } } } }
   ```

3. Ask: *"read my memories in RING Hub and tell me what I have today"*.

### What the agent can do

| Read (any key) | Write (read/write key) |
| --- | --- |
| `resumo_do_dia`, `listar_tarefas`, `agenda`, `estudos`, `financas`, `habitos_e_metas`, `buscar`, `listar_notas`, `ler_nota`, `memorias` | `capturar` (a sentence in Portuguese), `criar_tarefa`, `concluir_tarefa`, `criar_compromisso`, `marcar_habito`, `criar_cartao`, `escrever_nota`, `registrar_sessao`, `lembrar` |

Nothing deletes. Every call is logged in **Agentes → Atividade**, and whatever an agent creates shows up in the app
with its name.

### The AI's memory

What agents learn about you becomes a note in the **AI learnings** tab of the KnowledgeBase (folder
`Aprendizados da IA/`): `Perfil.md` (you write who you are and how you want to be treated) and one file per topic
(`Estudos.md`, `Rotina.md`...) with one fact per line, its source and date. Repeated facts are not added again, and
the hub refuses to store anything that looks like a password or secret. You read, fix and delete them in
**Agentes → Aprendizados**, in the KnowledgeBase or in Obsidian. Ringo, the in-app AI, reads and proposes memories the
same way.

### Dictation in notes

In the KnowledgeBase and the Journal, the **Ditar** (Dictate) button records your voice and inserts the text at the
cursor. Transcription runs on the hub computer with Whisper (`onnx-community/whisper-base`, ~80 MB, downloaded the
first time to `dados/modelos`); audio stays in memory and nothing goes to the internet. The library is optional and
heavy (~380 MB): `npm i` already installs it; if it fails on a newer Node, run `npm i --ignore-scripts`. For a larger
model, set `HUB_DITADO_MODELO=onnx-community/whisper-small`.

Browsers only allow the microphone on the hub computer (`localhost`) or over HTTPS. On a phone over plain Wi-Fi, use
the keyboard's microphone; over Tailscale with HTTPS (`tailscale serve --bg 4747`) the button works on the phone too.

### Work sessions

At the end of a session (coding, studying, a project), the agent calls `registrar_sessao` and the KnowledgeBase gets
`Sessões/YYYY-MM-DD Title.md` with the summary, what was done, decisions and next steps (as checkboxes). The same title
on the same day is appended as a continuation. You can log your own with the **Sessão de trabalho** template.

## The KnowledgeBase in a RAG

Everything the KB stores (notes, journal, studies, sessions and AI learnings) is plain Markdown, so it can be embedded
with any tool. The **Exportar para RAG** button in the KnowledgeBase (or `GET /api/kb/rag.jsonl`) downloads a JSONL
file with one line per chunk: notes are split by headings into chunks of up to ~1,200 characters, each carrying its
metadata.

```json
{"id":"Sessões/2026-11-30 Deploy.md#1","texto":"Deploy › O que foi feito\n\n- Build com Vite","caminho":"Sessões/2026-11-30 Deploy.md","nota":"2026-11-30 Deploy","secao":"sessoes","tags":["sessao"],"links":[],"tipo":"sessao","data":"2026-11-30","editada":"2026-11-30T22:10:00.000Z","trecho":"O que foi feito"}
```

`secao` is `notas`, `diario`, `estudos`, `sessoes` or `ia`, handy for filtering searches. The `id` is stable (path plus
chunk number): re-uploading the file updates vectors instead of duplicating them. Example with Pinecone, which
generates the embeddings itself:

```python
import json
from pinecone import Pinecone

pc = Pinecone(api_key="YOUR_KEY")
if not pc.has_index("ring-hub"):
    pc.create_index_for_model(name="ring-hub", cloud="aws", region="us-east-1",
                              embed={"model": "llama-text-embed-v2", "field_map": {"text": "texto"}})
idx = pc.Index("ring-hub")
lines = [json.loads(l) for l in open("kb.jsonl", encoding="utf-8")]
records = [{"_id": l.pop("id"), **{k: v for k, v in l.items() if v not in ([], None)}} for l in lines]
for i in range(0, len(records), 90):
    idx.upsert_records("kb", records[i:i + 90])
print(idx.search(namespace="kb", query={"inputs": {"text": "how do I like to study?"}, "top_k": 5}))
```

Chroma, pgvector, LlamaIndex and LangChain read the same JSONL: `texto` is the content, the rest is metadata.

## How it works

```
 phone / tablet / another PC                      your computer (the hub)
 ┌────────────────────────┐   Wi-Fi or Tailscale  ┌────────────────────────────┐
 │ browser app (PWA)      │ ───────────────────▶  │ servidor.mjs (Node.js)     │
 │ per-device cookie      │ ◀── live updates ───  │ dados/hub.json + dados/kb/ │
 └────────────────────────┘     (SSE)             └────────────────────────────┘
```

```
servidor.mjs   HTTP server: app, API, pairing, real time, backup
kb.mjs         the KnowledgeBase: .md files, link and tag index, search, trash
ia.mjs         optional AI bridge (OpenAI-compatible API)
mcp.mjs        the MCP server: tools, scopes and instructions for agents
mcp-stdio.mjs  stdio → HTTP bridge for MCP clients that only spawn a process
scripts/video/ how the demo video is recorded and assembled (see its README)
nucleo/        the domain rules, shared by the server and the browser
  esquemas.mjs   schema of each collection and validation of every action coming from the network
  vida.mjs       tasks, recurrence, calendar, habits
  estudos.mjs    spaced repetition, exams, minutes
  financas.mjs   money in BRL, fixed bills, forecast, day-by-day balance, net worth
  metas.mjs      goal progress, heatmap, achievements
  corpo.mjs      workouts (sets, 1RM) and calories
  markdown.mjs   Obsidian-flavored Markdown to safe HTML, note templates
  ics.mjs        calendar import and export
  memoria.mjs    the AI memory: one fact per line, no repeats
  secoes.mjs     the KB tabs (Notes, Journal, Studies, Sessions, AI learnings) and the session note
  rag.mjs        the KB as chunks with metadata (JSONL) for embedding
  linguagem.mjs  Portuguese natural-language capture: "dentista sexta 14:30", "gastei 30 no mercado"
public/        the app: HTML, CSS and JavaScript, no framework and no build step
  app.js         shell: navigation, sheets, reminders, real time, quick search (Ctrl K)
  telas/         one screen per area
  marca.js       the brand and Ringo as SVG
  icones.js      Lucide icons used in the app
  fontes/        Geist and Geist Mono (OFL)
```

- Every change is an action (`criar`, `mudar`, `apagar` on a collection) that goes through `nucleo/esquemas.mjs`, is
  written atomically to `dados/hub.json` and broadcast to every open device.
- A single dependency: [`qrcode`](https://www.npmjs.com/package/qrcode), to draw the QR code.
- The look is RING's ("Engaste"): sage background, white cards, black for actions and cobalt for highlights. Font
  [Geist](https://vercel.com/font) (OFL) and [Lucide](https://lucide.dev) icons (ISC), served by the hub itself.

### Your data

Everything stays in the `dados/` folder on the hub computer: `hub.json` (tasks, calendar, finance...) and `kb/` (the
notes). To back up, copy the folder or use **Ajustes → Baixar backup**. Deleted notes go to `dados/lixeira`.
To store data elsewhere, run `HUB_DADOS=/path/to/folder npm start`. To change the port, `PORT=5000 npm start`.

### Security

- Whoever opens `localhost` on the computer itself is the owner. Any other device needs the 6-digit code, which
  changes every 5 minutes, works once and locks after 5 wrong attempts.
- Each paired device gets its own key (`HttpOnly` cookie); the server stores only its hash. In the **Celular** area
  you can disconnect any device. AI configuration, backup and restore only work on the hub computer.
- Requests arriving through a proxy (such as `tailscale serve`) are never treated as the owner, even from `127.0.0.1`.
- Writes are same-origin and JSON only; everything from the network is validated. Note paths cannot escape `dados/kb`.
- Markdown becomes HTML with all text escaped; external links are `http(s)` only.
- Agents reach `/mcp` only with their own key (`Authorization: Bearer`), scoped to read or write; requests with an
  `Origin` from another site are refused. No tool deletes.
- Over Wi-Fi the traffic is plain HTTP: use it on networks you trust, or Tailscale elsewhere.

### Limitations

- Reminders fire on the device where the hub is open. Notifications with the app closed would need a push server on
  the internet, and the hub deliberately uses none.
- The pomodoro lives on the device where it was started.

## Development

```bash
npm test     # tests for the domain rules and the KnowledgeBase (node --test)
npm start    # starts at http://localhost:4747
```

## License

[MIT](LICENSE). Made by [Isis Alencastro](https://isisalencastro.site).
