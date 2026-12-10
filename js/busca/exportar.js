/* Exportar o resultado da busca para Excel formatado (biblioteca carregada só quando alguém pede). */
import { carregarExcelComEstilos } from "../comum/excel.js";
import { montarPlanilha, agoraTexto } from "../comum/excel-estilos.js";
import { fmtNum } from "../comum/numeros.js";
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

// "Busca: "seringa" · Categoria: Luvas · 77 produtos · Exportado em 10/12/2026 às 12:05"
function textoInformacoes(n, comLista) {
  const termo = input.value.trim();
  const partes = [];
  if (termo) partes.push(`Busca: "${termo}"`);
  if (E.categoriaAtual) partes.push(`Categoria: ${E.categoriaAtual}`);
  if (E.areaAtual) partes.push(`Área: ${E.areaAtual}`);
  partes.push(`${fmtNum.format(n)} ${n === 1 ? "produto" : "produtos"}`);
  if (comLista) partes.push("saldo e preço da Lista Diária (consultivos)");
  partes.push(`Exportado em ${agoraTexto()}`);
  return partes.join("  ·  ");
}

async function exportarParaExcel() {
  if (!E.estadoLista || !E.estadoLista.itens.length) return;
  const rotulo = btnExportar.lastChild;
  const textoOriginal = rotulo.textContent;
  btnExportar.disabled = true;
  rotulo.textContent = "Gerando...";
  try {
    const X = await carregarExcelComEstilos();
    const itens = itensNaOrdem(E.estadoLista);
    // foto e endereço exato do site para todos os itens (a tela só pede os da página visível);
    // sem internet ou sem sincronização, segue com o link montado pela descrição e sem foto
    rotulo.textContent = "Buscando fotos...";
    await garantirLinks(itens).catch((erro) => console.warn("Links do site indisponíveis:", erro));
    rotulo.textContent = "Gerando...";
    const comLista = window.ListaDiaria && window.ListaDiaria.ativa();
    const temParecidos = E.estadoLista.itens.length > E.estadoLista.nExatos;
    const colunas = [
      { titulo: "SKU", tipo: "curto", largura: 9, texto: true },
      { titulo: "Imagem", tipo: "imagem", largura: LARGURA_COLUNA_IMAGEM },
      { titulo: "Descrição", tipo: "texto", largura: 50 },
      { titulo: "UM", tipo: "centro", largura: 8 },
      { titulo: "Referência", tipo: "curto", largura: 16, texto: true },
      { titulo: "Categoria", tipo: "texto", largura: 22 },
      { titulo: "Áreas de atuação", tipo: "texto", largura: 22 },
      { titulo: "Também conhecido por", tipo: "texto", largura: 32 },
    ];
    if (comLista) {
      colunas.push(
        { titulo: "Saldo (Lista Diária)", tipo: "numero", largura: 12, numFmt: "#,##0.###" },
        { titulo: "Preço campanha (Lista Diária)", tipo: "numero", largura: 15, numFmt: '"R$" #,##0.0000' },
      );
    }
    colunas.push({ titulo: "Página no site", tipo: "link", largura: 15 });
    if (temParecidos) colunas.push({ titulo: "Observação", tipo: "texto", largura: 18 });
    const cImagem = colunas.findIndex((c) => c.titulo === "Imagem");
    const cLink = colunas.findIndex((c) => c.titulo === "Página no site");
    const links = itens.map((item) => linkDoProduto(item));
    const linhas = itens.map((item, i) => {
      const l = [item.sku, "", item.descricao, item.unidade, item.referencia, item.categoria === "-" ? "" : item.categoria, item.areas.join(", "), item.tags.join(", ")];
      if (comLista) {
        const v = window.ListaDiaria.obter(item.sku);
        l.push(v && v.saldo !== null && v.saldo !== undefined ? v.saldo : "", v && v.preco ? v.preco : "");
      }
      l.push(""); // link: preenchido abaixo
      if (temParecidos) l.push(i >= E.estadoLista.nExatos ? "Parecido com a busca" : "");
      return l;
    });
    const { ws, primeiraLinha } = montarPlanilha(X, {
      titulo: E.estadoLista.modo === "explorar" ? "Catálogo completo · CBS" : "Produtos · CBS",
      info: textoInformacoes(itens.length, comLista),
      colunas,
      linhas,
      filtro: true,
      // linhas com foto mais altas, para a miniatura aparecer
      alturaLinha: (i) => (links[i].imagem ? { hpt: ALTURA_LINHA_IMAGEM } : {}),
    });
    // foto do site (=IMAGEM, clicável) e "Ver no site" com o endereço da página
    links.forEach((link, i) => celulasImagemELink(X, ws, primeiraLinha + i, cImagem, cLink, link));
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
