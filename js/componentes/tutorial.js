/* ==========================================================================
   Tutorial animado (busca, cotação e novidades).

   - Botão "Tutorial" no cabeçalho (js/componentes/cabecalho.js) abre o tutorial.
   - Primeira visita neste navegador: aparece o "Novo por aqui? Comece por aqui".
     Depois de ver (ou dispensar) não volta mais; fica guardado em localStorage.
   - Cada capítulo é uma MINIATURA do site (HTML de mentira, desenhado aqui) com
     um cursor falso que se move, clica e digita. Nada mexe na busca, na cotação
     nem na Lista Diária de verdade da pessoa.
   - Com "reduzir movimento" ligado no sistema, o cursor pula direto e o texto
     aparece de uma vez; as pausas para leitura continuam.

   Uso: <script src="js/componentes/tutorial.js" defer></script> (script comum).
   Para abrir por código: window.CBS_TUTORIAL.abrir(capitulo?)
   ========================================================================== */
(function () {
  "use strict";

  const CHAVE_VISTO = "cbs_tutorial_visto";
  const LARG = 600; // tamanho "lógico" da miniatura; a tela real é escalada para caber
  const ALT = 380;

  const reduzir = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lerVisto = () => { try { return localStorage.getItem(CHAVE_VISTO) === "1"; } catch (_) { return true; } };
  const marcarVisto = () => { try { localStorage.setItem(CHAVE_VISTO, "1"); } catch (_) {} };

  // raiz do site (este arquivo fica em js/componentes/)
  const script = document.currentScript;
  const raiz = script ? new URL("../../", script.src).href : "./";

  /* ---------- ícones (mesmo traço do resto do site) ---------- */
  const svg = (tam, corpo, classe = "icone") =>
    `<svg class="${classe}" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corpo}</svg>`;
  const I = {
    busca: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    menu: '<path d="M4 12h16"/><path d="M4 18h16"/><path d="M4 6h16"/>',
    cotacao: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    mais: '<path d="M11 12H3"/><path d="M16 6H3"/><path d="M16 18H3"/><path d="M18 9v6"/><path d="M21 12h-6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    copiar: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    baixar: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
    atualizar: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    fechar: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    arquivo: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M8 13h2"/><path d="M14 13h2"/><path d="M8 17h2"/><path d="M14 17h2"/>',
    pasta: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    pausa: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
    tocar: '<polygon points="6 3 20 12 6 21 6 3"/>',
    repetir: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    voltar: '<path d="m15 18-6-6 6-6"/>',
    avancar: '<path d="m9 18 6-6-6-6"/>',
    chapeu: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const reais = (n) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  // data de hoje no nome do arquivo da Lista Diária (fica mais real)
  const hoje = new Date();
  const dd = (n) => String(n).padStart(2, "0");
  const ontem = new Date(hoje.getTime() - 864e5);
  const nomeLista = (d) => `Lista-Diaria-${dd(d.getDate())}-${dd(d.getMonth() + 1)}-${d.getFullYear()}.xlsx`;
  const dataCurta = `${dd(hoje.getDate())}/${dd(hoje.getMonth() + 1)}`;

  /* ---------- peças da miniatura ---------- */

  function topo({ categorias = true, contador = 0 } = {}) {
    return `<div class="m-topo">
      ${categorias ? `<span class="m-btn m-btn--cat" data-id="categorias">${svg(12, I.menu)}Categorias</span>` : ""}
      <span class="m-marca"><img src="${raiz}design-system/assets/brand/simbolo-s-roxo-quadrado-laranja.svg" alt="" width="18" height="18" /><span>Agora Você Sabe</span></span>
      <span class="m-esp"></span>
      <span class="m-btn" data-id="btnCotacao">${svg(12, I.cotacao)}Cotação<span class="m-contador" data-id="contador"${contador ? "" : " hidden"}>${contador}</span></span>
    </div>`;
  }

  function campo(id, placeholder, classe = "") {
    return `<div class="m-campo ${classe}" data-id="${id}">${svg(13, I.busca)}<span class="m-campo__texto" data-texto></span><span class="m-campo__caret" aria-hidden="true"></span><span class="m-campo__ph">${esc(placeholder)}</span></div>`;
  }

  function hero(titulo, extra = "") {
    return `<div class="m-hero"><p class="m-eyebrow">Agora você sabe</p><p class="m-h1">${esc(titulo)}</p>${extra}</div>`;
  }

  /** colunas: lista de "cot" | "sku" | "desc" | "ref" | "saldo" | "preco" */
  const CAB = { cot: "", sku: "SKU", desc: "Descrição do produto", ref: "Ref.", saldo: "Saldo", preco: "Preço camp." };
  function tabela(colunas, linhas, id = "linhas") {
    return `<table class="m-tab"><thead><tr>${colunas.map((c) => `<th class="m-c-${c}">${c === "cot" ? svg(11, I.mais) : CAB[c]}</th>`).join("")}</tr></thead>
      <tbody data-id="${id}">${linhas.map((l, i) => linha(colunas, l, i)).join("")}</tbody></table>`;
  }
  function linha(colunas, l, i) {
    const cel = {
      cot: () => `<td class="m-c-cot"><span class="m-mais" data-id="mais${i}">+</span></td>`,
      sku: () => `<td class="m-c-sku">${esc(l.sku)}</td>`,
      desc: () =>
        `<td class="m-c-desc"><span>${esc(l.desc)}</span>` +
        (l.tags ? `<span class="m-apelidos" data-id="apelidos${i}">${svg(10, I.tag)}${esc(l.tags)}</span>` : "") +
        (l.sugerir ? `<span class="m-sugerir" data-id="sugerir${i}">+ Sugerir ${esc(l.sugerir)}</span>` : "") +
        `</td>`,
      ref: () => `<td class="m-c-ref">${esc(l.ref || "")}</td>`,
      saldo: () => `<td class="m-c-saldo" data-id="saldo${i}"><span class="m-vazio">—</span></td>`,
      preco: () => `<td class="m-c-preco" data-id="preco${i}"><span class="m-vazio">—</span></td>`,
    };
    return `<tr class="m-linha" style="--i:${i}">${colunas.map((c) => cel[c]()).join("")}</tr>`;
  }

  /* ---------- os capítulos ---------- */

  const JELCO = [
    { sku: "000187", desc: "CATETER PERIFERICO ANGIOCATH 16G 1.88 BD", ref: "38833014", tags: "JELCO, ABOCATH, GELCO" },
    { sku: "000191", desc: "CATETER PERIFERICO ANGIOCATH 18G 1.88 BD", ref: "38833214", tags: "JELCO, ABOCATH, GELCO" },
    { sku: "000195", desc: "CATETER PERIFERICO ANGIOCATH 20G 1.16 BD", ref: "38833314", tags: "JELCO, ABOCATH, GELCO" },
    { sku: "000198", desc: "CATETER PERIFERICO ANGIOCATH 22G 1.00 BD", ref: "38833514", tags: "JELCO, ABOCATH, GELCO" },
  ];
  const LUVAS = [
    { sku: "009157", desc: "LUVA NITRILICA POWDER FREE AZUL M SUPERMAX C/100", ref: "283120", tags: "SEM PO" },
    { sku: "015458", desc: "LUVA ANTIDERRAPANTE FORRADA AMARELA M MUCAMBO 230", ref: "PA22564-7" },
    { sku: "000590", desc: "LUVA ANTIDERRAPANTE FORRADA VERDE M MUCAMBO 250", ref: "PA22850-7" },
  ];
  const CATETERES = [
    { sku: "000187", desc: "CATETER PERIFERICO ANGIOCATH 16G 1.88 BD", ref: "38833014", tags: "JELCO, ABOCATH, GELCO" },
    { sku: "000214", desc: "CATETER PERIFERICO INSYTE 14G 1.75 BD", ref: "38832214", tags: "JELCO, ABOCATH, INTROCAN" },
    { sku: "011533", desc: "AGULHA HUBER P/CAT T IMPL POWERLOC MAX 20GX25MM BARD", ref: "0142010", tags: "PORT A CATH, PORTOCATH" },
  ];

  const CAPITULOS = [
    {
      titulo: "Buscar no catálogo",
      resumo: "Código, nome técnico ou apelido",
      endereco: "Busca de produtos",
      passos: 5,
      tela: () => `<div class="m-pagina">
        ${topo()}
        ${hero("Busca inteligente de produtos", campo("busca", "Busque por SKU, descrição, referência ou apelido...") + `<span class="m-filtro" data-id="filtro" hidden>Categoria: <strong>Cateteres</strong>${svg(10, I.fechar)}</span>`)}
        <div class="m-res" data-id="res" hidden><p class="m-res__info" data-id="info"></p><div data-id="tabela"></div></div>
        <div class="m-gaveta-fundo" data-id="gavetaFundo"></div>
        <aside class="m-gaveta" data-id="gaveta">
          <p class="m-gaveta__tit">Categorias</p>
          <ul>
            <li>Agulhas e Seringas <span>212</span></li>
            <li data-id="catCateteres">Cateteres <span>96</span></li>
            <li>Coleta e Laboratório <span>220</span></li>
            <li>Luvas <span>64</span></li>
            <li>Sondas <span>236</span></li>
          </ul>
        </aside>
      </div>`,
      async roteiro(t) {
        const mostrarRes = (info, linhas) => {
          t.$("tabela").innerHTML = tabela(["sku", "desc", "ref"], linhas);
          t.$("info").innerHTML = info;
          t.$("res").hidden = false;
        };
        await t.legenda("Digite o que você procura: <strong>código (SKU)</strong>, nome técnico, referência do fornecedor ou o <strong>apelido comercial</strong>.");
        await t.clicar("busca");
        await t.digitar("busca", "jelco");
        mostrarRes("<strong>4</strong> produtos para <strong>jelco</strong>", JELCO);
        await t.esperar(900);

        await t.legenda("“Jelco” não está na descrição, mas está nas <strong>tags</strong> (apelidos comerciais): por isso o Angiocath aparece.");
        await t.mover("apelidos2");
        t.destacar("apelidos2");
        await t.esperar(2600);

        await t.legenda("Use <code>-palavra</code> para <strong>tirar</strong> resultados e <code>\"aspas\"</code> para um trecho exato. Ex.: <code>luva -latex</code>.");
        await t.apagar("busca");
        await t.digitar("busca", "luva -latex");
        mostrarRes("<strong>3</strong> produtos para <strong>luva -latex</strong> (sem os de látex)", LUVAS);
        await t.esperar(2400);

        await t.legenda("Prefere navegar? Abra <strong>Categorias</strong> e escolha uma.");
        await t.clicar("categorias");
        t.$("gaveta").classList.add("is-aberta");
        t.$("gavetaFundo").classList.add("is-aberta");
        await t.esperar(500);
        await t.clicar("catCateteres");
        t.$("gaveta").classList.remove("is-aberta");
        t.$("gavetaFundo").classList.remove("is-aberta");
        t.limparCampo("busca");
        t.$("filtro").hidden = false;
        mostrarRes("<strong>96</strong> produtos em <strong>Cateteres</strong>", CATETERES);
        await t.esperar(1600);

        await t.legenda("Para tirar o filtro, clique no <strong>✕</strong>. Dica: a tecla <kbd>/</kbd> leva direto para a busca e <kbd>Esc</kbd> limpa.");
        await t.mover("filtro", { dx: 0.92 });
        t.destacar("filtro");
        await t.esperar(2600);
      },
    },

    {
      titulo: "Lista Diária: preço e saldo",
      resumo: "Carregue a planilha do dia",
      endereco: "Busca de produtos",
      passos: 4,
      tela: () => `<div class="m-pagina">
        ${topo()}
        ${hero(
          "Busca inteligente de produtos",
          `<div class="m-campo m-campo--cheio">${svg(13, I.busca)}<span class="m-campo__texto">angiocath</span></div>
          <div class="m-lista">
            <span class="m-btn m-btn--lista" data-id="btnLista">${svg(12, I.upload)}<span data-id="btnListaRotulo">Carregar Lista Diária</span></span>
            <span class="m-status" data-id="status"><i></i><span data-id="statusTexto">Sem Lista Diária carregada</span></span>
            <span class="m-ajuda" data-id="ajuda">?</span>
            <span class="m-dica" data-id="dica" hidden><strong>Valores meramente consultivos.</strong> Para exatidão, consulte o Protheus (TOTVS). A lista fica só neste navegador e expira em 24 horas.</span>
          </div>`
        )}
        <div class="m-res"><p class="m-res__info"><strong>3</strong> produtos para <strong>angiocath</strong></p>
          ${tabela(["sku", "desc", "saldo", "preco"], [
            { sku: "000191", desc: "CATETER PERIFERICO ANGIOCATH 18G 1.88 BD" },
            { sku: "000195", desc: "CATETER PERIFERICO ANGIOCATH 20G 1.16 BD" },
            { sku: "000198", desc: "CATETER PERIFERICO ANGIOCATH 22G 1.00 BD" },
          ])}
        </div>
        <div class="m-janela-arq" data-id="seletor" hidden>
          <div class="m-janela-arq__topo">Abrir<span>${svg(10, I.fechar)}</span></div>
          <div class="m-janela-arq__corpo">
            <ul class="m-janela-arq__lado"><li>${svg(11, I.pasta)}Área de trabalho</li><li class="is-ativo">${svg(11, I.pasta)}Downloads</li><li>${svg(11, I.pasta)}Documentos</li></ul>
            <ul class="m-janela-arq__lista">
              <li data-id="arqHoje">${svg(12, I.arquivo)}${nomeLista(hoje)}</li>
              <li>${svg(12, I.arquivo)}${nomeLista(ontem)}</li>
              <li>${svg(12, I.arquivo)}Proposta-cliente.docx</li>
            </ul>
          </div>
          <div class="m-janela-arq__pe"><span>Nome: <b data-id="arqNome"></b></span><span class="m-botao m-botao--pri" data-id="abrir">Abrir</span><span class="m-botao">Cancelar</span></div>
        </div>
      </div>`,
      async roteiro(t) {
        await t.legenda("Todo dia a equipe comercial disponibiliza a <strong>Lista Diária</strong> (Excel ou CSV). Baixe a de hoje e clique em <strong>Carregar Lista Diária</strong>.");
        await t.clicar("btnLista");
        t.$("seletor").hidden = false;
        await t.esperar(700);

        await t.legenda("Escolha o arquivo de hoje e clique em <strong>Abrir</strong>.");
        await t.clicar("arqHoje");
        t.$("arqHoje").classList.add("is-sel");
        t.$("arqNome").textContent = nomeLista(hoje);
        await t.esperar(400);
        await t.clicar("abrir");
        t.$("seletor").hidden = true;
        t.$("btnListaRotulo").textContent = "Lendo...";
        await t.esperar(900);
        t.$("btnListaRotulo").textContent = "Trocar Lista Diária";
        t.$("status").classList.add("is-ok");
        t.$("statusTexto").innerHTML = `Lista Diária de <strong>${dataCurta}</strong> · 2.431 produtos`;
        await t.esperar(600);

        await t.legenda("Pronto: as colunas <strong>Saldo</strong> e <strong>Preço camp.</strong> aparecem na busca e na cotação.");
        const vals = [["1.240", 3.85], ["0", 3.85], ["860", 3.92]];
        for (let i = 0; i < vals.length; i++) {
          const [saldo, preco] = vals[i];
          t.$("saldo" + i).innerHTML = saldo === "0" ? `<span class="m-sem">Sem saldo</span>` : saldo;
          t.$("preco" + i).textContent = reais(preco);
          t.$("saldo" + i).classList.add("m-aparece");
          t.$("preco" + i).classList.add("m-aparece");
          await t.esperar(260);
        }
        await t.mover("saldo1");
        t.destacar("saldo1");
        await t.esperar(2400);

        await t.legenda("Os valores são <strong>consultivos</strong>: confira no Protheus. A lista fica <strong>só neste navegador</strong> e some em 24 horas; amanhã é só carregar a nova.");
        await t.clicar("ajuda");
        t.$("dica").hidden = false;
        await t.esperar(3400);
      },
    },

    {
      titulo: "Montar a cotação",
      resumo: "Separe, ajuste e copie",
      endereco: "Busca de produtos",
      passos: 6,
      tela: () => `<div class="m-pagina">
        ${topo()}
        ${hero("Busca inteligente de produtos", `<div class="m-campo m-campo--cheio">${svg(13, I.busca)}<span class="m-campo__texto">sonda uretral</span></div>`)}
        <div class="m-res"><p class="m-res__info"><strong>3</strong> produtos para <strong>sonda uretral</strong></p>
          ${tabela(["cot", "sku", "desc", "saldo", "preco"], [
            { sku: "000437", desc: "SONDA URETRAL N 04 CPL" },
            { sku: "000439", desc: "SONDA URETRAL N 06 CPL (50)" },
            { sku: "005952", desc: "SONDA URETRAL N 04 MARK MED (10)" },
          ])}
        </div>
        <div class="m-toast" data-id="toast" hidden></div>
      </div>`,
      async roteiro(t) {
        // a Lista Diária do capítulo anterior "já está carregada" aqui
        [["120", 4.79], ["85", 5.12], ["0", 6.4]].forEach(([s, p], i) => {
          t.$("saldo" + i).innerHTML = s === "0" ? `<span class="m-sem">Sem saldo</span>` : s;
          t.$("preco" + i).textContent = reais(p);
        });
        await t.legenda("Na busca, clique no <strong>+</strong> para colocar o produto na cotação.");
        for (const i of [0, 1]) {
          await t.clicar("mais" + i);
          t.$("mais" + i).classList.add("is-sel");
          t.$("mais" + i).textContent = "✓";
          const c = t.$("contador");
          c.hidden = false;
          c.textContent = String(i + 1);
          c.classList.remove("m-pula");
          void c.offsetWidth;
          c.classList.add("m-pula");
          t.toast("Adicionado à cotação");
          await t.esperar(700);
        }

        await t.legenda("O número no botão <strong>Cotação</strong> mostra quantos itens você separou. Clique para abrir a cotação.");
        await t.clicar("btnCotacao");
        await t.trocarTela(
          `<div class="m-pagina">
            ${topo({ categorias: false, contador: 2 })}
            <div class="m-hero m-hero--curto"><p class="m-h1">Cotação</p></div>
            <div class="m-cot-busca"><span class="m-rotulo">Adicionar produto</span>${campo("mini", "Código, descrição, referência ou apelido...", "m-campo--sm")}
              <ul class="m-sugs" data-id="sugs" hidden><li data-id="sug0"><b>000133</b> SCALP 21G ASEPTO BD</li><li><b>012926</b> SCALP 21G LUERLOCK POLYBAG 001</li></ul>
            </div>
            <div class="m-barra">
              <span class="m-botao m-botao--pri" data-id="copiar">${svg(12, I.copiar)}Copiar tabela</span>
              <span class="m-botao">${svg(12, I.baixar)}Baixar Excel</span>
              <span class="m-esp"></span>
              <span class="m-botao" data-id="precos">${svg(12, I.atualizar)}Preços da Lista Diária</span>
            </div>
            <table class="m-tab m-tab--cot"><thead><tr><th>SKU</th><th>Descrição</th><th>Qtd.</th><th>Valor unit.</th><th>Total</th></tr></thead>
              <tbody data-id="itens">
                ${itemCot(0, "000437", "SONDA URETRAL N 04 CPL")}
                ${itemCot(1, "000439", "SONDA URETRAL N 06 CPL (50)")}
              </tbody>
              <tfoot><tr><td colspan="4">Total da cotação</td><td data-id="soma">${reais(0)}</td></tr></tfoot>
            </table>
            <div class="m-toast" data-id="toast" hidden></div>
          </div>`,
          "Cotação"
        );

        await t.legenda("Ajuste a <strong>quantidade</strong> de cada item.");
        await t.clicar("qtd0");
        t.$("qtd0").classList.add("m-focado");
        await t.esperar(200);
        t.$("qtd0").textContent = "";
        await t.digitarEm(t.$("qtd0"), "10");
        t.$("qtd0").classList.remove("m-focado");
        await t.esperar(500);

        await t.legenda("Faltou algo? Use <strong>Adicionar produto</strong> aqui mesmo, sem voltar para a busca.");
        await t.clicar("mini");
        await t.digitar("mini", "scalp 21");
        t.$("sugs").hidden = false;
        await t.esperar(500);
        await t.clicar("sug0");
        t.$("sugs").hidden = true;
        t.limparCampo("mini");
        t.$("itens").insertAdjacentHTML("beforeend", itemCot(2, "000133", "SCALP 21G ASEPTO BD", true));
        t.$("contador").textContent = "3";
        t.toast("Adicionado à cotação");
        await t.esperar(900);

        await t.legenda("Com a Lista Diária carregada, <strong>Preços da Lista Diária</strong> preenche o valor unitário de uma vez.");
        await t.clicar("precos");
        const precos = [4.79, 5.12, 0.62];
        let soma = 0;
        for (let i = 0; i < precos.length; i++) {
          const q = Number(t.$("qtd" + i).textContent) || 1;
          t.$("val" + i).textContent = reais(precos[i]);
          t.$("tot" + i).textContent = reais(q * precos[i]);
          t.$("val" + i).classList.add("m-aparece");
          soma += q * precos[i];
          await t.esperar(220);
        }
        t.$("soma").textContent = reais(soma);
        t.destacar("soma");
        await t.esperar(1600);

        await t.legenda("Agora é só <strong>copiar a tabela</strong> e colar no papel timbrado (Word ou e-mail), ou baixar em Excel.");
        await t.clicar("copiar");
        t.toast("Tabela copiada! Cole no Word ou no e-mail.");
        await t.esperar(2200);

        await t.legenda("A cotação fica guardada <strong>neste navegador</strong> até você clicar em Limpar cotação.");
        await t.esperar(2800);
      },
    },

    {
      titulo: "Sugerir tags (jargões)",
      resumo: "Ensine os apelidos do dia a dia",
      endereco: "Busca de produtos",
      passos: 5,
      tela: () => `<div class="m-pagina">
        ${topo()}
        ${hero("Busca inteligente de produtos", campo("busca", "Busque por SKU, descrição, referência ou apelido..."))}
        <div class="m-res" data-id="res" hidden><p class="m-res__info" data-id="info"></p><div data-id="tabela"></div></div>
        <div class="m-dialogo-fundo" data-id="dlgFundo" hidden></div>
        <div class="m-dialogo" data-id="dlg" hidden>
          <p class="m-dialogo__tit">Sugerir tags</p>
          <p class="m-dialogo__prod"><span class="m-sku">015458</span> LUVA ANTIDERRAPANTE FORRADA AMARELA M MUCAMBO 230</p>
          <p class="m-dialogo__dica">Sua sugestão vai para a revisão do administrador antes de aparecer na busca.</p>
          <span class="m-rotulo">Tags: outros nomes do produto</span>
          <div class="m-campo m-campo--form" data-id="tags"><span class="m-campo__texto" data-texto></span><span class="m-campo__caret" aria-hidden="true"></span><span class="m-campo__ph">Separadas por vírgula. Ex.: espátula, pau de laranjeira</span></div>
          <div class="m-palpites"><span>Palpites (produtos parecidos), clique para usar:</span><span class="m-palpite" data-id="palpite0">LUVA DE LIMPEZA</span><span class="m-palpite">BORRACHA</span></div>
          <div class="m-dialogo__botoes"><span class="m-botao">Cancelar</span><span class="m-botao m-botao--pri" data-id="enviar">Enviar sugestão</span></div>
        </div>
      </div>`,
      async roteiro(t) {
        await t.legenda("O cliente pediu “<strong>luva de faxina</strong>” e a busca não achou? Talvez falte esse apelido no produto.");
        await t.clicar("busca");
        await t.digitar("busca", "luva de faxina");
        t.$("info").innerHTML = `Nenhum produto encontrado para <strong>luva de faxina</strong>`;
        t.$("tabela").innerHTML = "";
        t.$("res").hidden = false;
        await t.esperar(1800);

        await t.legenda("Ache o produto pelo nome técnico e clique em <strong>+ Sugerir</strong>, logo abaixo da descrição. Todo produto tem esse botão.");
        await t.apagar("busca");
        await t.digitar("busca", "luva antiderrapante");
        t.$("info").innerHTML = `<strong>2</strong> produtos para <strong>luva antiderrapante</strong>`;
        t.$("tabela").innerHTML = tabela(["sku", "desc", "ref"], [
          { sku: "015458", desc: "LUVA ANTIDERRAPANTE FORRADA AMARELA M MUCAMBO 230", ref: "PA22564-7", sugerir: "tags" },
          { sku: "000590", desc: "LUVA ANTIDERRAPANTE FORRADA VERDE M MUCAMBO 250", ref: "PA22850-7", sugerir: "tags" },
        ]);
        await t.esperar(700);
        await t.clicar("sugerir0");
        t.$("dlgFundo").hidden = false;
        t.$("dlg").hidden = false;
        await t.esperar(500);

        await t.legenda("Escreva os <strong>jargões comerciais</strong> (os nomes que o cliente usa), separados por vírgula. Os palpites ajudam: é só clicar.");
        await t.clicar("tags");
        await t.digitar("tags", "LUVA DE FAXINA, ");
        await t.clicar("palpite0");
        t.$("palpite0").classList.add("is-sel");
        t.escrever("tags", "LUVA DE FAXINA, LUVA DE LIMPEZA");
        await t.esperar(900);

        await t.legenda("Envie. O administrador revisa e, aprovado, o apelido passa a valer na <strong>busca de todo mundo</strong>.");
        await t.clicar("enviar");
        t.$("dlg").hidden = true;
        t.$("dlgFundo").hidden = true;
        t.$("sugerir0").outerHTML = `<span class="m-sugerir-ok" data-id="ok">✓ Sugestão enviada para revisão</span>`;
        t.destacar("ok");
        await t.esperar(1800);

        await t.legenda("Mesmo produto que já tem apelidos ganha <strong>+ Sugerir tags</strong>. Quanto mais nomes do dia a dia, mais fácil achar!");
        await t.esperar(3000);
      },
    },
  ];

  function itemCot(i, sku, desc, novo = false) {
    return `<tr class="${novo ? "m-linha" : ""}"><td class="m-c-sku">${sku}</td><td class="m-c-desc"><span>${esc(desc)}</span></td>
      <td><span class="m-num" data-id="qtd${i}">1</span></td><td data-id="val${i}" class="m-c-preco"><span class="m-vazio">—</span></td><td data-id="tot${i}" class="m-c-preco"><span class="m-vazio">—</span></td></tr>`;
  }

  /* ---------- o motor: cursor, cliques, digitação, pausa e cancelamento ---------- */

  class Cancelado extends Error {}
  let dlg = null; // <dialog> do tutorial (criado na primeira vez)
  let el = {}; // pedaços do diálogo
  let capAtual = 0;
  let execucao = 0; // cada vez que um capítulo começa, sobe; quem ficou para trás para
  let pausado = false;
  let cursor = { x: LARG - 60, y: ALT - 40 };
  const concluidos = new Set();

  function escala() {
    const r = el.palco.getBoundingClientRect();
    return r.width / LARG || 1;
  }

  function ajustarEscala() {
    if (!el.moldura) return;
    const largura = el.moldura.clientWidth;
    const s = Math.min(1.25, largura / LARG);
    el.palco.style.transform = `scale(${s})`;
    el.moldura.style.height = `${ALT * s}px`;
  }

  function criarContexto(id) {
    const vivo = () => { if (id !== execucao || !dlg || !dlg.open) throw new Cancelado(); };
    const $ = (alvo) => {
      if (alvo instanceof Element) return alvo;
      const achado = el.tela.querySelector(`[data-id="${alvo}"]`);
      if (!achado) throw new Error(`tutorial: alvo "${alvo}" não existe`);
      return achado;
    };

    // espera em tempo de relógio (setTimeout, não requestAnimationFrame: há navegadores e janelas
    // embutidas que desenham a poucos quadros por segundo); parado enquanto pausado ou com a aba escondida
    const esperar = (ms) =>
      new Promise((ok, falha) => {
        let resta = ms;
        let ultimo = performance.now();
        const passo = () => {
          if (id !== execucao || !dlg || !dlg.open) return falha(new Cancelado());
          const agora = performance.now();
          if (!pausado && !document.hidden) resta -= agora - ultimo;
          ultimo = agora;
          if (resta <= 0) ok();
          else setTimeout(passo, Math.min(resta, 50));
        };
        setTimeout(passo, Math.min(ms, 50));
      });

    function ponto(alvo, dx = 0.5, dy = 0.5) {
      const r = $(alvo).getBoundingClientRect();
      const base = el.palco.getBoundingClientRect();
      const s = escala();
      return { x: (r.left - base.left + r.width * dx) / s, y: (r.top - base.top + r.height * dy) / s };
    }

    async function mover(alvo, { dx = 0.5, dy = 0.55 } = {}) {
      vivo();
      const p = ponto(alvo, dx, dy);
      const dist = Math.hypot(p.x - cursor.x, p.y - cursor.y);
      const dur = reduzir() ? 0 : Math.round(Math.min(950, 320 + dist * 1.3));
      el.cursor.style.transitionDuration = `${dur}ms`;
      el.cursor.style.transform = `translate(${p.x}px, ${p.y}px)`;
      cursor = p;
      await esperar(dur + 140);
    }

    async function clicar(alvo, opcoes) {
      const alvoEl = $(alvo);
      await mover(alvoEl, opcoes);
      el.cursor.classList.add("is-clicando");
      alvoEl.classList.add("m-pressionado");
      if (!reduzir()) {
        const onda = document.createElement("span");
        onda.className = "tut-onda";
        onda.style.left = `${cursor.x}px`;
        onda.style.top = `${cursor.y}px`;
        el.palco.appendChild(onda);
        setTimeout(() => onda.remove(), 650);
      }
      await esperar(170);
      el.cursor.classList.remove("is-clicando");
      alvoEl.classList.remove("m-pressionado");
      await esperar(160);
    }

    function textoDe(alvo) {
      const c = $(alvo);
      return c.querySelector("[data-texto]") || c;
    }

    async function digitarEm(destino, texto) {
      if (reduzir()) {
        destino.textContent += texto;
        await esperar(350);
        return;
      }
      for (let i = 0; i < texto.length; i++) {
        destino.textContent += texto[i];
        await esperar(texto[i] === " " ? 110 : 55 + ((i * 37) % 50)); // ritmo de gente, sem sorteio
      }
    }

    async function digitar(alvo, texto) {
      const c = $(alvo);
      c.classList.add("m-focado");
      await digitarEm(textoDe(c), texto);
      await esperar(250);
    }

    function escrever(alvo, texto) {
      textoDe(alvo).textContent = texto;
    }

    function limparCampo(alvo) {
      const c = $(alvo);
      textoDe(c).textContent = "";
      c.classList.remove("m-focado", "m-selecionado");
    }

    async function apagar(alvo) {
      const c = $(alvo);
      c.classList.add("m-selecionado"); // como Ctrl+A
      await esperar(450);
      textoDe(c).textContent = "";
      c.classList.remove("m-selecionado");
      c.classList.add("m-focado");
      await esperar(200);
    }

    let passo = 0;
    async function legenda(html) {
      vivo();
      passo += 1;
      const cap = CAPITULOS[capAtual];
      el.passo.textContent = `Passo ${Math.min(passo, cap.passos)} de ${cap.passos}`;
      el.legenda.innerHTML = html;
      el.legendaCaixa.classList.remove("m-aparece");
      void el.legendaCaixa.offsetWidth;
      el.legendaCaixa.classList.add("m-aparece");
      el.barra.style.width = `${(Math.min(passo, cap.passos) / cap.passos) * 100}%`;
      el.tela.querySelectorAll(".m-destaque").forEach((d) => d.classList.remove("m-destaque"));
      await esperar(reduzir() ? 900 : 700);
    }

    function destacar(alvo) {
      $(alvo).classList.add("m-destaque");
    }

    let toastTimer = 0;
    function toast(texto) {
      const t = el.tela.querySelector('[data-id="toast"]');
      if (!t) return;
      t.innerHTML = `${svg(12, I.check)}${esc(texto)}`;
      t.hidden = false;
      t.classList.remove("m-aparece");
      void t.offsetWidth;
      t.classList.add("m-aparece");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => (t.hidden = true), 1800);
    }

    async function trocarTela(html, endereco) {
      el.tela.classList.add("is-trocando");
      await esperar(reduzir() ? 0 : 220);
      el.tela.innerHTML = html;
      el.endereco.textContent = endereco;
      el.tela.classList.remove("is-trocando");
      await esperar(400);
    }

    return { $, esperar, mover, clicar, digitar, digitarEm, escrever, apagar, limparCampo, legenda, destacar, toast, trocarTela };
  }

  async function rodar(indice) {
    capAtual = Math.max(0, Math.min(CAPITULOS.length - 1, indice));
    const id = ++execucao;
    const cap = CAPITULOS[capAtual];
    pausado = false;
    atualizarControles("rodando");
    el.fim.hidden = true;
    el.tela.innerHTML = cap.tela();
    el.endereco.textContent = cap.endereco;
    el.capitulos.forEach((b, i) => {
      const ativo = i === capAtual;
      b.setAttribute("aria-selected", String(ativo));
      b.tabIndex = ativo ? 0 : -1;
    });
    el.capituloNome.textContent = `${capAtual + 1}. ${cap.titulo}`;
    el.barra.style.width = "0%";
    cursor = { x: LARG - 70, y: ALT - 50 };
    el.cursor.style.transitionDuration = "0ms";
    el.cursor.style.transform = `translate(${cursor.x}px, ${cursor.y}px)`;
    el.cursor.hidden = false;
    try {
      await cap.roteiro(criarContexto(id));
    } catch (erro) {
      if (erro instanceof Cancelado) return;
      throw erro;
    }
    if (id !== execucao) return;
    concluidos.add(capAtual);
    el.capitulos[capAtual].classList.add("is-feito");
    el.barra.style.width = "100%";
    atualizarControles("fim");
    if (capAtual === CAPITULOS.length - 1) {
      el.cursor.hidden = true;
      el.fim.hidden = false;
      el.legenda.innerHTML = "Você viu o principal. O tutorial fica sempre no botão <strong>Tutorial</strong>, no topo da página.";
    }
  }

  function atualizarControles(estado) {
    const ultimo = capAtual === CAPITULOS.length - 1;
    el.anterior.disabled = capAtual === 0;
    el.pausar.hidden = estado === "fim";
    el.repetir.hidden = estado !== "fim";
    el.pausar.innerHTML = pausado ? `${svg(14, I.tocar)}Continuar` : `${svg(14, I.pausa)}Pausar`;
    el.pausar.setAttribute("aria-pressed", String(pausado));
    el.palco.classList.toggle("is-pausado", pausado);
    el.proximo.innerHTML = ultimo ? `Concluir${svg(14, I.check)}` : `Próximo${svg(14, I.avancar)}`;
    el.proximo.classList.toggle("is-chamando", estado === "fim");
  }

  /* ---------- diálogo do tutorial ---------- */

  function montar() {
    if (dlg) return;
    dlg = document.createElement("dialog");
    dlg.className = "tut";
    dlg.id = "tutorial";
    dlg.setAttribute("aria-labelledby", "tutTitulo");
    dlg.innerHTML = `
      <div class="tut__topo">
        <span class="tut__selo">${svg(18, I.chapeu)}</span>
        <div class="tut__titulos">
          <p class="tut__eyebrow">Tutorial</p>
          <h2 class="tut__titulo" id="tutTitulo">Como usar o Agora Você Sabe</h2>
        </div>
        <button type="button" class="tut__fechar" data-tut="fechar" aria-label="Fechar tutorial" title="Fechar (Esc)">${svg(18, I.fechar)}</button>
      </div>
      <div class="tut__corpo">
        <div class="tut__capitulos" role="tablist" aria-label="Capítulos do tutorial">
          ${CAPITULOS.map(
            (c, i) => `<button type="button" role="tab" class="tut__cap" data-cap="${i}" aria-selected="false" aria-controls="tutPalco">
              <span class="tut__cap-num"><span>${i + 1}</span>${svg(12, I.check)}</span>
              <span class="tut__cap-texto"><strong>${esc(c.titulo)}</strong><small>${esc(c.resumo)}</small></span>
            </button>`
          ).join("")}
        </div>
        <div class="tut__principal">
          <div class="tut__moldura" id="tutPalco" role="tabpanel" aria-label="Demonstração animada">
            <div class="tut__palco" aria-hidden="true">
              <div class="tut-janela">
                <div class="tut-janela__barra"><span class="tut-janela__bolas"><i></i><i></i><i></i></span><span class="tut-janela__url">${svg(10, I.busca)}<span data-tut="endereco"></span></span></div>
                <div class="tut-janela__tela" data-tut="tela"></div>
              </div>
              <div class="tut-cursor" data-tut="cursor"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 2.6a.6.6 0 0 1 .95-.5l14.4 10.2a.6.6 0 0 1-.25 1.08l-6.1 1.05-3.3 5.3a.6.6 0 0 1-1.08-.17z" fill="#fff" stroke="#1d1846" stroke-width="1.4" stroke-linejoin="round"/></svg></div>
              <div class="tut__pausado">${svg(28, I.pausa)}</div>
              <div class="tut__fim" data-tut="fim" hidden>
                <span class="tut__fim-selo">${svg(28, I.check)}</span>
                <p class="tut__fim-tit">Tudo pronto!</p>
                <p>Agora é com você. Bom trabalho!</p>
              </div>
            </div>
          </div>
          <div class="tut__barra"><span data-tut="barra"></span></div>
          <div class="tut__legenda" data-tut="legendaCaixa">
            <p class="tut__passo"><span data-tut="capituloNome"></span> · <span data-tut="passo"></span></p>
            <p class="tut__legenda-texto" data-tut="legenda" aria-live="polite"></p>
          </div>
        </div>
      </div>
      <div class="tut__rodape">
        <button type="button" class="tut__btn" data-tut="anterior">${svg(14, I.voltar)}Anterior</button>
        <span class="tut__esp"></span>
        <button type="button" class="tut__btn" data-tut="pausar" aria-pressed="false"></button>
        <button type="button" class="tut__btn" data-tut="repetir" hidden>${svg(14, I.repetir)}Repetir</button>
        <button type="button" class="tut__btn tut__btn--pri" data-tut="proximo"></button>
      </div>`;
    document.body.appendChild(dlg);

    const q = (n) => dlg.querySelector(`[data-tut="${n}"]`);
    el = {
      moldura: dlg.querySelector(".tut__moldura"),
      palco: dlg.querySelector(".tut__palco"),
      tela: q("tela"),
      endereco: q("endereco"),
      cursor: q("cursor"),
      fim: q("fim"),
      barra: q("barra"),
      legenda: q("legenda"),
      legendaCaixa: q("legendaCaixa"),
      passo: q("passo"),
      capituloNome: q("capituloNome"),
      anterior: q("anterior"),
      pausar: q("pausar"),
      repetir: q("repetir"),
      proximo: q("proximo"),
      capitulos: [...dlg.querySelectorAll(".tut__cap")],
    };

    el.capitulos.forEach((b) => b.addEventListener("click", () => rodar(Number(b.dataset.cap))));
    // setas entre as abas de capítulo
    dlg.querySelector(".tut__capitulos").addEventListener("keydown", (e) => {
      if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      const prox = (capAtual + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1) + CAPITULOS.length) % CAPITULOS.length;
      rodar(prox);
      el.capitulos[prox].focus();
    });
    q("fechar").addEventListener("click", fechar);
    el.anterior.addEventListener("click", () => rodar(capAtual - 1));
    el.repetir.addEventListener("click", () => rodar(capAtual));
    el.pausar.addEventListener("click", alternarPausa);
    el.proximo.addEventListener("click", () => (capAtual === CAPITULOS.length - 1 ? fechar() : rodar(capAtual + 1)));
    el.palco.addEventListener("click", alternarPausa);
    dlg.addEventListener("keydown", (e) => {
      if (e.key === " " && e.target === dlg) { e.preventDefault(); alternarPausa(); }
    });
    dlg.addEventListener("close", () => {
      execucao++; // para o roteiro que estiver rodando
      document.documentElement.classList.remove("tut-aberto");
      if (window.CBS_TUTORIAL.origem) window.CBS_TUTORIAL.origem.focus();
    });
    // clique no fundo escuro fecha
    dlg.addEventListener("click", (e) => { if (e.target === dlg) fechar(); });
    window.addEventListener("resize", ajustarEscala);
  }

  function alternarPausa() {
    if (el.pausar.hidden) return;
    pausado = !pausado;
    atualizarControles("rodando");
  }

  function abrir(capitulo = 0) {
    montar();
    marcarVisto();
    // ao fechar, o foco volta para quem abriu (vindo do "Novo por aqui?", volta para o botão do cabeçalho)
    const ativo = document.activeElement;
    window.CBS_TUTORIAL.origem = boas && boas.contains(ativo) ? document.getElementById("btnTutorial") : ativo;
    fecharBoasVindas();
    if (!dlg.open) dlg.showModal();
    document.documentElement.classList.add("tut-aberto");
    ajustarEscala();
    rodar(capitulo);
    el.proximo.focus();
  }

  function fechar() {
    if (dlg && dlg.open) dlg.close();
  }

  /* ---------- "Novo por aqui?" (primeira visita) ---------- */

  let boas = null;
  function boasVindas() {
    boas = document.createElement("dialog");
    boas.className = "tut-boas";
    boas.setAttribute("aria-labelledby", "tutBoasTitulo");
    boas.innerHTML = `
      <img class="tut-boas__grafismo" src="${raiz}design-system/assets/brand/grafismo-sorriso-roxo.svg" alt="" aria-hidden="true" />
      <p class="tut-boas__eyebrow">Novo por aqui?</p>
      <h2 class="tut-boas__titulo" id="tutBoasTitulo">Comece por aqui</h2>
      <p class="tut-boas__texto">Em uns 2 minutos, um tutorial animado mostra o principal do site:</p>
      <ol class="tut-boas__lista">
        ${CAPITULOS.map((c, i) => `<li><span>${i + 1}</span><strong>${esc(c.titulo)}</strong><small>${esc(c.resumo)}</small></li>`).join("")}
      </ol>
      <div class="tut-boas__botoes">
        <button type="button" class="tut__btn" data-boas="depois">Agora não</button>
        <button type="button" class="tut__btn tut__btn--pri" data-boas="ver">${svg(14, I.tocar)}Ver o tutorial</button>
      </div>
      <p class="tut-boas__nota">Dá para rever quando quiser no botão <strong>${svg(13, I.chapeu)} Tutorial</strong>, no topo da página.</p>`;
    document.body.appendChild(boas);
    boas.querySelector('[data-boas="ver"]').addEventListener("click", () => abrir(0));
    boas.querySelector('[data-boas="depois"]').addEventListener("click", fecharBoasVindas);
    boas.addEventListener("close", () => { marcarVisto(); boas.remove(); boas = null; });
    boas.showModal();
    boas.querySelector('[data-boas="ver"]').focus();
  }

  function fecharBoasVindas() {
    if (boas && boas.open) boas.close();
  }

  /* ---------- ligar ---------- */

  window.CBS_TUTORIAL = { abrir, fechar, origem: null };

  function iniciar() {
    const botao = document.getElementById("btnTutorial");
    if (botao) botao.addEventListener("click", () => abrir(0));
    if (!lerVisto()) {
      // espera a página assentar (e não abre por cima de outro diálogo)
      setTimeout(() => { if (!lerVisto() && !document.querySelector("dialog[open]")) boasVindas(); }, 900);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
