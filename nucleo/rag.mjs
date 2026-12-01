// Exportação da KnowledgeBase para RAG: cada nota vira pedaços de texto com metadados, um JSON por linha (JSONL).
// Serve para vetorizar em qualquer ferramenta (Pinecone, Chroma, pgvector, LlamaIndex…). O id é estável
// (caminho + número do pedaço), então reenviar o arquivo atualiza os vetores em vez de duplicar.
import { tituloDoCaminho, linksDaNota, tagsDaNota, semCabecalho } from "./markdown.mjs";
import { secaoDaNota } from "./secoes.mjs";

const MAXIMO = 1200; // caracteres por pedaço: cabe folgado em qualquer modelo de embedding

/** Lê o cabeçalho YAML simples (chave: valor) do começo da nota. */
export function cabecalho(texto) {
  const m = texto.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const campos = {};
  for (const linha of m[1].split(/\r?\n/)) {
    const k = linha.match(/^([\w-]+):\s*(.*)$/);
    if (k && k[2].trim()) campos[k[1]] = k[2].trim();
  }
  return campos;
}

/** Corta em blocos pelos títulos (#, ##, ###); bloco grande é cortado por parágrafo. */
function blocos(corpo) {
  const saida = [];
  let titulo = "";
  let atual = [];
  const fechar = () => {
    const texto = atual.join("\n").trim();
    if (texto) saida.push({ titulo, texto });
    atual = [];
  };
  let cerca = false;
  for (const linha of corpo.split(/\r?\n/)) {
    if (/^\s*```/.test(linha)) cerca = !cerca;
    const h = !cerca && linha.match(/^#{1,3}\s+(.+)/);
    if (h) {
      fechar();
      titulo = h[1].trim();
    }
    atual.push(linha);
  }
  fechar();
  return saida.flatMap(({ titulo, texto }) => {
    if (texto.length <= MAXIMO) return [{ titulo, texto }];
    const partes = [];
    let buf = "";
    for (const par of texto.split(/\n{2,}/)) {
      if (buf && buf.length + par.length + 2 > MAXIMO) partes.push(buf), (buf = "");
      buf = buf ? `${buf}\n\n${par}` : par;
      while (buf.length > MAXIMO) partes.push(buf.slice(0, MAXIMO)), (buf = buf.slice(MAXIMO));
    }
    if (buf) partes.push(buf);
    return partes.map((texto) => ({ titulo, texto }));
  });
}

/** Os pedaços de uma nota, prontos para virar vetor. */
export function pedacos({ caminho, texto, editada }) {
  const meta = cabecalho(texto);
  const base = {
    caminho,
    nota: tituloDoCaminho(caminho),
    secao: secaoDaNota(caminho),
    tags: tagsDaNota(texto),
    links: linksDaNota(texto),
    ...(meta.tipo ? { tipo: meta.tipo } : {}),
    ...(meta.data ? { data: meta.data } : {}),
    ...(editada ? { editada: new Date(editada).toISOString() } : {}),
  };
  // O título da nota vai junto no texto: melhora a busca de pedaços que, sozinhos, não dizem do que tratam.
  return blocos(semCabecalho(texto)).map((b, i) => ({
    id: `${caminho}#${i}`,
    texto: `${base.nota}${b.titulo && b.titulo !== base.nota ? ` › ${b.titulo}` : ""}\n\n${b.texto}`,
    ...base,
    trecho: b.titulo || base.nota,
  }));
}

/** JSONL de todas as notas (uma linha por pedaço). */
export const paraJsonl = (notas) => notas.flatMap(pedacos).map((p) => JSON.stringify(p)).join("\n") + "\n";
