/* BillBooks — Financial & GST Reports */
window.BB = window.BB || {};
BB.pages = BB.pages || {};

BB.pages.reports = {
  activeReport: 'pnl',
  fromDate: '',
  toDate: '',

  render(container) {
    if (!this.fromDate) this.fromDate = BB.utils.addDays(BB.utils.today(), -180);
    if (!this.toDate) this.toDate = BB.utils.today();

    const reportsList = [
      { id: 'pnl', title: 'Profit & Loss', desc: 'Income, expenses & net profit summary' },
      { id: 'balance_sheet', title: 'Balance Sheet', desc: 'Assets, liabilities & equity position' },
      { id: 'trial_balance', title: 'Trial Balance', desc: 'Debit vs credit across account heads' },
      { id: 'forecast', title: 'Cash-Flow Forecast', desc: 'Projected 30 / 60 / 90-day cash balance' },
      { id: 'gst', title: 'GST / Tax Summary', desc: 'GSTR-1 style CGST, SGST, IGST & ITC breakdown' },
      { id: 'aging', title: 'Receivables Aging', desc: 'Unpaid invoices by overdue bucket' },
      { id: 'sales_cust', title: 'Sales by Customer', desc: 'Revenue & balance ranked by customer' },
      { id: 'sales_item', title: 'Sales by Item', desc: 'Units sold & revenue by product/service' },
      { id: 'expenses_cat', title: 'Expenses by Category', desc: 'Operating costs grouped by category' }
    ];

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Reports</h1>
          <p class="page-subtitle">Real-time financial statements, aging &amp; GST tax summaries</p>
        </div>
        <div class="page-actions">
          <div class="flex items-center gap-8">
            <input type="date" class="form-control" id="repFrom" value="${this.fromDate}" style="width:142px;height:33px;font-size:12.5px;" />
            <span class="text-muted fs-12">to</span>
            <input type="date" class="form-control" id="repTo" value="${this.toDate}" style="width:142px;height:33px;font-size:12.5px;" />
          </div>
          <button class="btn btn-sm" id="repCsvBtn">${BB.icons.download(14)} Export CSV</button>
          <button class="btn btn-sm" id="repPrintBtn">${BB.icons.printer(14)} Print</button>
        </div>
      </div>

      <div class="report-card-grid mb-16">
        ${reportsList.map(r => `
          <button class="report-nav-card ${this.activeReport === r.id ? 'active' : ''}" data-rep="${r.id}">
            <div class="fw-600 fs-13" style="color:${this.activeReport === r.id ? 'var(--primary)' : 'var(--text)'};">${BB.utils.esc(r.title)}</div>
            <div class="fs-12 text-muted">${BB.utils.esc(r.desc)}</div>
          </button>
        `).join('')}
      </div>

      <div class="card" id="reportOutput"></div>
    `;

    container.querySelectorAll('[data-rep]').forEach(btn => {
      btn.onclick = () => { this.activeReport = btn.dataset.rep; this.render(container); };
    });
    container.querySelector('#repFrom').onchange = e => { this.fromDate = e.target.value; this.render(container); };
    container.querySelector('#repTo').onchange = e => { this.toDate = e.target.value; this.render(container); };
    container.querySelector('#repPrintBtn').onclick = () => window.print();

    const out = container.querySelector('#reportOutput');
    let csvPayload = null;
    if (this.activeReport === 'pnl') csvPayload = this._renderPnL(out);
    else if (this.activeReport === 'balance_sheet') csvPayload = BB.pages.reportsPro.renderBalanceSheet(out);
    else if (this.activeReport === 'trial_balance') csvPayload = BB.pages.reportsPro.renderTrialBalance(out);
    else if (this.activeReport === 'forecast') csvPayload = BB.pages.reportsPro.renderForecast(out);
    else if (this.activeReport === 'gst') csvPayload = this._renderGST(out);
    else if (this.activeReport === 'aging') csvPayload = this._renderAging(out);
    else if (this.activeReport === 'sales_cust') csvPayload = this._renderSalesByCustomer(out);
    else if (this.activeReport === 'sales_item') csvPayload = this._renderSalesByItem(out);
    else if (this.activeReport === 'expenses_cat') csvPayload = this._renderExpensesByCat(out);

    container.querySelector('#repCsvBtn').onclick = () => {
      if (csvPayload) {
        BB.utils.exportCSV(csvPayload.filename, csvPayload.headers, csvPayload.rows);
        BB.ui.toast('Report exported to CSV', 'success');
      }
    };
  },

  _inRange(dateStr) {
    if (!dateStr) return true;
    return (!this.fromDate || dateStr >= this.fromDate) && (!this.toDate || dateStr <= this.toDate);
  },

  _renderPnL(el) {
    const s = BB.store.state;
    const invoices = s.invoices.filter(i => i.status !== 'void' && i.status !== 'draft' && this._inRange(i.date));
    const revenue = BB.utils.round2(invoices.reduce((sum, i) => sum + BB.store.invoiceInfo(i).calc.taxableTotal, 0));
    const taxCollected = BB.utils.round2(invoices.reduce((sum, i) => sum + BB.store.invoiceInfo(i).calc.totalTax, 0));

    const creditNotes = s.creditNotes.filter(c => this._inRange(c.date));
    const creditTotal = BB.utils.round2(creditNotes.reduce((sum, c) => sum + BB.utils.calcDocument(c, s.settings.org).taxableTotal, 0));
    const netIncome = BB.utils.round2(revenue - creditTotal);

    const catMap = {};
    s.expenses.filter(e => this._inRange(e.date)).forEach(e => {
      catMap[e.category] = BB.utils.round2((catMap[e.category] || 0) + (Number(e.amount) || 0));
    });
    const billsTotal = BB.utils.round2(s.bills.filter(b => b.status !== 'void' && this._inRange(b.date)).reduce((sum, b) => sum + BB.store.billInfo(b).calc.taxableTotal, 0));
    if (billsTotal > 0) catMap['Vendor Bills (Purchases)'] = billsTotal;

    const expRows = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
    const totalExp = BB.utils.round2(expRows.reduce((sum, r) => sum + r[1], 0));
    const netProfit = BB.utils.round2(netIncome - totalExp);

    el.innerHTML = `
      <div class="card-header">
        <div>
          <h3 class="card-title">Profit &amp; Loss Statement</h3>
          <div class="card-subtitle">${BB.utils.fmtDate(this.fromDate)} — ${BB.utils.fmtDate(this.toDate)} (Accrual, excl. GST)</div>
        </div>
        <span class="badge ${netProfit >= 0 ? 'badge-paid' : 'badge-overdue'}">Net Margin: ${netIncome > 0 ? ((netProfit / netIncome) * 100).toFixed(1) : '0.0'}%</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Account</th><th class="num">Total</th></tr></thead>
          <tbody>
            <tr><td class="fw-700" style="background:var(--surface-subtle);" colspan="2">OPERATING INCOME</td></tr>
            <tr><td style="padding-left:28px;">Sales / Invoice Revenue (${invoices.length} invoices)</td><td class="num fw-600">${BB.utils.fmtMoney(revenue)}</td></tr>
            ${creditTotal > 0 ? `<tr><td style="padding-left:28px;">Less: Credit Notes (${creditNotes.length})</td><td class="num text-danger">−${BB.utils.fmtMoney(creditTotal)}</td></tr>` : ''}
            <tr><td class="fw-700">Total Operating Income</td><td class="num fw-700 text-primary">${BB.utils.fmtMoney(netIncome)}</td></tr>
            <tr><td class="fw-700" style="background:var(--surface-subtle);" colspan="2">OPERATING EXPENSES</td></tr>
            ${expRows.length ? expRows.map(([c, v]) => `<tr><td style="padding-left:28px;">${BB.utils.esc(c)}</td><td class="num">${BB.utils.fmtMoney(v)}</td></tr>`).join('') : `<tr><td style="padding-left:28px;" class="text-muted">No expenses in selected range</td><td class="num">0.00</td></tr>`}
            <tr><td class="fw-700">Total Operating Expenses</td><td class="num fw-700 text-danger">${BB.utils.fmtMoney(totalExp)}</td></tr>
          </tbody>
          <tfoot>
            <tr>
              <td style="font-size:15px;">Net Profit / (Loss)</td>
              <td class="num ${netProfit >= 0 ? 'text-success' : 'text-danger'}" style="font-size:16px;">${BB.utils.fmtMoney(netProfit)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div style="padding:12px 18px;font-size:12px;color:var(--text-muted);border-top:1px solid var(--border);">
        Note: GST / Output Tax collected on sales during this period (${BB.utils.fmtMoney(taxCollected)}) is excluded from revenue per standard accounting practice.
      </div>
    `;

    return {
      filename: 'profit-and-loss.csv',
      headers: ['Section', 'Account', 'Amount'],
      rows: [
        ['Income', 'Sales Revenue', revenue],
        ['Income', 'Less Credit Notes', -creditTotal],
        ...expRows.map(([c, v]) => ['Expense', c, v]),
        ['Summary', 'Net Profit', netProfit]
      ]
    };
  },

  _renderGST(el) {
    const s = BB.store.state;
    const invoices = s.invoices.filter(i => i.status !== 'void' && i.status !== 'draft' && this._inRange(i.date));
    const rateMap = {};
    let totTaxable = 0, totCgst = 0, totSgst = 0, totIgst = 0, totTax = 0;

    invoices.forEach(inv => {
      const calc = BB.utils.calcDocument(inv, s.settings.org);
      calc.rateSummary.forEach(r => {
        const k = String(r.rate);
        if (!rateMap[k]) rateMap[k] = { rate: r.rate, taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0 };
        rateMap[k].taxable = BB.utils.round2(rateMap[k].taxable + r.taxable);
        rateMap[k].cgst = BB.utils.round2(rateMap[k].cgst + r.cgst);
        rateMap[k].sgst = BB.utils.round2(rateMap[k].sgst + r.sgst);
        rateMap[k].igst = BB.utils.round2(rateMap[k].igst + r.igst);
        rateMap[k].tax = BB.utils.round2(rateMap[k].tax + r.tax);
      });
      totTaxable += calc.taxableTotal;
      totCgst += calc.cgst;
      totSgst += calc.sgst;
      totIgst += calc.igst;
      totTax += calc.totalTax;
    });

    // Input tax credit estimate from bills & expenses
    let inputTax = 0;
    s.bills.filter(b => b.status !== 'void' && this._inRange(b.date)).forEach(b => {
      inputTax += BB.utils.calcDocument(b, s.settings.org).totalTax;
    });
    s.expenses.filter(e => this._inRange(e.date)).forEach(e => {
      inputTax += (Number(e.amount) || 0) * ((Number(e.taxRate) || 0) / 100);
    });
    inputTax = BB.utils.round2(inputTax);
    const rows = Object.values(rateMap).sort((a, b) => a.rate - b.rate);

    el.innerHTML = `
      <div class="card-header">
        <div>
          <h3 class="card-title">GST / Output Tax Summary (GSTR-1 Style)</h3>
          <div class="card-subtitle">${BB.utils.fmtDate(this.fromDate)} — ${BB.utils.fmtDate(this.toDate)} &bull; ${invoices.length} invoices</div>
        </div>
      </div>
      <div class="card-body">
        <div class="grid-4 mb-16">
          <div class="kpi-card"><div><div class="kpi-label">Output CGST</div><div class="kpi-value" style="font-size:18px;">${BB.utils.fmtMoney(totCgst)}</div></div></div>
          <div class="kpi-card"><div><div class="kpi-label">Output SGST</div><div class="kpi-value" style="font-size:18px;">${BB.utils.fmtMoney(totSgst)}</div></div></div>
          <div class="kpi-card"><div><div class="kpi-label">Output IGST</div><div class="kpi-value" style="font-size:18px;">${BB.utils.fmtMoney(totIgst)}</div></div></div>
          <div class="kpi-card"><div><div class="kpi-label">Net Tax Liability (est.)</div><div class="kpi-value text-primary" style="font-size:18px;">${BB.utils.fmtMoney(Math.max(0, totTax - inputTax))}</div><div class="kpi-meta">ITC: ${BB.utils.fmtMoney(inputTax)}</div></div></div>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Tax Slab</th><th class="num">Taxable Value</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">IGST</th><th class="num">Total Output Tax</th></tr></thead>
          <tbody>
            ${rows.map(r => `<tr>
              <td class="fw-600">${r.rate}% GST</td>
              <td class="num">${BB.utils.fmtMoney(r.taxable)}</td>
              <td class="num">${BB.utils.fmtMoney(r.cgst)}</td>
              <td class="num">${BB.utils.fmtMoney(r.sgst)}</td>
              <td class="num">${BB.utils.fmtMoney(r.igst)}</td>
              <td class="num fw-600">${BB.utils.fmtMoney(r.tax)}</td>
            </tr>`).join('')}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td class="num">${BB.utils.fmtMoney(totTaxable)}</td>
              <td class="num">${BB.utils.fmtMoney(totCgst)}</td>
              <td class="num">${BB.utils.fmtMoney(totSgst)}</td>
              <td class="num">${BB.utils.fmtMoney(totIgst)}</td>
              <td class="num">${BB.utils.fmtMoney(totTax)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;

    return {
      filename: 'gst-tax-summary.csv',
      headers: ['Tax Rate %', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total Tax'],
      rows: rows.map(r => [r.rate, r.taxable, r.cgst, r.sgst, r.igst, r.tax])
    };
  },

  _renderAging(el) {
    const today = BB.utils.today();
    const buckets = {};
    BB.store.state.invoices
      .filter(i => i.status !== 'void' && i.status !== 'draft')
      .forEach(inv => {
        const info = BB.store.invoiceInfo(inv);
        if (info.balance <= 0) return;
        const cust = BB.store.getCustomer(inv.customerId);
        const cname = cust ? cust.name : 'Unknown';
        if (!buckets[cname]) buckets[cname] = { name: cname, current: 0, d1_15: 0, d16_30: 0, d31_45: 0, d45p: 0, total: 0 };
        const days = inv.dueDate ? BB.utils.daysBetween(inv.dueDate, today) : 0;
        if (days <= 0) buckets[cname].current += info.balance;
        else if (days <= 15) buckets[cname].d1_15 += info.balance;
        else if (days <= 30) buckets[cname].d16_30 += info.balance;
        else if (days <= 45) buckets[cname].d31_45 += info.balance;
        else buckets[cname].d45p += info.balance;
        buckets[cname].total += info.balance;
      });
    const rows = Object.values(buckets).sort((a, b) => b.total - a.total);
    el.innerHTML = `
      <div class="card-header"><h3 class="card-title">Receivables Aging Summary (as of ${BB.utils.fmtDate(today)})</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Customer</th><th class="num">Current</th><th class="num">1–15 Days</th><th class="num">16–30 Days</th><th class="num">31–45 Days</th><th class="num">45+ Days</th><th class="num">Total Due</th></tr></thead>
          <tbody>
            ${rows.length ? rows.map(r => `<tr>
              <td class="fw-600">${BB.utils.esc(r.name)}</td>
              <td class="num">${BB.utils.fmtMoney(r.current)}</td>
              <td class="num ${r.d1_15 ? 'text-warning' : 'text-muted'}">${BB.utils.fmtMoney(r.d1_15)}</td>
              <td class="num ${r.d16_30 ? 'text-warning' : 'text-muted'}">${BB.utils.fmtMoney(r.d16_30)}</td>
              <td class="num ${r.d31_45 ? 'text-danger' : 'text-muted'}">${BB.utils.fmtMoney(r.d31_45)}</td>
              <td class="num ${r.d45p ? 'text-danger fw-600' : 'text-muted'}">${BB.utils.fmtMoney(r.d45p)}</td>
              <td class="num fw-700">${BB.utils.fmtMoney(r.total)}</td>
            </tr>`).join('') : `<tr><td colspan="7" class="text-center text-muted" style="padding:28px;">No unpaid invoices!</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
    return {
      filename: 'receivables-aging.csv',
      headers: ['Customer', 'Current', '1-15 Days', '16-30 Days', '31-45 Days', '45+ Days', 'Total'],
      rows: rows.map(r => [r.name, r.current, r.d1_15, r.d16_30, r.d31_45, r.d45p, r.total])
    };
  },

  _renderSalesByCustomer(el) {
    const map = {};
    BB.store.state.invoices
      .filter(i => i.status !== 'void' && i.status !== 'draft' && this._inRange(i.date))
      .forEach(inv => {
        const cust = BB.store.getCustomer(inv.customerId);
        const name = cust ? cust.name : 'Unknown';
        const info = BB.store.invoiceInfo(inv);
        if (!map[name]) map[name] = { name, count: 0, sales: 0, total: 0, balance: 0 };
        map[name].count++;
        map[name].sales += info.calc.taxableTotal;
        map[name].total += info.total;
        map[name].balance += info.balance;
      });
    const rows = Object.values(map).sort((a, b) => b.total - a.total);
    el.innerHTML = `
      <div class="card-header"><h3 class="card-title">Sales by Customer</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Customer</th><th class="num">Invoices</th><th class="num">Sales (excl. Tax)</th><th class="num">Total (incl. Tax)</th><th class="num">Balance Due</th></tr></thead>
          <tbody>
            ${rows.map(r => `<tr>
              <td class="fw-600">${BB.utils.esc(r.name)}</td>
              <td class="num">${r.count}</td>
              <td class="num">${BB.utils.fmtMoney(r.sales)}</td>
              <td class="num fw-600">${BB.utils.fmtMoney(r.total)}</td>
              <td class="num ${r.balance > 0 ? 'text-danger' : 'text-muted'}">${BB.utils.fmtMoney(r.balance)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
    return {
      filename: 'sales-by-customer.csv',
      headers: ['Customer', 'Invoices', 'Sales Excl Tax', 'Total Incl Tax', 'Balance Due'],
      rows: rows.map(r => [r.name, r.count, r.sales, r.total, r.balance])
    };
  },

  _renderSalesByItem(el) {
    const map = {};
    BB.store.state.invoices
      .filter(i => i.status !== 'void' && i.status !== 'draft' && this._inRange(i.date))
      .forEach(inv => {
        BB.utils.calcDocument(inv, BB.store.state.settings.org).items.forEach(l => {
          const k = l.name || 'Unnamed Item';
          if (!map[k]) map[k] = { name: k, hsn: l.hsn || '—', qty: 0, revenue: 0 };
          map[k].qty += Number(l.qty) || 0;
          map[k].revenue = BB.utils.round2(map[k].revenue + l.adjTaxable);
        });
      });
    const rows = Object.values(map).sort((a, b) => b.revenue - a.revenue);
    el.innerHTML = `
      <div class="card-header"><h3 class="card-title">Sales by Item</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Item / Service</th><th>HSN/SAC</th><th class="num">Quantity Sold</th><th class="num">Avg Price</th><th class="num">Revenue (excl. Tax)</th></tr></thead>
          <tbody>
            ${rows.map(r => `<tr>
              <td class="fw-600">${BB.utils.esc(r.name)}</td>
              <td class="tabular text-muted">${BB.utils.esc(r.hsn)}</td>
              <td class="num">${r.qty}</td>
              <td class="num">${BB.utils.fmtMoney(r.qty > 0 ? r.revenue / r.qty : 0)}</td>
              <td class="num fw-600">${BB.utils.fmtMoney(r.revenue)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
    return {
      filename: 'sales-by-item.csv',
      headers: ['Item', 'HSN/SAC', 'Qty Sold', 'Revenue Excl Tax'],
      rows: rows.map(r => [r.name, r.hsn, r.qty, r.revenue])
    };
  },

  _renderExpensesByCat(el) {
    const map = {};
    BB.store.state.expenses.filter(e => this._inRange(e.date)).forEach(e => {
      if (!map[e.category]) map[e.category] = { cat: e.category, count: 0, total: 0 };
      map[e.category].count++;
      map[e.category].total = BB.utils.round2(map[e.category].total + BB.store.expenseTotal(e));
    });
    const rows = Object.values(map).sort((a, b) => b.total - a.total);
    const grand = BB.utils.round2(rows.reduce((s, r) => s + r.total, 0));
    el.innerHTML = `
      <div class="card-header"><h3 class="card-title">Expenses by Category</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Category</th><th class="num">Transactions</th><th class="num">Share</th><th class="num">Total (incl. Tax)</th></tr></thead>
          <tbody>
            ${rows.map(r => `<tr>
              <td class="fw-600">${BB.utils.esc(r.cat)}</td>
              <td class="num">${r.count}</td>
              <td class="num text-muted">${grand > 0 ? ((r.total / grand) * 100).toFixed(1) : '0.0'}%</td>
              <td class="num fw-600">${BB.utils.fmtMoney(r.total)}</td>
            </tr>`).join('')}
          </tbody>
          <tfoot><tr><td colspan="3">Total Expenses</td><td class="num">${BB.utils.fmtMoney(grand)}</td></tr></tfoot>
        </table>
      </div>
    `;
    return {
      filename: 'expenses-by-category.csv',
      headers: ['Category', 'Count', 'Total'],
      rows: rows.map(r => [r.cat, r.count, r.total])
    };
  }
};
