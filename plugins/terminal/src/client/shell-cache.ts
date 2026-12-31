/**
 * Gives Dispatch its cached page back.
 *
 * Its service worker keeps the last page navigated to as "/", to show while
 * the server is down. It takes every navigation for the app, this window's
 * too, and the app would then come up as an empty terminal window during an
 * update. The worker does not wait for its own write, hence the later looks.
 */
export async function restoreShell(isOurs: (html: string) => boolean, waits = [0, 250, 1000, 3000]): Promise<void> {
  // Without a worker in charge of this page there was nobody to store it.
  if (!navigator.serviceWorker?.controller) return;
  for (const wait of waits) {
    await new Promise((r) => setTimeout(r, wait));
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      const page = await cache.match("/");
      if (!page || !isOurs(await page.text())) continue;
      // First, so that if the app cannot be had now, the worker says so itself.
      await cache.delete("/");
      const app = await fetch("/", { cache: "no-store" });
      if (app.ok) await cache.put("/", app);
      return;
    }
  }
}
