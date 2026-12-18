/* Sugerir categoria e tags: botão "Sugerir" em TODOS os produtos e o formulário que envia a sugestão
   para revisão no painel (migração 014). Sem categoria/tags, o botão pede o que falta; produto já
   completo ganha "Sugerir tags" (mais apelidos comerciais: na aprovação as tags novas se SOMAM às
   que já existem). Os palpites automáticos vêm dos produtos parecidos (js/comum/sugerir-classificacao.js)
   e só entram se a pessoa clicar. */
import { escaparHtml } from "../comum/texto.js";
import { criarSugeridor } from "../comum/sugerir-classificacao.js";
import { tbody, resultsContainer } from "./dom.js";
import { renderizarPagina } from "./tabela.js";
import { E } from "./estado.js";

let ativo = false; // a tabela de sugestões existe no banco
let sugeridor = null; // montado na primeira vez que alguém abre o formulário
let itemAtual = null;
const enviados = new Set(); // códigos com sugestão enviada nesta visita
const CHAVE_AUTOR = "cbs_sugestao_autor";

const dlg = document.getElementById("dlgSugestao");
const form = document.getElementById("formSugestao");
const campoCategoria = document.getElementById("sugCategoria");
const campoTags = document.getElementById("sugTags");
const campoAutor = document.getElementById("sugAutor");
const campoObs = document.getElementById("sugObs");
const erro = document.getElementById("sugErro");
const btnEnviar = document.getElementById("sugEnviar");

const semCategoria = (item) => !item.categoria || item.categoria === "-";

// o que o botão pede: o que falta ou, no produto já completo, mais tags
function oQueSugerir(item) {
  const cat = semCategoria(item);
  return cat && !item.tags.length ? "categoria e tags" : cat ? "categoria" : "tags";
}

function dicaBotao(item) {
  const cat = semCategoria(item);
  const tags = !item.tags.length;
  const falta = cat && tags ? "categoria e tags" : cat ? "categoria" : tags ? "tags" : "";
  return falta
    ? `Este produto está sem ${falta}. Sugira e o administrador revisa.`
    : "Conhece outro nome (apelido comercial) para este produto? Sugira e o administrador revisa.";
}

/** Botão "Sugerir" sob a descrição (em todos os produtos). */
export function htmlSugerir(item) {
  if (!ativo) return "";
  if (enviados.has(item.sku)) return `<div class="sugerir"><span class="sugerir__ok">✓ Sugestão enviada para revisão</span></div>`;
  return (
    `<div class="sugerir"><button type="button" class="sugerir__btn" data-sugerir="${escaparHtml(item.sku)}" ` +
    `title="${escaparHtml(dicaBotao(item))}">+ Sugerir ${oQueSugerir(item)}</button></div>`
  );
}

// tags digitadas: "a, b ,c" -> ["A", "B", "C"] (sem repetir)
function lerTags(texto) {
  const vistos = new Set();
  return String(texto)
    .split(/[,|]/)
    .map((t) => t.trim().toUpperCase())
    .filter((t) => t && !vistos.has(t) && vistos.add(t));
}

function desenharPalpites(palpite) {
  const caixa = document.getElementById("sugPalpites");
  const partes = [];
  if (semCategoria(itemAtual) && palpite.categoria && palpite.confianca >= 0.4) {
    partes.push(`<button type="button" class="sug-palpite sug-palpite--cat" data-palpite-cat="${escaparHtml(palpite.categoria)}">${escaparHtml(palpite.categoria)}</button>`);
  }
  const atuais = new Set(lerTags(campoTags.value));
  for (const t of palpite.tags) {
    partes.push(`<button type="button" class="sug-palpite" data-palpite-tag="${escaparHtml(t)}" aria-pressed="${atuais.has(t)}">${escaparHtml(t)}</button>`);
  }
  caixa.innerHTML = partes.length
    ? `<span class="sug-palpites__rotulo">Palpites (produtos parecidos), clique para usar:</span>${partes.join("")}`
    : "";
  caixa.hidden = !partes.length;
}

