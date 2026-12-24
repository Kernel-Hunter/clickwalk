import { captureWithRetry } from './capture.js';
import { newDemo, stepFromClick } from './model.js';
import { deleteDemo, getDemo, saveDemo } from './store.js';

const SCRIPTS = ['label.js', 'content.js'];
let queue = Promise.resolve();

const recording = async () => (await chrome.storage.session.get('rec')).rec;

const badge = async (text, title = 'Clickwalk') => {
  await chrome.action.setBadgeBackgroundColor({ color: '#ffb000' });
  await chrome.action.setBadgeText({ text });
  await chrome.action.setTitle({ title });
};

async function shoot({ tabId, windowId }) {
  const image = await captureWithRetry(async () => {
    if (!(await chrome.tabs.get(tabId)).active) throw new Error('The recorded tab was not in front');
    return chrome.tabs.captureVisibleTab(windowId, { format: 'jpeg', quality: 92 });
  });
  const bitmap = await createImageBitmap(await (await fetch(image)).blob());
  return { image, w: bitmap.width, h: bitmap.height };
}

// Capture at once, then save in click order.
function record(rec, click) {
  const shot = shoot(rec);
  shot.catch(() => {});
  queue = queue.then(async () => {
    const frame = await shot;
    const demo = await getDemo(rec.demoId);
    demo.steps.push(stepFromClick({ ...frame, cssW: click.vw, cssH: click.vh, rect: click.rect, label: click.label }));
    await saveDemo(demo);
    await badge(String(demo.steps.length), 'Clickwalk is recording');
  }).catch(async (error) => {
    await chrome.storage.session.set({ missed: error.message });
    await badge('!', `A step was not captured: ${error.message}`);
  });
  return queue;
}

async function start(tabId) {
  const tab = await chrome.tabs.get(tabId);
  if (!/^(https?|file):/.test(tab.url ?? '')) throw new Error('Open a web page first. Chrome does not let extensions record its own pages.');
  await chrome.scripting.unregisterContentScripts();
  await chrome.scripting.registerContentScripts([{ id: 'cw', matches: ['<all_urls>'], js: SCRIPTS, runAt: 'document_start', persistAcrossSessions: false }]);
  await chrome.scripting.executeScript({ target: { tabId }, files: SCRIPTS });
  const demo = newDemo(tab.title || 'Untitled demo');
  await saveDemo(demo);
  await chrome.storage.session.remove('missed');
  await chrome.storage.session.set({ rec: { tabId, windowId: tab.windowId, demoId: demo.id } });
  await badge('REC', 'Clickwalk is recording');
}

async function stop({ finalFrame = true } = {}) {
  const rec = await recording();
  if (!rec) return;
  await chrome.storage.session.remove('rec');
  await chrome.scripting.unregisterContentScripts();
  await queue;
  const demo = await getDemo(rec.demoId);
  await badge('');
  if (!demo.steps.length) return deleteDemo(demo.id);
  // One more picture, so the viewer sees what the last click did.
  if (finalFrame) {
    try {
      const [{ result: cssW }] = await chrome.scripting.executeScript({ target: { tabId: rec.tabId }, func: () => innerWidth });
      demo.steps.push(stepFromClick({ ...(await shoot(rec)), cssW }));
      await saveDemo(demo);
    } catch (error) {
      console.warn('No closing picture:', error.message);
    }
  }
  await chrome.tabs.create({ url: `editor.html?demo=${demo.id}` });
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  (async () => {
    if (msg.type === 'cw-click') {
      const rec = await recording();
      if (rec && sender.tab?.id === rec.tabId && sender.frameId === 0) record(rec, msg);
      return {};
    }
    // Only Clickwalk's own pages may start or stop a recording.
    if (!sender.url?.startsWith(chrome.runtime.getURL(''))) return {};
    if (msg.type === 'cw-start') await start(msg.tabId);
    if (msg.type === 'cw-stop') await stop();
    const rec = await recording();
    const demo = rec && (await getDemo(rec.demoId));
    const { missed } = await chrome.storage.session.get('missed');
    return { recording: !!rec, steps: demo?.steps.length ?? 0, missed };
  })().then(reply, (error) => reply({ error: error.message }));
  return true;
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  if ((await recording())?.tabId === tabId) await stop({ finalFrame: false });
});
