import * as db from './db.js';
import { config, salvarConfig, sincronizar } from './github.js';
import { fichaPadrao, migrar, fichaAtiva, treinosFeitos, treinoSugerido, dataLocal, somarDias, letra } from './ficha.js';
import { telaFichas } from './fichas.js';
import { h, campo } from './ui.js';
import { unir, limpar } from './merge.js';

const tela = document.querySelector('#tela');
const status = document.querySelector('#status');
let atual = 'treino';

const hoje = () => dataLocal();
let treinoEscolhido = null;
const agora = () => new Date().toISOString();
const ativos = async () => (await db.todos()).filter(r => !r.apagado)
  .sort((a, b) => a.data.localeCompare(b.data) || a.atualizado.localeCompare(b.atualizado));

const lerFicha = async () => migrar(await db.lerMeta('ficha'));
const gravarFicha = async f => {
  await db.salvarMeta({ ...f, chave: 'ficha', atualizado: agora(), pendente: true });
};

async function atualizarStatus(msg) {
  const n = (await db.todos()).filter(r => r.pendente).length;
  status.textContent = msg ?? (n ? `${n} por enviar` : config() ? 'sincronizado' : 'só no iPhone');
}

async function sync() {
  try {
    if (await sincronizar()) await mostrar(false);
    await atualizarStatus();
  } catch (e) { await atualizarStatus(`falha no envio (${e.message})`); }
}

async function telaTreino() {
  const dados = await lerFicha();
  const ficha = fichaAtiva(dados);
  const registros = await ativos();
  const idTreino = ficha.treinos.some(t => t.id === treinoEscolhido)
    ? treinoEscolhido : treinoSugerido(registros, ficha, hoje());
  const treino = ficha.treinos.find(t => t.id === idTreino);

  const feitos = treinosFeitos(registros, ficha);
  const revisar = hoje() >= ficha.dataRevisao && feitos >= ficha.treinosMinimos;
  const barra = h('progress', { max: ficha.treinosMinimos, value: Math.min(feitos, ficha.treinosMinimos) });
  const resumo = h('section', { className: 'card' },
    h('h2', { textContent: ficha.nome }),
    h('p', { className: 'sub', textContent: `${feitos} de ${ficha.treinosMinimos} treinos · revisão em ${
      ficha.dataRevisao.split('-').reverse().join('/')}` }),
    barra,
    ...(revisar ? [h('p', { textContent: 'Hora de revisar a ficha.' })] : []));
  const abas = h('div', { className: 'abas' }, ...(ficha.treinos.length > 1 ? ficha.treinos.map((t, i) =>
    h('button', { textContent: `Treino ${letra(i)}`, className: t.id === idTreino ? '' : 'sec',
      onclick: () => { treinoEscolhido = t.id; mostrar(); } })) : []));

  const porId = new Map(dados.exercicios.map(e => [e.id, e]));
  const cards = treino.exercicios.map(id => porId.get(id)).filter(Boolean).map(ex => {
    const meus = registros.filter(r => r.exercicio === ex.id);
    const ultimo = meus.at(-1);
    const deHoje = meus.filter(r => r.data === hoje()).at(-1);
    const series = campo('Séries', ultimo?.series ?? ex.series);
    const reps = campo('Reps', ultimo?.reps ?? ex.reps);
    const carga = campo('Carga', ultimo?.carga);
    const unidade = h('select', {}, h('option', { textContent: 'lb' }), h('option', { textContent: 'kg' }));
    unidade.value = ultimo?.unidade ?? ex.unidade;
    const botao = h('button', { textContent: deHoje ? 'Corrigir' : 'Salvar' });
    botao.onclick = async () => {
      if (!carga.input.value || !(+series.input.value > 0) || !(+reps.input.value > 0))
        return alert('Preencha séries, reps e carga.');
      await db.salvar({ id: deHoje?.id ?? crypto.randomUUID(), data: hoje(), exercicio: ex.id,
        series: +series.input.value, reps: +reps.input.value, carga: +carga.input.value,
        unidade: unidade.value, ficha: ficha.id, treino: treino.id, atualizado: agora(), pendente: true });
      await mostrar(); sync();
    };
    return h('section', { className: deHoje ? 'card feito' : 'card' },
      h('h2', { textContent: ex.nome }),
      h('p', { className: 'sub', textContent: ultimo
        ? `Última: ${ultimo.series}x${ultimo.reps} · ${ultimo.carga} ${ultimo.unidade} (${ultimo.data})`
        : 'Sem registro' }),
      h('div', { className: 'linha' }, series.el, reps.el, carga.el, h('label', {}, 'Un.', unidade), botao));
  });
  const nome = campo('Novo exercício', '', 'text');
  const add = h('button', { textContent: 'Adicionar', className: 'sec' });
  add.onclick = async () => {
    if (!nome.input.value.trim()) return;
    const id = crypto.randomUUID();
    dados.exercicios.push({ id, nome: nome.input.value.trim(), series: 2, reps: 12, unidade: 'lb' });
    treino.exercicios.push(id);
    await gravarFicha(dados);
    await mostrar(); sync();
  };
  return [resumo, abas, ...cards, h('section', { className: 'card linha' }, nome.el, add)];
}

