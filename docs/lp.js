// Desenha os ícones (os mesmos do app) onde a página pede com data-ico.
import { ico } from "./marca/icones.js";

for (const el of document.querySelectorAll("[data-ico]")) el.innerHTML = ico(el.dataset.ico, el.classList.contains("ic") ? 18 : 16);

// O vídeo começa sozinho (sem som) quando aparece na tela, se a pessoa não pediu menos movimento.
const video = document.querySelector("#demo video");
if (video && !matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
  new IntersectionObserver(([e]) => (e.isIntersecting ? video.play().catch(() => {}) : video.pause()), { threshold: 0.4 }).observe(video);
}
