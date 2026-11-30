// Ajustes: seu nome, a IA opcional e o backup.
import { esc, cabeca, secao, campo, botaoSec } from "../ui.js";

let ia = null;

export const tela = {
  id: "ajustes",
  nome: "Ajustes",
  render(ctx) {
    if (!ia) ctx.pedir("/api/ia/config").then((c) => ((ia = c), ctx.redesenhar()), () => {});
    const dono = ctx.dono;
    return `
      ${cabeca("Ajustes")}
      ${secao("Você", `<form data-form="nome" class="adicionar"><input name="nome" maxlength="40" value="${esc(ctx.estado.config.nome ?? "")}" placeholder="Como quer ser chamado" aria-label="Seu nome"><button class="botao secundario">Salvar</button></form>`)}
      ${secao(
        "IA (opcional)",
        !ia
          ? "<p class='vazio'>Carregando…</p>"
          : !dono
            ? `<p class="sobre">IA ${ia.ligada ? `ligada (${esc(ia.modelo)})` : "desligada"}. Só dá para mudar no computador do hub.</p>`
            : `<p class="sobre">Qualquer servidor compatível com a API da OpenAI. A chave fica só neste computador, em <code>dados/ia.json</code>.</p>
              <form data-form="ia" class="pilha">
                <label class="campo-inline"><input type="checkbox" name="ligada" ${ia.ligada ? "checked" : ""}> Ligar a IA</label>
                ${campo("Endereço", `<input name="url" required value="${esc(ia.url)}">`, "Ollama: http://localhost:11434/v1 · OpenRouter: https://openrouter.ai/api/v1 · OpenAI: https://api.openai.com/v1")}
                ${campo("Modelo", `<input name="modelo" required value="${esc(ia.modelo)}">`, "Ollama: llama3.2 ou qwen2.5 (texto), llava (foto do prato). Na nuvem, o nome do modelo do serviço.")}
                ${campo("Chave", `<input name="chave" type="password" autocomplete="off" placeholder="${ia.temChave ? "guardada (deixe vazio para manter)" : "não precisa no Ollama"}">`)}
                <div class="acoes-form"><button class="botao">Salvar</button><button type="button" class="botao secundario" data-acao="testar-ia">Testar</button></div>
              </form>`,
      )}
      ${secao(
        "Backup",
        dono
          ? `<p class="sobre">Tudo vive na pasta <code>dados/</code> do computador do hub: <code>hub.json</code> e a KnowledgeBase em <code>kb/</code>. Copiar a pasta já é um backup. Aqui você baixa tudo num arquivo só.</p>
            <div class="acoes-form">${botaoSec("Baixar backup", "backup")}<label class="botao secundario">Restaurar backup<input type="file" accept="application/json,.json" data-acao="restaurar" hidden></label></div>
            <p class="sobre">Restaurar troca os dados atuais pelos do arquivo (o estado de agora fica salvo em <code>dados/antes-de-restaurar.json</code>) e regrava as notas do backup.</p>`
          : `<p class="sobre">Backup e restauração ficam no computador do hub.</p>`,
      )}
      ${secao("Sobre", `<p class="sobre">RING Hub, código aberto (MIT). <a href="https://github.com/isisalencastro/ring-hub" target="_blank" rel="noopener noreferrer">github.com/isisalencastro/ring-hub</a></p>`)}`;
  },
  acoes: {
    "testar-ia": async (ctx, d, el) => {
      el.textContent = "Testando…";
      try {
        const r = await ctx.pedir("/api/ia", { mensagens: [{ papel: "eu", texto: "Responda só: ok" }] });
        ctx.avisar(`A IA respondeu: ${r.texto.slice(0, 80)}`);
      } catch (e) {
        ctx.avisar(e.message);
      }
      el.textContent = "Testar";
    },
    backup: async (ctx) => {
      const r = await fetch("/api/backup");
      if (!r.ok) return ctx.avisar("Não deu para gerar o backup.");
      const url = URL.createObjectURL(await r.blob());
      Object.assign(document.createElement("a"), { href: url, download: `ring-hub-backup-${ctx.hoje()}.json` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    restaurar: async (ctx, d, el) => {
      const arquivo = el.files?.[0];
      el.value = "";
      if (!arquivo) return;
      let dados;
      try {
        dados = JSON.parse(await arquivo.text());
      } catch {
        return ctx.avisar("Arquivo inválido.");
      }
      await ctx.pedir("/api/restaurar", dados);
      ctx.avisar("Backup restaurado.");
      location.reload();
    },
  },
  forms: {
    nome: (ctx, f) => ctx.config({ nome: f.nome?.trim() || null }),
    ia: async (ctx, f) => {
      await ctx.pedir("/api/ia/config", { url: f.url, modelo: f.modelo, chave: f.chave, ligada: f.ligada === "on" });
      ia = null;
      ctx.avisar("IA salva.");
      ctx.redesenhar();
      return false;
    },
  },
};
