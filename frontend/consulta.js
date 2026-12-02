import {elemento, apresentacao, no, api, botao, detalhe, textoExibicao} from "./comum.js";
const form = elemento("busca");
const aviso = elemento("aviso");
const resultados = elemento("resultados");
const unidades = elemento("unidades");
let revisao = 0;
let catalogo = [];
let selecionado = null;
let posicao = null;
let requisicaoLocalizacao = 0;
let locais = [];
const statusLocalizacao = elemento("localizacao-status");
const botaoLocalizacao = elemento("usar-localizacao");
const limparLocalizacao = elemento("limpar-localizacao");

function distanciaKm(origem, destino) {
  if (!origem || !Number.isFinite(destino.latitude) || !Number.isFinite(destino.longitude)) return null;
  const rad = n => n * Math.PI / 180;
  const dLat = rad(destino.latitude - origem.latitude);
  const dLon = rad(destino.longitude - origem.longitude);
  const a = Math.sin(dLat/2)**2 + Math.cos(rad(origem.latitude))*Math.cos(rad(destino.latitude))*Math.sin(dLon/2)**2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.max(0,Math.min(1,a))));
}
function formatarDistancia(d) {
  return d < 1 ? Math.round(d*1000).toLocaleString("pt-BR") + " m" : d.toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1}) + " km";
}
function ordenarLocais(linhas) {
  return linhas.map(l => ({...l, distancia:distanciaKm(posicao,l.unidade)})).sort((a,b)=>
    (a.distancia ?? Infinity)-(b.distancia ?? Infinity) || a.unidade.nome.localeCompare(b.unidade.nome,"pt-BR"));
}
function adicionarContato(item,u,d) {
  if (posicao) item.append(no("p", d===null ? "Distância indisponível: coordenadas da unidade ainda não verificadas." : "Distância aproximada em linha reta: "+formatarDistancia(d)));
  const contatos = no("div","");
  contatos.className="localizacao-acoes";
  if (u.telefone) {
    const tel = no("a","Ligar: ("+u.telefone.slice(0,2)+") "+u.telefone.slice(2,-4)+"-"+u.telefone.slice(-4));
    tel.href="tel:+55"+u.telefone; contatos.append(tel);
  } else contatos.append(no("span","Contato não informado"));
  const destino = [u.nome,u.endereco,u.bairro,"Natal RN Brasil"].join(", ");
  const mapa = no("a","Ver localização");
  mapa.href="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(destino);
  mapa.target="_blank"; mapa.rel="noopener noreferrer";
  const rota = no("a","Como chegar");
  rota.href="https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(destino);
  rota.target="_blank"; rota.rel="noopener noreferrer";
  contatos.append(mapa,rota);
  item.append(contatos);
  if(u.fonte_contato) {
    const fonte = no("a","Fonte do contato"); fonte.href=u.fonte_contato; fonte.target="_blank"; fonte.rel="noopener noreferrer"; item.append(fonte);
  }
}
botaoLocalizacao.addEventListener("click",()=>{
  if (!navigator.geolocation || !window.isSecureContext) {
    statusLocalizacao.textContent="Localização indisponível neste navegador. Utilize os filtros por bairro.";
    return;
  }
  const pedido=++requisicaoLocalizacao;
  botaoLocalizacao.disabled=true;
  limparLocalizacao.hidden=false;
  statusLocalizacao.textContent="Aguardando permissão do navegador…";
  navigator.geolocation.getCurrentPosition(p=>{
    if(pedido!==requisicaoLocalizacao)return;
    posicao={latitude:p.coords.latitude,longitude:p.coords.longitude};
    botaoLocalizacao.disabled=false;
    botaoLocalizacao.textContent="Atualizar minha localização";
    statusLocalizacao.textContent="Localização autorizada. Precisão estimada: "+Math.round(p.coords.accuracy)+" m. Distâncias em linha reta, somente para unidades com coordenadas cadastradas.";
    if(selecionado)mostrar(selecionado);
    else mostrarProximos();
  },erro=>{
    if(pedido!==requisicaoLocalizacao)return;
    botaoLocalizacao.disabled=false;
    statusLocalizacao.textContent=(erro.code===1?"Permissão de localização negada.":erro.code===3?"Tempo de localização esgotado.":"Não foi possível obter sua posição.")+" A pesquisa por bairro continua disponível.";
    if(!posicao)limparLocalizacao.hidden=true;
  },{enableHighAccuracy:true,timeout:15000,maximumAge:60000});
});
limparLocalizacao.addEventListener("click",()=>{
  ++requisicaoLocalizacao; posicao=null;
  botaoLocalizacao.disabled=false; botaoLocalizacao.textContent="Usar minha localização";
  limparLocalizacao.hidden=true;
  statusLocalizacao.textContent="Localização desativada. A posição foi descartada desta página.";
  if(selecionado)mostrar(selecionado);
  else unidades.replaceChildren();
});
function mostrarProximos() {
  if(!posicao || selecionado)return;
  ++revisao;
  aviso.textContent="";
  resultados.replaceChildren();
  unidades.replaceChildren(no("h2","Estabelecimentos próximos"),no("p","Selecione um medicamento para consultar o estoque. A ordem considera apenas as coordenadas conhecidas."));
  const filtradas=locais.filter(u=>(!form.elements.tipo.value||u.tipo===form.elements.tipo.value)&&(!form.elements.bairro.value||u.bairro===form.elements.bairro.value));
  const linhas=ordenarLocais(filtradas.map(unidade=>({unidade})));
  if(!linhas.length)unidades.append(no("p","Nenhum estabelecimento corresponde aos filtros."));
  for(const l of linhas) {
    const u=l.unidade,item=no("article","");
    item.append(no("h3",textoExibicao(u.nome)),no("p",u.endereco+" · "+u.bairro));
    adicionarContato(item,u,l.distancia);
    unidades.append(item);
  }
}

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
  form.elements[campo].addEventListener("change",() => { if (selecionado) mostrar(selecionado); else if(posicao) mostrarProximos(); });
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
  locais = await api("/api/unidades");
  for (const bairro of [...new Set(locais.map(u=>u.bairro))].sort((a,b)=>a.localeCompare(b,"pt-BR"))) form.elements.bairro.add(new Option(bairro,bairro));
} catch (erro) { aviso.textContent = erro.message; }

