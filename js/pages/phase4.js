/* Patel Techlink Integrators — Phase 4: Shared Office DB Sync, Team Roles & PIN Lock, Public Catalog Builder */
window.BB = window.BB || {};
BB.pages = BB.pages || {};

/* ===================== SHARED OFFICE DATABASE SYNC ===================== */
BB.sync = {
  _timer: null,
  status: 'local', // 'local' | 'synced' | 'syncing' | 'offline'

  isHttpServer() {
    return window.location.protocol === 'http:' || window.location.protocol === 'https:';
  },

  async checkServer() {
    if (!this.isHttpServer()) return { available: false };
    try {
      const r = await fetch('/api/db?meta=1', { cache: 'no-store' });
      if (!r.ok) return { available: false };
      return await r.json();
    } catch (e) {
      return { available: false };
    }
  },

  async push(silent) {
    if (!this.isHttpServer()) {
      if (!silent) BB.ui.toast('Start via Start Patel Techlink Billing.bat to sync with office PC.', 'warning');
      return false;
    }
    this.status = 'syncing';
    try {
      const r = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(BB.store.state)
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      this.status = 'synced';
      if (!silent) BB.ui.toast('Saved to shared Office PC database (data/office-db.json)!', 'success');
      return true;
    } catch (err) {
      this.status = 'offline';
      if (!silent) BB.ui.toast('Sync push failed: ' + err.message, 'error');
      return false;
    }
  },

  async pull(silent) {
    if (!this.isHttpServer()) {
      if (!silent) BB.ui.toast('Shared server not reachable.', 'warning');
      return false;
    }
    this.status = 'syncing';
    try {
      const r = await fetch('/api/db', { cache: 'no-store' });
      if (!r.ok) throw new Error('No shared database yet. Push from your main PC first.');
      const data = await r.json();
      if (!data || !data.settings || !Array.isArray(data.invoices)) {
        throw new Error('Shared database file is empty.');
      }
      BB.store.state = data;
      BB.store._ensureShape();
      localStorage.setItem('billbooks_db_v1', JSON.stringify(BB.store.state));
      this.status = 'synced';
      if (!silent) {
        BB.ui.toast('Loaded latest shared data from Office PC!', 'success');
        BB.app.refreshChrome();
        BB.app.rerender();
      }
      return true;
    } catch (err) {
      this.status = 'offline';
      if (!silent) BB.ui.toast(err.message, 'warning');
      return false;
    }
  },

  scheduleAutoPush() {
    const sec = (BB.store.state && BB.store.state.security) || {};
    if (!sec.autoSync || !this.isHttpServer()) return;
    if (this._timer) clearTimeout(this._timer);
    this._timer = setTimeout(() => this.push(true), 600);
  }
};

