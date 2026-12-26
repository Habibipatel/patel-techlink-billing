/* BillBooks — Purchases Module: Vendors, Expenses, Bills, Payments Made */
window.BB = window.BB || {};
BB.pages = BB.pages || {};

BB.pages.purchases = {
  billTab: 'all',
  expCatFilter: 'all',

  /* ===================== VENDORS ===================== */
  renderVendors(container) {
    const vendors = BB.store.state.vendors;
    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Vendors</h1>
          <p class="page-subtitle">Manage suppliers, GSTIN &amp; unpaid bill payables</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" id="newVendBtn">${BB.icons.plus(14)} New Vendor</button>
        </div>
      </div>

      <div class="card">
        <div class="table-wrap">
          ${vendors.length ? `
            <table class="data-table">
              <thead>
                <tr><th>Name / Company</th><th>State</th><th>GSTIN</th><th>Contact</th><th class="num">Payables</th><th class="text-right">Actions</th></tr>
              </thead>
              <tbody>
                ${vendors.map(v => {
                  const bal = BB.store.vendorBalance(v.id);
                  return `<tr>
                    <td>
                      <div class="fw-600">${BB.utils.esc(v.name)}</div>
                      <div class="fs-12 text-muted">${BB.utils.esc(v.company || '')}</div>
                    </td>
                    <td>${BB.utils.esc(v.state || '—')}</td>
                    <td class="tabular fs-12">${BB.utils.esc(v.gstin || '—')}</td>
                    <td>
                      <div class="fs-12">${BB.utils.esc(v.email || '—')}</div>
                      <div class="fs-12 text-muted">${BB.utils.esc(v.phone || '')}</div>
                    </td>
                    <td class="num fw-600 ${bal > 0 ? 'text-warning' : 'text-muted'}">${BB.utils.esc(BB.utils.fmtMoney(bal))}</td>
                    <td class="text-right">
                      <div class="row-actions">
                        <button class="btn btn-xs" data-vstmt="${v.id}">Statement</button>
                        <button class="btn btn-xs" data-bill-v="${v.id}">+ Bill</button>
                        <button class="icon-btn" title="Edit" data-edit-v="${v.id}">${BB.icons.edit(15)}</button>
                        <button class="icon-btn" title="Delete" data-del-v="${v.id}" style="color:var(--danger);">${BB.icons.trash(15)}</button>
                      </div>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.truck(24), 'No vendors yet', 'Add suppliers to track bills and expenses.')}
        </div>
      </div>
    `;

    container.querySelector('#newVendBtn').onclick = () => this.openVendorModal();
    container.querySelectorAll('[data-vstmt]').forEach(b => b.onclick = () => BB.print.openVendorStatement(b.dataset.vstmt));
    container.querySelectorAll('[data-bill-v]').forEach(b => b.onclick = () => this.openBillEditor({ vendorId: b.dataset.billV }));
    container.querySelectorAll('[data-edit-v]').forEach(b => b.onclick = () => this.openVendorModal(BB.store.getVendor(b.dataset.editV)));
    container.querySelectorAll('[data-del-v]').forEach(b => b.onclick = () => {
      const v = BB.store.getVendor(b.dataset.delV);
      BB.ui.confirm('Delete Vendor', `Delete "${v.name}"?`, () => {
        BB.store.state.vendors = BB.store.state.vendors.filter(x => x.id !== v.id);
        BB.store.save();
        BB.ui.toast('Vendor deleted', 'success');
        this.renderVendors(container);
      }, { danger: true, okText: 'Delete' });
    });
  },

  openVendorModal(existing) {
    const orgState = BB.store.state.settings.org.state || 'Maharashtra';
    const v = existing || { name: '', company: '', email: '', phone: '', gstin: '', state: orgState, address: '' };
    BB.ui.openModal({
      title: existing ? 'Edit Vendor' : 'New Vendor',
      size: 'lg',
      body: `
        <form id="vendForm" class="form-grid">
          <div class="form-group">
            <label class="form-label">Display Name <span class="req">*</span></label>
            <input class="form-control" name="name" required value="${BB.utils.esc(v.name)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Company Name</label>
            <input class="form-control" name="company" value="${BB.utils.esc(v.company || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">Email</label>
            <input class="form-control" type="email" name="email" value="${BB.utils.esc(v.email || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">Phone</label>
            <input class="form-control" name="phone" value="${BB.utils.esc(v.phone || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">GSTIN / Tax ID</label>
            <div class="flex gap-8">
              <input class="form-control" name="gstin" value="${BB.utils.esc(v.gstin || '')}" placeholder="e.g. 27AABCT7766N1Z3" style="text-transform:uppercase;flex:1;" />
              <button type="button" class="btn btn-sm" id="vFetchGstBtn" style="height:37px;">Fetch</button>
            </div>
            <div class="form-hint" id="vGstHint"></div>
          </div>
          <div class="form-group">
            <label class="form-label">State</label>
            <select class="form-control" name="state">
              ${BB.INDIAN_STATES.map(st => `<option value="${BB.utils.esc(st)}" ${v.state === st ? 'selected' : ''}>${BB.utils.esc(st)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">Address</label>
            <textarea class="form-control" name="address">${BB.utils.esc(v.address || '')}</textarea>
          </div>
        </form>
      `,
      footer: `<button class="btn" id="vCancel">Cancel</button><button class="btn btn-primary" id="vSave">${existing ? 'Save Changes' : 'Create Vendor'}</button>`,
      onMount: (el, close) => {
        el.querySelector('#vCancel').onclick = close;
        const form = el.querySelector('#vendForm');
        el.querySelector('#vFetchGstBtn').onclick = async () => {
          const hint = el.querySelector('#vGstHint');
          hint.innerHTML = 'Checking GSTIN...';
          const res = await BB.gst.fetchGSTIN(form.gstin.value);
          if (!res.ok) {
            hint.innerHTML = `<span class="text-danger">${BB.utils.esc(res.error)}</span>`;
            return;
          }
          if (res.state) form.state.value = res.state;
          if (res.tradeName && !form.name.value.trim()) form.name.value = res.tradeName;
          if (res.legalName && !form.company.value.trim()) form.company.value = res.legalName;
          if (res.address && !form.address.value.trim()) form.address.value = res.address;
          hint.innerHTML = `<span class="text-success fw-600">${res.source === 'live' ? 'Live verified:' : 'Decoded:'}</span> ${BB.utils.esc(res.state)} (${res.stateCode}) • PAN: ${BB.utils.esc(res.pan)}`;
          BB.ui.toast(res.source === 'live' ? 'Vendor details fetched from GST!' : 'State & PAN auto-filled from GSTIN!', 'success');
        };
        el.querySelector('#vSave').onclick = () => {
          if (!form.reportValidity()) return;
          const record = {
            id: existing ? existing.id : BB.utils.uid('vend'),
            name: form.name.value.trim(),
            company: form.company.value.trim(),
            email: form.email.value.trim(),
            phone: form.phone.value.trim(),
            gstin: form.gstin.value.trim().toUpperCase(),
            state: form.state.value,
            address: form.address.value.trim()
          };
          if (existing) {
            const idx = BB.store.state.vendors.findIndex(x => x.id === existing.id);
            if (idx >= 0) BB.store.state.vendors[idx] = record;
            BB.ui.toast('Vendor updated', 'success');
          } else {
            BB.store.state.vendors.unshift(record);
            BB.ui.toast('Vendor created', 'success');
          }
          BB.store.save();
          close();
          BB.app.rerender();
        };
      }
    });
  },

  /* ===================== EXPENSES ===================== */
  renderExpenses(container) {
    const all = [...BB.store.state.expenses].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const filtered = all.filter(e => this.expCatFilter === 'all' || e.category === this.expCatFilter);
    const total = BB.utils.round2(filtered.reduce((s, e) => s + BB.store.expenseTotal(e), 0));
    const usedCats = [...new Set(all.map(e => e.category))];

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Expenses</h1>
          <p class="page-subtitle">Track daily business costs, categories &amp; input GST</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-sm" id="exportExpCsv">${BB.icons.download(14)} Export CSV</button>
          <button class="btn btn-primary btn-sm" id="newExpBtn">${BB.icons.plus(14)} Record Expense</button>
        </div>
      </div>

      <div class="card">
        <div class="table-toolbar">
          <div class="flex items-center gap-8">
            <label class="fs-12 text-muted fw-600">Category:</label>
            <select class="form-control" id="expCatSel" style="width:220px;height:32px;font-size:12.5px;">
              <option value="all">All Categories</option>
              ${usedCats.map(c => `<option value="${BB.utils.esc(c)}" ${this.expCatFilter === c ? 'selected' : ''}>${BB.utils.esc(c)}</option>`).join('')}
            </select>
          </div>
          <div class="fs-13 fw-700 text-danger tabular">Total: ${BB.utils.esc(BB.utils.fmtMoney(total))}</div>
        </div>
        <div class="table-wrap">
          ${filtered.length ? `
            <table class="data-table">
              <thead>
                <tr><th>Date</th><th>Category</th><th>Vendor</th><th>Payment Mode</th><th>Reference</th><th class="num">Amount</th><th class="num">Tax</th><th class="num">Total</th><th class="text-right">Actions</th></tr>
              </thead>
              <tbody>
                ${filtered.map(e => {
                  const v = BB.store.getVendor(e.vendorId);
                  const tax = BB.utils.round2((Number(e.amount) || 0) * ((Number(e.taxRate) || 0) / 100));
                  return `<tr>
                    <td class="text-muted">${BB.utils.fmtDate(e.date)}</td>
                    <td>
                      <div class="fw-600">${BB.utils.esc(e.category)}</div>
                      ${e.notes ? `<div class="fs-12 text-muted">${BB.utils.esc(e.notes)}</div>` : ''}
                    </td>
                    <td>${BB.utils.esc(v ? v.name : '—')}</td>
                    <td class="fs-12">${BB.utils.esc(e.mode)}</td>
                    <td class="fs-12 text-muted">${BB.utils.esc(e.reference || '—')}</td>
                    <td class="num">${BB.utils.esc(BB.utils.fmtMoney(e.amount))}</td>
                    <td class="num text-muted">${BB.utils.esc(BB.utils.fmtMoney(tax))} (${e.taxRate || 0}%)</td>
                    <td class="num fw-600">${BB.utils.esc(BB.utils.fmtMoney(BB.store.expenseTotal(e)))}</td>
                    <td class="text-right">
                      <div class="row-actions">
                        <button class="icon-btn" title="Edit" data-edit-ex="${e.id}">${BB.icons.edit(15)}</button>
                        <button class="icon-btn" title="Delete" data-del-ex="${e.id}" style="color:var(--danger);">${BB.icons.trash(15)}</button>
                      </div>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.receipt(24), 'No expenses recorded', 'Record rent, utilities, software, and other operating costs.')}
        </div>
      </div>
    `;

    container.querySelector('#newExpBtn').onclick = () => this.openExpenseModal();
    container.querySelector('#expCatSel').onchange = e => { this.expCatFilter = e.target.value; this.renderExpenses(container); };
    container.querySelector('#exportExpCsv').onclick = () => {
      BB.utils.exportCSV('billbooks-expenses.csv',
        ['Date', 'Category', 'Vendor', 'Amount', 'Tax %', 'Total', 'Mode', 'Reference', 'Notes'],
        all.map(e => {
          const v = BB.store.getVendor(e.vendorId);
          return [e.date, e.category, v ? v.name : '', e.amount, e.taxRate || 0, BB.store.expenseTotal(e), e.mode, e.reference, e.notes];
        })
      );
      BB.ui.toast('Expenses exported to CSV', 'success');
    };
    container.querySelectorAll('[data-edit-ex]').forEach(b => b.onclick = () => {
      const ex = BB.store.state.expenses.find(x => x.id === b.dataset.editEx);
      this.openExpenseModal(ex);
    });
    container.querySelectorAll('[data-del-ex]').forEach(b => b.onclick = () => {
      BB.ui.confirm('Delete Expense', 'Delete this expense entry?', () => {
        BB.store.state.expenses = BB.store.state.expenses.filter(x => x.id !== b.dataset.delEx);
        BB.store.save();
        BB.ui.toast('Expense deleted', 'success');
        this.renderExpenses(container);
      }, { danger: true, okText: 'Delete' });
    });
  },

  openExpenseModal(existing) {
    const ex = existing || { date: BB.utils.today(), category: BB.EXPENSE_CATEGORIES[0], vendorId: '', amount: '', taxRate: 0, mode: BB.PAYMENT_MODES[0], accountId: BB.store.state.bankAccounts[0]?.id || '', reference: '', notes: '' };
    const rates = BB.store.state.settings.taxRates || [0, 5, 12, 18, 28];

    BB.ui.openModal({
      title: existing ? 'Edit Expense' : 'Record Expense',
      size: 'md',
      body: `
        <form id="expForm" class="form-grid">
          <div class="form-group">
            <label class="form-label">Date <span class="req">*</span></label>
            <input class="form-control" type="date" name="date" required value="${BB.utils.esc(ex.date)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Category <span class="req">*</span></label>
            <select class="form-control" name="category">
              ${BB.EXPENSE_CATEGORIES.map(c => `<option value="${BB.utils.esc(c)}" ${ex.category === c ? 'selected' : ''}>${BB.utils.esc(c)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Amount (excl. tax) <span class="req">*</span></label>
            <input class="form-control num" type="number" step="0.01" min="0.01" name="amount" required value="${BB.utils.esc(ex.amount)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Tax Rate (%)</label>
            <select class="form-control" name="taxRate">
              ${rates.map(r => `<option value="${r}" ${Number(ex.taxRate) === Number(r) ? 'selected' : ''}>${r}%</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Vendor (Optional)</label>
            <select class="form-control" name="vendorId">
              <option value="">— None —</option>
              ${BB.store.state.vendors.map(v => `<option value="${v.id}" ${ex.vendorId === v.id ? 'selected' : ''}>${BB.utils.esc(v.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Paid Through Account</label>
            <select class="form-control" name="accountId">
              ${BB.store.state.bankAccounts.map(a => `<option value="${a.id}" ${ex.accountId === a.id ? 'selected' : ''}>${BB.utils.esc(a.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Payment Mode</label>
            <select class="form-control" name="mode">
              ${BB.PAYMENT_MODES.map(m => `<option value="${BB.utils.esc(m)}" ${ex.mode === m ? 'selected' : ''}>${BB.utils.esc(m)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Reference #</label>
            <input class="form-control" name="reference" value="${BB.utils.esc(ex.reference || '')}" />
          </div>
          <div class="form-group full">
            <label class="form-label">Notes</label>
            <textarea class="form-control" name="notes" rows="2">${BB.utils.esc(ex.notes || '')}</textarea>
          </div>
        </form>
      `,
      footer: `<button class="btn" id="eCancel">Cancel</button><button class="btn btn-primary" id="eSave">${existing ? 'Save Changes' : 'Save Expense'}</button>`,
      onMount: (el, close) => {
        el.querySelector('#eCancel').onclick = close;
        const form = el.querySelector('#expForm');
        el.querySelector('#eSave').onclick = () => {
          if (!form.reportValidity()) return;
          const record = {
            id: existing ? existing.id : BB.utils.uid('exp'),
            date: form.date.value,
            category: form.category.value,
            amount: Number(form.amount.value) || 0,
            taxRate: Number(form.taxRate.value) || 0,
            vendorId: form.vendorId.value,
            accountId: form.accountId.value,
            mode: form.mode.value,
            reference: form.reference.value.trim(),
            notes: form.notes.value.trim()
          };
          if (existing) {
            const idx = BB.store.state.expenses.findIndex(x => x.id === existing.id);
            if (idx >= 0) BB.store.state.expenses[idx] = record;
            BB.ui.toast('Expense updated', 'success');
          } else {
            BB.store.state.expenses.unshift(record);
            BB.store.log(`Recorded expense: ${record.category} (${BB.utils.fmtMoney(BB.store.expenseTotal(record))})`, '#f59e0b');
            BB.ui.toast('Expense recorded', 'success');
          }
          BB.store.save();
          close();
          BB.app.rerender();
        };
      }
    });
  },

  /* ===================== BILLS ===================== */
  renderBills(container) {
    const all = BB.store.state.bills.map(bill => ({ bill, info: BB.store.billInfo(bill), vend: BB.store.getVendor(bill.vendorId) }));
    const filtered = all.filter(x => this.billTab === 'all' || x.info.status === this.billTab);

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Bills</h1>
          <p class="page-subtitle">Vendor purchase bills &amp; accounts payable tracking</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" id="newBillBtn">${BB.icons.plus(14)} New Bill</button>
        </div>
      </div>

      <div class="card">
        <div class="tabs">
          ${[['all', 'All'], ['open', 'Open'], ['partial', 'Partial'], ['paid', 'Paid'], ['overdue', 'Overdue']].map(([k, lbl]) => {
            const cnt = k === 'all' ? all.length : all.filter(x => x.info.status === k).length;
            return `<button class="tab-btn ${this.billTab === k ? 'active' : ''}" data-btab="${k}">${lbl} <span class="tab-count">${cnt}</span></button>`;
          }).join('')}
        </div>
        <div class="table-wrap">
          ${filtered.length ? `
            <table class="data-table">
              <thead>
                <tr><th>Date</th><th>Bill #</th><th>Vendor</th><th>Due Date</th><th>Status</th><th class="num">Total</th><th class="num">Balance Due</th><th class="text-right">Actions</th></tr>
              </thead>
              <tbody>
                ${filtered.map(({ bill, info, vend }) => `
                  <tr>
                    <td class="text-muted">${BB.utils.fmtDate(bill.date)}</td>
                    <td class="fw-600 text-primary">${BB.utils.esc(bill.number)}</td>
                    <td>${BB.utils.esc(vend ? vend.name : '—')}</td>
                    <td class="text-muted">${BB.utils.fmtDate(bill.dueDate)}</td>
                    <td>${BB.ui.badge(info.status)}</td>
                    <td class="num fw-600">${BB.utils.esc(BB.utils.fmtMoney(info.total))}</td>
                    <td class="num fw-600 ${info.balance > 0 ? 'text-danger' : 'text-muted'}">${BB.utils.esc(BB.utils.fmtMoney(info.balance))}</td>
                    <td class="text-right">
                      <div class="row-actions">
                        ${info.balance > 0 ? `<button class="btn btn-xs btn-success" data-pay-bill="${bill.id}">Pay Bill</button>` : ''}
                        <button class="icon-btn" title="Print / PDF" data-print-b="${bill.id}">${BB.icons.printer(15)}</button>
                        <button class="icon-btn" title="Edit" data-edit-b="${bill.id}">${BB.icons.edit(15)}</button>
                        <button class="icon-btn" title="Delete" data-del-b="${bill.id}" style="color:var(--danger);">${BB.icons.trash(15)}</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.shoppingBag(24), 'No bills yet', 'Record supplier bills to track payables accurately.')}
        </div>
      </div>
    `;

    container.querySelector('#newBillBtn').onclick = () => this.openBillEditor();
    container.querySelectorAll('[data-btab]').forEach(b => b.onclick = () => { this.billTab = b.dataset.btab; this.renderBills(container); });
    container.querySelectorAll('[data-pay-bill]').forEach(b => b.onclick = () => this.openPayBillModal(b.dataset.payBill));
    container.querySelectorAll('[data-print-b]').forEach(b => b.onclick = () => BB.print.openDocument('bill', b.dataset.printB));
    container.querySelectorAll('[data-edit-b]').forEach(b => b.onclick = () => this.openBillEditor({ id: b.dataset.editB }));
    container.querySelectorAll('[data-del-b]').forEach(b => b.onclick = () => {
      const bObj = BB.store.getBill(b.dataset.delB);
      BB.ui.confirm('Delete Bill', `Delete bill ${bObj.number}?`, () => {
        BB.store.state.bills = BB.store.state.bills.filter(x => x.id !== bObj.id);
        BB.store.state.paymentsMade = BB.store.state.paymentsMade.filter(p => p.billId !== bObj.id);
        BB.store.save();
        BB.ui.toast('Bill deleted', 'success');
        this.renderBills(container);
      }, { danger: true, okText: 'Delete' });
    });
  },

  openBillEditor(opts) {
    opts = opts || {};
    const org = BB.store.state.settings.org;
    const existing = opts.id ? BB.store.getBill(opts.id) : null;
    const doc = existing ? JSON.parse(JSON.stringify(existing)) : {
      number: BB.store.nextNumber('bill'),
      vendorId: opts.vendorId || (BB.store.state.vendors[0] ? BB.store.state.vendors[0].id : ''),
      date: BB.utils.today(),
      dueDate: BB.utils.addDays(BB.utils.today(), 30),
      placeOfSupply: org.state || 'Maharashtra',
      taxMode: org.taxMode || 'GST',
      status: 'open',
      reference: '',
      items: [{ itemId: '', name: '', desc: '', hsn: '', qty: 1, unit: 'Pcs', rate: 0, discount: 0, discountType: 'percent', taxRate: 18 }],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true, notes: ''
    };
    const rates = BB.store.state.settings.taxRates || [0, 5, 12, 18, 28];

    BB.ui.openModal({
      title: existing ? `Edit Bill ${existing.number}` : 'New Vendor Bill',
      size: 'xl',
      body: `
        <div class="form-grid-4">
          <div class="form-group" style="grid-column: span 2;">
            <label class="form-label">Vendor <span class="req">*</span></label>
            <select class="form-control" id="beVendor">
              <option value="">— Select Vendor —</option>
              ${BB.store.state.vendors.map(v => `<option value="${v.id}" ${doc.vendorId === v.id ? 'selected' : ''}>${BB.utils.esc(v.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Bill #</label>
            <input class="form-control" id="beNumber" value="${BB.utils.esc(doc.number)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Vendor Invoice Ref</label>
            <input class="form-control" id="beRef" value="${BB.utils.esc(doc.reference || '')}" placeholder="e.g. SUP-4421" />
          </div>
          <div class="form-group">
            <label class="form-label">Bill Date</label>
            <input class="form-control" type="date" id="beDate" value="${BB.utils.esc(doc.date)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Due Date</label>
            <input class="form-control" type="date" id="beDue" value="${BB.utils.esc(doc.dueDate)}" />
          </div>
          <div class="form-group" style="grid-column: span 2;">
            <label class="form-label">Place of Supply</label>
            <select class="form-control" id="bePOS">
              ${BB.INDIAN_STATES.map(st => `<option value="${BB.utils.esc(st)}" ${doc.placeOfSupply === st ? 'selected' : ''}>${BB.utils.esc(st)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="mt-16">
          <div class="flex items-center justify-between mb-8">
            <label class="form-label" style="margin:0;">Bill Items</label>
            <button type="button" class="btn btn-xs" id="beAddLine">${BB.icons.plus(13)} Add Line</button>
          </div>
          <div class="line-items-wrap">
            <table class="line-items-table">
              <thead><tr><th style="width:36%;">Description / Item</th><th style="width:12%;">HSN/SAC</th><th style="width:10%;" class="num">Qty</th><th style="width:14%;" class="num">Rate</th><th style="width:12%;" class="num">Tax</th><th style="width:12%;" class="num">Amount</th><th style="width:4%;"></th></tr></thead>
              <tbody id="beLinesBody"></tbody>
            </table>
          </div>
        </div>
        <div class="editor-bottom-grid">
          <div class="form-group">
            <label class="form-label">Notes</label>
            <textarea class="form-control" id="beNotes" rows="3">${BB.utils.esc(doc.notes || '')}</textarea>
          </div>
          <div class="totals-box" id="beTotals"></div>
        </div>
      `,
      footer: `<button class="btn" id="beCancel">Cancel</button><button class="btn btn-primary" id="beSave">${existing ? 'Save Bill' : 'Create Bill'}</button>`,
      onMount: (el, close) => {
        const itemOpts = BB.store.state.items.map(it => `<option value="${it.id}">${BB.utils.esc(it.name)} (Cost: ${BB.utils.fmtMoney(it.cost || it.rate)})</option>`).join('');
        const drawLines = () => {
          const tb = el.querySelector('#beLinesBody');
          tb.innerHTML = doc.items.map((l, i) => `
            <tr data-i="${i}">
              <td>
                <select class="form-control" data-bp="${i}" style="height:28px;font-size:11.5px;margin-bottom:4px;color:var(--text-secondary);">
                  <option value="">Pick catalog item (auto stock-IN)...</option>
                  ${itemOpts}
                </select>
                <input class="form-control" data-f="name" value="${BB.utils.esc(l.name)}" placeholder="Item or expense description" />
              </td>
              <td><input class="form-control" data-f="hsn" value="${BB.utils.esc(l.hsn || '')}" /></td>
              <td><input class="form-control num" type="number" step="any" data-f="qty" value="${l.qty}" /></td>
              <td><input class="form-control num" type="number" step="0.01" data-f="rate" value="${l.rate}" /></td>
              <td><select class="form-control" data-f="taxRate">${rates.map(r => `<option value="${r}" ${Number(l.taxRate) === Number(r) ? 'selected' : ''}>${r}%</option>`).join('')}</select></td>
              <td class="line-amount-cell" data-ba="${i}">0.00</td>
              <td><button type="button" class="icon-btn" data-brm="${i}" style="color:var(--danger);">${BB.icons.trash(14)}</button></td>
            </tr>
          `).join('');
          tb.querySelectorAll('tr').forEach(tr => {
            const idx = Number(tr.dataset.i);
            const bp = tr.querySelector(`[data-bp="${idx}"]`);
            if (bp) bp.onchange = () => {
              const it = BB.store.getItem(bp.value);
              if (!it) return;
              doc.items[idx] = { ...doc.items[idx], itemId: it.id, name: it.name, hsn: it.hsn || '', unit: it.unit || 'Pcs', rate: Number(it.cost || it.rate) || 0, taxRate: Number(it.taxRate) || 18 };
              drawLines();
              drawTotals();
            };
            tr.querySelectorAll('[data-f]').forEach(inp => {
              const f = inp.dataset.f;
              inp.addEventListener(inp.tagName === 'SELECT' ? 'change' : 'input', () => {
                doc.items[idx][f] = (f === 'qty' || f === 'rate' || f === 'taxRate') ? (Number(inp.value) || 0) : inp.value;
                drawTotals();
              });
            });
            tr.querySelector('[data-brm]').onclick = () => {
              if (doc.items.length > 1) doc.items.splice(idx, 1);
              drawLines();
              drawTotals();
            };
          });
        };
        const drawTotals = () => {
          const calc = BB.utils.calcDocument(doc, org);
          calc.items.forEach((l, i) => {
            const c = el.querySelector(`[data-ba="${i}"]`);
            if (c) c.textContent = BB.utils.fmtMoney(l.taxable);
          });
          el.querySelector('#beTotals').innerHTML = `
            <div class="totals-row"><span class="text-secondary">Sub Total</span><span class="num-val">${BB.utils.fmtMoney(calc.subTotal)}</span></div>
            ${calc.isInterState
              ? `<div class="totals-row"><span class="text-secondary">IGST</span><span class="num-val">${BB.utils.fmtMoney(calc.igst)}</span></div>`
              : `<div class="totals-row"><span class="text-secondary">CGST + SGST</span><span class="num-val">${BB.utils.fmtMoney(calc.cgst + calc.sgst)}</span></div>`}
            <div class="totals-row grand-total"><span>Total Bill</span><span class="num-val">${BB.utils.fmtMoney(calc.total)}</span></div>
          `;
        };
        drawLines();
        drawTotals();

        el.querySelector('#beVendor').onchange = e => { doc.vendorId = e.target.value; };
        el.querySelector('#beNumber').oninput = e => { doc.number = e.target.value; };
        el.querySelector('#beRef').oninput = e => { doc.reference = e.target.value; };
        el.querySelector('#beDate').onchange = e => { doc.date = e.target.value; };
        el.querySelector('#beDue').onchange = e => { doc.dueDate = e.target.value; };
        el.querySelector('#bePOS').onchange = e => { doc.placeOfSupply = e.target.value; drawTotals(); };
        el.querySelector('#beNotes').oninput = e => { doc.notes = e.target.value; };
        el.querySelector('#beAddLine').onclick = () => {
          doc.items.push({ itemId: '', name: '', desc: '', hsn: '', qty: 1, unit: 'Pcs', rate: 0, discount: 0, discountType: 'percent', taxRate: 18 });
          drawLines();
          drawTotals();
        };
        el.querySelector('#beCancel').onclick = close;
        el.querySelector('#beSave').onclick = () => {
          if (!doc.vendorId) { BB.ui.toast('Please select a vendor.', 'error'); return; }
          doc.items = doc.items.filter(l => l.name.trim());
          if (!doc.items.length) { BB.ui.toast('Add at least one bill item.', 'error'); return; }
          if (existing) {
            const idx = BB.store.state.bills.findIndex(x => x.id === existing.id);
            if (idx >= 0) BB.store.state.bills[idx] = doc;
            BB.store.syncBillStatus(doc.id);
            BB.ui.toast('Bill updated', 'success');
          } else {
            doc.id = BB.utils.uid('bill');
            BB.store.state.bills.unshift(doc);
            if (doc.number === BB.store.nextNumber('bill')) BB.store.consumeNumber('bill');
            // Auto Stock-IN for Goods linked on Vendor Bill
            doc.items.forEach(l => {
              if (l.itemId) {
                const it = BB.store.getItem(l.itemId);
                if (it && it.type === 'Goods' && it.stock !== null && it.stock !== undefined) {
                  it.stock = Number(it.stock) + Number(l.qty || 0);
                  if (BB.pages.stock) BB.pages.stock.log(it.id, it.name, Number(l.qty || 0), 'Vendor Bill (Stock-IN)', doc.number);
                }
              }
            });
            BB.store.log(`Created vendor bill ${doc.number}`, '#f59e0b');
            BB.ui.toast(`Bill ${doc.number} created (stock updated!)`, 'success');
          }
          BB.store.save();
          close();
          BB.app.rerender();
        };
      }
    });
  },

  /* ===================== PAYMENTS MADE ===================== */
  renderPaymentsMade(container) {
    const payments = [...BB.store.state.paymentsMade].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const total = BB.utils.round2(payments.reduce((s, p) => s + (Number(p.amount) || 0), 0));

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Payments Made</h1>
          <p class="page-subtitle">Track supplier bill settlements &amp; outgoing payments</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" id="newPmBtn">${BB.icons.plus(14)} Pay Vendor Bill</button>
        </div>
      </div>

      <div class="card">
        <div class="table-toolbar">
          <span class="fw-600 fs-13">All Vendor Payments (${payments.length})</span>
          <span class="fs-13 fw-700 text-danger tabular">Total Paid: ${BB.utils.esc(BB.utils.fmtMoney(total))}</span>
        </div>
        <div class="table-wrap">
          ${payments.length ? `
            <table class="data-table">
              <thead><tr><th>Date</th><th>Payment #</th><th>Vendor</th><th>Bill #</th><th>Mode</th><th>Reference</th><th class="num">Amount</th><th class="text-right"></th></tr></thead>
              <tbody>
                ${payments.map(p => {
                  const v = BB.store.getVendor(p.vendorId);
                  const b = BB.store.getBill(p.billId);
                  return `<tr>
                    <td class="text-muted">${BB.utils.fmtDate(p.date)}</td>
                    <td class="fw-600">${BB.utils.esc(p.number)}</td>
                    <td>${BB.utils.esc(v ? v.name : '—')}</td>
                    <td>${BB.utils.esc(b ? b.number : '—')}</td>
                    <td>${BB.utils.esc(p.mode)}</td>
                    <td class="text-muted fs-12">${BB.utils.esc(p.reference || '—')}</td>
                    <td class="num fw-600">${BB.utils.esc(BB.utils.fmtMoney(p.amount))}</td>
                    <td class="text-right"><button class="icon-btn" data-del-pm="${p.id}" style="color:var(--danger);">${BB.icons.trash(14)}</button></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.arrowUpRight(24), 'No vendor payments yet', 'Record payments made against open supplier bills.')}
        </div>
      </div>
    `;

    container.querySelector('#newPmBtn').onclick = () => this.openPayBillModal();
    container.querySelectorAll('[data-del-pm]').forEach(b => b.onclick = () => {
      const p = BB.store.state.paymentsMade.find(x => x.id === b.dataset.delPm);
      BB.ui.confirm('Delete Payment', `Delete vendor payment ${p.number}?`, () => {
        BB.store.state.paymentsMade = BB.store.state.paymentsMade.filter(x => x.id !== p.id);
        if (p.billId) BB.store.syncBillStatus(p.billId);
        BB.store.save();
        BB.ui.toast('Payment deleted', 'success');
        this.renderPaymentsMade(container);
      }, { danger: true, okText: 'Delete' });
    });
  },

  openPayBillModal(billId) {
    const openBills = BB.store.state.bills
      .map(bill => ({ bill, info: BB.store.billInfo(bill), vend: BB.store.getVendor(bill.vendorId) }))
      .filter(x => x.bill.status !== 'void' && x.info.balance > 0);
    if (!openBills.length) {
      BB.ui.toast('No unpaid vendor bills!', 'warning');
      return;
    }
    const sel = billId ? (openBills.find(x => x.bill.id === billId) || openBills[0]) : openBills[0];

    BB.ui.openModal({
      title: 'Record Bill Payment',
      size: 'sm',
      body: `
        <form id="pmForm" class="form-grid">
          <div class="form-group full">
            <label class="form-label">Bill</label>
            <select class="form-control" name="billId">
              ${openBills.map(({ bill, info, vend }) => `<option value="${bill.id}" data-bal="${info.balance}" ${bill.id === sel.bill.id ? 'selected' : ''}>${BB.utils.esc(bill.number)} — ${BB.utils.esc(vend ? vend.name : '')} (Due: ${BB.utils.fmtMoney(info.balance)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Amount</label>
            <input class="form-control num" type="number" step="0.01" min="0.01" name="amount" required value="${sel.info.balance}" />
          </div>
          <div class="form-group">
            <label class="form-label">Date</label>
            <input class="form-control" type="date" name="date" required value="${BB.utils.today()}" />
          </div>
          <div class="form-group full">
            <label class="form-label">Mode</label>
            <select class="form-control" name="mode">${BB.PAYMENT_MODES.map(m => `<option>${BB.utils.esc(m)}</option>`).join('')}</select>
          </div>
          <div class="form-group full">
            <label class="form-label">Paid Through Account</label>
            <select class="form-control" name="accountId">${BB.store.state.bankAccounts.map(a => `<option value="${a.id}">${BB.utils.esc(a.name)}</option>`).join('')}</select>
          </div>
          <div class="form-group full">
            <label class="form-label">Reference #</label>
            <input class="form-control" name="reference" />
          </div>
        </form>
      `,
      footer: `<button class="btn" id="pmCancel">Cancel</button><button class="btn btn-success" id="pmSave">Record Payment</button>`,
      onMount: (el, close) => {
        el.querySelector('#pmCancel').onclick = close;
        const form = el.querySelector('#pmForm');
        form.billId.onchange = () => {
          form.amount.value = form.billId.options[form.billId.selectedIndex].dataset.bal || 0;
        };
        el.querySelector('#pmSave').onclick = () => {
          if (!form.reportValidity()) return;
          const b = BB.store.getBill(form.billId.value);
          const pm = {
            id: BB.utils.uid('pm'),
            number: 'PM-' + (101 + BB.store.state.paymentsMade.length),
            vendorId: b.vendorId,
            billId: b.id,
            date: form.date.value,
            amount: BB.utils.round2(Number(form.amount.value) || 0),
            mode: form.mode.value,
            accountId: form.accountId.value,
            reference: form.reference.value.trim()
          };
          BB.store.state.paymentsMade.unshift(pm);
          BB.store.syncBillStatus(b.id);
          BB.store.log(`Paid ${BB.utils.fmtMoney(pm.amount)} for bill ${b.number}`, '#f59e0b');
          BB.store.save();
          BB.ui.toast('Bill payment recorded', 'success');
          close();
          BB.app.rerender();
        };
      }
    });
  }
};
