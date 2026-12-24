// Turns a demo into one HTML file. Only the fields the player needs go into it.
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function publicDemo({ title, steps }) {
  if (!steps.length) throw new Error('This demo has no steps to export');
  return {
    title,
    steps: steps.map(({ image, w, h, cssW, target, caption, redactions, baked }) => {
      if (redactions?.length && !baked) throw new Error('A hidden area was not burned into its picture');
      return { image, w, h, cssW, target, caption };
    }),
  };
}

export function buildHtml(demo, { js, css }) {
  const data = JSON.stringify(publicDemo(demo)).replace(/</g, '\\u003c');
  const code = js.replace(/^export /gm, '').replace(/<\/script/gi, '<\\/script');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(demo.title)}</title>
<style>
html, body { margin: 0; height: 100%; }
#cw { height: 100vh; height: 100dvh; }
${css}</style>
</head>
<body>
<main id="cw" aria-label="${escapeHtml(demo.title)}"></main>
<script type="application/json" id="cw-data">${data}</script>
<script>
${code}
mountPlayer(document.getElementById('cw'), JSON.parse(document.getElementById('cw-data').textContent), { keys: document });
</script>
</body>
</html>
`;
}
