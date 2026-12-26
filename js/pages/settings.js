/* BillBooks — Settings, Branding, Templates, Numbering & Backup */
window.BB = window.BB || {};
BB.pages = BB.pages || {};

BB.pages.settings = {
  tab: 'org',

  render(container) {
    const s = BB.store.state.settings;
    const org = s.org;
    const num = s.numbering;

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Settings</h1>
          <p class="page-subtitle">Configure your business profile, GST, invoice templates &amp; data backups</p>
        </div>
      </div>

      <div class="settings-layout">
        <div class="settings-nav">
          <button class="settings-nav-btn ${this.tab === 'org' ? 'active' : ''}" data-stab="org">${BB.icons.building(16)} Organization</button>
          <button class="settings-nav-btn ${this.tab === 'invoice' ? 'active' : ''}" data-stab="invoice">${BB.icons.fileText(16)} Invoice &amp; Bank</button>
          <button class="settings-nav-btn ${this.tab === 'numbering' ? 'active' : ''}" data-stab="numbering">${BB.icons.percent(16)} Numbering &amp; Tax</button>
          <button class="settings-nav-btn ${this.tab === 'team' ? 'active' : ''}" data-stab="team">${BB.icons.users(16)} Sync, Team &amp; Roles</button>
          <button class="settings-nav-btn ${this.tab === 'data' ? 'active' : ''}" data-stab="data">${BB.icons.download(16)} Backup &amp; Data</button>
        </div>

        <div class="card">
          <div class="card-body" id="settingsPane"></div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-stab]').forEach(btn => {
      btn.onclick = () => { this.tab = btn.dataset.stab; this.render(container); };
    });

    const pane = container.querySelector('#settingsPane');
    if (this.tab === 'org') this._renderOrg(pane, org);
    else if (this.tab === 'invoice') this._renderInvoice(pane, org);
    else if (this.tab === 'numbering') this._renderNumbering(pane, s, org, num);
    else if (this.tab === 'team') BB.pages.teamSettings.render(pane);
    else if (this.tab === 'data') this._renderData(pane);
  },

  _renderOrg(pane, org) {
    pane.innerHTML = `
      <h3 class="card-title mb-16">Organization Profile</h3>
      <form id="orgForm" class="form-grid">
        <div class="form-group full">
          <label class="form-label">Business Logo</label>
          <div class="flex items-center gap-12">
            <div style="width:168px;height:66px;border-radius:10px;border:1px solid var(--border);display:flex;align-items:center;justify-content:center;overflow:hidden;background:#fff;padding:6px;">
              ${org.logoDataUrl ? `<img src="${org.logoDataUrl}" style="width:100%;height:100%;object-fit:contain;" />` : `<span class="text-muted fs-12">No logo</span>`}
            </div>
            <div class="flex gap-8">
              <label class="btn btn-sm" style="cursor:pointer;">
                ${BB.icons.upload(14)} Upload Logo
                <input type="file" id="logoInput" accept="image/*" style="display:none;" />
              </label>
              ${org.logoDataUrl ? `<button type="button" class="btn btn-sm btn-danger-outline" id="removeLogoBtn">Remove</button>` : ''}
            </div>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Organization Name <span class="req">*</span></label>
          <input class="form-control" name="name" required value="${BB.utils.esc(org.name)}" />
        </div>
        <div class="form-group">
          <label class="form-label">Tagline</label>
          <input class="form-control" name="tagline" value="${BB.utils.esc(org.tagline || '')}" placeholder="Shown below company name on invoices" />
        </div>
        <div class="form-group">
          <label class="form-label">Currency</label>
          <select class="form-control" name="currency">
            ${Object.entries(BB.CURRENCIES).map(([k, v]) => `<option value="${k}" ${org.currency === k ? 'selected' : ''}>${v.symbol} — ${v.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <input class="form-control" type="email" name="email" value="${BB.utils.esc(org.email || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">Phone</label>
          <input class="form-control" name="phone" value="${BB.utils.esc(org.phone || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">GSTIN / Tax Registration #</label>
          <div class="flex gap-8">
            <input class="form-control" name="gstin" value="${BB.utils.esc(org.gstin || '')}" style="text-transform:uppercase;flex:1;" />
            <button type="button" class="btn btn-sm" id="orgFetchGstBtn" style="height:37px;">Fetch</button>
          </div>
          <div class="form-hint" id="orgGstHint"></div>
        </div>
        <div class="form-group">
          <label class="form-label">PAN / Business ID</label>
          <input class="form-control" name="pan" value="${BB.utils.esc(org.pan || '')}" style="text-transform:uppercase;" />
        </div>
        <div class="form-group">
          <label class="form-label">Business State (used for CGST/SGST vs IGST)</label>
          <select class="form-control" name="state">
            ${BB.INDIAN_STATES.map(st => `<option value="${BB.utils.esc(st)}" ${org.state === st ? 'selected' : ''}>${BB.utils.esc(st)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Default Tax Mode</label>
          <select class="form-control" name="taxMode">
            <option value="GST" ${org.taxMode === 'GST' ? 'selected' : ''}>Indian GST (CGST / SGST / IGST)</option>
            <option value="SIMPLE" ${org.taxMode === 'SIMPLE' ? 'selected' : ''}>Simple Sales Tax / VAT</option>
            <option value="NONE" ${org.taxMode === 'NONE' ? 'selected' : ''}>No Tax</option>
          </select>
        </div>
        <div class="form-group full">
          <label class="form-label">Registered Address</label>
          <textarea class="form-control" name="address" rows="3">${BB.utils.esc(org.address || '')}</textarea>
        </div>
        <div class="form-group full" style="align-items:flex-end;">
          <button type="submit" class="btn btn-primary">Save Organization Settings</button>
        </div>
      </form>
    `;

    pane.querySelector('#logoInput').onchange = e => {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 600 * 1024) { BB.ui.toast('Please use a logo under 600 KB.', 'error'); return; }
      const reader = new FileReader();
      reader.onload = () => {
        org.logoDataUrl = reader.result;
        BB.store.save();
        BB.ui.toast('Logo uploaded', 'success');
        this._renderOrg(pane, org);
      };
      reader.readAsDataURL(file);
    };
    const remLogo = pane.querySelector('#removeLogoBtn');
    if (remLogo) remLogo.onclick = () => { org.logoDataUrl = ''; BB.store.save(); this._renderOrg(pane, org); };

    pane.querySelector('#orgFetchGstBtn').onclick = async () => {
      const f = pane.querySelector('#orgForm');
      const hint = pane.querySelector('#orgGstHint');
      hint.innerHTML = 'Checking GSTIN...';
      const res = await BB.gst.fetchGSTIN(f.gstin.value);
      if (!res.ok) {
        hint.innerHTML = `<span class="text-danger">${BB.utils.esc(res.error)}</span>`;
        return;
      }
      if (res.state) f.state.value = res.state;
      if (res.pan) f.pan.value = res.pan;
      if (res.address && (!f.address.value.trim() || f.address.value.includes('Update your office'))) f.address.value = res.address;
      hint.innerHTML = `<span class="text-success fw-600">${res.source === 'live' ? 'Live verified:' : 'Decoded:'}</span> ${BB.utils.esc(res.state)} (${res.stateCode}) • PAN: ${BB.utils.esc(res.pan)}`;
      BB.ui.toast('State & PAN auto-filled from GSTIN!', 'success');
    };

    pane.querySelector('#orgForm').onsubmit = e => {
      e.preventDefault();
      const f = e.target;
      org.name = f.name.value.trim();
      org.tagline = f.tagline.value.trim();
      org.currency = f.currency.value;
      org.email = f.email.value.trim();
      org.phone = f.phone.value.trim();
      org.gstin = f.gstin.value.trim().toUpperCase();
      org.pan = f.pan.value.trim().toUpperCase();
      org.state = f.state.value;
      org.taxMode = f.taxMode.value;
      org.address = f.address.value.trim();
      BB.store.save();
      BB.ui.toast('Organization profile saved!', 'success');
    };
  },

  _renderInvoice(pane, org) {
    pane.innerHTML = `
      <h3 class="card-title mb-16">Invoice Template &amp; Bank Details</h3>
      <form id="invSetForm" class="form-grid">
        <div class="form-group">
          <label class="form-label">Default Invoice Template</label>
          <select class="form-control" name="invoiceTemplate">
            <option value="standard" ${org.invoiceTemplate === 'standard' ? 'selected' : ''}>Standard (Clean Zoho Style)</option>
            <option value="modern" ${org.invoiceTemplate === 'modern' ? 'selected' : ''}>Modern Accent Header</option>
            <option value="classic" ${org.invoiceTemplate === 'classic' ? 'selected' : ''}>Classic Boxed Grid</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Accent Color</label>
          <div class="flex items-center gap-8">
            <input type="color" name="accentColor" value="${BB.utils.esc(org.accentColor || '#2563eb')}" style="width:46px;height:37px;border:1px solid var(--border);border-radius:6px;padding:2px;cursor:pointer;" />
            <span class="fs-12 text-muted">Used on headings &amp; Modern banner</span>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Bank Name</label>
          <input class="form-control" name="bankName" value="${BB.utils.esc(org.bankName || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">Branch</label>
          <input class="form-control" name="branch" value="${BB.utils.esc(org.branch || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">Account Number</label>
          <input class="form-control" name="accountNo" value="${BB.utils.esc(org.accountNo || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">IFSC / Routing Code</label>
          <input class="form-control" name="ifsc" value="${BB.utils.esc(org.ifsc || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">UPI ID (printed on invoices)</label>
          <input class="form-control" name="upiId" value="${BB.utils.esc(org.upiId || '')}" placeholder="yourname@bank" />
        </div>
        <div class="form-group">
          <label class="form-label">Authorized Signatory Label</label>
          <input class="form-control" name="signatoryName" value="${BB.utils.esc(org.signatoryName || 'Authorized Signatory')}" />
        </div>
        <div class="form-group full">
          <label class="form-label">Default Customer Notes</label>
          <textarea class="form-control" name="defaultNotes" rows="2">${BB.utils.esc(org.defaultNotes || '')}</textarea>
        </div>
        <div class="form-group full">
          <label class="form-label">Default Terms &amp; Conditions</label>
          <textarea class="form-control" name="defaultTerms" rows="3">${BB.utils.esc(org.defaultTerms || '')}</textarea>
        </div>
        <div class="form-group full" style="align-items:flex-end;">
          <button type="submit" class="btn btn-primary">Save Preferences</button>
        </div>
      </form>
    `;

    pane.querySelector('#invSetForm').onsubmit = e => {
      e.preventDefault();
      const f = e.target;
      org.invoiceTemplate = f.invoiceTemplate.value;
      org.accentColor = f.accentColor.value;
      org.bankName = f.bankName.value.trim();
      org.branch = f.branch.value.trim();
      org.accountNo = f.accountNo.value.trim();
      org.ifsc = f.ifsc.value.trim().toUpperCase();
      org.upiId = f.upiId.value.trim();
      org.signatoryName = f.signatoryName.value.trim();
      org.defaultNotes = f.defaultNotes.value.trim();
      org.defaultTerms = f.defaultTerms.value.trim();
      BB.store.save();
      BB.ui.toast('Invoice preferences saved!', 'success');
    };
  },

  _renderNumbering(pane, s, org, num) {
    pane.innerHTML = `
      <h3 class="card-title mb-16">Document Numbering &amp; Tax Slabs</h3>
      <form id="numForm" class="form-grid">
        <div class="form-group"><label class="form-label">Invoice Prefix</label><input class="form-control" name="invoicePrefix" value="${BB.utils.esc(num.invoicePrefix)}" /></div>
        <div class="form-group"><label class="form-label">Next Invoice #</label><input class="form-control" type="number" name="invoiceNext" value="${num.invoiceNext}" /></div>
        <div class="form-group"><label class="form-label">Estimate Prefix</label><input class="form-control" name="estimatePrefix" value="${BB.utils.esc(num.estimatePrefix)}" /></div>
        <div class="form-group"><label class="form-label">Next Estimate #</label><input class="form-control" type="number" name="estimateNext" value="${num.estimateNext}" /></div>
        <div class="form-group"><label class="form-label">Bill Prefix</label><input class="form-control" name="billPrefix" value="${BB.utils.esc(num.billPrefix)}" /></div>
        <div class="form-group"><label class="form-label">Next Bill #</label><input class="form-control" type="number" name="billNext" value="${num.billNext}" /></div>
        <div class="form-group"><label class="form-label">Credit Note Prefix</label><input class="form-control" name="creditPrefix" value="${BB.utils.esc(num.creditPrefix)}" /></div>
        <div class="form-group"><label class="form-label">Next Credit Note #</label><input class="form-control" type="number" name="creditNext" value="${num.creditNext}" /></div>
        <div class="form-group full">
          <label class="form-label">Available Tax Rates (comma separated %)</label>
          <input class="form-control" name="taxRates" value="${(s.taxRates || [0, 5, 12, 18, 28]).join(', ')}" />
          <span class="form-hint">Standard Indian GST slabs: 0, 5, 12, 18, 28</span>
        </div>
        <div class="form-group full" style="align-items:flex-end;">
          <button type="submit" class="btn btn-primary">Save Numbering &amp; Tax</button>
        </div>
      </form>
    `;
    pane.querySelector('#numForm').onsubmit = e => {
      e.preventDefault();
      const f = e.target;
      num.invoicePrefix = f.invoicePrefix.value;
      num.invoiceNext = Math.max(1, Number(f.invoiceNext.value) || 1);
      num.estimatePrefix = f.estimatePrefix.value;
      num.estimateNext = Math.max(1, Number(f.estimateNext.value) || 1);
      num.billPrefix = f.billPrefix.value;
      num.billNext = Math.max(1, Number(f.billNext.value) || 1);
      num.creditPrefix = f.creditPrefix.value;
      num.creditNext = Math.max(1, Number(f.creditNext.value) || 1);
      const parsed = f.taxRates.value.split(',').map(x => Number(x.trim())).filter(x => !isNaN(x) && x >= 0 && x <= 100);
      if (parsed.length) s.taxRates = [...new Set(parsed)].sort((a, b) => a - b);
      BB.store.save();
      BB.ui.toast('Numbering & tax rates updated!', 'success');
    };
  },

  _renderData(pane) {
    const s = BB.store.state;
    const sizeKb = (new Blob([JSON.stringify(s)]).size / 1024).toFixed(1);
    pane.innerHTML = `
      <h3 class="card-title mb-8">Local Data &amp; Backups</h3>
      <p class="fs-13 text-muted mb-16">All your billing records are stored privately in this browser (currently <strong>${sizeKb} KB</strong>). Download regular JSON backups to keep your data safe or transfer to another computer.</p>

      <div class="grid-2 mb-16">
        <div class="card" style="padding:16px;background:var(--surface-subtle);">
          <div class="fw-600 mb-8">Export Full Backup</div>
          <p class="fs-12 text-muted mb-12">Saves every invoice, customer, item, payment, bill, expense &amp; setting into one JSON file.</p>
          <button class="btn btn-primary btn-sm" id="expJsonBtn">${BB.icons.download(14)} Download Backup (.json)</button>
        </div>
        <div class="card" style="padding:16px;background:var(--surface-subtle);">
          <div class="fw-600 mb-8">Restore from Backup</div>
          <p class="fs-12 text-muted mb-12">Load a previously exported BillBooks JSON backup file (replaces current data).</p>
          <label class="btn btn-sm" style="cursor:pointer;">
            ${BB.icons.upload(14)} Import Backup (.json)
            <input type="file" id="impJsonInput" accept="application/json,.json" style="display:none;" />
          </label>
        </div>
      </div>

      <div class="dropdown-divider" style="margin:18px 0;"></div>
      <div class="fw-600 text-danger mb-8">Reset Options</div>
      <div class="flex gap-8 flex-wrap">
        <button class="btn btn-sm" id="startFreshBtn">Clear All Data (Start Fresh)</button>
        <button class="btn btn-sm btn-danger-outline" id="resetDemoBtn">Restore Demo Sample Data</button>
      </div>
    `;

    pane.querySelector('#expJsonBtn').onclick = () => {
      BB.utils.downloadJSON(`patel-techlink-backup-${BB.utils.today()}.json`, BB.store.state);
      BB.ui.toast('Backup downloaded!', 'success');
    };
    pane.querySelector('#impJsonInput').onchange = e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          BB.store.importJSON(JSON.parse(reader.result));
          BB.ui.toast('Backup restored successfully!', 'success');
          BB.app.navigate('dashboard');
        } catch (err) {
          BB.ui.toast('Invalid backup file: ' + err.message, 'error');
        }
      };
      reader.readAsText(file);
    };
    pane.querySelector('#startFreshBtn').onclick = () => {
      BB.ui.confirm('Start Fresh', 'This will erase all invoices, customers, items, bills & expenses (keeping your organization settings). Make sure you exported a backup first!', () => {
        BB.store.startFresh();
        BB.ui.toast('Workspace cleared — ready for real billing!', 'success');
        BB.app.navigate('dashboard');
      }, { danger: true, okText: 'Clear All Data' });
    };
    pane.querySelector('#resetDemoBtn').onclick = () => {
      BB.ui.confirm('Restore Demo Data', 'Replace current data with the built-in sample dataset?', () => {
        BB.store.resetDemo();
        BB.ui.toast('Demo data restored', 'success');
        BB.app.navigate('dashboard');
      }, { danger: true, okText: 'Restore Demo' });
    };
  }
};
