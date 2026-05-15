/* ── THEME TOGGLE ──────────────────────────────────────────── */
function initTheme() {
  const savedTheme = localStorage.getItem('aes-theme') || 'dark';
  document.body.setAttribute('data-theme', savedTheme);
  updateThemeButton(savedTheme);
}

function toggleTheme() {
  const current = document.body.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.body.setAttribute('data-theme', next);
  localStorage.setItem('aes-theme', next);
  updateThemeButton(next);
}

function updateThemeButton(theme) {
  const btn = document.getElementById('theme-btn');
  btn.textContent = theme === 'dark' ? '☀️ Light mode' : '🌙 Dark mode';
}

initTheme();

/* ── NAVIGATION ────────────────────────────────────────────── */
function showSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('nav .nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('sec-' + name).classList.add('active');
  
  const activeBtn = document.querySelector(`[data-section="${name}"]`);
  if(activeBtn) activeBtn.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── TOAST ALERTS ──────────────────────────────────────────── */
function toast(msg, isErr = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (isErr ? ' err' : '');
  el.textContent = msg;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

/* ── TEXT SECTION HELPERS ──────────────────────────────────── */
function toggleDefaultKey() {
  const cb = document.getElementById('use-default-key');
  const inp = document.getElementById('text-key');
  if (cb.checked) {
    inp.value = '1234123412341234';
    inp.readOnly = true;
  } else {
    inp.value = '';
    inp.readOnly = false;
    inp.focus();
  }
  updateKeyLen();
}

function updateKeyLen() {
  const len = document.getElementById('text-key').value.length;
  const el = document.getElementById('key-len-display');
  el.textContent = len === 16 ? '16 chars (128-bit AES) ✓' : len === 32 ? '32 chars (256-bit AES) ✓' : `${len} chars — must be 16 or 32`;
  el.style.color = (len === 16 || len === 32) ? 'var(--primary)' : 'var(--danger)';
}

document.getElementById('text-key').addEventListener('input', updateKeyLen);

function toggleEye(id, btn) {
  const inp = document.getElementById(id);
  inp.type = inp.type === 'password' ? 'text' : 'password';
  btn.style.opacity = inp.type === 'text' ? '1' : '0.6';
}

function clearText() {
  document.getElementById('text-input').value = '';
  document.getElementById('text-output').textContent = 'Output will appear here...';
}

function copyOutput() {
  const txt = document.getElementById('text-output').textContent;
  if (!txt || txt.includes('Output will appear')) return toast('Nothing to copy', true);
  navigator.clipboard.writeText(txt).then(() => toast('Copied to clipboard ✓'));
}

/* ── WEB CRYPTO HELPERS ────────────────────────────────────── */
async function getTextKey(raw) {
  const enc = new TextEncoder().encode(raw);
  return crypto.subtle.importKey('raw', enc, { name: 'AES-CBC' }, false, ['encrypt','decrypt']);
}

async function getImageKey(password) {
  const enc = new TextEncoder().encode(password);
  const hash = await crypto.subtle.digest('SHA-256', enc);
  return crypto.subtle.importKey('raw', hash, { name: 'AES-CBC' }, false, ['encrypt','decrypt']);
}

/* ── TEXT ENCRYPT & DECRYPT ────────────────────────────────── */
async function textEncrypt() {
  const keyRaw = document.getElementById('text-key').value.trim();
  const plainTx = document.getElementById('text-input').value;
  if (keyRaw.length !== 16 && keyRaw.length !== 32) return toast('Key must be 16 or 32 chars', true);
  if (!plainTx) return toast('Enter text to encrypt', true);

  try {
    const iv = crypto.getRandomValues(new Uint8Array(16));
    const key = await getTextKey(keyRaw);
    const ct = await crypto.subtle.encrypt({ name:'AES-CBC', iv }, key, new TextEncoder().encode(plainTx));
    
    const combined = new Uint8Array(iv.byteLength + ct.byteLength);
    combined.set(iv, 0); combined.set(new Uint8Array(ct), iv.byteLength);
    
    document.getElementById('text-output').textContent = btoa(String.fromCharCode(...combined));
    document.getElementById('text-output').style.color = "var(--text-main)";
    toast('Encrypted successfully');
  } catch(e) { toast('Encryption failed', true); }
}

async function textDecrypt() {
  const keyRaw = document.getElementById('text-key').value.trim();
  const b64In = document.getElementById('text-input').value.trim();
  if (keyRaw.length !== 16 && keyRaw.length !== 32) return toast('Key must be 16 or 32 chars', true);
  if (!b64In) return toast('Enter ciphertext', true);

  try {
    const combined = Uint8Array.from(atob(b64In), c => c.charCodeAt(0));
    const iv = combined.slice(0, 16);
    const ct = combined.slice(16);
    const key = await getTextKey(keyRaw);
    const pt = await crypto.subtle.decrypt({ name:'AES-CBC', iv }, key, ct);
    
    document.getElementById('text-output').textContent = new TextDecoder().decode(pt);
    document.getElementById('text-output').style.color = "var(--text-main)";
    toast('Decrypted successfully');
  } catch(e) { toast('Decryption failed. Wrong key?', true); }
}

/* ── IMAGE SECTION ─────────────────────────────────────────── */
let selectedFile = null;
let resultBlob = null;
let resultName = '';

function onDragOver(e) { e.preventDefault(); document.getElementById('drop-zone').classList.add('drag-over'); }
function onDragLeave(e) { document.getElementById('drop-zone').classList.remove('drag-over'); }
function onDrop(e) {
  e.preventDefault();
  document.getElementById('drop-zone').classList.remove('drag-over');
  if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
}
function onFileSelect(e) { if (e.target.files[0]) loadFile(e.target.files[0]); }

function loadFile(file) {
  selectedFile = file;
  document.getElementById('download-area').classList.add('hidden');
  document.getElementById('drop-title').textContent = file.name;
  document.getElementById('drop-sub').textContent = 'File loaded successfully.';
}

async function imageEncrypt() {
  const pass = document.getElementById('img-pass').value;
  if (!pass) return toast('Enter a password', true);
  if (!selectedFile) return toast('Select a file', true);

  try {
    const data = await selectedFile.arrayBuffer();
    const key = await getImageKey(pass);
    const iv = new Uint8Array(16);
    const ct = await crypto.subtle.encrypt({ name:'AES-CBC', iv }, key, data);
    
    resultBlob = new Blob([ct]);
    resultName = selectedFile.name + '.crypt';
    
    document.getElementById('download-area').classList.remove('hidden');
    document.getElementById('dl-title').textContent = 'Encryption Complete';
    toast('Image encrypted');
  } catch(e) { toast('Encryption error', true); }
}

async function imageDecrypt() {
  const pass = document.getElementById('img-pass').value;
  if (!pass) return toast('Enter a password', true);
  if (!selectedFile) return toast('Select a file', true);

  try {
    const data = await selectedFile.arrayBuffer();
    const key = await getImageKey(pass);
    const iv = new Uint8Array(16);
    const pt = await crypto.subtle.decrypt({ name:'AES-CBC', iv }, key, data);
    
    resultBlob = new Blob([pt], { type: 'image/png' });
    resultName = selectedFile.name.replace(/\.crypt$/, '_decrypted.png');
    
    document.getElementById('download-area').classList.remove('hidden');
    document.getElementById('dl-title').textContent = 'Decryption Complete';
    toast('Image decrypted');
  } catch(e) { toast('Wrong password or file', true); }
}

function triggerDownload() {
  if (!resultBlob) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(resultBlob);
  a.download = resultName;
  a.click();
}

function clearImage() {
  selectedFile = null; resultBlob = null;
  document.getElementById('img-file').value = '';
  document.getElementById('img-pass').value = '';
  document.getElementById('download-area').classList.add('hidden');
  document.getElementById('drop-title').textContent = 'Select or drop a file';
  document.getElementById('drop-sub').textContent = 'JPG, PNG, GIF, or .crypt files';
}