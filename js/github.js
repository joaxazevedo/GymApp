import * as db from './db.js';
import { unir, limpar } from './merge.js';

export const config = () => JSON.parse(localStorage.getItem('github') || 'null');
export const salvarConfig = c => localStorage.setItem('github', JSON.stringify(c));

async function api(caminho, opcoes = {}) {
  const c = config();
  const url = `https://api.github.com/repos/${c.dono}/${c.repo}/contents/${caminho}`;
  const res = await fetch(url, { ...opcoes, cache: 'no-store', headers: {
    Authorization: `Bearer ${c.token}`, Accept: 'application/vnd.github+json' } });
  if (res.status === 404 && !opcoes.method) return null;
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return res.json();
}

const paraBase64 = texto => btoa(String.fromCharCode(...new TextEncoder().encode(texto)));
const deBase64 = b64 => new TextDecoder().decode(
  Uint8Array.from(atob(b64.replace(/\n/g, '')), c => c.charCodeAt(0)));

async function ler(caminho) {
  const arq = await api(caminho);
  return arq && { sha: arq.sha, dados: JSON.parse(deBase64(arq.content)) };
}

const gravar = (caminho, dados, sha) => api(caminho, { method: 'PUT', body: JSON.stringify({
  message: `sync ${caminho}`, content: paraBase64(JSON.stringify(dados, null, 1)), sha }) });

// sem isto, token ou nome errado daria 404 e pareceria um repositório vazio
async function verificarRepo() {
  const c = config();
  const res = await fetch(`https://api.github.com/repos/${c.dono}/${c.repo}`, { cache: 'no-store',
    headers: { Authorization: `Bearer ${c.token}` } });
  if (!res.ok) throw new Error(`repositório ou token: ${res.status}`);
  if (!(await res.json()).private) throw new Error('o repositório de dados precisa ser privado');
}

async function sincronizarMes(mes) {
  const caminho = `historico/${mes}.json`;
  const remoto = await ler(caminho);
  const locais = (await db.todos()).filter(r => r.data.startsWith(mes));
  const unidos = unir(locais, remoto?.dados ?? []);
  if (locais.some(r => r.pendente)) await gravar(caminho, unidos.map(limpar), remoto?.sha);
  for (const r of unidos) {
    // não sobrescreve algo alterado enquanto a rede respondia
    const atual = (await db.todos()).find(x => x.id === r.id);
    if (atual && atual.atualizado > r.atualizado) continue;
    await db.salvar({ ...r, pendente: false });
  }
}

async function sincronizarFicha() {
  const local = await db.lerMeta('ficha');
  const remoto = await ler('ficha.json');
  if (remoto && remoto.dados.atualizado > local.atualizado) {
    await db.salvarMeta({ ...remoto.dados, chave: 'ficha', pendente: false });
  } else if (local.pendente) {
    await gravar('ficha.json', limpar(local), remoto?.sha);
    if ((await db.lerMeta('ficha')).atualizado === local.atualizado)
      await db.salvarMeta({ ...local, pendente: false });
  }
}

let emAndamento = null;
export function sincronizar() {
  if (!config() || !navigator.onLine) return Promise.resolve(false);
  return emAndamento ??= (async () => {
    await verificarRepo();
    await sincronizarFicha();
    const meses = new Set((await db.todos()).filter(r => r.pendente).map(r => r.data.slice(0, 7)));
    // também baixa o que existe no repositório
    for (const a of (await api('historico')) ?? []) meses.add(a.name.replace('.json', ''));
    for (const mes of meses) await sincronizarMes(mes);
    return true;
  })().finally(() => { emAndamento = null; });
}
