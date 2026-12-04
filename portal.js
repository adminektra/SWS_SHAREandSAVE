'use strict';

const frame = document.querySelector('#form-frame');
const connection = document.querySelector('#connection');
const labels = {
  loading: ['กำลังเปิดแบบฟอร์ม…', 'Opening the form…'],
  unavailable: ['เปิดแบบฟอร์มไม่ได้ กรุณาลองโหลดหน้านี้อีกครั้ง หรือติดต่อโรงเรียน', 'The form could not open. Reload this page or contact the school.']
};
let language = 'th';
try { if (localStorage.getItem('sws-parent-language') === 'en') language = 'en'; } catch (_) {}
let connectionState = 'loading';
let serverWindow;
let serverOrigin;
let connectionTimer;
let workspaceLayout = false;

function sendPreference() {
  serverWindow?.postMessage({type:'sws:language',language,viewportHeight:window.innerHeight},serverOrigin);
}

function setLanguage(next,notify=true) {
  language = next;
  document.documentElement.lang = next;
  document.title = next === 'en' ? 'SWS SHARE & SAVE | School referral program' : 'SWS SHARE & SAVE | บอกต่อ ได้ลด';
  frame.title = next === 'en' ? 'School referral form' : 'แบบฟอร์มแนะนำผู้สมัครเรียน';
  document.querySelectorAll('[data-th]').forEach(node => { node.textContent = node.dataset[next]; });
  document.querySelectorAll('[data-lang]').forEach(button => {
    button.setAttribute('aria-pressed',button.dataset.lang === next);
  });
  connection.textContent = labels[connectionState][next === 'en' ? 1 : 0];
  try { localStorage.setItem('sws-parent-language',next); } catch (_) {}
  if (notify) sendPreference();
}

function belongsToFrame(sender) {
  if (!sender) return false;
  for (let depth = 0; sender && sender !== window && depth < 8; depth++) {
    if (sender === frame.contentWindow) return true;
    const parent = sender.parent;
    if (parent === sender) break;
    sender = parent;
  }
  return false;
}

window.addEventListener('message',event => {
  const content = event.data;
  if (!content || typeof content !== 'object') return;
  if (content.type === 'sws:hello' &&
      /^https:\/\/(?:script\.google\.com|script\.googleusercontent\.com|[a-z0-9-]+-script\.googleusercontent\.com)$/.test(event.origin) &&
      belongsToFrame(event.source)) {
    serverWindow = event.source;
    serverOrigin = event.origin;
    workspaceLayout = content.layout === 'workspace';
    sendPreference();
    return;
  }
  if (event.source !== serverWindow || event.origin !== serverOrigin) return;
  if (content.type === 'sws:language-changed' && ['th','en'].includes(content.language)) {
    setLanguage(content.language,false);
    return;
  }
  if (content.type !== 'sws:height') return;
  const size = content.height;
  if (!Number.isFinite(size) || size < 1) return;
  clearTimeout(connectionTimer);
  document.body.classList.toggle('portal-workspace',workspaceLayout);
  frame.style.height = Math.ceil(size) + 'px';
  frame.hidden = false;
  connection.hidden = true;
});

window.addEventListener('resize',sendPreference);

document.querySelectorAll('[data-lang]').forEach(button => {
  button.addEventListener('click',() => setLanguage(button.dataset.lang));
});

try {
  if (!/^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+\/|macros\/)s\/[\w-]+\/exec$/.test(PARENT_WEB_APP_URL)) throw new Error();
  const url = new URL(PARENT_WEB_APP_URL);
  url.searchParams.set('view','parent');
  // Keep the iframe laid out during the handshake so the embedded form can report its height.
  frame.hidden = false;
  frame.src = url.href;
  connectionTimer = setTimeout(() => {
    connectionState = 'unavailable';
    setLanguage(language);
  },15000);
} catch (_) {
  connectionState = 'unavailable';
}
setLanguage(language);
