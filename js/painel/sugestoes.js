/* Aba Sugestões: categoria e tags para os produtos que estão sem elas.
   - Enviadas pelo site (tabela sugestoes_classificacao, migração 014): revisar, editar, aprovar ou recusar.
   - Automáticas: palpite tirado dos produtos parecidos (js/comum/sugerir-classificacao.js), calculado aqui.
   Aprovar grava a categoria e ACRESCENTA as tags no produto (função aprovar_sugestao; vai para o Histórico). */
import { api, $, estado } from "./estado.js";
import { escaparHtml as esc } from "../comum/texto.js";
import { fmtNum as fmt, fmtDataHora } from "../comum/numeros.js";
import { criarSugeridor } from "../comum/sugerir-classificacao.js";
import { separarTags, prepararProduto, aviso } from "./util.js";
import { renderizarLista } from "./produtos.js";
import { atualizarKpis } from "./carga.js";

const POR_VEZ = 25; // sugestões automáticas mostradas de cada vez
const CHAVE_IGNORADAS = "cbs_sugestoes_auto_ignoradas";

const sug = {
  enviadas: [], // pendentes vindas do site
  semTabela: false, // migração 014 ainda não rodou
  auto: [], // [{ sku, categoria, tags[], confianca }]
  autoMostradas: POR_VEZ,
  filtroAuto: "", // "" = sem categoria ou sem tags, "cat", "tags"
  base: null, // produtos usados para montar as automáticas (refaz quando a lista muda)
};

const semCat = (p) => !p.categoria || p.categoria === "-";

function lerIgnoradas() {
  try { return new Set(JSON.parse(localStorage.getItem(CHAVE_IGNORADAS)) || []); } catch (_) { return new Set(); }
}
function ignorar(sku) {
  const s = lerIgnoradas();
  s.add(sku);
  try { localStorage.setItem(CHAVE_IGNORADAS, JSON.stringify([...s])); } catch (_) {}
}

/* ---------- carga ---------- */

// Pendentes do site (também usada na abertura do painel para o número no rótulo da aba)
export async function carregarSugestoesEnviadas() {
  try {
    sug.enviadas = await api.listarSugestoes("pendente");
    sug.semTabela = false;
  } catch (erro) {
    sug.enviadas = [];
    sug.semTabela = erro.status === 404 || /sugestoes_classificacao/.test(erro.message || "");
  }
  const selo = $("#seloSugestoesClass");
  selo.hidden = sug.enviadas.length === 0;
  selo.textContent = String(sug.enviadas.length);
}

function montarAutomaticas() {
  sug.base = estado.produtos;
  const sugerir = criarSugeridor(estado.produtos.map((p) => ({ sku: p.sku, descricao: p.descricao_tecnica, categoria: p.categoria, tags: separarTags(p.tags) })));
  const ignoradas = lerIgnoradas();
  sug.auto = estado.produtos
    .filter((p) => (semCat(p) || !p.tags.trim()) && !ignoradas.has(p.sku))
    .map((p) => {
      const r = sugerir({ sku: p.sku, descricao: p.descricao_tecnica, tags: separarTags(p.tags) });
      const categoria = semCat(p) && r.confianca >= 0.4 ? r.categoria : "";
      const tags = !p.tags.trim() ? r.tags : []; // produto que já tem tags só entra pela categoria
      const confs = [categoria ? r.confianca : 0, tags.length ? r.confiancaTags : 0].filter(Boolean);
      return { sku: p.sku, categoria, tags, confianca: confs.length ? Math.min(...confs) : 0 };
    })
    .filter((x) => x.categoria || x.tags.length)
    .sort((a, b) => b.confianca - a.confianca);
}

export async function carregarSugestoes() {
  await carregarSugestoesEnviadas();
  if (sug.base !== estado.produtos) montarAutomaticas();
  renderizarSugestoes();
}

/* ---------- desenho ---------- */

const porSku = (sku) => estado.produtos.find((p) => p.sku === sku);

