/* BillBooks — Printable A4 Templates (Invoices, Estimates, Bills, Credit Notes, Receipts, Statements) */
window.BB = window.BB || {};

BB.print = {
  _currentArgs: null,

  openDocument(kind, id) {
    let doc = null;
    if (kind === 'invoice') doc = BB.store.getInvoice(id);
    else if (kind === 'estimate') doc = BB.store.getEstimate(id);
    else if (kind === 'credit') doc = BB.store.state.creditNotes.find(x => x.id === id);
    else if (kind === 'bill') doc = BB.store.getBill(id);
    else if (kind === 'po') doc = (BB.store.state.purchaseOrders || []).find(x => x.id === id);
    if (!doc) return;
    this._currentArgs = { type: 'doc', kind, doc };
    this._showOverlay(
      `${doc.number}`,
      this.buildDocumentHTML(kind, doc),
      true
    );
  },

  openEWayBill(ewbId) {
    const ewb = (BB.store.state.ewayBills || []).find(x => x.id === ewbId);
    if (!ewb) return;
    const org = BB.store.state.settings.org;
    const inv = BB.store.getInvoice(ewb.invoiceId);
    const cust = inv ? BB.store.getCustomer(inv.customerId) : null;
    const val = inv ? BB.store.invoiceInfo(inv).total : (ewb.totalValue || 0);
    const html = `
      <div class="inv-sheet">
        <div class="inv-header">
          <div>
            ${org.logoDataUrl ? `<img src="${org.logoDataUrl}" alt="Logo" style="max-height:48px;max-width:190px;object-fit:contain;margin-bottom:6px;display:block;" />` : ''}
            <div class="inv-org-name">${BB.utils.esc(org.name)}</div>
            <div style="font-size:11px;color:#475569;">GSTIN: ${BB.utils.esc(org.gstin || '—')}</div>
          </div>
          <div>
            <div class="inv-doc-title" style="color:${org.accentColor || '#0f2442'};">E-Way Bill</div>
            <div class="inv-doc-num"># ${BB.utils.esc(ewb.ewbNumber)}</div>
            <div style="text-align:right;font-size:11px;color:#64748b;">Valid Until: <strong>${BB.utils.fmtDate(ewb.validUntil)}</strong></div>
          </div>
        </div>
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:10px 14px;margin-bottom:14px;font-size:11.5px;font-weight:700;text-transform:uppercase;color:#0f2442;">Part — A (Consignment Details)</div>
        <table class="inv-meta-table" style="font-size:12px;margin-bottom:18px;">
          <tr><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">GSTIN of Supplier:</td><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc(org.gstin || '—')}</td></tr>
          <tr><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">Place of Dispatch:</td><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc(org.state || '')} — PIN ${BB.utils.esc(ewb.fromPin || '')}</td></tr>
          <tr><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">Recipient / Consignee:</td><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc(cust ? cust.name : '—')} (${BB.utils.esc(cust && cust.gstin ? cust.gstin : 'URP')})</td></tr>
          <tr><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">Place of Delivery:</td><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc((cust && cust.state) || org.state || '')} — PIN ${BB.utils.esc(ewb.toPin || '')}</td></tr>
          <tr><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">Document No. &amp; Date:</td><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc(ewb.docNumber || '—')} &bull; ${BB.utils.fmtDate(ewb.date)}</td></tr>
          <tr><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">Consignment Value:</td><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.fmtMoney(val)}</td></tr>
          <tr><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">Supply Type:</td><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc(ewb.supplyType || 'Outward')} — Supply</td></tr>
        </table>
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:10px 14px;margin-bottom:14px;font-size:11.5px;font-weight:700;text-transform:uppercase;color:#0f2442;">Part — B (Transport Details)</div>
        <table class="inv-meta-table" style="font-size:12px;">
          <tr><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">Transport Mode:</td><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc(ewb.transMode || 'Road')} (${BB.utils.esc(ewb.vehicleType || 'Regular')})</td></tr>
          <tr><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">Vehicle Number:</td><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc(ewb.vehicleNo || '—')}</td></tr>
          <tr><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">Approx Distance:</td><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">${ewb.distance || 0} km</td></tr>
          <tr><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">Transporter:</td><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc(ewb.transporterName || '—')} ${ewb.transporterId ? '(' + BB.utils.esc(ewb.transporterId) + ')' : ''}</td></tr>
          <tr><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">LR / GR Doc No:</td><td style="padding:5px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc(ewb.lrNo || '—')}</td></tr>
        </table>
      </div>
    `;
    this._currentArgs = { type: 'ewb', ewb };
    this._showOverlay(`E-Way Bill ${ewb.ewbNumber}`, html, false);
  },

  openReceipt(paymentId) {
    const pay = BB.store.state.paymentsReceived.find(p => p.id === paymentId);
    if (!pay) return;
    this._currentArgs = { type: 'receipt', pay };
    this._showOverlay(`Receipt ${pay.number}`, this.buildReceiptHTML(pay), false);
  },

  openStatement(customerId) {
    const cust = BB.store.getCustomer(customerId);
    if (!cust) return;
    this._currentArgs = { type: 'statement', cust };
    this._showOverlay(`Statement — ${cust.name}`, this.buildStatementHTML(cust), false);
  },

  openVendorStatement(vendorId) {
    const vend = BB.store.getVendor(vendorId);
    if (!vend) return;
    const org = BB.store.state.settings.org;
    const rows = [];
    BB.store.state.bills.filter(b => b.vendorId === vend.id && b.status !== 'void').forEach(b => {
      rows.push({ date: b.date, type: 'Bill', ref: b.number, debit: 0, credit: BB.store.billInfo(b).total });
    });
    BB.store.state.paymentsMade.filter(p => p.vendorId === vend.id).forEach(p => {
      rows.push({ date: p.date, type: 'Payment Made', ref: p.number, debit: Number(p.amount) || 0, credit: 0 });
    });
    rows.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    let running = 0;
    const totBilled = BB.utils.round2(rows.reduce((s, r) => s + r.credit, 0));
    const totPaid = BB.utils.round2(rows.reduce((s, r) => s + r.debit, 0));
    const html = `
      <div class="inv-sheet">
        <div class="inv-header">
          <div>
            ${org.logoDataUrl ? `<img src="${org.logoDataUrl}" alt="Logo" style="max-height:46px;max-width:185px;object-fit:contain;margin-bottom:6px;display:block;" />` : ''}
            <div class="inv-org-name">${BB.utils.esc(org.name)}</div>
            <div style="font-size:11px;color:#475569;">${BB.utils.esc(org.email || '')}</div>
          </div>
          <div>
            <div class="inv-doc-title" style="color:${org.accentColor || '#0f2442'};font-size:21px;">Vendor Statement</div>
            <div class="inv-doc-num">${BB.utils.esc(vend.name)}</div>
            <div style="text-align:right;font-size:11px;color:#64748b;">As of ${BB.utils.fmtDate(BB.utils.today())}</div>
          </div>
        </div>
        <div style="margin:14px 0 18px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;">
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:10px 12px;"><div style="font-size:10.5px;color:#64748b;">Total Billed</div><div style="font-size:16px;font-weight:700;margin-top:2px;">${BB.utils.fmtMoney(totBilled)}</div></div>
          <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px;padding:10px 12px;"><div style="font-size:10.5px;color:#047857;">Total Paid</div><div style="font-size:16px;font-weight:700;color:#065f46;margin-top:2px;">${BB.utils.fmtMoney(totPaid)}</div></div>
          <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:10px 12px;"><div style="font-size:10.5px;color:#b45309;">Payable Due</div><div style="font-size:16px;font-weight:700;color:#92400e;margin-top:2px;">${BB.utils.fmtMoney(Math.max(0, totBilled - totPaid))}</div></div>
        </div>
        <table class="inv-items-table">
          <thead><tr><th>Date</th><th>Transaction</th><th>Ref #</th><th class="num">Billed</th><th class="num">Paid</th><th class="num">Balance</th></tr></thead>
          <tbody>
            ${rows.map(r => {
              running = BB.utils.round2(running + r.credit - r.debit);
              return `<tr><td>${BB.utils.fmtDate(r.date)}</td><td>${BB.utils.esc(r.type)}</td><td style="font-weight:600;">${BB.utils.esc(r.ref)}</td><td class="num">${r.credit ? BB.utils.fmtMoney(r.credit) : '—'}</td><td class="num" style="color:#059669;">${r.debit ? BB.utils.fmtMoney(r.debit) : '—'}</td><td class="num" style="font-weight:600;">${BB.utils.fmtMoney(running)}</td></tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
    this._currentArgs = { type: 'vstmt', vend };
    this._showOverlay(`Vendor Statement — ${vend.name}`, html, false);
  },

  _showOverlay(title, innerHtml, showTemplateSwitch) {
    const root = document.getElementById('printRoot');
    const org = BB.store.state.settings.org;
    const tpl = org.invoiceTemplate || 'standard';

    root.innerHTML = `
      <div class="print-toolbar">
        <div class="flex items-center gap-12">
          <button class="btn btn-sm" id="prCloseBtn" style="background:rgba(255,255,255,0.1);color:#fff;border-color:rgba(255,255,255,0.2);">${BB.icons.arrowLeft(14)} Close</button>
          <span class="fw-600 fs-13">${BB.utils.esc(title)}</span>
        </div>
        <div class="flex items-center gap-8">
          ${showTemplateSwitch ? `
            <select id="prTplSelect" class="form-control" style="width:140px;height:32px;font-size:12.5px;background:#0f172a;color:#fff;border-color:#475569;">
              <option value="standard" ${tpl === 'standard' ? 'selected' : ''}>Standard</option>
              <option value="modern" ${tpl === 'modern' ? 'selected' : ''}>Modern Accent</option>
              <option value="classic" ${tpl === 'classic' ? 'selected' : ''}>Classic Boxed</option>
            </select>
          ` : ''}
          <button class="btn btn-primary btn-sm" id="prPrintBtn">${BB.icons.printer(14)} Print / Save PDF</button>
        </div>
      </div>
      <div class="print-scroll" id="prScroll">${innerHtml}</div>
    `;
    root.classList.remove('hidden');

    root.querySelector('#prCloseBtn').onclick = () => root.classList.add('hidden');
    root.querySelector('#prPrintBtn').onclick = () => window.print();
    const tplSel = root.querySelector('#prTplSelect');
    if (tplSel) {
      tplSel.onchange = () => {
        org.invoiceTemplate = tplSel.value;
        BB.store.save();
        if (this._currentArgs && this._currentArgs.type === 'doc') {
          root.querySelector('#prScroll').innerHTML = this.buildDocumentHTML(this._currentArgs.kind, this._currentArgs.doc);
        }
      };
    }
  },

  buildDocumentHTML(kind, doc) {
    const org = BB.store.state.settings.org;
    const tpl = org.invoiceTemplate || 'standard';
    const accent = org.accentColor || '#2563eb';
    const isBill = kind === 'bill' || kind === 'po';
    const party = isBill ? BB.store.getVendor(doc.vendorId) : BB.store.getCustomer(doc.customerId);
    const calc = BB.utils.calcDocument(doc, org);

    let paid = 0, balance = 0, status = doc.status || 'draft';
    if (kind === 'invoice') {
      const info = BB.store.invoiceInfo(doc);
      paid = info.paid; balance = info.balance; status = info.status;
    } else if (kind === 'bill') {
      const info = BB.store.billInfo(doc);
      paid = info.paid; balance = info.balance; status = info.status;
    }

    const docTitles = {
      invoice: calc.isGST ? 'Tax Invoice' : 'Invoice',
      estimate: 'Estimate',
      credit: 'Credit Note',
      bill: 'Vendor Bill',
      po: 'Purchase Order'
    };
    const title = docTitles[kind] || 'Document';
    const logoHtml = org.logoDataUrl
      ? (tpl === 'modern'
        ? `<div class="inv-logo-badge"><img src="${org.logoDataUrl}" alt="Logo" style="max-height:48px;max-width:190px;object-fit:contain;display:block;" /></div>`
        : `<img src="${org.logoDataUrl}" alt="Logo" style="max-height:58px;max-width:225px;object-fit:contain;margin-bottom:6px;display:block;" />`)
      : '';

    const stamp = (kind === 'invoice' || kind === 'bill') && (status === 'paid' || status === 'void' || status === 'overdue')
      ? `<div class="inv-stamp ${status === 'void' ? 'stamp-void' : status === 'overdue' ? 'stamp-overdue' : ''}">${status.toUpperCase()}</div>`
      : '';

    const headerInner = `
      <div class="inv-header">
        <div style="max-width:62%;">
          ${logoHtml}
          <div class="inv-org-name" style="${tpl === 'modern' ? 'color:#fff;' : 'color:#0f2442;'}">${BB.utils.esc(org.name)}</div>
          ${org.tagline ? `<div style="font-size:10.5px;font-weight:600;letter-spacing:0.03em;margin-bottom:3px;color:${tpl === 'modern' ? '#fb923c' : '#f26722'};">${BB.utils.esc(org.tagline)}</div>` : ''}
          <div style="font-size:11px;white-space:pre-line;opacity:${tpl === 'modern' ? '0.9' : '0.78'};">${BB.utils.esc(org.address || '')}${org.state ? '\n' + BB.utils.esc(org.state) : ''}</div>
          <div style="font-size:11px;margin-top:4px;opacity:${tpl === 'modern' ? '0.92' : '0.8'};">
            ${org.gstin ? `<strong>GSTIN:</strong> ${BB.utils.esc(org.gstin)} &nbsp;` : ''}
            ${org.phone ? `<strong>Ph:</strong> ${BB.utils.esc(org.phone)} &nbsp;` : ''}
            ${org.email ? `<strong>Email:</strong> ${BB.utils.esc(org.email)}` : ''}
          </div>
        </div>
        <div>
          <div class="inv-doc-title" style="color:${tpl === 'modern' ? '#fff' : accent};">${BB.utils.esc(title)}</div>
          <div class="inv-doc-num" style="color:${tpl === 'modern' ? '#fff' : '#334155'};"># ${BB.utils.esc(doc.number)}</div>
          ${(kind === 'invoice' || kind === 'bill') && balance > 0 && status !== 'void' ? `
            <div style="margin-top:10px;text-align:right;font-size:11px;opacity:${tpl === 'modern' ? '0.9' : '0.7'};">Balance Due</div>
            <div style="text-align:right;font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;">${BB.utils.esc(BB.utils.fmtMoney(balance))}</div>
          ` : ''}
        </div>
      </div>
    `;

    const taxCols = calc.isGST
      ? (calc.isInterState
        ? `<th class="num" style="width:12%;">IGST</th>`
        : `<th class="num" style="width:9%;">CGST</th><th class="num" style="width:9%;">SGST</th>`)
      : (calc.taxMode === 'SIMPLE' ? `<th class="num" style="width:11%;">Tax</th>` : '');

    const hsnBlock = (calc.isGST && calc.hsnSummary.length > 0) ? `
      <table class="inv-hsn-table">
        <thead>
          <tr>
            <th>HSN/SAC</th>
            <th>Taxable Value</th>
            <th>Rate</th>
            ${calc.isInterState
              ? `<th>IGST Amount</th>`
              : `<th>CGST Amount</th><th>SGST Amount</th>`}
            <th>Total Tax</th>
          </tr>
        </thead>
        <tbody>
          ${calc.hsnSummary.map(h => `
            <tr>
              <td>${BB.utils.esc(h.hsn)}</td>
              <td>${BB.utils.esc(BB.utils.fmtMoney(h.taxable))}</td>
              <td>${h.taxRate}%</td>
              ${calc.isInterState
                ? `<td>${BB.utils.esc(BB.utils.fmtMoney(h.igst))}</td>`
                : `<td>${BB.utils.esc(BB.utils.fmtMoney(h.cgst))}</td><td>${BB.utils.esc(BB.utils.fmtMoney(h.sgst))}</td>`}
              <td><strong>${BB.utils.esc(BB.utils.fmtMoney(h.tax))}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    ` : '';

    return `
      <div class="inv-sheet tpl-${tpl}">
        ${stamp}
        ${tpl === 'modern'
          ? `<div class="inv-top-band" style="background:${accent};">${headerInner}</div>`
          : headerInner}

        <div class="inv-meta-grid">
          <div>
            <div style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#64748b;margin-bottom:4px;">${isBill ? 'Vendor' : 'Bill To'}</div>
            <div style="font-size:14px;font-weight:700;color:#0f172a;">${BB.utils.esc(party ? (party.company || party.name) : '—')}</div>
            ${party && party.address ? `<div style="font-size:11.5px;color:#475569;white-space:pre-line;margin-top:2px;">${BB.utils.esc(party.address)}</div>` : ''}
            ${party && party.state ? `<div style="font-size:11.5px;color:#475569;">${BB.utils.esc(party.state)}</div>` : ''}
            ${party && party.gstin ? `<div style="font-size:11.5px;margin-top:3px;"><strong>GSTIN:</strong> ${BB.utils.esc(party.gstin)}</div>` : ''}
            ${party && party.phone ? `<div style="font-size:11px;color:#475569;">${BB.utils.esc(party.phone)} ${party.email ? '• ' + BB.utils.esc(party.email) : ''}</div>` : ''}
          </div>
          <div>
            <table class="inv-meta-table">
              <tr><td>${title} Date:</td><td>${BB.utils.fmtDate(doc.date)}</td></tr>
              ${kind === 'invoice' || kind === 'bill' ? `<tr><td>Due Date:</td><td>${BB.utils.fmtDate(doc.dueDate)}</td></tr>` : ''}
              ${kind === 'estimate' ? `<tr><td>Expiry Date:</td><td>${BB.utils.fmtDate(doc.expiryDate)}</td></tr>` : ''}
              ${doc.reference ? `<tr><td>Reference #:</td><td>${BB.utils.esc(doc.reference)}</td></tr>` : ''}
              ${calc.isGST ? `<tr><td>Place of Supply:</td><td>${BB.utils.esc(doc.placeOfSupply || org.state || '')}</td></tr>` : ''}
              ${doc.reason ? `<tr><td>Reason:</td><td>${BB.utils.esc(doc.reason)}</td></tr>` : ''}
            </table>
          </div>
        </div>

        <table class="inv-items-table">
          <thead>
            <tr>
              <th style="width:4%;">#</th>
              <th>Item &amp; Description</th>
              <th style="width:10%;">HSN/SAC</th>
              <th class="num" style="width:8%;">Qty</th>
              <th class="num" style="width:12%;">Rate</th>
              ${taxCols}
              <th class="num" style="width:13%;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${calc.items.map((l, i) => `
              <tr>
                <td>${i + 1}</td>
                <td>
                  <div style="font-weight:600;color:#0f172a;">${BB.utils.esc(l.name)}</div>
                  ${l.desc ? `<div style="font-size:10.5px;color:#64748b;">${BB.utils.esc(l.desc)}</div>` : ''}
                  ${l.lineDiscount > 0 ? `<div style="font-size:10px;color:#d97706;">Discount: ${l.discount}% (−${BB.utils.fmtMoney(l.lineDiscount)})</div>` : ''}
                </td>
                <td>${BB.utils.esc(l.hsn || '—')}</td>
                <td class="num">${l.qty} <span style="font-size:10px;color:#64748b;">${BB.utils.esc(l.unit || '')}</span></td>
                <td class="num">${BB.utils.esc(BB.utils.fmtMoney(l.rate))}</td>
                ${calc.isGST ? (calc.isInterState
                  ? `<td class="num">${BB.utils.fmtMoney(l.igst)}<div style="font-size:9.5px;color:#64748b;">${l.taxRate}%</div></td>`
                  : `<td class="num">${BB.utils.fmtMoney(l.cgst)}<div style="font-size:9.5px;color:#64748b;">${l.taxRate / 2}%</div></td>
                     <td class="num">${BB.utils.fmtMoney(l.sgst)}<div style="font-size:9.5px;color:#64748b;">${l.taxRate / 2}%</div></td>`)
                  : (calc.taxMode === 'SIMPLE' ? `<td class="num">${BB.utils.fmtMoney(l.taxAmount)}<div style="font-size:9.5px;color:#64748b;">${l.taxRate}%</div></td>` : '')}
                <td class="num" style="font-weight:600;">${BB.utils.esc(BB.utils.fmtMoney(l.lineTotal))}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="inv-bottom-grid">
          <div>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:9px 11px;margin-bottom:10px;">
              <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#64748b;">Amount In Words</div>
              <div style="font-size:11.5px;font-weight:600;color:#0f172a;margin-top:2px;">${BB.utils.esc(BB.utils.amountInWords(calc.total))}</div>
            </div>
            ${(org.bankName || org.accountNo || org.upiId) && !isBill ? `
              <div style="display:flex;align-items:flex-start;gap:14px;font-size:11px;color:#334155;line-height:1.5;">
                ${org.upiId && BB.qr ? `
                  <div style="flex-shrink:0;text-align:center;border:1px solid #cbd5e1;border-radius:6px;padding:4px;background:#fff;">
                    ${BB.qr.svg(BB.qr.upiLink(org.upiId, org.name, kind === 'invoice' && balance > 0 ? balance : calc.total, doc.number), 78)}
                    <div style="font-size:8.5px;font-weight:700;color:#0f2442;margin-top:2px;">SCAN TO PAY</div>
                  </div>
                ` : ''}
                <div>
                  <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:2px;">Bank &amp; Payment Details</div>
                  ${org.bankName ? `<div><strong>Bank:</strong> ${BB.utils.esc(org.bankName)}${org.branch ? ' (' + BB.utils.esc(org.branch) + ')' : ''}</div>` : ''}
                  ${org.accountNo ? `<div><strong>A/C No:</strong> ${BB.utils.esc(org.accountNo)} ${org.ifsc ? ' &bull; <strong>IFSC:</strong> ' + BB.utils.esc(org.ifsc) : ''}</div>` : ''}
                  ${org.upiId ? `<div><strong>UPI ID:</strong> ${BB.utils.esc(org.upiId)}</div>` : ''}
                  ${kind === 'invoice' && org.upiId && balance > 0 ? `<div style="font-size:9.5px;color:#059669;margin-top:2px;">GPay / PhonePe / Paytm / BHIM supported</div>` : ''}
                </div>
              </div>
            ` : ''}
          </div>
          <div>
            <table class="inv-totals-table">
              <tr><td>Sub Total</td><td>${BB.utils.esc(BB.utils.fmtMoney(calc.subTotal))}</td></tr>
              ${calc.docDiscount > 0 ? `<tr><td>Discount</td><td style="color:#dc2626;">−${BB.utils.esc(BB.utils.fmtMoney(calc.docDiscount))}</td></tr>` : ''}
              ${calc.isGST ? (calc.isInterState
                ? `<tr><td>IGST</td><td>${BB.utils.esc(BB.utils.fmtMoney(calc.igst))}</td></tr>`
                : `<tr><td>CGST</td><td>${BB.utils.esc(BB.utils.fmtMoney(calc.cgst))}</td></tr>
                   <tr><td>SGST</td><td>${BB.utils.esc(BB.utils.fmtMoney(calc.sgst))}</td></tr>`)
                : (calc.taxMode === 'SIMPLE' ? `<tr><td>Tax</td><td>${BB.utils.esc(BB.utils.fmtMoney(calc.simpleTax))}</td></tr>` : '')}
              ${calc.shipping > 0 ? `<tr><td>Shipping</td><td>${BB.utils.esc(BB.utils.fmtMoney(calc.shipping))}</td></tr>` : ''}
              ${calc.adjustment !== 0 ? `<tr><td>Adjustment</td><td>${BB.utils.esc(BB.utils.fmtMoney(calc.adjustment))}</td></tr>` : ''}
              ${calc.roundOffAmt !== 0 ? `<tr><td>Round Off</td><td>${calc.roundOffAmt >= 0 ? '+' : ''}${BB.utils.esc(BB.utils.fmtMoney(calc.roundOffAmt))}</td></tr>` : ''}
              <tr class="inv-grand"><td>Total</td><td>${BB.utils.esc(BB.utils.fmtMoney(calc.total))}</td></tr>
              ${paid > 0 ? `<tr><td style="color:#059669;font-weight:600;">Payment Made</td><td style="color:#059669;font-weight:600;">−${BB.utils.esc(BB.utils.fmtMoney(paid))}</td></tr>` : ''}
              ${(kind === 'invoice' || kind === 'bill') && paid > 0 ? `<tr><td style="font-weight:700;">Balance Due</td><td style="font-weight:700;color:${balance > 0 ? '#dc2626' : '#059669'};">${BB.utils.esc(BB.utils.fmtMoney(balance))}</td></tr>` : ''}
            </table>
          </div>
        </div>

        ${hsnBlock}

        <div class="inv-footer-grid">
          <div style="font-size:10.5px;color:#475569;white-space:pre-line;">
            ${doc.notes ? `<div style="margin-bottom:8px;"><strong>Notes:</strong>\n${BB.utils.esc(doc.notes)}</div>` : ''}
            ${doc.terms ? `<div><strong>Terms &amp; Conditions:</strong>\n${BB.utils.esc(doc.terms)}</div>` : ''}
          </div>
          <div class="inv-sig-box">
            <div style="font-size:11px;font-weight:600;">For ${BB.utils.esc(org.name)}</div>
            <div class="inv-sig-line"></div>
            <div style="border-top:1px solid #94a3b8;padding-top:4px;font-size:11px;color:#475569;">${BB.utils.esc(org.signatoryName || 'Authorized Signatory')}</div>
          </div>
        </div>
      </div>
    `;
  },

  buildReceiptHTML(pay) {
    const org = BB.store.state.settings.org;
    const cust = BB.store.getCustomer(pay.customerId);
    const inv = BB.store.getInvoice(pay.invoiceId);
    return `
      <div class="inv-sheet">
        <div class="inv-header">
          <div>
            ${org.logoDataUrl ? `<img src="${org.logoDataUrl}" alt="Logo" style="max-height:48px;max-width:190px;object-fit:contain;margin-bottom:6px;display:block;" />` : ''}
            <div class="inv-org-name">${BB.utils.esc(org.name)}</div>
            <div style="font-size:11px;color:#475569;white-space:pre-line;">${BB.utils.esc(org.address || '')}</div>
          </div>
          <div>
            <div class="inv-doc-title" style="color:#059669;">Payment Receipt</div>
            <div class="inv-doc-num"># ${BB.utils.esc(pay.number)}</div>
          </div>
        </div>
        <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:18px 22px;margin:20px 0;text-align:center;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#047857;font-weight:600;">Amount Received</div>
          <div style="font-size:28px;font-weight:800;color:#065f46;margin-top:4px;font-variant-numeric:tabular-nums;">${BB.utils.esc(BB.utils.fmtMoney(pay.amount))}</div>
          <div style="font-size:12px;color:#047857;margin-top:4px;">${BB.utils.esc(BB.utils.amountInWords(pay.amount))}</div>
        </div>
        <table class="inv-meta-table" style="font-size:13px;margin:20px 0;">
          <tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;">Payment Date:</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.fmtDate(pay.date)}</td></tr>
          <tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;">Received From:</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc(cust ? cust.name : '—')}</td></tr>
          <tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;">Payment Mode:</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc(pay.mode)}</td></tr>
          <tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;">Reference #:</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc(pay.reference || '—')}</td></tr>
          <tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;">Against Invoice:</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;">${BB.utils.esc(inv ? inv.number : '—')}</td></tr>
        </table>
        ${pay.notes ? `<div style="font-size:12px;color:#475569;margin-top:16px;"><strong>Notes:</strong> ${BB.utils.esc(pay.notes)}</div>` : ''}
        <div class="inv-footer-grid" style="margin-top:48px;">
          <div style="font-size:11px;color:#64748b;">Computer-generated payment receipt. Thank you!</div>
          <div class="inv-sig-box">
            <div style="font-size:11px;font-weight:600;">For ${BB.utils.esc(org.name)}</div>
            <div class="inv-sig-line"></div>
            <div style="border-top:1px solid #94a3b8;padding-top:4px;font-size:11px;color:#475569;">Authorized Signatory</div>
          </div>
        </div>
      </div>
    `;
  },

  buildStatementHTML(cust) {
    const org = BB.store.state.settings.org;
    const rows = [];
    BB.store.state.invoices
      .filter(i => i.customerId === cust.id && i.status !== 'void' && i.status !== 'draft')
      .forEach(inv => {
        const info = BB.store.invoiceInfo(inv);
        rows.push({ date: inv.date, type: 'Invoice', ref: inv.number, debit: info.total, credit: 0 });
      });
    BB.store.state.paymentsReceived
      .filter(p => p.customerId === cust.id)
      .forEach(p => {
        rows.push({ date: p.date, type: 'Payment', ref: p.number, debit: 0, credit: Number(p.amount) || 0 });
      });
    rows.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    let running = 0;
    const totDebit = BB.utils.round2(rows.reduce((s, r) => s + r.debit, 0));
    const totCredit = BB.utils.round2(rows.reduce((s, r) => s + r.credit, 0));

    return `
      <div class="inv-sheet">
        <div class="inv-header">
          <div>
            ${org.logoDataUrl ? `<img src="${org.logoDataUrl}" alt="Logo" style="max-height:46px;max-width:185px;object-fit:contain;margin-bottom:6px;display:block;" />` : ''}
            <div class="inv-org-name">${BB.utils.esc(org.name)}</div>
            <div style="font-size:11px;color:#475569;">${BB.utils.esc(org.email || '')}</div>
          </div>
          <div>
            <div class="inv-doc-title" style="color:${org.accentColor || '#2563eb'};">Statement</div>
            <div class="inv-doc-num">${BB.utils.esc(cust.name)}</div>
            <div style="text-align:right;font-size:11px;color:#64748b;">As of ${BB.utils.fmtDate(BB.utils.today())}</div>
          </div>
        </div>
        <div class="grid-3" style="margin:14px 0 18px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;">
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:10px 12px;">
            <div style="font-size:10.5px;color:#64748b;">Total Invoiced</div>
            <div style="font-size:16px;font-weight:700;margin-top:2px;">${BB.utils.fmtMoney(totDebit)}</div>
          </div>
          <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px;padding:10px 12px;">
            <div style="font-size:10.5px;color:#047857;">Total Paid</div>
            <div style="font-size:16px;font-weight:700;color:#065f46;margin-top:2px;">${BB.utils.fmtMoney(totCredit)}</div>
          </div>
          <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:6px;padding:10px 12px;">
            <div style="font-size:10.5px;color:#b91c1c;">Balance Due</div>
            <div style="font-size:16px;font-weight:700;color:#991b1b;margin-top:2px;">${BB.utils.fmtMoney(Math.max(0, totDebit - totCredit))}</div>
          </div>
        </div>
        <table class="inv-items-table">
          <thead><tr><th>Date</th><th>Transaction</th><th>Details</th><th class="num">Amount</th><th class="num">Payments</th><th class="num">Balance</th></tr></thead>
          <tbody>
            ${rows.map(r => {
              running = BB.utils.round2(running + r.debit - r.credit);
              return `<tr>
                <td>${BB.utils.fmtDate(r.date)}</td>
                <td>${BB.utils.esc(r.type)}</td>
                <td style="font-weight:600;">${BB.utils.esc(r.ref)}</td>
                <td class="num">${r.debit ? BB.utils.fmtMoney(r.debit) : '—'}</td>
                <td class="num" style="color:#059669;">${r.credit ? BB.utils.fmtMoney(r.credit) : '—'}</td>
                <td class="num" style="font-weight:600;">${BB.utils.fmtMoney(running)}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }
};
