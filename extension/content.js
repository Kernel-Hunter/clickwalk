// Runs only while recording. Reports where each click landed; draws nothing on the page.
(() => {
  if (globalThis.cwOn) return;
  globalThis.cwOn = true;
  const clickable = 'a,button,input,select,textarea,label,summary,[role=button],[role=link],[role=menuitem],[role=tab],[role=option],[role=checkbox],[role=switch]';
  let pressed = 0;

  const report = (e) => {
    const node = e.composedPath().find((n) => n instanceof Element);
    if (!node) return;
    let el = node.closest(clickable) || node;
    let box = el.getBoundingClientRect();
    let label = cwLabel(el);
    // A click on a large blank area is about the spot, not the whole container.
    if (box.width * box.height > innerWidth * innerHeight * 0.4) {
      box = { x: e.clientX - 16, y: e.clientY - 16, width: 32, height: 32 };
      label = '';
    }
    try {
      chrome.runtime.sendMessage({
        type: 'cw-click', label, vw: innerWidth, vh: innerHeight,
        rect: { x: box.x, y: box.y, w: box.width, h: box.height },
      }).catch(() => {});
    } catch { /* the extension was reloaded; this page is no longer being recorded */ }
  };

  // pointerdown fires before the page reacts, so the screenshot shows what was clicked.
  addEventListener('pointerdown', (e) => {
    if (!e.isTrusted || e.button !== 0) return;
    pressed = Date.now();
    report(e);
  }, true);
  // Keyboard activation has no pointerdown.
  addEventListener('click', (e) => {
    if (e.isTrusted && e.detail === 0 && Date.now() - pressed > 700) report(e);
  }, true);
})();
