import {elemento, apresentacao, no, api, botao, detalhe} from "./comum.js";
const form = elemento("busca");
const aviso = elemento("aviso");
const resultados = elemento("resultados");
const unidades = elemento("unidades");
let revisao = 0;
try {
  const catalogo = await api("/api/catalogo");
  for (const campo of ["concentracao", "forma"]) {
    for (const valor of new Set(catalogo.map(m => m[campo]))) {
      form.elements[campo].add(new Option(valor, valor));
    }
  }
} catch (erro) { aviso.textContent = erro.message; }

async function mostrar(m) {
  const atual = ++revisao;
  unidades.replaceChildren();
  aviso.textContent = "Consultando informes…";
  try {
    const linhas = await api("/api/quantidades?medicamento=" + encodeURIComponent(m.id));
    if (atual !== revisao) return;
    aviso.textContent = "";
    unidades.append(no("h2", apresentacao(m)),
      no("p", "Denominação: " + m.denominacao + ". Fonte da apresentação: " + m.origem + "."));
    if (m.grupoPrograma) {
      const link = no("a", "Elenco do Farmácia Popular · " + m.grupoPrograma);
      link.href = "https://www.gov.br/saude/pt-br/composicao/sectics/farmacia-popular/arquivos/lista-de-medicamentos-e-insumos-pfpb.pdf";
      unidades.append(link);
    }
    if (!linhas.length) unidades.append(no("p", "Ainda não há informe para esta apresentação."));
    for (const linha of linhas) {
      const item = no("article", "");
      item.append(no("h3", linha.ubs), no("p", detalhe(linha)));
      unidades.append(item);
    }
  } catch (erro) { if (atual === revisao) aviso.textContent = erro.message; }
}
form.addEventListener("submit", async evento => {
  evento.preventDefault();
  const atual = ++revisao;
  resultados.replaceChildren();
  unidades.replaceChildren();
  aviso.textContent = "Pesquisando…";
  try {
    const itens = await api("/api/busca?" + new URLSearchParams(new FormData(form)));
    if (atual !== revisao) return;
    aviso.textContent = itens.length ? "Selecione a apresentação para consultar as UBS." : "Nenhuma apresentação encontrada.";
    for (const med of itens) {
      const item = no("article", "");
      item.append(no("h3", apresentacao(med)));
      if (med.distancia) item.append(no("p", "Nome aproximado. Confira a apresentação."));
      item.append(botao("Consultar UBS", () => mostrar(med)));
      resultados.append(item);
    }
  } catch (erro) { if (atual === revisao) aviso.textContent = erro.message; }
});
