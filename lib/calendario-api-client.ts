export interface ReadingDay {
  id: number;
  day: number;
  month: number;
  year: number;
  start_date: string;
  end_date?: string;
  book_name: string;
  status: string;
  email: string;
  user_id: number;
  rating?: number;
  cover_url?: string;
  total_pages?: number;
  genre?: string;
}

export interface Book {
  book_name: string;
  cover_url?: string;
  rating: number;
  start_date?: string;
  end_date?: string;
  total_pages?: number;
  id?: number;
  book_id?: number;
}

export interface ShelfList {
  id: number;
  name: string;
  bookIds: number[];
}

export interface ShelfData {
  lists: ShelfList[];
  favoriteBookIds: number[];
}

export type ShelfAction =
  | { action: "create-list"; name: string }
  | { action: "delete-list"; listId: number }
  | { action: "set-favorite"; bookId: number; included: boolean }
  | { action: "set-list-book"; listId: number; bookId: number; included: boolean };

export async function getShelfData(signal?: AbortSignal): Promise<ShelfData> {
  const response = await fetch("/api/calendario/shelf", { cache: "no-store", signal });
  if (!response.ok) throw new Error("Não foi possível carregar listas e favoritos.");
  return response.json();
}

export async function updateShelf(data: ShelfAction): Promise<void> {
  const response = await fetch("/api/calendario/shelf", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || "Não foi possível atualizar a estante.");
  }
}

const readingDataCache = new Map<string, { expires: number; data: any }>();
const READING_DATA_CACHE_TTL = 5 * 60_000;

function getReadingDataCacheKey(email: string, year: number, isRetrospective: boolean, month?: number, includeAllYears?: boolean, bookName?: string, minimal?: boolean) {
  return `calendario:readingData:v1:${email.toLowerCase()}:${year}:${isRetrospective}:${month ?? 0}:${includeAllYears ? 1 : 0}:${bookName ?? ''}:${minimal ? 1 : 0}`;
}

function getLocalStorageCacheKey(cacheKey: string) {
  return `__calendario_cache__:${cacheKey}`;
}

function loadReadingDataCache(cacheKey: string) {
  const cached = readingDataCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) {
    return cached.data;
  }

  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(getLocalStorageCacheKey(cacheKey));
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.expires > Date.now() && parsed?.data) {
          readingDataCache.set(cacheKey, { expires: parsed.expires, data: parsed.data });
          return parsed.data;
        }
      }
    } catch {
      // ignore
    }
  }

  return null;
}

function saveReadingDataCache(cacheKey: string, data: any) {
  const expires = Date.now() + READING_DATA_CACHE_TTL;
  readingDataCache.set(cacheKey, { expires, data });
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getLocalStorageCacheKey(cacheKey), JSON.stringify({ expires, data }));
    } catch {
      // ignore
    }
  }
}

function removeReadingDataCache(cacheKey: string) {
  readingDataCache.delete(cacheKey);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(getLocalStorageCacheKey(cacheKey));
    } catch {
      // ignore
    }
  }
}

export function invalidateReadingDataCache(email: string, _year?: number, _month?: number) {
  const normalizedEmail = email.toLowerCase();
  const prefix = `calendario:readingData:v1:${normalizedEmail}:`;
  for (const key of Array.from(readingDataCache.keys())) {
    if (!key.startsWith(prefix)) continue;
    removeReadingDataCache(key);
  }
  if (typeof window !== 'undefined') {
    try {
      const storagePrefix = getLocalStorageCacheKey(prefix);
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const key = window.localStorage.key(i);
        if (key?.startsWith(storagePrefix)) window.localStorage.removeItem(key);
      }
    } catch (error) {
      console.error("Erro ao invalidar cache de leitura:", error);
    }
  }
}

export async function getReadingData(
  email: string,
  year: number,
  isRetrospective: boolean = false,
  signal?: AbortSignal,
  month?: number,
  includeAllYears: boolean = false,
  bookName?: string,
  minimal: boolean = false
): Promise<any> {
  const cacheKey = getReadingDataCacheKey(email, year, isRetrospective, month, includeAllYears, bookName, minimal);
  const cached = loadReadingDataCache(cacheKey);
  if (cached) {
    return cached;
  }

  let url = `/api/calendario/reading-data?email=${encodeURIComponent(email.toLowerCase())}&year=${year}&isRetrospective=${isRetrospective}&includeAllYears=${includeAllYears}&minimal=${minimal}`;
  if (month) url += `&month=${month}`;
  if (bookName) url += `&bookName=${encodeURIComponent(bookName)}`;

  const response = await fetch(url, { signal, cache: 'no-store' });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Erro ao buscar dados");
  }

  const data = await response.json();
  saveReadingDataCache(cacheKey, data);
  return data;
}

