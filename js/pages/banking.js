/* BillBooks — Banking & Cash Management */
window.BB = window.BB || {};
BB.pages = BB.pages || {};

BB.pages.banking = {
  selectedAccountId: 'all',

  render(container) {
    const accounts = BB.store.state.bankAccounts;
    const totalBal = BB.utils.round2(accounts.reduce((s, a) => s + BB.store.bankBalance(a.id), 0));

    // Unified ledger across payments, expenses & manual bank transactions
    const txns = [];
    BB.store.state.paymentsReceived.forEach(p => {
      const c = BB.store.getCustomer(p.customerId);
      txns.push({ id: p.id, date: p.date, accountId: p.accountId, type: 'Inflow', desc: `Payment ${p.number} — ${c ? c.name : 'Customer'}`, ref: p.reference || p.mode, amount: Number(p.amount) || 0, manual: false });
    });
    BB.store.state.paymentsMade.forEach(p => {
      const v = BB.store.getVendor(p.vendorId);
      txns.push({ id: p.id, date: p.date, accountId: p.accountId, type: 'Outflow', desc: `Bill Payment ${p.number} — ${v ? v.name : 'Vendor'}`, ref: p.reference || p.mode, amount: -(Number(p.amount) || 0), manual: false });
    });
    BB.store.state.expenses.forEach(e => {
      txns.push({ id: e.id, date: e.date, accountId: e.accountId, type: 'Outflow', desc: `Expense: ${e.category}${e.notes ? ' (' + e.notes + ')' : ''}`, ref: e.reference || e.mode, amount: -BB.store.expenseTotal(e), manual: false });
    });
    BB.store.state.bankTransactions.forEach(t => {
      if (t.type === 'transfer') {
        const fromAcc = BB.store.getBank(t.accountId);
        const toAcc = BB.store.getBank(t.toAccountId);
        if (this.selectedAccountId === 'all' || this.selectedAccountId === t.accountId) {
          txns.push({ id: t.id, date: t.date, accountId: t.accountId, type: 'Transfer', desc: `Transfer to ${toAcc ? toAcc.name : 'Account'}${t.description ? ' — ' + t.description : ''}`, ref: t.reference || '', amount: -(Number(t.amount) || 0), manual: true });
        }
        if (this.selectedAccountId === t.toAccountId) {
          txns.push({ id: t.id, date: t.date, accountId: t.toAccountId, type: 'Transfer', desc: `Transfer from ${fromAcc ? fromAcc.name : 'Account'}${t.description ? ' — ' + t.description : ''}`, ref: t.reference || '', amount: Number(t.amount) || 0, manual: true });
        }
      } else {
        txns.push({
          id: t.id, date: t.date, accountId: t.accountId,
          type: t.type === 'deposit' ? 'Deposit' : 'Withdrawal',
          desc: t.description || (t.type === 'deposit' ? 'Manual Deposit' : 'Manual Withdrawal'),
          ref: t.reference || '',
          amount: t.type === 'deposit' ? (Number(t.amount) || 0) : -(Number(t.amount) || 0),
          manual: true
        });
      }
    });

    const filtered = txns
      .filter(t => this.selectedAccountId === 'all' || t.accountId === this.selectedAccountId)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Banking</h1>
          <p class="page-subtitle">Bank &amp; cash accounts with live balances from payments and expenses</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-sm" id="reconCsvBtn">${BB.icons.upload(14)} Reconcile CSV</button>
          <button class="btn btn-sm" id="addTxnBtn">${BB.icons.repeat(14)} Record Transaction</button>
          <button class="btn btn-primary btn-sm" id="addBankBtn">${BB.icons.plus(14)} Add Account</button>
        </div>
      </div>

      <div class="grid-3">
        <div class="kpi-card" style="cursor:pointer;${this.selectedAccountId === 'all' ? 'border-color:var(--primary);background:var(--primary-soft);' : ''}" data-acc="all">
          <div>
            <div class="kpi-label">All Cash &amp; Bank</div>
            <div class="kpi-value">${BB.utils.esc(BB.utils.fmtMoney(totalBal))}</div>
            <div class="kpi-meta">${accounts.length} account${accounts.length === 1 ? '' : 's'}</div>
          </div>
          <div class="kpi-icon" style="background:#fff;color:var(--primary);">${BB.icons.landmark(18)}</div>
        </div>
        ${accounts.map(acc => {
          const bal = BB.store.bankBalance(acc.id);
          const active = this.selectedAccountId === acc.id;
          return `<div class="kpi-card" style="cursor:pointer;${active ? 'border-color:var(--primary);background:var(--primary-soft);' : ''}" data-acc="${acc.id}">
            <div style="min-width:0;">
              <div class="kpi-label" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${BB.utils.esc(acc.name)}</div>
              <div class="kpi-value ${bal < 0 ? 'text-danger' : ''}">${BB.utils.esc(BB.utils.fmtMoney(bal))}</div>
              <div class="kpi-meta">${BB.utils.esc(acc.type)}${acc.accountNo ? ' • ' + BB.utils.esc(acc.accountNo) : ''}</div>
            </div>
            <div class="kpi-icon" style="background:#fff;color:${acc.type === 'Cash' ? 'var(--success)' : 'var(--primary)'};">${acc.type === 'Cash' ? BB.icons.wallet(18) : BB.icons.landmark(18)}</div>
          </div>`;
        }).join('')}
      </div>

      <div class="card mt-16">
        <div class="card-header">
          <h3 class="card-title">Transaction Ledger</h3>
          <span class="fs-12 text-muted">${filtered.length} entries</span>
        </div>
        <div class="table-wrap">
          ${filtered.length ? `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Account</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Reference</th>
                  <th class="num">Amount</th>
                  <th class="text-right"></th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(t => {
                  const acc = BB.store.getBank(t.accountId);
                  return `<tr>
                    <td class="text-muted">${BB.utils.fmtDate(t.date)}</td>
                    <td class="fw-500">${BB.utils.esc(acc ? acc.name : '—')}</td>
                    <td><span class="badge ${t.amount >= 0 ? 'badge-paid' : 'badge-overdue'}">${BB.utils.esc(t.type)}</span></td>
                    <td>${BB.utils.esc(t.desc)}</td>
                    <td class="text-muted fs-12">${BB.utils.esc(t.ref || '—')}</td>
                    <td class="num fw-600 ${t.amount >= 0 ? 'text-success' : 'text-danger'}">${t.amount >= 0 ? '+' : ''}${BB.utils.esc(BB.utils.fmtMoney(t.amount))}</td>
                    <td class="text-right">
                      ${t.manual ? `<button class="icon-btn" title="Delete" data-del-bt="${t.id}" style="color:var(--danger);">${BB.icons.trash(14)}</button>` : ''}
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.landmark(24), 'No transactions yet', 'Payments, expenses, and manual transfers will appear here.')}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-acc]').forEach(el => {
      el.onclick = () => { this.selectedAccountId = el.dataset.acc; this.render(container); };
    });
    container.querySelector('#reconCsvBtn').onclick = () => BB.pages.bankRecon.open();
    container.querySelector('#addBankBtn').onclick = () => this.openAccountModal();
    container.querySelector('#addTxnBtn').onclick = () => this.openTransactionModal();
    container.querySelectorAll('[data-del-bt]').forEach(btn => {
      btn.onclick = () => {
        BB.ui.confirm('Delete Transaction', 'Remove this manual bank transaction?', () => {
          BB.store.state.bankTransactions = BB.store.state.bankTransactions.filter(x => x.id !== btn.dataset.delBt);
          BB.store.save();
          BB.ui.toast('Transaction deleted', 'success');
          this.render(container);
        }, { danger: true, okText: 'Delete' });
      };
    });
  },

  openAccountModal() {
    BB.ui.openModal({
      title: 'Add Bank or Cash Account',
      size: 'sm',
      body: `
        <form id="bankForm" class="form-grid">
          <div class="form-group full">
            <label class="form-label">Account Name <span class="req">*</span></label>
            <input class="form-control" name="name" required placeholder="e.g. ICICI Current Account" />
          </div>
          <div class="form-group">
            <label class="form-label">Type</label>
            <select class="form-control" name="type">
              <option value="Bank">Bank Account</option>
              <option value="Cash">Cash Account</option>
              <option value="Credit Card">Credit Card</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Opening Balance</label>
            <input class="form-control" type="number" step="0.01" name="openingBalance" value="0" />
          </div>
          <div class="form-group">
            <label class="form-label">Account # (last 4)</label>
            <input class="form-control" name="accountNo" placeholder="•••• 1234" />
          </div>
          <div class="form-group">
            <label class="form-label">IFSC Code</label>
            <input class="form-control" name="ifsc" placeholder="Optional" />
          </div>
        </form>
      `,
      footer: `<button class="btn" id="bCancel">Cancel</button><button class="btn btn-primary" id="bSave">Add Account</button>`,
      onMount: (el, close) => {
        el.querySelector('#bCancel').onclick = close;
        const form = el.querySelector('#bankForm');
        el.querySelector('#bSave').onclick = () => {
          if (!form.reportValidity()) return;
          BB.store.state.bankAccounts.push({
            id: BB.utils.uid('bank'),
            name: form.name.value.trim(),
            type: form.type.value,
            accountNo: form.accountNo.value.trim(),
            ifsc: form.ifsc.value.trim(),
            openingBalance: Number(form.openingBalance.value) || 0,
            isDefault: false
          });
          BB.store.save();
          BB.ui.toast('Account added', 'success');
          close();
          BB.app.rerender();
        };
      }
    });
  },

  openTransactionModal() {
    const accounts = BB.store.state.bankAccounts;
    BB.ui.openModal({
      title: 'Record Bank Transaction',
      size: 'sm',
      body: `
        <form id="btForm" class="form-grid">
          <div class="form-group">
            <label class="form-label">Type</label>
            <select class="form-control" name="type">
              <option value="deposit">Deposit (Inflow)</option>
              <option value="withdrawal">Withdrawal (Outflow)</option>
              <option value="transfer">Transfer Between Accounts</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Date</label>
            <input class="form-control" type="date" name="date" value="${BB.utils.today()}" required />
          </div>
          <div class="form-group full">
            <label class="form-label">Account</label>
            <select class="form-control" name="accountId">
              ${accounts.map(a => `<option value="${a.id}">${BB.utils.esc(a.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group full hidden" id="btToGroup">
            <label class="form-label">Transfer To Account</label>
            <select class="form-control" name="toAccountId">
              ${accounts.map((a, i) => `<option value="${a.id}" ${i === 1 ? 'selected' : ''}>${BB.utils.esc(a.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Amount <span class="req">*</span></label>
            <input class="form-control" type="number" step="0.01" min="0.01" name="amount" required />
          </div>
          <div class="form-group">
            <label class="form-label">Reference #</label>
            <input class="form-control" name="reference" placeholder="Optional" />
          </div>
          <div class="form-group full">
            <label class="form-label">Description</label>
            <input class="form-control" name="description" placeholder="e.g. Owner capital deposit" />
          </div>
        </form>
      `,
      footer: `<button class="btn" id="btCancel">Cancel</button><button class="btn btn-primary" id="btSave">Save</button>`,
      onMount: (el, close) => {
        el.querySelector('#btCancel').onclick = close;
        const form = el.querySelector('#btForm');
        form.type.onchange = () => {
          el.querySelector('#btToGroup').classList.toggle('hidden', form.type.value !== 'transfer');
        };
        el.querySelector('#btSave').onclick = () => {
          if (!form.reportValidity()) return;
          if (form.type.value === 'transfer' && form.accountId.value === form.toAccountId.value) {
            BB.ui.toast('Select two different accounts for transfer.', 'error');
            return;
          }
          BB.store.state.bankTransactions.unshift({
            id: BB.utils.uid('bt'),
            type: form.type.value,
            date: form.date.value,
            accountId: form.accountId.value,
            toAccountId: form.type.value === 'transfer' ? form.toAccountId.value : '',
            amount: Number(form.amount.value) || 0,
            reference: form.reference.value.trim(),
            description: form.description.value.trim()
          });
          BB.store.save();
          BB.ui.toast('Transaction recorded', 'success');
          close();
          BB.app.rerender();
        };
      }
    });
  }
};
