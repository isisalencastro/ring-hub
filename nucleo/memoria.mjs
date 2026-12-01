// A memória da IA: o que os agentes aprendem sobre a pessoa vira nota na KnowledgeBase, na pasta Aprendizados da IA.
// Um arquivo por assunto (Aprendizados da IA/Estudos.md, …/Rotina.md) com um fato por linha, e o Perfil.md, um resumo
// que a própria pessoa (ou a IA, com permissão) mantém. Tudo Markdown: a pessoa lê, corrige e apaga quando quiser.

export const PASTA_MEMORIA = "Aprendizados da IA";
export const PASTA_MEMORIA_ANTIGA = "Memória"; // nome até a 2.1; o servidor renomeia a pasta na primeira vez
export const PERFIL = `${PASTA_MEMORIA}/Perfil.md`;

export const TEXTO_PERFIL = `# Perfil

O que a sua IA precisa saber sobre você. Escreva do seu jeito; os agentes leem esta nota antes de tudo.

## Quem sou

## Como gosto de trabalhar e estudar

## Objetivos agora

## Como a IA deve falar comigo
`;

/** "estudos e carreira" vira "Estudos e carreira"; tira o que não pode em nome de arquivo. */
export function nomeDoAssunto(assunto) {
  const t = String(assunto ?? "").replace(/[\\/:*?"<>|#^[\]\n\r]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!t) return "Geral";
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const caminhoDoAssunto = (assunto) => `${PASTA_MEMORIA}/${nomeDoAssunto(assunto)}.md`;

const normal = (t) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\p{L}\d ]/gu, "").replace(/\s+/g, " ").trim();

/**
 * Acrescenta um fato ao texto da nota do assunto (cria o texto se não houver). Fato repetido não entra de novo.
 * Devolve { texto, novo }.
 */
export function comFato(textoAtual, { assunto, fato, fonte, dia }) {
  const f = String(fato ?? "").replace(/\s+/g, " ").trim();
  if (!f) throw new Error("fato vazio");
  if (f.length > 600) throw new Error("fato longo demais (máximo 600 caracteres)");
  const base = textoAtual?.trim()
    ? textoAtual.replace(/\s*$/, "\n")
    : `# ${nomeDoAssunto(assunto)}\n\nO que a IA aprendeu sobre você neste assunto. Corrija ou apague o que não for verdade.\n\n`;
  const jaTem = base.split("\n").some((l) => l.startsWith("- ") && normal(l.replace(/ · _.*_$/, "")).includes(normal(f)));
  if (jaTem) return { texto: base, novo: false };
  return { texto: `${base}- ${f} · _${String(fonte || "IA").slice(0, 40)}, ${dia}_\n`, novo: true };
}

/** Os fatos de uma nota de memória: [{ fato, fonte, dia }]. */
export function fatosDe(texto) {
  return String(texto ?? "")
    .split("\n")
    .filter((l) => l.startsWith("- "))
    .map((l) => {
      const m = l.match(/^- (.*?)(?: · _(.*?), (\d{4}-\d{2}-\d{2})_)?$/);
      return { fato: m?.[1] ?? l.slice(2), fonte: m?.[2] ?? null, dia: m?.[3] ?? null };
    });
}
