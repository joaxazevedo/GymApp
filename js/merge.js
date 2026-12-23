// Une duas listas por id; vence a alteração mais recente.
export function unir(locais, remotos) {
  const mapa = new Map(remotos.map(r => [r.id, r]));
  for (const l of locais) {
    const r = mapa.get(l.id);
    if (!r || l.atualizado >= r.atualizado) mapa.set(l.id, l);
  }
  return [...mapa.values()].sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
}
export const limpar = ({ pendente, ...r }) => r;
