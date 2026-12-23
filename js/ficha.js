const ex = (id, nome) => ({ id, nome, series: 2, reps: 12, unidade: 'lb' });
export const fichaPadrao = {
  chave: 'ficha', atualizado: '1970-01-01T00:00:00Z', pendente: false,
  exercicios: [
    ex('leg-press', 'Leg press (presse à cuisses / leg press)'),
    ex('chest-press', 'Supino na máquina (développé à la machine / chest press)'),
    ex('lat-pulldown', 'Puxada na frente (tirage poitrine à la poulie haute / lat pulldown)'),
    ex('seated-row', 'Remada sentada (tirage horizontal assis / seated row)'),
    { ...ex('shoulder-press', 'Desenvolvimento de ombros (développé épaules / shoulder press)'), unidade: 'kg' },
    ex('leg-curl', 'Flexora (flexion des jambes / leg curl)'),
    ex('rdl', 'Terra romeno com halteres (soulevé de terre roumain / Romanian deadlift)'),
  ],
};
