/** Reloads the app on the home page so every screen re-reads the (changed) stored data. */
export function reloadApp(): void {
  window.location.hash = '#/';
  window.location.reload();
}
