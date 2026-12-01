// Dados de demonstração para os prints (servidor em localhost:4747, dados vazios).
const B = "http://localhost:4747";
const post = (c, b) => fetch(B + c, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(c + " " + j.erro); return j; });
const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv"); };
const mes = d(0).slice(0, 7);
const lote = (acoes) => post("/api/acao", { tipo: "lote", acoes });
const criar = (colecao, dados) => ({ tipo: "criar", colecao, dados });
let e = (await lote([
  criar("materias", { titulo: "Estruturas de Dados", cor: "azul", provas: [{ titulo: "Prova 2", data: d(4) }], links: [{ titulo: "Visualgo", url: "https://visualgo.net" }] }),
  criar("materias", { titulo: "React", cor: "ceu", provas: [], links: [{ titulo: "Docs do React", url: "https://react.dev" }] }),
  criar("materias", { titulo: "Inglês", cor: "coral", provas: [{ titulo: "Speaking", data: d(12) }], links: [] }),
])).estado;
const [ed, react, ingles] = e.materias.map((m) => m.id);
const acoes = [
  criar("tarefas", { titulo: "Revisar PR do portfólio", data: d(0), hora: "10:00", prioridade: "alta", etiquetas: ["portfolio"], feita: false }),
  criar("tarefas", { titulo: "Pagar a conta de luz", data: d(-1), etiquetas: ["casa"], feita: false }),
  criar("tarefas", { titulo: "Lista de exercícios de grafos", data: d(0), etiquetas: ["faculdade"], prioridade: "media", feita: false }),
  criar("tarefas", { titulo: "Alongar", recorrencia: { tipo: "semanal", dias: [1, 2, 3, 4, 5] }, feita: false, feitasEm: [d(-1), d(-2)] }),
  criar("tarefas", { titulo: "Atualizar o LinkedIn", data: d(3), escopo: "profissional", feita: false }),
  criar("tarefas", { titulo: "Separar roupa da academia", data: d(0), feita: true, feitaEm: d(0) }),
  criar("eventos", { titulo: "Aula de algoritmos", data: d(-14), hora: "19:00", horaFim: "21:00", recorrencia: { tipo: "semanal", dias: [new Date().getDay(), (new Date().getDay() + 2) % 7] }, local: "Sala 204", excecoes: [] }),
  criar("eventos", { titulo: "Daily do estágio", data: d(-30), hora: "09:30", horaFim: "09:45", recorrencia: { tipo: "semanal", dias: [1, 2, 3, 4, 5] }, excecoes: [] }),
  criar("eventos", { titulo: "Dentista", data: d(2), hora: "15:00", local: "Centro", excecoes: [] }),
  criar("lembretes", { texto: "Beber água", hora: "15:00", dias: [], ativa: true }),
  criar("habitos", { titulo: "Ler 10 páginas", icone: "📚", cor: "lilas", dias: [], feitosEm: [0, -1, -2, -3, -4, -6, -7].map(d) }),
  criar("habitos", { titulo: "LeetCode", icone: "💻", cor: "azul", dias: [1, 2, 3, 4, 5], feitosEm: [-1, -2, -3, -4, -7].map(d) }),
  criar("habitos", { titulo: "Treinar", icone: "🏋️", cor: "coral", dias: [], feitosEm: [0, -2, -4].map(d) }),
  criar("habitos", { titulo: "Meditar", icone: "🧘", cor: "menta", dias: [], feitosEm: [-1, -2, -3, -5].map(d) }),
  criar("agua", { data: d(0), copos: 5 }),
  criar("humor", { data: d(0), nivel: 4 }), criar("humor", { data: d(-1), nivel: 3 }), criar("humor", { data: d(-2), nivel: 5 }),
  ...[63.4, 63.1, 62.9, 62.6].map((kg, i) => criar("peso", { data: d(-21 + i * 7), kg })),
  ...[[ed, 50, 0], [ed, 40, -1], [react, 60, -2], [ingles, 25, -3], [react, 45, -4], [ed, 30, -5]].map(([materia, minutos, n]) => criar("sessoes", { materia, minutos, data: d(n) })),
  ...[[50, 0, "Grafos"], [25, -1, "Inglês"]].map(([minutos, n, assunto]) => criar("focos", { data: d(n), minutos, assunto })),
  ...["Pilhas e filas", "Árvores binárias", "Grafos: BFS e DFS", "Hash tables"].map((titulo, i) => criar("topicos", { materia: ed, titulo, coluna: ["dominado", "revisar", "estudando", "estudar"][i] })),
  ...[["O que é uma pilha?", "Estrutura LIFO: o último a entrar é o primeiro a sair."], ["Complexidade da busca binária?", "O(log n)"], ["Diferença entre BFS e DFS?", "BFS usa fila e anda por níveis; DFS usa pilha (ou recursão) e vai fundo primeiro."]].map(([frente, verso]) => criar("cartoes", { materia: ed, frente, verso, revisao: { repeticoes: 0, intervalo: 0, facilidade: 2.5, proxima: d(0) } })),
  criar("cartoes", { materia: react, frente: "Para que serve o useEffect?", verso: "Sincronizar o componente com algo fora do React.", revisao: { repeticoes: 2, intervalo: 6, facilidade: 2.5, proxima: d(3) } }),
  criar("lancamentos", { descricao: "Bolsa do estágio", valor: 180000, tipo: "entrada", data: `${mes}-05`, categoria: "Trabalho" }),
  criar("lancamentos", { descricao: "Freela de site", valor: 80000, tipo: "entrada", data: `${mes}-18`, categoria: "Trabalho" }),
  criar("lancamentos", { descricao: "Mercado", valor: 41237, tipo: "saida", data: `${mes}-09`, categoria: "Alimentação" }),
  criar("lancamentos", { descricao: "Uber", valor: 2350, tipo: "saida", data: d(-3), categoria: "Transporte" }),
  criar("lancamentos", { descricao: "Pizza de sexta", valor: 6800, tipo: "saida", data: d(-2), categoria: "Alimentação" }),
  criar("lancamentos", { descricao: "Udemy", valor: 2790, tipo: "saida", data: `${mes}-12`, categoria: "Estudos" }),
  criar("contas", { motivo: "Aluguel", valor: 95000, tipo: "saida", dia: 10, categoria: "Casa", ativa: true }),
  criar("contas", { motivo: "Internet", valor: 9990, tipo: "saida", dia: 28, categoria: "Casa", ativa: true }),
  criar("contas", { motivo: "Notebook", valor: 32000, tipo: "saida", dia: 15, categoria: "Trabalho", desde: d(-60).slice(0, 7), meses: 10, ativa: true }),
  criar("patrimonio", { nome: "Reserva de emergência", tipo: "reserva", valor: 420000 }),
  criar("patrimonio", { nome: "Tesouro Selic", tipo: "investimento", valor: 150000 }),
  criar("patrimonio", { nome: "Fatura do cartão", tipo: "divida", valor: 38000 }),
  criar("treinos", { data: d(0), tipo: "musculacao", titulo: "Treino A", minutos: 60, esforco: 4, exercicios: [{ nome: "Supino", series: [{ reps: 10, kg: 30 }, { reps: 10, kg: 30 }, { reps: 8, kg: 32 }] }, { nome: "Remada", series: [{ reps: 12, kg: 35 }, { reps: 12, kg: 35 }] }] }),
  criar("treinos", { data: d(-2), tipo: "cardio", titulo: "Corrida leve", minutos: 30, esforco: 2, exercicios: [] }),
  criar("refeicoes", { data: d(0), hora: "08:00", tipo: "cafe", itens: [{ nome: "Pão integral", gramas: 50, kcal: 125, proteina: 5, carboidrato: 22, gordura: 2 }, { nome: "Ovos mexidos", gramas: 100, kcal: 150, proteina: 12, carboidrato: 1, gordura: 10 }] }),
  criar("refeicoes", { data: d(0), hora: "12:30", tipo: "almoco", itens: [{ nome: "Arroz", gramas: 150, kcal: 195, proteina: 4, carboidrato: 42, gordura: 0.4 }, { nome: "Feijão", gramas: 100, kcal: 76, proteina: 5, carboidrato: 14, gordura: 0.5 }, { nome: "Frango grelhado", gramas: 120, kcal: 198, proteina: 37, carboidrato: 0, gordura: 4 }] }),
  criar("marcos", { titulo: "Primeiro estágio em desenvolvimento", data: d(-15) }),
  criar("marcos", { titulo: "Primeiro projeto open source", data: d(0) }),
];
e = (await lote(acoes)).estado;
await lote([
  ...[["Carreira", "azul", 7], ["Estudos", "lilas", 8], ["Saúde", "verde", 6], ["Finanças", "menta", 6], ["Relações", "coral", 7], ["Lazer", "ambar", 5]].map(([nome, cor, nota]) => criar("pilares", { nome, cor, nota })),
]);
e = (await fetch(B + "/api/dados").then((r) => r.json())).estado;
const pil = (n) => e.pilares.find((p) => p.nome === n).id;
const ler = e.habitos.find((h) => h.titulo.startsWith("Ler")).id;
await lote([
  criar("metas", { titulo: "Estudar 5 h por semana", pilar: pil("Estudos"), medida: { tipo: "estudo", alvo: 300, periodo: "semana" } }),
  criar("metas", { titulo: "Ler todo dia", pilar: pil("Saúde"), medida: { tipo: "habito", habito: ler, alvo: 7, periodo: "semana" } }),
  criar("metas", { titulo: "Guardar R$ 1.000 no mês", pilar: pil("Finanças"), medida: { tipo: "economia", alvo: 100000, periodo: "mes" } }),
  criar("metas", { titulo: "Publicar 3 projetos no GitHub", pilar: pil("Carreira"), medida: { tipo: "manual", alvo: 3, atual: 1, unidade: "projetos" }, prazo: d(60) }),
]);
await post("/api/config", {}).catch(() => {});
const nota = (caminho, texto) => post("/api/kb/salvar", { caminho, texto });
await nota("Estudos/Estruturas de Dados/Aula 3 - Grafos.md", `---\ntipo: aula\n---\n# Aula 3 - Grafos\n\nGrafo é um conjunto de **vértices** ligados por **arestas**. Revisar junto com [[Pilhas e filas]], porque a busca em profundidade usa pilha e a busca em largura usa fila.\n\n## BFS\n\n\`\`\`js\nfunction bfs(grafo, inicio) {\n  const fila = [inicio];\n  const visto = new Set([inicio]);\n  while (fila.length) {\n    const v = fila.shift();\n    for (const w of grafo[v]) if (!visto.has(w)) { visto.add(w); fila.push(w); }\n  }\n  return visto;\n}\n\`\`\`\n\n> [!tip] Para a prova\n> BFS acha o menor caminho em grafo **sem peso**.\n\n## Dúvidas\n\n- [x] Diferença entre lista e matriz de adjacência\n- [ ] Quando usar Dijkstra\n\n#estrutura-de-dados #grafos\n`);
await nota("Estudos/Estruturas de Dados/Pilhas e filas.md", `# Pilhas e filas\n\n| Estrutura | Entra | Sai |\n| --- | --- | --- |\n| Pilha | topo | topo (LIFO) |\n| Fila | fim | começo (FIFO) |\n\nUsadas em [[Aula 3 - Grafos]].\n\n#estrutura-de-dados\n`);
await nota("TIL/Array.at aceita índice negativo.md", `---\ntipo: til\n---\n# Array.at aceita índice negativo\n\n\`arr.at(-1)\` devolve o último item, sem \`arr[arr.length - 1]\`.\n\nVi isso estudando [[React]].\n\n#til #javascript\n`);
await nota("Snippets/Debounce.md", `# Debounce\n\n\`\`\`js\nconst debounce = (fn, ms) => {\n  let t;\n  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };\n};\n\`\`\`\n\nUsado na busca do [[Projeto Portfólio]].\n\n#snippet #javascript\n`);
await nota("Projetos/Projeto Portfólio.md", `---\ntipo: projeto\nstatus: ativo\n---\n# Projeto Portfólio\n\n## Stack\n\n- HTML, CSS e JavaScript\n- GitHub Pages\n\n## Próximos passos\n\n- [x] Página de projetos\n- [ ] Versão em inglês\n- [ ] Usar o [[Debounce]] na busca\n\n#projeto\n`);
await nota("Decisões/Usar JSON em vez de banco.md", `---\ntipo: adr\nstatus: aceita\n---\n# Usar JSON em vez de banco\n\n## Contexto\n\nApp pessoal, poucos dados, precisa de backup simples.\n\n## Decisão\n\nUm arquivo JSON gravado de forma atômica.\n\n## Consequências\n\nBackup é copiar a pasta. Ver [[Projeto Portfólio]].\n\n#decisao\n`);
await nota(`Diário/${d(0)}.md`, `# Hoje\n\n## Como foi o dia\n\nTerminei a lista de grafos e entendi de vez a diferença entre BFS e DFS.\n\n## O que eu aprendi\n\n- [[Array.at aceita índice negativo]]\n\n## Para amanhã\n\n- [ ] Revisar os cartões de Estruturas de Dados\n`);
await nota(`Diário/${d(-1)}.md`, `# Ontem\n\nDia corrido no estágio.\n`);
console.log("ok", e.tarefas.length);
