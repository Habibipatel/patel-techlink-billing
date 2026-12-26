/* Patel Techlink Integrators — OTP-Based Login Gate & Session Security */
window.BB = window.BB || {};

BB.otp = {
  _pendingHash: null,
  _pendingExpiry: 0,
  _pendingTarget: '',
  _pendingUserId: '',
  _attempts: 0,
  _cooldownUntil: 0,
  _timerInterval: null,
  _resendUntil: 0,
  _devOtpHint: '',

  SESSION_KEY: 'pt_otp_session_v1',

  defaultConfig() {
    return {
      enabled: true, // Strict OTP login gate ON by default
      restrictToRegistered: false, // Becomes strict once Admin turns it ON or registers real contact
      sessionHours: 12,
      provider: 'demo', // 'demo' | 'emailjs' | 'webhook'
      emailjsServiceId: '',
      emailjsTemplateId: '',
      emailjsPublicKey: '',
      webhookUrl: '',
      webhookAuthHeader: 'Authorization',
      webhookAuthToken: ''
    };
  },

  getConfig() {
    if (!BB.store.state.otpConfig || typeof BB.store.state.otpConfig !== 'object') {
      BB.store.state.otpConfig = this.defaultConfig();
    } else {
      const def = this.defaultConfig();
      Object.keys(def).forEach(k => {
        if (BB.store.state.otpConfig[k] === undefined) BB.store.state.otpConfig[k] = def[k];
      });
    }
    return BB.store.state.otpConfig;
  },

  async _sha256(text) {
    if (window.crypto && window.crypto.subtle) {
      const data = new TextEncoder().encode(String(text));
      const hash = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    // Simple deterministic fallback if non-secure HTTP LAN context lacks subtle crypto
    let h = 2166136261;
    const s = String(text);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'f_' + (h >>> 0).toString(16);
  },

  _generateCode() {
    if (window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return String(100000 + (arr[0] % 900000));
    }
    return String(Math.floor(100000 + Math.random() * 900000));
  },

  _normalizeContact(raw) {
    const s = String(raw || '').trim();
    if (!s) return { valid: false, error: 'Enter your registered Mobile Number or Email.' };
    if (s.includes('@')) {
      const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
      return ok ? { valid: true, type: 'email', value: s.toLowerCase(), display: s.toLowerCase() }
                : { valid: false, error: 'Please enter a valid email address.' };
    }
    const digits = s.replace(/\D/g, '');
    const clean = (digits.length === 12 && digits.startsWith('91')) ? digits.slice(2) : digits;
    if (clean.length < 10 || clean.length > 15) {
      return { valid: false, error: 'Please enter a valid 10-digit mobile number or email.' };
    }
    return { valid: true, type: 'phone', value: clean, display: '+91 ' + clean };
  },

  getSession() {
    try {
      const raw = localStorage.getItem(this.SESSION_KEY);
      if (!raw) return null;
      const ses = JSON.parse(raw);
      if (!ses || !ses.expiresAt || Date.now() > ses.expiresAt) {
        localStorage.removeItem(this.SESSION_KEY);
        return null;
      }
      return ses;
    } catch (e) {
      return null;
    }
  },

  isAuthenticated() {
    const cfg = this.getConfig();
    if (!cfg.enabled) return true;
    return Boolean(this.getSession());
  },

  logout() {
    localStorage.removeItem(this.SESSION_KEY);
    sessionStorage.removeItem('pt_billing_unlocked');
    this._pendingHash = null;
    this._devOtpHint = '';
    this.showGate();
  },

  /* Check if caller is blocked before app init */
  boot() {
    if (this.isAuthenticated()) {
      document.body.classList.remove('auth-locked');
      const g = document.getElementById('authGate');
      if (g) g.remove();
      return true;
    }
    this.showGate();
    return false;
  },

  _findMatchingUser(contact) {
    const users = BB.store.state.users || [];
    const org = BB.store.state.settings.org || {};
    const hit = users.find(u => {
      if (contact.type === 'email' && u.email && u.email.trim().toLowerCase() === contact.value) return true;
      if (contact.type === 'phone' && u.phone) {
        const d = u.phone.replace(/\D/g, '');
        const clean = (d.length === 12 && d.startsWith('91')) ? d.slice(2) : d;
        if (clean === contact.value) return true;
      }
      return false;
    });
    if (hit) return hit;

    // Also match organization primary email/phone if user hasn't edited users list yet
    if (contact.type === 'email' && org.email && org.email.trim().toLowerCase() === contact.value) {
      return users[0] || { id: 'usr_admin', name: 'Owner / Admin', role: 'admin' };
    }
    if (contact.type === 'phone' && org.phone) {
      const d = org.phone.replace(/\D/g, '');
      const clean = (d.length === 12 && d.startsWith('91')) ? d.slice(2) : d;
      if (clean === contact.value) return users[0] || { id: 'usr_admin', name: 'Owner / Admin', role: 'admin' };
    }
    return null;
  },

  async sendOTP(rawContact) {
    if (Date.now() < this._cooldownUntil) {
      const wait = Math.ceil((this._cooldownUntil - Date.now()) / 1000);
      return { ok: false, error: `Too many attempts. Please wait ${wait}s before trying again.` };
    }

    const contact = this._normalizeContact(rawContact);
    if (!contact.valid) return { ok: false, error: contact.error };

    const cfg = this.getConfig();
    const matchedUser = this._findMatchingUser(contact);

    if (cfg.restrictToRegistered && !matchedUser) {
      return { ok: false, error: 'This mobile number / email is not registered with this organization. Contact your Admin.' };
    }

    const code = this._generateCode();
    this._pendingHash = await this._sha256(contact.value + '|' + code);
    this._pendingExpiry = Date.now() + 5 * 60 * 1000; // 5 minutes
    this._pendingTarget = contact.display;
    this._pendingUserId = matchedUser ? matchedUser.id : (BB.store.state.users && BB.store.state.users[0] ? BB.store.state.users[0].id : 'usr_admin');
    this._attempts = 0;
    this._resendUntil = Date.now() + 30 * 1000;
    this._devOtpHint = '';

    // 1. Live EmailJS Delivery (works on GitHub Pages HTTPS with zero backend!)
    if (cfg.provider === 'emailjs' && cfg.emailjsServiceId && cfg.emailjsTemplateId && cfg.emailjsPublicKey && contact.type === 'email') {
      try {
        const resp = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            service_id: cfg.emailjsServiceId,
            template_id: cfg.emailjsTemplateId,
            user_id: cfg.emailjsPublicKey,
            template_params: {
              to_email: contact.value,
              otp_code: code,
              company_name: 'Patel Techlink Integrators',
              expires_in: '5 minutes'
            }
          })
        });
        if (!resp.ok) throw new Error(`EmailJS HTTP ${resp.status}`);
        return { ok: true, mode: 'emailjs', display: contact.display };
      } catch (err) {
        return { ok: false, error: 'Could not send OTP email: ' + err.message };
      }
    }

    // 2. Custom HTTPS Webhook (SMS Gateway / Backend OTP API)
    if (cfg.provider === 'webhook' && cfg.webhookUrl) {
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (cfg.webhookAuthToken && cfg.webhookAuthHeader) {
          headers[cfg.webhookAuthHeader] = cfg.webhookAuthToken;
        }
        const payload = { target: contact.value, type: contact.type, otp: code, app: 'Patel Techlink Integrators' };
        const isLocal = window.location.protocol === 'http:';
        if (isLocal && BB.gst && BB.gst._request) {
          await fetch('/api/gst-proxy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ method: 'POST', url: cfg.webhookUrl, headers, body: payload })
          }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); });
        } else {
          const r = await fetch(cfg.webhookUrl, { method: 'POST', headers, body: JSON.stringify(payload) });
          if (!r.ok) throw new Error('HTTP ' + r.status);
        }
        return { ok: true, mode: 'webhook', display: contact.display };
      } catch (err) {
        return { ok: false, error: 'OTP API error: ' + err.message };
      }
    }

    // 3. Built-in Demo / Local OTP Mode (when no SMS/Email API key is connected yet)
    this._devOtpHint = code;
    return { ok: true, mode: 'demo', display: contact.display, devCode: code };
  },

  async verifyOTP(rawContact, codeInput) {
    if (Date.now() < this._cooldownUntil) {
      const wait = Math.ceil((this._cooldownUntil - Date.now()) / 1000);
      return { ok: false, error: `Locked for ${wait}s due to repeated wrong attempts.` };
    }
    if (!this._pendingHash || Date.now() > this._pendingExpiry) {
      return { ok: false, error: 'OTP expired. Please request a new OTP.' };
    }
    const contact = this._normalizeContact(rawContact);
    const entered = String(codeInput || '').replace(/\D/g, '');
    if (entered.length !== 6) return { ok: false, error: 'Enter the 6-digit OTP code.' };

    const enteredHash = await this._sha256(contact.value + '|' + entered);
    if (enteredHash !== this._pendingHash) {
      this._attempts++;
      if (this._attempts >= 5) {
        this._cooldownUntil = Date.now() + 60 * 1000;
        this._pendingHash = null;
        return { ok: false, error: 'Too many wrong attempts. Please wait 60 seconds and request a new OTP.' };
      }
      return { ok: false, error: `Invalid OTP. ${5 - this._attempts} attempt(s) remaining.` };
    }

    // Success! Create session
    const cfg = this.getConfig();
    const hours = Number(cfg.sessionHours) || 12;
    const session = {
      contact: contact.display,
      userId: this._pendingUserId,
      loggedInAt: Date.now(),
      expiresAt: Date.now() + hours * 3600 * 1000
    };
    localStorage.setItem(this.SESSION_KEY, JSON.stringify(session));
    if (BB.store.state.security) {
      BB.store.state.security.activeUserId = session.userId;
      BB.store.save();
    }
    this._pendingHash = null;
    this._devOtpHint = '';
    if (this._timerInterval) { clearInterval(this._timerInterval); this._timerInterval = null; }
    return { ok: true, session };
  },

  /* Render Full-Screen Opaque Login Gate (ZERO org details visible before login!) */
  showGate() {
    document.body.classList.add('auth-locked');
    const old = document.getElementById('authGate');
    if (old) old.remove();

    const cfg = this.getConfig();
    const gate = document.createElement('div');
    gate.id = 'authGate';
    gate.className = 'auth-gate';
    gate.innerHTML = `
      <div class="auth-card">
        <div class="auth-brand">
          <div class="auth-logo-wrap">
            <img src="assets/logo-mark.png" alt="Logo" />
          </div>
          <h1>Patel Techlink Integrators</h1>
          <p>Secure Organization Access &bull; OTP Login</p>
        </div>

        <!-- Step 1: Enter Mobile / Email -->
        <div id="otpStep1">
          <div class="form-group mb-12" style="text-align:left;">
            <label class="form-label">Authorized Mobile Number or Email</label>
            <input id="otpContactInp" type="text" class="form-control" style="height:42px;font-size:14px;" placeholder="e.g. 9820144520 or name@company.com" autocomplete="username" />
            <div class="form-hint">Only verified organization users can view invoices, GST &amp; accounting records.</div>
          </div>
          <div id="otpErr1" class="auth-err"></div>
          <button id="otpSendBtn" class="btn btn-primary" style="width:100%;height:42px;font-size:14px;">
            Send 6-Digit OTP
          </button>
          <div class="auth-provider-note">
            ${cfg.provider === 'demo'
              ? 'Demo OTP mode active (no SMS/Email API connected yet). Connect EmailJS or SMS Gateway inside <strong>Settings → Sync, Team &amp; Roles</strong>.'
              : `Live OTP delivery via <strong>${cfg.provider === 'emailjs' ? 'EmailJS' : 'Custom OTP API'}</strong>`}
          </div>
        </div>

        <!-- Step 2: Enter 6-Digit OTP -->
        <div id="otpStep2" class="hidden">
          <div class="fs-13 text-secondary mb-12">
            Enter the 6-digit OTP sent to<br />
            <strong id="otpTargetLabel" style="color:var(--text);"></strong>
          </div>

          <div id="otpDevBanner" class="auth-dev-banner hidden"></div>

          <div class="otp-box-row" id="otpBoxes">
            ${[0,1,2,3,4,5].map(i => `<input type="text" inputmode="numeric" maxlength="1" class="otp-digit" data-oi="${i}" aria-label="Digit ${i+1}" />`).join('')}
          </div>

          <div id="otpErr2" class="auth-err"></div>

          <button id="otpVerifyBtn" class="btn btn-primary" style="width:100%;height:42px;font-size:14px;">
            Verify &amp; Access Workspace
          </button>

          <div class="flex items-center justify-between mt-12 fs-12">
            <button type="button" class="btn btn-ghost btn-xs" id="otpChangeBtn">← Change Contact</button>
            <button type="button" class="btn btn-ghost btn-xs text-primary" id="otpResendBtn" disabled>Resend OTP (30s)</button>
          </div>
          <div class="fs-12 text-muted mt-8" id="otpExpiryText">Code expires in 05:00</div>
        </div>

        <div class="auth-footer">
          Protected Portal &bull; Unauthorized access prohibited
        </div>
      </div>
    `;
    document.body.appendChild(gate);

    const step1 = gate.querySelector('#otpStep1');
    const step2 = gate.querySelector('#otpStep2');
    const contactInp = gate.querySelector('#otpContactInp');
    const err1 = gate.querySelector('#otpErr1');
    const err2 = gate.querySelector('#otpErr2');
    const sendBtn = gate.querySelector('#otpSendBtn');
    const verifyBtn = gate.querySelector('#otpVerifyBtn');
    const resendBtn = gate.querySelector('#otpResendBtn');
    const digits = Array.from(gate.querySelectorAll('.otp-digit'));

    const startCountdown = () => {
      if (this._timerInterval) clearInterval(this._timerInterval);
      this._timerInterval = setInterval(() => {
        const expSec = Math.max(0, Math.ceil((this._pendingExpiry - Date.now()) / 1000));
        const resSec = Math.max(0, Math.ceil((this._resendUntil - Date.now()) / 1000));
        const expEl = gate.querySelector('#otpExpiryText');
        if (expEl) {
          const mm = String(Math.floor(expSec / 60)).padStart(2, '0');
          const ss = String(expSec % 60).padStart(2, '0');
          expEl.textContent = expSec > 0 ? `Code expires in ${mm}:${ss}` : 'OTP expired — please resend.';
        }
        if (resSec > 0) {
          resendBtn.disabled = true;
          resendBtn.textContent = `Resend OTP (${resSec}s)`;
        } else {
          resendBtn.disabled = false;
          resendBtn.textContent = 'Resend OTP';
        }
      }, 500);
    };

    const doSend = async () => {
      err1.textContent = '';
      err2.textContent = '';
      sendBtn.disabled = true;
      sendBtn.textContent = 'Sending OTP...';
      const res = await this.sendOTP(contactInp.value);
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send 6-Digit OTP';
      if (!res.ok) {
        err1.textContent = res.error;
        err2.textContent = res.error;
        return;
      }
      gate.querySelector('#otpTargetLabel').textContent = res.display;
      const devBanner = gate.querySelector('#otpDevBanner');
      if (res.mode === 'demo' && res.devCode) {
        devBanner.innerHTML = `Test OTP (configure EmailJS / SMS API for real delivery): <strong>${res.devCode}</strong>`;
        devBanner.classList.remove('hidden');
      } else {
        devBanner.classList.add('hidden');
      }
      step1.classList.add('hidden');
      step2.classList.remove('hidden');
      digits.forEach(d => d.value = '');
      digits[0].focus();
      startCountdown();
    };

    const doVerify = async () => {
      err2.textContent = '';
      const code = digits.map(d => d.value).join('');
      verifyBtn.disabled = true;
      verifyBtn.textContent = 'Verifying...';
      const res = await this.verifyOTP(contactInp.value, code);
      verifyBtn.disabled = false;
      verifyBtn.textContent = 'Verify & Access Workspace';
      if (!res.ok) {
        err2.textContent = res.error;
        digits.forEach(d => d.value = '');
        digits[0].focus();
        return;
      }
      document.body.classList.remove('auth-locked');
      gate.remove();
      // Finish booting app now that authenticated!
      BB.app.finishBoot();
      BB.ui.toast(`Signed in securely via OTP!`, 'success');
    };

    sendBtn.onclick = doSend;
    contactInp.onkeydown = e => { if (e.key === 'Enter') doSend(); };
    resendBtn.onclick = doSend;
    verifyBtn.onclick = doVerify;
    gate.querySelector('#otpChangeBtn').onclick = () => {
      step2.classList.add('hidden');
      step1.classList.remove('hidden');
      contactInp.focus();
    };

    // Crisp 6-box keyboard UX + paste support
    digits.forEach((inp, idx) => {
      inp.oninput = e => {
        inp.value = inp.value.replace(/\D/g, '').slice(0, 1);
        if (inp.value && idx < 5) digits[idx + 1].focus();
        if (digits.every(d => d.value.length === 1)) doVerify();
      };
      inp.onkeydown = e => {
        if (e.key === 'Backspace' && !inp.value && idx > 0) digits[idx - 1].focus();
        if (e.key === 'Enter') doVerify();
      };
      inp.onpaste = e => {
        e.preventDefault();
        const txt = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6);
        txt.split('').forEach((ch, i) => { if (digits[i]) digits[i].value = ch; });
        if (txt.length === 6) doVerify();
        else if (digits[txt.length]) digits[txt.length].focus();
      };
    });

    setTimeout(() => contactInp.focus(), 60);
  }
};
