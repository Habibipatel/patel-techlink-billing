/* Patel Techlink Integrators — Phase 1: Progress/Milestone Invoicing, Purchase Orders, E-Way Bills & WhatsApp/SMS Share */
window.BB = window.BB || {};
BB.pages = BB.pages || {};

/* ===================== WHATSAPP / SMS SHARING ===================== */
BB.share = {
  _cleanPhone(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.length === 10) return '91' + digits;
    return digits;
  },

  buildInvoiceMessage(inv) {
    const org = BB.store.state.settings.org;
    const cust = BB.store.getCustomer(inv.customerId);
    const info = BB.store.invoiceInfo(inv);
    const lines = [
      `Hello ${cust ? cust.name : 'Sir/Madam'},`,
      ``,
      `Here are the details for Invoice *${inv.number}* from *${org.name}*:`,
      `• Date: ${BB.utils.fmtDate(inv.date)}`,
      `• Total Amount: ${BB.utils.fmtMoney(info.total)}`,
      info.paid > 0 ? `• Paid: ${BB.utils.fmtMoney(info.paid)}` : null,
      info.balance > 0 ? `• *Balance Due: ${BB.utils.fmtMoney(info.balance)}* (Due ${BB.utils.fmtDate(inv.dueDate)})` : `• Status: *PAID*`,
      org.upiId && info.balance > 0 ? `• Pay via UPI: ${org.upiId}` : null,
      org.accountNo && info.balance > 0 ? `• Bank: ${org.bankName || ''} A/C ${org.accountNo} IFSC ${org.ifsc || ''}` : null,
      ``,
      `Thank you for your business!`,
      org.phone ? `${org.name} | ${org.phone}` : org.name
    ].filter(x => x !== null);
    return lines.join('\n');
  },

  buildEstimateMessage(est) {
    const org = BB.store.state.settings.org;
    const cust = BB.store.getCustomer(est.customerId);
    const calc = BB.utils.calcDocument(est, org);
    return [
      `Hello ${cust ? cust.name : 'Sir/Madam'},`,
      ``,
      `Please find Quotation *${est.number}* from *${org.name}*:`,
      `• Date: ${BB.utils.fmtDate(est.date)}`,
      `• Valid Until: ${BB.utils.fmtDate(est.expiryDate)}`,
      `• *Quoted Total: ${BB.utils.fmtMoney(calc.total)}* (incl. taxes)`,
      ``,
      `Reply to confirm approval so we can proceed. Thank you!`,
      org.phone ? `${org.name} | ${org.phone}` : org.name
    ].join('\n');
  },

  whatsappInvoice(invoiceId) {
    const inv = BB.store.getInvoice(invoiceId);
    if (!inv) return;
    const cust = BB.store.getCustomer(inv.customerId);
    const phone = this._cleanPhone(cust && cust.phone);
    const text = encodeURIComponent(this.buildInvoiceMessage(inv));
    const url = phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, '_blank', 'noopener');
    BB.ui.toast(phone ? 'Opening WhatsApp...' : 'Opening WhatsApp (no phone saved — pick contact)', 'success');
  },

  smsInvoice(invoiceId) {
    const inv = BB.store.getInvoice(invoiceId);
    if (!inv) return;
    const cust = BB.store.getCustomer(inv.customerId);
    const phone = this._cleanPhone(cust && cust.phone);
    const text = encodeURIComponent(this.buildInvoiceMessage(inv).replace(/\*/g, ''));
    const url = `sms:${phone}?body=${text}`;
    window.open(url, '_blank');
  },

  whatsappEstimate(estimateId) {
    const est = BB.store.getEstimate(estimateId);
    if (!est) return;
    const cust = BB.store.getCustomer(est.customerId);
    const phone = this._cleanPhone(cust && cust.phone);
    const text = encodeURIComponent(this.buildEstimateMessage(est));
    const url = phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, '_blank', 'noopener');
  }
};

