// As seções da KnowledgeBase, como na RING: cada uma é uma pasta de arquivos .md. O que não está em nenhuma pasta
// de seção conta como "Notas". Usado pelas abas da tela e pelos metadados da exportação para RAG.
import { PASTA_MEMORIA } from "./memoria.mjs";

export const PASTA_SESSOES = "Sessões";

export const SECOES = [
  { id: "notas", nome: "Notas", icone: "notebook-pen", sobre: "Suas notas de conhecimento: TIL, snippets, decisões, projetos, glossário e notas rápidas." },
  { id: "diario", nome: "Diário", icone: "book-heart", pasta: "Diário", sobre: "Uma nota por dia, escrita na área Diário." },
  { id: "estudos", nome: "Estudos", icone: "book-open", pasta: "Estudos", sobre: "As páginas de cada matéria da área Estudos e os resumos de aula." },
  { id: "sessoes", nome: "Sessões", icone: "history", pasta: PASTA_SESSOES, sobre: "Sessões de trabalho documentadas: o que foi feito, as decisões e os próximos passos. Você ou o seu agente (MCP) escrevem." },
  { id: "ia", nome: "Aprendizados da IA", icone: "brain", pasta: PASTA_MEMORIA, sobre: "O que a sua IA aprendeu sobre você: o Perfil e um arquivo por assunto, um fato por linha." },
];

export function secaoDaNota(caminho) {
  return SECOES.find((s) => s.pasta && (caminho === s.pasta || caminho.startsWith(s.pasta + "/")))?.id ?? "notas";
}

const nomeLimpo = (t) => String(t ?? "").replace(/[\\/:*?"<>|#^[\]\n\r]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Sessão";
export const caminhoDaSessao = (dia, titulo) => `${PASTA_SESSOES}/${dia} ${nomeLimpo(titulo)}.md`;

const lista = (itens, caixa = false) => (itens ?? []).filter((x) => String(x).trim()).map((x) => `- ${caixa ? "[ ] " : ""}${String(x).trim()}`).join("\n");

/** A nota de uma sessão de trabalho. Se a sessão do dia já existe, o que vier depois entra como continuação. */
export function textoDaSessao(atual, { titulo, resumo, feito, decisoes, proximos, projeto, autor, dia, hora }) {
  const partes = [
    resumo?.trim() && `## Resumo\n\n${resumo.trim()}`,
    feito?.length && `## O que foi feito\n\n${lista(feito)}`,
    decisoes?.length && `## Decisões\n\n${lista(decisoes)}`,
    proximos?.length && `## Próximos passos\n\n${lista(proximos, true)}`,
  ].filter(Boolean);
  if (!partes.length) throw new Error("a sessão precisa de um resumo ou do que foi feito");
  if (atual) return `${atual.trimEnd()}\n\n---\n\n### Continuação, ${hora} · ${autor}\n\n${partes.join("\n\n").replace(/^## /gm, "#### ")}\n`;
  const cabeca = ["---", "tipo: sessao", `data: ${dia}`, `autor: ${autor}`, projeto ? `projeto: ${projeto}` : null, "---"].filter(Boolean).join("\n");
  return `${cabeca}\n# ${titulo}\n\n${partes.join("\n\n")}\n\n#sessao\n`;
}
