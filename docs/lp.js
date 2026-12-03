// Ícones (os mesmos do app) e o movimento da página. Tudo respeita "reduzir movimento": sem ele, nada anima e o
// conteúdo aparece direto. As curvas são as da RING: chega devagar (0.22, 1, 0.36, 1) e mola só no que salta.
import { ico } from "./marca/icones.js";

for (const el of document.querySelectorAll("[data-ico]")) el.innerHTML = ico(el.dataset.ico, el.classList.contains("ic") ? 18 : el.closest(".garantias") ? 17 : el.tagName === "I" ? 14 : 16);

// Copiar o comando de instalação do MCP.
for (const b of document.querySelectorAll("[data-copiar]"))
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copiar);
      b.classList.add("ok");
      setTimeout(() => b.classList.remove("ok"), 1400);
    } catch {}
  });

const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
const video = document.querySelector("#demo video");

if (!calmo && "IntersectionObserver" in window) {
  document.documentElement.classList.add("anima");

  // Título do topo: cada palavra sobe de dentro de uma máscara, em cascata.
  const h1 = document.querySelector(".hero h1");
  let i = 0;
  const partir = (no) => {
    for (const filho of [...no.childNodes]) {
      if (filho.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const parte of filho.textContent.split(/(\s+)/)) {
          if (!parte.trim()) frag.append(parte);
          else {
            const m = document.createElement("span");
            m.className = "mascara";
            m.innerHTML = `<span style="--i:${i++}">${parte}</span>`;
            frag.append(m);
          }
        }
        filho.replaceWith(frag);
      } else partir(filho);
    }
  };
  partir(h1);

  // O que entra quando aparece na tela. Filhos de grades entram em cascata (--i).
  const grupos = [".blocos-lp > li", ".passos > li", ".blocos-dados > li", ".grade-telas > figure", ".exemplos > li", ".numeros > div"];
  for (const sel of grupos) document.querySelectorAll(sel).forEach((el, n) => el.style.setProperty("--i", n % 8));
  const alvos = document.querySelectorAll("section > h2, section > .rotulo, section > .lead, .video, .numeros, .captura-lp, .deck, .perguntas, .final, .faixa-clientes, .historia-texto > h2, .historia-texto > .rotulo, .ia-texto > *, .ia-demo, " + grupos.join(", "));
  alvos.forEach((el) => el.classList.add("revelar"));
  const olho = new IntersectionObserver(
    (itens) => {
      for (const it of itens) {
        if (!it.isIntersecting) continue;
        it.target.classList.add("visivel");
        olho.unobserve(it.target);
        if (it.target.matches(".numeros")) contar(it.target);
        if (it.target.matches(".captura-lp")) digitar(it.target);
        if (it.target.matches(".ia-demo")) conversar();
      }
    },
    { threshold: 0.18, rootMargin: "0px 0px -6% 0px" },
  );
  alvos.forEach((el) => olho.observe(el));

  // Números contam até o valor (o MIT só aparece).
  function contar(caixa) {
    for (const b of caixa.querySelectorAll("b")) {
      const alvo = Number(b.textContent);
      if (!Number.isFinite(alvo) || alvo === 0) continue;
      const ini = performance.now();
      const passo = (agora) => {
        const p = Math.min(1, (agora - ini) / 1100);
        b.textContent = Math.round(alvo * (1 - Math.pow(1 - p, 4)));
        if (p < 1) requestAnimationFrame(passo);
      };
      b.textContent = "0";
      requestAnimationFrame(passo);
    }
  }

  // A captura digita sozinha: cada exemplo é escrito letra por letra e o que o hub entendeu aparece embaixo.
  async function digitar(caixa) {
    const itens = [...caixa.querySelectorAll(".exemplos li")];
    for (const li of itens) li.classList.add("esperando");
    for (const li of itens) {
      const code = li.querySelector("code");
      const texto = code.textContent;
      code.textContent = "";
      li.classList.remove("esperando");
      li.classList.add("digitando");
      for (const letra of texto) {
        code.textContent += letra;
        await new Promise((r) => setTimeout(r, 22 + Math.random() * 28));
      }
      li.classList.remove("digitando");
      li.classList.add("entendido");
      await new Promise((r) => setTimeout(r, 160));
    }
  }

  // Topo: ganha sombra ao rolar; barra fina de progresso da leitura.
  const topo = document.querySelector(".topo");
  const barra = document.createElement("div");
  barra.className = "progresso-leitura";
  document.body.append(barra);
  const aoRolar = () => {
    const y = scrollY;
    topo.classList.toggle("rolou", y > 8);
    barra.style.transform = `scaleX(${Math.min(1, y / Math.max(1, document.documentElement.scrollHeight - innerHeight))})`;
  };
  addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  // O cartão do topo inclina de leve seguindo o mouse; o Ringo olha para o mesmo lado.
  const hero = document.querySelector(".hero");
  const ringo = document.querySelector(".ringo-hero");
  if (matchMedia("(pointer: fine)").matches) {
    hero.addEventListener("pointermove", (ev) => {
      const r = hero.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width - 0.5;
      const y = (ev.clientY - r.top) / r.height - 0.5;
      hero.style.setProperty("--rx", `${(-y * 3).toFixed(2)}deg`);
      hero.style.setProperty("--ry", `${(x * 4).toFixed(2)}deg`);
      ringo.style.setProperty("--ox", `${(x * 18).toFixed(1)}px`);
      ringo.style.setProperty("--oy", `${(y * 12).toFixed(1)}px`);
    });
    hero.addEventListener("pointerleave", () => {
      for (const p of ["--rx", "--ry"]) hero.style.setProperty(p, "0deg");
      for (const p of ["--ox", "--oy"]) ringo.style.setProperty(p, "0px");
    });
  }

  // Botões pretos "puxam" um pouco o mouse (só em mouse de verdade).
  if (matchMedia("(pointer: fine)").matches)
    for (const b of document.querySelectorAll(".botao:not(.mini)")) {
      b.addEventListener("pointermove", (ev) => {
        const r = b.getBoundingClientRect();
        b.style.translate = `${((ev.clientX - r.left) / r.width - 0.5) * 8}px ${((ev.clientY - r.top) / r.height - 0.5) * 6}px`;
      });
      b.addEventListener("pointerleave", () => (b.style.translate = ""));
    }
}