async function telaHistorico() {
  const ficha = await lerFicha();
  const nomes = Object.fromEntries(ficha.exercicios.map(e => [e.id, e.nome]));
  const porData = Map.groupBy
    ? Map.groupBy((await ativos()).reverse(), r => r.data)
    : (await ativos()).reverse().reduce((m, r) => m.set(r.data, [...(m.get(r.data) ?? []), r]), new Map());
  return [...porData].map(([data, lista]) => h('section', { className: 'card' },
    h('h2', { textContent: data }),
    ...lista.map(r => {
      const apagar = h('button', { textContent: '✕', className: 'sec' });
      apagar.onclick = async () => {
        if (!confirm('Apagar este registro?')) return;
        await db.salvar({ ...r, apagado: true, atualizado: agora(), pendente: true });
        await mostrar(); sync();
      };
      return h('div', { className: 'linha' }, h('p', { className: 'sub', style: 'flex:1',
        textContent: `${nomes[r.exercicio] ?? r.exercicio}: ${r.series}x${r.reps} · ${r.carga} ${r.unidade}` }), apagar);
    })));
}

async function exportar() {
  const dados = { ficha: limpar(await db.lerMeta('ficha')), registros: (await db.todos()).map(limpar) };
  const arquivo = new File([JSON.stringify(dados, null, 1)], `academia-${hoje()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [arquivo] })) return navigator.share({ files: [arquivo] }).catch(() => {});
  h('a', { href: URL.createObjectURL(arquivo), download: arquivo.name }).click();
}

async function importar(arquivo) {
  const dados = JSON.parse(await arquivo.text());
  if (!Array.isArray(dados.registros)) throw new Error('arquivo sem registros');
  const antes = new Map((await db.todos()).map(r => [r.id, r]));
  for (const r of unir([...antes.values()], dados.registros)) {
    await db.salvar(antes.get(r.id) === r ? r : { ...r, pendente: true });
  }
  if (dados.ficha && dados.ficha.atualizado > (await db.lerMeta('ficha')).atualizado)
    await db.salvarMeta({ ...dados.ficha, chave: 'ficha', pendente: true });
}

async function telaConfig() {
  const c = config() ?? {};
  const dono = campo('Usuário do GitHub', c.dono, 'text');
  const repo = campo('Repositório privado de dados', c.repo ?? 'GymData', 'text');
  const token = campo('Token', c.token, 'password');
  for (const f of [dono, repo, token]) { f.input.autocapitalize = 'off'; f.input.autocomplete = 'off'; }
  const gravar = h('button', { textContent: 'Salvar e sincronizar' });
  gravar.onclick = () => {
    salvarConfig({ dono: dono.input.value.trim(), repo: repo.input.value.trim(), token: token.input.value.trim() });
    sync();
  };
  const exp = h('button', { textContent: 'Exportar backup', className: 'sec', onclick: exportar });
  const arquivo = h('input', { type: 'file', accept: '.json,application/json' });
  arquivo.onchange = async () => {
    try { await importar(arquivo.files[0]); alert('Importado.'); await atualizarStatus(); sync(); }
    catch (e) { alert(`Não foi possível importar: ${e.message}`); }
  };
  return [
    h('section', { className: 'card' }, h('h2', { textContent: 'GitHub' }), dono.el, repo.el, token.el,
      h('div', { className: 'acoes' }, gravar)),
    h('section', { className: 'card' }, h('h2', { textContent: 'Backup' }), h('div', { className: 'acoes' }, exp),
      h('label', {}, 'Importar arquivo', arquivo)),
    h('p', { className: 'sub', textContent: `Versão ${self.VERSAO}` }),
  ];
}

async function mostrar(forcar = true) {
  // uma sincronização em segundo plano não apaga o que está sendo digitado
  if (!forcar && (atual === 'config' || atual === 'fichas' || document.activeElement?.tagName === 'INPUT')) return;
  const telas = { treino: telaTreino,
    fichas: () => telaFichas({ lerFicha, gravarFicha, depois: async () => { treinoEscolhido = null; await mostrar(); sync(); } }), historico: telaHistorico, config: telaConfig };
  const pedida = atual;
  const blocos = await telas[pedida]();
  if (pedida !== atual) return;
  tela.replaceChildren(...blocos);
  for (const b of document.querySelectorAll('nav button')) b.classList.toggle('ativo', b.dataset.tela === atual);
}

for (const b of document.querySelectorAll('nav button'))
  b.onclick = () => { atual = b.dataset.tela; mostrar(); };
if (!await db.lerMeta('ficha')) await db.salvarMeta(fichaPadrao);
await mostrar();
await atualizarStatus();
navigator.storage?.persist?.();
addEventListener('online', sync);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { mostrar(false); sync(); } });
navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' });
sync();
