/* BillBooks — Dashboard (Zoho Books inspired home overview) */
window.BB = window.BB || {};
BB.pages = BB.pages || {};

BB.pages.dashboard = {
  render(container) {
    const s = BB.store.state;
    const rec = BB.store.getReceivablesSummary();
    const pay = BB.store.getPayablesSummary();
    const months = BB.utils.lastNMonths(6);
    const monthLabels = months.map(m => BB.utils.monthLabel(m));

    // Income (invoices excluding draft/void) & Expense (expenses + bills) by month
    const incomeByMonth = months.map(m => {
      return BB.utils.round2(
        s.invoices
          .filter(i => i.status !== 'draft' && i.status !== 'void' && BB.utils.monthKey(i.date) === m)
          .reduce((sum, i) => sum + BB.store.invoiceInfo(i).total, 0)
      );
    });
    const expenseByMonth = months.map(m => {
      const e1 = s.expenses.filter(e => BB.utils.monthKey(e.date) === m).reduce((sum, e) => sum + BB.store.expenseTotal(e), 0);
      const e2 = s.bills.filter(b => b.status !== 'void' && BB.utils.monthKey(b.date) === m).reduce((sum, b) => sum + BB.store.billInfo(b).total, 0);
      return BB.utils.round2(e1 + e2);
    });

    // Cash Flow (Payments Received - Payments Made - Direct Expenses)
    const cashInByMonth = months.map(m =>
      BB.utils.round2(s.paymentsReceived.filter(p => BB.utils.monthKey(p.date) === m).reduce((sum, p) => sum + (Number(p.amount) || 0), 0))
    );
    const cashOutByMonth = months.map(m => {
      const pm = s.paymentsMade.filter(p => BB.utils.monthKey(p.date) === m).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      const ex = s.expenses.filter(e => BB.utils.monthKey(e.date) === m).reduce((sum, e) => sum + BB.store.expenseTotal(e), 0);
      return BB.utils.round2(pm + ex);
    });
    const netCashByMonth = months.map((_, i) => BB.utils.round2(cashInByMonth[i] - cashOutByMonth[i]));

    const totalCashIn = BB.utils.round2(cashInByMonth.reduce((a, b) => a + b, 0));
    const totalCashOut = BB.utils.round2(cashOutByMonth.reduce((a, b) => a + b, 0));
    const netCashFlow = BB.utils.round2(totalCashIn - totalCashOut);

    const totalIncome6m = BB.utils.round2(incomeByMonth.reduce((a, b) => a + b, 0));
    const totalExpense6m = BB.utils.round2(expenseByMonth.reduce((a, b) => a + b, 0));
    const netProfit6m = BB.utils.round2(totalIncome6m - totalExpense6m);

    // Top Expenses by category
    const expCatMap = {};
    s.expenses.forEach(e => {
      const k = e.category || 'Other Expenses';
      expCatMap[k] = (expCatMap[k] || 0) + BB.store.expenseTotal(e);
    });
    const topExpenses = Object.entries(expCatMap)
      .map(([label, value]) => ({ label, value: BB.utils.round2(value) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    // Bank balances
    const bankRows = s.bankAccounts.map(acc => {
      const bal = BB.store.bankBalance(acc.id);
      return `<div class="bank-row">
        <div class="flex items-center gap-12" style="min-width:0;">
          <div class="bank-icon">${acc.type === 'Cash' ? BB.icons.wallet(16) : BB.icons.landmark(16)}</div>
          <div style="min-width:0;">
            <div class="fw-600 fs-13" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${BB.utils.esc(acc.name)}</div>
            <div class="fs-12 text-muted">${BB.utils.esc(acc.type)}${acc.accountNo ? ' • ' + BB.utils.esc(acc.accountNo) : ''}</div>
          </div>
        </div>
        <div class="num fw-700 ${bal < 0 ? 'text-danger' : ''}">${BB.utils.esc(BB.utils.fmtMoney(bal))}</div>
      </div>`;
    }).join('');
    const totalBankBal = BB.utils.round2(s.bankAccounts.reduce((sum, a) => sum + BB.store.bankBalance(a.id), 0));

    // Recent invoices
    const recentInvoices = [...s.invoices]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 5);

    const recCurPct = rec.total > 0 ? Math.round((rec.current / rec.total) * 100) : 0;
    const recOvdPct = rec.total > 0 ? 100 - recCurPct : 0;
    const payCurPct = pay.total > 0 ? Math.round((pay.current / pay.total) * 100) : 0;
    const payOvdPct = pay.total > 0 ? 100 - payCurPct : 0;

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>${BB.utils.esc(s.settings.org.name || 'Dashboard')}</h1>
          <p class="page-subtitle">${BB.utils.esc(s.settings.org.tagline || 'Financial Overview')} &bull; Billing &amp; GST Dashboard</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-sm" id="dashNewExp">${BB.icons.plus(14)} Record Expense</button>
          <button class="btn btn-sm" id="dashNewCust">${BB.icons.users(14)} Add Customer</button>
          <button class="btn btn-primary btn-sm" id="dashNewInv">${BB.icons.plus(14)} New Invoice</button>
        </div>
      </div>

      <!-- Receivables & Payables Hero Cards (Zoho Books signature row) -->
      <div class="grid-dashboard-top">
        <div class="summary-hero-card">
          <div class="summary-hero-header">
            <span class="summary-hero-title">Total Receivables</span>
            <button class="btn btn-ghost btn-xs text-primary" id="dashGoInv">+ New Invoice</button>
          </div>
          <div class="summary-hero-label">Total Unpaid Invoices: <strong class="tabular">${BB.utils.esc(BB.utils.fmtMoney(rec.total))}</strong></div>
          <div class="progress-track">
            ${rec.total > 0
              ? `<div class="progress-fill-blue" style="width:${recCurPct}%"></div><div class="progress-fill-red" style="width:${recOvdPct}%"></div>`
              : `<div class="progress-fill-green" style="width:100%;opacity:0.25"></div>`}
          </div>
          <div class="summary-hero-split">
            <div>
              <div class="summary-metric-label" style="color:var(--primary);">Current</div>
              <div class="summary-metric-val">${BB.utils.esc(BB.utils.fmtMoney(rec.current))}</div>
            </div>
            <div class="summary-divider"></div>
            <div>
              <div class="summary-metric-label" style="color:var(--danger);">Overdue</div>
              <div class="summary-metric-val ${rec.overdue > 0 ? 'text-danger' : ''}">${BB.utils.esc(BB.utils.fmtMoney(rec.overdue))}</div>
            </div>
          </div>
        </div>

        <div class="summary-hero-card">
          <div class="summary-hero-header">
            <span class="summary-hero-title">Total Payables</span>
            <button class="btn btn-ghost btn-xs text-primary" id="dashGoBill">+ New Bill</button>
          </div>
          <div class="summary-hero-label">Total Unpaid Bills: <strong class="tabular">${BB.utils.esc(BB.utils.fmtMoney(pay.total))}</strong></div>
          <div class="progress-track">
            ${pay.total > 0
              ? `<div class="progress-fill-amber" style="width:${payCurPct}%"></div><div class="progress-fill-red" style="width:${payOvdPct}%"></div>`
              : `<div class="progress-fill-green" style="width:100%;opacity:0.25"></div>`}
          </div>
          <div class="summary-hero-split">
            <div>
              <div class="summary-metric-label" style="color:var(--warning);">Current</div>
              <div class="summary-metric-val">${BB.utils.esc(BB.utils.fmtMoney(pay.current))}</div>
            </div>
            <div class="summary-divider"></div>
            <div>
              <div class="summary-metric-label" style="color:var(--danger);">Overdue</div>
              <div class="summary-metric-val ${pay.overdue > 0 ? 'text-danger' : ''}">${BB.utils.esc(BB.utils.fmtMoney(pay.overdue))}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="grid-4 mt-16">
        <div class="kpi-card">
          <div>
            <div class="kpi-label">6-Month Billed Sales</div>
            <div class="kpi-value">${BB.utils.esc(BB.utils.fmtMoney(totalIncome6m))}</div>
            <div class="kpi-meta">${s.invoices.filter(i => i.status !== 'void' && i.status !== 'draft').length} active invoices</div>
          </div>
          <div class="kpi-icon" style="background:var(--primary-soft);color:var(--primary);">${BB.icons.trendingUp(18)}</div>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">6-Month Expenses</div>
            <div class="kpi-value">${BB.utils.esc(BB.utils.fmtMoney(totalExpense6m))}</div>
            <div class="kpi-meta">${s.expenses.length} expenses &bull; ${s.bills.length} bills</div>
          </div>
          <div class="kpi-icon" style="background:var(--warning-soft);color:var(--warning);">${BB.icons.wallet(18)}</div>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Net Profit (6M)</div>
            <div class="kpi-value ${netProfit6m >= 0 ? 'text-success' : 'text-danger'}">${BB.utils.esc(BB.utils.fmtMoney(netProfit6m))}</div>
            <div class="kpi-meta">${totalIncome6m > 0 ? ((netProfit6m / totalIncome6m) * 100).toFixed(1) : '0.0'}% margin</div>
          </div>
          <div class="kpi-icon" style="background:var(--success-soft);color:var(--success);">${BB.icons.dollar(18)}</div>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Cash &amp; Bank Balance</div>
            <div class="kpi-value">${BB.utils.esc(BB.utils.fmtMoney(totalBankBal))}</div>
            <div class="kpi-meta">${s.bankAccounts.length} linked accounts</div>
          </div>
          <div class="kpi-icon" style="background:var(--purple-soft);color:var(--purple);">${BB.icons.landmark(18)}</div>
        </div>
      </div>

      <!-- Charts Row -->
      <div class="grid-dashboard-main mt-16">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Cash Flow</h3>
              <div class="card-subtitle">Net cash movement over the last 6 months</div>
            </div>
            <button class="btn btn-ghost btn-xs text-primary" data-nav="banking">View Banking</button>
          </div>
          <div class="card-body">
            ${BB.charts.areaChart({ labels: monthLabels, data: netCashByMonth, color: '#2563eb', height: 220 })}
          </div>
          <div class="cashflow-summary-row">
            <div>
              <div class="fs-12 text-muted">Incoming (+)</div>
              <div class="fw-700 text-success tabular" style="font-size:15px;">${BB.utils.esc(BB.utils.fmtMoney(totalCashIn))}</div>
            </div>
            <div>
              <div class="fs-12 text-muted">Outgoing (−)</div>
              <div class="fw-700 text-danger tabular" style="font-size:15px;">${BB.utils.esc(BB.utils.fmtMoney(totalCashOut))}</div>
            </div>
            <div>
              <div class="fs-12 text-muted">Net Cash Flow (=)</div>
              <div class="fw-700 tabular ${netCashFlow >= 0 ? 'text-primary' : 'text-danger'}" style="font-size:15px;">${BB.utils.esc(BB.utils.fmtMoney(netCashFlow))}</div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Top Expenses</h3>
              <div class="card-subtitle">Breakdown by category</div>
            </div>
            <button class="btn btn-ghost btn-xs text-primary" data-nav="expenses">All Expenses</button>
          </div>
          <div class="card-body">
            ${BB.charts.donutChart(topExpenses)}
          </div>
        </div>
      </div>

      <!-- Income vs Expense + Bank Accounts -->
      <div class="grid-dashboard-main mt-16">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Income vs. Expense</h3>
              <div class="card-subtitle">Accrual view (last 6 months)</div>
            </div>
            <div class="chart-legend">
              <span><span class="legend-dot" style="background:#2563eb;"></span>Income</span>
              <span><span class="legend-dot" style="background:#f59e0b;"></span>Expense</span>
            </div>
          </div>
          <div class="card-body">
            ${BB.charts.barChart({
              labels: monthLabels,
              seriesA: { name: 'Income', data: incomeByMonth, color: '#2563eb' },
              seriesB: { name: 'Expense', data: expenseByMonth, color: '#f59e0b' },
              height: 225
            })}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Bank &amp; Cash Accounts</h3>
            <button class="btn btn-ghost btn-xs text-primary" data-nav="banking">Manage</button>
          </div>
          <div class="card-body-flush">${bankRows}</div>
          <div style="padding:12px 18px;border-top:1px solid var(--border);background:var(--surface-subtle);display:flex;justify-content:space-between;align-items:center;">
            <span class="fs-12 fw-600 text-secondary">Total Available</span>
            <span class="fw-700 tabular">${BB.utils.esc(BB.utils.fmtMoney(totalBankBal))}</span>
          </div>
        </div>
      </div>

      <!-- Recent Invoices + Activity -->
      <div class="grid-dashboard-main mt-16">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Recent Invoices</h3>
            <button class="btn btn-ghost btn-xs text-primary" data-nav="invoices">View All</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th class="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${recentInvoices.length ? recentInvoices.map(inv => {
                  const cust = BB.store.getCustomer(inv.customerId);
                  const info = BB.store.invoiceInfo(inv);
                  return `<tr class="clickable" data-open-inv="${inv.id}">
                    <td><span class="doc-link">${BB.utils.esc(inv.number)}</span></td>
                    <td>${BB.utils.esc(cust ? cust.name : '—')}</td>
                    <td class="text-muted">${BB.utils.fmtDate(inv.date)}</td>
                    <td>${BB.ui.badge(info.status)}</td>
                    <td class="num fw-600">${BB.utils.esc(BB.utils.fmtMoney(info.total))}</td>
                  </tr>`;
                }).join('') : `<tr><td colspan="5" class="text-center text-muted" style="padding:26px;">No invoices yet. Create your first invoice!</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Recent Activity</h3>
          </div>
          <div class="card-body-flush">
            ${s.activity.slice(0, 6).map(a => `
              <div class="activity-item">
                <span class="activity-dot" style="background:${BB.utils.esc(a.color || '#2563eb')};"></span>
                <div>
                  <div class="fs-13">${BB.utils.esc(a.text)}</div>
                  <div class="fs-12 text-muted">${BB.utils.fmtDate(a.time)}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    container.querySelector('#dashNewInv').onclick = () => BB.pages.sales.openInvoiceEditor();
    container.querySelector('#dashGoInv').onclick = () => BB.pages.sales.openInvoiceEditor();
    container.querySelector('#dashNewCust').onclick = () => BB.pages.sales.openCustomerModal();
    container.querySelector('#dashNewExp').onclick = () => BB.pages.purchases.openExpenseModal();
    container.querySelector('#dashGoBill').onclick = () => BB.pages.purchases.openBillEditor();

    container.querySelectorAll('[data-nav]').forEach(btn => {
      btn.onclick = () => BB.app.navigate(btn.dataset.nav);
    });
    container.querySelectorAll('[data-open-inv]').forEach(tr => {
      tr.onclick = () => BB.pages.sales.openInvoiceDetail(tr.dataset.openInv);
    });
  }
};