// ---------- história presa à rolagem: cada trecho da rolagem acende um passo e troca a cena ----------
const historia = document.querySelector(".historia");
if (historia && !calmo) {
  const passos = [...historia.querySelectorAll(".passos-historia li")];
  const quadros = [...historia.querySelectorAll(".quadro-historia")];
  const barra = historia.querySelector(".historia-progresso");
  let atual = -1;
  const marcar = () => {
    const r = historia.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
    barra.style.setProperty("--p", p.toFixed(3));
    const i = Math.min(passos.length - 1, Math.floor(p * passos.length * 0.999));
    if (i === atual) return;
    atual = i;
    passos.forEach((el, n) => el.classList.toggle("ativo", n === i));
    quadros.forEach((el, n) => {
      el.classList.toggle("ativo", n === i);
      el.classList.toggle("passou", n < i);
    });
  };
  addEventListener("scroll", marcar, { passive: true });
  marcar();
} else document.querySelectorAll(".passos-historia li, .quadro-historia").forEach((el) => el.classList.add("ativo"));

// ---------- o agente conversando com o hub, em loop enquanto está na tela ----------
const EN = document.documentElement.lang === "en";
const ROTEIRO = EN ? [
  ["voce", "what do I have today? and note that I study better at night"],
  ["ferr", "ring-hub · memorias"],
  ["ferr", "ring-hub · resumo_do_dia"],
  ["ia", "Today: algorithms class at 7 pm, 3 cards to review and the Data Structures exam in 4 days. I set the review for after 8 pm."],
  ["ferr", "ring-hub · lembrar  {assunto: \"Estudos\"}", "memoria"],
  ["ferr", "ring-hub · capturar  \"review graphs today 8pm\""],
  ["ia", "Saved to your memory and created the task “Review graphs” at 8 pm."],
] : [
  ["voce", "o que eu tenho hoje? e anota que eu estudo melhor à noite"],
  ["ferr", "ring-hub · memorias"],
  ["ferr", "ring-hub · resumo_do_dia"],
  ["ia", "Hoje: aula de algoritmos às 19h, 3 cartões para revisar e a prova de Estruturas de Dados em 4 dias. Separei a revisão para depois das 20h."],
  ["ferr", "ring-hub · lembrar  {assunto: \"Estudos\"}", "memoria"],
  ["ferr", "ring-hub · capturar  \"revisar grafos hoje 20h\""],
  ["ia", "Guardei na sua memória e criei a tarefa “Revisar grafos” às 20h."],
];
let conversando = false;
async function conversar() {
  const caixa = document.getElementById("terminal");
  if (!caixa || conversando) return;
  conversando = true;
  const espera = (ms) => new Promise((r) => setTimeout(r, calmo ? 0 : ms));
  const fatos = document.getElementById("fatos-memoria");
  const nota = document.querySelector(".nota-memoria");
  do {
    caixa.innerHTML = "";
    fatos.querySelector(".nova")?.remove();
    for (const [tipo, texto, efeito] of ROTEIRO) {
      const p = document.createElement("p");
      caixa.append(p);
      if (tipo === "voce") {
        p.innerHTML = `<span class="voce">${EN ? "you" : "você"} ›</span> <span class="cursor"></span>`;
        const alvo = p.lastElementChild;
        for (const letra of texto) {
          alvo.before(letra);
          await espera(26 + Math.random() * 30);
        }
        alvo.remove();
        await espera(500);
      } else if (tipo === "ferr") {
        p.className = "ferr rodando";
        p.textContent = texto;
        await espera(700);
        p.classList.remove("rodando");
        if (efeito === "memoria") {
          const li = document.createElement("li");
          li.className = "nova";
          li.innerHTML = EN ? "Studies better at night, after 8 pm <i>· Claude, today</i>" : "Estuda melhor à noite, depois das 20h <i>· Claude, hoje</i>";
          fatos.append(li);
          nota.classList.remove("brilha");
          void nota.offsetWidth;
          nota.classList.add("brilha");
        }
        await espera(350);
      } else {
        p.className = "cursor";
        for (const palavra of texto.split(" ")) {
          p.append(palavra + " ");
          await espera(45);
        }
        p.classList.remove("cursor");
        await espera(700);
      }
    }
    await espera(4200);
  } while (!calmo && document.visibilityState !== "hidden");
  conversando = false;
}
if (calmo) conversar();

// O vídeo toca sozinho (sem som) quando aparece, e pausa quando sai. Com "reduzir movimento", só com o play.
if (video && !calmo && "IntersectionObserver" in window) {
  new IntersectionObserver(([e]) => (e.isIntersecting ? video.play().catch(() => {}) : video.pause()), { threshold: 0.4 }).observe(video);
}
