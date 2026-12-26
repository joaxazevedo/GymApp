import * as db from './db.js';
import { config, salvarConfig, sincronizar } from './github.js';
import { fichaPadrao, migrar, fichaAtiva, treinosFeitos, treinoSugerido, dataLocal, somarDias, letra, tipoDe, descreverRegistro } from './ficha.js';
import { telaFichas } from './fichas.js';
import * as ss from './sessao.js';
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

// treino ativo: guardado aqui para a faixa atualizar a cada segundo sem ler o banco
let sessaoAtual = null;
let avisoAberto = false;
const atualizarSessao = async () => { sessaoAtual = await ss.lerSessao(); ss.pintar(sessaoAtual); };

async function abrirAviso() {
  const s = await ss.lerSessao();
  if (!s) { avisoAberto = false; return; }
  const dados = await lerFicha();
  const ficha = dados.fichas.find(f => f.id === s.ficha) ?? fichaAtiva(dados);
  const treino = ficha.treinos.find(t => t.id === s.treino) ?? ficha.treinos[0];
  const registros = await ativos();
  const depois = fn => async (...a) => { avisoAberto = false; await fn(...a); };
  ss.mostrarAviso({ sessao: s, faltam: ss.pendencias(dados, treino, registros, s), ultimo: ss.ultimoRegistro(registros, s),
    concluir: depois(async fim => { await ss.concluirSessao(s, fim); await mostrar(); sync(); }),
    completar: depois(async () => { await ss.adiarAviso(s); atual = 'treino'; await mostrar(); }) });
}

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

  const barra = h('progress', { max: ficha.treinosMinimos, ariaLabel: 'Treinos feitos',
    value: Math.min(treinosFeitos(registros, ficha), ficha.treinosMinimos) });
  const resumo = h('section', { className: 'card resumo' }, h('h2', { textContent: ficha.nome }), barra);
  const abas = h('div', { className: 'abas' }, ...(ficha.treinos.length > 1 ? ficha.treinos.map((t, i) =>
    h('button', { textContent: `Treino ${letra(i)}`, className: t.id === idTreino ? '' : 'sec',
      onclick: () => { treinoEscolhido = t.id; mostrar(); } })) : []));

  const sessao = await ss.lerSessao();
  const cardSessao = sessao
    ? h('section', { className: 'card sessao' }, h('h2', { textContent: 'Treino em andamento' }),
      h('p', { className: 'sub', textContent: `Iniciado ${ss.fmtDataHora(sessao.inicio)}` }),
      h('div', { className: 'acoes' }, h('button', { textContent: 'Concluir treino', onclick: async () => {
        const feitas = treino.exercicios.filter(id => ss.registrosDaSessao(registros, sessao).some(r => r.exercicio === id)).length;
        if (!confirm(`Concluir o treino agora? ${feitas} de ${treino.exercicios.length} atividades com registro.`)) return;
        await ss.concluirSessao(sessao, agora()); await mostrar(); sync();
      } })))
    : h('section', { className: 'card' }, h('button', { className: 'iniciar', textContent: 'Iniciar treino', onclick: async () => {
      await ss.iniciarSessao(ficha, treino); await mostrar();
    } }));

  const porId = new Map(dados.exercicios.map(e => [e.id, e]));
  const cards = treino.exercicios.map(id => porId.get(id)).filter(Boolean).map(ex => {
    const meus = registros.filter(r => r.exercicio === ex.id);
    const ultimo = meus.at(-1);
    const deHoje = meus.filter(r => r.data === hoje()).at(-1);
    const tipo = tipoDe(ex);
    const series = campo('Séries', ultimo?.series ?? ex.series);
    const reps = campo('Reps', ultimo?.reps ?? ex.reps);
    const carga = campo('Carga', ultimo?.carga);
    const minutos = campo('Minutos', ultimo?.minutos ?? ex.minutos);
    const segundos = campo('Segundos', ultimo?.segundos ?? ex.segundos);
    const unidade = h('select', {}, h('option', { textContent: 'lb' }), h('option', { textContent: 'kg' }));
    unidade.value = ultimo?.unidade ?? ex.unidade;
    const botao = h('button', { textContent: deHoje ? 'Corrigir' : 'Salvar' });
    const n = c => +c.input.value;
    // por tipo: campos na tela, validação e o que vai no registro
    const modelos = {
      carga: { campos: [series.el, reps.el, carga.el, h('label', {}, 'Un.', unidade)],
        ok: () => carga.input.value && n(series) > 0 && n(reps) > 0,
        dados: () => ({ series: n(series), reps: n(reps), carga: n(carga), unidade: unidade.value }) },
      minutos: { campos: [minutos.el], ok: () => n(minutos) > 0, dados: () => ({ minutos: n(minutos) }) },
      tempo: { campos: [series.el, segundos.el], ok: () => n(series) > 0 && n(segundos) > 0,
        dados: () => ({ series: n(series), segundos: n(segundos) }) },
      reps: { campos: [series.el, reps.el], ok: () => n(series) > 0 && n(reps) > 0,
        dados: () => ({ series: n(series), reps: n(reps) }) },
    };
    const modelo = modelos[tipo] ?? modelos.carga;
    botao.onclick = async () => {
      if (!modelo.ok()) return alert('Preencha todos os campos.');
      await db.salvar({ id: deHoje?.id ?? crypto.randomUUID(), data: hoje(), exercicio: ex.id,
        ...modelo.dados(), ficha: ficha.id, treino: treino.id, atualizado: agora(), pendente: true });
      await mostrar(); sync();
    };
    const el = h('section', { className: deHoje ? 'card feito' : 'card' },
      h('h2', { textContent: ex.nome }),
      h('p', { className: 'sub', textContent: ultimo
        ? `Última: ${descreverRegistro(ultimo, tipo)} (${ultimo.data})`
        : 'Sem registro' }),
      h('div', { className: 'linha' }, ...modelo.campos, botao));
    return { el, feito: !!deHoje };
  });
  // a ficha mantém a ordem; o que já foi feito hoje desce para o fim da tela, abaixo do que falta
  const faltam = cards.filter(c => !c.feito).map(c => c.el);
  const feitos = cards.filter(c => c.feito).map(c => c.el);
  const rotuloFeitos = feitos.length ? [h('p', { className: 'sub secao', textContent: `Feitos hoje (${feitos.length})` })] : [];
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
  return [resumo, cardSessao, abas, ...faltam, ...rotuloFeitos, ...feitos, h('section', { className: 'card linha' }, nome.el, add)];
}

