/* Patel Techlink Integrators — Phase 2: Recurring Billing, POS Counter & 80mm Receipt, Barcode Printing, Stock Logs */
window.BB = window.BB || {};
BB.pages = BB.pages || {};

/* ===================== RECURRING INVOICES ===================== */
BB.pages.recurring = {
  _nextDate(dateStr, freq) {
    const d = new Date((dateStr || BB.utils.today()) + 'T00:00:00');
    if (freq === 'weekly') d.setDate(d.getDate() + 7);
    else if (freq === 'quarterly') d.setMonth(d.getMonth() + 3);
    else if (freq === 'yearly') d.setFullYear(d.getFullYear() + 1);
    else d.setMonth(d.getMonth() + 1); // monthly default
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  },

  autoRunDue(silent) {
    const list = BB.store.state.recurringInvoices || [];
    const today = BB.utils.today();
    let created = 0;
    list.forEach(rec => {
      if (rec.status !== 'active' || !rec.autoCreate) return;
      let guard = 0;
      while (rec.nextDate && rec.nextDate <= today && guard < 12) {
        if (rec.endDate && rec.nextDate > rec.endDate) {
          rec.status = 'completed';
          break;
        }
        this._generateFromProfile(rec, true);
        created++;
        guard++;
      }
    });
    if (created > 0) {
      BB.store.save();
      if (!silent) BB.ui.toast(`Auto-generated ${created} due recurring invoice${created === 1 ? '' : 's'}!`, 'success');
    } else if (!silent) {
      BB.ui.toast('All recurring invoices are up to date!', 'success');
    }
    return created;
  },

  _generateFromProfile(rec, skipSave) {
    const org = BB.store.state.settings.org;
    const cust = BB.store.getCustomer(rec.customerId);
    const invNum = BB.store.nextNumber('invoice');
    BB.store.consumeNumber('invoice');
    const issueDate = rec.nextDate || BB.utils.today();
    const terms = Number(rec.paymentTerms) || 15;
    const inv = {
      id: BB.utils.uid('inv'),
      number: invNum,
      customerId: rec.customerId,
      date: issueDate,
      dueDate: BB.utils.addDays(issueDate, terms),
      placeOfSupply: (cust && cust.state) || org.state || 'Maharashtra',
      taxMode: org.taxMode || 'GST',
      status: rec.markSent ? 'sent' : 'draft',
      reference: `Recurring: ${rec.profileName}`,
      items: JSON.parse(JSON.stringify(rec.items || [])),
      discountType: 'percent',
      discountValue: 0,
      shipping: 0,
      adjustment: 0,
      roundOff: true,
      notes: rec.notes || org.defaultNotes || '',
      terms: org.defaultTerms || '',
      amountPaid: 0
    };
    BB.store.state.invoices.unshift(inv);
    rec.lastGenerated = issueDate;
    rec.generatedCount = (Number(rec.generatedCount) || 0) + 1;
    rec.nextDate = this._nextDate(issueDate, rec.frequency);
    if (rec.endDate && rec.nextDate > rec.endDate) rec.status = 'completed';
    BB.store.log(`Recurring invoice ${inv.number} generated (${rec.profileName})`, '#143663');
    if (!skipSave) BB.store.save();
    return inv;
  },

  render(container) {
    const list = BB.store.state.recurringInvoices || [];
    const dueNow = list.filter(r => r.status === 'active' && r.nextDate && r.nextDate <= BB.utils.today()).length;

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Recurring Invoices</h1>
          <p class="page-subtitle">Automate monthly AMC retainers, hosting &amp; repeat service billing</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-sm" id="recRunDue">${BB.icons.refresh(14)} Generate Due${dueNow ? ` (${dueNow})` : ''}</button>
          <button class="btn btn-primary btn-sm" id="recNewBtn">${BB.icons.plus(14)} New Schedule</button>
        </div>
      </div>

      <div class="card">
        <div class="table-wrap">
          ${list.length ? `
            <table class="data-table">
              <thead>
                <tr><th>Profile Name</th><th>Customer</th><th>Frequency</th><th>Next Run Date</th><th>Status</th><th class="num">Amount</th><th class="num">Generated</th><th class="text-right">Actions</th></tr>
              </thead>
              <tbody>
                ${list.map(r => {
                  const cust = BB.store.getCustomer(r.customerId);
                  const calc = BB.utils.calcDocument({ items: r.items || [], placeOfSupply: cust ? cust.state : undefined, taxMode: BB.store.state.settings.org.taxMode }, BB.store.state.settings.org);
                  const isDue = r.status === 'active' && r.nextDate && r.nextDate <= BB.utils.today();
                  return `<tr>
                    <td>
                      <div class="fw-600">${BB.utils.esc(r.profileName)}</div>
                      <div class="fs-12 text-muted">${r.autoCreate ? 'Auto-create enabled' : 'Manual trigger'}</div>
                    </td>
                    <td>${BB.utils.esc(cust ? cust.name : '—')}</td>
                    <td style="text-transform:capitalize;">${BB.utils.esc(r.frequency)}</td>
                    <td class="${isDue ? 'text-danger fw-600' : 'text-muted'}">${BB.utils.fmtDate(r.nextDate)}${isDue ? ' (Due)' : ''}</td>
                    <td><span class="badge ${r.status === 'active' ? 'badge-paid' : r.status === 'paused' ? 'badge-warning' : 'badge-draft'}">${BB.utils.esc(r.status)}</span></td>
                    <td class="num fw-600">${BB.utils.fmtMoney(calc.total)}</td>
                    <td class="num">${r.generatedCount || 0}</td>
                    <td class="text-right">
                      <div class="row-actions">
                        ${r.status !== 'completed' ? `<button class="btn btn-xs btn-primary" data-rec-run="${r.id}">Run Now</button>` : ''}
                        <button class="btn btn-xs" data-rec-tog="${r.id}">${r.status === 'active' ? 'Pause' : 'Resume'}</button>
                        <button class="icon-btn" title="Edit" data-rec-edit="${r.id}">${BB.icons.edit(15)}</button>
                        <button class="icon-btn" title="Delete" data-rec-del="${r.id}" style="color:var(--danger);">${BB.icons.trash(15)}</button>
                      </div>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.repeat(24), 'No recurring schedules yet', 'Set up monthly AMCs or maintenance contracts to auto-bill clients.')}
        </div>
      </div>
    `;

    container.querySelector('#recNewBtn').onclick = () => this.openModal();
    container.querySelector('#recRunDue').onclick = () => {
      const cnt = this.autoRunDue(true);
      if (cnt === 0) {
        const list2 = BB.store.state.recurringInvoices || [];
        let manual = 0;
        list2.forEach(rec => {
          if (rec.status === 'active' && rec.nextDate && rec.nextDate <= BB.utils.today()) {
            this._generateFromProfile(rec, true);
            manual++;
          }
        });
        if (manual > 0) { BB.store.save(); BB.ui.toast(`Generated ${manual} due invoice(s)!`, 'success'); }
        else BB.ui.toast('No recurring invoices due today.', 'success');
      } else {
        BB.ui.toast(`Generated ${cnt} due invoice(s)!`, 'success');
      }
      this.render(container);
    };

    container.querySelectorAll('[data-rec-run]').forEach(b => b.onclick = () => {
      const rec = BB.store.state.recurringInvoices.find(x => x.id === b.dataset.recRun);
      const inv = this._generateFromProfile(rec);
      BB.ui.toast(`Created invoice ${inv.number}!`, 'success');
      BB.pages.sales.openInvoiceDetail(inv.id);
    });
    container.querySelectorAll('[data-rec-tog]').forEach(b => b.onclick = () => {
      const rec = BB.store.state.recurringInvoices.find(x => x.id === b.dataset.recTog);
      rec.status = rec.status === 'active' ? 'paused' : 'active';
      BB.store.save();
      this.render(container);
    });
    container.querySelectorAll('[data-rec-edit]').forEach(b => b.onclick = () => this.openModal(b.dataset.recEdit));
    container.querySelectorAll('[data-rec-del]').forEach(b => b.onclick = () => {
      BB.ui.confirm('Delete Schedule', 'Delete this recurring invoice schedule? Previously created invoices remain.', () => {
        BB.store.state.recurringInvoices = BB.store.state.recurringInvoices.filter(x => x.id !== b.dataset.recDel);
        BB.store.save();
        BB.ui.toast('Schedule deleted', 'success');
        this.render(container);
      }, { danger: true, okText: 'Delete' });
    });
  },

  openModal(id) {
    const existing = id ? BB.store.state.recurringInvoices.find(x => x.id === id) : null;
    const item = existing && existing.items && existing.items[0] ? existing.items[0] : (BB.store.state.items[0] || { id: '', name: 'Monthly AMC', hsn: '998315', unit: 'Month', rate: 10000, taxRate: 18 });
    const rec = existing || {
      profileName: '', customerId: BB.store.state.customers[0]?.id || '', frequency: 'monthly',
      nextDate: BB.utils.today(), endDate: '', paymentTerms: 15, autoCreate: true, markSent: true, status: 'active',
      notes: 'Thank you for your recurring contract!'
    };

    BB.ui.openModal({
      title: existing ? 'Edit Recurring Schedule' : 'New Recurring Invoice Schedule',
      size: 'lg',
      body: `
        <form id="recForm" class="form-grid">
          <div class="form-group">
            <label class="form-label">Schedule / Profile Name <span class="req">*</span></label>
            <input class="form-control" name="profileName" required value="${BB.utils.esc(rec.profileName)}" placeholder="e.g. Monthly Cloud / AMC Retainer" />
          </div>
          <div class="form-group">
            <label class="form-label">Customer <span class="req">*</span></label>
            <select class="form-control" name="customerId" required>
              ${BB.store.state.customers.map(c => `<option value="${c.id}" ${rec.customerId === c.id ? 'selected' : ''}>${BB.utils.esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Frequency</label>
            <select class="form-control" name="frequency">
              <option value="weekly" ${rec.frequency === 'weekly' ? 'selected' : ''}>Weekly</option>
              <option value="monthly" ${rec.frequency === 'monthly' ? 'selected' : ''}>Monthly</option>
              <option value="quarterly" ${rec.frequency === 'quarterly' ? 'selected' : ''}>Quarterly</option>
              <option value="yearly" ${rec.frequency === 'yearly' ? 'selected' : ''}>Yearly</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Next Invoice Date</label>
            <input class="form-control" type="date" name="nextDate" required value="${rec.nextDate || BB.utils.today()}" />
          </div>
          <div class="form-group">
            <label class="form-label">End Date (Optional)</label>
            <input class="form-control" type="date" name="endDate" value="${rec.endDate || ''}" />
          </div>
          <div class="form-group">
            <label class="form-label">Payment Terms (Days)</label>
            <input class="form-control" type="number" min="0" name="paymentTerms" value="${rec.paymentTerms || 15}" />
          </div>
          <div class="form-group">
            <label class="form-label">Pick Item / Service</label>
            <select class="form-control" id="recItemPick">
              <option value="">Custom line below...</option>
              ${BB.store.state.items.map(it => `<option value="${it.id}">${BB.utils.esc(it.name)} (${BB.utils.fmtMoney(it.rate)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Line Item Name <span class="req">*</span></label>
            <input class="form-control" name="itemName" required value="${BB.utils.esc(item.name || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">Rate (excl. tax)</label>
            <input class="form-control num" type="number" step="0.01" min="0" name="itemRate" required value="${item.rate || 0}" />
          </div>
          <div class="form-group">
            <label class="form-label">GST / Tax %</label>
            <select class="form-control" name="itemTax">
              ${(BB.store.state.settings.taxRates || [0, 5, 12, 18, 28]).map(r => `<option value="${r}" ${Number(item.taxRate) === Number(r) ? 'selected' : ''}>${r}%</option>`).join('')}
            </select>
          </div>
          <div class="form-group full flex gap-12" style="flex-direction:row;">
            <label class="flex items-center gap-8 fs-13" style="cursor:pointer;"><input type="checkbox" name="autoCreate" ${rec.autoCreate ? 'checked' : ''} /> Auto-generate on due date when app opens</label>
            <label class="flex items-center gap-8 fs-13" style="cursor:pointer;"><input type="checkbox" name="markSent" ${rec.markSent !== false ? 'checked' : ''} /> Mark generated invoice as Sent</label>
          </div>
        </form>
      `,
      footer: `<button class="btn" id="recCancel">Cancel</button><button class="btn btn-primary" id="recSave">${existing ? 'Save Changes' : 'Create Schedule'}</button>`,
      onMount: (el, close) => {
        const form = el.querySelector('#recForm');
        el.querySelector('#recItemPick').onchange = e => {
          const it = BB.store.getItem(e.target.value);
          if (!it) return;
          form.itemName.value = it.name;
          form.itemRate.value = it.rate;
          form.itemTax.value = it.taxRate;
        };
        el.querySelector('#recCancel').onclick = close;
        el.querySelector('#recSave').onclick = () => {
          if (!form.reportValidity()) return;
          const record = {
            id: existing ? existing.id : BB.utils.uid('rec'),
            profileName: form.profileName.value.trim(),
            customerId: form.customerId.value,
            frequency: form.frequency.value,
            nextDate: form.nextDate.value,
            endDate: form.endDate.value,
            paymentTerms: Number(form.paymentTerms.value) || 15,
            autoCreate: form.autoCreate.checked,
            markSent: form.markSent.checked,
            status: existing ? existing.status : 'active',
            generatedCount: existing ? (existing.generatedCount || 0) : 0,
            notes: rec.notes || '',
            items: [{ itemId: '', name: form.itemName.value.trim(), desc: 'Recurring billing', hsn: item.hsn || '998315', qty: 1, unit: item.unit || 'Month', rate: Number(form.itemRate.value) || 0, discount: 0, discountType: 'percent', taxRate: Number(form.itemTax.value) || 0 }]
          };
          if (existing) {
            const idx = BB.store.state.recurringInvoices.findIndex(x => x.id === existing.id);
            if (idx >= 0) BB.store.state.recurringInvoices[idx] = record;
            BB.ui.toast('Schedule updated', 'success');
          } else {
            BB.store.state.recurringInvoices.unshift(record);
            BB.store.log(`Created recurring schedule "${record.profileName}"`, '#143663');
            BB.ui.toast('Recurring schedule created!', 'success');
          }
          BB.store.save();
          close();
          BB.app.rerender();
        };
      }
    });
  }
};

/* ===================== POS BILLING & 80MM THERMAL RECEIPT ===================== */
BB.pages.pos = {
  cart: [],
  search: '',
  typeFilter: 'all',
  customerId: 'walkin',
  paymentMode: 'UPI',
  discountPct: 0,

  render(container) {
    const org = BB.store.state.settings.org;
    const items = BB.store.state.items.filter(it => {
      if (this.typeFilter !== 'all' && it.type !== this.typeFilter) return false;
      if (this.search) {
        const q = this.search.toLowerCase();
        return (it.name || '').toLowerCase().includes(q) || (it.sku || '').toLowerCase().includes(q) || (it.hsn || '').toLowerCase().includes(q);
      }
      return true;
    });

    const cust = this.customerId !== 'walkin' ? BB.store.getCustomer(this.customerId) : null;
    const calc = BB.utils.calcDocument({
      items: this.cart,
      placeOfSupply: cust ? cust.state : org.state,
      taxMode: org.taxMode || 'GST',
      discountType: 'percent',
      discountValue: Number(this.discountPct) || 0,
      roundOff: true
    }, org);

    container.innerHTML = `
      <div class="page-header" style="margin-bottom:14px;">
        <div class="page-title-group">
          <h1>POS Counter Billing</h1>
          <p class="page-subtitle">Fast barcode/touch billing with instant 80mm thermal GST receipt</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-sm" id="posBarcodesBtn">${BB.icons.barcode(14)} Print Barcodes</button>
          <button class="btn btn-sm btn-danger-outline" id="posClearCart">Clear Cart</button>
        </div>
      </div>

      <div class="pos-layout">
        <!-- Product Grid -->
        <div class="card" style="display:flex;flex-direction:column;min-height:540px;">
          <div class="table-toolbar" style="gap:8px;">
            <div class="table-search" style="flex:1;width:auto;">
              <span class="s-icon">${BB.icons.search(14)}</span>
              <input type="text" id="posSearch" placeholder="Scan barcode / enter SKU or search item (Enter adds)..." value="${BB.utils.esc(this.search)}" />
            </div>
            <div class="flex gap-8">
              ${[['all', 'All'], ['Goods', 'Goods'], ['Service', 'Services']].map(([k, l]) =>
                `<button class="btn btn-xs ${this.typeFilter === k ? 'btn-primary' : ''}" data-ptype="${k}">${l}</button>`
              ).join('')}
            </div>
          </div>
          <div class="pos-grid">
            ${items.map(it => {
              const outOfStock = it.type === 'Goods' && it.stock !== null && Number(it.stock) <= 0;
              return `<button class="pos-item-card ${outOfStock ? 'pos-oos' : ''}" data-add-itm="${it.id}">
                <div class="flex items-center justify-between gap-8" style="width:100%;">
                  <span class="badge ${it.type === 'Goods' ? 'badge-info' : 'badge-purple'}" style="font-size:10px;padding:2px 6px;">${it.sku || it.type}</span>
                  ${it.type === 'Goods' && it.stock !== null ? `<span class="fs-12 ${Number(it.stock) <= 5 ? 'text-danger fw-600' : 'text-muted'}">Qty: ${it.stock}</span>` : ''}
                </div>
                <div class="fw-600 fs-13" style="text-align:left;line-height:1.25;">${BB.utils.esc(it.name)}</div>
                <div class="flex items-center justify-between" style="width:100%;margin-top:auto;">
                  <span class="fw-700 text-primary tabular">${BB.utils.fmtMoney(it.rate)}</span>
                  <span class="fs-12 text-muted">+${it.taxRate}% GST</span>
                </div>
              </button>`;
            }).join('')}
          </div>
        </div>

        <!-- Cart & Checkout -->
        <div class="card pos-cart-card">
          <div class="card-header" style="padding:12px 16px;">
            <h3 class="card-title">Current Bill (${this.cart.reduce((s, l) => s + Number(l.qty), 0)} qty)</h3>
            <select class="form-control" id="posCustSel" style="width:170px;height:31px;font-size:12px;">
              <option value="walkin" ${this.customerId === 'walkin' ? 'selected' : ''}>Walk-in Customer</option>
              ${BB.store.state.customers.map(c => `<option value="${c.id}" ${this.customerId === c.id ? 'selected' : ''}>${BB.utils.esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="pos-cart-items">
            ${this.cart.length ? this.cart.map((l, idx) => `
              <div class="pos-cart-row">
                <div style="min-width:0;flex:1;">
                  <div class="fw-600 fs-12" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${BB.utils.esc(l.name)}</div>
                  <div class="fs-12 text-muted tabular">${BB.utils.fmtMoney(l.rate)} &bull; ${l.taxRate}% GST</div>
                </div>
                <div class="pos-qty-ctrl">
                  <button data-qdec="${idx}">−</button>
                  <span>${l.qty}</span>
                  <button data-qinc="${idx}">+</button>
                </div>
                <div class="num fw-600 fs-12" style="min-width:74px;">${BB.utils.fmtMoney(l.qty * l.rate)}</div>
                <button class="icon-btn" style="width:24px;height:24px;color:var(--danger);" data-qrm="${idx}">${BB.icons.x(13)}</button>
              </div>
            `).join('') : `<div class="empty-state" style="padding:40px 14px;"><p class="fs-12" style="margin:0;">Tap an item or scan barcode to add to bill</p></div>`}
          </div>
          <div class="pos-checkout">
            <div class="totals-row fs-12"><span>Sub Total</span><span class="num-val">${BB.utils.fmtMoney(calc.subTotal)}</span></div>
            <div class="totals-row fs-12">
              <span class="flex items-center gap-8">Discount % <input type="number" id="posDisc" min="0" max="100" step="0.5" value="${this.discountPct}" class="form-control num" style="width:60px;height:26px;font-size:12px;" /></span>
              <span class="num-val text-danger">−${BB.utils.fmtMoney(calc.docDiscount)}</span>
            </div>
            <div class="totals-row fs-12"><span>${calc.isInterState ? 'IGST' : 'CGST + SGST'}</span><span class="num-val">${BB.utils.fmtMoney(calc.totalTax)}</span></div>
            <div class="totals-row grand-total" style="font-size:18px;margin-top:4px;padding-top:8px;">
              <span>Payable</span>
              <span class="num-val">${BB.utils.fmtMoney(calc.total)}</span>
            </div>

            <div class="flex gap-8 mt-12">
              ${['UPI', 'Cash', 'Credit Card', 'Bank Transfer (NEFT/RTGS/IMPS)'].map(m =>
                `<button class="btn btn-xs ${this.paymentMode === m ? 'btn-primary' : ''}" style="flex:1;" data-pmode="${m}">${m.startsWith('Bank') ? 'Bank' : m.replace('Credit ', '')}</button>`
              ).join('')}
            </div>

            <div id="posCashBox" class="${this.paymentMode === 'Cash' ? '' : 'hidden'} mt-8 flex items-center justify-between gap-8 fs-12">
              <span>Cash Tendered: <input type="number" id="posTendered" value="${calc.total}" class="form-control num" style="width:92px;height:28px;display:inline-block;font-size:12px;" /></span>
              <span id="posChange" class="fw-700 text-success">Change: ₹0.00</span>
            </div>

            <button class="btn btn-success mt-12" id="posCompleteBtn" style="width:100%;height:42px;font-size:14px;" ${this.cart.length ? '' : 'disabled'}>
              ${BB.icons.printer(16)} Complete Sale &amp; 80mm Receipt
            </button>
          </div>
        </div>
      </div>
    `;

    const sInp = container.querySelector('#posSearch');
    sInp.oninput = e => {
      this.search = e.target.value;
      const pos = e.target.selectionStart;
      this.render(container);
      const n = container.querySelector('#posSearch');
      if (n) { n.focus(); n.setSelectionRange(pos, pos); }
    };
    sInp.onkeydown = e => {
      if (e.key === 'Enter' && this.search.trim()) {
        const q = this.search.trim().toLowerCase();
        const hit = BB.store.state.items.find(i => (i.sku || '').toLowerCase() === q) || items[0];
        if (hit) { this._addItem(hit); this.search = ''; this.render(container); }
      }
    };

    container.querySelector('#posBarcodesBtn').onclick = () => BB.pages.barcodes.open();
    container.querySelector('#posClearCart').onclick = () => { this.cart = []; this.discountPct = 0; this.render(container); };
    container.querySelector('#posCustSel').onchange = e => { this.customerId = e.target.value; this.render(container); };
    container.querySelector('#posDisc').oninput = e => { this.discountPct = Number(e.target.value) || 0; this.render(container); };

    container.querySelectorAll('[data-ptype]').forEach(b => b.onclick = () => { this.typeFilter = b.dataset.ptype; this.render(container); });
    container.querySelectorAll('[data-add-itm]').forEach(b => b.onclick = () => { this._addItem(BB.store.getItem(b.dataset.addItm)); this.render(container); });
    container.querySelectorAll('[data-qdec]').forEach(b => b.onclick = () => {
      const i = Number(b.dataset.qdec);
      if (this.cart[i].qty > 1) this.cart[i].qty--;
      else this.cart.splice(i, 1);
      this.render(container);
    });
    container.querySelectorAll('[data-qinc]').forEach(b => b.onclick = () => { this.cart[Number(b.dataset.qinc)].qty++; this.render(container); });
    container.querySelectorAll('[data-qrm]').forEach(b => b.onclick = () => { this.cart.splice(Number(b.dataset.qrm), 1); this.render(container); });
    container.querySelectorAll('[data-pmode]').forEach(b => b.onclick = () => { this.paymentMode = b.dataset.pmode; this.render(container); });

    const tend = container.querySelector('#posTendered');
    if (tend) {
      tend.oninput = () => {
        const diff = Math.max(0, (Number(tend.value) || 0) - calc.total);
        container.querySelector('#posChange').textContent = 'Change: ' + BB.utils.fmtMoney(diff);
      };
    }

    container.querySelector('#posCompleteBtn').onclick = () => this._completeSale(calc, cust);
  },

  _addItem(it) {
    if (!it) return;
    const existing = this.cart.find(l => l.itemId === it.id);
    if (existing) existing.qty++;
    else this.cart.push({
      itemId: it.id, name: it.name, desc: '', hsn: it.hsn || '', qty: 1,
      unit: it.unit || 'Pcs', rate: Number(it.rate) || 0, discount: 0, discountType: 'percent', taxRate: Number(it.taxRate) || 0
    });
  },

  _completeSale(calc, cust) {
    if (!this.cart.length) return;
    const org = BB.store.state.settings.org;
    let custId = this.customerId;
    if (custId === 'walkin') {
      let walk = BB.store.state.customers.find(c => c.name === 'Walk-in Customer');
      if (!walk) {
        walk = { id: BB.utils.uid('cust'), name: 'Walk-in Customer', company: 'Cash / Retail Counter', email: '', phone: '', gstin: '', state: org.state || 'Maharashtra', address: '', paymentTerms: 0, creditLimit: '' };
        BB.store.state.customers.push(walk);
      }
      custId = walk.id;
    }

    const invNum = BB.store.nextNumber('invoice');
    BB.store.consumeNumber('invoice');
    const inv = {
      id: BB.utils.uid('inv'),
      number: invNum,
      customerId: custId,
      date: BB.utils.today(),
      dueDate: BB.utils.today(),
      placeOfSupply: cust ? cust.state : org.state,
      taxMode: org.taxMode || 'GST',
      status: 'paid',
      reference: 'POS Counter Sale',
      items: JSON.parse(JSON.stringify(this.cart)),
      discountType: 'percent',
      discountValue: Number(this.discountPct) || 0,
      shipping: 0, adjustment: 0, roundOff: true,
      notes: 'POS Counter Receipt — Paid via ' + this.paymentMode,
      terms: org.defaultTerms,
      amountPaid: calc.total
    };
    BB.store.state.invoices.unshift(inv);

    // Record Payment
    const payNum = BB.store.nextNumber('payment');
    BB.store.consumeNumber('payment');
    BB.store.state.paymentsReceived.unshift({
      id: BB.utils.uid('pay'), number: payNum, customerId: custId, invoiceId: inv.id,
      date: BB.utils.today(), amount: calc.total, mode: this.paymentMode,
      accountId: BB.store.state.bankAccounts[0]?.id || '', reference: 'POS-' + invNum, notes: 'POS sale payment'
    });

    // Deduct stock + log movement
    this.cart.forEach(l => {
      const it = BB.store.getItem(l.itemId);
      if (it && it.type === 'Goods' && it.stock !== null && it.stock !== undefined) {
        it.stock = Math.max(0, Number(it.stock) - Number(l.qty));
        BB.pages.stock.log(it.id, it.name, -Number(l.qty), 'POS Sale', invNum);
      }
    });

    BB.store.log(`POS Sale ${inv.number} (${BB.utils.fmtMoney(calc.total)} via ${this.paymentMode})`, '#059669');
    BB.store.save();

    this.cart = [];
    this.discountPct = 0;
    BB.ui.toast(`POS Sale ${inv.number} completed!`, 'success');
    this.openThermalReceipt(inv);
    this.render(document.getElementById('pageContent'));
  },

  openThermalReceipt(inv) {
    const org = BB.store.state.settings.org;
    const calc = BB.utils.calcDocument(inv, org);
    const cust = BB.store.getCustomer(inv.customerId);
    const qrHtml = (org.upiId && BB.qr)
      ? `<div style="text-align:center;margin:10px 0;">${BB.qr.svg(BB.qr.upiLink(org.upiId, org.name, calc.total, inv.number), 92)}<div style="font-size:9px;margin-top:2px;">${BB.utils.esc(org.upiId)}</div></div>`
      : '';
    const html = `
      <div class="thermal-receipt">
        <div style="text-align:center;">
          ${org.logoDataUrl ? `<img src="${org.logoDataUrl}" style="max-height:36px;max-width:180px;object-fit:contain;margin:0 auto 4px;display:block;" />` : ''}
          <div style="font-size:14px;font-weight:800;">${BB.utils.esc(org.name)}</div>
          <div style="font-size:10px;white-space:pre-line;">${BB.utils.esc(org.address || '')}</div>
          ${org.gstin ? `<div style="font-size:10px;">GSTIN: ${BB.utils.esc(org.gstin)}</div>` : ''}
          ${org.phone ? `<div style="font-size:10px;">Ph: ${BB.utils.esc(org.phone)}</div>` : ''}
        </div>
        <div class="tr-dash"></div>
        <div style="display:flex;justify-content:space-between;font-size:10.5px;">
          <span><strong>Bill:</strong> ${BB.utils.esc(inv.number)}</span>
          <span>${BB.utils.fmtDate(inv.date)}</span>
        </div>
        <div style="font-size:10.5px;"><strong>Cust:</strong> ${BB.utils.esc(cust ? cust.name : 'Walk-in')}</div>
        <div class="tr-dash"></div>
        <table style="width:100%;font-size:10.5px;border-collapse:collapse;">
          <thead><tr><th style="text-align:left;">Item</th><th style="text-align:right;">Qty</th><th style="text-align:right;">Amt</th></tr></thead>
          <tbody>
            ${calc.items.map(l => `<tr>
              <td style="padding:2px 0;">${BB.utils.esc(l.name)}<div style="font-size:9px;color:#475569;">${BB.utils.fmtMoney(l.rate)} (${l.taxRate}%)</div></td>
              <td style="text-align:right;vertical-align:top;">${l.qty}</td>
              <td style="text-align:right;vertical-align:top;">${BB.utils.fmtMoney(l.lineTotal)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
        <div class="tr-dash"></div>
        <div class="tr-row"><span>Sub Total</span><span>${BB.utils.fmtMoney(calc.subTotal)}</span></div>
        ${calc.docDiscount > 0 ? `<div class="tr-row"><span>Discount</span><span>−${BB.utils.fmtMoney(calc.docDiscount)}</span></div>` : ''}
        ${calc.isInterState
          ? `<div class="tr-row"><span>IGST</span><span>${BB.utils.fmtMoney(calc.igst)}</span></div>`
          : `<div class="tr-row"><span>CGST</span><span>${BB.utils.fmtMoney(calc.cgst)}</span></div>
             <div class="tr-row"><span>SGST</span><span>${BB.utils.fmtMoney(calc.sgst)}</span></div>`}
        <div class="tr-row" style="font-size:14px;font-weight:800;margin-top:4px;border-top:1px solid #000;padding-top:4px;"><span>TOTAL</span><span>${BB.utils.fmtMoney(calc.total)}</span></div>
        <div style="font-size:10px;text-align:center;margin-top:6px;"><strong>PAID</strong> • Thank you for visiting!</div>
        ${qrHtml}
      </div>
    `;
    BB.print._showOverlay(`80mm Receipt — ${inv.number}`, html, false);
  }
};

/* ===================== BARCODE LABEL PRINTER ===================== */
BB.pages.barcodes = {
  open(singleItemId) {
    const goods = BB.store.state.items.filter(i => i.sku || i.type === 'Goods');
    const items = goods.length ? goods : BB.store.state.items;
    const qtyMap = {};
    items.forEach(it => {
      qtyMap[it.id] = singleItemId ? (it.id === singleItemId ? 6 : 0) : (it.id === items[0]?.id ? 4 : 0);
    });
    let showPrice = true, showCompany = true, cols = 3;

    const renderPreview = (el) => {
      const org = BB.store.state.settings.org;
      const labels = [];
      items.forEach(it => {
        const cnt = Number(qtyMap[it.id]) || 0;
        const code = it.sku || it.hsn || it.id.slice(-8).toUpperCase();
        for (let k = 0; k < cnt; k++) labels.push({ it, code });
      });

      el.querySelector('#bcPreview').innerHTML = labels.length
        ? `<div class="bc-sheet" style="grid-template-columns:repeat(${cols}, 1fr);">
            ${labels.map(({ it, code }) => `
              <div class="bc-label">
                ${showCompany ? `<div class="bc-org">${BB.utils.esc(org.name)}</div>` : ''}
                <div class="bc-name">${BB.utils.esc(it.name)}</div>
                ${BB.barcode.svg(code, { height: 34, moduleWidth: 1.3 })}
                ${showPrice ? `<div class="bc-price">MRP: ${BB.utils.fmtMoney(it.rate)} <span style="font-weight:400;font-size:9px;">(+${it.taxRate}% GST)</span></div>` : ''}
              </div>
            `).join('')}
          </div>`
        : `<div class="empty-state" style="padding:30px;"><p class="fs-12">Set label quantity &gt; 0 for at least one item.</p></div>`;
    };

    BB.ui.openModal({
      title: 'Barcode Label Printer (Code 128B)',
      size: 'xl',
      body: `
        <div class="grid-2" style="align-items:start;">
          <div>
            <div class="flex items-center gap-12 flex-wrap mb-12 fs-12">
              <label class="flex items-center gap-8" style="cursor:pointer;"><input type="checkbox" id="bcShowOrg" checked /> Company Name</label>
              <label class="flex items-center gap-8" style="cursor:pointer;"><input type="checkbox" id="bcShowPrice" checked /> Price</label>
              <label class="flex items-center gap-8">Per Row:
                <select id="bcCols" class="form-control" style="width:68px;height:28px;font-size:12px;">
                  <option value="2">2</option>
                  <option value="3" selected>3</option>
                  <option value="4">4</option>
                </select>
              </label>
            </div>
            <div class="table-wrap" style="max-height:360px;overflow-y:auto;border:1px solid var(--border);border-radius:8px;">
              <table class="data-table">
                <thead><tr><th>Item / SKU</th><th class="num" style="width:90px;">Labels</th></tr></thead>
                <tbody>
                  ${items.map(it => `<tr>
                    <td>
                      <div class="fw-600 fs-12">${BB.utils.esc(it.name)}</div>
                      <div class="fs-12 text-muted">${BB.utils.esc(it.sku || it.hsn || 'Auto-code')} &bull; ${BB.utils.fmtMoney(it.rate)}</div>
                    </td>
                    <td class="num"><input type="number" min="0" max="60" class="form-control num" data-bc-q="${it.id}" value="${qtyMap[it.id] || 0}" style="width:68px;height:30px;font-size:12px;" /></td>
                  </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
          <div style="border:1px solid var(--border);border-radius:10px;background:#f8fafc;padding:14px;max-height:420px;overflow-y:auto;" id="bcPreview"></div>
        </div>
      `,
      footer: `<button class="btn" id="bcCancel">Close</button><button class="btn btn-primary" id="bcPrint">${BB.icons.printer(14)} Print Label Sheet</button>`,
      onMount: (el, close) => {
        renderPreview(el);
        el.querySelector('#bcCancel').onclick = close;
        el.querySelector('#bcShowOrg').onchange = e => { showCompany = e.target.checked; renderPreview(el); };
        el.querySelector('#bcShowPrice').onchange = e => { showPrice = e.target.checked; renderPreview(el); };
        el.querySelector('#bcCols').onchange = e => { cols = Number(e.target.value) || 3; renderPreview(el); };
        el.querySelectorAll('[data-bc-q]').forEach(inp => {
          inp.oninput = () => { qtyMap[inp.dataset.bcQ] = Number(inp.value) || 0; renderPreview(el); };
        });
        el.querySelector('#bcPrint').onclick = () => {
          const html = el.querySelector('#bcPreview').innerHTML;
          close();
          BB.print._showOverlay('Barcode Label Sheet', `<div class="inv-sheet" style="padding:10mm;">${html}</div>`, false);
        };
      }
    });
  }
};

/* ===================== STOCK ADJUSTMENT & MOVEMENT LOG ===================== */
BB.pages.stock = {
  log(itemId, itemName, delta, reason, ref) {
    if (!Array.isArray(BB.store.state.stockMovements)) BB.store.state.stockMovements = [];
    BB.store.state.stockMovements.unshift({
      id: BB.utils.uid('stk'),
      date: BB.utils.today(),
      itemId,
      itemName,
      delta: Number(delta) || 0,
      reason,
      ref: ref || ''
    });
    if (BB.store.state.stockMovements.length > 200) BB.store.state.stockMovements.length = 200;
  },

  lowStockItems() {
    return BB.store.state.items.filter(it => {
      if (it.type !== 'Goods' || it.stock === null || it.stock === undefined || it.stock === '') return false;
      const limit = Number(it.reorderLevel) || 5;
      return Number(it.stock) <= limit;
    });
  },

  openAdjustModal(itemId) {
    const it = BB.store.getItem(itemId);
    if (!it) return;
    BB.ui.openModal({
      title: `Adjust Stock — ${it.name}`,
      size: 'sm',
      body: `
        <form id="stkForm" class="form-grid">
          <div class="form-group full">
            <div class="fs-13 text-muted">Current Stock: <strong style="color:var(--text);">${it.stock !== null ? it.stock : 0} ${BB.utils.esc(it.unit || 'Pcs')}</strong></div>
          </div>
          <div class="form-group">
            <label class="form-label">Adjustment Type</label>
            <select class="form-control" name="mode">
              <option value="add">Stock IN (+ Add)</option>
              <option value="sub">Stock OUT (− Remove)</option>
              <option value="set">Set Exact Quantity</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Quantity</label>
            <input class="form-control num" type="number" step="1" min="0" name="qty" required value="1" />
          </div>
          <div class="form-group full">
            <label class="form-label">Reason / Reference</label>
            <input class="form-control" name="reason" placeholder="e.g. Opening count / Damaged / Site return" />
          </div>
        </form>
      `,
      footer: `<button class="btn" id="stCancel">Cancel</button><button class="btn btn-primary" id="stSave">Update Stock</button>`,
      onMount: (el, close) => {
        el.querySelector('#stCancel').onclick = close;
        const form = el.querySelector('#stkForm');
        el.querySelector('#stSave').onclick = () => {
          if (!form.reportValidity()) return;
          const prev = Number(it.stock) || 0;
          const q = Number(form.qty.value) || 0;
          const next = form.mode.value === 'add' ? prev + q : form.mode.value === 'sub' ? Math.max(0, prev - q) : q;
          it.stock = next;
          this.log(it.id, it.name, next - prev, form.reason.value.trim() || 'Manual Adjustment', '');
          BB.store.save();
          BB.ui.toast(`Stock updated to ${next}`, 'success');
          close();
          BB.app.rerender();
        };
      }
    });
  },

  openLogModal() {
    const logs = BB.store.state.stockMovements || [];
    BB.ui.openModal({
      title: 'Inventory Stock Movement Log',
      size: 'lg',
      body: logs.length ? `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Date</th><th>Item</th><th>Reason</th><th>Ref #</th><th class="num">Change</th></tr></thead>
            <tbody>
              ${logs.map(l => `<tr>
                <td class="text-muted">${BB.utils.fmtDate(l.date)}</td>
                <td class="fw-600">${BB.utils.esc(l.itemName)}</td>
                <td>${BB.utils.esc(l.reason)}</td>
                <td class="text-muted fs-12">${BB.utils.esc(l.ref || '—')}</td>
                <td class="num fw-700 ${l.delta >= 0 ? 'text-success' : 'text-danger'}">${l.delta >= 0 ? '+' : ''}${l.delta}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      ` : BB.ui.emptyState(BB.icons.box(24), 'No stock movements yet', 'Stock-IN from Vendor Bills, Stock-OUT from Invoices/POS, and adjustments appear here.'),
      footer: `<button class="btn btn-primary btn-sm" id="slClose">Close</button>`,
      onMount: (el, close) => { el.querySelector('#slClose').onclick = close; }
    });
  }
};
