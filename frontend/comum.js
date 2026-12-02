export const elemento = (id) => document.getElementById(id);
export const apresentacao = (m) => [m.nome, m.concentracao, m.forma].join(" · ");
export function no(tag, texto) {
  const item = document.createElement(tag);
  item.textContent = texto;
  return item;
}
export async function api(url, opcoes = {}) {
  const resposta = await fetch(url, opcoes);
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro || "Falha ao consultar o serviço.");
  return dados;
}
export function botao(rotulo, acao) {
  const item = no("button", rotulo);
  item.type = "button";
  item.addEventListener("click", acao);
  return item;
}
// Preserva as chaves e os dados históricos; ajusta somente o texto apresentado.
export const textoExibicao = (valor) => String(valor ?? "").replace(/\s*\u2014\s*/g, " | ");
export function detalhe(r) {
  return "Quantidade: " + r.quantidade + " · Referência: " + r.referencia.split("-").reverse().join("/") + " · Fonte: " + textoExibicao(r.fonte);
}