function celulaProduto(p, sku) {
  if (!p) return `<td><span class="c-sku">${esc(sku)}</span> <span class="dica">(produto não encontrado)</span></td>`;
  const tags = separarTags(p.tags);
  return `<td class="sug-prod">
    <span class="c-sku">${esc(p.sku)}</span> ${esc(p.descricao_tecnica)}
    <span class="dica sug-prod__atual">Hoje: ${semCat(p) ? "<em>sem categoria</em>" : esc(p.categoria)} · ${tags.length ? esc(tags.join(", ")) : "<em>sem tags</em>"}</span>
  </td>`;
}

function camposEdicao(p, categoria, tags, chave) {
  const cat = p && !semCat(p)
    ? `<span class="dica">Já tem categoria</span>`
    : `<input class="sug-input" data-campo="categoria" list="listaCategoriasSug" value="${esc(categoria)}" placeholder="(não alterar)" aria-label="Categoria para ${esc(chave)}" />`;
  return `<td class="sug-cat">${cat}</td>
    <td class="sug-tags"><input class="sug-input" data-campo="tags" list="listaTags" value="${esc(tags)}" placeholder="(nenhuma)" aria-label="Tags para ${esc(chave)}" /></td>`;
}

function renderizarSugestoes() {
  $("#avisoSugestoes").hidden = !sug.semTabela;
  $("#listaCategoriasSug").innerHTML = estado.categorias.map((c) => `<option value="${esc(c)}"></option>`).join("");

  // enviadas pelo site
  $("#infoSugEnviadas").textContent = sug.enviadas.length ? `${fmt.format(sug.enviadas.length)} aguardando revisão` : "";
  $("#corpoSugEnviadas").innerHTML = sug.semTabela
    ? `<tr><td colspan="5" class="vazio">Rode a migração 014 para receber sugestões do site.</td></tr>`
    : sug.enviadas.length
      ? sug.enviadas
          .map((s) => {
            const p = porSku(s.sku);
            const quem = [s.autor ? esc(s.autor) : "<em>sem nome</em>", esc(fmtDataHora.format(new Date(s.criado_em)))].join("<br />");
            return `<tr data-id="${s.id}" data-sku="${esc(s.sku)}">
            ${celulaProduto(p, s.sku)}
            ${camposEdicao(p, s.categoria, s.tags, s.sku)}
            <td class="sug-quem"><span class="dica">${quem}</span>${s.observacao ? `<span class="sug-obs">“${esc(s.observacao)}”</span>` : ""}</td>
            <td class="c-acoes">
              <button type="button" class="btn btn--primario btn--sm" data-sug-acao="aprovar"${p ? "" : " disabled"}>${window.CBSIcon("check", 14)}Aprovar</button>
              <button type="button" class="btn btn--secundario btn--sm" data-sug-acao="recusar">Recusar</button>
            </td>
          </tr>`;
          })
          .join("")
      : `<tr><td colspan="5" class="vazio">Nenhuma sugestão do site esperando revisão.</td></tr>`;

  // automáticas
  const lista = sug.auto.filter((x) => {
    const p = porSku(x.sku);
    if (!p) return false;
    if (sug.filtroAuto === "cat") return semCat(p) && x.categoria;
    if (sug.filtroAuto === "tags") return !p.tags.trim() && x.tags.length;
    return true;
  });
  const visiveis = lista.slice(0, sug.autoMostradas);
  $("#infoSugAuto").textContent = lista.length ? `${fmt.format(lista.length)} produtos com palpite (os mais seguros primeiro)` : "";
  $("#corpoSugAuto").innerHTML = visiveis.length
    ? visiveis
        .map((x) => {
          const p = porSku(x.sku);
          return `<tr data-sku="${esc(x.sku)}">
          ${celulaProduto(p, x.sku)}
          ${camposEdicao(p, x.categoria, x.tags.join(", "), x.sku)}
          <td class="sug-quem"><span class="sug-confianca" title="Quanto os produtos parecidos concordam">${Math.round(x.confianca * 100)}%</span></td>
          <td class="c-acoes">
            <button type="button" class="btn btn--primario btn--sm" data-sug-acao="aprovar">${window.CBSIcon("check", 14)}Aprovar</button>
            <button type="button" class="btn btn--secundario btn--sm" data-sug-acao="ignorar">Ignorar</button>
          </td>
        </tr>`;
        })
        .join("")
    : `<tr><td colspan="5" class="vazio">Nenhum palpite automático: os produtos estão classificados ou não há parecidos suficientes.</td></tr>`;
  const mais = $("#btnMaisSugAuto");
  mais.hidden = lista.length <= sug.autoMostradas;
  mais.textContent = `Mostrar mais ${Math.min(POR_VEZ, lista.length - sug.autoMostradas)}`;
}