function abrir(sku) {
  const item = E.database.find((i) => i.sku === sku);
  if (!item || !dlg) return;
  itemAtual = item;
  if (!sugeridor) sugeridor = criarSugeridor(E.database);
  const palpite = sugeridor(item);
  document.getElementById("sugTitulo").textContent = `Sugerir ${oQueSugerir(item)}`;
  document.getElementById("sugSku").textContent = item.sku;
  document.getElementById("sugDescricao").textContent = item.descricao;
  document.getElementById("sugCampoCategoria").hidden = !semCategoria(item);
  document.getElementById("sugTagsAtuais").textContent = item.tags.length ? `Já tem: ${item.tags.join(", ")}` : "";
  document.getElementById("sugListaCategorias").innerHTML = E.categoriasLista
    .map(([nome]) => `<option value="${escaparHtml(nome)}"></option>`)
    .join("");
  campoCategoria.value = "";
  campoTags.value = "";
  campoObs.value = "";
  try { campoAutor.value = localStorage.getItem(CHAVE_AUTOR) || ""; } catch (_) {}
  erro.textContent = "";
  btnEnviar.disabled = false;
  desenharPalpites(palpite);
  dlg.showModal();
  (semCategoria(item) ? campoCategoria : campoTags).focus();
}

async function enviar(e) {
  e.preventDefault();
  if (!itemAtual) return;
  const categoria = semCategoria(itemAtual) ? campoCategoria.value.trim() : "";
  const tags = lerTags(campoTags.value);
  if (!categoria && !tags.length) {
    erro.textContent = semCategoria(itemAtual) ? "Informe uma categoria ou ao menos uma tag." : "Informe ao menos uma tag.";
    return;
  }
  const autor = campoAutor.value.trim();
  try { localStorage.setItem(CHAVE_AUTOR, autor); } catch (_) {}
  btnEnviar.disabled = true;
  erro.textContent = "";
  try {
    await window.CBS_API.enviarSugestao({ sku: itemAtual.sku, categoria, tags: tags.join(", "), autor, observacao: campoObs.value.trim() });
  } catch (err) {
    btnEnviar.disabled = false;
    erro.textContent = err.status === 400 || err.status === 409 ? err.message : "Não deu para enviar agora. Verifique a conexão e tente de novo.";
    return;
  }
  enviados.add(itemAtual.sku);
  dlg.close();
  const btn = tbody.querySelector(`button[data-sugerir="${CSS.escape(itemAtual.sku)}"]`);
  if (btn) btn.closest(".sugerir").outerHTML = htmlSugerir(itemAtual);
}

/** Liga os eventos e roda o que precisa na abertura da página (chamado por principal.js). */
export function iniciar() {
  if (!dlg || !window.CBS_API || !window.CBS_API.sugestoesDisponiveis) return;

  window.CBS_API.sugestoesDisponiveis().then((ok) => {
    ativo = ok;
    if (ok && E.estadoLista && resultsContainer.style.display === "block") renderizarPagina();
  });

  tbody.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-sugerir]");
    if (b) abrir(b.dataset.sugerir);
  });

  document.getElementById("sugPalpites").addEventListener("click", (e) => {
    const cat = e.target.closest("[data-palpite-cat]");
    if (cat) {
      campoCategoria.value = cat.dataset.palpiteCat;
      return;
    }
    const tag = e.target.closest("[data-palpite-tag]");
    if (!tag) return;
    const atuais = lerTags(campoTags.value);
    const t = tag.dataset.palpiteTag;
    const novas = atuais.includes(t) ? atuais.filter((x) => x !== t) : [...atuais, t];
    campoTags.value = novas.join(", ");
    tag.setAttribute("aria-pressed", String(novas.includes(t)));
  });

  // digitou/apagou à mão: os palpites marcados acompanham
  campoTags.addEventListener("input", () => {
    const atuais = new Set(lerTags(campoTags.value));
    document.querySelectorAll("#sugPalpites [data-palpite-tag]").forEach((b) => b.setAttribute("aria-pressed", String(atuais.has(b.dataset.palpiteTag))));
  });

  form.addEventListener("submit", enviar);
  document.getElementById("sugCancelar").addEventListener("click", () => dlg.close());
}