async function mostrar(m, focar = false) {
  selecionado = m;
  renderizarCatalogo();
  const atual = ++revisao;
  unidades.replaceChildren();
  aviso.textContent = "Consultando estoque de " + apresentacao(m) + "…";
  try {
    const dadosEstoque = await api("/api/estoques?" + new URLSearchParams({medicamento:m.id,tipo:form.elements.tipo.value,bairro:form.elements.bairro.value}));
    if (atual !== revisao) return;
    const linhas = ordenarLocais(dadosEstoque);
    const proximo = posicao ? linhas.find(l=>l.distancia!==null) : null;
    const proximoComRegistro = posicao ? linhas.find(l=>l.distancia!==null && l.quantidade>0) : null;
    aviso.textContent = "";
    unidades.append(no("h2", apresentacao(m)),
      no("p", "Denominação: " + m.denominacao + ". Fonte da apresentação: " + textoExibicao(m.origem) + "."));
    if (m.grupoPrograma) {
      const link = no("a", "Elenco do Farmácia Popular · " + m.grupoPrograma);
      link.href = "https://www.gov.br/saude/pt-br/composicao/sectics/farmacia-popular/arquivos/lista-de-medicamentos-e-insumos-pfpb.pdf";
      unidades.append(link);
    }
    if (posicao) unidades.append(no("p","Ordenação por distância aproximada em linha reta. Unidades sem coordenadas ficam no fim."));
    if (!linhas.length) unidades.append(no("p", "Nenhum estabelecimento corresponde aos filtros."));
    for (const linha of linhas) {
      const item = no("article", "");
      const u = linha.unidade;
      item.append(no("h3", textoExibicao(u.nome)), no("p", (u.tipo==="ubs"?"UBS / USF":"Farmácia Popular · referência") + " · " + u.bairro + " · " + u.endereco));
      if(u.tipo==="farmacia") item.append(no("p", "Credenciamento: "+u.credenciamento+". Cobertura desta apresentação não presumida."));
      if(linha.fonte?.startsWith("SIMULAÇÃO ACADÊMICA")) { const alerta=no("strong","Dados fictícios: não representam estoque real"); item.append(alerta); }
      item.append(no("p", linha.quantidade===null?"Estoque não informado":(linha.fonte?.startsWith("SIMULAÇÃO ACADÊMICA")?"Quantidade simulada · ":linha.quantidade===0?"Estoque zero na data registrada · ":"Estoque informado · ")+detalhe(linha)));
      if (linha === proximo) item.append(no("strong","Mais próximo entre os locais georreferenciados"));
      if (linha === proximoComRegistro) item.append(no("p",linha.fonte?.startsWith("SIMULAÇÃO ACADÊMICA")?"Mais próximo com quantidade positiva simulada":"Mais próximo com quantidade positiva registrada; confirme antes de sair."));
      adicionarContato(item,u,linha.distancia);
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
