// Celular: o computador é o deck. Mostra o QR e o código para conectar aparelhos e a lista de quem está conectado.
import { esc, cabeca, secao, vazio, ico } from "../ui.js";

export function painelCelular(deck) {
  if (!deck) return vazio("Carregando…");
  const minutos = Math.max(1, Math.round((deck.ate - Date.now()) / 60000));
  return `
    <ol class="passos">
      <li><b>Mesmo Wi-Fi.</b> Deixe o celular na mesma rede deste computador.</li>
      <li><b>Aponte a câmera.</b> O QR abre o hub já com o código.</li>
      <li><b>Instale.</b> No iPhone: Compartilhar → Adicionar à Tela de Início. No Android: menu ⋮ → Instalar app.</li>
    </ol>
    <div class="qr">${deck.qr}</div>
    <p class="codigo" aria-label="Código de pareamento">${deck.codigo.replace(/(\d{3})(\d{3})/, "$1 $2")}</p>
    <p class="sobre">Vale por ${minutos} min ou até ser usado. Sem câmera? Digite no navegador do celular:</p>
    <ul class="enderecos">${deck.enderecos.map((e) => `<li><code>${esc(e)}</code></li>`).join("") || "<li>Nenhuma rede encontrada. O computador está conectado?</li>"}</ul>`;
}

export const tela = {
  id: "celular",
  nome: "Celular",
  render(ctx) {
    const deck = ctx.deck;
    return `
      ${cabeca("Celular")}
      <div class="colunas" style="margin-top:0">
        <section class="cartao"><div class="cartao-titulo"><span>Conectar um aparelho</span><button type="button" class="botao secundario mini" data-acao="novo-codigo">${ico("refresh-cw", 13)}Novo código</button></div><p class="sobre" style="margin-top:-6px;margin-bottom:14px">O computador serve, o celular usa. O que muda num aparece no outro na hora.</p>${painelCelular(deck)}</section>
        <div>
          ${secao(
            "Aparelhos conectados",
            deck?.aparelhos.length
              ? `<ul class="lista">${deck.aparelhos.map((a) => `<li><span class="titulo">${esc(a.nome)}</span><span class="data">desde ${new Date(a.desde).toLocaleDateString("pt-BR")}</span><button type="button" class="botao perigo mini" data-acao="tirar" data-id="${a.id}" data-confirmar="Desconectar?">Desconectar</button></li>`).join("")}</ul>`
              : vazio("Nenhum ainda."),
          )}
          ${secao("Fora de casa", `<p class="sobre">Com o <a href="https://tailscale.com" target="_blank" rel="noopener noreferrer">Tailscale</a> no computador e no celular, rode <code>tailscale serve --bg 4747</code> e abra o endereço <code>https://…ts.net</code> que ele mostrar. Você conecta com o mesmo código.</p>`)}
        </div>
      </div>`;
  },
  acoes: {
    "novo-codigo": async (ctx) => {
      ctx.deck = await ctx.pedir("/api/deck");
      ctx.redesenhar();
    },
    tirar: async (ctx, d) => {
      await ctx.pedir("/api/aparelhos/tirar", { id: d.id });
      ctx.deck = await ctx.pedir("/api/deck");
      ctx.redesenhar();
    },
  },
};
