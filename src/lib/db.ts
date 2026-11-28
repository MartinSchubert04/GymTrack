// Persistencia en IndexedDB: un solo documento con todos los datos. Años de entrenamientos
// pesan unos pocos MB, asi que no hace falta una tabla por tipo. localStorage queda solo de
// respaldo si IndexedDB no esta (modo privado de algunos navegadores).
const DB = "gymtrack";
const STORE = "kv";
const KEY = "data";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let db: Promise<IDBDatabase> | null = null;
const conn = () => (db ??= open());

export async function load<T>(): Promise<T | null> {
  try {
    const d = await conn();
    return await new Promise((resolve, reject) => {
      const req = d.transaction(STORE).objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  }
}

export async function save<T>(value: T): Promise<void> {
  try {
    const d = await conn();
    await new Promise<void>((resolve, reject) => {
      const tx = d.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem(KEY, JSON.stringify(value));
  }
}

/** Pide que el navegador no borre los datos cuando le falta espacio. */
export async function persist(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
