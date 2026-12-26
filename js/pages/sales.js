/* BillBooks — Sales Module: Customers, Estimates, Invoices, Payments Received, Credit Notes */
window.BB = window.BB || {};
BB.pages = BB.pages || {};

BB.pages.sales = {
  invTab: 'all',
  invSearch: '',
  estTab: 'all',
  custSearch: '',

  /* ===================== CUSTOMERS ===================== */
  renderCustomers(container) {
    const customers = BB.store.state.customers;
    const filtered = customers.filter(c => {
      if (!this.custSearch) return true;
      const q = this.custSearch.toLowerCase();
      return (c.name || '').toLowerCase().includes(q) || (c.company || '').toLowerCase().includes(q) || (c.email || '').toLowerCase().includes(q) || (c.gstin || '').toLowerCase().includes(q);
    });

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Customers</h1>
          <p class="page-subtitle">Manage contacts, GSTIN, credit terms &amp; outstanding receivables</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-sm" id="exportCustCsv">${BB.icons.download(14)} Export CSV</button>
          <button class="btn btn-primary btn-sm" id="newCustBtn">${BB.icons.plus(14)} New Customer</button>
        </div>
      </div>

      <div class="card">
        <div class="table-toolbar">
          <div class="table-search">
            <span class="s-icon">${BB.icons.search(14)}</span>
            <input type="text" id="custSearchInput" placeholder="Search customer, email or GSTIN..." value="${BB.utils.esc(this.custSearch)}" />
          </div>
          <span class="fs-12 text-muted">${filtered.length} customer${filtered.length === 1 ? '' : 's'}</span>
        </div>
        <div class="table-wrap">
          ${filtered.length ? `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Name / Company</th>
                  <th>State</th>
                  <th>GSTIN</th>
                  <th>Contact</th>
                  <th class="num">Receivables</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(c => {
                  const bal = BB.store.customerBalance(c.id);
                  return `<tr>
                    <td>
                      <div class="fw-600">${BB.utils.esc(c.name)}</div>
                      <div class="fs-12 text-muted">${BB.utils.esc(c.company || '')}</div>
                    </td>
                    <td>${BB.utils.esc(c.state || '—')}</td>
                    <td class="tabular fs-12">${BB.utils.esc(c.gstin || 'Unregistered')}</td>
                    <td>
                      <div class="fs-12">${BB.utils.esc(c.email || '—')}</div>
                      <div class="fs-12 text-muted">${BB.utils.esc(c.phone || '')}</div>
                    </td>
                    <td class="num fw-600 ${bal > 0 ? 'text-danger' : 'text-muted'}">${BB.utils.esc(BB.utils.fmtMoney(bal))}</td>
                    <td class="text-right">
                      <div class="row-actions">
                        <button class="btn btn-xs" title="Statement" data-stmt="${c.id}">Statement</button>
                        <button class="btn btn-xs" title="New Invoice" data-inv-cust="${c.id}">+ Invoice</button>
                        <button class="icon-btn" title="Edit" data-edit-c="${c.id}">${BB.icons.edit(15)}</button>
                        <button class="icon-btn" title="Delete" data-del-c="${c.id}" style="color:var(--danger);">${BB.icons.trash(15)}</button>
                      </div>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.users(24), 'No customers yet', 'Add your first customer to start issuing GST invoices.', `<button class="btn btn-primary btn-sm" id="emptyNewCust">${BB.icons.plus(14)} Add Customer</button>`)}
        </div>
      </div>
    `;

    container.querySelector('#newCustBtn').onclick = () => this.openCustomerModal();
    const empty = container.querySelector('#emptyNewCust');
    if (empty) empty.onclick = () => this.openCustomerModal();

    container.querySelector('#exportCustCsv').onclick = () => {
      BB.utils.exportCSV('billbooks-customers.csv',
        ['Name', 'Company', 'Email', 'Phone', 'GSTIN', 'State', 'Address', 'Receivables'],
        customers.map(c => [c.name, c.company, c.email, c.phone, c.gstin, c.state, c.address, BB.store.customerBalance(c.id)])
      );
      BB.ui.toast('Customers exported to CSV', 'success');
    };

    const sInput = container.querySelector('#custSearchInput');
    sInput.oninput = e => {
      this.custSearch = e.target.value;
      const pos = e.target.selectionStart;
      this.renderCustomers(container);
      const n = container.querySelector('#custSearchInput');
      if (n) { n.focus(); n.setSelectionRange(pos, pos); }
    };

    container.querySelectorAll('[data-stmt]').forEach(b => b.onclick = () => BB.print.openStatement(b.dataset.stmt));
    container.querySelectorAll('[data-inv-cust]').forEach(b => b.onclick = () => this.openInvoiceEditor({ customerId: b.dataset.invCust }));
    container.querySelectorAll('[data-edit-c]').forEach(b => b.onclick = () => this.openCustomerModal(BB.store.getCustomer(b.dataset.editC)));
    container.querySelectorAll('[data-del-c]').forEach(b => b.onclick = () => {
      const c = BB.store.getCustomer(b.dataset.delC);
      BB.ui.confirm('Delete Customer', `Delete "${c.name}"? Existing invoices will remain in records.`, () => {
        BB.store.state.customers = BB.store.state.customers.filter(x => x.id !== c.id);
        BB.store.save();
        BB.ui.toast('Customer deleted', 'success');
        this.renderCustomers(container);
      }, { danger: true, okText: 'Delete' });
    });
  },

  openCustomerModal(existing, onSaved) {
    const orgState = BB.store.state.settings.org.state || 'Maharashtra';
    const c = existing || { name: '', company: '', email: '', phone: '', gstin: '', state: orgState, address: '', paymentTerms: 15, creditLimit: '' };

    BB.ui.openModal({
      title: existing ? 'Edit Customer' : 'New Customer',
      size: 'lg',
      body: `
        <form id="custForm" class="form-grid">
          <div class="form-group">
            <label class="form-label">Display Name <span class="req">*</span></label>
            <input class="form-control" name="name" required value="${BB.utils.esc(c.name)}" placeholder="e.g. Mehta Retail Ventures" />
          </div>
          <div class="form-group">
            <label class="form-label">Company Name</label>
            <input class="form-control" name="company" value="${BB.utils.esc(c.company || '')}" placeholder="Legal business name" />
          </div>
          <div class="form-group">
            <label class="form-label">Email</label>
            <input class="form-control" type="email" name="email" value="${BB.utils.esc(c.email || '')}" placeholder="accounts@company.com" />
          </div>
          <div class="form-group">
            <label class="form-label">Phone</label>
            <input class="form-control" name="phone" value="${BB.utils.esc(c.phone || '')}" placeholder="+91 98..." />
          </div>
          <div class="form-group">
            <label class="form-label">GSTIN / Tax ID</label>
            <div class="flex gap-8">
              <input class="form-control" name="gstin" value="${BB.utils.esc(c.gstin || '')}" placeholder="e.g. 27AADFM5544P1Z2" style="text-transform:uppercase;flex:1;" />
              <button type="button" class="btn btn-sm" id="cFetchGstBtn" style="height:37px;" title="Auto-fetch GST details">Fetch</button>
            </div>
            <div class="form-hint" id="cGstHint"></div>
          </div>
          <div class="form-group">
            <label class="form-label">State (Place of Supply)</label>
            <select class="form-control" name="state">
              ${BB.INDIAN_STATES.map(st => `<option value="${BB.utils.esc(st)}" ${c.state === st ? 'selected' : ''}>${BB.utils.esc(st)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Payment Terms (Days)</label>
            <input class="form-control" type="number" min="0" name="paymentTerms" value="${c.paymentTerms !== undefined ? c.paymentTerms : 15}" />
          </div>
          <div class="form-group">
            <label class="form-label">Credit Limit</label>
            <input class="form-control" type="number" min="0" step="100" name="creditLimit" value="${BB.utils.esc(c.creditLimit || '')}" placeholder="Optional" />
          </div>
          <div class="form-group full">
            <label class="form-label">Billing Address</label>
            <textarea class="form-control" name="address" placeholder="Street, City, PIN Code">${BB.utils.esc(c.address || '')}</textarea>
          </div>
        </form>
      `,
      footer: `<button class="btn" id="cCancel">Cancel</button><button class="btn btn-primary" id="cSave">${existing ? 'Save Changes' : 'Create Customer'}</button>`,
      onMount: (el, close) => {
        el.querySelector('#cCancel').onclick = close;
        const form = el.querySelector('#custForm');
        el.querySelector('#cFetchGstBtn').onclick = async () => {
          const hint = el.querySelector('#cGstHint');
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
          BB.ui.toast(res.source === 'live' ? 'Customer details fetched from GST!' : 'State & PAN auto-filled from GSTIN!', 'success');
        };
        el.querySelector('#cSave').onclick = () => {
          if (!form.reportValidity()) return;
          const record = {
            id: existing ? existing.id : BB.utils.uid('cust'),
            name: form.name.value.trim(),
            company: form.company.value.trim(),
            email: form.email.value.trim(),
            phone: form.phone.value.trim(),
            gstin: form.gstin.value.trim().toUpperCase(),
            state: form.state.value,
            paymentTerms: Number(form.paymentTerms.value) || 0,
            creditLimit: form.creditLimit.value !== '' ? Number(form.creditLimit.value) : '',
            address: form.address.value.trim()
          };
          if (existing) {
            const idx = BB.store.state.customers.findIndex(x => x.id === existing.id);
            if (idx >= 0) BB.store.state.customers[idx] = record;
            BB.ui.toast('Customer updated', 'success');
          } else {
            BB.store.state.customers.unshift(record);
            BB.store.log(`Added customer "${record.name}"`, '#2563eb');
            BB.ui.toast('Customer created', 'success');
          }
          BB.store.save();
          close();
          if (onSaved) onSaved(record);
          else BB.app.rerender();
        };
      }
    });
  },

  /* ===================== INVOICES ===================== */
  renderInvoices(container) {
    const all = BB.store.state.invoices.map(inv => ({ inv, info: BB.store.invoiceInfo(inv), cust: BB.store.getCustomer(inv.customerId) }));
    const counts = { all: all.length, draft: 0, sent: 0, partial: 0, paid: 0, overdue: 0, void: 0 };
    all.forEach(x => { if (counts[x.info.status] !== undefined) counts[x.info.status]++; });

    const filtered = all
      .filter(x => this.invTab === 'all' || x.info.status === this.invTab)
      .filter(x => {
        if (!this.invSearch) return true;
        const q = this.invSearch.toLowerCase();
        return (x.inv.number || '').toLowerCase().includes(q) || (x.cust && x.cust.name.toLowerCase().includes(q));
      })
      .sort((a, b) => (b.inv.date || '').localeCompare(a.inv.date || '') || (b.inv.number || '').localeCompare(a.inv.number || ''));

    const totalSum = BB.utils.round2(filtered.reduce((s, x) => s + x.info.total, 0));
    const balSum = BB.utils.round2(filtered.reduce((s, x) => s + (x.inv.status === 'void' ? 0 : x.info.balance), 0));

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Invoices</h1>
          <p class="page-subtitle">GST tax invoices, payment tracking &amp; printable PDFs</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-sm" id="exportInvCsv">${BB.icons.download(14)} Export CSV</button>
          <button class="btn btn-primary btn-sm" id="newInvBtn">${BB.icons.plus(14)} New Invoice</button>
        </div>
      </div>

      <div class="card">
        <div class="tabs">
          ${[['all', 'All'], ['draft', 'Draft'], ['sent', 'Sent'], ['partial', 'Partial'], ['paid', 'Paid'], ['overdue', 'Overdue'], ['void', 'Void']].map(([k, lbl]) => `
            <button class="tab-btn ${this.invTab === k ? 'active' : ''}" data-itab="${k}">${lbl} <span class="tab-count">${counts[k]}</span></button>
          `).join('')}
        </div>
        <div class="table-toolbar">
          <div class="table-search">
            <span class="s-icon">${BB.icons.search(14)}</span>
            <input type="text" id="invSearchInput" placeholder="Search invoice # or customer..." value="${BB.utils.esc(this.invSearch)}" />
          </div>
          <div class="fs-12 text-muted tabular">
            Total: <strong style="color:var(--text);">${BB.utils.esc(BB.utils.fmtMoney(totalSum))}</strong>
            &nbsp;&bull;&nbsp; Balance Due: <strong style="color:var(--danger);">${BB.utils.esc(BB.utils.fmtMoney(balSum))}</strong>
          </div>
        </div>
        <div class="table-wrap">
          ${filtered.length ? `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Invoice #</th>
                  <th>Customer</th>
                  <th>Status</th>
                  <th>Due Date</th>
                  <th class="num">Total</th>
                  <th class="num">Balance Due</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(({ inv, info, cust }) => `
                  <tr class="clickable" data-view-inv="${inv.id}">
                    <td class="text-muted">${BB.utils.fmtDate(inv.date)}</td>
                    <td><span class="doc-link">${BB.utils.esc(inv.number)}</span></td>
                    <td class="fw-500">${BB.utils.esc(cust ? cust.name : '—')}</td>
                    <td>${BB.ui.badge(info.status)}${info.daysOverdue > 0 ? `<div class="fs-12 text-danger" style="margin-top:2px;">${info.daysOverdue}d overdue</div>` : ''}</td>
                    <td class="text-muted">${BB.utils.fmtDate(inv.dueDate)}</td>
                    <td class="num fw-600">${BB.utils.esc(BB.utils.fmtMoney(info.total))}</td>
                    <td class="num fw-600 ${info.balance > 0 && inv.status !== 'void' ? 'text-danger' : 'text-muted'}">${BB.utils.esc(BB.utils.fmtMoney(inv.status === 'void' ? 0 : info.balance))}</td>
                    <td class="text-right" data-stop="1">
                      <div class="row-actions">
                        ${info.balance > 0 && inv.status !== 'void' ? `<button class="btn btn-xs btn-success" data-pay-inv="${inv.id}" title="Record Payment">Pay</button>` : ''}
                        <button class="icon-btn" title="Share on WhatsApp" data-wa-inv="${inv.id}" style="color:#059669;">${BB.icons.whatsapp(15)}</button>
                        <button class="icon-btn" title="Print / PDF" data-print-inv="${inv.id}">${BB.icons.printer(15)}</button>
                        <button class="icon-btn" title="Edit" data-edit-inv="${inv.id}">${BB.icons.edit(15)}</button>
                        <button class="icon-btn" title="Delete" data-del-inv="${inv.id}" style="color:var(--danger);">${BB.icons.trash(15)}</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.fileText(24), 'No invoices match this view', 'Create a professional GST tax invoice in seconds.', `<button class="btn btn-primary btn-sm" id="emptyNewInv">${BB.icons.plus(14)} Create Invoice</button>`)}
        </div>
      </div>
    `;

    container.querySelector('#newInvBtn').onclick = () => this.openInvoiceEditor();
    const emptyBtn = container.querySelector('#emptyNewInv');
    if (emptyBtn) emptyBtn.onclick = () => this.openInvoiceEditor();

    container.querySelector('#exportInvCsv').onclick = () => {
      BB.utils.exportCSV('billbooks-invoices.csv',
        ['Invoice #', 'Date', 'Due Date', 'Customer', 'Place of Supply', 'Status', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total', 'Paid', 'Balance'],
        all.map(({ inv, info, cust }) => [
          inv.number, inv.date, inv.dueDate, cust ? cust.name : '', inv.placeOfSupply, info.status,
          info.calc.taxableTotal, info.calc.cgst, info.calc.sgst, info.calc.igst, info.total, info.paid, info.balance
        ])
      );
      BB.ui.toast('Invoices exported to CSV', 'success');
    };

    container.querySelectorAll('[data-itab]').forEach(btn => {
      btn.onclick = () => { this.invTab = btn.dataset.itab; this.renderInvoices(container); };
    });

    const sInput = container.querySelector('#invSearchInput');
    sInput.oninput = e => {
      this.invSearch = e.target.value;
      const pos = e.target.selectionStart;
      this.renderInvoices(container);
      const n = container.querySelector('#invSearchInput');
      if (n) { n.focus(); n.setSelectionRange(pos, pos); }
    };

    container.querySelectorAll('[data-stop]').forEach(el => el.onclick = e => e.stopPropagation());
    container.querySelectorAll('[data-view-inv]').forEach(tr => tr.onclick = () => this.openInvoiceDetail(tr.dataset.viewInv));
    container.querySelectorAll('[data-pay-inv]').forEach(b => b.onclick = () => this.openRecordPaymentModal({ invoiceId: b.dataset.payInv }));
    container.querySelectorAll('[data-wa-inv]').forEach(b => b.onclick = () => BB.share.whatsappInvoice(b.dataset.waInv));
    container.querySelectorAll('[data-print-inv]').forEach(b => b.onclick = () => BB.print.openDocument('invoice', b.dataset.printInv));
    container.querySelectorAll('[data-edit-inv]').forEach(b => b.onclick = () => this.openInvoiceEditor({ id: b.dataset.editInv }));
    container.querySelectorAll('[data-del-inv]').forEach(b => b.onclick = () => {
      const inv = BB.store.getInvoice(b.dataset.delInv);
      BB.ui.confirm('Delete Invoice', `Delete invoice ${inv.number} and any linked payments?`, () => {
        BB.store.state.invoices = BB.store.state.invoices.filter(x => x.id !== inv.id);
        BB.store.state.paymentsReceived = BB.store.state.paymentsReceived.filter(p => p.invoiceId !== inv.id);
        BB.store.save();
        BB.ui.toast('Invoice deleted', 'success');
        this.renderInvoices(container);
      }, { danger: true, okText: 'Delete' });
    });
  },

  /* Invoice Detail Page */
  openInvoiceDetail(invoiceId) {
    const inv = BB.store.getInvoice(invoiceId);
    if (!inv) return;
    const info = BB.store.invoiceInfo(inv);
    const cust = BB.store.getCustomer(inv.customerId);
    const payments = BB.store.state.paymentsReceived.filter(p => p.invoiceId === inv.id);
    const container = document.getElementById('pageContent');

    container.innerHTML = `
      <div class="detail-header-bar">
        <div class="flex items-center gap-12">
          <button class="btn btn-sm" id="backToInv">${BB.icons.arrowLeft(14)} Invoices</button>
          <div>
            <div class="flex items-center gap-8">
              <h2 style="margin:0;font-size:19px;">${BB.utils.esc(inv.number)}</h2>
              ${BB.ui.badge(info.status)}
            </div>
            <div class="fs-12 text-muted">${BB.utils.esc(cust ? cust.name : '—')} &bull; Issued ${BB.utils.fmtDate(inv.date)}</div>
          </div>
        </div>
        <div class="flex items-center gap-8 flex-wrap">
          <button class="btn btn-sm" id="detWa" style="color:#059669;border-color:#a7f3d0;" title="Share via WhatsApp">${BB.icons.whatsapp(14)} WhatsApp</button>
          <button class="btn btn-sm" id="detSms" title="Share via SMS">${BB.icons.messageSquare(14)} SMS</button>
          <button class="btn btn-sm" id="detEwb" title="Generate E-Way Bill">${BB.icons.truck(14)} E-Way Bill</button>
          <button class="btn btn-sm" id="detEdit">${BB.icons.edit(14)} Edit</button>
          <button class="btn btn-sm" id="detDup">${BB.icons.copy(14)} Duplicate</button>
          <button class="btn btn-sm" id="detPrint">${BB.icons.printer(14)} Print / PDF</button>
          <button class="btn btn-sm" id="detThermal" title="Print 80mm Thermal Receipt">80mm</button>
          ${inv.status === 'draft' ? `<button class="btn btn-primary btn-sm" id="detMarkSent">${BB.icons.send(14)} Mark as Sent</button>` : ''}
          ${info.balance > 0 && inv.status !== 'void' ? `<button class="btn btn-success btn-sm" id="detPay">${BB.icons.dollar(14)} Record Payment</button>` : ''}
          ${inv.status !== 'void' ? `<button class="btn btn-sm btn-danger-outline" id="detVoid">Void</button>` : ''}
        </div>
      </div>

      ${payments.length ? `
        <div class="card mb-16" style="max-width:860px;margin:0 auto 16px;">
          <div class="card-header">
            <h3 class="card-title">Payments Received (${payments.length})</h3>
            <span class="fs-12 fw-600 text-success tabular">Paid: ${BB.utils.esc(BB.utils.fmtMoney(info.paid))} &bull; Balance: ${BB.utils.esc(BB.utils.fmtMoney(info.balance))}</span>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Payment #</th><th>Mode</th><th>Reference</th><th class="num">Amount</th></tr></thead>
              <tbody>
                ${payments.map(p => `<tr>
                  <td>${BB.utils.fmtDate(p.date)}</td>
                  <td class="fw-600">${BB.utils.esc(p.number)}</td>
                  <td>${BB.utils.esc(p.mode)}</td>
                  <td class="text-muted">${BB.utils.esc(p.reference || '—')}</td>
                  <td class="num fw-600 text-success">${BB.utils.esc(BB.utils.fmtMoney(p.amount))}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}

      <div id="detSheetHost" style="max-width:860px;margin:0 auto;box-shadow:var(--shadow);border-radius:10px;overflow:hidden;">
        ${BB.print.buildDocumentHTML('invoice', inv)}
      </div>
    `;

    container.querySelector('#backToInv').onclick = () => BB.app.navigate('invoices');
    container.querySelector('#detWa').onclick = () => BB.share.whatsappInvoice(inv.id);
    container.querySelector('#detSms').onclick = () => BB.share.smsInvoice(inv.id);
    container.querySelector('#detEwb').onclick = () => BB.pages.ewayBills.openModal(inv.id);
    container.querySelector('#detEdit').onclick = () => this.openInvoiceEditor({ id: inv.id });
    container.querySelector('#detPrint').onclick = () => BB.print.openDocument('invoice', inv.id);
    container.querySelector('#detThermal').onclick = () => BB.pages.pos.openThermalReceipt(inv);
    container.querySelector('#detDup').onclick = () => {
      const copy = JSON.parse(JSON.stringify(inv));
      delete copy.id;
      delete copy.number;
      copy.status = 'draft';
      copy.date = BB.utils.today();
      copy.dueDate = BB.utils.addDays(BB.utils.today(), 15);
      copy.amountPaid = 0;
      this.openInvoiceEditor({ clone: copy });
    };
    const markSent = container.querySelector('#detMarkSent');
    if (markSent) markSent.onclick = () => {
      inv.status = 'sent';
      BB.store.log(`Marked ${inv.number} as Sent`, '#2563eb');
      BB.store.save();
      BB.ui.toast(`${inv.number} marked as Sent`, 'success');
      this.openInvoiceDetail(inv.id);
    };
    const payBtn = container.querySelector('#detPay');
    if (payBtn) payBtn.onclick = () => this.openRecordPaymentModal({ invoiceId: inv.id }, () => this.openInvoiceDetail(inv.id));
    const voidBtn = container.querySelector('#detVoid');
    if (voidBtn) voidBtn.onclick = () => {
      BB.ui.confirm('Void Invoice', `Mark ${inv.number} as Void? It will be excluded from receivables and revenue.`, () => {
        inv.status = 'void';
        BB.store.log(`Voided invoice ${inv.number}`, '#dc2626');
        BB.store.save();
        BB.ui.toast('Invoice voided', 'warning');
        this.openInvoiceDetail(inv.id);
      }, { danger: true, okText: 'Void Invoice' });
    };
  },

  /* Reusable Full Document Line-Item Editor for Invoice, Estimate, Credit Note */
  openDocumentEditor(kind, opts) {
    opts = opts || {};
    const org = BB.store.state.settings.org;
    const isInv = kind === 'invoice';
    const isEst = kind === 'estimate';
    const isCN = kind === 'credit';
    const collectionKey = isInv ? 'invoices' : isEst ? 'estimates' : 'creditNotes';
    const existing = opts.id ? BB.store.state[collectionKey].find(x => x.id === opts.id) : null;
    const titleWord = isInv ? 'Invoice' : isEst ? 'Estimate' : 'Credit Note';

    const seed = existing ? JSON.parse(JSON.stringify(existing)) : (opts.clone ? JSON.parse(JSON.stringify(opts.clone)) : {
      number: BB.store.nextNumber(kind),
      customerId: opts.customerId || (BB.store.state.customers[0] ? BB.store.state.customers[0].id : ''),
      date: BB.utils.today(),
      dueDate: BB.utils.addDays(BB.utils.today(), 15),
      expiryDate: BB.utils.addDays(BB.utils.today(), 30),
      placeOfSupply: org.state || 'Maharashtra',
      taxMode: org.taxMode || 'GST',
      status: 'draft',
      reason: '',
      items: [{ itemId: '', name: '', desc: '', hsn: '', qty: 1, unit: 'Pcs', rate: 0, discount: 0, discountType: 'percent', taxRate: org.taxMode === 'NONE' ? 0 : 18 }],
      discountType: 'percent',
      discountValue: 0,
      shipping: 0,
      adjustment: 0,
      roundOff: true,
      notes: org.defaultNotes || '',
      terms: org.defaultTerms || ''
    });

    if (!seed.number) seed.number = BB.store.nextNumber(kind);
    if (!seed.items || !seed.items.length) {
      seed.items = [{ itemId: '', name: '', desc: '', hsn: '', qty: 1, unit: 'Pcs', rate: 0, discount: 0, discountType: 'percent', taxRate: org.taxMode === 'NONE' ? 0 : 18 }];
    }

    const doc = seed;
    const taxRates = BB.store.state.settings.taxRates || [0, 5, 12, 18, 28];

    const renderModalBody = () => {
      const custOptions = BB.store.state.customers.map(c =>
        `<option value="${c.id}" ${doc.customerId === c.id ? 'selected' : ''}>${BB.utils.esc(c.name)} (${BB.utils.esc(c.state || '')})</option>`
      ).join('');
      const calc = BB.utils.calcDocument(doc, org);

      return `
        <div class="form-grid-4">
          <div class="form-group" style="grid-column: span 2;">
            <label class="form-label">Customer <span class="req">*</span></label>
            <div class="flex gap-8">
              <select class="form-control" id="deCustomer" style="flex:1;">
                <option value="">— Select Customer —</option>
                ${custOptions}
              </select>
              <button type="button" class="btn btn-sm" id="deQuickAddCust" style="height:37px;" title="Add new customer">+ New</button>
            </div>
            <div id="deInlineCustBox" class="hidden" style="margin-top:8px;padding:10px;border:1px solid var(--primary-border);background:var(--primary-soft);border-radius:8px;">
              <div class="flex gap-8 flex-wrap">
                <input class="form-control" id="deIcName" placeholder="Customer name *" style="flex:1.4;min-width:140px;height:32px;font-size:12.5px;" />
                <select class="form-control" id="deIcState" style="flex:1;min-width:130px;height:32px;font-size:12.5px;">
                  ${BB.INDIAN_STATES.map(st => `<option value="${BB.utils.esc(st)}" ${org.state === st ? 'selected' : ''}>${BB.utils.esc(st)}</option>`).join('')}
                </select>
                <input class="form-control" id="deIcGstin" placeholder="GSTIN (optional)" style="flex:1;min-width:120px;height:32px;font-size:12.5px;text-transform:uppercase;" />
                <button type="button" class="btn btn-primary btn-xs" id="deIcSave" style="height:32px;">Add</button>
              </div>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">${titleWord} # <span class="req">*</span></label>
            <input class="form-control" id="deNumber" value="${BB.utils.esc(doc.number)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Tax Mode</label>
            <select class="form-control" id="deTaxMode">
              <option value="GST" ${doc.taxMode === 'GST' ? 'selected' : ''}>Indian GST (CGST/SGST/IGST)</option>
              <option value="SIMPLE" ${doc.taxMode === 'SIMPLE' ? 'selected' : ''}>Simple Sales Tax / VAT</option>
              <option value="NONE" ${doc.taxMode === 'NONE' ? 'selected' : ''}>No Tax</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">${titleWord} Date</label>
            <input class="form-control" type="date" id="deDate" value="${BB.utils.esc(doc.date)}" />
          </div>
          ${!isCN ? `
            <div class="form-group">
              <label class="form-label">${isInv ? 'Due Date' : 'Expiry Date'}</label>
              <input class="form-control" type="date" id="deDueDate" value="${BB.utils.esc(isInv ? doc.dueDate : doc.expiryDate)}" />
            </div>
          ` : `
            <div class="form-group">
              <label class="form-label">Reason</label>
              <input class="form-control" id="deReason" value="${BB.utils.esc(doc.reason || '')}" placeholder="Return / adjustment" />
            </div>
          `}
          <div class="form-group" style="grid-column: span 2;">
            <label class="form-label">Place of Supply</label>
            <div class="flex items-center gap-8">
              <select class="form-control" id="dePOS" style="flex:1;">
                ${BB.INDIAN_STATES.map(st => `<option value="${BB.utils.esc(st)}" ${doc.placeOfSupply === st ? 'selected' : ''}>${BB.utils.esc(st)}</option>`).join('')}
              </select>
              <span class="tax-mode-pill" id="deTaxPill">
                ${doc.taxMode === 'GST' ? (calc.isInterState ? 'IGST (Inter-state)' : 'CGST + SGST (Intra-state)') : (doc.taxMode === 'SIMPLE' ? 'Simple Tax' : 'No Tax')}
              </span>
            </div>
          </div>
        </div>

        <div class="mt-16">
          <div class="flex items-center justify-between mb-8">
            <label class="form-label" style="margin:0;">Item Details</label>
            <button type="button" class="btn btn-xs" id="deAddLine">${BB.icons.plus(13)} Add Line Item</button>
          </div>
          <div class="line-items-wrap">
            <table class="line-items-table">
              <thead>
                <tr>
                  <th style="width:30%;">Item &amp; Description</th>
                  <th style="width:11%;">HSN/SAC</th>
                  <th style="width:8%;" class="num">Qty</th>
                  <th style="width:12%;" class="num">Rate</th>
                  <th style="width:12%;" class="num">Disc %</th>
                  <th style="width:11%;" class="num">Tax</th>
                  <th style="width:12%;" class="num">Amount</th>
                  <th style="width:4%;"></th>
                </tr>
              </thead>
              <tbody id="deLinesBody"></tbody>
            </table>
          </div>
        </div>

        <div class="editor-bottom-grid">
          <div class="flex-col gap-12">
            <div class="form-group">
              <label class="form-label">Customer Notes</label>
              <textarea class="form-control" id="deNotes" rows="2" placeholder="Thanks for your business!">${BB.utils.esc(doc.notes || '')}</textarea>
            </div>
            <div class="form-group">
              <label class="form-label">Terms &amp; Conditions</label>
              <textarea class="form-control" id="deTerms" rows="3">${BB.utils.esc(doc.terms || '')}</textarea>
            </div>
          </div>

          <div class="totals-box" id="deTotalsBox"></div>
        </div>
      `;
    };

    const drawLines = (el) => {
      const tbody = el.querySelector('#deLinesBody');
      const itemOpts = BB.store.state.items.map(it =>
        `<option value="${it.id}">${BB.utils.esc(it.name)} (${BB.utils.fmtMoney(it.rate)})</option>`
      ).join('');

      tbody.innerHTML = doc.items.map((line, idx) => `
        <tr data-idx="${idx}">
          <td>
            <select class="form-control mb-4" data-pick="${idx}" style="height:28px;font-size:11.5px;margin-bottom:4px;color:var(--text-secondary);">
              <option value="">Pick from catalog...</option>
              ${itemOpts}
            </select>
            <input class="form-control" data-f="name" value="${BB.utils.esc(line.name)}" placeholder="Item / Service name" />
            <input class="form-control line-desc-input" data-f="desc" value="${BB.utils.esc(line.desc || '')}" placeholder="Description (optional)" />
          </td>
          <td><input class="form-control" data-f="hsn" value="${BB.utils.esc(line.hsn || '')}" placeholder="HSN/SAC" /></td>
          <td><input class="form-control num" type="number" step="any" min="0" data-f="qty" value="${line.qty}" /></td>
          <td><input class="form-control num" type="number" step="0.01" min="0" data-f="rate" value="${line.rate}" /></td>
          <td><input class="form-control num" type="number" step="0.01" min="0" data-f="discount" value="${line.discount || 0}" /></td>
          <td>
            <select class="form-control" data-f="taxRate" ${doc.taxMode === 'NONE' ? 'disabled' : ''}>
              ${taxRates.map(r => `<option value="${r}" ${Number(line.taxRate) === Number(r) ? 'selected' : ''}>${r}%</option>`).join('')}
            </select>
          </td>
          <td class="line-amount-cell" data-amt-idx="${idx}">0.00</td>
          <td>
            <button type="button" class="icon-btn" data-rm="${idx}" title="Remove row" style="color:var(--danger);margin-top:4px;">${BB.icons.trash(14)}</button>
          </td>
        </tr>
      `).join('');

      tbody.querySelectorAll('tr').forEach(tr => {
        const idx = Number(tr.dataset.idx);
        const pick = tr.querySelector(`[data-pick="${idx}"]`);
        pick.onchange = () => {
          const it = BB.store.getItem(pick.value);
          if (!it) return;
          doc.items[idx] = {
            ...doc.items[idx],
            itemId: it.id,
            name: it.name,
            desc: it.desc || '',
            hsn: it.hsn || '',
            unit: it.unit || 'Unit',
            rate: Number(it.rate) || 0,
            taxRate: doc.taxMode === 'NONE' ? 0 : (Number(it.taxRate) || 0)
          };
          drawLines(el);
          drawTotals(el);
        };
        tr.querySelectorAll('[data-f]').forEach(inp => {
          const f = inp.dataset.f;
          const ev = inp.tagName === 'SELECT' ? 'change' : 'input';
          inp.addEventListener(ev, () => {
            doc.items[idx][f] = (f === 'qty' || f === 'rate' || f === 'discount' || f === 'taxRate') ? (Number(inp.value) || 0) : inp.value;
            drawTotals(el);
          });
        });
        tr.querySelector('[data-rm]').onclick = () => {
          if (doc.items.length === 1) {
            doc.items[0] = { itemId: '', name: '', desc: '', hsn: '', qty: 1, unit: 'Pcs', rate: 0, discount: 0, discountType: 'percent', taxRate: doc.taxMode === 'NONE' ? 0 : 18 };
          } else {
            doc.items.splice(idx, 1);
          }
          drawLines(el);
          drawTotals(el);
        };
      });
    };

    const drawTotals = (el) => {
      const calc = BB.utils.calcDocument(doc, org);
      // Update individual line amounts
      calc.items.forEach((l, i) => {
        const cell = el.querySelector(`[data-amt-idx="${i}"]`);
        if (cell) cell.textContent = BB.utils.fmtMoney(l.taxable);
      });
      const pill = el.querySelector('#deTaxPill');
      if (pill) {
        pill.textContent = doc.taxMode === 'GST'
          ? (calc.isInterState ? 'IGST (Inter-state)' : 'CGST + SGST (Intra-state)')
          : (doc.taxMode === 'SIMPLE' ? 'Simple Tax' : 'No Tax');
      }
      const box = el.querySelector('#deTotalsBox');
      box.innerHTML = `
        <div class="totals-row">
          <span class="text-secondary">Sub Total</span>
          <span class="num-val">${BB.utils.esc(BB.utils.fmtMoney(calc.subTotal))}</span>
        </div>
        <div class="totals-row">
          <span class="text-secondary flex items-center gap-8">
            Discount
            <input type="number" step="0.01" min="0" id="deDiscVal" value="${doc.discountValue || 0}" class="form-control num" style="width:74px;height:28px;font-size:12px;" />
            <select id="deDiscType" class="form-control" style="width:58px;height:28px;font-size:12px;padding:0 4px;">
              <option value="percent" ${doc.discountType === 'percent' ? 'selected' : ''}>%</option>
              <option value="flat" ${doc.discountType === 'flat' ? 'selected' : ''}>Flat</option>
            </select>
          </span>
          <span class="num-val text-danger">−${BB.utils.esc(BB.utils.fmtMoney(calc.docDiscount))}</span>
        </div>
        ${doc.taxMode === 'GST' ? (calc.isInterState
          ? `<div class="totals-row"><span class="text-secondary">IGST</span><span class="num-val">${BB.utils.esc(BB.utils.fmtMoney(calc.igst))}</span></div>`
          : `<div class="totals-row"><span class="text-secondary">CGST</span><span class="num-val">${BB.utils.esc(BB.utils.fmtMoney(calc.cgst))}</span></div>
             <div class="totals-row"><span class="text-secondary">SGST</span><span class="num-val">${BB.utils.esc(BB.utils.fmtMoney(calc.sgst))}</span></div>`)
          : (doc.taxMode === 'SIMPLE' ? `<div class="totals-row"><span class="text-secondary">Tax</span><span class="num-val">${BB.utils.esc(BB.utils.fmtMoney(calc.simpleTax))}</span></div>` : '')}
        <div class="totals-row">
          <span class="text-secondary flex items-center gap-8">
            Shipping
            <input type="number" step="0.01" min="0" id="deShipping" value="${doc.shipping || 0}" class="form-control num" style="width:90px;height:28px;font-size:12px;" />
          </span>
          <span class="num-val">${BB.utils.esc(BB.utils.fmtMoney(calc.shipping))}</span>
        </div>
        <div class="totals-row">
          <span class="text-secondary flex items-center gap-8">
            Adjustment
            <input type="number" step="0.01" id="deAdj" value="${doc.adjustment || 0}" class="form-control num" style="width:90px;height:28px;font-size:12px;" />
          </span>
          <span class="num-val">${BB.utils.esc(BB.utils.fmtMoney(calc.adjustment))}</span>
        </div>
        <div class="totals-row">
          <label class="text-secondary flex items-center gap-8" style="cursor:pointer;">
            <input type="checkbox" id="deRound" ${doc.roundOff !== false ? 'checked' : ''} /> Round Off
          </label>
          <span class="num-val">${calc.roundOffAmt >= 0 ? '+' : ''}${BB.utils.esc(BB.utils.fmtMoney(calc.roundOffAmt))}</span>
        </div>
        <div class="totals-row grand-total">
          <span>Total (${BB.utils.esc(org.currency || 'INR')})</span>
          <span class="num-val">${BB.utils.esc(BB.utils.fmtMoney(calc.total))}</span>
        </div>
        <div class="fs-12 text-muted mt-8" style="text-align:right;font-style:italic;">${BB.utils.esc(BB.utils.amountInWords(calc.total))}</div>
      `;

      box.querySelector('#deDiscVal').oninput = e => { doc.discountValue = Number(e.target.value) || 0; drawTotals(el); };
      box.querySelector('#deDiscType').onchange = e => { doc.discountType = e.target.value; drawTotals(el); };
      box.querySelector('#deShipping').oninput = e => { doc.shipping = Number(e.target.value) || 0; drawTotals(el); };
      box.querySelector('#deAdj').oninput = e => { doc.adjustment = Number(e.target.value) || 0; drawTotals(el); };
      box.querySelector('#deRound').onchange = e => { doc.roundOff = e.target.checked; drawTotals(el); };
    };

    const saveDoc = (statusOverride, close) => {
      if (!doc.customerId) {
        BB.ui.toast('Please select a customer.', 'error');
        return;
      }
      const validItems = doc.items.filter(l => (l.name || '').trim() && Number(l.qty) > 0);
      if (!validItems.length) {
        BB.ui.toast('Add at least one item with a name and quantity.', 'error');
        return;
      }
      doc.items = validItems;
      if (statusOverride) doc.status = statusOverride;

      if (existing) {
        const idx = BB.store.state[collectionKey].findIndex(x => x.id === existing.id);
        if (idx >= 0) BB.store.state[collectionKey][idx] = doc;
        if (isInv) BB.store.syncInvoiceStatus(doc.id);
        BB.ui.toast(`${titleWord} ${doc.number} updated`, 'success');
      } else {
        doc.id = BB.utils.uid(kind);
        BB.store.state[collectionKey].unshift(doc);
        if (doc.number === BB.store.nextNumber(kind)) BB.store.consumeNumber(kind);
        // Decrease stock for Goods when invoicing
        if (isInv) {
          doc.items.forEach(l => {
            if (l.itemId) {
              const it = BB.store.getItem(l.itemId);
              if (it && it.type === 'Goods' && it.stock !== null && it.stock !== undefined) {
                it.stock = Math.max(0, Number(it.stock) - Number(l.qty));
              }
            }
          });
        }
        const cust = BB.store.getCustomer(doc.customerId);
        BB.store.log(`Created ${titleWord.toLowerCase()} ${doc.number} for ${cust ? cust.name : 'customer'}`, '#2563eb');
        BB.ui.toast(`${titleWord} ${doc.number} created`, 'success');
      }
      BB.store.save();
      close();
      if (opts.onSaved) opts.onSaved(doc);
      else if (isInv) this.openInvoiceDetail(doc.id);
      else BB.app.rerender();
    };

    BB.ui.openModal({
      title: existing ? `Edit ${titleWord} ${existing.number}` : `New ${titleWord}`,
      size: 'xl',
      body: renderModalBody(),
      footer: `
        <button class="btn" id="deCancel">Cancel</button>
        ${!existing || doc.status === 'draft' ? `<button class="btn" id="deSaveDraft">Save as Draft</button>` : ''}
        <button class="btn btn-primary" id="deSaveSend">${existing ? 'Save Changes' : (isInv ? 'Save & Send' : 'Save ' + titleWord)}</button>
      `,
      onMount: (el, close) => {
        drawLines(el);
        drawTotals(el);

        el.querySelector('#deCancel').onclick = close;
        const draftBtn = el.querySelector('#deSaveDraft');
        if (draftBtn) draftBtn.onclick = () => saveDoc('draft', close);
        el.querySelector('#deSaveSend').onclick = () => saveDoc(existing ? null : (isInv ? 'sent' : (isCN ? 'open' : 'sent')), close);

        el.querySelector('#deCustomer').onchange = e => {
          doc.customerId = e.target.value;
          const cust = BB.store.getCustomer(doc.customerId);
          if (cust && cust.state) {
            doc.placeOfSupply = cust.state;
            el.querySelector('#dePOS').value = cust.state;
          }
          if (cust && isInv && !existing && cust.paymentTerms !== undefined) {
            doc.dueDate = BB.utils.addDays(doc.date, Number(cust.paymentTerms) || 0);
            const dEl = el.querySelector('#deDueDate');
            if (dEl) dEl.value = doc.dueDate;
          }
          drawTotals(el);
        };
        el.querySelector('#deQuickAddCust').onclick = () => {
          const box = el.querySelector('#deInlineCustBox');
          box.classList.toggle('hidden');
          if (!box.classList.contains('hidden')) el.querySelector('#deIcName').focus();
        };
        el.querySelector('#deIcSave').onclick = () => {
          const name = el.querySelector('#deIcName').value.trim();
          if (!name) { BB.ui.toast('Enter customer name', 'error'); return; }
          const state = el.querySelector('#deIcState').value;
          const gstin = el.querySelector('#deIcGstin').value.trim().toUpperCase();
          const newCust = {
            id: BB.utils.uid('cust'),
            name,
            company: '',
            email: '',
            phone: '',
            gstin,
            state,
            address: '',
            paymentTerms: 15,
            creditLimit: ''
          };
          BB.store.state.customers.unshift(newCust);
          BB.store.save();
          const sel = el.querySelector('#deCustomer');
          const opt = document.createElement('option');
          opt.value = newCust.id;
          opt.textContent = `${newCust.name} (${newCust.state})`;
          sel.insertBefore(opt, sel.options[1] || null);
          sel.value = newCust.id;
          doc.customerId = newCust.id;
          doc.placeOfSupply = newCust.state;
          el.querySelector('#dePOS').value = newCust.state;
          el.querySelector('#deInlineCustBox').classList.add('hidden');
          el.querySelector('#deIcName').value = '';
          el.querySelector('#deIcGstin').value = '';
          drawTotals(el);
          BB.ui.toast(`Customer "${newCust.name}" added`, 'success');
        };
        el.querySelector('#deNumber').oninput = e => doc.number = e.target.value;
        el.querySelector('#deTaxMode').onchange = e => {
          doc.taxMode = e.target.value;
          drawLines(el);
          drawTotals(el);
        };
        el.querySelector('#deDate').onchange = e => doc.date = e.target.value;
        const dueEl = el.querySelector('#deDueDate');
        if (dueEl) dueEl.onchange = e => { if (isInv) doc.dueDate = e.target.value; else doc.expiryDate = e.target.value; };
        const reasonEl = el.querySelector('#deReason');
        if (reasonEl) reasonEl.oninput = e => doc.reason = e.target.value;
        el.querySelector('#dePOS').onchange = e => { doc.placeOfSupply = e.target.value; drawTotals(el); };
        el.querySelector('#deNotes').oninput = e => doc.notes = e.target.value;
        el.querySelector('#deTerms').oninput = e => doc.terms = e.target.value;
        el.querySelector('#deAddLine').onclick = () => {
          doc.items.push({ itemId: '', name: '', desc: '', hsn: '', qty: 1, unit: 'Pcs', rate: 0, discount: 0, discountType: 'percent', taxRate: doc.taxMode === 'NONE' ? 0 : 18 });
          drawLines(el);
          drawTotals(el);
        };
      }
    });
  },

  openInvoiceEditor(opts) {
    this.openDocumentEditor('invoice', opts);
  },

  /* ===================== ESTIMATES ===================== */
  renderEstimates(container) {
    const all = BB.store.state.estimates.map(e => ({ est: e, calc: BB.utils.calcDocument(e, BB.store.state.settings.org), cust: BB.store.getCustomer(e.customerId) }));
    const filtered = all.filter(x => this.estTab === 'all' || x.est.status === this.estTab);

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Estimates / Quotes</h1>
          <p class="page-subtitle">Send quotes and convert accepted estimates to invoices in one click</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" id="newEstBtn">${BB.icons.plus(14)} New Estimate</button>
        </div>
      </div>

      <div class="card">
        <div class="tabs">
          ${[['all', 'All'], ['draft', 'Draft'], ['sent', 'Sent'], ['accepted', 'Accepted'], ['invoiced', 'Invoiced'], ['declined', 'Declined']].map(([k, lbl]) => {
            const cnt = k === 'all' ? all.length : all.filter(x => x.est.status === k).length;
            return `<button class="tab-btn ${this.estTab === k ? 'active' : ''}" data-etab="${k}">${lbl} <span class="tab-count">${cnt}</span></button>`;
          }).join('')}
        </div>
        <div class="table-wrap">
          ${filtered.length ? `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Estimate #</th>
                  <th>Customer</th>
                  <th>Expiry</th>
                  <th>Status</th>
                  <th class="num">Amount</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(({ est, calc, cust }) => `
                  <tr>
                    <td class="text-muted">${BB.utils.fmtDate(est.date)}</td>
                    <td class="fw-600 text-primary">${BB.utils.esc(est.number)}</td>
                    <td>${BB.utils.esc(cust ? cust.name : '—')}</td>
                    <td class="text-muted">${BB.utils.fmtDate(est.expiryDate)}</td>
                    <td>${BB.ui.badge(est.status)}</td>
                    <td class="num fw-600">${BB.utils.esc(BB.utils.fmtMoney(calc.total))}</td>
                    <td class="text-right">
                      <div class="row-actions">
                        <button class="btn btn-xs" data-ms="${est.id}" title="Progress / Milestone Billing">${BB.icons.layers(12)} Milestones</button>
                        ${est.status !== 'invoiced' ? `<button class="btn btn-xs btn-primary" data-conv="${est.id}">Convert</button>` : ''}
                        <button class="icon-btn" title="Share on WhatsApp" data-wa-e="${est.id}" style="color:#059669;">${BB.icons.whatsapp(15)}</button>
                        <button class="icon-btn" title="Print / PDF" data-print-e="${est.id}">${BB.icons.printer(15)}</button>
                        <button class="icon-btn" title="Edit" data-edit-e="${est.id}">${BB.icons.edit(15)}</button>
                        <button class="icon-btn" title="Delete" data-del-e="${est.id}" style="color:var(--danger);">${BB.icons.trash(15)}</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.quote(24), 'No estimates yet', 'Create quotes for prospects and convert them into invoices.')}
        </div>
      </div>
    `;

    container.querySelector('#newEstBtn').onclick = () => this.openDocumentEditor('estimate');
    container.querySelectorAll('[data-etab]').forEach(b => b.onclick = () => { this.estTab = b.dataset.etab; this.renderEstimates(container); });
    container.querySelectorAll('[data-ms]').forEach(b => b.onclick = () => BB.pages.milestones.open(b.dataset.ms));
    container.querySelectorAll('[data-wa-e]').forEach(b => b.onclick = () => BB.share.whatsappEstimate(b.dataset.waE));
    container.querySelectorAll('[data-print-e]').forEach(b => b.onclick = () => BB.print.openDocument('estimate', b.dataset.printE));
    container.querySelectorAll('[data-edit-e]').forEach(b => b.onclick = () => this.openDocumentEditor('estimate', { id: b.dataset.editE }));
    container.querySelectorAll('[data-conv]').forEach(b => b.onclick = () => {
      const est = BB.store.getEstimate(b.dataset.conv);
      const inv = {
        id: BB.utils.uid('inv'),
        number: BB.store.nextNumber('invoice'),
        customerId: est.customerId,
        date: BB.utils.today(),
        dueDate: BB.utils.addDays(BB.utils.today(), 15),
        placeOfSupply: est.placeOfSupply,
        taxMode: est.taxMode,
        status: 'sent',
        items: JSON.parse(JSON.stringify(est.items)),
        discountType: est.discountType,
        discountValue: est.discountValue,
        shipping: est.shipping,
        adjustment: est.adjustment,
        roundOff: est.roundOff,
        notes: est.notes,
        terms: BB.store.state.settings.org.defaultTerms,
        amountPaid: 0
      };
      BB.store.consumeNumber('invoice');
      BB.store.state.invoices.unshift(inv);
      est.status = 'invoiced';
      BB.store.log(`Converted ${est.number} to invoice ${inv.number}`, '#059669');
      BB.store.save();
      BB.ui.toast(`Converted to Invoice ${inv.number}!`, 'success');
      this.openInvoiceDetail(inv.id);
    });
    container.querySelectorAll('[data-del-e]').forEach(b => b.onclick = () => {
      const est = BB.store.getEstimate(b.dataset.delE);
      BB.ui.confirm('Delete Estimate', `Delete estimate ${est.number}?`, () => {
        BB.store.state.estimates = BB.store.state.estimates.filter(x => x.id !== est.id);
        BB.store.save();
        BB.ui.toast('Estimate deleted', 'success');
        this.renderEstimates(container);
      }, { danger: true, okText: 'Delete' });
    });
  },

  /* ===================== PAYMENTS RECEIVED ===================== */
  renderPayments(container) {
    const payments = [...BB.store.state.paymentsReceived].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const totalRecv = BB.utils.round2(payments.reduce((s, p) => s + (Number(p.amount) || 0), 0));

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Payments Received</h1>
          <p class="page-subtitle">Track customer payments and generate payment receipts</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" id="newPayBtn">${BB.icons.plus(14)} Record Payment</button>
        </div>
      </div>

      <div class="card">
        <div class="table-toolbar">
          <span class="fw-600 fs-13">All Receipts (${payments.length})</span>
          <span class="fs-13 fw-700 text-success tabular">Total Received: ${BB.utils.esc(BB.utils.fmtMoney(totalRecv))}</span>
        </div>
        <div class="table-wrap">
          ${payments.length ? `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Payment #</th>
                  <th>Customer</th>
                  <th>Invoice #</th>
                  <th>Mode</th>
                  <th>Reference</th>
                  <th class="num">Amount</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${payments.map(p => {
                  const cust = BB.store.getCustomer(p.customerId);
                  const inv = BB.store.getInvoice(p.invoiceId);
                  return `<tr>
                    <td class="text-muted">${BB.utils.fmtDate(p.date)}</td>
                    <td class="fw-600">${BB.utils.esc(p.number)}</td>
                    <td>${BB.utils.esc(cust ? cust.name : '—')}</td>
                    <td>${inv ? `<span class="doc-link" data-open-inv="${inv.id}">${BB.utils.esc(inv.number)}</span>` : '—'}</td>
                    <td>${BB.utils.esc(p.mode)}</td>
                    <td class="text-muted fs-12">${BB.utils.esc(p.reference || '—')}</td>
                    <td class="num fw-600 text-success">${BB.utils.esc(BB.utils.fmtMoney(p.amount))}</td>
                    <td class="text-right">
                      <div class="row-actions">
                        <button class="icon-btn" title="Print Receipt" data-print-p="${p.id}">${BB.icons.printer(15)}</button>
                        <button class="icon-btn" title="Delete" data-del-p="${p.id}" style="color:var(--danger);">${BB.icons.trash(15)}</button>
                      </div>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.wallet(24), 'No payments recorded yet', 'Record payments against open invoices to update balances.')}
        </div>
      </div>
    `;

    container.querySelector('#newPayBtn').onclick = () => this.openRecordPaymentModal({});
    container.querySelectorAll('[data-open-inv]').forEach(el => el.onclick = () => this.openInvoiceDetail(el.dataset.openInv));
    container.querySelectorAll('[data-print-p]').forEach(b => b.onclick = () => BB.print.openReceipt(b.dataset.printP));
    container.querySelectorAll('[data-del-p]').forEach(b => b.onclick = () => {
      const p = BB.store.state.paymentsReceived.find(x => x.id === b.dataset.delP);
      BB.ui.confirm('Delete Payment', `Delete payment ${p.number}? The linked invoice balance will be restored.`, () => {
        BB.store.state.paymentsReceived = BB.store.state.paymentsReceived.filter(x => x.id !== p.id);
        if (p.invoiceId) BB.store.syncInvoiceStatus(p.invoiceId);
        BB.store.save();
        BB.ui.toast('Payment deleted', 'success');
        this.renderPayments(container);
      }, { danger: true, okText: 'Delete' });
    });
  },

  openRecordPaymentModal(opts, onSaved) {
    opts = opts || {};
    const openInvoices = BB.store.state.invoices
      .map(inv => ({ inv, info: BB.store.invoiceInfo(inv), cust: BB.store.getCustomer(inv.customerId) }))
      .filter(x => x.inv.status !== 'void' && x.info.balance > 0);

    if (!openInvoices.length) {
      BB.ui.toast('All invoices are already paid!', 'warning');
      return;
    }

    const selected = opts.invoiceId
      ? (openInvoices.find(x => x.inv.id === opts.invoiceId) || openInvoices[0])
      : openInvoices[0];

    BB.ui.openModal({
      title: 'Record Payment Received',
      size: 'sm',
      body: `
        <form id="payForm" class="form-grid">
          <div class="form-group full">
            <label class="form-label">Invoice <span class="req">*</span></label>
            <select class="form-control" name="invoiceId" id="payInvSel">
              ${openInvoices.map(({ inv, info, cust }) => `
                <option value="${inv.id}" data-bal="${info.balance}" ${inv.id === selected.inv.id ? 'selected' : ''}>
                  ${BB.utils.esc(inv.number)} — ${BB.utils.esc(cust ? cust.name : '')} (Due: ${BB.utils.fmtMoney(info.balance)})
                </option>
              `).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Amount Received <span class="req">*</span></label>
            <input class="form-control num" type="number" step="0.01" min="0.01" name="amount" id="payAmt" required value="${selected.info.balance}" />
          </div>
          <div class="form-group">
            <label class="form-label">Payment Date</label>
            <input class="form-control" type="date" name="date" required value="${BB.utils.today()}" />
          </div>
          <div class="form-group full">
            <label class="form-label">Payment Mode</label>
            <select class="form-control" name="mode">
              ${BB.PAYMENT_MODES.map(m => `<option value="${BB.utils.esc(m)}">${BB.utils.esc(m)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">Deposit To Account</label>
            <select class="form-control" name="accountId">
              ${BB.store.state.bankAccounts.map(a => `<option value="${a.id}">${BB.utils.esc(a.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">Reference # (UTR / Cheque / Txn ID)</label>
            <input class="form-control" name="reference" placeholder="Optional" />
          </div>
          <div class="form-group full">
            <label class="form-label">Notes</label>
            <input class="form-control" name="notes" placeholder="Optional note" />
          </div>
        </form>
      `,
      footer: `<button class="btn" id="pCancel">Cancel</button><button class="btn btn-success" id="pSave">Record Payment</button>`,
      onMount: (el, close) => {
        el.querySelector('#pCancel').onclick = close;
        const form = el.querySelector('#payForm');
        form.invoiceId.onchange = () => {
          const opt = form.invoiceId.options[form.invoiceId.selectedIndex];
          form.amount.value = opt.dataset.bal || 0;
        };
        el.querySelector('#pSave').onclick = () => {
          if (!form.reportValidity()) return;
          const inv = BB.store.getInvoice(form.invoiceId.value);
          if (!inv) return;
          const num = BB.store.nextNumber('payment');
          BB.store.consumeNumber('payment');
          const pay = {
            id: BB.utils.uid('pay'),
            number: num,
            customerId: inv.customerId,
            invoiceId: inv.id,
            date: form.date.value,
            amount: BB.utils.round2(Number(form.amount.value) || 0),
            mode: form.mode.value,
            accountId: form.accountId.value,
            reference: form.reference.value.trim(),
            notes: form.notes.value.trim()
          };
          BB.store.state.paymentsReceived.unshift(pay);
          if (inv.status === 'draft') inv.status = 'sent';
          BB.store.syncInvoiceStatus(inv.id);
          BB.store.log(`Received ${BB.utils.fmtMoney(pay.amount)} against ${inv.number}`, '#059669');
          BB.store.save();
          BB.ui.toast(`Payment ${pay.number} recorded`, 'success');
          close();
          if (onSaved) onSaved(pay);
          else BB.app.rerender();
        };
      }
    });
  },

  /* ===================== CREDIT NOTES ===================== */
  renderCreditNotes(container) {
    const notes = BB.store.state.creditNotes.map(cn => ({ cn, calc: BB.utils.calcDocument(cn, BB.store.state.settings.org), cust: BB.store.getCustomer(cn.customerId) }));

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Credit Notes</h1>
          <p class="page-subtitle">Issue refunds, sales returns &amp; credit adjustments</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" id="newCnBtn">${BB.icons.plus(14)} New Credit Note</button>
        </div>
      </div>
      <div class="card">
        <div class="table-wrap">
          ${notes.length ? `
            <table class="data-table">
              <thead>
                <tr><th>Date</th><th>Credit Note #</th><th>Customer</th><th>Reason</th><th>Status</th><th class="num">Amount</th><th class="text-right">Actions</th></tr>
              </thead>
              <tbody>
                ${notes.map(({ cn, calc, cust }) => `
                  <tr>
                    <td class="text-muted">${BB.utils.fmtDate(cn.date)}</td>
                    <td class="fw-600 text-primary">${BB.utils.esc(cn.number)}</td>
                    <td>${BB.utils.esc(cust ? cust.name : '—')}</td>
                    <td class="text-muted">${BB.utils.esc(cn.reason || '—')}</td>
                    <td>${BB.ui.badge(cn.status || 'open')}</td>
                    <td class="num fw-600">${BB.utils.esc(BB.utils.fmtMoney(calc.total))}</td>
                    <td class="text-right">
                      <div class="row-actions">
                        <button class="icon-btn" title="Print / PDF" data-print-cn="${cn.id}">${BB.icons.printer(15)}</button>
                        <button class="icon-btn" title="Edit" data-edit-cn="${cn.id}">${BB.icons.edit(15)}</button>
                        <button class="icon-btn" title="Delete" data-del-cn="${cn.id}" style="color:var(--danger);">${BB.icons.trash(15)}</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.creditNote(24), 'No credit notes yet', 'Issue credit notes for customer returns or billing adjustments.')}
        </div>
      </div>
    `;

    container.querySelector('#newCnBtn').onclick = () => this.openDocumentEditor('credit');
    container.querySelectorAll('[data-print-cn]').forEach(b => b.onclick = () => BB.print.openDocument('credit', b.dataset.printCn));
    container.querySelectorAll('[data-edit-cn]').forEach(b => b.onclick = () => this.openDocumentEditor('credit', { id: b.dataset.editCn }));
    container.querySelectorAll('[data-del-cn]').forEach(b => b.onclick = () => {
      const cn = BB.store.state.creditNotes.find(x => x.id === b.dataset.delCn);
      BB.ui.confirm('Delete Credit Note', `Delete credit note ${cn.number}?`, () => {
        BB.store.state.creditNotes = BB.store.state.creditNotes.filter(x => x.id !== cn.id);
        BB.store.save();
        BB.ui.toast('Credit note deleted', 'success');
        this.renderCreditNotes(container);
      }, { danger: true, okText: 'Delete' });
    });
  }
};
