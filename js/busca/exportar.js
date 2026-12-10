/* Exportar o resultado da busca para Excel (SheetJS carregado só quando alguém pede). */
import { carregarSheetJs } from "../comum/excel.js";
import { input } from "./dom.js";
import { slugProduto, linkDoProduto, garantirLinks } from "./site.js";
import { celulasImagemELink, ALTURA_LINHA_IMAGEM, LARGURA_COLUNA_IMAGEM } from "../comum/site-produto.js";
import { itensNaOrdem } from "./tabela.js";
import { registrarBuscaAtual } from "./historico.js";
import { E } from "./estado.js";

/* ---------- Exportar o resultado da busca para Excel ---------- */

export const btnExportar = document.getElementById("btnExportar");

function nomeArquivoExportacao() {
  const partes = [input.value.trim(), E.categoriaAtual, E.areaAtual, E.estadoLista && E.estadoLista.modo === "explorar" ? "catalogo-completo" : ""]
    .filter(Boolean)
    .join(" ");
  const base = slugProduto(partes).slice(0, 50) || "busca";
  const d = new Date();
  const data = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return `agora-voce-sabe_${base}_${data}.xlsx`;
}

async function exportarParaExcel() {
  if (!E.estadoLista || !E.estadoLista.itens.length) return;
  const rotulo = btnExportar.lastChild;
  const textoOriginal = rotulo.textContent;
  btnExportar.disabled = true;
  rotulo.textContent = "Gerando...";
  try {
    await carregarSheetJs();
    const X = window.XLSX;
    const itens = itensNaOrdem(E.estadoLista);
    // foto e endereço exato do site para todos os itens (a tela só pede os da página visível);
    // sem internet ou sem sincronização, segue com o link montado pela descrição e sem foto
    rotulo.textContent = "Buscando fotos...";
    await garantirLinks(itens).catch((erro) => console.warn("Links do site indisponíveis:", erro));
    rotulo.textContent = "Gerando...";
    const comLista = window.ListaDiaria && window.ListaDiaria.ativa();
    const temParecidos = E.estadoLista.itens.length > E.estadoLista.nExatos;
    const cab = ["SKU", "Imagem", "Descrição", "UM", "Referência", "Categoria", "Áreas de atuação", "Também conhecido por"];
    if (comLista) cab.push("Saldo (Lista Diária)", "Preço campanha (Lista Diária)");
    cab.push("Página no site");
    if (temParecidos) cab.push("Observação");
    const cImagem = cab.indexOf("Imagem");
    const cLink = cab.indexOf("Página no site");
    const links = itens.map((item) => linkDoProduto(item));
    const linhas = itens.map((item, i) => {
      const l = [item.sku, "", item.descricao, item.unidade, item.referencia, item.categoria === "-" ? "" : item.categoria, item.areas.join(", "), item.tags.join(", ")];
      if (comLista) {
        const v = window.ListaDiaria.obter(item.sku);
        l.push(v && v.saldo !== null && v.saldo !== undefined ? v.saldo : "", v && v.preco ? v.preco : "");
      }
      l.push(links[i].url);
      if (temParecidos) l.push(i >= E.estadoLista.nExatos ? "Parecido com a busca" : "");
      return l;
    });
    const ws = X.utils.aoa_to_sheet([cab, ...linhas]);
    // SKU e Referência como texto (o Excel não pode comer os zeros à esquerda); preço com 4 casas
    const ref = X.utils.decode_range(ws["!ref"]);
    let temFoto = false;
    for (let r = 1; r <= ref.e.r; r++) {
      for (const c of [0, cab.indexOf("Referência")]) {
        const cel = ws[X.utils.encode_cell({ r, c })];
        if (cel) { cel.t = "s"; cel.v = String(cel.v); cel.z = "@"; }
      }
      if (comLista) {
        const saldo = ws[X.utils.encode_cell({ r, c: cab.indexOf("Saldo (Lista Diária)") })];
        if (saldo && saldo.t === "n") saldo.z = "#,##0.##";
        const preco = ws[X.utils.encode_cell({ r, c: cab.indexOf("Preço campanha (Lista Diária)") })];
        if (preco && preco.t === "n") preco.z = '"R$" #,##0.0000';
      }
      // foto do site (=IMAGEM, clicável) e endereço da página como hiperlink
      celulasImagemELink(X, ws, r, cImagem, cLink, links[r - 1], "url");
      if (links[r - 1].imagem) temFoto = true;
    }
    ws["!cols"] = cab.map((c) => ({ wch: { SKU: 9, Imagem: LARGURA_COLUNA_IMAGEM, "Descrição": 62, "Referência": 20, Categoria: 24, "Áreas de atuação": 28, "Também conhecido por": 40, "Página no site": 60 }[c] || 18 }));
    // linhas mais altas só quando há foto para mostrar
    if (temFoto) ws["!rows"] = [{}, ...links.map((l) => (l.imagem ? { hpt: ALTURA_LINHA_IMAGEM } : {}))];
    ws["!autofilter"] = { ref: ws["!ref"] };
    const wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, ws, "Resultados");
    X.writeFile(wb, nomeArquivoExportacao());
    registrarBuscaAtual();
  } catch (erro) {
    console.error(erro);
    rotulo.textContent = "Não deu para exportar";
    setTimeout(() => (rotulo.textContent = textoOriginal), 2500);
    return;
  } finally {
    btnExportar.disabled = false;
  }
  rotulo.textContent = textoOriginal;
}

/** Liga os eventos e roda o que precisa na abertura da página (chamado por principal.js). */
export function iniciar() {
  btnExportar.addEventListener("click", exportarParaExcel);
}
