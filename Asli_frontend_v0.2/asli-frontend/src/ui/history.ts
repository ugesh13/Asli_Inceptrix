export interface SavedEntry {
  check_id: string;
  access_token: string;
  verdict_label: string;
  created_at: string;
  expires_at: string;
}

const KEY = "asli_saved_history";

export function loadHistory(): SavedEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const now = Date.now();
    const list = (JSON.parse(raw) as SavedEntry[]).filter((e) => new Date(e.expires_at).getTime() > now);
    if (list.length !== (JSON.parse(raw) as SavedEntry[]).length) {
      localStorage.setItem(KEY, JSON.stringify(list));
    }
    return list;
  } catch {
    return [];
  }
}

export function addHistory(entry: SavedEntry): void {
  try {
    const list = loadHistory().filter((e) => e.check_id !== entry.check_id);
    list.unshift(entry);
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    /* private mode / quota */
  }
}

export function removeHistory(check_id: string): void {
  try {
    const list = loadHistory().filter((e) => e.check_id !== check_id);
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}
