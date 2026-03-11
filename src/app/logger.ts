// ── Activity Logger ──────────────────────────────────────────────
// Stores up to 180 days of compact action logs in localStorage.
// Format: {ts, who, action, page}

const LOG_KEY = "planner_log_v1";
const MAX_DAYS = 180;

export interface LogEntry {
  id: string;
  ts: string;      // ISO timestamp
  who: string;     // employee name
  whoId: string;   // employee id
  action: string;  // brief action description
  page: string;    // tab/page name (human-readable)
}

function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

export function loadLog(): LogEntry[] {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    if (!raw) return [];
    const entries: LogEntry[] = JSON.parse(raw);
    // Purge entries older than 180 days
    const cutoff = Date.now() - MAX_DAYS * 24 * 60 * 60 * 1000;
    return entries.filter(e => new Date(e.ts).getTime() > cutoff);
  } catch { return []; }
}

function saveLog(entries: LogEntry[]) {
  // Keep max 2000 entries total
  const trimmed = entries.slice(-2000);
  try { localStorage.setItem(LOG_KEY, JSON.stringify(trimmed)); } catch {}
}

export function logAction(who: string, whoId: string, action: string, page: string) {
  const entries = loadLog();
  entries.push({ id: genId(), ts: new Date().toISOString(), who, whoId, action, page });
  saveLog(entries);
}

// Convenience: format timestamp to readable string
export function fmtTs(ts: string): string {
  const d = new Date(ts);
  const date = `${String(d.getDate()).padStart(2,"0")}.${String(d.getMonth()+1).padStart(2,"0")}.${d.getFullYear()}`;
  const time = `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
  return `${date} ${time}`;
}