/* ===================== TEAM USERS, ROLES & OPTIONAL PIN LOCK ===================== */
BB.auth = {
  ROLES: {
    admin: { label: 'Admin (Full Access)', canDelete: true, canSettings: true, canReports: true, canApprove: true },
    accountant: { label: 'Accountant (GST, Reports, Purchases)', canDelete: false, canSettings: false, canReports: true, canApprove: false },
    sales: { label: 'Sales (Invoices, Quotes, POS, Customers)', canDelete: false, canSettings: false, canReports: false, canApprove: false },
    viewer: { label: 'Viewer (Read-Only)', canDelete: false, canSettings: false, canReports: true, canApprove: false }
  },

  ensure() {
    if (!Array.isArray(BB.store.state.users) || !BB.store.state.users.length) {
      BB.store.state.users = [
        { id: 'usr_admin', name: 'Owner / Admin', role: 'admin', pin: '' }
      ];
    }
    if (!BB.store.state.security || typeof BB.store.state.security !== 'object') {
      BB.store.state.security = {
        activeUserId: 'usr_admin',
        pinLockEnabled: false,
        autoSync: false,
        approvalThreshold: 100000
      };
    }
    return BB.store.state.security;
  },

  activeUser() {
    const sec = this.ensure();
    return BB.store.state.users.find(u => u.id === sec.activeUserId) || BB.store.state.users[0];
  },

  isUnlocked() {
    const sec = this.ensure();
    if (!sec.pinLockEnabled) return true;
    const anyPin = BB.store.state.users.some(u => (u.pin || '').trim().length >= 4);
    if (!anyPin) return true;
    return sessionStorage.getItem('pt_billing_unlocked') === '1';
  },

  lock() {
    sessionStorage.removeItem('pt_billing_unlocked');
    this.showLockScreen();
  },

  showLockScreen() {
    const existing = document.getElementById('pinLockOverlay');
    if (existing) existing.remove();
    const org = BB.store.state.settings.org;
    const users = BB.store.state.users;
    const div = document.createElement('div');
    div.id = 'pinLockOverlay';
    div.style.cssText = 'position:fixed;inset:0;z-index:300;background:#0f1f38;display:flex;align-items:center;justify-content:center;padding:20px;';
    div.innerHTML = `
      <div style="background:#fff;border-radius:16px;padding:30px 28px;width:100%;max-width:360px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,0.4);">
        <img src="assets/logo-mark.png" alt="Logo" style="width:64px;height:64px;object-fit:contain;margin-bottom:10px;" />
        <h2 style="margin:0 0 4px;font-size:18px;color:#0f1f38;">${BB.utils.esc(org.name)}</h2>
        <p class="fs-12 text-muted" style="margin:0 0 18px;">Select your user and enter your 4-digit PIN</p>
        <div class="form-group mb-12" style="text-align:left;">
          <label class="form-label">User Profile</label>
          <select id="lockUserSel" class="form-control">
            ${users.map(u => `<option value="${u.id}">${BB.utils.esc(u.name)} (${BB.utils.esc(u.role)})</option>`).join('')}
          </select>
        </div>
        <div class="form-group mb-12" style="text-align:left;">
          <label class="form-label">PIN</label>
          <input id="lockPinInp" type="password" inputmode="numeric" maxlength="8" class="form-control text-center" placeholder="••••" style="font-size:18px;letter-spacing:0.3em;" />
        </div>
        <div id="lockErr" class="fs-12 text-danger mb-8" style="min-height:16px;"></div>
        <button id="lockUnlockBtn" class="btn btn-primary" style="width:100%;height:40px;">Unlock Workspace</button>
      </div>
    `;
    document.body.appendChild(div);
    const tryUnlock = () => {
      const uid = div.querySelector('#lockUserSel').value;
      const pin = div.querySelector('#lockPinInp').value.trim();
      const user = users.find(u => u.id === uid);
      if (!user) return;
      if (user.pin && user.pin !== pin) {
        div.querySelector('#lockErr').textContent = 'Incorrect PIN. Please try again.';
        return;
      }
      BB.store.state.security.activeUserId = user.id;
      sessionStorage.setItem('pt_billing_unlocked', '1');
      div.remove();
      BB.app.refreshChrome();
      BB.app.rerender();
      BB.ui.toast(`Welcome, ${user.name}!`, 'success');
    };
    div.querySelector('#lockUnlockBtn').onclick = tryUnlock;
    div.querySelector('#lockPinInp').onkeydown = e => { if (e.key === 'Enter') tryUnlock(); };
    div.querySelector('#lockPinInp').focus();
  }
};

