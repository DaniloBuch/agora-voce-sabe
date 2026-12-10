/* ==========================================================================
   Produto no site oficial (cbsmed.com.br): endereço da página, links sincronizados
   (tabela links_site) e as células de imagem/link das planilhas de Excel.
   Usado pela busca (tabela e exportação) e pela cotação.
   ========================================================================== */

export const URL_SITE_PRODUTO = "https://cbsmed.com.br/produto/";

// Descrição técnica -> endereço do produto, do mesmo jeito que o WordPress monta:
// sem acento (ç -> c), minúsculas, "/" e "." viram traço, o resto que não é letra,
// número, espaço, "_" ou "-" sai (vírgula, %, +, parênteses...), espaços viram traço.
//   "FILME TRANSP TEGADERM CHG 8,5X11,5 C/CLOREX 2% 3M 1657R(25)"
//   -> "filme-transp-tegaderm-chg-85x115-c-clorex-2-3m-1657r25"
export function slugProduto(descricao) {
  return String(descricao ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[\/.–—]/g, "-")
    .replace(/×/g, "x")
    .replace(/[^a-z0-9 _-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Endereço do produto no site.
 * info: { caminho, ficha, imagem } = está no site (endereço exato da sincronização);
 *       null = não estava no site na última sincronização (vai para a busca do site);
 *       undefined = sem sincronização (monta pela descrição).
 */
export function montarLink(item, info) {
  if (info) {
    const url = info.caminho.startsWith("http") ? info.caminho : `${URL_SITE_PRODUTO}${info.caminho}/`;
    return { url, exato: true, ficha: info.ficha || "", imagem: info.imagem || "", sincronizado: true };
  }
  if (info === null) {
    const busca = String(item.descricao ?? "").replace(/\s+/g, " ").trim();
    return { url: `https://cbsmed.com.br/?s=${encodeURIComponent(busca)}&post_type=product`, exato: false, ficha: "", imagem: "" };
  }
  return { url: `${URL_SITE_PRODUTO}${slugProduto(item.descricao)}/`, exato: true, ficha: "", imagem: "" };
}

const LOTE = 150; // códigos por pedido (o filtro vai na URL)
const PARALELOS = 4;

/**
 * Links sincronizados de vários códigos, em lotes: Map sku -> { caminho, ficha, imagem } | null.
 * Devolve null se a sincronização com o site não existe (sem banco, sem a migração ou tabela vazia).
 */
export async function buscarLinksSite(skus) {
  const api = window.CBS_API;
  if (!api || !api.configurado || !api.linksSitePorSkus || !api.resumoLinksSite) return null;
  try {
    if (!((await api.resumoLinksSite()).total > 0)) return null;
  } catch (_) {
    return null;
  }
  const unicos = [...new Set(skus.map(String))];
  const lotes = [];
  for (let i = 0; i < unicos.length; i += LOTE) lotes.push(unicos.slice(i, i + LOTE));
  const mapa = new Map(unicos.map((sku) => [sku, null]));
  let proximo = 0;
  async function trabalhador() {
    while (proximo < lotes.length) {
      const lote = lotes[proximo++];
      const linhas = await api.linksSitePorSkus(lote);
      for (const l of linhas) mapa.set(String(l.sku), l);
    }
  }
  await Promise.all(Array.from({ length: Math.min(PARALELOS, lotes.length) }, trabalhador));
  return mapa;
}

/* ---------- Excel: imagem (=IMAGEM) e hiperlink ---------- */

export const ROTULO_LINK = "Ver no site";
export const ALTURA_LINHA_IMAGEM = 60; // pontos: espaço para a miniatura
export const LARGURA_COLUNA_IMAGEM = 13; // caracteres

// O Excel guarda as funções novas com o prefixo _xlfn. (em português ele mostra =IMAGEM(...));
// texto dentro de fórmula tem limite de 255 caracteres.
function formulaImagem(url) {
  const u = String(url || "").trim();
  if (!/^https?:\/\//i.test(u) || u.length > 255) return "";
  return `_xlfn.IMAGE("${u.replace(/"/g, '""')}")`;
}

/**
 * Preenche, na linha r da planilha, a célula de imagem (fórmula =IMAGEM com a foto do site,
 * clicável) e a de link (hiperlink para a página do produto). link = resultado de montarLink().
 * textoLink: "rotulo" escreve "Ver no site"; "url" deixa o endereço visível (e clicável).
 */
export function celulasImagemELink(X, ws, r, cImagem, cLink, link, textoLink = "rotulo") {
  const alvo = { Target: link.url, Tooltip: "Abrir a página do produto no site" };
  // mantém o estilo que a célula já tinha (planilha formatada)
  const gravar = (c, cel) => {
    const k = X.utils.encode_cell({ r, c });
    const s = ws[k] && ws[k].s;
    ws[k] = s ? { ...cel, s } : cel;
  };
  if (cImagem != null) {
    const f = formulaImagem(link.imagem);
    // sem valor guardado: o Excel calcula a fórmula ao abrir o arquivo
    gravar(cImagem, f ? { t: "s", f, l: { ...alvo } } : { t: "s", v: "" });
  }
  if (cLink != null) {
    const texto = textoLink === "url" ? link.url : link.exato ? ROTULO_LINK : "Procurar no site";
    gravar(cLink, { t: "s", v: texto, l: { ...alvo } });
  }
}
