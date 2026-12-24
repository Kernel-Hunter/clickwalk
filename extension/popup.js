const status = document.getElementById('status');
const toggle = document.getElementById('toggle');
let on = false;

const show = ({ recording, steps, missed, error }) => {
  if (error) return (status.textContent = error);
  on = recording;
  toggle.textContent = on ? 'Stop and edit' : 'Start recording';
  status.textContent = on
    ? `Recording, ${steps} ${steps === 1 ? 'step' : 'steps'}${missed ? `. Missed one: ${missed}` : ''}`
    : 'Record your clicks on this tab.';
};

toggle.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const result = await chrome.runtime.sendMessage(on ? { type: 'cw-stop' } : { type: 'cw-start', tabId: tab.id });
  show(result);
  if (!result.error) window.close();
});

chrome.runtime.sendMessage({ type: 'cw-status' }).then((state) => {
  show(state);
  toggle.disabled = false;
});
