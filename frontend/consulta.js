import {elemento, apresentacao, no, api, botao, detalhe} from "./comum.js";
const form = elemento("busca");
const aviso = elemento("aviso");
const resultados = elemento("resultados");
const unidades = elemento("unidades");
let revisao = 0;
let catalogo = [];
let selecionado = null;
const normalizar = valor => String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const ordenar = (a,b) => a.nome.localeCompare(b.nome,"pt-BR") || a.concentracao.localeCompare(b.concentracao,"pt-BR",{numeric:true}) || a.forma.localeCompare(b.forma,"pt-BR");
const listaCatalogo = elemento("catalogo-lista");
const statusCatalogo = elemento("catalogo-status");

function renderizarCatalogo() {
  const termo = normalizar(elemento("catalogo-busca").value);
  const categoria = elemento("catalogo-categoria").value;
  const filtrados = catalogo.filter(m =>
    (!categoria || (m.categoria || "Outros") === categoria) &&
    normalizar([m.nome,m.denominacao,m.concentracao,m.forma,m.categoria].join(" ")).includes(termo)
  );
  listaCatalogo.replaceChildren();
  statusCatalogo.textContent = filtrados.length + " de " + catalogo.length + " apresentações";
  if (!filtrados.length) {
    listaCatalogo.append(no("p","Nenhum medicamento encontrado com esses filtros."));
    return;
  }
  for (const m of filtrados) {
    const item = botao("", () => selecionarCatalogo(m));
    item.className = "catalogo-item";
    item.setAttribute("aria-pressed", String(selecionado?.id === m.id));
    const dados = no("span","");
    dados.className = "catalogo-dados";
    const nome = no("strong",m.nome.charAt(0).toUpperCase() + m.nome.slice(1));
    const descricao = no("span",m.concentracao + " · " + m.forma);
    const grupo = no("span",m.categoria || "Outros");
    grupo.className = "catalogo-grupo";
    dados.append(nome,descricao,grupo);
    const acao = no("span","Consultar estoque ›");
    acao.className = "catalogo-acao";
    item.append(dados,acao);
    listaCatalogo.append(item);
  }
}

function selecionarCatalogo(m) {
  resultados.replaceChildren();
  form.elements.nome.value = m.nome;
  form.elements.concentracao.value = m.concentracao;
  form.elements.forma.value = m.forma;
  mostrar(m,true);
}

elemento("catalogo-busca").addEventListener("input",renderizarCatalogo);
elemento("catalogo-categoria").addEventListener("change",renderizarCatalogo);
for (const campo of ["tipo","bairro"]) {
  form.elements[campo].addEventListener("change",() => { if (selecionado) mostrar(selecionado); });
}
try {
  catalogo = (await api("/api/catalogo")).sort(ordenar);
  for (const campo of ["concentracao", "forma"]) {
    for (const valor of new Set(catalogo.map(m => m[campo]))) {
      form.elements[campo].add(new Option(valor, valor));
    }
  }
  for (const categoria of [...new Set(catalogo.map(m=>m.categoria || "Outros"))].sort((a,b)=>a.localeCompare(b,"pt-BR"))) {
    elemento("catalogo-categoria").add(new Option(categoria,categoria));
  }
  elemento("catalogo-total").textContent = catalogo.length + " apresentações";
  renderizarCatalogo();
} catch (erro) {
  elemento("catalogo-total").textContent = "Indisponível";
  statusCatalogo.textContent = "Não foi possível carregar o catálogo. Recarregue a página.";
}
try {
  const locais = await api("/api/unidades");
  for (const bairro of [...new Set(locais.map(u=>u.bairro))].sort((a,b)=>a.localeCompare(b,"pt-BR"))) form.elements.bairro.add(new Option(bairro,bairro));
} catch (erro) { aviso.textContent = erro.message; }

async function mostrar(m, focar = false) {
  selecionado = m;
  renderizarCatalogo();
  const atual = ++revisao;
  unidades.replaceChildren();
  aviso.textContent = "Consultando estoque de " + apresentacao(m) + "…";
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
    if (focar) {
      unidades.focus({preventScroll:true});
      unidades.scrollIntoView({block:"start"});
    }
  } catch (erro) { if (atual === revisao) aviso.textContent = erro.message; }
}
form.addEventListener("submit", async evento => {
  evento.preventDefault();
  selecionado = null;
  renderizarCatalogo();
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
      item.append(botao("Consultar estoque", () => mostrar(med,true)));
      resultados.append(item);
    }
  } catch (erro) { if (atual === revisao) aviso.textContent = erro.message; }
});
