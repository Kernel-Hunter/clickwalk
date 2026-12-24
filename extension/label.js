// Classic script: runs in the page before content.js. Never reads what someone typed.
globalThis.cwLabel = (el) => {
  const attr = (n) => (el.getAttribute(n) || '').trim();
  const tag = el.tagName;
  const type = attr('type').toLowerCase();
  const typed = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  let name = attr('aria-label') || attr('alt') || attr('title');
  if (!name && tag === 'INPUT' && ['submit', 'button', 'reset'].includes(type)) name = String(el.value || '');
  if (!name && typed) name = attr('placeholder') || String(el.labels?.[0]?.innerText || '');
  if (!name && !typed) name = String(el.innerText || '');
  // Tab counters often come twice, once for screen readers: "Issues 3 (3)".
  name = name.replace(/\s+/g, ' ').trim().replace(/ (\d+) ?\(\1\)$/, '');
  return name.length > 60 ? '' : name;
};