/* ===================== PROGRESS / MILESTONE INVOICING ===================== */
BB.pages.milestones = {
  open(estimateId) {
    const est = BB.store.getEstimate(estimateId);
    if (!est) return;
    const org = BB.store.state.settings.org;
    const calc = BB.utils.calcDocument(est, org);
    const cust = BB.store.getCustomer(est.customerId);

    if (!Array.isArray(est.milestones) || !est.milestones.length) {
      est.milestones = [
        { id: BB.utils.uid('ms'), name: 'Advance on PO Confirmation', percent: 30, invoiceId: '', invoiceNumber: '' },
        { id: BB.utils.uid('ms'), name: 'On Material Delivery at Site', percent: 40, invoiceId: '', invoiceNumber: '' },
        { id: BB.utils.uid('ms'), name: 'On Installation & Commissioning', percent: 30, invoiceId: '', invoiceNumber: '' }
      ];
      BB.store.save();
    }

    const renderBody = (el, close) => {
      const totalPct = BB.utils.round2(est.milestones.reduce((s, m) => s + (Number(m.percent) || 0), 0));
      const billedPct = BB.utils.round2(est.milestones.filter(m => m.invoiceId).reduce((s, m) => s + (Number(m.percent) || 0), 0));

      el.querySelector('#modalBody').innerHTML = `
        <div class="flex items-center justify-between flex-wrap gap-12 mb-12" style="padding:12px 14px;background:var(--surface-subtle);border:1px solid var(--border);border-radius:9px;">
          <div>
            <div class="fw-700">${BB.utils.esc(est.number)} — ${BB.utils.esc(cust ? cust.name : '—')}</div>
            <div class="fs-12 text-muted">Project Value: <strong class="tabular">${BB.utils.fmtMoney(calc.total)}</strong> (incl. tax)</div>
          </div>
          <div style="text-align:right;">
            <div class="fs-12 text-muted">Billed: <strong class="text-success">${billedPct}%</strong> / ${totalPct}%</div>
            <div class="progress-track" style="width:160px;height:7px;margin:4px 0 0;">
              <div class="progress-fill-green" style="width:${Math.min(100, billedPct)}%;"></div>
            </div>
          </div>
        </div>

        ${Math.abs(totalPct - 100) > 0.01 ? `<div class="fs-12 text-warning fw-600 mb-12">Note: Milestone percentages currently total ${totalPct}% (recommended: 100%).</div>` : ''}

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Stage / Milestone</th>
                <th class="num" style="width:90px;">% Share</th>
                <th class="num" style="width:130px;">Stage Amount</th>
                <th style="width:130px;">Status</th>
                <th class="text-right" style="width:170px;">Action</th>
              </tr>
            </thead>
            <tbody>
              ${est.milestones.map((m, idx) => {
                const amt = BB.utils.round2(calc.total * ((Number(m.percent) || 0) / 100));
                const invoiced = Boolean(m.invoiceId && BB.store.getInvoice(m.invoiceId));
                return `<tr>
                  <td>
                    <input class="form-control" data-ms-name="${idx}" value="${BB.utils.esc(m.name)}" ${invoiced ? 'disabled' : ''} style="height:32px;font-size:12.5px;" />
                  </td>
                  <td>
                    <input class="form-control num" type="number" step="0.5" min="1" max="100" data-ms-pct="${idx}" value="${m.percent}" ${invoiced ? 'disabled' : ''} style="height:32px;font-size:12.5px;" />
                  </td>
                  <td class="num fw-600">${BB.utils.fmtMoney(amt)}</td>
                  <td>
                    ${invoiced
                      ? `<span class="badge badge-paid">${BB.utils.esc(m.invoiceNumber)}</span>`
                      : `<span class="badge badge-draft">Pending</span>`}
                  </td>
                  <td class="text-right">
                    <div class="row-actions">
                      ${invoiced
                        ? `<button class="btn btn-xs" data-ms-open="${m.invoiceId}">View Inv</button>`
                        : `<button class="btn btn-xs btn-primary" data-ms-bill="${idx}">+ Bill Stage</button>
                           <button class="icon-btn" data-ms-rm="${idx}" style="color:var(--danger);">${BB.icons.trash(14)}</button>`}
                    </div>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>

        <button type="button" class="btn btn-sm mt-12" id="msAddStage">${BB.icons.plus(14)} Add Milestone Stage</button>
      `;

      el.querySelectorAll('[data-ms-name]').forEach(inp => {
        inp.oninput = () => { est.milestones[Number(inp.dataset.msName)].name = inp.value; BB.store.save(); };
      });
      el.querySelectorAll('[data-ms-pct]').forEach(inp => {
        inp.onchange = () => {
          est.milestones[Number(inp.dataset.msPct)].percent = Number(inp.value) || 0;
          BB.store.save();
          renderBody(el, close);
        };
      });
      el.querySelector('#msAddStage').onclick = () => {
        const rem = Math.max(0, 100 - est.milestones.reduce((s, m) => s + (Number(m.percent) || 0), 0));
        est.milestones.push({ id: BB.utils.uid('ms'), name: `Stage ${est.milestones.length + 1}`, percent: rem || 10, invoiceId: '', invoiceNumber: '' });
        BB.store.save();
        renderBody(el, close);
      };
      el.querySelectorAll('[data-ms-rm]').forEach(btn => {
        btn.onclick = () => {
          est.milestones.splice(Number(btn.dataset.msRm), 1);
          BB.store.save();
          renderBody(el, close);
        };
      });
      el.querySelectorAll('[data-ms-open]').forEach(btn => {
        btn.onclick = () => { close(); BB.pages.sales.openInvoiceDetail(btn.dataset.msOpen); };
      });
      el.querySelectorAll('[data-ms-bill]').forEach(btn => {
        btn.onclick = () => {
          const idx = Number(btn.dataset.msBill);
          const ms = est.milestones[idx];
          const factor = (Number(ms.percent) || 0) / 100;
          const invNum = BB.store.nextNumber('invoice');
          BB.store.consumeNumber('invoice');
          const inv = {
            id: BB.utils.uid('inv'),
            number: invNum,
            customerId: est.customerId,
            date: BB.utils.today(),
            dueDate: BB.utils.addDays(BB.utils.today(), 15),
            placeOfSupply: est.placeOfSupply,
            taxMode: est.taxMode,
            status: 'sent',
            reference: `${est.number} (${ms.percent}% ${ms.name})`,
            items: (est.items || []).map(l => ({
              ...JSON.parse(JSON.stringify(l)),
              name: `${l.name} — ${ms.name} (${ms.percent}%)`,
              rate: BB.utils.round2((Number(l.rate) || 0) * factor)
            })),
            discountType: est.discountType,
            discountValue: est.discountType === 'flat' ? BB.utils.round2((Number(est.discountValue) || 0) * factor) : (est.discountValue || 0),
            shipping: BB.utils.round2((Number(est.shipping) || 0) * factor),
            adjustment: 0,
            roundOff: true,
            notes: `Milestone billing against ${est.number}: ${ms.name} (${ms.percent}%).`,
            terms: BB.store.state.settings.org.defaultTerms,
            amountPaid: 0
          };
          BB.store.state.invoices.unshift(inv);
          ms.invoiceId = inv.id;
          ms.invoiceNumber = inv.number;
          if (est.milestones.every(x => x.invoiceId)) est.status = 'invoiced';
          else est.status = 'accepted';
          BB.store.log(`Created milestone invoice ${inv.number} (${ms.percent}%) from ${est.number}`, '#059669');
          BB.store.save();
          close();
          BB.ui.toast(`Milestone Invoice ${inv.number} created!`, 'success');
          BB.pages.sales.openInvoiceDetail(inv.id);
        };
      });
    };

    BB.ui.openModal({
      title: `Progress / Milestone Billing — ${est.number}`,
      size: 'lg',
      body: '',
      footer: `<button class="btn btn-primary btn-sm" id="msDone">Done</button>`,
      onMount: (el, close) => {
        el.querySelector('#msDone').onclick = () => { close(); BB.app.rerender(); };
        renderBody(el, close);
      }
    });
  }
};

/* ===================== PURCHASE ORDERS (PO) ===================== */
BB.pages.purchaseOrders = {
  tab: 'all',

  render(container) {
    const all = (BB.store.state.purchaseOrders || []).map(po => ({
      po,
      calc: BB.utils.calcDocument(po, BB.store.state.settings.org),
      vend: BB.store.getVendor(po.vendorId)
    }));
    const filtered = all.filter(x => this.tab === 'all' || x.po.status === this.tab);

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Purchase Orders</h1>
          <p class="page-subtitle">Issue supplier POs and convert to Vendor Bills in one click</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" id="newPoBtn">${BB.icons.plus(14)} New Purchase Order</button>
        </div>
      </div>

      <div class="card">
        <div class="tabs">
          ${[['all', 'All'], ['draft', 'Draft'], ['sent', 'Sent'], ['approved', 'Approved'], ['billed', 'Billed']].map(([k, lbl]) => {
            const cnt = k === 'all' ? all.length : all.filter(x => x.po.status === k).length;
            return `<button class="tab-btn ${this.tab === k ? 'active' : ''}" data-potab="${k}">${lbl} <span class="tab-count">${cnt}</span></button>`;
          }).join('')}
        </div>
        <div class="table-wrap">
          ${filtered.length ? `
            <table class="data-table">
              <thead>
                <tr><th>Date</th><th>PO #</th><th>Vendor</th><th>Expected Delivery</th><th>Status</th><th class="num">Total</th><th class="text-right">Actions</th></tr>
              </thead>
              <tbody>
                ${filtered.map(({ po, calc, vend }) => `
                  <tr>
                    <td class="text-muted">${BB.utils.fmtDate(po.date)}</td>
                    <td class="fw-600 text-primary">${BB.utils.esc(po.number)}</td>
                    <td>${BB.utils.esc(vend ? vend.name : '—')}</td>
                    <td class="text-muted">${BB.utils.fmtDate(po.deliveryDate)}</td>
                    <td>${BB.ui.badge(po.status === 'billed' ? 'invoiced' : po.status === 'approved' ? 'accepted' : po.status)}</td>
                    <td class="num fw-600">${BB.utils.fmtMoney(calc.total)}</td>
                    <td class="text-right">
                      <div class="row-actions">
                        ${po.status !== 'billed' ? `<button class="btn btn-xs btn-primary" data-conv-po="${po.id}">Convert to Bill</button>` : ''}
                        <button class="icon-btn" title="Print / PDF" data-print-po="${po.id}">${BB.icons.printer(15)}</button>
                        <button class="icon-btn" title="Edit" data-edit-po="${po.id}">${BB.icons.edit(15)}</button>
                        <button class="icon-btn" title="Delete" data-del-po="${po.id}" style="color:var(--danger);">${BB.icons.trash(15)}</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.clipboardList(24), 'No purchase orders yet', 'Create supplier POs before issuing bills or receiving materials.')}
        </div>
      </div>
    `;

    container.querySelector('#newPoBtn').onclick = () => this.openEditor();
    container.querySelectorAll('[data-potab]').forEach(b => b.onclick = () => { this.tab = b.dataset.potab; this.render(container); });
    container.querySelectorAll('[data-print-po]').forEach(b => b.onclick = () => BB.print.openDocument('po', b.dataset.printPo));
    container.querySelectorAll('[data-edit-po]').forEach(b => b.onclick = () => this.openEditor(b.dataset.editPo));
    container.querySelectorAll('[data-conv-po]').forEach(b => b.onclick = () => {
      const po = BB.store.state.purchaseOrders.find(x => x.id === b.dataset.convPo);
      if (!po) return;
      const bill = {
        id: BB.utils.uid('bill'),
        number: BB.store.nextNumber('bill'),
        vendorId: po.vendorId,
        date: BB.utils.today(),
        dueDate: BB.utils.addDays(BB.utils.today(), 30),
        placeOfSupply: po.placeOfSupply,
        taxMode: po.taxMode || 'GST',
        status: 'open',
        reference: po.number,
        items: JSON.parse(JSON.stringify(po.items)),
        discountType: po.discountType || 'percent',
        discountValue: po.discountValue || 0,
        shipping: po.shipping || 0,
        adjustment: po.adjustment || 0,
        roundOff: true,
        amountPaid: 0,
        notes: `Converted from Purchase Order ${po.number}.`
      };
      BB.store.consumeNumber('bill');
      BB.store.state.bills.unshift(bill);
      po.status = 'billed';
      BB.store.log(`Converted ${po.number} to Vendor Bill ${bill.number}`, '#059669');
      BB.store.save();
      BB.ui.toast(`Converted to Bill ${bill.number}!`, 'success');
      BB.app.navigate('bills');
    });
    container.querySelectorAll('[data-del-po]').forEach(b => b.onclick = () => {
      const po = BB.store.state.purchaseOrders.find(x => x.id === b.dataset.delPo);
      BB.ui.confirm('Delete Purchase Order', `Delete PO ${po.number}?`, () => {
        BB.store.state.purchaseOrders = BB.store.state.purchaseOrders.filter(x => x.id !== po.id);
        BB.store.save();
        BB.ui.toast('Purchase Order deleted', 'success');
        this.render(container);
      }, { danger: true, okText: 'Delete' });
    });
  },

  openEditor(id) {
    const org = BB.store.state.settings.org;
    const existing = id ? BB.store.state.purchaseOrders.find(x => x.id === id) : null;
    const doc = existing ? JSON.parse(JSON.stringify(existing)) : {
      number: BB.store.nextNumber('po'),
      vendorId: BB.store.state.vendors[0]?.id || '',
      date: BB.utils.today(),
      deliveryDate: BB.utils.addDays(BB.utils.today(), 7),
      placeOfSupply: org.state || 'Maharashtra',
      taxMode: org.taxMode || 'GST',
      status: 'sent',
      deliveryAddress: org.address || '',
      items: [{ itemId: '', name: '', desc: '', hsn: '', qty: 1, unit: 'Pcs', rate: 0, discount: 0, discountType: 'percent', taxRate: 18 }],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true,
      notes: 'Please confirm delivery schedule.',
      terms: 'Goods subject to inspection upon delivery.'
    };
    const rates = BB.store.state.settings.taxRates || [0, 5, 12, 18, 28];

    BB.ui.openModal({
      title: existing ? `Edit Purchase Order ${existing.number}` : 'New Purchase Order',
      size: 'xl',
      body: `
        <div class="form-grid-4">
          <div class="form-group" style="grid-column: span 2;">
            <label class="form-label">Vendor <span class="req">*</span></label>
            <select class="form-control" id="poVend">
              <option value="">— Select Vendor —</option>
              ${BB.store.state.vendors.map(v => `<option value="${v.id}" ${doc.vendorId === v.id ? 'selected' : ''}>${BB.utils.esc(v.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label class="form-label">PO #</label><input class="form-control" id="poNum" value="${BB.utils.esc(doc.number)}" /></div>
          <div class="form-group">
            <label class="form-label">Status</label>
            <select class="form-control" id="poStatus">
              <option value="draft" ${doc.status === 'draft' ? 'selected' : ''}>Draft</option>
              <option value="sent" ${doc.status === 'sent' ? 'selected' : ''}>Sent</option>
              <option value="approved" ${doc.status === 'approved' ? 'selected' : ''}>Approved</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">PO Date</label><input class="form-control" type="date" id="poDate" value="${doc.date}" /></div>
          <div class="form-group"><label class="form-label">Expected Delivery</label><input class="form-control" type="date" id="poDel" value="${doc.deliveryDate || ''}" /></div>
          <div class="form-group" style="grid-column: span 2;">
            <label class="form-label">Place of Supply</label>
            <select class="form-control" id="poPOS">${BB.INDIAN_STATES.map(s => `<option value="${BB.utils.esc(s)}" ${doc.placeOfSupply === s ? 'selected' : ''}>${BB.utils.esc(s)}</option>`).join('')}</select>
          </div>
        </div>
        <div class="mt-16">
          <div class="flex items-center justify-between mb-8">
            <label class="form-label" style="margin:0;">Order Items</label>
            <button type="button" class="btn btn-xs" id="poAddLine">${BB.icons.plus(13)} Add Line</button>
          </div>
          <div class="line-items-wrap">
            <table class="line-items-table">
              <thead><tr><th style="width:36%;">Item</th><th style="width:12%;">HSN/SAC</th><th style="width:10%;" class="num">Qty</th><th style="width:14%;" class="num">Rate</th><th style="width:12%;" class="num">Tax</th><th style="width:12%;" class="num">Amount</th><th style="width:4%;"></th></tr></thead>
              <tbody id="poLines"></tbody>
            </table>
          </div>
        </div>
        <div class="editor-bottom-grid">
          <div class="form-group"><label class="form-label">Delivery / Notes</label><textarea class="form-control" id="poNotes" rows="3">${BB.utils.esc(doc.notes || '')}</textarea></div>
          <div class="totals-box" id="poTotals"></div>
        </div>
      `,
      footer: `<button class="btn" id="poCancel">Cancel</button><button class="btn btn-primary" id="poSave">${existing ? 'Save PO' : 'Create Purchase Order'}</button>`,
      onMount: (el, close) => {
        const itemOpts = BB.store.state.items.map(it => `<option value="${it.id}">${BB.utils.esc(it.name)} (Cost: ${BB.utils.fmtMoney(it.cost || it.rate)})</option>`).join('');
        const draw = () => {
          const tb = el.querySelector('#poLines');
          tb.innerHTML = doc.items.map((l, i) => `
            <tr data-i="${i}">
              <td>
                <select class="form-control" data-p="${i}" style="height:28px;font-size:11.5px;margin-bottom:4px;"><option value="">Pick from catalog...</option>${itemOpts}</select>
                <input class="form-control" data-f="name" value="${BB.utils.esc(l.name)}" placeholder="Item / Material" />
              </td>
              <td><input class="form-control" data-f="hsn" value="${BB.utils.esc(l.hsn || '')}" /></td>
              <td><input class="form-control num" type="number" step="any" data-f="qty" value="${l.qty}" /></td>
              <td><input class="form-control num" type="number" step="0.01" data-f="rate" value="${l.rate}" /></td>
              <td><select class="form-control" data-f="taxRate">${rates.map(r => `<option value="${r}" ${Number(l.taxRate) === Number(r) ? 'selected' : ''}>${r}%</option>`).join('')}</select></td>
              <td class="line-amount-cell" data-pa="${i}">0.00</td>
              <td><button type="button" class="icon-btn" data-prm="${i}" style="color:var(--danger);">${BB.icons.trash(14)}</button></td>
            </tr>
          `).join('');
          tb.querySelectorAll('tr').forEach(tr => {
            const idx = Number(tr.dataset.i);
            tr.querySelector(`[data-p="${idx}"]`).onchange = e => {
              const it = BB.store.getItem(e.target.value);
              if (!it) return;
              doc.items[idx] = { ...doc.items[idx], itemId: it.id, name: it.name, hsn: it.hsn || '', unit: it.unit || 'Pcs', rate: Number(it.cost || it.rate) || 0, taxRate: Number(it.taxRate) || 18 };
              draw();
            };
            tr.querySelectorAll('[data-f]').forEach(inp => {
              const f = inp.dataset.f;
              inp.addEventListener(inp.tagName === 'SELECT' ? 'change' : 'input', () => {
                doc.items[idx][f] = (f === 'qty' || f === 'rate' || f === 'taxRate') ? (Number(inp.value) || 0) : inp.value;
                drawTotals();
              });
            });
            tr.querySelector('[data-prm]').onclick = () => { if (doc.items.length > 1) doc.items.splice(idx, 1); draw(); };
          });
          drawTotals();
        };
        const drawTotals = () => {
          const calc = BB.utils.calcDocument(doc, org);
          calc.items.forEach((l, i) => { const c = el.querySelector(`[data-pa="${i}"]`); if (c) c.textContent = BB.utils.fmtMoney(l.taxable); });
          el.querySelector('#poTotals').innerHTML = `
            <div class="totals-row"><span class="text-secondary">Sub Total</span><span class="num-val">${BB.utils.fmtMoney(calc.subTotal)}</span></div>
            <div class="totals-row"><span class="text-secondary">${calc.isInterState ? 'IGST' : 'CGST + SGST'}</span><span class="num-val">${BB.utils.fmtMoney(calc.totalTax)}</span></div>
            <div class="totals-row grand-total"><span>PO Total</span><span class="num-val">${BB.utils.fmtMoney(calc.total)}</span></div>
          `;
        };
        draw();

        el.querySelector('#poVend').onchange = e => doc.vendorId = e.target.value;
        el.querySelector('#poNum').oninput = e => doc.number = e.target.value;
        el.querySelector('#poStatus').onchange = e => doc.status = e.target.value;
        el.querySelector('#poDate').onchange = e => doc.date = e.target.value;
        el.querySelector('#poDel').onchange = e => doc.deliveryDate = e.target.value;
        el.querySelector('#poPOS').onchange = e => { doc.placeOfSupply = e.target.value; drawTotals(); };
        el.querySelector('#poNotes').oninput = e => doc.notes = e.target.value;
        el.querySelector('#poAddLine').onclick = () => {
          doc.items.push({ itemId: '', name: '', desc: '', hsn: '', qty: 1, unit: 'Pcs', rate: 0, discount: 0, discountType: 'percent', taxRate: 18 });
          draw();
        };
        el.querySelector('#poCancel').onclick = close;
        el.querySelector('#poSave').onclick = () => {
          if (!doc.vendorId) { BB.ui.toast('Select a vendor', 'error'); return; }
          doc.items = doc.items.filter(l => l.name.trim());
          if (!doc.items.length) { BB.ui.toast('Add at least one item', 'error'); return; }
          if (existing) {
            const idx = BB.store.state.purchaseOrders.findIndex(x => x.id === existing.id);
            if (idx >= 0) BB.store.state.purchaseOrders[idx] = doc;
            BB.ui.toast('Purchase Order updated', 'success');
          } else {
            doc.id = BB.utils.uid('po');
            BB.store.state.purchaseOrders.unshift(doc);
            if (doc.number === BB.store.nextNumber('po')) BB.store.consumeNumber('po');
            BB.store.log(`Created Purchase Order ${doc.number}`, '#143663');
            BB.ui.toast(`Purchase Order ${doc.number} created`, 'success');
          }
          BB.store.save();
          close();
          BB.app.rerender();
        };
      }
    });
  }
};

/* ===================== E-WAY BILL REGISTER & JSON ===================== */
BB.pages.ewayBills = {
  render(container) {
    const list = [...(BB.store.state.ewayBills || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>E-Way Bills</h1>
          <p class="page-subtitle">Generate Part A + Part B transport slips and NIC E-Way Bill Portal JSON</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" id="newEwbBtn">${BB.icons.plus(14)} Generate E-Way Bill</button>
        </div>
      </div>

      <div class="card">
        <div class="table-wrap">
          ${list.length ? `
            <table class="data-table">
              <thead>
                <tr><th>Date</th><th>EWB #</th><th>Linked Invoice</th><th>Consignee</th><th>Vehicle / Mode</th><th class="num">Distance</th><th>Valid Until</th><th class="num">Value</th><th class="text-right">Actions</th></tr>
              </thead>
              <tbody>
                ${list.map(e => {
                  const inv = BB.store.getInvoice(e.invoiceId);
                  const cust = inv ? BB.store.getCustomer(inv.customerId) : null;
                  const val = inv ? BB.store.invoiceInfo(inv).total : (Number(e.totalValue) || 0);
                  return `<tr>
                    <td class="text-muted">${BB.utils.fmtDate(e.date)}</td>
                    <td class="fw-600 text-primary tabular">${BB.utils.esc(e.ewbNumber)}</td>
                    <td>${inv ? `<span class="doc-link" data-open-inv="${inv.id}">${BB.utils.esc(inv.number)}</span>` : BB.utils.esc(e.docNumber || '—')}</td>
                    <td>${BB.utils.esc(cust ? cust.name : (e.toName || '—'))}</td>
                    <td><span class="fw-600">${BB.utils.esc(e.vehicleNo || '—')}</span> <span class="fs-12 text-muted">(${BB.utils.esc(e.transMode || 'Road')})</span></td>
                    <td class="num">${e.distance || 0} km</td>
                    <td class="text-muted">${BB.utils.fmtDate(e.validUntil)}</td>
                    <td class="num fw-600">${BB.utils.fmtMoney(val)}</td>
                    <td class="text-right">
                      <div class="row-actions">
                        <button class="btn btn-xs" data-ewb-json="${e.id}">JSON</button>
                        <button class="icon-btn" title="Print Slip" data-ewb-print="${e.id}">${BB.icons.printer(15)}</button>
                        <button class="icon-btn" title="Delete" data-ewb-del="${e.id}" style="color:var(--danger);">${BB.icons.trash(15)}</button>
                      </div>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.truck(24), 'No E-Way Bills yet', 'Generate E-Way Bills for consignments above ₹50,000 directly from your invoices.')}
        </div>
      </div>
    `;

    container.querySelector('#newEwbBtn').onclick = () => this.openModal();
    container.querySelectorAll('[data-open-inv]').forEach(el => el.onclick = () => BB.pages.sales.openInvoiceDetail(el.dataset.openInv));
    container.querySelectorAll('[data-ewb-print]').forEach(b => b.onclick = () => BB.print.openEWayBill(b.dataset.ewbPrint));
    container.querySelectorAll('[data-ewb-json]').forEach(b => b.onclick = () => {
      const ewb = BB.store.state.ewayBills.find(x => x.id === b.dataset.ewbJson);
      BB.utils.downloadJSON(`EWayBill-${ewb.ewbNumber}.json`, this.buildNICPayload(ewb));
      BB.ui.toast('E-Way Bill JSON downloaded (ready for ewaybillgst.gov.in)!', 'success');
    });
    container.querySelectorAll('[data-ewb-del]').forEach(b => b.onclick = () => {
      BB.ui.confirm('Delete E-Way Bill', 'Delete this E-Way Bill record?', () => {
        BB.store.state.ewayBills = BB.store.state.ewayBills.filter(x => x.id !== b.dataset.ewbDel);
        BB.store.save();
        BB.ui.toast('E-Way Bill deleted', 'success');
        this.render(container);
      }, { danger: true, okText: 'Delete' });
    });
  },

  buildNICPayload(ewb) {
    const org = BB.store.state.settings.org;
    const inv = BB.store.getInvoice(ewb.invoiceId);
    const cust = inv ? BB.store.getCustomer(inv.customerId) : null;
    const calc = inv ? BB.utils.calcDocument(inv, org) : { items: [], taxableTotal: ewb.totalValue || 0, cgst: 0, sgst: 0, igst: 0, total: ewb.totalValue || 0 };
    return {
      version: '1.0.0421',
      billLists: [{
        userGstin: (org.gstin || '').toUpperCase(),
        supplyType: ewb.supplyType === 'Inward' ? 'I' : 'O',
        subSupplyType: 1,
        docType: 'INV',
        docNo: inv ? inv.number : (ewb.docNumber || ''),
        docDate: BB.gst.fmtGSTDate(inv ? inv.date : ewb.date).replace(/-/g, '/'),
        fromGstin: (org.gstin || '').toUpperCase(),
        fromTrdName: org.name,
        fromAddr1: (org.address || '').split('\n')[0] || '',
        fromPlace: org.state || '',
        fromPincode: Number(ewb.fromPin) || 400051,
        fromStateCode: Number(BB.gst.getStateCode(org.state)),
        toGstin: (cust && cust.gstin ? cust.gstin : 'URP').toUpperCase(),
        toTrdName: cust ? cust.name : (ewb.toName || ''),
        toAddr1: (cust && cust.address ? cust.address.split('\n')[0] : '') || '',
        toPlace: (cust && cust.state) || ewb.toState || org.state,
        toPincode: Number(ewb.toPin) || 400001,
        toStateCode: Number(BB.gst.getStateCode((cust && cust.state) || ewb.toState || org.state)),
        totalValue: calc.taxableTotal,
        cgstValue: calc.cgst,
        sgstValue: calc.sgst,
        igstValue: calc.igst,
        cessValue: 0,
        totInvValue: calc.total,
        transMode: { Road: 1, Rail: 2, Air: 3, Ship: 4 }[ewb.transMode] || 1,
        transDistance: Number(ewb.distance) || 100,
        transporterName: ewb.transporterName || '',
        transporterId: ewb.transporterId || '',
        transDocNo: ewb.lrNo || '',
        transDocDate: BB.gst.fmtGSTDate(ewb.date).replace(/-/g, '/'),
        vehicleNo: (ewb.vehicleNo || '').toUpperCase(),
        vehicleType: ewb.vehicleType === 'ODC' ? 'O' : 'R',
        itemList: calc.items.map(l => ({
          itemNo: 1,
          productName: l.name,
          productDesc: l.desc || l.name,
          hsnCode: Number(l.hsn) || 998314,
          quantity: l.qty,
          qtyUnit: l.unit === 'Pcs' ? 'PCS' : 'OTH',
          taxableAmount: l.adjTaxable,
          sgstRate: calc.isInterState ? 0 : l.taxRate / 2,
          cgstRate: calc.isInterState ? 0 : l.taxRate / 2,
          igstRate: calc.isInterState ? l.taxRate : 0
        }))
      }]
    };
  },

  openModal(preselectInvoiceId) {
    const invs = BB.store.state.invoices.filter(i => i.status !== 'void');
    const selectedInv = preselectInvoiceId ? BB.store.getInvoice(preselectInvoiceId) : (invs[0] || null);
    const nextEwb = BB.store.nextNumber('ewb');

    BB.ui.openModal({
      title: 'Generate E-Way Bill (Part A & Part B)',
      size: 'lg',
      body: `
        <form id="ewbForm" class="form-grid">
          <div class="form-group">
            <label class="form-label">Linked Invoice</label>
            <select class="form-control" name="invoiceId">
              ${invs.map(i => {
                const c = BB.store.getCustomer(i.customerId);
                return `<option value="${i.id}" ${selectedInv && i.id === selectedInv.id ? 'selected' : ''}>${BB.utils.esc(i.number)} — ${BB.utils.esc(c ? c.name : '')} (${BB.utils.fmtMoney(BB.store.invoiceInfo(i).total)})</option>`;
              }).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">E-Way Bill #</label>
            <input class="form-control" name="ewbNumber" value="${BB.utils.esc(nextEwb)}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Date</label>
            <input class="form-control" type="date" name="date" value="${BB.utils.today()}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Supply Type</label>
            <select class="form-control" name="supplyType">
              <option value="Outward">Outward (Sales)</option>
              <option value="Inward">Inward (Purchase)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Transport Mode</label>
            <select class="form-control" name="transMode">
              <option value="Road">Road</option>
              <option value="Rail">Rail</option>
              <option value="Air">Air</option>
              <option value="Ship">Ship</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Vehicle Type</label>
            <select class="form-control" name="vehicleType">
              <option value="Regular">Regular</option>
              <option value="ODC">ODC (Over Dimensional Cargo)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Vehicle Number <span class="req">*</span></label>
            <input class="form-control" name="vehicleNo" placeholder="e.g. MH12AB1234" required style="text-transform:uppercase;" />
          </div>
          <div class="form-group">
            <label class="form-label">Approx Distance (km) <span class="req">*</span></label>
            <input class="form-control num" type="number" min="1" name="distance" value="120" required />
          </div>
          <div class="form-group">
            <label class="form-label">From PIN Code</label>
            <input class="form-control" name="fromPin" value="400051" />
          </div>
          <div class="form-group">
            <label class="form-label">To PIN Code</label>
            <input class="form-control" name="toPin" value="400054" />
          </div>
          <div class="form-group">
            <label class="form-label">Transporter Name</label>
            <input class="form-control" name="transporterName" placeholder="e.g. VRL Logistics" />
          </div>
          <div class="form-group">
            <label class="form-label">Transporter GSTIN / ID</label>
            <input class="form-control" name="transporterId" placeholder="Optional" style="text-transform:uppercase;" />
          </div>
          <div class="form-group full">
            <label class="form-label">LR / GR / Transport Doc #</label>
            <input class="form-control" name="lrNo" placeholder="Optional consignment note number" />
          </div>
        </form>
      `,
      footer: `<button class="btn" id="ewbCancel">Cancel</button><button class="btn btn-primary" id="ewbSave">Generate E-Way Bill</button>`,
      onMount: (el, close) => {
        el.querySelector('#ewbCancel').onclick = close;
        const form = el.querySelector('#ewbForm');
        el.querySelector('#ewbSave').onclick = () => {
          if (!form.reportValidity()) return;
          const dist = Math.max(1, Number(form.distance.value) || 1);
          const validDays = form.vehicleType.value === 'ODC' ? Math.max(1, Math.ceil(dist / 20)) : Math.max(1, Math.ceil(dist / 200));
          const inv = BB.store.getInvoice(form.invoiceId.value);
          const ewb = {
            id: BB.utils.uid('ewb'),
            ewbNumber: form.ewbNumber.value.trim(),
            invoiceId: form.invoiceId.value,
            docNumber: inv ? inv.number : '',
            date: form.date.value,
            validUntil: BB.utils.addDays(form.date.value, validDays),
            supplyType: form.supplyType.value,
            transMode: form.transMode.value,
            vehicleType: form.vehicleType.value,
            vehicleNo: form.vehicleNo.value.trim().toUpperCase(),
            distance: dist,
            fromPin: form.fromPin.value.trim(),
            toPin: form.toPin.value.trim(),
            transporterName: form.transporterName.value.trim(),
            transporterId: form.transporterId.value.trim().toUpperCase(),
            lrNo: form.lrNo.value.trim(),
            totalValue: inv ? BB.store.invoiceInfo(inv).total : 0
          };
          BB.store.state.ewayBills.unshift(ewb);
          if (ewb.ewbNumber === BB.store.nextNumber('ewb')) BB.store.consumeNumber('ewb');
          BB.store.log(`Generated E-Way Bill ${ewb.ewbNumber} for ${ewb.docNumber}`, '#143663');
          BB.store.save();
          close();
          BB.ui.toast(`E-Way Bill ${ewb.ewbNumber} created!`, 'success');
          BB.print.openEWayBill(ewb.id);
        };
      }
    });
  }
};