async function telaHistorico() {
  const ficha = await lerFicha();
  const nomes = Object.fromEntries(ficha.exercicios.map(e => [e.id, e.nome]));
  const tipos = Object.fromEntries(ficha.exercicios.map(e => [e.id, tipoDe(e)]));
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
      const texto = r.exercicio === ss.ID_SESSAO
        ? `Treino ${ss.fmtHora(r.inicio)}–${ss.fmtHora(r.fim)} · ${ss.fmtDuracao(new Date(r.fim) - new Date(r.inicio))}`
        : `${nomes[r.exercicio] ?? r.exercicio}: ${descreverRegistro(r, tipos[r.exercicio])}`;
      return h('div', { className: 'linha' }, h('p', { className: 'sub', style: 'flex:1', textContent: texto }), apagar);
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
  await atualizarSessao();
  // uma sincronização em segundo plano não apaga o que está sendo digitado
  if (!forcar && (atual === 'config' || atual === 'fichas' || document.activeElement?.tagName === 'INPUT')) return;
  const telas = { treino: telaTreino,
    fichas: () => telaFichas({ lerFicha, registros: ativos, gravarFicha, depois: async () => { treinoEscolhido = null; await mostrar(); sync(); } }), historico: telaHistorico, config: telaConfig };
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
// a cada segundo: atualiza o tempo da faixa e, passadas 4 h, abre o aviso para concluir o treino
setInterval(() => {
  if (!sessaoAtual) return;
  ss.pintarTempo(sessaoAtual);
  if (!avisoAberto && ss.vencida(sessaoAtual)) { avisoAberto = true; abrirAviso(); }
}, 1000);
navigator.storage?.persist?.();
addEventListener('online', sync);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { mostrar(false); sync(); } });
navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' });
sync();
