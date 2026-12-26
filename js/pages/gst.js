/* Patel Techlink Integrators — GST Hub (Auto Fetch, Reconcile & Push) */
window.BB = window.BB || {};
BB.pages = BB.pages || {};

BB.pages.gst = {
  tab: 'overview',
  g1Sub: 'b2b',
  period: 'all',

  render(container) {
    const cfg = BB.gst.getConfig();
    const g1 = BB.gst.buildGSTR1(this.period);
    const g3b = BB.gst.buildGSTR3B(this.period);
    const rec = cfg.lastGstr2b ? BB.gst.reconcileGSTR2B(cfg.lastGstr2b) : null;

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>GST Filing &amp; Sync Hub</h1>
          <p class="page-subtitle">Auto-fetch GSTIN &amp; GSTR-2B purchase data, reconcile ITC, and push GSTR-1 / e-Invoices</p>
        </div>
        <div class="page-actions">
          <select class="form-control" id="gstPeriodSel" style="width:155px;height:33px;font-size:12.5px;">
            <option value="all" ${this.period === 'all' ? 'selected' : ''}>All Periods</option>
            ${BB.utils.lastNMonths(6).reverse().map(m => `<option value="${m}" ${this.period === m ? 'selected' : ''}>${BB.utils.monthLabel(m)} (${BB.gst.periodToFP(m)})</option>`).join('')}
          </select>
          <span class="badge ${cfg.enabled && (cfg.gstr1PushUrl || cfg.gstinLookupUrl) ? 'badge-paid' : 'badge-draft'}">
            ${cfg.enabled && (cfg.gstr1PushUrl || cfg.gstinLookupUrl) ? 'Live API Ready' : 'Portal JSON / Offline Mode'}
          </span>
        </div>
      </div>

      <div class="card">
        <div class="tabs">
          <button class="tab-btn ${this.tab === 'overview' ? 'active' : ''}" data-gtab="overview">Overview &amp; Sync</button>
          <button class="tab-btn ${this.tab === 'gstr1' ? 'active' : ''}" data-gtab="gstr1">GSTR-1 (Push Sales) <span class="tab-count">${g1.totals.invCount}</span></button>
          <button class="tab-btn ${this.tab === 'gstr2b' ? 'active' : ''}" data-gtab="gstr2b">GSTR-2B (Fetch &amp; Match) ${rec ? `<span class="tab-count">${rec.summary.total}</span>` : ''}</button>
          <button class="tab-btn ${this.tab === 'gstr3b' ? 'active' : ''}" data-gtab="gstr3b">GSTR-3B Summary</button>
          <button class="tab-btn ${this.tab === 'setup' ? 'active' : ''}" data-gtab="setup">API Setup &amp; e-Invoice</button>
        </div>
        <div class="card-body" id="gstTabBody"></div>
      </div>
    `;

    container.querySelector('#gstPeriodSel').onchange = e => { this.period = e.target.value; this.render(container); };
    container.querySelectorAll('[data-gtab]').forEach(btn => {
      btn.onclick = () => { this.tab = btn.dataset.gtab; this.render(container); };
    });

    const body = container.querySelector('#gstTabBody');
    if (this.tab === 'overview') this._renderOverview(body, g1, g3b, rec, cfg);
    else if (this.tab === 'gstr1') this._renderGSTR1(body, g1, cfg);
    else if (this.tab === 'gstr2b') this._renderGSTR2B(body, rec, cfg);
    else if (this.tab === 'gstr3b') this._renderGSTR3B(body, g3b);
    else if (this.tab === 'setup') this._renderSetup(body, cfg);
  },

  _renderOverview(el, g1, g3b, rec, cfg) {
    const s = BB.store.state;
    const org = s.settings.org;
    const orgGstinCheck = BB.gst.parseGSTIN(org.gstin);
    const missingHsn = s.invoices.filter(i => i.status !== 'void' && (i.items || []).some(l => !l.hsn)).length;
    const draftInv = s.invoices.filter(i => i.status === 'draft').length;
    const unregisteredCust = s.customers.filter(c => !c.gstin).length;

    el.innerHTML = `
      <div class="grid-4 mb-16">
        <div class="kpi-card">
          <div>
            <div class="kpi-label">B2B + B2C Invoices</div>
            <div class="kpi-value">${g1.totals.invCount}</div>
            <div class="kpi-meta">${g1.b2bRows.length} B2B &bull; ${g1.b2csRows.length} B2C</div>
          </div>
          <div class="kpi-icon" style="background:var(--primary-soft);color:var(--primary);">${BB.icons.fileText(18)}</div>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Output GST (GSTR-1)</div>
            <div class="kpi-value">${BB.utils.fmtMoney(g1.totals.tax)}</div>
            <div class="kpi-meta">Taxable: ${BB.utils.fmtMoney(g1.totals.taxable)}</div>
          </div>
          <div class="kpi-icon" style="background:var(--warning-soft);color:var(--warning);">${BB.icons.percent(18)}</div>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Eligible ITC (Purchases)</div>
            <div class="kpi-value text-success">${BB.utils.fmtMoney(g3b.itc.total)}</div>
            <div class="kpi-meta">${rec ? `${rec.summary.matched} matched in 2B` : 'Import GSTR-2B to verify'}</div>
          </div>
          <div class="kpi-icon" style="background:var(--success-soft);color:var(--success);">${BB.icons.checkCircle(18)}</div>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Net Cash Tax Payable</div>
            <div class="kpi-value text-primary">${BB.utils.fmtMoney(g3b.cash.total)}</div>
            <div class="kpi-meta">After ITC set-off</div>
          </div>
          <div class="kpi-icon" style="background:var(--purple-soft);color:var(--purple);">${BB.icons.landmark(18)}</div>
        </div>
      </div>

      <div class="grid-2 mb-16">
        <div class="card" style="padding:18px;background:var(--surface-subtle);">
          <div class="fw-700 mb-8 flex items-center gap-8">${BB.icons.upload(16)} Push Sales Data (GSTR-1)</div>
          <p class="fs-12 text-muted mb-12">Export official GST Portal-compatible JSON (`b2b`, `b2cs`, `cdnr`, `hsn`) or push directly via your configured GSP API.</p>
          <div class="flex gap-8 flex-wrap">
            <button class="btn btn-primary btn-sm" id="ovDlG1">${BB.icons.download(14)} Download GSTR-1 JSON</button>
            <button class="btn btn-sm" id="ovPushG1">${BB.icons.send(14)} Push via GSP API</button>
            <button class="btn btn-ghost btn-sm" id="ovViewG1">Preview Tables →</button>
          </div>
        </div>

        <div class="card" style="padding:18px;background:var(--surface-subtle);">
          <div class="fw-700 mb-8 flex items-center gap-8">${BB.icons.download(16)} Fetch &amp; Reconcile Purchases (GSTR-2B)</div>
          <p class="fs-12 text-muted mb-12">Import your GSTR-2B JSON from gst.gov.in (or pull via API) to auto-match supplier bills and import missing invoices in 1 click.</p>
          <div class="flex gap-8 flex-wrap">
            <button class="btn btn-primary btn-sm" id="ovGo2B">${BB.icons.refresh(14)} Open GSTR-2B Matcher</button>
            <button class="btn btn-sm" id="ovSample2B">Try Sample GSTR-2B</button>
          </div>
        </div>
      </div>

      <!-- Quick GSTIN Verify Bar -->
      <div class="card mb-16" style="padding:16px 18px;">
        <div class="fw-600 fs-13 mb-8">Quick GSTIN Lookup &amp; Verification</div>
        <div class="flex gap-8 flex-wrap items-center">
          <input class="form-control" id="ovGstinInp" placeholder="Enter 15-char GSTIN (e.g. 27AABCT7766N1Z3)" style="max-width:340px;text-transform:uppercase;" />
          <button class="btn btn-primary btn-sm" id="ovGstinBtn" style="height:37px;">${BB.icons.search(14)} Fetch GST Details</button>
          <div id="ovGstinResult" class="fs-12" style="flex:1;min-width:220px;"></div>
        </div>
      </div>

      <div class="grid-2">
        <!-- Readiness Checklist -->
        <div class="card">
          <div class="card-header"><h3 class="card-title">Filing Readiness Check</h3></div>
          <div class="card-body-flush">
            <div class="bank-row">
              <span class="fs-13">Your GSTIN (${BB.utils.esc(org.gstin || 'Not set')})</span>
              <span class="badge ${orgGstinCheck.valid && orgGstinCheck.checksumOk ? 'badge-paid' : 'badge-warning'}">${orgGstinCheck.valid && orgGstinCheck.checksumOk ? 'Valid' : 'Check in Settings'}</span>
            </div>
            <div class="bank-row">
              <span class="fs-13">Invoices missing HSN/SAC code</span>
              <span class="badge ${missingHsn === 0 ? 'badge-paid' : 'badge-warning'}">${missingHsn === 0 ? 'All set' : missingHsn + ' invoice(s)'}</span>
            </div>
            <div class="bank-row">
              <span class="fs-13">Draft invoices (excluded from GSTR-1)</span>
              <span class="badge ${draftInv === 0 ? 'badge-paid' : 'badge-draft'}">${draftInv} draft</span>
            </div>
            <div class="bank-row">
              <span class="fs-13">Customers without GSTIN (reported in B2CS)</span>
              <span class="badge badge-info">${unregisteredCust}</span>
            </div>
          </div>
        </div>

        <!-- Sync History -->
        <div class="card">
          <div class="card-header"><h3 class="card-title">Recent Fetch / Push Log</h3></div>
          <div class="card-body-flush">
            ${cfg.history.length ? cfg.history.slice(0, 6).map(h => `
              <div class="activity-item">
                <span class="activity-dot" style="background:${h.status === 'success' ? 'var(--success)' : h.status === 'error' ? 'var(--danger)' : 'var(--warning)'};"></span>
                <div style="min-width:0;flex:1;">
                  <div class="fs-13 fw-600">${BB.utils.esc(h.action)} ${h.period ? `<span class="text-muted fw-500 fs-12">(${BB.utils.esc(h.period)})</span>` : ''}</div>
                  <div class="fs-12 text-muted">${BB.utils.esc(h.summary)}</div>
                  <div class="fs-12 text-muted" style="opacity:0.75;">${BB.utils.esc(h.time)}</div>
                </div>
              </div>
            `).join('') : `<div style="padding:24px;text-align:center;" class="fs-12 text-muted">No GST fetch or push activity yet.</div>`}
          </div>
        </div>
      </div>
    `;

    el.querySelector('#ovDlG1').onclick = () => this._downloadGSTR1(g1);
    el.querySelector('#ovPushG1').onclick = () => this._pushGSTR1(g1);
    el.querySelector('#ovViewG1').onclick = () => { this.tab = 'gstr1'; this.render(document.getElementById('pageContent')); };
    el.querySelector('#ovGo2B').onclick = () => { this.tab = 'gstr2b'; this.render(document.getElementById('pageContent')); };
    el.querySelector('#ovSample2B').onclick = () => {
      cfg.lastGstr2b = BB.gst.createSampleGSTR2B();
      const r = BB.gst.reconcileGSTR2B(cfg.lastGstr2b);
      BB.gst.addHistory('Sample GSTR-2B', this.period, 'success', `Loaded ${r.summary.total} supplier invoices for demo reconciliation`, r.summary.total);
      BB.ui.toast('Sample GSTR-2B loaded — ready to reconcile!', 'success');
      this.tab = 'gstr2b';
      this.render(document.getElementById('pageContent'));
    };

    el.querySelector('#ovGstinBtn').onclick = async () => {
      const inp = el.querySelector('#ovGstinInp');
      const out = el.querySelector('#ovGstinResult');
      out.innerHTML = '<span class="text-muted">Checking GSTIN...</span>';
      const res = await BB.gst.fetchGSTIN(inp.value);
      if (!res.ok) {
        out.innerHTML = `<span class="text-danger fw-600">${BB.utils.esc(res.error)}</span>`;
        return;
      }
      out.innerHTML = `<span class="text-success fw-600">${res.source === 'live' ? 'Live Verified' : 'Verified (Offline)'}:</span>
        <strong>${BB.utils.esc(res.tradeName || res.legalName || res.entityType)}</strong> &bull;
        State: <strong>${BB.utils.esc(res.state)} (${res.stateCode})</strong> &bull;
        PAN: <strong>${BB.utils.esc(res.pan)}</strong>
        ${res.warning ? `<div class="text-warning">${BB.utils.esc(res.warning)}</div>` : ''}`;
    };
  },

  _renderGSTR1(el, g1, cfg) {
    el.innerHTML = `
      <div class="flex items-center justify-between flex-wrap gap-12 mb-16">
        <div class="flex gap-8 flex-wrap">
          <button class="btn btn-sm ${this.g1Sub === 'b2b' ? 'btn-primary' : ''}" data-g1s="b2b">B2B (${g1.b2bRows.length})</button>
          <button class="btn btn-sm ${this.g1Sub === 'b2cs' ? 'btn-primary' : ''}" data-g1s="b2cs">B2CS (${g1.b2csSummary.length})</button>
          <button class="btn btn-sm ${this.g1Sub === 'cdnr' ? 'btn-primary' : ''}" data-g1s="cdnr">Credit Notes (${g1.cdnrRows.length})</button>
          <button class="btn btn-sm ${this.g1Sub === 'hsn' ? 'btn-primary' : ''}" data-g1s="hsn">HSN Summary (${g1.hsnList.length})</button>
        </div>
        <div class="flex gap-8 flex-wrap">
          <button class="btn btn-sm" id="g1Csv">${BB.icons.download(14)} CSV</button>
          <button class="btn btn-sm" id="g1Json">${BB.icons.download(14)} Portal JSON</button>
          <button class="btn btn-primary btn-sm" id="g1Push">${BB.icons.send(14)} Push GSTR-1</button>
        </div>
      </div>

      <div class="table-wrap" id="g1TableHost"></div>
    `;

    el.querySelectorAll('[data-g1s]').forEach(b => {
      b.onclick = () => { this.g1Sub = b.dataset.g1s; this._renderGSTR1(el, g1, cfg); };
    });
    el.querySelector('#g1Json').onclick = () => this._downloadGSTR1(g1);
    el.querySelector('#g1Push').onclick = () => this._pushGSTR1(g1);
    el.querySelector('#g1Csv').onclick = () => {
      BB.utils.exportCSV(`GSTR1-B2B-${g1.fp}.csv`,
        ['GSTIN', 'Customer', 'Invoice #', 'Date', 'Place of Supply', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Invoice Total'],
        g1.b2bRows.map(r => [r.gstin, r.customer, r.number, r.date, r.pos, r.taxable, r.cgst, r.sgst, r.igst, r.total])
      );
      BB.ui.toast('GSTR-1 CSV exported!', 'success');
    };

    const host = el.querySelector('#g1TableHost');
    if (this.g1Sub === 'b2b') {
      host.innerHTML = g1.b2bRows.length ? `
        <table class="data-table">
          <thead><tr><th>Customer GSTIN</th><th>Customer</th><th>Invoice #</th><th>Date</th><th>Place of Supply</th><th class="num">Taxable</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">IGST</th><th class="num">Total</th></tr></thead>
          <tbody>
            ${g1.b2bRows.map(r => `<tr>
              <td class="tabular fw-600 fs-12">${BB.utils.esc(r.gstin)}</td>
              <td>${BB.utils.esc(r.customer)}</td>
              <td class="fw-600 text-primary">${BB.utils.esc(r.number)}</td>
              <td class="text-muted">${BB.utils.fmtDate(r.date)}</td>
              <td>${BB.utils.esc(r.pos)}</td>
              <td class="num">${BB.utils.fmtMoney(r.taxable)}</td>
              <td class="num">${BB.utils.fmtMoney(r.cgst)}</td>
              <td class="num">${BB.utils.fmtMoney(r.sgst)}</td>
              <td class="num">${BB.utils.fmtMoney(r.igst)}</td>
              <td class="num fw-600">${BB.utils.fmtMoney(r.total)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      ` : BB.ui.emptyState(BB.icons.fileText(24), 'No B2B invoices in this period', 'Add customer GSTINs to include invoices in GSTR-1 B2B.');
    } else if (this.g1Sub === 'b2cs') {
      host.innerHTML = g1.b2csSummary.length ? `
        <table class="data-table">
          <thead><tr><th>Supply Type</th><th>State (POS)</th><th class="num">Rate</th><th class="num">Taxable Value</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">IGST</th></tr></thead>
          <tbody>
            ${g1.b2csSummary.map(r => `<tr>
              <td>${BB.utils.esc(r.sply_ty)}</td>
              <td>${BB.utils.esc(r.state)} (${r.pos})</td>
              <td class="num">${r.rt}%</td>
              <td class="num">${BB.utils.fmtMoney(r.txval)}</td>
              <td class="num">${BB.utils.fmtMoney(r.camt)}</td>
              <td class="num">${BB.utils.fmtMoney(r.samt)}</td>
              <td class="num">${BB.utils.fmtMoney(r.iamt)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      ` : BB.ui.emptyState(BB.icons.checkCircle(24), 'No B2C (unregistered) supplies', 'All invoices in this period have valid customer GSTINs.');
    } else if (this.g1Sub === 'cdnr') {
      host.innerHTML = g1.cdnrRows.length ? `
        <table class="data-table">
          <thead><tr><th>GSTIN</th><th>Customer</th><th>Note #</th><th>Date</th><th>Reason</th><th class="num">Taxable</th><th class="num">Tax</th><th class="num">Total</th></tr></thead>
          <tbody>
            ${g1.cdnrRows.map(r => `<tr>
              <td class="tabular fs-12">${BB.utils.esc(r.gstin)}</td>
              <td>${BB.utils.esc(r.customer)}</td>
              <td class="fw-600">${BB.utils.esc(r.number)}</td>
              <td class="text-muted">${BB.utils.fmtDate(r.date)}</td>
              <td>${BB.utils.esc(r.reason)}</td>
              <td class="num">${BB.utils.fmtMoney(r.taxable)}</td>
              <td class="num">${BB.utils.fmtMoney(r.tax)}</td>
              <td class="num fw-600">${BB.utils.fmtMoney(r.total)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      ` : BB.ui.emptyState(BB.icons.creditNote(24), 'No credit notes in this period', 'Credit notes will automatically appear here.');
    } else {
      host.innerHTML = g1.hsnList.length ? `
        <table class="data-table">
          <thead><tr><th>HSN / SAC</th><th>Description</th><th>UQC</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Taxable Value</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">IGST</th></tr></thead>
          <tbody>
            ${g1.hsnList.map(h => `<tr>
              <td class="tabular fw-600">${BB.utils.esc(h.hsn_sc)}</td>
              <td>${BB.utils.esc(h.desc)}</td>
              <td>${h.uqc}</td>
              <td class="num">${h.qty}</td>
              <td class="num">${h.rt}%</td>
              <td class="num">${BB.utils.fmtMoney(h.txval)}</td>
              <td class="num">${BB.utils.fmtMoney(h.camt)}</td>
              <td class="num">${BB.utils.fmtMoney(h.samt)}</td>
              <td class="num">${BB.utils.fmtMoney(h.iamt)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      ` : BB.ui.emptyState(BB.icons.box(24), 'No HSN/SAC data yet', 'Create invoices with HSN/SAC codes to populate this summary.');
    }
  },

  _renderGSTR2B(el, rec, cfg) {
    if (!cfg.imsActions) cfg.imsActions = {};
    const getIms = r => cfg.imsActions[(r.ctin || '') + '_' + (r.inum || '')] || 'pending';
    const imsAcceptedItc = rec ? BB.utils.round2(rec.results.filter(r => getIms(r) === 'accept').reduce((s, r) => s + r.tax, 0)) : 0;
    const imsRejectedItc = rec ? BB.utils.round2(rec.results.filter(r => getIms(r) === 'reject').reduce((s, r) => s + r.tax, 0)) : 0;
    const imsPendingCnt = rec ? rec.results.filter(r => getIms(r) === 'pending').length : 0;

    el.innerHTML = `
      <div class="flex items-center justify-between flex-wrap gap-12 mb-16">
        <div>
          <h3 class="card-title">GSTR-2B Reconciliation &amp; IMS Actions</h3>
          <div class="card-subtitle">Compare supplier filings, take IMS actions (Accept / Reject / Pending), and import missing bills</div>
        </div>
        <div class="flex gap-8 flex-wrap">
          <button class="btn btn-sm" id="g2bSample">Load Sample 2B</button>
          ${rec ? `<button class="btn btn-sm" id="g2bImsJson">${BB.icons.download(14)} Export IMS JSON</button>` : ''}
          <label class="btn btn-sm" style="cursor:pointer;">
            ${BB.icons.upload(14)} Upload GSTR-2B (.json)
            <input type="file" id="g2bFile" accept=".json,application/json" style="display:none;" />
          </label>
          <button class="btn btn-primary btn-sm" id="g2bFetchApi">${BB.icons.refresh(14)} Fetch via GSP API</button>
        </div>
      </div>

      ${rec ? `
        <div class="grid-4 mb-16">
          <div class="kpi-card"><div><div class="kpi-label">Supplier Invoices</div><div class="kpi-value">${rec.summary.total}</div><div class="kpi-meta">${rec.summary.matched} matched • ${rec.summary.missing} missing</div></div></div>
          <div class="kpi-card"><div><div class="kpi-label">IMS Accepted ITC</div><div class="kpi-value text-success">${BB.utils.fmtMoney(imsAcceptedItc)}</div><div class="kpi-meta">Ready to claim in 3B</div></div></div>
          <div class="kpi-card"><div><div class="kpi-label">IMS Rejected ITC</div><div class="kpi-value text-danger">${BB.utils.fmtMoney(imsRejectedItc)}</div><div class="kpi-meta">Blocked / disputed</div></div></div>
          <div class="kpi-card"><div><div class="kpi-label">IMS Pending Review</div><div class="kpi-value text-warning">${imsPendingCnt}</div><div class="kpi-meta">Action awaiting</div></div></div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Supplier &amp; GSTIN</th><th>Supplier Inv #</th><th>Date</th><th>Match Status</th><th class="num">GSTR-2B Val</th><th class="num">ITC Tax</th><th>IMS Action</th><th class="text-right">Books</th></tr>
            </thead>
            <tbody>
              ${rec.results.map((r, i) => {
                const ims = getIms(r);
                return `
                <tr>
                  <td>
                    <div class="fw-600">${BB.utils.esc(r.supplierName)}</div>
                    <div class="fs-12 text-muted tabular">${BB.utils.esc(r.ctin)}</div>
                  </td>
                  <td class="fw-600">${BB.utils.esc(r.inum)}</td>
                  <td class="text-muted">${BB.utils.fmtDate(r.date)}</td>
                  <td>
                    <span class="badge ${r.status === 'matched' ? 'badge-paid' : r.status === 'mismatch' ? 'badge-warning' : 'badge-overdue'}">
                      ${r.status === 'matched' ? 'Matched' : r.status === 'mismatch' ? 'Mismatch (' + BB.utils.fmtMoney(r.diff) + ')' : 'Missing'}
                    </span>
                  </td>
                  <td class="num fw-600">${BB.utils.fmtMoney(r.val)}</td>
                  <td class="num text-success fw-600">${BB.utils.fmtMoney(r.tax)}</td>
                  <td>
                    <select class="form-control" data-ims-key="${BB.utils.esc((r.ctin || '') + '_' + (r.inum || ''))}" style="width:108px;height:28px;font-size:12px;">
                      <option value="pending" ${ims === 'pending' ? 'selected' : ''}>Pending</option>
                      <option value="accept" ${ims === 'accept' ? 'selected' : ''}>Accept ✓</option>
                      <option value="reject" ${ims === 'reject' ? 'selected' : ''}>Reject ✕</option>
                    </select>
                  </td>
                  <td class="text-right">
                    ${r.status === 'missing'
                      ? `<button class="btn btn-xs btn-primary" data-imp-2b="${i}">+ Create Bill</button>`
                      : `<span class="fs-12 text-muted">${BB.utils.esc(r.billNumber || 'Linked')}</span>`}
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : BB.ui.emptyState(
        BB.icons.refresh(26),
        'No GSTR-2B data loaded yet',
        'Download your GSTR-2B JSON from gst.gov.in and upload it here, pull via your GSP API, or click "Load Sample 2B" to see 1-click reconciliation in action.'
      )}
    `;

    el.querySelector('#g2bSample').onclick = () => {
      cfg.lastGstr2b = BB.gst.createSampleGSTR2B();
      const r = BB.gst.reconcileGSTR2B(cfg.lastGstr2b);
      BB.gst.addHistory('Sample GSTR-2B', this.period, 'success', `Loaded ${r.summary.total} invoices (${r.summary.matched} matched, ${r.summary.missing} missing)`, r.summary.total);
      BB.ui.toast('Sample GSTR-2B imported!', 'success');
      this.render(document.getElementById('pageContent'));
    };

    el.querySelector('#g2bFile').onchange = e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const json = JSON.parse(reader.result);
          const entries = BB.gst.parseGSTR2BEntries(json);
          if (!entries.length) throw new Error('No B2B supplier invoices found in this JSON file.');
          cfg.lastGstr2b = json;
          const r = BB.gst.reconcileGSTR2B(json);
          BB.gst.addHistory('Upload GSTR-2B', this.period, 'success', `Imported ${file.name} (${r.summary.total} invoices)`, r.summary.total);
          BB.ui.toast(`Loaded ${r.summary.total} invoices from GSTR-2B!`, 'success');
          this.render(document.getElementById('pageContent'));
        } catch (err) {
          BB.ui.toast('Could not parse GSTR-2B: ' + err.message, 'error');
        }
      };
      reader.readAsText(file);
    };

    el.querySelector('#g2bFetchApi').onclick = async () => {
      try {
        await BB.gst.fetchGSTR2BFromAPI(this.period === 'all' ? BB.gst.currentPeriod() : this.period);
        BB.ui.toast('Fetched GSTR-2B via API!', 'success');
        this.render(document.getElementById('pageContent'));
      } catch (err) {
        BB.gst.addHistory('Fetch GSTR-2B', this.period, 'error', err.message, 0);
        BB.ui.toast(err.message, 'warning');
      }
    };

    el.querySelectorAll('[data-ims-key]').forEach(sel => {
      sel.onchange = () => {
        cfg.imsActions[sel.dataset.imsKey] = sel.value;
        BB.store.save();
        BB.ui.toast(`IMS status updated to ${sel.value.toUpperCase()}`, 'success');
        this.render(document.getElementById('pageContent'));
      };
    });

    const imsBtn = el.querySelector('#g2bImsJson');
    if (imsBtn && rec) {
      imsBtn.onclick = () => {
        const imsPayload = {
          gstin: BB.store.state.settings.org.gstin || '',
          fp: BB.gst.periodToFP(this.period === 'all' ? BB.gst.currentPeriod() : this.period),
          invdata: rec.results.map(r => ({
            stin: r.ctin,
            inum: r.inum,
            idt: BB.gst.fmtGSTDate(r.date),
            val: r.val,
            action: ({ accept: 'A', reject: 'R', pending: 'P' })[getIms(r)] || 'P'
          }))
        };
        BB.utils.downloadJSON(`IMS-Actions-${imsPayload.fp}.json`, imsPayload);
        BB.gst.addHistory('Export IMS Actions', this.period, 'success', `Exported ${imsPayload.invdata.length} IMS decisions`, imsPayload.invdata.length);
        BB.ui.toast('IMS Actions JSON downloaded!', 'success');
      };
    }

    el.querySelectorAll('[data-imp-2b]').forEach(btn => {
      btn.onclick = () => {
        const entry = rec.results[Number(btn.dataset.imp2b)];
        const bill = BB.gst.importGSTR2BAsBill(entry);
        BB.ui.toast(`Created Vendor Bill ${bill.number} from GSTR-2B!`, 'success');
        this.render(document.getElementById('pageContent'));
      };
    });
  },

  _renderGSTR3B(el, g3b) {
    el.innerHTML = `
      <div class="flex items-center justify-between flex-wrap gap-12 mb-16">
        <div>
          <h3 class="card-title">GSTR-3B Auto-Calculated Summary</h3>
          <div class="card-subtitle">Monthly tax liability with automatic IGST / CGST / SGST ITC cross-utilization</div>
        </div>
        <button class="btn btn-primary btn-sm" id="g3bJsonBtn">${BB.icons.download(14)} Export GSTR-3B JSON</button>
      </div>

      <div class="table-wrap mb-16">
        <table class="data-table">
          <thead>
            <tr><th>GSTR-3B Table</th><th class="num">Taxable Value</th><th class="num">IGST</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">Total Tax</th></tr>
          </thead>
          <tbody>
            <tr>
              <td class="fw-600">3.1(a) Outward Taxable Supplies</td>
              <td class="num">${BB.utils.fmtMoney(g3b.out.taxable)}</td>
              <td class="num">${BB.utils.fmtMoney(g3b.out.igst)}</td>
              <td class="num">${BB.utils.fmtMoney(g3b.out.cgst)}</td>
              <td class="num">${BB.utils.fmtMoney(g3b.out.sgst)}</td>
              <td class="num fw-600">${BB.utils.fmtMoney(g3b.out.igst + g3b.out.cgst + g3b.out.sgst)}</td>
            </tr>
            <tr>
              <td class="fw-600">4(A) Eligible Input Tax Credit (ITC)</td>
              <td class="num text-muted">—</td>
              <td class="num text-success">${BB.utils.fmtMoney(g3b.itc.igst)}</td>
              <td class="num text-success">${BB.utils.fmtMoney(g3b.itc.cgst)}</td>
              <td class="num text-success">${BB.utils.fmtMoney(g3b.itc.sgst)}</td>
              <td class="num fw-600 text-success">${BB.utils.fmtMoney(g3b.itc.total)}</td>
            </tr>
            <tr>
              <td class="fw-600">6.1 Paid Through ITC (Set-off Applied)</td>
              <td class="num text-muted">—</td>
              <td class="num">${BB.utils.fmtMoney(g3b.usedItc.igst)}</td>
              <td class="num">${BB.utils.fmtMoney(g3b.usedItc.cgst)}</td>
              <td class="num">${BB.utils.fmtMoney(g3b.usedItc.sgst)}</td>
              <td class="num">${BB.utils.fmtMoney(g3b.usedItc.igst + g3b.usedItc.cgst + g3b.usedItc.sgst)}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td>Net Tax Payable in Cash (Challan PMT-06)</td>
              <td class="num">—</td>
              <td class="num text-primary">${BB.utils.fmtMoney(g3b.cash.igst)}</td>
              <td class="num text-primary">${BB.utils.fmtMoney(g3b.cash.cgst)}</td>
              <td class="num text-primary">${BB.utils.fmtMoney(g3b.cash.sgst)}</td>
              <td class="num text-primary" style="font-size:15px;">${BB.utils.fmtMoney(g3b.cash.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div class="fs-12 text-muted">
        Remaining ITC Carry-Forward: IGST <strong>${BB.utils.fmtMoney(g3b.creditCarry.igst)}</strong> &bull;
        CGST <strong>${BB.utils.fmtMoney(g3b.creditCarry.cgst)}</strong> &bull;
        SGST <strong>${BB.utils.fmtMoney(g3b.creditCarry.sgst)}</strong>
      </div>
    `;

    el.querySelector('#g3bJsonBtn').onclick = () => {
      BB.utils.downloadJSON(`GSTR3B-${BB.gst.periodToFP(this.period === 'all' ? BB.gst.currentPeriod() : this.period)}.json`, g3b.json);
      BB.gst.addHistory('Export GSTR-3B', this.period, 'success', `Downloaded GSTR-3B JSON summary`, 1);
      BB.ui.toast('GSTR-3B JSON downloaded!', 'success');
    };
  },

  _renderSetup(el, cfg) {
    const b2bInvoices = BB.store.state.invoices
      .filter(i => i.status !== 'void' && i.status !== 'draft')
      .slice(0, 10);

    el.innerHTML = `
      <div class="grid-2" style="align-items:start;">
        <div>
          <h3 class="card-title mb-8">GSP / Live GST API Connector</h3>
          <p class="fs-12 text-muted mb-16">
            India's GST Portal requires an authorized <strong>GSP API</strong> (ClearTax, Masters India, Sandbox.co.in, GSTZen, AppyFlow, etc.) for direct automated fetch &amp; push. Enter your provider URLs and API key below—requests automatically route through your local server proxy (<code>/api/gst-proxy</code>) to avoid CORS errors.
          </p>
          <form id="gstApiForm" class="form-grid">
            <div class="form-group full">
              <label class="flex items-center gap-8 fw-600 fs-13" style="cursor:pointer;">
                <input type="checkbox" name="enabled" ${cfg.enabled ? 'checked' : ''} />
                Enable Live API Fetch &amp; Push
              </label>
            </div>
            <div class="form-group full">
              <label class="form-label">GSTIN Lookup URL (GET)</label>
              <input class="form-control" name="gstinLookupUrl" value="${BB.utils.esc(cfg.gstinLookupUrl)}" placeholder="https://api.your-gsp.in/v1/gstin/{gstin}" />
              <span class="form-hint">Use <code>{gstin}</code> placeholder for the 15-digit GST number</span>
            </div>
            <div class="form-group full">
              <label class="form-label">GSTR-1 Push URL (POST)</label>
              <input class="form-control" name="gstr1PushUrl" value="${BB.utils.esc(cfg.gstr1PushUrl)}" placeholder="https://api.your-gsp.in/v1/returns/gstr1" />
            </div>
            <div class="form-group full">
              <label class="form-label">GSTR-2B Fetch URL (GET)</label>
              <input class="form-control" name="gstr2bFetchUrl" value="${BB.utils.esc(cfg.gstr2bFetchUrl)}" placeholder="https://api.your-gsp.in/v1/returns/gstr2b?fp={fp}&gstin={gstin}" />
              <span class="form-hint">Supports <code>{fp}</code> (MMYYYY) and <code>{gstin}</code></span>
            </div>
            <div class="form-group full">
              <label class="form-label">e-Invoice IRN Push URL (POST)</label>
              <input class="form-control" name="einvoicePushUrl" value="${BB.utils.esc(cfg.einvoicePushUrl)}" placeholder="https://api.your-gsp.in/v1/einvoice/generate" />
            </div>
            <div class="form-group">
              <label class="form-label">API Key Header Name</label>
              <input class="form-control" name="authHeader" value="${BB.utils.esc(cfg.authHeader || 'x-api-key')}" />
            </div>
            <div class="form-group">
              <label class="form-label">API Key Value</label>
              <input class="form-control" type="password" name="apiKey" value="${BB.utils.esc(cfg.apiKey || '')}" placeholder="Enter key" />
            </div>
            <div class="form-group full">
              <label class="form-label">Bearer Auth Token (Optional)</label>
              <input class="form-control" type="password" name="authToken" value="${BB.utils.esc(cfg.authToken || '')}" placeholder="Optional JWT / OAuth token" />
            </div>
            <div class="form-group full">
              <label class="flex items-center gap-8 fs-12 text-secondary" style="cursor:pointer;">
                <input type="checkbox" name="useProxy" ${cfg.useProxy !== false ? 'checked' : ''} />
                Route calls through local PowerShell CORS proxy (<code>/api/gst-proxy</code>)
              </label>
            </div>
            <div class="form-group full flex gap-8" style="flex-direction:row;">
              <button type="submit" class="btn btn-primary btn-sm">Save API Settings</button>
              <button type="button" class="btn btn-sm" id="gstPresetBtn">Load Example Placeholders</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">e-Invoice (IRN v1.1) JSON Generator</h3>
              <div class="card-subtitle">Download NIC-ready JSON or push directly to your GSP</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Invoice #</th><th>Customer</th><th class="num">Total</th><th class="text-right">e-Invoice</th></tr></thead>
              <tbody>
                ${b2bInvoices.map(inv => {
                  const c = BB.store.getCustomer(inv.customerId);
                  return `<tr>
                    <td class="fw-600">${BB.utils.esc(inv.number)}</td>
                    <td class="fs-12">${BB.utils.esc(c ? c.name : '—')}</td>
                    <td class="num fs-12 fw-600">${BB.utils.fmtMoney(BB.store.invoiceInfo(inv).total)}</td>
                    <td class="text-right">
                      <div class="row-actions">
                        <button class="btn btn-xs" data-einv-dl="${inv.id}">JSON</button>
                        <button class="btn btn-xs btn-primary" data-einv-push="${inv.id}">Push</button>
                      </div>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    el.querySelector('#gstApiForm').onsubmit = e => {
      e.preventDefault();
      const f = e.target;
      cfg.enabled = f.enabled.checked;
      cfg.gstinLookupUrl = f.gstinLookupUrl.value.trim();
      cfg.gstr1PushUrl = f.gstr1PushUrl.value.trim();
      cfg.gstr2bFetchUrl = f.gstr2bFetchUrl.value.trim();
      cfg.einvoicePushUrl = f.einvoicePushUrl.value.trim();
      cfg.authHeader = f.authHeader.value.trim() || 'x-api-key';
      cfg.apiKey = f.apiKey.value.trim();
      cfg.authToken = f.authToken.value.trim();
      cfg.useProxy = f.useProxy.checked;
      BB.store.save();
      BB.ui.toast('GST API settings saved!', 'success');
      this.render(document.getElementById('pageContent'));
    };

    el.querySelector('#gstPresetBtn').onclick = () => {
      const f = el.querySelector('#gstApiForm');
      f.gstinLookupUrl.value = 'https://api.sandbox.co.in/gst/compliance/public/gstin/search?gstin={gstin}';
      f.gstr1PushUrl.value = 'https://api.sandbox.co.in/gst/compliance/tax-payer/gstrs/gstr-1/save';
      f.gstr2bFetchUrl.value = 'https://api.sandbox.co.in/gst/compliance/tax-payer/gstrs/gstr-2b/{fp}';
      f.einvoicePushUrl.value = 'https://api.sandbox.co.in/gst/compliance/e-invoice/tax-payer/invoice';
      BB.ui.toast('Loaded example endpoint URLs — add your API key & save.', 'success');
    };

    el.querySelectorAll('[data-einv-dl]').forEach(btn => {
      btn.onclick = () => {
        const inv = BB.store.getInvoice(btn.dataset.einvDl);
        const payload = BB.gst.buildEInvoiceJSON(inv.id);
        BB.utils.downloadJSON(`eInvoice-${inv.number}.json`, payload);
        BB.gst.addHistory('Export e-Invoice', '', 'success', `Generated NIC v1.1 JSON for ${inv.number}`, 1);
        BB.ui.toast(`Downloaded e-Invoice JSON for ${inv.number}`, 'success');
      };
    });

    el.querySelectorAll('[data-einv-push]').forEach(btn => {
      btn.onclick = async () => {
        const inv = BB.store.getInvoice(btn.dataset.einvPush);
        try {
          const payload = BB.gst.buildEInvoiceJSON(inv.id);
          await BB.gst.pushToAPI('einvoice', payload, '');
          BB.ui.toast(`e-Invoice ${inv.number} pushed successfully!`, 'success');
        } catch (err) {
          BB.gst.addHistory('Push e-Invoice', '', 'error', `${inv.number}: ${err.message}`, 0);
          BB.ui.toast(err.message, 'warning');
        }
      };
    });
  },

  _downloadGSTR1(g1) {
    BB.utils.downloadJSON(`GSTR1-${g1.fp}.json`, g1.payload);
    BB.gst.addHistory('Export GSTR-1', this.period, 'success', `Downloaded official portal JSON (${g1.totals.invCount} invoices)`, g1.totals.invCount);
    BB.ui.toast(`GSTR-1 JSON (${g1.fp}) downloaded — ready for gst.gov.in!`, 'success');
  },

  async _pushGSTR1(g1) {
    try {
      await BB.gst.pushToAPI('gstr1', g1.payload, this.period);
      BB.ui.toast('GSTR-1 pushed to GSP API successfully!', 'success');
      this.render(document.getElementById('pageContent'));
    } catch (err) {
      BB.gst.addHistory('Push GSTR-1', this.period, 'error', err.message, 0);
      BB.ui.toast(err.message, 'warning');
    }
  }
};