/* ===================== PUBLIC PRODUCT & SERVICE CATALOG ===================== */
BB.pages.catalog = {
  renderStandalone() {
    document.body.innerHTML = `<div id="catalogStandaloneRoot" style="min-height:100vh;background:var(--bg);padding:24px 16px;"></div>`;
    this.renderInto(document.getElementById('catalogStandaloneRoot'), true);
  },

  openModal() {
    BB.ui.openModal({
      title: 'Shareable Product & Service Catalog',
      size: 'xl',
      body: `<div id="catalogModalHost"></div>`,
      footer: `
        <button class="btn btn-sm" id="catCopyUrl">Copy Public Link</button>
        <button class="btn btn-sm" id="catPrintBtn">${BB.icons.printer(14)} Print Catalog</button>
        <button class="btn btn-primary btn-sm" id="catCloseBtn">Close</button>
      `,
      onMount: (el, close) => {
        this.renderInto(el.querySelector('#catalogModalHost'), false);
        el.querySelector('#catCloseBtn').onclick = close;
        el.querySelector('#catCopyUrl').onclick = () => {
          const url = window.location.origin + window.location.pathname + '?catalog=1';
          if (navigator.clipboard) navigator.clipboard.writeText(url);
          BB.ui.toast('Catalog link copied: ' + url, 'success');
        };
        el.querySelector('#catPrintBtn').onclick = () => {
          const html = el.querySelector('#catalogModalHost').innerHTML;
          close();
          BB.print._showOverlay('Product & Service Catalog', `<div class="inv-sheet" style="padding:12mm;">${html}</div>`, false);
        };
      }
    });
  },

  renderInto(host, standalone) {
    const org = BB.store.state.settings.org;
    const items = BB.store.state.items || [];
    const cleanPhone = String(org.phone || '').replace(/\D/g, '');
    const waPhone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;

    host.innerHTML = `
      <div style="max-width:1040px;margin:0 auto;">
        <div class="card" style="padding:22px 24px;margin-bottom:16px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;border-top:4px solid #f26722;">
          <div class="flex items-center gap-12">
            ${org.logoDataUrl ? `<img src="${org.logoDataUrl}" alt="Logo" style="max-height:54px;max-width:190px;object-fit:contain;" />` : ''}
            <div>
              <h1 style="margin:0;font-size:20px;color:#0f2442;">${BB.utils.esc(org.name)}</h1>
              <div class="fs-12 fw-600" style="color:#f26722;">${BB.utils.esc(org.tagline || '')}</div>
              <div class="fs-12 text-muted">${BB.utils.esc(org.phone || '')} ${org.email ? '• ' + BB.utils.esc(org.email) : ''}</div>
            </div>
          </div>
          ${standalone ? `<a href="./" class="btn btn-sm">← Back to App</a>` : ''}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(230px, 1fr));gap:14px;">
          ${items.map(it => {
            const msg = encodeURIComponent(`Hello ${org.name}, I would like to inquire about "${it.name}" (${BB.utils.fmtMoney(it.rate)} + ${it.taxRate}% GST).`);
            const waUrl = waPhone ? `https://wa.me/${waPhone}?text=${msg}` : `https://wa.me/?text=${msg}`;
            const stockBadge = it.type === 'Goods' && it.stock !== null
              ? (Number(it.stock) > 5 ? `<span class="badge badge-paid">In Stock</span>` : Number(it.stock) > 0 ? `<span class="badge badge-warning">Limited Stock</span>` : `<span class="badge badge-overdue">Out of Stock</span>`)
              : `<span class="badge badge-purple">Service</span>`;
            return `<div class="card" style="padding:16px;display:flex;flex-direction:column;gap:8px;">
              <div class="flex justify-between items-center">
                ${stockBadge}
                <span class="fs-12 text-muted tabular">HSN ${BB.utils.esc(it.hsn || '—')}</span>
              </div>
              <div class="fw-700" style="font-size:14.5px;color:#0f2442;">${BB.utils.esc(it.name)}</div>
              <div class="fs-12 text-muted" style="flex:1;">${BB.utils.esc(it.desc || 'Quality solution by ' + org.name)}</div>
              <div class="flex items-baseline justify-between" style="padding-top:8px;border-top:1px solid var(--border);">
                <span class="fw-700 tabular" style="font-size:16px;color:#0f2442;">${BB.utils.fmtMoney(it.rate)}<span class="fs-12 fw-500 text-muted">/${BB.utils.esc(it.unit || 'Unit')}</span></span>
                <span class="fs-12 text-muted">+${it.taxRate}% GST</span>
              </div>
              <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-sm btn-success" style="text-decoration:none;">Inquire on WhatsApp</a>
            </div>`;
          }).join('')}
        </div>
      </div>
    `;
  }
};

/* ===================== SETTINGS TAB: SYNC, TEAM & ROLES ===================== */
BB.pages.teamSettings = {
  render(pane) {
    const sec = BB.auth.ensure();
    const users = BB.store.state.users;
    const isServer = BB.sync.isHttpServer();
    const otpCfg = BB.otp ? BB.otp.getConfig() : { enabled: true, provider: 'demo', sessionHours: 12 };

    pane.innerHTML = `
      <div class="flex items-center justify-between flex-wrap gap-8 mb-8">
        <div>
          <h3 class="card-title flex items-center gap-8">${BB.icons.shield(16)} OTP Login &amp; Access Security</h3>
          <div class="fs-12 text-muted">Block all organization details, invoices &amp; reports until the user verifies a 6-digit OTP</div>
        </div>
        <button class="btn btn-sm btn-danger-outline" id="otpLockNowBtn">${BB.icons.logOut(14)} Lock / Sign Out Now</button>
      </div>

      <div class="card mb-16" style="padding:14px 16px;background:var(--surface-subtle);">
        <form id="otpCfgForm" class="form-grid">
          <div class="form-group">
            <label class="flex items-center gap-8 fs-13 fw-600" style="cursor:pointer;">
              <input type="checkbox" name="enabled" ${otpCfg.enabled ? 'checked' : ''} />
              Require OTP Login to Access App
            </label>
          </div>
          <div class="form-group">
            <label class="flex items-center gap-8 fs-13 fw-600" style="cursor:pointer;">
              <input type="checkbox" name="restrictToRegistered" ${otpCfg.restrictToRegistered ? 'checked' : ''} />
              Restrict to Registered Users Only
            </label>
          </div>
          <div class="form-group">
            <label class="form-label">OTP Delivery Provider</label>
            <select class="form-control" name="provider" id="otpProvSel">
              <option value="demo" ${otpCfg.provider === 'demo' ? 'selected' : ''}>Demo / Local Test Mode</option>
              <option value="emailjs" ${otpCfg.provider === 'emailjs' ? 'selected' : ''}>EmailJS (Real Email OTP — Free)</option>
              <option value="webhook" ${otpCfg.provider === 'webhook' ? 'selected' : ''}>Custom HTTPS SMS / Email API</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Auto-Logout Session After</label>
            <select class="form-control" name="sessionHours">
              ${[4, 12, 24, 168].map(h => `<option value="${h}" ${Number(otpCfg.sessionHours) === h ? 'selected' : ''}>${h === 168 ? '7 Days' : h + ' Hours'}</option>`).join('')}
            </select>
          </div>

          <div id="otpEmailJsFields" class="form-group full ${otpCfg.provider === 'emailjs' ? '' : 'hidden'}">
            <div class="form-grid-3">
              <div class="form-group"><label class="form-label">EmailJS Service ID</label><input class="form-control" name="emailjsServiceId" value="${BB.utils.esc(otpCfg.emailjsServiceId || '')}" placeholder="service_xxxxxx" /></div>
              <div class="form-group"><label class="form-label">EmailJS Template ID</label><input class="form-control" name="emailjsTemplateId" value="${BB.utils.esc(otpCfg.emailjsTemplateId || '')}" placeholder="template_xxxxxx" /></div>
              <div class="form-group"><label class="form-label">EmailJS Public Key</label><input class="form-control" name="emailjsPublicKey" value="${BB.utils.esc(otpCfg.emailjsPublicKey || '')}" placeholder="public_key" /></div>
            </div>
            <span class="form-hint">Template variables sent: <code>{{to_email}}</code>, <code>{{otp_code}}</code>, <code>{{company_name}}</code>, <code>{{expires_in}}</code></span>
          </div>

          <div id="otpWebhookFields" class="form-group full ${otpCfg.provider === 'webhook' ? '' : 'hidden'}">
            <div class="form-grid">
              <div class="form-group full"><label class="form-label">OTP Dispatch HTTPS URL (POST)</label><input class="form-control" name="webhookUrl" value="${BB.utils.esc(otpCfg.webhookUrl || '')}" placeholder="https://your-api.com/send-otp" /></div>
              <div class="form-group"><label class="form-label">Auth Header Name</label><input class="form-control" name="webhookAuthHeader" value="${BB.utils.esc(otpCfg.webhookAuthHeader || 'Authorization')}" /></div>
              <div class="form-group"><label class="form-label">API Key / Bearer Token</label><input class="form-control" type="password" name="webhookAuthToken" value="${BB.utils.esc(otpCfg.webhookAuthToken || '')}" /></div>
            </div>
          </div>

          <div class="form-group full" style="align-items:flex-start;">
            <button type="submit" class="btn btn-primary btn-sm">Save OTP Security Settings</button>
            <div class="fs-12 text-muted mt-8" style="line-height:1.45;">
              <strong>Security Note:</strong> Because GitHub Pages hosts static browser files, this gate strictly hides all organization details from normal users &amp; customers. For server-enforced, tamper-proof OTP auth + shared cloud database, connect <strong>Supabase Auth</strong> or <strong>Firebase Auth</strong>.
            </div>
          </div>
        </form>
      </div>

      <div class="dropdown-divider" style="margin:18px 0;"></div>

      <h3 class="card-title mb-8">Shared Office Sync (PC &amp; Phone over Wi-Fi)</h3>
      <p class="fs-12 text-muted mb-12">
        Save your workspace to a central JSON database on the host PC (<code>data/office-db.json</code>) so your PC and phone on the same Wi-Fi always share the exact same live invoices, stock &amp; customers.
      </p>
      <div class="card mb-16" style="padding:14px 16px;background:var(--surface-subtle);">
        <div class="flex items-center justify-between flex-wrap gap-12">
          <div class="fs-12" id="syncStatusText">Checking local office server...</div>
          <div class="flex gap-8 flex-wrap">
            <button class="btn btn-primary btn-sm" id="syncPushBtn" ${isServer ? '' : 'disabled'}>Push This Device → Office PC</button>
            <button class="btn btn-sm" id="syncPullBtn" ${isServer ? '' : 'disabled'}>Pull Office PC → This Device</button>
          </div>
        </div>
        <label class="flex items-center gap-8 fs-12 mt-12" style="cursor:pointer;">
          <input type="checkbox" id="syncAutoChk" ${sec.autoSync ? 'checked' : ''} ${isServer ? '' : 'disabled'} />
          <strong>Auto-Sync changes</strong> automatically to Office PC after every edit
        </label>
      </div>

      <div class="dropdown-divider" style="margin:18px 0;"></div>

      <div class="flex items-center justify-between flex-wrap gap-8 mb-12">
        <div>
          <h3 class="card-title">Team Users, Roles &amp; PIN Lock</h3>
          <div class="fs-12 text-muted">Assign roles (Admin, Accountant, Sales, Viewer) &amp; optional 4-digit PIN security</div>
        </div>
        <div class="flex gap-8">
          <button class="btn btn-sm" id="tsAddUserBtn">${BB.icons.plus(14)} Add User</button>
          ${sec.pinLockEnabled ? `<button class="btn btn-sm btn-danger-outline" id="tsLockNowBtn">Lock Now</button>` : ''}
        </div>
      </div>

      <div class="table-wrap mb-12" style="border:1px solid var(--border);border-radius:8px;">
        <table class="data-table">
          <thead><tr><th>Name</th><th>Email / Mobile (for OTP)</th><th>Role</th><th>Active</th><th class="text-right">Actions</th></tr></thead>
          <tbody>
            ${users.map(u => `<tr>
              <td class="fw-600">${BB.utils.esc(u.name)}</td>
              <td class="fs-12 text-muted">${BB.utils.esc([u.email, u.phone].filter(Boolean).join(' • ') || 'Not set')}</td>
              <td><span class="badge badge-info" style="text-transform:capitalize;">${BB.utils.esc(u.role)}</span></td>
              <td>${sec.activeUserId === u.id ? '<span class="badge badge-paid">Active</span>' : `<button class="btn btn-xs" data-sw-u="${u.id}">Switch</button>`}</td>
              <td class="text-right">
                <div class="row-actions">
                  <button class="icon-btn" data-ed-u="${u.id}">${BB.icons.edit(14)}</button>
                  ${users.length > 1 ? `<button class="icon-btn" data-rm-u="${u.id}" style="color:var(--danger);">${BB.icons.trash(14)}</button>` : ''}
                </div>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>

      <div class="form-grid">
        <div class="form-group">
          <label class="flex items-center gap-8 fs-13 fw-600" style="cursor:pointer;">
            <input type="checkbox" id="pinLockChk" ${sec.pinLockEnabled ? 'checked' : ''} />
            Require PIN when opening app
          </label>
          <span class="form-hint">Make sure at least one Admin user has a 4+ digit PIN set first!</span>
        </div>
        <div class="form-group">
          <label class="form-label">PO / Estimate Approval Threshold</label>
          <input class="form-control num" type="number" id="apprThresh" value="${sec.approvalThreshold || 100000}" />
        </div>
      </div>

      <div class="dropdown-divider" style="margin:18px 0;"></div>
      <div class="flex items-center justify-between flex-wrap gap-8">
        <div>
          <div class="fw-600 fs-13">Standalone Customer Catalog Link</div>
          <div class="fs-12 text-muted">Shareable mobile-friendly catalog with WhatsApp inquiry buttons (hides your accounting dashboard).</div>
        </div>
        <button class="btn btn-primary btn-sm" id="openCatBtn">Open Catalog Builder</button>
      </div>
    `;

    pane.querySelector('#otpLockNowBtn').onclick = () => BB.otp.logout();
    const provSel = pane.querySelector('#otpProvSel');
    provSel.onchange = () => {
      pane.querySelector('#otpEmailJsFields').classList.toggle('hidden', provSel.value !== 'emailjs');
      pane.querySelector('#otpWebhookFields').classList.toggle('hidden', provSel.value !== 'webhook');
    };
    pane.querySelector('#otpCfgForm').onsubmit = e => {
      e.preventDefault();
      const f = e.target;
      otpCfg.enabled = f.enabled.checked;
      otpCfg.restrictToRegistered = f.restrictToRegistered.checked;
      otpCfg.provider = f.provider.value;
      otpCfg.sessionHours = Number(f.sessionHours.value) || 12;
      otpCfg.emailjsServiceId = f.emailjsServiceId.value.trim();
      otpCfg.emailjsTemplateId = f.emailjsTemplateId.value.trim();
      otpCfg.emailjsPublicKey = f.emailjsPublicKey.value.trim();
      otpCfg.webhookUrl = f.webhookUrl.value.trim();
      otpCfg.webhookAuthHeader = f.webhookAuthHeader.value.trim() || 'Authorization';
      otpCfg.webhookAuthToken = f.webhookAuthToken.value.trim();
      BB.store.save();
      BB.ui.toast('OTP Security settings saved!', 'success');
    };

    BB.sync.checkServer().then(meta => {
      const el = pane.querySelector('#syncStatusText');
      if (!el) return;
      if (!meta.available) {
        el.innerHTML = `<span class="text-warning fw-600">Local-only mode</span> — Launch via <code>Start Patel Techlink Billing.bat</code> for shared Wi-Fi sync.`;
      } else if (meta.hasDb) {
        el.innerHTML = `<span class="text-success fw-600">Office PC DB Ready</span> (${meta.sizeKb} KB &bull; Updated: ${BB.utils.esc(meta.updated)})`;
      } else {
        el.innerHTML = `<span class="text-primary fw-600">Server Connected</span> — Click <strong>Push This Device → Office PC</strong> once to create the shared database.`;
      }
    });

    pane.querySelector('#syncPushBtn').onclick = async () => { await BB.sync.push(false); this.render(pane); };
    pane.querySelector('#syncPullBtn').onclick = async () => { await BB.sync.pull(false); };
    pane.querySelector('#syncAutoChk').onchange = e => {
      sec.autoSync = e.target.checked;
      BB.store.save();
      BB.ui.toast(sec.autoSync ? 'Auto-Sync enabled!' : 'Auto-Sync disabled', 'success');
    };
    pane.querySelector('#pinLockChk').onchange = e => {
      if (e.target.checked && !users.some(u => (u.pin || '').length >= 4)) {
        e.target.checked = false;
        BB.ui.toast('Set a 4-digit PIN on your Admin user first!', 'warning');
        return;
      }
      sec.pinLockEnabled = e.target.checked;
      BB.store.save();
      BB.ui.toast(sec.pinLockEnabled ? 'PIN Lock enabled!' : 'PIN Lock disabled', 'success');
      this.render(pane);
    };
    pane.querySelector('#apprThresh').onchange = e => { sec.approvalThreshold = Number(e.target.value) || 0; BB.store.save(); };
    const lockBtn = pane.querySelector('#tsLockNowBtn');
    if (lockBtn) lockBtn.onclick = () => BB.auth.lock();
    pane.querySelector('#openCatBtn').onclick = () => BB.pages.catalog.openModal();

    const openUserModal = (existing) => {
      const u = existing || { name: '', email: '', phone: '', role: 'sales', pin: '' };
      BB.ui.openModal({
        title: existing ? 'Edit Team User' : 'Add Team User',
        size: 'sm',
        body: `
          <form id="uForm" class="form-grid">
            <div class="form-group full"><label class="form-label">Name <span class="req">*</span></label><input class="form-control" name="name" required value="${BB.utils.esc(u.name)}" /></div>
            <div class="form-group full"><label class="form-label">Email (for OTP Login)</label><input class="form-control" type="email" name="email" value="${BB.utils.esc(u.email || '')}" placeholder="user@company.com" /></div>
            <div class="form-group full"><label class="form-label">Mobile Number (for OTP Login)</label><input class="form-control" name="phone" value="${BB.utils.esc(u.phone || '')}" placeholder="10-digit mobile" /></div>
            <div class="form-group full"><label class="form-label">Role</label>
              <select class="form-control" name="role">
                ${Object.entries(BB.auth.ROLES).map(([k, v]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${v.label}</option>`).join('')}
              </select>
            </div>
            <div class="form-group full"><label class="form-label">4-Digit PIN (Optional)</label><input class="form-control" type="password" inputmode="numeric" name="pin" value="${BB.utils.esc(u.pin || '')}" placeholder="Leave blank for no PIN" /></div>
          </form>
        `,
        footer: `<button class="btn" id="uCancel">Cancel</button><button class="btn btn-primary" id="uSave">Save User</button>`,
        onMount: (el, close) => {
          el.querySelector('#uCancel').onclick = close;
          const f = el.querySelector('#uForm');
          el.querySelector('#uSave').onclick = () => {
            if (!f.reportValidity()) return;
            const rec = { id: existing ? existing.id : BB.utils.uid('usr'), name: f.name.value.trim(), email: f.email.value.trim().toLowerCase(), phone: f.phone.value.trim(), role: f.role.value, pin: f.pin.value.trim() };
            if (existing) {
              const idx = users.findIndex(x => x.id === existing.id);
              if (idx >= 0) users[idx] = rec;
            } else users.push(rec);
            BB.store.save();
            close();
            this.render(pane);
          };
        }
      });
    };

    pane.querySelector('#tsAddUserBtn').onclick = () => openUserModal();
    pane.querySelectorAll('[data-ed-u]').forEach(b => b.onclick = () => openUserModal(users.find(x => x.id === b.dataset.edU)));
    pane.querySelectorAll('[data-sw-u]').forEach(b => b.onclick = () => {
      sec.activeUserId = b.dataset.swU;
      BB.store.save();
      BB.ui.toast('Switched active user', 'success');
      this.render(pane);
    });
    pane.querySelectorAll('[data-rm-u]').forEach(b => b.onclick = () => {
      BB.store.state.users = users.filter(x => x.id !== b.dataset.rmU);
      if (sec.activeUserId === b.dataset.rmU) sec.activeUserId = BB.store.state.users[0].id;
      BB.store.save();
      this.render(pane);
    });
  }
};
