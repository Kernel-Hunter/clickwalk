// Chrome allows about two captureVisibleTab calls a second and rejects the rest.
export async function captureWithRetry(capture, { tries = 6, wait = 550, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  for (let i = 1; ; i++) {
    try {
      return await capture();
    } catch (error) {
      if (i >= tries) throw error;
      await sleep(wait);
    }
  }
}
