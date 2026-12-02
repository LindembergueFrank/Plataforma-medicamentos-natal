import {elemento, apresentacao, no, api, botao, detalhe, textoExibicao} from "./comum.js";
const form = elemento("cadastro"), aviso = elemento("aviso"), catalogo = new Map();
let chave = "", edicao = null, unidades = [], registros = [];
let perfil = "ambos", bairro = "", unidade = "";
const tipoNome = u => u.tipo === "ubs" ? "UBS / USF" : "Farmácia Popular (referência)";
function opcoes(select, itens, vazio) {
  select.replaceChildren(new Option(vazio, ""));
  for (const [v,t] of itens) select.add(new Option(t,v));
}
function atualizarUnidades() {
  const filtradas = unidades.filter(u => (perfil === "ambos" || u.tipo === perfil) && (!bairro || u.bairro === bairro));
  opcoes(elemento("unidade-ativa"), filtradas.map(u=>[u.id, textoExibicao(u.nome)+" · "+u.bairro]), "Selecione a unidade");
  if (!filtradas.some(u=>u.id===unidade)) unidade="";
  elemento("unidade-ativa").value=unidade;
  limpar();
  renderizar();
}
function limpar() {
  edicao=null; form.reset();
  elemento("titulo").textContent="Registrar estoque";
  elemento("cancelar").hidden=true;
  form.hidden=!unidade;
  elemento("unidade-nome").textContent=textoExibicao(unidades.find(u=>u.id===unidade)?.nome);
}
function editar(r) {
  edicao=r;
  for(const campo of ["medicamento","quantidade","referencia","fonte"]) form.elements[campo].value=campo==="fonte"?textoExibicao(r[campo]):r[campo];
  elemento("titulo").textContent="Atualizar estoque";
  elemento("cancelar").hidden=false; form.elements.quantidade.focus();
}
function estoques(sufixo="", metodo="GET", dados) {
  return api("/api/gestor/estoques"+sufixo,{method:metodo,headers:{Authorization:"Bearer "+chave,"Content-Type":"application/json"},body:dados && JSON.stringify(dados)});
}
function renderizar() {
  const lista=elemento("lista"); lista.replaceChildren();
  if(!unidade){lista.append(no("p","Selecione uma unidade autorizada."));return;}
  const linhas=registros.filter(r=>r.unidade===unidade);
  if(!linhas.length)lista.append(no("p","Ainda não há estoque registrado nesta unidade."));
  for(const r of linhas){
    const item=no("article","");
    item.append(no("h3",apresentacao(catalogo.get(r.medicamento))),no("p",detalhe(r)),botao("Atualizar",()=>editar(r)));
    lista.append(item);
  }
}
async function listar(){registros=await estoques();renderizar();}
elemento("acesso").addEventListener("submit",async e=>{
  e.preventDefault(); chave=elemento("chave").value;
  try{
    unidades=await api("/api/gestor/unidades",{headers:{Authorization:"Bearer "+chave}});
    const medicamentos=await api("/api/catalogo");
    catalogo.clear(); form.elements.medicamento.replaceChildren();
    for(const m of medicamentos){catalogo.set(m.id,m);form.elements.medicamento.add(new Option(apresentacao(m),m.id));}
    perfil=elemento("perfil-login").value;
    if(!unidades.some(u=>perfil==="ambos"||u.tipo===perfil))throw new Error("A chave não autoriza o perfil escolhido.");
    elemento("perfil").value=perfil; bairro=""; unidade="";
    opcoes(elemento("bairro"),[...new Set(unidades.map(u=>u.bairro))].sort().map(b=>[b,b]),"Todos os bairros");
    await listar(); atualizarUnidades();
    elemento("acesso").hidden=true; elemento("painel").hidden=false; elemento("chave").value=""; aviso.textContent="";
  }catch(e){chave="";aviso.textContent=e.message;}
});
elemento("perfil").onchange=e=>{perfil=e.target.value;atualizarUnidades();};
elemento("bairro").onchange=e=>{bairro=e.target.value;atualizarUnidades();};
elemento("unidade-ativa").onchange=e=>{unidade=e.target.value;limpar();renderizar();};
form.addEventListener("submit",async e=>{
  e.preventDefault();if(!unidade)return;
  const dados=Object.fromEntries(new FormData(form));
  dados.unidade=unidade; dados.quantidade=form.elements.quantidade.valueAsNumber;
  const anterior=edicao||registros.find(r=>r.unidade===unidade&&r.medicamento===dados.medicamento);
  if(anterior)dados.versao=anterior.versao;
  const salvar=form.querySelector("button");salvar.disabled=true;
  try{await estoques(anterior?"/"+anterior.id:"",anterior?"PUT":"POST",dados);limpar();await listar();aviso.textContent="Estoque atualizado.";}
  catch(e){aviso.textContent=e.message;}finally{salvar.disabled=false;}
});
elemento("atualizar").onclick=async()=>{try{await listar();limpar();aviso.textContent="Estoque recarregado.";}catch(e){aviso.textContent=e.message;}};
elemento("cancelar").onclick=limpar;
elemento("sair").onclick=()=>location.reload();
