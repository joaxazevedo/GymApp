import { h, campo } from './ui.js';
import { fichaAtiva, letra, dataLocal, somarDias, treinosFeitos } from './ficha.js';

// Tela de fichas: edita a ficha em uso, cria cópias e troca entre elas.
export async function telaFichas({ lerFicha, registros, gravarFicha, depois }) {
  const dados = await lerFicha();
  const ficha = structuredClone(fichaAtiva(dados));
  const feitos = treinosFeitos(await registros(), ficha);
  const revisar = dataLocal() >= ficha.dataRevisao && feitos >= ficha.treinosMinimos;
  const andamento = h('p', { className: 'sub', textContent:
    `${feitos} de ${ficha.treinosMinimos} treinos feitos${revisar ? ' · hora de revisar a ficha' : ''}` });
  const nome = campo('Nome', ficha.nome, 'text');
  const inicio = campo('Início', ficha.dataInicio, 'date');
  const revisao = campo('Revisão', ficha.dataRevisao, 'date');
  const minimo = campo('Treinos mínimos', ficha.treinosMinimos);

  // lê a tela para dentro da cópia; devolve false se algo estiver inválido
  const marcas = new Map();
  const coletar = () => {
    Object.assign(ficha, { nome: nome.input.value.trim(), dataInicio: inicio.input.value,
      dataRevisao: revisao.input.value, treinosMinimos: Math.round(+minimo.input.value) });
    for (const t of ficha.treinos) t.exercicios = marcas.get(t.id).filter(m => m.caixa.checked).map(m => m.id);
  };
  const gravar = async () => {
    const i = dados.fichas.findIndex(f => f.id === ficha.id);
    dados.fichas[i] = ficha;
    await gravarFicha(dados);
    await depois();
  };
  const valida = () => ficha.nome && ficha.dataInicio && ficha.dataRevisao >= ficha.dataInicio
    && ficha.treinosMinimos > 0 && ficha.treinos.every(t => t.exercicios.length);

  const treinos = h('div');
  const desenhar = () => {
    treinos.replaceChildren(...ficha.treinos.map((t, i) => {
      // primeiro os do treino, na ordem dele; depois o restante do catálogo
      const ordem = [...t.exercicios, ...dados.exercicios.map(e => e.id).filter(id => !t.exercicios.includes(id))];
      const lista = ordem.map(id => dados.exercicios.find(e => e.id === id)).filter(Boolean).map(e => ({
        id: e.id, nome: e.nome, caixa: h('input', { type: 'checkbox', checked: t.exercicios.includes(e.id) }) }));
      marcas.set(t.id, lista);
      const remover = h('button', { textContent: 'Remover treino', className: 'sec', onclick: () => {
        coletar(); ficha.treinos.splice(i, 1); desenhar(); } });
      return h('section', { className: 'card' }, h('h2', { textContent: `Treino ${letra(i)}` }),
        ...lista.map(m => h('label', { className: 'opcao' }, m.caixa, m.nome)),
        ...(ficha.treinos.length > 1 ? [remover] : []));
    }));
  };
  desenhar();

  const novoTreino = h('button', { textContent: 'Adicionar treino', className: 'sec', onclick: () => {
    coletar(); ficha.treinos.push({ id: crypto.randomUUID(), exercicios: [] }); desenhar(); } });
  const salvar = h('button', { textContent: 'Salvar ficha', onclick: async () => {
    coletar();
    if (!valida()) return alert('Confira nome, datas (revisão após o início), mínimo e se cada treino tem exercício.');
    await gravar(); alert('Ficha salva.');
  } });
  const copiar = h('button', { textContent: 'Nova ficha (copiar esta)', className: 'sec', onclick: async () => {
    if (!confirm('Criar uma ficha nova a partir desta e passar a usá-la? Alterações não salvas são descartadas.')) return;
    const nova = structuredClone(fichaAtiva(dados));
    Object.assign(nova, { id: crypto.randomUUID(), nome: `Ficha ${dados.fichas.length + 1}`,
      dataInicio: dataLocal(), dataRevisao: somarDias(dataLocal(), 56) });
    dados.fichas.push(nova); dados.ativa = nova.id;
    await gravarFicha(dados); await depois();
  } });

  const seletor = h('select', {}, ...dados.fichas.map(f => h('option', { value: f.id, textContent: f.nome })));
  seletor.value = ficha.id;
  seletor.onchange = async () => { dados.ativa = seletor.value; await gravarFicha(dados); await depois(); };

  return [
    h('section', { className: 'card' }, h('label', {}, 'Ficha em uso', seletor),
      nome.el, inicio.el, revisao.el, minimo.el, andamento),
    treinos,
    h('div', { className: 'acoes' }, novoTreino, salvar, copiar),
  ];
}
