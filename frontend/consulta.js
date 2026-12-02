import {elemento, apresentacao, no, api, botao, detalhe} from "./comum.js";
const form = elemento("busca");
const aviso = elemento("aviso");
const resultados = elemento("resultados");
const unidades = elemento("unidades");
let revisao = 0;
try {
  const catalogo = await api("/api/catalogo");
  const locais = await api("/api/unidades");
  for (const bairro of [...new Set(locais.map(u=>u.bairro))].sort()) form.elements.bairro.add(new Option(bairro,bairro));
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
    const linhas = await api("/api/estoques?" + new URLSearchParams({medicamento:m.id,tipo:form.elements.tipo.value,bairro:form.elements.bairro.value}));
    if (atual !== revisao) return;
    aviso.textContent = "";
    unidades.append(no("h2", apresentacao(m)),
      no("p", "Denominação: " + m.denominacao + ". Fonte da apresentação: " + m.origem + "."));
    if (m.grupoPrograma) {
      const link = no("a", "Elenco do Farmácia Popular · " + m.grupoPrograma);
      link.href = "https://www.gov.br/saude/pt-br/composicao/sectics/farmacia-popular/arquivos/lista-de-medicamentos-e-insumos-pfpb.pdf";
      unidades.append(link);
    }
    if (!linhas.length) unidades.append(no("p", "Nenhum estabelecimento corresponde aos filtros."));
    for (const linha of linhas) {
      const item = no("article", "");
      const u = linha.unidade;
      item.append(no("h3", u.nome), no("p", (u.tipo==="ubs"?"UBS / USF":"Farmácia Popular · referência") + " · " + u.bairro + " · " + u.endereco));
      if(u.tipo==="farmacia") item.append(no("p", "Credenciamento: "+u.credenciamento+". Cobertura desta apresentação não presumida."));
      if(linha.fonte?.startsWith("SIMULAÇÃO ACADÊMICA")) { const alerta=no("strong","DADOS FICTÍCIOS — NÃO REPRESENTAM ESTOQUE REAL"); item.append(alerta); }
      item.append(no("p", linha.quantidade===null?"Estoque não informado":(linha.fonte?.startsWith("SIMULAÇÃO ACADÊMICA")?"Quantidade simulada · ":linha.quantidade===0?"Estoque zero na data registrada · ":"Estoque informado · ")+detalhe(linha)));
      const fonte=no("a","Fonte do cadastro");fonte.href=u.fonte;item.append(fonte);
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
    aviso.textContent = itens.length ? "Selecione a apresentação para consultar os estabelecimentos." : "Nenhuma apresentação encontrada.";
    for (const med of itens) {
      const item = no("article", "");
      item.append(no("h3", apresentacao(med)));
      if (med.distancia) item.append(no("p", "Nome aproximado. Confira a apresentação."));
      item.append(botao("Consultar estoque", () => mostrar(med)));
      resultados.append(item);
    }
  } catch (erro) { if (atual === revisao) aviso.textContent = erro.message; }
});
