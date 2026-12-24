// Demos live in the extension's own IndexedDB. Nothing is uploaded anywhere.
let opening;
const db = () => (opening ??= new Promise((resolve, reject) => {
  const req = indexedDB.open('clickwalk', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('demos', { keyPath: 'id' });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
}));

const run = async (mode, op) => {
  const tx = (await db()).transaction('demos', mode);
  const req = op(tx.objectStore('demos'));
  tx.commit(); // a save made while the page is closing or reloading would be dropped without this
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
};

export const saveDemo = (demo) => run('readwrite', (s) => s.put(demo));
export const getDemo = (id) => run('readonly', (s) => s.get(id));
export const listDemos = () => run('readonly', (s) => s.getAll());
export const deleteDemo = (id) => run('readwrite', (s) => s.delete(id));
