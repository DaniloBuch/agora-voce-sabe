/* ==========================================================================
   Visual das planilhas exportadas (busca e cotação), nas cores da CBS:
   título, linha de informações, cabeçalho roxo, bordas finas, linhas zebradas,
   números alinhados à direita, link azul sublinhado e linha de total.
   Usa a biblioteca de carregarExcelComEstilos() (js/comum/excel.js).
   ========================================================================== */

export const COR = {
  roxo: "312783",
  roxoClaro: "F1F0F9", // zebra e fundo do total
  borda: "D9D9E3",
  texto: "1F2328",
  suave: "5A7180",
  link: "0563C1",
};

const FONTE = "Calibri";
const linha = (cor = COR.borda, estilo = "thin") => ({ style: estilo, color: { rgb: cor } });
const BORDAS = { top: linha(), bottom: linha(), left: linha(), right: linha() };

/** Tipos de coluna: como cada uma é alinhada e formatada. */
const TIPOS = {
  texto: { alignment: { vertical: "center", wrapText: true } },
  curto: { alignment: { vertical: "center" } }, // códigos, UM, categoria: sem quebrar
  centro: { alignment: { vertical: "center", horizontal: "center" } },
  numero: { alignment: { vertical: "center", horizontal: "right" } },
  imagem: { alignment: { vertical: "center", horizontal: "center" } },
  link: { alignment: { vertical: "center" }, font: { color: { rgb: COR.link }, underline: true } },
};

function estiloCelula(tipo, { zebra = false, numFmt } = {}) {
  const base = TIPOS[tipo] || TIPOS.texto;
  const s = {
    font: { name: FONTE, sz: 10, color: { rgb: COR.texto }, ...(base.font || {}) },
    alignment: { ...base.alignment },
    border: BORDAS,
  };
  if (zebra) s.fill = { patternType: "solid", fgColor: { rgb: COR.roxoClaro } };
  if (numFmt) s.numFmt = numFmt;
  return s;
}

const ESTILO_CABECALHO = {
  font: { name: FONTE, sz: 10, bold: true, color: { rgb: "FFFFFF" } },
  fill: { patternType: "solid", fgColor: { rgb: COR.roxo } },
  alignment: { vertical: "center", wrapText: true },
  border: { top: linha(COR.roxo), bottom: linha(COR.roxo), left: linha("FFFFFF"), right: linha("FFFFFF") },
};

/**
 * Monta a planilha formatada.
 *   X: biblioteca com estilos; titulo: texto grande no topo; info: linha cinza logo abaixo;
 *   colunas: [{ titulo, tipo, largura, numFmt, texto (forçar texto, p/ códigos com zeros) }];
 *   linhas: matriz de valores (uma por item); total: { rotulo, valores: { indiceColuna: valor } } opcional.
 * Devolve { ws, linhaCabecalho, primeiraLinha } (índices a partir de 0) para quem quiser mexer depois.
 */
export function montarPlanilha(X, { titulo, info, colunas, linhas, total = null, filtro = false, alturaLinha = null }) {
  const nCol = colunas.length;
  const linhaCabecalho = 3; // 0 título, 1 info, 2 em branco
  const primeiraLinha = linhaCabecalho + 1;
  const vazio = () => Array(nCol).fill("");
  const aoa = [
    [titulo, ...Array(nCol - 1).fill("")],
    [info, ...Array(nCol - 1).fill("")],
    vazio(),
    colunas.map((c) => c.titulo),
    ...linhas,
  ];
  if (total) {
    const l = vazio();
    Object.entries(total.valores).forEach(([c, v]) => (l[c] = v));
    aoa.push(l);
  }
  const ws = X.utils.aoa_to_sheet(aoa);
  const ref = (r, c) => X.utils.encode_cell({ r, c });

  // título e informações (mescladas na largura da tabela)
  ws[ref(0, 0)].s = { font: { name: FONTE, sz: 16, bold: true, color: { rgb: COR.roxo } }, alignment: { vertical: "center" } };
  ws[ref(1, 0)].s = { font: { name: FONTE, sz: 10, color: { rgb: COR.suave } }, alignment: { vertical: "center" } };
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: nCol - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: nCol - 1 } },
  ];

  // cabeçalho
  colunas.forEach((col, c) => {
    const cel = ws[ref(linhaCabecalho, c)];
    cel.s = { ...ESTILO_CABECALHO, alignment: { ...ESTILO_CABECALHO.alignment, horizontal: col.tipo === "numero" ? "right" : col.tipo === "centro" || col.tipo === "imagem" ? "center" : "left" } };
  });

  // dados: bordas, zebra, alinhamento e formato de número
  for (let i = 0; i < linhas.length; i++) {
    const r = primeiraLinha + i;
    colunas.forEach((col, c) => {
      const k = ref(r, c);
      const cel = ws[k] || (ws[k] = { t: "s", v: "" });
      if (col.texto && cel.v !== undefined && cel.v !== "") {
        cel.t = "s";
        cel.v = String(cel.v);
      }
      if (cel.v === "" && !cel.f) cel.t = "s";
      cel.s = estiloCelula(col.tipo, { zebra: i % 2 === 1, numFmt: cel.t === "n" ? col.numFmt : col.texto ? "@" : undefined });
    });
  }

  // total: rótulo à direita e valores em negrito, com linha roxa em cima
  if (total) {
    const r = primeiraLinha + linhas.length;
    const topo = { top: linha(COR.roxo, "medium"), bottom: linha(COR.roxo, "medium") };
    colunas.forEach((col, c) => {
      const k = ref(r, c);
      const cel = ws[k] || (ws[k] = { t: "s", v: "" });
      cel.s = {
        font: { name: FONTE, sz: 11, bold: true, color: { rgb: COR.roxo } },
        fill: { patternType: "solid", fgColor: { rgb: COR.roxoClaro } },
        alignment: { vertical: "center", horizontal: col.tipo === "numero" || c === total.colunaRotulo ? "right" : "left" },
        border: topo,
        ...(cel.t === "n" && col.numFmt ? { numFmt: col.numFmt } : {}),
      };
    });
  }

  ws["!cols"] = colunas.map((c) => ({ wch: c.largura || 14 }));
  const alturas = [{ hpt: 26 }, { hpt: 16 }, { hpt: 8 }, { hpt: 30 }];
  for (let i = 0; i < linhas.length; i++) alturas.push(alturaLinha ? alturaLinha(i) : {});
  if (total) alturas.push({ hpt: 22 });
  ws["!rows"] = alturas;
  if (filtro) ws["!autofilter"] = { ref: X.utils.encode_range({ s: { r: linhaCabecalho, c: 0 }, e: { r: primeiraLinha + linhas.length - 1, c: nCol - 1 } }) };
  ws["!margins"] = { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 };
  return { ws, linhaCabecalho, primeiraLinha };
}

/** "10/12/2026 às 12:05" (horário de Brasília) para a linha de informações. */
export function agoraTexto() {
  const d = new Date();
  const data = d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const hora = d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  return `${data} às ${hora}`;
}
