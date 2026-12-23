// cria elementos sem innerHTML (nada digitado vira HTML)
export function h(tag, props = {}, ...filhos) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...filhos);
  return el;
}
export function campo(rotulo, valor, tipo = 'number') {
  const input = h('input', { type: tipo, value: valor ?? '' });
  if (tipo === 'number') { input.inputMode = 'decimal'; input.step = 'any'; input.min = 0; }
  return { input, el: h('label', {}, rotulo, input) };
}
