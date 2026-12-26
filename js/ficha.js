const ex = (id, nome) => ({ id, nome, series: 2, reps: 12, unidade: 'lb' });

// "tipo" do exercício: carga (padrão), minutos (caminhada), tempo (prancha: séries x segundos), reps (sem carga)
export const tipoDe = e => e?.tipo ?? 'carga';
export function descreverRegistro(r, tipo = 'carga') {
  if (tipo === 'minutos') return `${r.minutos} min`;
  if (tipo === 'tempo') return `${r.series}x${r.segundos} s`;
  if (tipo === 'reps') return `${r.series}x${r.reps}`;
  return `${r.series}x${r.reps} · ${r.carga} ${r.unidade}`;
}

export const fichaPadrao = {
  chave: 'ficha', atualizado: '1970-01-01T00:00:00Z', pendente: false,
  exercicios: [
    { id: 'caminhada-inicial', nome: "Caminhada inicial (marche d'échauffement / warm-up walk)", tipo: 'minutos', minutos: 10 },
    ex('leg-press', 'Leg press (presse à cuisses / leg press)'),
    ex('chest-press', 'Supino na máquina (développé à la machine / chest press)'),
    ex('lat-pulldown', 'Puxada na frente (tirage poitrine à la poulie haute / lat pulldown)'),
    ex('seated-row', 'Remada sentada (tirage horizontal assis / seated row)'),
    { ...ex('shoulder-press', 'Desenvolvimento de ombros (développé épaules / shoulder press)'), unidade: 'kg' },
    ex('leg-curl', 'Flexora (flexion des jambes / leg curl)'),
    ex('rdl', 'Terra romeno com halteres (soulevé de terre roumain / Romanian deadlift)'),
    { id: 'prancha', nome: 'Prancha (planche / plank)', tipo: 'tempo', series: 2, segundos: 30 },
    { id: 'abdominais', nome: 'Abdominais (abdominaux / crunch)', tipo: 'reps', series: 2, reps: 20 },
    { id: 'caminhada-final', nome: 'Caminhada final (marche de récupération / cool-down walk)', tipo: 'minutos', minutos: 10 },
  ],
};

export const dataLocal = (d = new Date()) => d.toLocaleDateString('sv-SE'); // AAAA-MM-DD
export const somarDias = (iso, dias) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + dias); return dataLocal(d); };
export const letra = i => String.fromCharCode(65 + i);

// Converte o formato antigo (uma lista só) em fichas com treinos. Não muda "atualizado".
export function migrar(f) {
  if (f.fichas) return f;
  const { dataInicio = dataLocal(), dataRevisao, treinosMinimos = 24, ...resto } = f;
  return { ...resto, ativa: 'f1', fichas: [{ id: 'f1', nome: 'Ficha 1', dataInicio,
    dataRevisao: dataRevisao ?? somarDias(dataInicio, 56), treinosMinimos,
    treinos: [{ id: 't1', exercicios: f.exercicios.map(e => e.id) }] }] };
}

export const fichaAtiva = f => f.fichas.find(x => x.id === f.ativa) ?? f.fichas[0];

// registros antigos não têm "ficha": pertencem à primeira
export const registrosDaFicha = (registros, ficha) =>
  registros.filter(r => (r.ficha ?? 'f1') === ficha.id && r.data >= ficha.dataInicio);

export const treinosFeitos = (registros, ficha) => new Set(registrosDaFicha(registros, ficha).map(r => r.data)).size;

// hoje: o treino já começado; senão, o seguinte ao último feito
export function treinoSugerido(registros, ficha, hoje) {
  const ultimo = registrosDaFicha(registros, ficha).filter(r => !r.apagado).at(-1);
  const i = ficha.treinos.findIndex(t => t.id === (ultimo?.treino ?? 't1'));
  if (!ultimo || i < 0) return ficha.treinos[0].id;
  return ficha.treinos[ultimo.data === hoje ? i : (i + 1) % ficha.treinos.length].id;
}
