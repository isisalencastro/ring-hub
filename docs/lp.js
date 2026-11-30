// Ícones (os mesmos do app) e o movimento da página. Tudo respeita "reduzir movimento": sem ele, nada anima e o
// conteúdo aparece direto. As curvas são as da RING: chega devagar (0.22, 1, 0.36, 1) e mola só no que salta.
import { ico } from "./marca/icones.js";

for (const el of document.querySelectorAll("[data-ico]")) el.innerHTML = ico(el.dataset.ico, el.classList.contains("ic") ? 18 : 16);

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
  const alvos = document.querySelectorAll("section > h2, section > .rotulo, section > .lead, .video, .numeros, .captura-lp, .deck, .perguntas, .final, " + grupos.join(", "));
  alvos.forEach((el) => el.classList.add("revelar"));
  const olho = new IntersectionObserver(
    (itens) => {
      for (const it of itens) {
        if (!it.isIntersecting) continue;
        it.target.classList.add("visivel");
        olho.unobserve(it.target);
        if (it.target.matches(".numeros")) contar(it.target);
        if (it.target.matches(".captura-lp")) digitar(it.target);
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

// O vídeo toca sozinho (sem som) quando aparece, e pausa quando sai. Com "reduzir movimento", só com o play.
if (video && !calmo && "IntersectionObserver" in window) {
  new IntersectionObserver(([e]) => (e.isIntersecting ? video.play().catch(() => {}) : video.pause()), { threshold: 0.4 }).observe(video);
}
