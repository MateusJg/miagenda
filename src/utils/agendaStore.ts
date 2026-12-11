export const SNAPSHOT_KEY = 'miagenda_snapshot_v108';
export type Snapshot = Record<string, unknown>;
export function createAgendaStore(initial: Snapshot, storage: Pick<Storage,'setItem'|'getItem'>, backup: (snapshot: Snapshot)=>Promise<boolean>) {
  let current = initial;
  let queue = Promise.resolve(true);
  return {
    get: () => {
      const raw = storage.getItem(SNAPSHOT_KEY);
      if (raw) { const saved = JSON.parse(raw); if (saved && typeof saved === 'object' && !Array.isArray(saved)) current = {...current, ...saved}; }
      return current;
    },
    commit(patch: Snapshot) {
      const rawPrevious = storage.getItem(SNAPSHOT_KEY);
      const latest = rawPrevious ? JSON.parse(rawPrevious) : current;
      const next = {...current, ...latest, ...patch};
      const raw = JSON.stringify(next);
      storage.setItem(SNAPSHOT_KEY, raw);
      if (storage.getItem(SNAPSHOT_KEY) !== raw) throw new Error('No se pudo verificar el almacenamiento local.');
      current = next;
      queue = queue.catch(()=>false).then(()=>backup(next)).catch(()=>false);
      return next;
    },
    flush: () => queue,
  };
}
export function chooseSnapshot(local: Snapshot, remote: Snapshot, keys: string[]): Snapshot {
  const result: Snapshot = {};
  for (const key of keys) result[key] = local[key] ?? remote[key];
  return result;
}