/* ---------- ações ---------- */

// Atualiza o produto na lista do painel sem recarregar a base inteira
function aplicarLocal(sku, categoria, tags) {
  const i = estado.produtos.findIndex((p) => p.sku === sku);
  if (i === -1) return;
  const p = estado.produtos[i];
  const atuais = separarTags(p.tags);
  const chaves = new Set(atuais.map((t) => t.toUpperCase()));
  const novas = [...atuais, ...tags.filter((t) => !chaves.has(t.toUpperCase()))];
  let cat = p.categoria;
  if (categoria) cat = estado.categorias.find((c) => c.toUpperCase() === categoria.toUpperCase()) || categoria;
  if (!estado.categorias.includes(cat) && cat !== "-") estado.categorias = [...estado.categorias, cat].sort((a, b) => a.localeCompare(b, "pt-BR"));
  estado.produtos[i] = prepararProduto({ ...p, categoria: cat, tags: novas.join(", ") }); // as automáticas continuam valendo; só sai a aprovada
}

async function agir(botao) {
  const tr = botao.closest("tr");
  const sku = tr.dataset.sku;
  const id = tr.dataset.id ? Number(tr.dataset.id) : null;
  const acao = botao.dataset.sugAcao;
  if (acao === "ignorar") {
    ignorar(sku);
    sug.auto = sug.auto.filter((x) => x.sku !== sku);
    renderizarSugestoes();
    return;
  }
  tr.querySelectorAll("button").forEach((b) => (b.disabled = true));
  try {
    if (acao === "recusar") {
      await api.recusarSugestao(id);
      sug.enviadas = sug.enviadas.filter((s) => s.id !== id);
      aviso("Sugestão recusada.");
    } else {
      const campoCat = tr.querySelector('[data-campo="categoria"]');
      const categoria = campoCat ? campoCat.value.trim() : "";
      const tags = separarTags(tr.querySelector('[data-campo="tags"]').value.toUpperCase());
      if (!categoria && !tags.length) {
        aviso("Informe uma categoria ou ao menos uma tag para aprovar.", true);
        tr.querySelectorAll("button").forEach((b) => (b.disabled = false));
        return;
      }
      await api.aprovarSugestao(sku, categoria, tags.join(", "), id);
      aplicarLocal(sku, categoria, tags);
      if (id) sug.enviadas = sug.enviadas.filter((s) => s.id !== id);
      sug.auto = sug.auto.filter((x) => x.sku !== sku);
      atualizarKpis();
      renderizarLista();
      aviso(`${sku}: ${[categoria && `categoria "${categoria}"`, tags.length && `${tags.length} tag(s)`].filter(Boolean).join(" e ")} gravada(s).`);
    }
  } catch (erro) {
    aviso(erro.message, true);
    tr.querySelectorAll("button").forEach((b) => (b.disabled = false));
    return;
  }
  const selo = $("#seloSugestoesClass");
  selo.hidden = sug.enviadas.length === 0;
  selo.textContent = String(sug.enviadas.length);
  renderizarSugestoes();
}

/** Liga os eventos e roda o que precisa na abertura da página (chamado por principal.js). */
export function iniciar() {
  $("#aba-sugestoes").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-sug-acao]");
    if (b && !b.disabled) agir(b);
  });
  $("#aba-sugestoes").addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !e.target.matches(".sug-input")) return;
    e.preventDefault();
    const b = e.target.closest("tr").querySelector('[data-sug-acao="aprovar"]');
    if (b && !b.disabled) agir(b);
  });
  $("#filtroSugAuto").addEventListener("change", (e) => {
    sug.filtroAuto = e.target.value;
    sug.autoMostradas = POR_VEZ;
    renderizarSugestoes();
  });
  $("#btnMaisSugAuto").addEventListener("click", () => {
    sug.autoMostradas += POR_VEZ;
    renderizarSugestoes();
  });
}
