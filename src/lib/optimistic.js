export function toggleListItem(items, id, { prepend = true } = {}) {
  const list = Array.isArray(items) ? items : [];
  if (list.includes(id)) return list.filter((item) => item !== id);
  return prepend ? [id, ...list] : [...list, id];
}

export function removeById(items, id) {
  return Array.isArray(items) ? items.filter((item) => item !== id) : [];
}

export function moveItem(items, fromIndex, toIndex) {
  if (!Array.isArray(items)) return items;
  const next = [...items];
  const length = next.length;
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= length || toIndex >= length) return items;
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function replaceId(items, fromId, toId) {
  return Array.isArray(items) ? items.map((id) => (id === fromId ? toId : id)) : items;
}

export function findIndexById(items, id) {
  if (!Array.isArray(items)) return -1;
  return items.findIndex((item) => item?.id === id);
}

export async function runOptimisticMutation({
  applyOptimistic,
  persist,
  rollback,
  onSuccess,
  onError,
  isStale = () => false,
} = {}) {
  applyOptimistic?.();
  try {
    await persist?.();
    if (isStale()) return { ok: false, stale: true };
    onSuccess?.();
    return { ok: true };
  } catch (error) {
    rollback?.();
    onError?.(error);
    throw error;
  }
}

export function createPendingTracker() {
  const pending = new Set();
  return {
    add(key) {
      if (key === undefined || key === null) return;
      pending.add(String(key));
    },
    remove(key) {
      if (key === undefined || key === null) return;
      pending.delete(String(key));
    },
    has(key) {
      return key !== undefined && key !== null && pending.has(String(key));
    },
    clear() {
      pending.clear();
    },
    get size() {
      return pending.size;
    },
  };
}