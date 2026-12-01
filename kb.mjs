// A KnowledgeBase: uma pasta de arquivos .md no disco (dados/kb). Abre igual no Obsidian ou no VS Code; o que
// eles mudarem aparece aqui (o índice relê o arquivo quando a data de modificação muda).
import { readFile, writeFile, rename, mkdir, readdir, stat, rmdir } from "node:fs/promises";
import { join, resolve, sep, dirname } from "node:path";
import { ErroAcao } from "./nucleo/esquemas.mjs";
import { linksDaNota, tagsDaNota, tituloDoCaminho } from "./nucleo/markdown.mjs";
import { hoje } from "./nucleo/datas.mjs";

export function criarKb(raiz, lixeira) {
  const indice = new Map(); // caminho -> { editada, tamanho, texto, links, tags }

  /** Caminho relativo seguro dentro da KB: sem "..", sem pasta escondida, sem caminho absoluto. */
  function seguro(rel, { nota = true } = {}) {
    if (typeof rel !== "string") throw new ErroAcao("caminho inválido");
    const limpo = rel.replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/|\/$/g, "").trim();
    const partes = limpo.split("/");
    if (!limpo || limpo.length > 300 || partes.some((p) => !p.trim() || p.startsWith(".") || /[\0<>:"|?*]/.test(p))) throw new ErroAcao("caminho inválido");
    if (nota && !/\.md$/i.test(limpo)) throw new ErroAcao("a nota precisa terminar em .md");
    const abs = resolve(raiz, limpo);
    if (!abs.startsWith(resolve(raiz) + sep)) throw new ErroAcao("caminho inválido");
    return { rel: limpo, abs };
  }

  async function varrer(dir = raiz, base = "") {
    const notas = [];
    const pastas = [];
    let itens;
    try {
      itens = await readdir(dir, { withFileTypes: true });
    } catch (e) {
      if (e.code === "ENOENT") return { notas, pastas };
      throw e;
    }
    for (const it of itens) {
      if (it.name.startsWith(".")) continue; // .obsidian, .git, .trash
      const rel = base ? `${base}/${it.name}` : it.name;
      if (it.isDirectory()) {
        pastas.push(rel);
        const sub = await varrer(join(dir, it.name), rel);
        notas.push(...sub.notas);
        pastas.push(...sub.pastas);
      } else if (it.isFile() && it.name.toLowerCase().endsWith(".md")) notas.push(rel);
    }
    return { notas, pastas };
  }

  /** Lista as notas com links e tags. Só relê os arquivos que mudaram desde a última vez. */
  async function listar() {
    const { notas, pastas } = await varrer();
    const vistos = new Set(notas);
    for (const c of indice.keys()) if (!vistos.has(c)) indice.delete(c);
    await Promise.all(
      notas.map(async (c) => {
        const s = await stat(join(raiz, c));
        const antigo = indice.get(c);
        if (antigo && antigo.editada === s.mtimeMs) return;
        const texto = s.size > 2_000_000 ? "" : await readFile(join(raiz, c), "utf8");
        indice.set(c, { editada: s.mtimeMs, tamanho: s.size, texto, links: linksDaNota(texto), tags: tagsDaNota(texto) });
      }),
    );
    return {
      pastas: pastas.sort((a, b) => a.localeCompare(b, "pt-BR")),
      notas: notas
        .map((c) => {
          const n = indice.get(c);
          return { caminho: c, titulo: tituloDoCaminho(c), editada: n.editada, tamanho: n.tamanho, links: n.links, tags: n.tags };
        })
        .sort((a, b) => a.caminho.localeCompare(b.caminho, "pt-BR")),
    };
  }

  async function ler(rel) {
    const { abs } = seguro(rel);
    try {
      return await readFile(abs, "utf8");
    } catch (e) {
      if (e.code === "ENOENT") throw new ErroAcao("nota não encontrada");
      throw e;
    }
  }

  async function existe(abs) {
    return stat(abs).then(
      () => true,
      () => false,
    );
  }

  async function salvar(rel, texto, { nova = false } = {}) {
    if (typeof texto !== "string" || texto.length > 1_000_000) throw new ErroAcao("texto grande demais");
    const { rel: limpo, abs } = seguro(rel);
    if (nova && (await existe(abs))) throw new ErroAcao("já existe uma nota com esse nome");
    await mkdir(dirname(abs), { recursive: true });
    await writeFile(abs + ".tmp", texto);
    await rename(abs + ".tmp", abs);
    return limpo;
  }

  async function criarPasta(rel) {
    const { abs } = seguro(rel, { nota: false });
    await mkdir(abs, { recursive: true });
  }

  /** Move ou renomeia a nota e conserta os [[links]] que apontavam para o título antigo. */
  async function mover(de, para) {
    const a = seguro(de);
    const b = seguro(para);
    if (await existe(b.abs)) throw new ErroAcao("já existe uma nota com esse nome");
    await mkdir(dirname(b.abs), { recursive: true });
    await rename(a.abs, b.abs);
    const velho = tituloDoCaminho(a.rel);
    const novo = tituloDoCaminho(b.rel);
    if (velho === novo) return b.rel;
    const { notas } = await listar();
    const re = new RegExp(`\\[\\[(${velho.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})((?:#[^\\]|]*)?(?:\\|[^\\]]*)?)\\]\\]`, "gi");
    for (const n of notas) {
      const texto = indice.get(n.caminho).texto;
      if (re.test(texto)) await salvar(n.caminho, texto.replace(re, (_, _t, resto) => `[[${novo}${resto}]]`));
      re.lastIndex = 0;
    }
    return b.rel;
  }

  /** Apagar manda para dados/lixeira, nunca some de vez. Pasta só sai se estiver vazia. */
  async function apagar(rel, { pasta = false } = {}) {
    const { rel: limpo, abs } = seguro(rel, { nota: !pasta });
    if (pasta) {
      try {
        await rmdir(abs);
      } catch {
        throw new ErroAcao("a pasta precisa estar vazia");
      }
      return;
    }
    await mkdir(lixeira, { recursive: true });
    await rename(abs, join(lixeira, `${Date.now()}-${limpo.replace(/\//g, "__")}`));
    indice.delete(limpo);
  }

  /** Busca no texto de todas as notas; devolve um trecho em volta da primeira ocorrência. */
  async function buscar(q) {
    const termo = String(q ?? "").trim().toLowerCase();
    if (termo.length < 2) return [];
    await listar();
    const achados = [];
    for (const [caminho, n] of indice) {
      const titulo = tituloDoCaminho(caminho);
      const i = n.texto.toLowerCase().indexOf(termo);
      const noTitulo = titulo.toLowerCase().includes(termo);
      if (i < 0 && !noTitulo) continue;
      const trecho = i < 0 ? n.texto.slice(0, 120) : n.texto.slice(Math.max(0, i - 50), i + 90);
      achados.push({ caminho, titulo, trecho: trecho.replace(/\s+/g, " ").trim(), peso: noTitulo ? 0 : 1 });
    }
    return achados.sort((a, b) => a.peso - b.peso || a.titulo.localeCompare(b.titulo)).slice(0, 50);
  }

  async function tudo() {
    await listar();
    return [...indice].map(([caminho, n]) => ({ caminho, texto: n.texto, editada: n.editada }));
  }

  /** Primeira vez: cria a pasta com uma nota de boas-vindas e as pastas de uso comum. */
  async function semear() {
    if (await existe(raiz)) return;
    for (const p of ["Diário", "Estudos", "Sessões", "TIL", "Snippets", "Projetos"]) await mkdir(join(raiz, p), { recursive: true });
    await salvar(
      "Comece aqui.md",
      `# Comece aqui

Esta é a sua KnowledgeBase: notas em Markdown guardadas como arquivos \`.md\` na pasta \`dados/kb\` do seu computador.
Dá para abrir a mesma pasta no [Obsidian](https://obsidian.md) ou no VS Code.

## Como usar

- Ligue notas com colchetes duplos: digite \`[[Nome da nota]]\`. Se ela não existir, um toque cria. Exemplo: [[Minha primeira nota]].
- Marque assuntos com tags: escreva \`#\` e a palavra, como \`#javascript\` ou \`#til\`.
- Listas de tarefas funcionam:
  - [ ] Criar minha primeira nota
  - [ ] Abrir o grafo e ver as ligações
- Use os **modelos** ao criar uma nota: TIL, snippet, decisão técnica (ADR), bug resolvido, resumo de aula.

## Pastas

- **Diário**: uma nota por dia, criada pela área Diário.
- **Estudos**: cada matéria da área Estudos tem uma subpasta aqui com as páginas dela.
- **Sessões**: as sessões de trabalho documentadas, por você ou pelo seu agente de IA.
- **Aprendizados da IA**: o que a sua IA aprendeu sobre você, um fato por linha. Comece pelo Perfil.
- **TIL**, **Snippets**, **Projetos**: para o que você aprende e constrói.

Tudo é Markdown puro: dá para vetorizar a KB inteira num RAG (Pinecone, Chroma, pgvector) com o botão
**Exportar para RAG**, que gera um arquivo JSONL com os pedaços e os metadados de cada nota.

> [!tip] Dica
> Faça backup copiando a pasta \`dados\` inteira, ou transforme \`dados/kb\` num repositório git.

Criada em ${hoje()}.
`,
    );
  }

  return { listar, ler, salvar, criarPasta, mover, apagar, buscar, tudo, semear, seguro };
}
