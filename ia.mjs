// IA opcional. O hub funciona inteiro sem ela. Fala com qualquer servidor compatível com a API da OpenAI:
// Ollama no próprio computador (grátis, nada sai de casa), OpenRouter, DeepSeek, OpenAI... A chave fica só no
// computador do hub (dados/ia.json) e nunca vai para o celular.
import { ErroAcao } from "./nucleo/esquemas.mjs";

export const IA_PADRAO = { url: "http://localhost:11434/v1", modelo: "llama3.2", chave: "" };

export function validarConfigIa(c, antiga) {
  const url = String(c.url ?? "").trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s]{3,300}$/.test(url)) throw new ErroAcao("endereço da IA inválido");
  const modelo = String(c.modelo ?? "").trim();
  if (!modelo || modelo.length > 120) throw new ErroAcao("modelo inválido");
  // Chave vazia no formulário = manter a que já existe.
  const chave = c.chave === undefined || c.chave === "" ? antiga.chave : String(c.chave).trim().slice(0, 500);
  return { url, modelo, chave, ligada: c.ligada !== false };
}

/** Manda a conversa e devolve o texto da resposta. `imagem` é um data URL (foto do prato). */
export async function perguntar(config, { sistema, mensagens, imagem }) {
  if (!config.ligada) throw new ErroAcao("a IA está desligada nos Ajustes");
  if (!Array.isArray(mensagens) || !mensagens.length || mensagens.length > 40) throw new ErroAcao("conversa inválida");
  const msgs = [];
  if (typeof sistema === "string" && sistema) msgs.push({ role: "system", content: sistema.slice(0, 60_000) });
  for (const m of mensagens) {
    if (!m || (m.papel !== "eu" && m.papel !== "ia") || typeof m.texto !== "string") throw new ErroAcao("mensagem inválida");
    msgs.push({ role: m.papel === "eu" ? "user" : "assistant", content: m.texto.slice(0, 20_000) });
  }
  if (imagem) {
    if (typeof imagem !== "string" || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imagem) || imagem.length > 4_000_000) throw new ErroAcao("imagem inválida");
    const ultima = msgs.at(-1);
    ultima.content = [
      { type: "text", text: ultima.content },
      { type: "image_url", image_url: { url: imagem } },
    ];
  }
  let r;
  try {
    r = await fetch(`${config.url}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(config.chave ? { Authorization: `Bearer ${config.chave}` } : {}) },
      body: JSON.stringify({ model: config.modelo, messages: msgs, temperature: 0.4 }),
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw new ErroAcao(`não consegui falar com a IA em ${config.url}. Ela está rodando?`);
  }
  const corpo = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErroAcao(`a IA respondeu erro ${r.status}: ${String(corpo.error?.message ?? corpo.error ?? "").slice(0, 200)}`);
  const texto = corpo.choices?.[0]?.message?.content;
  if (typeof texto !== "string") throw new ErroAcao("a IA não mandou texto");
  // Modelos que pensam em voz alta (<think>…</think>) não precisam mostrar isso.
  return texto.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}
