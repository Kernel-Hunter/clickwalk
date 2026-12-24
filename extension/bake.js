// Re-encodes a screenshot for export and paints hidden areas into its pixels,
// so what you hid is not in the file at all.
const load = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('A screenshot could not be read'));
  img.src = src;
});

export async function bake(step) {
  const img = await load(step.image);
  const k = Math.min(1, 2560 / img.naturalWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * k);
  canvas.height = Math.round(img.naturalHeight * k);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const r of step.redactions ?? []) {
    const x = Math.floor(r.x * canvas.width), y = Math.floor(r.y * canvas.height);
    const w = Math.ceil((r.x + r.w) * canvas.width) - x, h = Math.ceil((r.y + r.h) * canvas.height) - y;
    // One flat colour, the average of the area: nothing to reverse.
    const one = document.createElement('canvas');
    one.width = one.height = 1;
    one.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, 1, 1);
    const [red, green, blue] = one.getContext('2d').getImageData(0, 0, 1, 1).data;
    ctx.fillStyle = `rgb(${red} ${green} ${blue})`;
    ctx.fillRect(x, y, w, h);
  }
  return { ...step, image: canvas.toDataURL('image/webp', 0.86), w: canvas.width, h: canvas.height, baked: true };
}