export async function getReadingSummary(email: string, year: number): Promise<any> {
  const url = `/api/calendario/reading-summary?email=${encodeURIComponent(email.toLowerCase())}&year=${year}`;
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Erro ao buscar resumo');
  }
  return response.json();
}

export async function updateUserGoal(email: string, goal: number, currentYear: number) {
  const response = await fetch("/api/calendario/reading-data", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "SET_GOAL",
      email: email.toLowerCase(),
      goal,
      year: currentYear
    }),
  });
  if (!response.ok) throw new Error("Erro ao salvar meta");
  invalidateReadingDataCache(email, currentYear);
  return response.json();
}

export async function saveReadingDay(
  email: string,
  year: number,
  month: number,
  day: number,
  startDate: string,
  endDate: string,
  bookName: string,
  action: "START_READING" | "FINISH_READING",
  coverUrl?: string,
  author?: string,
  genre?: string,
  totalPages?: number
) {
  const response = await fetch("/api/calendario/reading-data", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: email.toLowerCase(),
      year,
      month,
      day,
      startDate,
      endDate,
      bookName,
      author,
      genre,
      action,
      coverUrl,
      totalPages: Number(totalPages) || 0
    }),
  });
  if (!response.ok) throw new Error("Erro ao salvar dados");
  invalidateReadingDataCache(email, year, month);
  return response.json();
}

export async function saveReview(email: string, bookName: string, rating: number, coverUrl: string, totalPages?: number) {
  const response = await fetch("/api/calendario/reading-data", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: email.toLowerCase(),
      bookName,
      rating,
      coverUrl,
      totalPages: Number(totalPages) || 0,
      action: "UPDATE_REVIEW"
    }),
  });
  if (!response.ok) throw new Error("Erro ao salvar avaliação");
  invalidateReadingDataCache(email);
  return response.json();
}

export async function editReading(
  email: string,
  oldBookName: string,
  updates: {
    bookName?: string,
    author?: string | null,
    pages?: number | null,
    rating?: number | null,
    notes?: string | null,
    coverUrl?: string | null,
    genre?: string | null,
    format?: string | null,
    owned?: boolean | null,
    status?: string | null,
    year?: number | null,
    startDate?: string | null,
    endDate?: string | null
  }
) {
  const body = {
    action: 'EDIT_READING',
    email: email.toLowerCase(),
    oldBookName,
    bookName: updates.bookName || oldBookName,
    author: updates.author,
    pages: updates.pages,
    rating: updates.rating,
    notes: updates.notes,
    cover_url: updates.coverUrl,
    genre: updates.genre || null,
    format: updates.format || null,
    owned: updates.owned === true,
    status: updates.status,
    year: updates.year,
    startDate: updates.startDate || null,
    endDate: updates.endDate || null
  };

  const response = await fetch('/api/calendario/reading-data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw new Error('Erro ao editar leitura');
  invalidateReadingDataCache(email);
  return response.json();
}

export async function setReadingStatus(
  email: string,
  bookName: string,
  status: 'planejado' | 'lendo' | 'lido' | 'abandonado',
  year?: number
) {
  const response = await fetch('/api/calendario/reading-data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'SET_STATUS',
      email: email.toLowerCase(),
      bookName,
      status,
      year: year || new Date().getFullYear(),
    }),
  });
  if (!response.ok) throw new Error('Erro ao atualizar status do livro');
  invalidateReadingDataCache(email);
  return response.json();
}

export async function planReading(
  email: string,
  bookName: string,
  author?: string,
  startDate?: string | null,
  year?: number,
  month?: number,
  coverUrl?: string,
  totalPages?: number,
  format?: string,
  owned?: boolean,
  notes?: string,
  genre?: string
) {
  const now = new Date();
  const effectiveYear = year || now.getFullYear();
  const effectiveMonth = month || (now.getMonth() + 1);

  const response = await fetch("/api/calendario/reading-data", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: email.toLowerCase(),
      bookName,
      author,
      startDate: startDate || null,
      year: effectiveYear,
      month: effectiveMonth,
      coverUrl: coverUrl || null,
      totalPages: Number(totalPages) || 0,
      action: "PLAN_READING",
      format: format || null,
      owned: owned === true,
      notes: notes || null,
      genre: genre || null
    }),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Erro ao salvar planejado");
  }
  invalidateReadingDataCache(email, effectiveYear, effectiveMonth);
  return response.json();
}

export async function deleteReading(email: string, bookName: string) {
  const response = await fetch('/api/calendario/reading-data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'DELETE_READING', email: email.toLowerCase(), bookName })
  });
  if (!response.ok) throw new Error('Erro ao excluir leitura');
  invalidateReadingDataCache(email);
  return response.json();
}
