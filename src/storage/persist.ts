const ASKED_KEY = 'vb.persistAsked';
let asked = false;

/**
 * Asks the browser not to evict our data. Called once, after the first enrollment.
 * Never throws: persistence is best effort.
 */
export async function requestPersistOnce(): Promise<boolean> {
  if (asked) return false;
  asked = true;
  try {
    if (window.localStorage.getItem(ASKED_KEY)) return false;
    window.localStorage.setItem(ASKED_KEY, '1');
  } catch {
    /* storage blocked: still ask once per page load */
  }
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
    if (await navigator.storage.persisted?.()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/** Test helper. */
export function resetPersistFlagForTests(): void {
  asked = false;
}
