/* ==========================================================================
   Leitor/gerador de Excel (SheetJS, em vendor/): carregado só quando alguém precisa
   (exportar a busca, baixar a cotação, ler a Lista Diária).
   - carregarSheetJs: SheetJS 0.18.5 (window.XLSX), usado para LER planilhas.
   - carregarExcelComEstilos: xlsx-js-style 1.2.0 (a mesma base 0.18.5, que também grava
     cores, negrito e bordas), usado para GERAR as planilhas formatadas. Fica isolado:
     não troca o window.XLSX de quem lê.
   ========================================================================== */
const URL_SHEETJS = new URL("../../vendor/xlsx.full.min.js", import.meta.url).href;
let carregando = null;

/** Garante window.XLSX. mensagemErro = texto mostrado se o arquivo não carregar (sem internet). */
export function carregarSheetJs(mensagemErro = "Não conseguimos carregar o gerador de Excel. Verifique a conexão.") {
  if (window.XLSX) return Promise.resolve();
  if (!carregando) {
    carregando = new Promise((resolver, rejeitar) => {
      const s = document.createElement("script");
      s.src = URL_SHEETJS;
      s.onload = () => resolver();
      s.onerror = () => {
        carregando = null;
        s.remove();
        rejeitar(new Error(mensagemErro));
      };
      document.head.appendChild(s);
    });
  }
  return carregando;
}

const URL_ESTILOS = new URL("../../vendor/xlsx-js-style.min.js", import.meta.url).href;
let carregandoEstilos = null;

/** Devolve a biblioteca que grava Excel formatado (mesma API do XLSX, com a propriedade s nas células). */
export function carregarExcelComEstilos(mensagemErro = "Não conseguimos carregar o gerador de Excel. Verifique a conexão.") {
  if (!carregandoEstilos) {
    carregandoEstilos = new Promise((resolver, rejeitar) => {
      const anterior = window.XLSX; // o arquivo declara "var XLSX": guardamos o leitor para devolver depois
      const s = document.createElement("script");
      s.src = URL_ESTILOS;
      s.onload = () => {
        const lib = window.XLSX;
        window.XLSX = anterior;
        s.remove();
        if (lib && lib.style_version) resolver(lib);
        else {
          carregandoEstilos = null;
          rejeitar(new Error(mensagemErro));
        }
      };
      s.onerror = () => {
        window.XLSX = anterior;
        carregandoEstilos = null;
        s.remove();
        rejeitar(new Error(mensagemErro));
      };
      document.head.appendChild(s);
    });
  }
  return carregandoEstilos;
}
