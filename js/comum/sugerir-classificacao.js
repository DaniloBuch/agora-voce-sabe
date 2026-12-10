/* ==========================================================================
   Sugestão automática de categoria e tags para produtos que estão sem elas.
   Olha os produtos PARECIDOS (mesmas palavras na descrição, com peso maior para
   palavras raras e para a primeira palavra, que costuma ser o tipo do produto:
   "LUVA", "SERINGA", "CATETER"...) e usa a categoria e as tags mais comuns entre eles.
   Roda no navegador, sem custo: serve de ponto de partida para alguém revisar.
   ========================================================================== */
import { normalizar } from "./texto.js";

const VIZINHOS = 12; // produtos parecidos considerados
const MAX_TAGS = 6;
const PALAVRAS_VAZIAS = new Set([
  "de", "da", "do", "das", "dos", "para", "pra", "com", "sem", "e", "a", "o", "as", "os", "em", "no", "na",
  "c", "s", "p", "un", "und", "unid", "cx", "pct", "pc", "rl", "fr", "gl", "kit", "ml", "mm", "cm", "mg", "g", "kg", "l",
]);

// "SERINGA 10ML S/AGULHA BD (100)" -> ["seringa", "agulha", "bd"]
function palavras(descricao) {
  return normalizar(descricao)
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length >= 2 && !/^\d/.test(p) && !PALAVRAS_VAZIAS.has(p));
}

const semCategoria = (c) => !c || c === "-";

/**
 * Monta o sugeridor a partir do catálogo.
 * produtos: [{ sku, descricao, categoria, tags: [] }]
 * Devolve sugerir(produto) -> { categoria, confianca, tags: [], confiancaTags, parecidos: n } (confianças de 0 a 1)
 */
export function criarSugeridor(produtos) {
  const base = produtos.map((p) => {
    const ps = palavras(p.descricao);
    return { sku: String(p.sku), categoria: semCategoria(p.categoria) ? "" : p.categoria, tags: p.tags || [], palavras: new Set(ps), primeira: ps[0] || "" };
  });
  // índice invertido: palavra -> produtos que a têm (só os que já têm algo para ensinar)
  const indice = new Map();
  base.forEach((p, i) => {
    if (!p.categoria && !p.tags.length) return;
    p.palavras.forEach((w) => {
      if (!indice.has(w)) indice.set(w, []);
      indice.get(w).push(i);
    });
  });
  const total = base.length || 1;
  const peso = (w) => Math.log(1 + total / ((indice.get(w) || []).length + 1));

  return function sugerir(produto) {
    const ps = [...new Set(palavras(produto.descricao))];
    const primeira = palavras(produto.descricao)[0] || "";
    const vazio = { categoria: "", confianca: 0, tags: [], confiancaTags: 0, parecidos: 0 };
    const pontos = new Map();
    let maximo = 0; // pontuação de um produto que tivesse TODAS as palavras (para medir a semelhança)
    for (const w of ps) {
      const lista = indice.get(w);
      if (!lista || lista.length > total * 0.3) continue; // palavra comum demais não diz nada
      const pw = peso(w);
      maximo += pw;
      for (const i of lista) {
        if (base[i].sku === String(produto.sku)) continue;
        pontos.set(i, (pontos.get(i) || 0) + pw);
      }
    }
    if (!maximo) return vazio;
    // semelhança 0..1; mesma primeira palavra (o tipo do produto) vale bem mais, e sem ela precisa ser bem parecido
    const vizinhos = [...pontos.entries()]
      .map(([i, s]) => {
        const mesmaPrimeira = primeira && base[i].primeira === primeira;
        return [i, Math.min(1, (s / maximo) * (mesmaPrimeira ? 1.5 : 1)), mesmaPrimeira];
      })
      .filter(([, sim, mesmaPrimeira]) => sim >= (mesmaPrimeira ? 0.35 : 0.6))
      .sort((a, b) => b[1] - a[1])
      .slice(0, VIZINHOS);
    if (!vizinhos.length) return vazio;
    const forca = vizinhos[0][1]; // quão parecido é o mais parecido

    // categoria: voto ponderado pela semelhança
    const votosCat = new Map();
    let somaCat = 0;
    for (const [i, s] of vizinhos) {
      const c = base[i].categoria;
      if (!c) continue;
      votosCat.set(c, (votosCat.get(c) || 0) + s);
      somaCat += s;
    }
    const [categoria, votos] = [...votosCat.entries()].sort((a, b) => b[1] - a[1])[0] || ["", 0];

    // tags: as que aparecem em pelo menos 2 parecidos e em boa parte de TODOS eles (se os mais
    // parecidos não têm a tag, ela não entra), sem repetir o que o produto já tem
    const ja = new Set((produto.tags || []).map((t) => normalizar(t).trim()));
    const votosTag = new Map();
    const somaTag = vizinhos.reduce((soma, [, s]) => soma + s, 0);
    for (const [i, s] of vizinhos) {
      const doVizinho = new Set(); // "Esfigmomanômetro" e "ESFIGMOMANOMETRO" contam uma vez só
      for (const t of base[i].tags) {
        const k = normalizar(t).trim();
        if (!k || ja.has(k) || doVizinho.has(k)) continue;
        doVizinho.add(k);
        const atual = votosTag.get(k) || { tag: t, pontos: 0, n: 0 };
        atual.pontos += s;
        atual.n++;
        votosTag.set(k, atual);
      }
    }
    const escolhidas = [...votosTag.values()]
      .filter((v) => v.n >= 2 && v.pontos / somaTag >= 0.3)
      .sort((a, b) => b.pontos - a.pontos)
      .slice(0, MAX_TAGS);

    return {
      categoria,
      confianca: somaCat ? (votos / somaCat) * Math.min(1, forca * 1.25) : 0,
      tags: escolhidas.map((v) => v.tag.trim().toUpperCase()),
      confiancaTags: escolhidas.length ? Math.min(1, escolhidas[0].pontos / somaTag) * Math.min(1, forca * 1.25) : 0,
      parecidos: vizinhos.length,
    };
  };
}
