export interface LocalBookFile {
  id: string;
  title: string;
  author?: string;
  fileName: string;
  fileType: "epub" | "pdf" | "txt";
  size: number;
  data: ArrayBuffer;
  addedAt: string;
  lastPage?: number;
  lastPercent?: number;
  lastChapterIndex?: number;
}

const DB_NAME = "clube_calendario_library";
const STORE_NAME = "books";
const DB_VERSION = 1;

function openLibraryDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveLocalBookFile(book: LocalBookFile): Promise<void> {
  const db = await openLibraryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(book);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listLocalBookFiles(): Promise<Omit<LocalBookFile, "data">[]> {
  const db = await openLibraryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const items = (req.result || []) as LocalBookFile[];
      resolve(
        items
          .map(({ data: _data, ...rest }) => rest)
          .sort((a, b) => (b.addedAt || "").localeCompare(a.addedAt || ""))
      );
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getLocalBookFile(id: string): Promise<LocalBookFile | null> {
  const db = await openLibraryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve((req.result as LocalBookFile) || null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteLocalBookFile(id: string): Promise<void> {
  const db = await openLibraryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateLocalBookPosition(
  id: string,
  pos: { lastPage?: number; lastPercent?: number; lastChapterIndex?: number }
): Promise<void> {
  const existing = await getLocalBookFile(id);
  if (!existing) return;
  await saveLocalBookFile({ ...existing, ...pos });
}
