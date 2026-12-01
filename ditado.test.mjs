import { test } from "node:test";
import assert from "node:assert/strict";
import { limpar } from "./ditado.mjs";
import { paraPcm } from "./public/ditado.js";

test("ditado: o texto do Whisper sai limpo e silêncio não vira nota", () => {
  assert.equal(limpar("  Olá,   mundo. "), "Olá, mundo.");
  assert.equal(limpar(" ... "), "");
  assert.equal(limpar(undefined), "");
});

test("ditado: 48 kHz vira PCM 16 kHz de 16 bits, sem estourar", () => {
  const um = new Float32Array(4800).fill(0.5);
  const dois = new Float32Array(4800).fill(-2); // fora da faixa: corta em -1
  const pcm = new Int16Array(paraPcm([um, dois], 48000));
  assert.equal(pcm.length, 3200);
  assert.ok(Math.abs(pcm[0] - 16383) <= 1);
  assert.equal(pcm[3199], -32768);
  assert.equal(new Int16Array(paraPcm([new Float32Array(1600)], 16000)).length, 1600, "16 kHz passa direto");
});
