/** Resolves once the page has loaded and the browser is idle, so the 3D never delays it. */
export async function pageIdle() {
  if (document.readyState !== 'complete')
    await new Promise((done) => {
      window.addEventListener('load', done, { once: true })
    })
  // Safari has no requestIdleCallback.
  await new Promise((done) => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(done, { timeout: 2000 })
    else setTimeout(done, 200)
  })
}
