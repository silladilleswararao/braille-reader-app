import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import {normalizeLanguageCode} from '../config/languages';
import type {HistoryEntry, LanguageCode} from '../types/app';

const LOCAL_HISTORY_KEY = 'sparsha_history_v1';
const MAX_HISTORY_ITEMS = 20;

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

let supabaseClient: SupabaseClient | null = null;

if (supabaseUrl && supabaseAnonKey) {
  supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
}

export function isSupabaseConfigured(): boolean {
  return supabaseClient !== null;
}

function readLocalHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as HistoryEntry[]).slice(0, MAX_HISTORY_ITEMS).map((item) => ({
      ...item,
      language: normalizeLanguageCode(item.language),
    }));
  } catch {
    return [];
  }
}

function writeLocalHistory(entries: HistoryEntry[]): void {
  try {
    localStorage.setItem(
      LOCAL_HISTORY_KEY,
      JSON.stringify(entries.slice(0, MAX_HISTORY_ITEMS)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadHistory(): Promise<HistoryEntry[]> {
  const localItems = readLocalHistory();

  if (!supabaseClient || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return localItems;
  }

  try {
    const {data, error} = await supabaseClient
      .from('history')
      .select('id, content, language, source, created_at')
      .order('created_at', {ascending: false})
      .limit(MAX_HISTORY_ITEMS);

    if (error || !data) {
      return localItems;
    }

    const remoteItems: HistoryEntry[] = data.map((row) => ({
      id: String(row.id),
      content: String(row.content ?? ''),
      language: normalizeLanguageCode(typeof row.language === 'string' ? row.language : null),
      source:
        row.source === 'scan' ||
        row.source === 'type' ||
        row.source === 'paste' ||
        row.source === 'dictation'
          ? row.source
          : 'type',
      createdAt: String(row.created_at ?? new Date().toISOString()),
    }));

    writeLocalHistory(remoteItems);
    return remoteItems;
  } catch {
    return localItems;
  }
}

export async function saveHistoryEntry(
  content: string,
  language: LanguageCode,
  source: HistoryEntry['source'],
): Promise<HistoryEntry[]> {
  const trimmed = content.trim();
  if (!trimmed) return readLocalHistory();

  const normalizedLang = normalizeLanguageCode(language);
  const existing = readLocalHistory();
  if (existing[0]?.content === trimmed) {
    return existing;
  }

  const newEntry: HistoryEntry = {
    id:
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    content: trimmed,
    language: normalizedLang,
    source,
    createdAt: new Date().toISOString(),
  };

  const updated = [newEntry, ...existing].slice(0, MAX_HISTORY_ITEMS);
  writeLocalHistory(updated);

  if (supabaseClient && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      await supabaseClient.from('history').insert({
        id: newEntry.id,
        content: newEntry.content,
        language: newEntry.language,
        source: newEntry.source,
        created_at: newEntry.createdAt,
      });
    } catch {
      // Offline or table not configured — local copy is already saved safely
    }
  }

  return updated;
}

export async function deleteHistoryEntry(id: string): Promise<HistoryEntry[]> {
  const updated = readLocalHistory().filter((item) => item.id !== id);
  writeLocalHistory(updated);

  if (supabaseClient && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      await supabaseClient.from('history').delete().eq('id', id);
    } catch {
      // Ignore remote deletion errors when offline
    }
  }

  return updated;
}
