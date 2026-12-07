const style = document.createElement('style');
style.textContent = `
#walletSecurityAgent{margin-top:8px}.wallet-security-status{padding:9px 10px;border:1px solid var(--border);border-radius:10px;background:var(--surface);font-size:12px;margin-bottom:10px}.wallet-security-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.wallet-security-field{display:flex;flex-direction:column;gap:5px;font-size:11px;color:var(--muted)}.wallet-security-field input{width:100%;padding:9px 10px;border:1px solid var(--border);border-radius:9px;color:var(--text);background:var(--panel);outline:none}.wallet-security-field input:focus{border-color:var(--accent)}.wallet-security-actions{display:flex;gap:8px;margin-top:10px}.wallet-security-actions .btn{flex:1}.wallet-security-meter{height:7px;border-radius:99px;background:var(--surface);overflow:hidden;margin-top:10px}.wallet-security-meter span{display:block;width:0;height:100%;background:var(--accent);transition:width .12s}.wallet-security-log{white-space:pre-wrap;word-break:break-word;min-height:74px;max-height:150px;overflow:auto;margin-top:9px;padding:9px;border-radius:10px;background:#09090b;color:#d4d4d8;font:11px/1.7 ui-monospace,SFMono-Regular,Menlo,monospace;direction:ltr;text-align:left}.wallet-security-note{display:block;color:var(--muted);font-size:10px;line-height:1.6;margin-top:8px}@media(max-width:520px){.wallet-security-grid{grid-template-columns:1fr}}
`;
document.head.appendChild(style);

const $ = (id) => document.getElementById(id);
const run = $('walletSecurityRun');
const stop = $('walletSecurityStop');
const passwordInput = $('walletTestPassword');
const limitInput = $('walletAttemptLimit');
const status = $('walletSecurityStatus');
const meter = $('walletSecurityMeter');
const log = $('walletSecurityLog');

let stopped = false;

const sha256 = async (value) => {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('');
};

function buildCandidates(limit) {
  const base = [
    '0','00','000','0000','00000','000000','00000000',
    '1','11','111','1111','11111','111111','11111111',
    '123','1234','12345','123456','1234567','12345678','123456789',
    '9876','98765','987654','654321','1122','1212','123123',
    'password','password1','password123','qwerty','qwerty123',
    'admin','admin123','welcome','letmein','test','test1','test12','test123',
    'shayn','shayn1','shayn12','shayn123','shayn2026',
    'wallet','wallet1','wallet12','wallet123','crypto','crypto123',
    'bitcoin','bitcoin123','ethereum','ethereum123','user','user123','guest','guest123',
    '1234','4321','2468','1357','2580','0852','1470','1590',
    '1112','1113','1114','1115','1116','1117','1118','1119',
    '2222','3333','4444','5555','6666','7777','8888','9999',
    '1010','2020','2024','2025','2026','2027','0101','0202','0303',
    '112233','123321','1234567890','0987654321','111111111','222222222',
    'qwerty1','qwerty12','qwerty1234','abc123','abc1234','abcd1234',
    'asdf','asdf123','asdf1234','zxcv','zxcv1234','qazwsx','qazwsx123',
    'iloveyou','hello','hello123','welcome1','welcome123','monkey','dragon',
    'master','master123','login','login123','secret','secret123','pass123',
    'root','root123','changeme','default','default123','letmein123',
    'shayn2024','shayn2025','shayn2027','wallet2026','crypto2026',
    'bitcoin2026','ethereum2026','test2024','test2025','test2026','test2027'
  ];
  const out = [...base];
  // الگوهای مصنوعی Sandbox از ۸ تا ۱۰۰ کاراکتر؛ فقط برای تست محلی
  for (let len = 8; out.length < limit && len <= 100; len++) {
    out.push('0'.repeat(len), '1'.repeat(len), '9'.repeat(len), 'a'.repeat(len), 'A'.repeat(len));
    const digits = '1234567890';
    out.push(digits.repeat(Math.ceil(len / digits.length)).slice(0, len));
    const prefix = 'shayn';
    out.push((prefix + '1'.repeat(Math.max(0, len - prefix.length))).slice(0, len));
  }
  for (let i = 0; out.length < limit && i <= 99999; i++) {
    const n = String(i);
    out.push('shayn' + n, 'wallet' + n, 'crypto' + n, 'test' + n);
  }
  return out.slice(0, limit);
}

function write(line) {
  log.textContent += line + '\\n';
  log.scrollTop = log.scrollHeight;
}

async function runSandboxAttack() {
  const target = passwordInput.value;
  const limit = Math.max(1, Math.min(10000000000, Number(limitInput.value) || 5000));
  if (!target) {
    status.textContent = 'یک رمز آزمایشی وارد کن.';
    return;
  }
  stopped = false;
  run.disabled = true;
  stop.disabled = false;
  meter.style.width = '0%';
  log.textContent = '';
  status.textContent = 'ایجنت در حال اجرای حمله آزمایشی محلی است…';
  write('[SANDBOX] target = local test password');
  write('[SANDBOX] no wallet, seed or private key is accessed');
  const targetHash = await sha256(target);
  const candidates = buildCandidates(limit);
  const started = performance.now();

  for (let i = 0; i < candidates.length; i++) {
    if (stopped) {
      status.textContent = 'آزمایش متوقف شد.';
      write('[STOP] user stopped the simulation');
      break;
    }
    const guess = candidates[i];
    const hash = await sha256(guess);
    if (hash === targetHash) {
      const ms = performance.now() - started;
      const rate = Math.round(((i + 1) / Math.max(ms / 1000, 0.001)));
      meter.style.width = '100%';
      status.textContent = 'رمز آزمایشی پیدا شد — فقط داخل Sandbox.';
      write('[FOUND] کد پیدا شد: ' + guess);
      write('[STATS] attempts = ' + (i + 1) + ', time = ' + Math.round(ms) + ' ms, rate ≈ ' + rate + '/s');
      break;
    }
    if (i % 25 === 0 || i === candidates.length - 1) {
      meter.style.width = Math.round(((i + 1) / candidates.length) * 100) + '%';
      status.textContent = 'تلاش ' + (i + 1).toLocaleString('fa-IR') + ' از ' + candidates.length.toLocaleString('fa-IR');
      await new Promise(requestAnimationFrame);
    }
    if (i === candidates.length - 1) {
      const ms = performance.now() - started;
      status.textContent = 'رمز در محدوده آزمایشی پیدا نشد.';
      write('[MISS] candidate space exhausted');
      write('[STATS] attempts = ' + candidates.length + ', time = ' + Math.round(ms) + ' ms');
    }
  }
  run.disabled = false;
  stop.disabled = true;
}

if (run && stop && passwordInput && limitInput) {
  run.addEventListener('click', runSandboxAttack);
  stop.addEventListener('click', () => { stopped = true; });
}
