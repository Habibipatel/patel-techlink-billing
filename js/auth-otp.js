/* Patel Techlink Integrators — Multi-Account OTP Login & Personalized Signup System */
window.BB = window.BB || {};

BB.ACCOUNT_TYPES = [
  { id: 'business', label: 'Business / Full ERP', desc: 'Complete Zoho Books-style billing, GST, POs, projects & reports' },
  { id: 'contractor', label: 'Contractor / Installer', desc: 'Projects, milestones, POs, E-Way bills & GST invoices' },
  { id: 'retail', label: 'Shop / Retail Counter', desc: 'Opens straight to POS billing, 80mm receipt, barcodes & stock' },
  { id: 'freelancer', label: 'Freelancer / Services', desc: 'Simple quotes, invoices, recurring retainers & expenses' },
  { id: 'customer', label: 'Customer / Client', desc: 'Read-only portal for your quotes, invoices & catalog' }
];

BB.otp = {
  ACCOUNTS_KEY: 'pt_accounts_v1',
  SESSION_KEY: 'pt_otp_session_v2',

  _pendingHash: null,
  _pendingExpiry: 0,
  _pendingMode: 'login', // 'login' | 'signup'
  _pendingAccount: null,
  _pendingSignupData: null,
  _attempts: 0,
  _cooldownUntil: 0,
  _timerInterval: null,
  _resendUntil: 0,

  defaultConfig() {
    return {
      enabled: true,
      restrictToRegistered: false,
      sessionHours: 12,
      provider: 'demo',
      emailjsServiceId: '',
      emailjsTemplateId: '',
      emailjsPublicKey: '',
      webhookUrl: '',
      webhookAuthHeader: 'Authorization',
      webhookAuthToken: ''
    };
  },

  getConfig() {
    if (!BB.store.state || !BB.store.state.otpConfig) return this.defaultConfig();
    return { ...this.defaultConfig(), ...BB.store.state.otpConfig };
  },

  /* ---------- Multi-Account Registry ---------- */
  getAccounts() {
    try {
      const raw = localStorage.getItem(this.ACCOUNTS_KEY);
      const list = raw ? JSON.parse(raw) : null;
      if (Array.isArray(list) && list.length) return list;
    } catch (e) {}

    // Seed primary owner account bound to existing billbooks_db_v1 (Patel Techlink Integrators)
    let orgName = 'Patel Techlink Integrators';
    let email = 'billing@pateltechlink.in';
    let phone = '9820144520';
    try {
      const legacy = JSON.parse(localStorage.getItem('billbooks_db_v1') || 'null');
      if (legacy && legacy.settings && legacy.settings.org) {
        orgName = legacy.settings.org.name || orgName;
        email = (legacy.settings.org.email || email).toLowerCase();
        const d = String(legacy.settings.org.phone || phone).replace(/\D/g, '');
        phone = (d.length === 12 && d.startsWith('91')) ? d.slice(2) : d;
      }
    } catch (e) {}

    const owner = {
      id: 'acct_owner',
      name: 'Owner / Admin',
      orgName,
      email,
      phone,
      accountType: 'business',
      storageKey: 'billbooks_db_v1',
      createdAt: new Date().toISOString().slice(0, 10)
    };
    this.saveAccounts([owner]);
    return [owner];
  },

  saveAccounts(list) {
    try { localStorage.setItem(this.ACCOUNTS_KEY, JSON.stringify(list)); } catch (e) {}
  },

  _normalizeContact(raw) {
    const s = String(raw || '').trim();
    if (!s) return { valid: false, error: 'Enter your Mobile Number or Email ID.' };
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

  findAccountByContact(rawContact) {
    const c = this._normalizeContact(rawContact);
    if (!c.valid) return null;
    const accounts = this.getAccounts();
    return accounts.find(a => {
      if (c.type === 'email' && a.email && a.email.toLowerCase() === c.value) return true;
      if (c.type === 'phone' && a.phone) {
        const d = String(a.phone).replace(/\D/g, '');
        const clean = (d.length === 12 && d.startsWith('91')) ? d.slice(2) : d;
        if (clean === c.value) return true;
      }
      return false;
    }) || null;
  },

  /* ---------- Crypto & OTP ---------- */
  async _sha256(text) {
    if (window.crypto && window.crypto.subtle) {
      const data = new TextEncoder().encode(String(text));
      const hash = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 2166136261;
    const s = String(text);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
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
    } catch (e) { return null; }
  },

  activeAccount() {
    const ses = this.getSession();
    if (!ses) return null;
    return this.getAccounts().find(a => a.id === ses.accountId) || null;
  },

  isAuthenticated() {
    return Boolean(this.getSession() && this.activeAccount());
  },

  logout() {
    localStorage.removeItem(this.SESSION_KEY);
    sessionStorage.removeItem('pt_billing_unlocked');
    this._pendingHash = null;
    this._pendingAccount = null;
    this._pendingSignupData = null;
    window.location.hash = '';
    window.location.reload();
  },

  boot() {
    this.getAccounts(); // Ensure primary owner account exists
    if (this.isAuthenticated()) {
      const acct = this.activeAccount();
      BB.store.init(acct.storageKey);
      document.body.classList.remove('auth-locked');
      const g = document.getElementById('authGate');
      if (g) g.remove();
      return true;
    }
    this.showGate('login');
    return false;
  },

  async _dispatchOTP(contact, code) {
    // Check global delivery config from primary owner store (if configured)
    let cfg = this.defaultConfig();
    try {
      const ownerDb = JSON.parse(localStorage.getItem('billbooks_db_v1') || 'null');
      if (ownerDb && ownerDb.otpConfig) cfg = { ...cfg, ...ownerDb.otpConfig };
    } catch (e) {}

    if (cfg.provider === 'emailjs' && cfg.emailjsServiceId && cfg.emailjsTemplateId && cfg.emailjsPublicKey && contact.type === 'email') {
      const resp = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: cfg.emailjsServiceId,
          template_id: cfg.emailjsTemplateId,
          user_id: cfg.emailjsPublicKey,
          template_params: { to_email: contact.value, otp_code: code, company_name: 'Patel Techlink Integrators', expires_in: '5 minutes' }
        })
      });
      if (!resp.ok) throw new Error(`EmailJS HTTP ${resp.status}`);
      return { mode: 'emailjs' };
    }

    if (cfg.provider === 'webhook' && cfg.webhookUrl) {
      const headers = { 'Content-Type': 'application/json' };
      if (cfg.webhookAuthToken && cfg.webhookAuthHeader) headers[cfg.webhookAuthHeader] = cfg.webhookAuthToken;
      const payload = { target: contact.value, type: contact.type, otp: code, app: 'Patel Techlink Integrators' };
      const r = window.location.protocol === 'http:'
        ? await fetch('/api/gst-proxy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method: 'POST', url: cfg.webhookUrl, headers, body: payload }) })
        : await fetch(cfg.webhookUrl, { method: 'POST', headers, body: JSON.stringify(payload) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return { mode: 'webhook' };
    }

    return { mode: 'demo', devCode: code };
  },

  async startOtpChallenge(contactRaw, mode, acct, signupData) {
    if (Date.now() < this._cooldownUntil) {
      return { ok: false, error: `Locked for ${Math.ceil((this._cooldownUntil - Date.now()) / 1000)}s.` };
    }
    const contact = this._normalizeContact(contactRaw);
    if (!contact.valid) return { ok: false, error: contact.error };

    const code = this._generateCode();
    this._pendingHash = await this._sha256(contact.value + '|' + code);
    this._pendingExpiry = Date.now() + 5 * 60 * 1000;
    this._pendingMode = mode;
    this._pendingAccount = acct || null;
    this._pendingSignupData = signupData || null;
    this._attempts = 0;
    this._resendUntil = Date.now() + 30 * 1000;

    try {
      const disp = await this._dispatchOTP(contact, code);
      return { ok: true, display: contact.display, contactValue: contact.value, ...disp };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  },

  async verifyOTP(contactRaw, codeInput) {
    if (Date.now() < this._cooldownUntil) {
      return { ok: false, error: `Locked for ${Math.ceil((this._cooldownUntil - Date.now()) / 1000)}s.` };
    }
    if (!this._pendingHash || Date.now() > this._pendingExpiry) {
      return { ok: false, error: 'OTP expired. Please request a new OTP.' };
    }
    const contact = this._normalizeContact(contactRaw);
    const entered = String(codeInput || '').replace(/\D/g, '');
    if (entered.length !== 6) return { ok: false, error: 'Enter the 6-digit OTP code.' };

    const enteredHash = await this._sha256(contact.value + '|' + entered);
    if (enteredHash !== this._pendingHash) {
      this._attempts++;
      if (this._attempts >= 5) {
        this._cooldownUntil = Date.now() + 60 * 1000;
        this._pendingHash = null;
        return { ok: false, error: 'Too many wrong attempts. Please wait 60 seconds.' };
      }
      return { ok: false, error: `Invalid OTP. ${5 - this._attempts} attempt(s) left.` };
    }

    let account = this._pendingAccount;

    // Create brand-new isolated account on successful Signup OTP verification!
    if (this._pendingMode === 'signup' && this._pendingSignupData) {
      const sd = this._pendingSignupData;
      const acctId = 'acct_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
      const storageKey = 'billbooks_acct_' + acctId;
      account = {
        id: acctId,
        name: sd.name,
        orgName: sd.accountType === 'customer' ? (sd.orgName || sd.name) : sd.orgName,
        email: sd.email,
        phone: sd.phone,
        accountType: sd.accountType,
        storageKey,
        createdAt: BB.utils.today()
      };
      const all = this.getAccounts();
      all.push(account);
      this.saveAccounts(all);
      // Initialize isolated workspace for this new user!
      BB.store.init(storageKey, sd);
    } else {
      BB.store.init(account.storageKey);
    }

    const session = {
      accountId: account.id,
      name: account.name,
      orgName: account.orgName,
      accountType: account.accountType,
      contact: contact.display,
      loggedInAt: Date.now(),
      expiresAt: Date.now() + 12 * 3600 * 1000
    };
    localStorage.setItem(this.SESSION_KEY, JSON.stringify(session));
    this._pendingHash = null;
    if (this._timerInterval) { clearInterval(this._timerInterval); this._timerInterval = null; }
    return { ok: true, account, isNew: this._pendingMode === 'signup' };
  },

  /* ---------- Full-Screen Multi-Account Login & Signup Gate ---------- */
  showGate(initialTab) {
    document.body.classList.add('auth-locked');
    const old = document.getElementById('authGate');
    if (old) old.remove();

    const accounts = this.getAccounts();
    const owner = accounts[0] || {};
    const gate = document.createElement('div');
    gate.id = 'authGate';
    gate.className = 'auth-gate';

    gate.innerHTML = `
      <div class="auth-card ${initialTab === 'signup' ? 'auth-card-wide' : ''}" id="authCard">
        <div class="auth-brand" style="margin-bottom:14px;">
          <div class="auth-logo-wrap"><img src="assets/logo-mark.png" alt="Logo" /></div>
          <h1>Billing &amp; Accounting Portal</h1>
          <p>Separate private workspace for every Mobile Number &amp; Email</p>
        </div>

        <div class="auth-tabs">
          <button class="auth-tab-btn ${initialTab !== 'signup' ? 'active' : ''}" id="tabLoginBtn">Sign In</button>
          <button class="auth-tab-btn ${initialTab === 'signup' ? 'active' : ''}" id="tabSignupBtn">Create New Account</button>
        </div>

        <!-- TAB 1: SIGN IN -->
        <div id="authLoginPane" class="${initialTab === 'signup' ? 'hidden' : ''}">
          <div class="form-group mb-8" style="text-align:left;">
            <label class="form-label">Registered Mobile Number or Email ID</label>
            <input id="loginContactInp" type="text" class="form-control" style="height:42px;font-size:14px;" placeholder="e.g. 9820144520 or you@company.com" autocomplete="username" />
            <div class="form-hint">If your number/email is new, we'll open the Sign Up form to create your own workspace.</div>
          </div>
          <div id="loginErr" class="auth-err"></div>
          <button id="loginSendBtn" class="btn btn-primary" style="width:100%;height:42px;font-size:14px;">Continue with OTP</button>
          <div class="auth-provider-note" style="margin-top:14px;">
            Demo owner account hint: <strong>${BB.utils.esc(owner.email || 'billing@pateltechlink.in')}</strong> or <strong>${BB.utils.esc(owner.phone || '9820144520')}</strong>
          </div>
        </div>

        <!-- TAB 2: SIGN UP (NEW ACCOUNT DETAILS) -->
        <div id="authSignupPane" class="${initialTab === 'signup' ? '' : 'hidden'}" style="text-align:left;">
          <div id="suNewNotice" class="hidden" style="background:var(--primary-soft);border:1px solid var(--primary-border);color:var(--primary);border-radius:8px;padding:8px 10px;font-size:12px;margin-bottom:10px;">
            New number/email detected! Fill your details below to create your own private interface.
          </div>
          <form id="signupForm" class="form-grid" style="gap:10px;">
            <div class="form-group">
              <label class="form-label">Your Full Name <span class="req">*</span></label>
              <input class="form-control" name="name" required placeholder="e.g. Amit Patel" />
            </div>
            <div class="form-group">
              <label class="form-label">Account Type (Sets Your Interface) <span class="req">*</span></label>
              <select class="form-control" name="accountType" id="suTypeSel">
                ${BB.ACCOUNT_TYPES.map(t => `<option value="${t.id}">${t.label}</option>`).join('')}
              </select>
            </div>
            <div class="form-group full" style="margin-top:-4px;">
              <div class="fs-12 text-muted" id="suTypeDesc">${BB.ACCOUNT_TYPES[0].desc}</div>
            </div>
            <div class="form-group">
              <label class="form-label">Mobile Number <span class="req">*</span></label>
              <input class="form-control" name="phone" required placeholder="10-digit mobile number" />
            </div>
            <div class="form-group">
              <label class="form-label">Email ID <span class="req">*</span></label>
              <input class="form-control" type="email" name="email" required placeholder="name@business.com" />
            </div>
            <div class="form-group" id="suOrgGroup">
              <label class="form-label">Business / Company Name <span class="req">*</span></label>
              <input class="form-control" name="orgName" placeholder="e.g. Patel Traders" />
            </div>
            <div class="form-group">
              <label class="form-label">State (for GST Split)</label>
              <select class="form-control" name="state">
                ${BB.INDIAN_STATES.map(s => `<option value="${BB.utils.esc(s)}" ${s === 'Maharashtra' ? 'selected' : ''}>${BB.utils.esc(s)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group" id="suTaxGroup">
              <label class="form-label">Tax Mode</label>
              <select class="form-control" name="taxMode">
                <option value="GST">Indian GST (CGST/SGST/IGST)</option>
                <option value="SIMPLE">Simple Sales Tax / VAT</option>
                <option value="NONE">Non-GST / No Tax</option>
              </select>
            </div>
            <div class="form-group" id="suCurGroup">
              <label class="form-label">Currency</label>
              <select class="form-control" name="currency">
                ${Object.entries(BB.CURRENCIES).map(([k, v]) => `<option value="${k}">${v.symbol} ${k}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">GSTIN (Optional)</label>
              <input class="form-control" name="gstin" placeholder="15-char GSTIN" style="text-transform:uppercase;" />
            </div>
            <div class="form-group">
              <label class="form-label">UPI ID (Optional, for QR)</label>
              <input class="form-control" name="upiId" placeholder="yourname@upi" />
            </div>
            <div class="form-group full" id="suDemoWrap">
              <label class="flex items-center gap-8 fs-12" style="cursor:pointer;">
                <input type="checkbox" name="loadDemo" />
                Load sample demo data to explore (leave unchecked for a clean empty workspace)
              </label>
            </div>
          </form>
          <div id="suErr" class="auth-err"></div>
          <button id="suSendBtn" class="btn btn-primary" style="width:100%;height:42px;font-size:14px;">Send OTP &amp; Create Workspace</button>
        </div>

        <!-- STEP 2: OTP VERIFICATION -->
        <div id="authOtpPane" class="hidden">
          <div class="fs-13 text-secondary mb-12">
            Enter the 6-digit OTP sent to<br />
            <strong id="otpTargetLabel" style="color:var(--text);"></strong>
          </div>
          <div id="otpDevBanner" class="auth-dev-banner hidden"></div>
          <div class="otp-box-row">
            ${[0,1,2,3,4,5].map(i => `<input type="text" inputmode="numeric" maxlength="1" class="otp-digit" data-oi="${i}" aria-label="Digit ${i+1}" />`).join('')}
          </div>
          <div id="otpErr2" class="auth-err"></div>
          <button id="otpVerifyBtn" class="btn btn-primary" style="width:100%;height:42px;font-size:14px;">Verify OTP &amp; Open Interface</button>
          <div class="flex items-center justify-between mt-12 fs-12">
            <button type="button" class="btn btn-ghost btn-xs" id="otpBackBtn">← Back</button>
            <button type="button" class="btn btn-ghost btn-xs text-primary" id="otpResendBtn" disabled>Resend OTP (30s)</button>
          </div>
          <div class="fs-12 text-muted mt-8" id="otpExpiryText">Code expires in 05:00</div>
        </div>

        <div class="auth-footer">Private Multi-Account Portal &bull; Each account sees only its own data</div>
      </div>
    `;
    document.body.appendChild(gate);

    const card = gate.querySelector('#authCard');
    const tabLogin = gate.querySelector('#tabLoginBtn');
    const tabSignup = gate.querySelector('#tabSignupBtn');
    const loginPane = gate.querySelector('#authLoginPane');
    const signupPane = gate.querySelector('#authSignupPane');
    const otpPane = gate.querySelector('#authOtpPane');
    const suForm = gate.querySelector('#signupForm');
    const suType = gate.querySelector('#suTypeSel');
    const suDesc = gate.querySelector('#suTypeDesc');
    const digits = Array.from(gate.querySelectorAll('.otp-digit'));
    let activeOtpContact = '';

    const switchTab = (mode) => {
      loginPane.classList.toggle('hidden', mode !== 'login');
      signupPane.classList.toggle('hidden', mode !== 'signup');
      otpPane.classList.add('hidden');
      tabLogin.classList.toggle('active', mode === 'login');
      tabSignup.classList.toggle('active', mode === 'signup');
      card.classList.toggle('auth-card-wide', mode === 'signup');
    };
    tabLogin.onclick = () => switchTab('login');
    tabSignup.onclick = () => switchTab('signup');

    suType.onchange = () => {
      const meta = BB.ACCOUNT_TYPES.find(t => t.id === suType.value) || BB.ACCOUNT_TYPES[0];
      suDesc.textContent = meta.desc;
      const isCust = suType.value === 'customer';
      gate.querySelector('#suOrgGroup').classList.toggle('hidden', isCust);
      gate.querySelector('#suTaxGroup').classList.toggle('hidden', isCust);
      gate.querySelector('#suCurGroup').classList.toggle('hidden', isCust);
      gate.querySelector('#suDemoWrap').classList.toggle('hidden', isCust);
    };

    const startCountdown = () => {
      if (this._timerInterval) clearInterval(this._timerInterval);
      const resendBtn = gate.querySelector('#otpResendBtn');
      this._timerInterval = setInterval(() => {
        const expSec = Math.max(0, Math.ceil((this._pendingExpiry - Date.now()) / 1000));
        const resSec = Math.max(0, Math.ceil((this._resendUntil - Date.now()) / 1000));
        const expEl = gate.querySelector('#otpExpiryText');
        if (expEl) expEl.textContent = expSec > 0 ? `Code expires in ${String(Math.floor(expSec/60)).padStart(2,'0')}:${String(expSec%60).padStart(2,'0')}` : 'OTP expired — resend.';
        if (resSec > 0) { resendBtn.disabled = true; resendBtn.textContent = `Resend OTP (${resSec}s)`; }
        else { resendBtn.disabled = false; resendBtn.textContent = 'Resend OTP'; }
      }, 500);
    };

    const openOtpScreen = (res, contactVal) => {
      activeOtpContact = contactVal;
      gate.querySelector('#otpTargetLabel').textContent = res.display;
      const dev = gate.querySelector('#otpDevBanner');
      if (res.mode === 'demo' && res.devCode) {
        dev.innerHTML = `Test OTP (no SMS/Email API connected yet): <strong>${res.devCode}</strong>`;
        dev.classList.remove('hidden');
      } else dev.classList.add('hidden');
      loginPane.classList.add('hidden');
      signupPane.classList.add('hidden');
      otpPane.classList.remove('hidden');
      card.classList.remove('auth-card-wide');
      digits.forEach(d => d.value = '');
      digits[0].focus();
      startCountdown();
    };

    // LOGIN -> existing account sends OTP; NEW contact auto-opens Signup pre-filled!
    const doLogin = async () => {
      const val = gate.querySelector('#loginContactInp').value.trim();
      const err = gate.querySelector('#loginErr');
      err.textContent = '';
      const norm = this._normalizeContact(val);
      if (!norm.valid) { err.textContent = norm.error; return; }

      const existing = this.findAccountByContact(val);
      if (!existing) {
        switchTab('signup');
        gate.querySelector('#suNewNotice').classList.remove('hidden');
        if (norm.type === 'email') suForm.email.value = norm.value;
        else suForm.phone.value = norm.value;
        suForm.name.focus();
        return;
      }

      const btn = gate.querySelector('#loginSendBtn');
      btn.disabled = true; btn.textContent = 'Sending OTP...';
      const res = await this.startOtpChallenge(val, 'login', existing, null);
      btn.disabled = false; btn.textContent = 'Continue with OTP';
      if (!res.ok) { err.textContent = res.error; return; }
      openOtpScreen(res, val);
    };

    gate.querySelector('#loginSendBtn').onclick = doLogin;
    gate.querySelector('#loginContactInp').onkeydown = e => { if (e.key === 'Enter') doLogin(); };

    // SIGNUP -> validate, check duplicates, send OTP!
    gate.querySelector('#suSendBtn').onclick = async () => {
      const err = gate.querySelector('#suErr');
      err.textContent = '';
      if (!suForm.reportValidity()) return;
      const acctType = suForm.accountType.value;
      const phoneNorm = this._normalizeContact(suForm.phone.value);
      const emailNorm = this._normalizeContact(suForm.email.value);
      if (!phoneNorm.valid || phoneNorm.type !== 'phone') { err.textContent = 'Enter a valid 10-digit mobile number.'; return; }
      if (!emailNorm.valid || emailNorm.type !== 'email') { err.textContent = 'Enter a valid email address.'; return; }
      if (acctType !== 'customer' && !suForm.orgName.value.trim()) { err.textContent = 'Please enter your Business / Company Name.'; return; }

      if (this.findAccountByContact(phoneNorm.value) || this.findAccountByContact(emailNorm.value)) {
        err.textContent = 'An account with this mobile or email already exists! Please switch to Sign In.';
        return;
      }

      const sd = {
        name: suForm.name.value.trim(),
        phone: phoneNorm.value,
        email: emailNorm.value,
        accountType: acctType,
        orgName: suForm.orgName.value.trim() || (suForm.name.value.trim()),
        state: suForm.state.value,
        taxMode: suForm.taxMode.value,
        currency: suForm.currency.value,
        gstin: suForm.gstin.value.trim().toUpperCase(),
        upiId: suForm.upiId.value.trim(),
        loadDemo: suForm.loadDemo ? suForm.loadDemo.checked : false
      };

      const btn = gate.querySelector('#suSendBtn');
      btn.disabled = true; btn.textContent = 'Sending OTP...';
      const res = await this.startOtpChallenge(sd.email, 'signup', null, sd);
      btn.disabled = false; btn.textContent = 'Send OTP & Create Workspace';
      if (!res.ok) { err.textContent = res.error; return; }
      openOtpScreen(res, sd.email);
    };

    // OTP VERIFY
    const doVerify = async () => {
      const err2 = gate.querySelector('#otpErr2');
      err2.textContent = '';
      const code = digits.map(d => d.value).join('');
      const res = await this.verifyOTP(activeOtpContact, code);
      if (!res.ok) {
        err2.textContent = res.error;
        digits.forEach(d => d.value = '');
        digits[0].focus();
        return;
      }
      document.body.classList.remove('auth-locked');
      gate.remove();
      BB.app.finishBoot();
      BB.ui.toast(res.isNew ? `Welcome ${res.account.name}! Your personal workspace is ready.` : `Welcome back, ${res.account.name}!`, 'success');
    };

    gate.querySelector('#otpVerifyBtn').onclick = doVerify;
    gate.querySelector('#otpBackBtn').onclick = () => switchTab(this._pendingMode || 'login');
    gate.querySelector('#otpResendBtn').onclick = async () => {
      const res = await this.startOtpChallenge(activeOtpContact, this._pendingMode, this._pendingAccount, this._pendingSignupData);
      if (res.ok) openOtpScreen(res, activeOtpContact);
    };

    digits.forEach((inp, idx) => {
      inp.oninput = () => {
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
      };
    });

    if (initialTab !== 'signup') setTimeout(() => gate.querySelector('#loginContactInp').focus(), 60);
  }
};
