export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function validTime(value: string): boolean { return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value); }
export function upsertEntry<T extends {id: string}>(items: T[], entry: T): T[] {
  return items.some(x => x.id === entry.id) ? items.map(x => x.id === entry.id ? entry : x) : [entry, ...items];
}
export async function persistVerified(key: string, value: unknown, storage: Pick<Storage,'setItem'|'getItem'>, backup: (key: string, value: unknown) => Promise<boolean>): Promise<void> {
  let local = false;
  try { const serialized = JSON.stringify(value); storage.setItem(key, serialized); local = storage.getItem(key) === serialized; } catch { /* fallback */ }
  if (local) await backup(key, value).catch(() => false);
  if (!local) throw new Error('No se pudo guardar en el dispositivo. Revisa el espacio disponible.');
}
