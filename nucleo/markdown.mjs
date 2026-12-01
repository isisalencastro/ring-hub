// Markdown do jeito do Obsidian (cabeçalho YAML, [[links]], #tags, avisos, caixas de seleção) para HTML seguro:
// todo texto é escapado antes; só as marcas conhecidas viram tag. Links externos só http(s).

const esc = (t) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const semCabecalho = (texto) => texto.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");
export const tituloDoCaminho = (caminho) => caminho.split("/").pop().replace(/\.md$/i, "");
export const pastaDoCaminho = (caminho) => caminho.split("/").slice(0, -1).join("/");

/** Os alvos dos [[links]] de uma nota (sem âncora nem apelido), fora de blocos de código. */
export function linksDaNota(texto) {
  const limpo = semCodigo(texto);
  return [...new Set([...limpo.matchAll(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g)].map((m) => m[1].trim()))];
}
export function tagsDaNota(texto) {
  const limpo = semCodigo(semCabecalho(texto));
  return [...new Set([...limpo.matchAll(/(?:^|\s)#([\p{L}\d_/-]*\p{L}[\p{L}\d_/-]*)/gu)].map((m) => m[1].toLowerCase()))];
}
const semCodigo = (t) => t.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");

/** Acha a nota de um [[alvo]]: caminho exato, depois pelo título (como o Obsidian). */
export function resolverLink(alvo, caminhos) {
  const a = alvo.toLowerCase().replace(/\.md$/, "");
  return caminhos.find((c) => c.toLowerCase().replace(/\.md$/, "") === a) ?? caminhos.find((c) => tituloDoCaminho(c).toLowerCase() === a.split("/").pop());
}

/** Marca ou desmarca a caixa da linha `n` (contando do 0 no texto inteiro). */
export function alternarCaixa(texto, n) {
  const linhas = texto.split("\n");
  linhas[n] = linhas[n]?.replace(/^(\s*[-*+]\s+\[)([ xX])\]/, (_, a, x) => `${a}${x === " " ? "x" : " "}]`) ?? linhas[n];
  return linhas.join("\n");
}

function inline(t, caminhos) {
  const guardados = [];
  const guardar = (html) => `\u0000${guardados.push(html) - 1}\u0000`;
  let s = t.replace(/`([^`]+)`/g, (_, c) => guardar(`<code>${esc(c)}</code>`));
  s = s.replace(/\[\[([^\]|#]+)(#[^\]|]*)?(?:\|([^\]]*))?\]\]/g, (_, alvo, _ancora, apelido) => {
    const nota = resolverLink(alvo.trim(), caminhos);
    const rotulo = esc((apelido ?? alvo).trim());
    return guardar(nota ? `<a href="#kb/${encodeURIComponent(nota)}" class="wikilink">${rotulo}</a>` : `<a href="#kb/novo/${encodeURIComponent(alvo.trim())}" class="wikilink falta" title="Nota ainda não existe">${rotulo}</a>`);
  });
  s = s.replace(/!?\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g, (_, r, u) => guardar(`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(r || u)}</a>`));
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s)<]+)/g, (_, a, u) => a + guardar(`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a>`));
  s = esc(s);
  s = s
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^\w*])\*(?!\s)(.+?)\*(?!\w)/g, "$1<em>$2</em>")
    .replace(/(^|[^\w])_(?!\s)(.+?)_(?!\w)/g, "$1<em>$2</em>")
    .replace(/~~(.+?)~~/g, "<del>$1</del>")
    .replace(/==(.+?)==/g, "<mark>$1</mark>")
    .replace(/(^|\s)#([\p{L}\d_/-]*\p{L}[\p{L}\d_/-]*)/gu, (_, a, tag) => `${a}<a href="#kb/tag/${encodeURIComponent(tag.toLowerCase())}" class="tag">#${tag}</a>`);
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => guardados[i]);
}

/** HTML da nota. `caminhos` = todas as notas, para os [[links]] saberem se existem. */
export function paraHtml(texto, caminhos = []) {
  const corpo = semCabecalho(texto);
  const desloc = texto.split("\n").length - corpo.split("\n").length;
  const linhas = corpo.split("\n");
  const saida = [];
  let i = 0;
  const lista = []; // pilha de { tipo, nivel }
  const fecharListas = (ate = -1) => {
    while (lista.length && lista.at(-1).nivel > ate) saida.push(`</li></${lista.pop().tipo}>`);
  };
  while (i < linhas.length) {
    const l = linhas[i];
    const cerca = l.match(/^\s*(```|~~~)\s*([\w+-]*)/);
    if (cerca) {
      fecharListas();
      const fim = cerca[1];
      const bloco = [];
      for (i++; i < linhas.length && !linhas[i].trim().startsWith(fim); i++) bloco.push(linhas[i]);
      i++;
      saida.push(`<pre${cerca[2] ? ` data-lingua="${esc(cerca[2])}"` : ""}><code>${esc(bloco.join("\n"))}</code></pre>`);
      continue;
    }
    const item = l.match(/^(\s*)([-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/);
    if (item) {
      const nivel = Math.floor(item[1].replace(/\t/g, "  ").length / 2);
      const tipo = /\d/.test(item[2]) ? "ol" : "ul";
      if (lista.length && lista.at(-1).nivel > nivel) fecharListas(nivel);
      if (!lista.length || lista.at(-1).nivel < nivel) {
        saida.push(`<${tipo}>`);
        lista.push({ tipo, nivel });
      } else saida.push("</li>");
      const caixa = item[3] !== undefined ? `<input type="checkbox" data-caixa="${i + desloc}" ${item[3] !== " " ? "checked" : ""} aria-label="Marcar item"> ` : "";
      saida.push(`<li${caixa ? ' class="caixa"' : ""}>${caixa}${inline(item[4], caminhos)}`);
      i++;
      continue;
    }
    fecharListas();
    if (!l.trim()) {
      i++;
      continue;
    }
    const titulo = l.match(/^(#{1,6})\s+(.*)$/);
    if (titulo) {
      saida.push(`<h${titulo[1].length}>${inline(titulo[2], caminhos)}</h${titulo[1].length}>`);
      i++;
      continue;
    }
    if (/^\s*([-*_])\s*\1\s*\1[\s\1]*$/.test(l)) {
      saida.push("<hr>");
      i++;
      continue;
    }
    if (l.startsWith(">")) {
      const bloco = [];
      for (; i < linhas.length && linhas[i].startsWith(">"); i++) bloco.push(linhas[i].replace(/^>\s?/, ""));
      const aviso = bloco[0].match(/^\[!(\w+)\][+-]?\s*(.*)$/);
      if (aviso) saida.push(`<aside class="aviso aviso-${esc(aviso[1].toLowerCase())}"><p class="aviso-titulo">${inline(aviso[2] || aviso[1], caminhos)}</p>${paraHtml(bloco.slice(1).join("\n"), caminhos)}</aside>`);
      else saida.push(`<blockquote>${paraHtml(bloco.join("\n"), caminhos)}</blockquote>`);
      continue;
    }
    if (l.includes("|") && /^\s*\|?\s*:?-{2,}/.test(linhas[i + 1] ?? "")) {
      const celulas = (x) => x.trim().replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim(), caminhos));
      const cab = celulas(l);
      const corpoT = [];
      for (i += 2; i < linhas.length && linhas[i].includes("|"); i++) corpoT.push(celulas(linhas[i]));
      saida.push(`<div class="tabela"><table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${corpoT.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    const par = [];
    for (; i < linhas.length && linhas[i].trim() && !/^(#{1,6}\s|>|\s*([-*+]|\d+[.)])\s|\s*```|\s*~~~)/.test(linhas[i]); i++) par.push(inline(linhas[i], caminhos));
    if (!par.length) par.push(inline(linhas[i++], caminhos));
    saida.push(`<p>${par.join("<br>")}</p>`);
  }
  fecharListas();
  return saida.join("\n");
}

/** Modelos de nota para a KnowledgeBase de quem programa. */
export const MODELOS = [
  { id: "branco", nome: "Nota em branco", pasta: "", texto: (t) => `# ${t}\n\n` },
  { id: "til", nome: "Aprendi hoje (TIL)", pasta: "TIL", texto: (t, dia) => `---\ntipo: til\ndata: ${dia}\n---\n# ${t}\n\n## O que eu aprendi\n\n\n## Exemplo\n\n\`\`\`\n\n\`\`\`\n\n## Onde vi\n\n#til\n` },
  { id: "snippet", nome: "Snippet de código", pasta: "Snippets", texto: (t) => `---\ntipo: snippet\nlinguagem: \n---\n# ${t}\n\nPara que serve:\n\n\`\`\`js\n\n\`\`\`\n\n## Cuidados\n\n#snippet\n` },
  { id: "adr", nome: "Decisão técnica (ADR)", pasta: "Decisões", texto: (t, dia) => `---\ntipo: adr\ndata: ${dia}\nstatus: proposta\n---\n# ${t}\n\n## Contexto\n\n\n## Decisão\n\n\n## Alternativas consideradas\n\n- \n\n## Consequências\n\n#decisao\n` },
  { id: "bug", nome: "Bug resolvido", pasta: "Bugs", texto: (t, dia) => `---\ntipo: bug\ndata: ${dia}\n---\n# ${t}\n\n## Sintoma\n\n\n## Causa\n\n\n## Correção\n\n\`\`\`\n\n\`\`\`\n\n## Como evitar\n\n#bug\n` },
  { id: "aula", nome: "Resumo de aula", pasta: "Estudos", texto: (t, dia) => `---\ntipo: aula\ndata: ${dia}\n---\n# ${t}\n\n## Ideias principais\n\n- \n\n## Dúvidas\n\n- [ ] \n\n## Para revisar\n\n#estudo\n` },
  { id: "sessao", nome: "Sessão de trabalho", pasta: "Sessões", texto: (t, dia) => `---\ntipo: sessao\ndata: ${dia}\nautor: Você\n---\n# ${t}\n\n## Resumo\n\n\n## O que foi feito\n\n- \n\n## Decisões\n\n- \n\n## Próximos passos\n\n- [ ] \n\n#sessao\n` },
  { id: "projeto", nome: "Projeto", pasta: "Projetos", texto: (t) => `---\ntipo: projeto\nstatus: ativo\n---\n# ${t}\n\n## Objetivo\n\n\n## Stack\n\n- \n\n## Próximos passos\n\n- [ ] \n\n## Links\n\n#projeto\n` },
  { id: "glossario", nome: "Termo do glossário", pasta: "Glossário", texto: (t) => `# ${t}\n\n**Em uma frase:** \n\n## Exemplo\n\n\n## Relacionado\n\n- [[ ]]\n\n#glossario\n` },
];
