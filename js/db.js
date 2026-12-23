// IndexedDB: "registros" (histórico) e "meta" (ficha)
const abrir = new Promise((ok, erro) => {
  const req = indexedDB.open('academia', 1);
  req.onupgradeneeded = () => {
    req.result.createObjectStore('registros', { keyPath: 'id' });
    req.result.createObjectStore('meta', { keyPath: 'chave' });
  };
  req.onsuccess = () => ok(req.result);
  req.onerror = () => erro(req.error);
});

async function tx(loja, modo, fn) {
  const db = await abrir;
  return new Promise((ok, erro) => {
    const t = db.transaction(loja, modo);
    const req = fn(t.objectStore(loja));
    t.oncomplete = () => ok(req?.result);
    t.onerror = t.onabort = () => erro(t.error);
  });
}

export const todos = () => tx('registros', 'readonly', s => s.getAll());
export const salvar = r => tx('registros', 'readwrite', s => s.put(r));
export const lerMeta = k => tx('meta', 'readonly', s => s.get(k));
export const salvarMeta = v => tx('meta', 'readwrite', s => s.put(v));
