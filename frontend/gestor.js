import {elemento, apresentacao, no, api, botao, detalhe} from "./comum.js";
const form = elemento("cadastro");
const aviso = elemento("aviso");
const catalogo = new Map();
let chave = "";
let edicao = null;
function limpar() {
  edicao = null;
  form.reset();
  elemento("titulo").textContent = "Novo informe";
  elemento("cancelar").hidden = true;
}
function editar(r) {
  edicao = r;
  for (const campo of ["medicamento","ubs","quantidade","referencia","fonte"]) form.elements[campo].value = r[campo];
  elemento("titulo").textContent = "Editar informe";
  elemento("cancelar").hidden = false;
  form.elements.ubs.focus();
}
function informes(sufixo = "", metodo = "GET", dados) {
  return api("/api/informes" + sufixo, {method: metodo, headers: {
    Authorization: "Bearer " + chave, "Content-Type":"application/json"
  }, body: dados && JSON.stringify(dados)});
}
async function excluir(r) {
  if (!confirm("Excluir o informe de " + apresentacao(catalogo.get(r.medicamento)) + " em " + r.ubs + "?")) return;
  try {
    await informes("/" + r.id, "DELETE", {versao:r.versao});
    if (edicao?.id === r.id) limpar();
    await listar();
    aviso.textContent = "Informe excluído.";
  } catch (erro) { aviso.textContent = erro.message; }
}
async function listar() {
  const registros = await informes();
  const lista = elemento("lista");
  lista.replaceChildren();
  if (!registros.length) lista.append(no("p","Nenhum informe cadastrado."));
  for (const r of registros) {
    const item = no("article","");
    item.append(no("h3",r.ubs), no("p",apresentacao(catalogo.get(r.medicamento))), no("p",detalhe(r)),
      botao("Editar", () => editar(r)), botao("Excluir", () => excluir(r)));
    lista.append(item);
  }
}
elemento("acesso").addEventListener("submit", async evento => {
  evento.preventDefault();
  chave = elemento("chave").value;
  try {
    const medicamentos = await api("/api/catalogo");
    form.elements.medicamento.replaceChildren();
    for (const m of medicamentos) {
      catalogo.set(m.id, m);
      form.elements.medicamento.add(new Option(apresentacao(m),m.id));
    }
    await listar();
    elemento("acesso").hidden = true;
    elemento("painel").hidden = false;
    elemento("chave").value = "";
    aviso.textContent = "";
  } catch (erro) { chave = ""; aviso.textContent = erro.message; }
});
form.addEventListener("submit", async evento => {
  evento.preventDefault();
  const dados = Object.fromEntries(new FormData(form));
  dados.quantidade = form.elements.quantidade.valueAsNumber;
  if (edicao) dados.versao = edicao.versao;
  const salvar = form.querySelector("button");
  salvar.disabled = true;
  try {
    await informes(edicao ? "/" + edicao.id : "", edicao ? "PUT" : "POST", dados);
    limpar();
    await listar();
    aviso.textContent = "Informe salvo.";
  } catch (erro) { aviso.textContent = erro.message; }
  finally { salvar.disabled = false; }
});
elemento("atualizar").onclick = async () => {
  try { await listar(); limpar(); aviso.textContent = "Lista atualizada."; }
  catch (erro) { aviso.textContent = erro.message; }
};
elemento("cancelar").onclick = limpar;
elemento("sair").onclick = () => location.reload();
