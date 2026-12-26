// Treino ativo: marca o início, mostra a faixa com o tempo e, depois de 4 h aberto, pergunta se conclui.
// A sessão em andamento fica só neste aparelho (meta "sessao"). Ao concluir, vira um registro
// (exercicio "__sessao") que sincroniza como os demais e aparece no histórico.
import * as db from './db.js';
import { h } from './ui.js';
import { dataLocal } from './ficha.js';

export const ID_SESSAO = '__sessao';
export const LIMITE_MS = 4 * 60 * 60 * 1000; // aberto por mais que isso: pergunta o que fazer
const ADIAR_MS = 60 * 60 * 1000;             // "Completar atividades" silencia o aviso por 1 h

const agora = () => new Date().toISOString();
const ms = iso => new Date(iso).getTime();

export const fmtHora = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const fmtDataHora = iso => new Date(iso).toLocaleString('pt-BR',
  { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
export const fmtDuracao = t => {
  const s = Math.max(0, Math.floor(t / 1000)), p = n => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}`;
};

export const lerSessao = async () => { const s = await db.lerMeta('sessao'); return s?.ativa ? s : null; };
export const iniciarSessao = (ficha, treino) =>
  db.salvarMeta({ chave: 'sessao', ativa: true, inicio: agora(), ficha: ficha.id, treino: treino.id });
export const adiarAviso = async s => db.salvarMeta({ ...s, adiadoEm: agora() });

export async function concluirSessao(s, fim) {
  await db.salvar({ id: crypto.randomUUID(), data: dataLocal(new Date(s.inicio)), exercicio: ID_SESSAO,
    inicio: s.inicio, fim, ficha: s.ficha, treino: s.treino, atualizado: agora(), pendente: true });
  await db.salvarMeta({ chave: 'sessao', ativa: false });
}

export const vencida = s => !!s && Date.now() - ms(s.inicio) > LIMITE_MS
  && (!s.adiadoEm || Date.now() - ms(s.adiadoEm) > ADIAR_MS);

// registros feitos desde que o treino começou (o registro da própria sessão não conta)
export const registrosDaSessao = (registros, s) =>
  registros.filter(r => r.exercicio !== ID_SESSAO && r.atualizado >= s.inicio);
export const ultimoRegistro = (registros, s) =>
  registrosDaSessao(registros, s).map(r => r.atualizado).sort().at(-1) ?? null;
export function pendencias(dados, treino, registros, s) {
  const feitos = new Set(registrosDaSessao(registros, s).map(r => r.exercicio));
  return treino.exercicios.filter(id => !feitos.has(id))
    .map(id => (dados.exercicios.find(e => e.id === id)?.nome ?? id).split(' (')[0]);
}

// ---- visual do treino ativo (as cores ficam em styles.css, sob body.treino-ativo) ----
function faixa() {
  let el = document.querySelector('#faixa');
  if (!el) {
    el = h('div', { id: 'faixa', hidden: true }, h('span', { className: 'ponto' }),
      h('b', { textContent: 'Treino ativo' }), h('span', { id: 'faixa-info' }));
    document.body.prepend(el);
  }
  return el;
}

export function pintarTempo(s) {
  const info = document.querySelector('#faixa-info');
  if (info) info.textContent = `desde ${fmtHora(s.inicio)} · ${fmtDuracao(Date.now() - ms(s.inicio))}`;
}

export function pintar(s) {
  document.body.classList.toggle('treino-ativo', !!s);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', s ? '#b3001b' : '#111418');
  faixa().hidden = !s;
  if (s) pintarTempo(s);
}

// ---- tela de aviso: treino aberto há mais de 4 h ----
export function mostrarAviso({ sessao, faltam, ultimo, concluir, completar }) {
  const fechar = () => document.querySelector('#aviso')?.remove();
  const acao = fn => async () => { fechar(); await fn(); };
  const botoes = [];
  if (ultimo) botoes.push(h('button', { textContent: `Concluir às ${fmtHora(ultimo)} (último registro)`,
    onclick: acao(() => concluir(ultimo)) }));
  botoes.push(h('button', { textContent: 'Concluir agora', className: ultimo ? 'sec' : '',
    onclick: acao(() => concluir(agora())) }));
  botoes.push(h('button', { textContent: 'Completar atividades', className: 'sec', onclick: acao(completar) }));
  fechar();
  document.body.append(h('div', { id: 'aviso' }, h('div', { className: 'caixa' },
    h('h2', { textContent: 'Treino aberto há mais de 4 h' }),
    h('p', { className: 'sub', textContent:
      `Iniciado ${fmtDataHora(sessao.inicio)} · ${fmtDuracao(Date.now() - ms(sessao.inicio))} atrás.` }),
    h('p', { textContent: faltam.length
      ? `Ainda sem registro: ${faltam.join(', ')}.`
      : 'Todas as atividades do treino têm registro.' }),
    h('div', { className: 'acoes' }, ...botoes))));
}
