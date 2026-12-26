/* Patel Techlink Integrators — Phase 3: Projects & Timesheets, Bank CSV Reconciliation, Balance Sheet, Trial Balance & Cash-Flow Forecast */
window.BB = window.BB || {};
BB.pages = BB.pages || {};

/* ===================== PROJECTS, TIMESHEETS & PROFITABILITY ===================== */
BB.pages.projects = {
  selectedId: null,

  _projectStats(proj) {
    const s = BB.store.state;
    const invoices = s.invoices.filter(i => i.status !== 'void' && (i.projectId === proj.id || (i.reference && i.reference.toLowerCase().includes((proj.code || '').toLowerCase()) && proj.code)));
    const revenue = BB.utils.round2(invoices.reduce((sum, i) => sum + BB.store.invoiceInfo(i).calc.taxableTotal, 0));
    const billedIncl = BB.utils.round2(invoices.reduce((sum, i) => sum + BB.store.invoiceInfo(i).total, 0));

    const expenses = s.expenses.filter(e => e.projectId === proj.id);
    const expCost = BB.utils.round2(expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0));

    const logs = (s.timesheets || []).filter(t => t.projectId === proj.id);
    const totalHours = BB.utils.round2(logs.reduce((sum, t) => sum + (Number(t.hours) || 0), 0));
    const unbilledLogs = logs.filter(t => t.billable && !t.billed);
    const unbilledHours = BB.utils.round2(unbilledLogs.reduce((sum, t) => sum + (Number(t.hours) || 0), 0));
    const unbilledValue = BB.utils.round2(unbilledHours * (Number(proj.hourlyRate) || 0));
    const laborCost = BB.utils.round2(logs.reduce((sum, t) => sum + (Number(t.hours) || 0) * (Number(proj.costRate) || 0), 0));

    const totalCost = BB.utils.round2(expCost + laborCost);
    const profit = BB.utils.round2(revenue - totalCost);
    const margin = revenue > 0 ? (profit / revenue) * 100 : 0;

    return { invoices, revenue, billedIncl, expenses, expCost, logs, totalHours, unbilledLogs, unbilledHours, unbilledValue, laborCost, totalCost, profit, margin };
  },

  render(container) {
    const projects = BB.store.state.projects || [];
    if (this.selectedId) {
      const p = projects.find(x => x.id === this.selectedId);
      if (p) { this._renderDetail(container, p); return; }
      this.selectedId = null;
    }

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Projects &amp; Timesheets</h1>
          <p class="page-subtitle">Track installation &amp; commissioning budgets, engineer hours, billable time &amp; profit</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-sm" id="projLogTimeBtn">${BB.icons.clock(14)} Log Time</button>
          <button class="btn btn-primary btn-sm" id="projNewBtn">${BB.icons.plus(14)} New Project</button>
        </div>
      </div>

      <div class="grid-2">
        ${projects.length ? projects.map(p => {
          const cust = BB.store.getCustomer(p.customerId);
          const st = this._projectStats(p);
          const budgetPct = p.budget > 0 ? Math.min(100, Math.round((st.totalCost / p.budget) * 100)) : 0;
          return `<div class="card" style="padding:18px;cursor:pointer;" data-open-proj="${p.id}">
            <div class="flex items-center justify-between gap-8 mb-8">
              <div>
                <div class="fs-12 text-muted fw-600">${BB.utils.esc(p.code || 'PROJ')} &bull; ${BB.utils.esc(cust ? cust.name : 'Internal')}</div>
                <div class="fw-700" style="font-size:15.5px;margin-top:2px;">${BB.utils.esc(p.name)}</div>
              </div>
              <span class="badge ${p.status === 'active' ? 'badge-paid' : p.status === 'completed' ? 'badge-info' : 'badge-warning'}">${BB.utils.esc(p.status)}</span>
            </div>
            <div class="grid-3 mt-12" style="gap:10px;text-align:left;">
              <div><div class="fs-12 text-muted">Billed Rev</div><div class="fw-700 tabular">${BB.utils.fmtMoney(st.revenue)}</div></div>
              <div><div class="fs-12 text-muted">Total Cost</div><div class="fw-700 text-warning tabular">${BB.utils.fmtMoney(st.totalCost)}</div></div>
              <div><div class="fs-12 text-muted">Net Profit</div><div class="fw-700 tabular ${st.profit >= 0 ? 'text-success' : 'text-danger'}">${BB.utils.fmtMoney(st.profit)}</div></div>
            </div>
            <div class="mt-12">
              <div class="flex justify-between fs-12 text-muted mb-8" style="margin-bottom:4px;">
                <span>Budget Used: ${budgetPct}% (${BB.utils.fmtMoney(p.budget)})</span>
                <span>${st.totalHours}h logged ${st.unbilledHours > 0 ? `• <strong class="text-primary">${st.unbilledHours}h unbilled</strong>` : ''}</span>
              </div>
              <div class="progress-track" style="height:6px;margin:0;">
                <div class="${budgetPct > 90 ? 'progress-fill-red' : 'progress-fill-blue'}" style="width:${budgetPct}%;"></div>
              </div>
            </div>
          </div>`;
        }).join('') : `<div class="card" style="grid-column:1/-1;">${BB.ui.emptyState(BB.icons.briefcase(24), 'No projects yet', 'Create an installation project to track hours, costs & profitability.')}</div>`}
      </div>
    `;

    container.querySelector('#projNewBtn').onclick = () => this.openProjectModal();
    container.querySelector('#projLogTimeBtn').onclick = () => this.openTimeModal();
    container.querySelectorAll('[data-open-proj]').forEach(el => {
      el.onclick = () => { this.selectedId = el.dataset.openProj; this.render(container); };
    });
  },

  _renderDetail(container, p) {
    const cust = BB.store.getCustomer(p.customerId);
    const st = this._projectStats(p);

    container.innerHTML = `
      <div class="detail-header-bar">
        <div class="flex items-center gap-12">
          <button class="btn btn-sm" id="projBack">${BB.icons.arrowLeft(14)} Projects</button>
          <div>
            <div class="flex items-center gap-8">
              <h2 style="margin:0;font-size:19px;">${BB.utils.esc(p.name)}</h2>
              <span class="badge ${p.status === 'active' ? 'badge-paid' : 'badge-info'}">${BB.utils.esc(p.status)}</span>
            </div>
            <div class="fs-12 text-muted">${BB.utils.esc(p.code || '')} &bull; ${BB.utils.esc(cust ? cust.name : '—')} &bull; Billing Rate: ${BB.utils.fmtMoney(p.hourlyRate || 0)}/hr</div>
          </div>
        </div>
        <div class="flex gap-8 flex-wrap">
          <button class="btn btn-sm" id="pdLogTime">${BB.icons.clock(14)} Log Time</button>
          ${st.unbilledHours > 0 ? `<button class="btn btn-success btn-sm" id="pdBillHours">${BB.icons.fileText(14)} Bill ${st.unbilledHours}h (${BB.utils.fmtMoney(st.unbilledValue)})</button>` : ''}
          <button class="btn btn-sm" id="pdEdit">${BB.icons.edit(14)} Edit</button>
          <button class="btn btn-sm btn-danger-outline" id="pdDel">${BB.icons.trash(14)}</button>
        </div>
      </div>

      <div class="grid-4 mb-16">
        <div class="kpi-card"><div><div class="kpi-label">Project Budget</div><div class="kpi-value">${BB.utils.fmtMoney(p.budget)}</div></div></div>
        <div class="kpi-card"><div><div class="kpi-label">Billed Revenue (excl. Tax)</div><div class="kpi-value text-primary">${BB.utils.fmtMoney(st.revenue)}</div><div class="kpi-meta">${st.invoices.length} invoice(s)</div></div></div>
        <div class="kpi-card"><div><div class="kpi-label">Total Cost (Time + Exp)</div><div class="kpi-value text-warning">${BB.utils.fmtMoney(st.totalCost)}</div><div class="kpi-meta">${st.totalHours}h • Exp: ${BB.utils.fmtMoney(st.expCost)}</div></div></div>
        <div class="kpi-card"><div><div class="kpi-label">Net Profit / Margin</div><div class="kpi-value ${st.profit >= 0 ? 'text-success' : 'text-danger'}">${BB.utils.fmtMoney(st.profit)}</div><div class="kpi-meta">${st.margin.toFixed(1)}% margin</div></div></div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Timesheets (${st.logs.length})</h3>
          <span class="fs-12 text-muted">Unbilled: <strong>${st.unbilledHours}h</strong> (${BB.utils.fmtMoney(st.unbilledValue)})</span>
        </div>
        <div class="table-wrap">
          ${st.logs.length ? `
            <table class="data-table">
              <thead><tr><th>Date</th><th>Engineer / Staff</th><th>Task / Site Work</th><th class="num">Hours</th><th>Billable</th><th>Status</th><th class="text-right"></th></tr></thead>
              <tbody>
                ${st.logs.map(t => `<tr>
                  <td class="text-muted">${BB.utils.fmtDate(t.date)}</td>
                  <td class="fw-600">${BB.utils.esc(t.user || 'Team')}</td>
                  <td>${BB.utils.esc(t.task || '—')}</td>
                  <td class="num fw-600">${t.hours}h</td>
                  <td>${t.billable ? 'Yes' : 'No'}</td>
                  <td><span class="badge ${t.billed ? 'badge-paid' : t.billable ? 'badge-warning' : 'badge-draft'}">${t.billed ? 'Billed' : t.billable ? 'Unbilled' : 'Non-billable'}</span></td>
                  <td class="text-right"><button class="icon-btn" data-ts-del="${t.id}" style="color:var(--danger);">${BB.icons.trash(14)}</button></td>
                </tr>`).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.clock(24), 'No timesheets logged', 'Record site installation, cabling, or commissioning hours.')}
        </div>
      </div>
    `;

    container.querySelector('#projBack').onclick = () => { this.selectedId = null; this.render(container); };
    container.querySelector('#pdLogTime').onclick = () => this.openTimeModal(p.id);
    container.querySelector('#pdEdit').onclick = () => this.openProjectModal(p);
    container.querySelector('#pdDel').onclick = () => {
      BB.ui.confirm('Delete Project', `Delete project "${p.name}"?`, () => {
        BB.store.state.projects = BB.store.state.projects.filter(x => x.id !== p.id);
        this.selectedId = null;
        BB.store.save();
        this.render(container);
      }, { danger: true, okText: 'Delete' });
    };
    const billBtn = container.querySelector('#pdBillHours');
    if (billBtn) billBtn.onclick = () => {
      const org = BB.store.state.settings.org;
      const invNum = BB.store.nextNumber('invoice');
      BB.store.consumeNumber('invoice');
      const inv = {
        id: BB.utils.uid('inv'), number: invNum, customerId: p.customerId || BB.store.state.customers[0]?.id || '',
        projectId: p.id, date: BB.utils.today(), dueDate: BB.utils.addDays(BB.utils.today(), 15),
        placeOfSupply: cust ? cust.state : org.state, taxMode: org.taxMode || 'GST', status: 'sent',
        reference: `${p.code || p.name} (Timesheet Billing)`,
        items: st.unbilledLogs.map(t => ({
          itemId: '', name: `${p.name} — ${t.task || 'Site Engineering'}`,
          desc: `${t.user || 'Engineer'} on ${BB.utils.fmtDate(t.date)}`, hsn: '998311',
          qty: Number(t.hours) || 1, unit: 'Hour', rate: Number(p.hourlyRate) || 0, discount: 0, discountType: 'percent', taxRate: 18
        })),
        discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true,
        notes: `Timesheet invoice for project ${p.name}.`, terms: org.defaultTerms, amountPaid: 0
      };
      BB.store.state.invoices.unshift(inv);
      st.unbilledLogs.forEach(t => t.billed = true);
      BB.store.log(`Billed ${st.unbilledHours}h for project ${p.name} (${inv.number})`, '#059669');
      BB.store.save();
      BB.ui.toast(`Invoice ${inv.number} created for ${st.unbilledHours}h!`, 'success');
      BB.pages.sales.openInvoiceDetail(inv.id);
    };
    container.querySelectorAll('[data-ts-del]').forEach(b => b.onclick = () => {
      BB.store.state.timesheets = BB.store.state.timesheets.filter(x => x.id !== b.dataset.tsDel);
      BB.store.save();
      this.render(container);
    });
  },

  openProjectModal(existing) {
    const p = existing || { code: 'PRJ-' + (101 + (BB.store.state.projects || []).length), name: '', customerId: BB.store.state.customers[0]?.id || '', budget: 100000, hourlyRate: 1500, costRate: 600, status: 'active' };
    BB.ui.openModal({
      title: existing ? 'Edit Project' : 'New Installation / Client Project',
      size: 'md',
      body: `
        <form id="projForm" class="form-grid">
          <div class="form-group full"><label class="form-label">Project Name <span class="req">*</span></label><input class="form-control" name="name" required value="${BB.utils.esc(p.name)}" placeholder="e.g. CCTV & Network Commissioning" /></div>
          <div class="form-group"><label class="form-label">Project Code</label><input class="form-control" name="code" value="${BB.utils.esc(p.code || '')}" /></div>
          <div class="form-group"><label class="form-label">Customer</label><select class="form-control" name="customerId">${BB.store.state.customers.map(c => `<option value="${c.id}" ${p.customerId === c.id ? 'selected' : ''}>${BB.utils.esc(c.name)}</option>`).join('')}</select></div>
          <div class="form-group"><label class="form-label">Budget</label><input class="form-control num" type="number" step="100" name="budget" value="${p.budget || 0}" /></div>
          <div class="form-group"><label class="form-label">Status</label><select class="form-control" name="status"><option value="active" ${p.status === 'active' ? 'selected' : ''}>Active</option><option value="on_hold" ${p.status === 'on_hold' ? 'selected' : ''}>On Hold</option><option value="completed" ${p.status === 'completed' ? 'selected' : ''}>Completed</option></select></div>
          <div class="form-group"><label class="form-label">Hourly Billing Rate</label><input class="form-control num" type="number" step="50" name="hourlyRate" value="${p.hourlyRate || 0}" /></div>
          <div class="form-group"><label class="form-label">Internal Cost Rate / Hr</label><input class="form-control num" type="number" step="50" name="costRate" value="${p.costRate || 0}" /></div>
        </form>
      `,
      footer: `<button class="btn" id="prCancel">Cancel</button><button class="btn btn-primary" id="prSave">Save Project</button>`,
      onMount: (el, close) => {
        el.querySelector('#prCancel').onclick = close;
        const f = el.querySelector('#projForm');
        el.querySelector('#prSave').onclick = () => {
          if (!f.reportValidity()) return;
          const rec = { id: existing ? existing.id : BB.utils.uid('prj'), code: f.code.value.trim(), name: f.name.value.trim(), customerId: f.customerId.value, budget: Number(f.budget.value) || 0, hourlyRate: Number(f.hourlyRate.value) || 0, costRate: Number(f.costRate.value) || 0, status: f.status.value };
          if (existing) {
            const idx = BB.store.state.projects.findIndex(x => x.id === existing.id);
            if (idx >= 0) BB.store.state.projects[idx] = rec;
          } else BB.store.state.projects.unshift(rec);
          BB.store.save();
          close();
          BB.ui.toast('Project saved!', 'success');
          BB.app.rerender();
        };
      }
    });
  },

  openTimeModal(preProjectId) {
    const projects = BB.store.state.projects || [];
    if (!projects.length) { BB.ui.toast('Create a project first.', 'warning'); return; }
    BB.ui.openModal({
      title: 'Log Timesheet Hours',
      size: 'sm',
      body: `
        <form id="tsForm" class="form-grid">
          <div class="form-group full"><label class="form-label">Project</label><select class="form-control" name="projectId">${projects.map(p => `<option value="${p.id}" ${preProjectId === p.id ? 'selected' : ''}>${BB.utils.esc(p.name)}</option>`).join('')}</select></div>
          <div class="form-group"><label class="form-label">Date</label><input class="form-control" type="date" name="date" value="${BB.utils.today()}" required /></div>
          <div class="form-group"><label class="form-label">Hours <span class="req">*</span></label><input class="form-control num" type="number" step="0.5" min="0.5" name="hours" value="4" required /></div>
          <div class="form-group full"><label class="form-label">Engineer / Staff Name</label><input class="form-control" name="user" placeholder="e.g. Rajesh Patel" /></div>
          <div class="form-group full"><label class="form-label">Task / Site Description</label><input class="form-control" name="task" placeholder="e.g. Rack installation & cable testing" /></div>
          <div class="form-group full"><label class="flex items-center gap-8 fs-13" style="cursor:pointer;"><input type="checkbox" name="billable" checked /> Billable to client</label></div>
        </form>
      `,
      footer: `<button class="btn" id="tsCancel">Cancel</button><button class="btn btn-primary" id="tsSave">Save Time</button>`,
      onMount: (el, close) => {
        el.querySelector('#tsCancel').onclick = close;
        const f = el.querySelector('#tsForm');
        el.querySelector('#tsSave').onclick = () => {
          if (!f.reportValidity()) return;
          if (!Array.isArray(BB.store.state.timesheets)) BB.store.state.timesheets = [];
          BB.store.state.timesheets.unshift({
            id: BB.utils.uid('ts'), projectId: f.projectId.value, date: f.date.value,
            hours: Number(f.hours.value) || 0, user: f.user.value.trim() || 'Engineer',
            task: f.task.value.trim(), billable: f.billable.checked, billed: false
          });
          BB.store.save();
          close();
          BB.ui.toast('Hours logged!', 'success');
          BB.app.rerender();
        };
      }
    });
  }
};

/* ===================== BANK STATEMENT CSV AUTO-RECONCILIATION ===================== */
BB.pages.bankRecon = {
  open() {
    let rows = [];
    const matchRows = (parsed) => {
      const books = [];
      BB.store.state.paymentsReceived.forEach(p => books.push({ kind: 'Payment In', ref: p.number, date: p.date, amount: Number(p.amount) || 0 }));
      BB.store.state.paymentsMade.forEach(p => books.push({ kind: 'Bill Payment', ref: p.number, date: p.date, amount: -(Number(p.amount) || 0) }));
      BB.store.state.expenses.forEach(e => books.push({ kind: 'Expense', ref: e.category, date: e.date, amount: -BB.store.expenseTotal(e) }));

      return parsed.map(r => {
        const hit = books.find(b => {
          const amtOk = Math.abs(b.amount - r.amount) <= 1.5;
          const daysOk = Math.abs(BB.utils.daysBetween(b.date, r.date)) <= 7;
          return amtOk && daysOk;
        });
        return { ...r, matched: Boolean(hit), matchInfo: hit ? `${hit.kind} • ${hit.ref} (${BB.utils.fmtDate(hit.date)})` : '' };
      });
    };

    const draw = (el) => {
      const host = el.querySelector('#brHost');
      if (!rows.length) {
        host.innerHTML = BB.ui.emptyState(BB.icons.landmark(24), 'Upload Bank Statement (.csv)', 'Columns supported: Date, Description, Debit, Credit (or Amount). Click "Load Sample Statement" to test instant auto-matching.');
        return;
      }
      const matched = rows.filter(r => r.matched).length;
      host.innerHTML = `
        <div class="flex items-center justify-between mb-12 fs-13">
          <span><strong>${rows.length}</strong> statement rows &bull; <strong class="text-success">${matched} matched</strong> &bull; <strong class="text-warning">${rows.length - matched} unmatched</strong></span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Date</th><th>Bank Description</th><th class="num">Amount</th><th>Status</th><th>Matched Book Entry</th><th class="text-right">Action</th></tr></thead>
            <tbody>
              ${rows.map((r, i) => `<tr>
                <td class="text-muted">${BB.utils.fmtDate(r.date)}</td>
                <td>${BB.utils.esc(r.desc)}</td>
                <td class="num fw-600 ${r.amount >= 0 ? 'text-success' : 'text-danger'}">${r.amount >= 0 ? '+' : ''}${BB.utils.fmtMoney(r.amount)}</td>
                <td><span class="badge ${r.matched ? 'badge-paid' : 'badge-warning'}">${r.matched ? 'Matched' : 'Unmatched'}</span></td>
                <td class="fs-12 text-muted">${BB.utils.esc(r.matchInfo || '—')}</td>
                <td class="text-right">${!r.matched ? `<button class="btn btn-xs btn-primary" data-br-add="${i}">+ Record</button>` : '—'}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      `;
      host.querySelectorAll('[data-br-add]').forEach(btn => {
        btn.onclick = () => {
          const r = rows[Number(btn.dataset.brAdd)];
          const accId = BB.store.state.bankAccounts[0]?.id || '';
          BB.store.state.bankTransactions.unshift({
            id: BB.utils.uid('bt'), type: r.amount >= 0 ? 'deposit' : 'withdrawal',
            date: r.date, accountId: accId, amount: Math.abs(r.amount),
            description: r.desc, reference: 'BANK-CSV'
          });
          BB.store.save();
          r.matched = true;
          r.matchInfo = 'Added to Banking Ledger';
          BB.ui.toast('Entry added to Banking!', 'success');
          draw(el);
        };
      });
    };

    BB.ui.openModal({
      title: 'Bank Statement CSV Auto-Reconciliation',
      size: 'xl',
      body: `
        <div class="flex gap-8 flex-wrap mb-16">
          <label class="btn btn-primary btn-sm" style="cursor:pointer;">
            ${BB.icons.upload(14)} Upload Statement CSV
            <input type="file" id="brFile" accept=".csv,text/csv" style="display:none;" />
          </label>
          <button class="btn btn-sm" id="brSample">Load Sample Statement</button>
        </div>
        <div id="brHost"></div>
      `,
      footer: `<button class="btn btn-primary btn-sm" id="brClose">Done</button>`,
      onMount: (el, close) => {
        draw(el);
        el.querySelector('#brClose').onclick = () => { close(); BB.app.rerender(); };
        el.querySelector('#brSample').onclick = () => {
          const firstPay = BB.store.state.paymentsReceived[0];
          const firstExp = BB.store.state.expenses[0];
          const sample = [
            firstPay ? { date: firstPay.date, desc: 'IMPS CR / ' + (firstPay.reference || 'Client'), amount: Number(firstPay.amount) } : { date: BB.utils.today(), desc: 'NEFT CR Client', amount: 40000 },
            firstExp ? { date: firstExp.date, desc: 'DEBIT / ' + firstExp.category, amount: -BB.store.expenseTotal(firstExp) } : { date: BB.utils.today(), desc: 'ATM Cash', amount: -5000 },
            { date: BB.utils.today(), desc: 'BANK SMS CHARGES / INTEREST', amount: -295 }
          ];
          rows = matchRows(sample);
          draw(el);
        };
        el.querySelector('#brFile').onchange = e => {
          const file = e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            const lines = String(reader.result || '').split(/\r?\n/).filter(Boolean);
            const parsed = [];
            for (let i = 1; i < lines.length; i++) {
              const cols = lines[i].split(',').map(c => c.replace(/^"|"$/g, '').trim());
              if (cols.length < 3) continue;
              const date = cols[0];
              const desc = cols[1];
              let amt = 0;
              if (cols.length >= 4) {
                const debit = parseFloat(cols[2]) || 0;
                const credit = parseFloat(cols[3]) || 0;
                amt = credit > 0 ? credit : -Math.abs(debit);
              } else {
                amt = parseFloat(cols[2]) || 0;
              }
              if (amt !== 0) parsed.push({ date, desc, amount: amt });
            }
            rows = matchRows(parsed);
            BB.ui.toast(`Parsed ${rows.length} bank rows`, 'success');
            draw(el);
          };
          reader.readAsText(file);
        };
      }
    });
  }
};

/* ===================== PRO REPORTS: BALANCE SHEET, TRIAL BALANCE & FORECAST ===================== */
BB.pages.reportsPro = {
  renderBalanceSheet(el) {
    const s = BB.store.state;
    const cashBank = BB.utils.round2(s.bankAccounts.reduce((sum, a) => sum + BB.store.bankBalance(a.id), 0));
    const openingCapital = BB.utils.round2(s.bankAccounts.reduce((sum, a) => sum + (Number(a.openingBalance) || 0), 0));
    const receivables = BB.store.getReceivablesSummary().total;
    const payables = BB.store.getPayablesSummary().total;
    const inventoryVal = BB.utils.round2(s.items.filter(i => i.type === 'Goods' && i.stock !== null).reduce((sum, i) => sum + (Number(i.stock) || 0) * (Number(i.cost || i.rate) || 0), 0));

    const outTax = BB.utils.round2(s.invoices.filter(i => i.status !== 'void' && i.status !== 'draft').reduce((sum, i) => sum + BB.store.invoiceInfo(i).calc.totalTax, 0));
    const inTax = BB.utils.round2(
      s.bills.filter(b => b.status !== 'void').reduce((sum, b) => sum + BB.store.billInfo(b).calc.totalTax, 0) +
      s.expenses.reduce((sum, e) => sum + (Number(e.amount) || 0) * ((Number(e.taxRate) || 0) / 100), 0)
    );
    const gstPayable = BB.utils.round2(Math.max(0, outTax - inTax));
    const gstCreditAsset = BB.utils.round2(Math.max(0, inTax - outTax));

    const totalAssets = BB.utils.round2(cashBank + receivables + inventoryVal + gstCreditAsset);
    const totalLiabilities = BB.utils.round2(payables + gstPayable);
    const equityBalance = BB.utils.round2(totalAssets - totalLiabilities);
    const retained = BB.utils.round2(equityBalance - openingCapital);

    el.innerHTML = `
      <div class="card-header">
        <div><h3 class="card-title">Balance Sheet (As of ${BB.utils.fmtDate(BB.utils.today())})</h3><div class="card-subtitle">Assets = Liabilities + Owner's Equity</div></div>
        <span class="badge badge-paid">Balanced</span>
      </div>
      <div class="grid-2" style="padding:18px;">
        <table class="data-table" style="border:1px solid var(--border);">
          <thead><tr><th>ASSETS</th><th class="num">Amount</th></tr></thead>
          <tbody>
            <tr><td>Cash &amp; Bank Balances</td><td class="num fw-600">${BB.utils.fmtMoney(cashBank)}</td></tr>
            <tr><td>Accounts Receivable (Unpaid Invoices)</td><td class="num fw-600">${BB.utils.fmtMoney(receivables)}</td></tr>
            <tr><td>Inventory Stock Valuation (at Cost)</td><td class="num fw-600">${BB.utils.fmtMoney(inventoryVal)}</td></tr>
            ${gstCreditAsset > 0 ? `<tr><td>Input GST Credit Receivable</td><td class="num fw-600">${BB.utils.fmtMoney(gstCreditAsset)}</td></tr>` : ''}
          </tbody>
          <tfoot><tr><td>Total Assets</td><td class="num text-primary">${BB.utils.fmtMoney(totalAssets)}</td></tr></tfoot>
        </table>
        <table class="data-table" style="border:1px solid var(--border);">
          <thead><tr><th>LIABILITIES &amp; EQUITY</th><th class="num">Amount</th></tr></thead>
          <tbody>
            <tr><td>Accounts Payable (Unpaid Bills)</td><td class="num fw-600">${BB.utils.fmtMoney(payables)}</td></tr>
            <tr><td>Net Output GST Payable</td><td class="num fw-600">${BB.utils.fmtMoney(gstPayable)}</td></tr>
            <tr><td class="fw-700" style="background:var(--surface-subtle);" colspan="2">EQUITY</td></tr>
            <tr><td style="padding-left:22px;">Opening Bank / Capital Balance</td><td class="num">${BB.utils.fmtMoney(openingCapital)}</td></tr>
            <tr><td style="padding-left:22px;">Retained Earnings / Net Surplus</td><td class="num ${retained >= 0 ? 'text-success' : 'text-danger'}">${BB.utils.fmtMoney(retained)}</td></tr>
          </tbody>
          <tfoot><tr><td>Total Liabilities &amp; Equity</td><td class="num text-primary">${BB.utils.fmtMoney(totalLiabilities + equityBalance)}</td></tr></tfoot>
        </table>
      </div>
    `;

    return {
      filename: 'balance-sheet.csv',
      headers: ['Section', 'Account', 'Amount'],
      rows: [
        ['Asset', 'Cash & Bank', cashBank], ['Asset', 'Accounts Receivable', receivables], ['Asset', 'Inventory Valuation', inventoryVal],
        ['Liability', 'Accounts Payable', payables], ['Liability', 'GST Payable', gstPayable],
        ['Equity', 'Opening Capital', openingCapital], ['Equity', 'Retained Earnings', retained]
      ]
    };
  },

  renderTrialBalance(el) {
    const s = BB.store.state;
    const cashBank = BB.utils.round2(s.bankAccounts.reduce((sum, a) => sum + BB.store.bankBalance(a.id), 0));
    const ar = BB.store.getReceivablesSummary().total;
    const ap = BB.store.getPayablesSummary().total;
    const sales = BB.utils.round2(s.invoices.filter(i => i.status !== 'void' && i.status !== 'draft').reduce((sum, i) => sum + BB.store.invoiceInfo(i).calc.taxableTotal, 0));
    const expenses = BB.utils.round2(
      s.expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0) +
      s.bills.filter(b => b.status !== 'void').reduce((sum, b) => sum + BB.store.billInfo(b).calc.taxableTotal, 0)
    );
    const outGst = BB.utils.round2(s.invoices.filter(i => i.status !== 'void' && i.status !== 'draft').reduce((sum, i) => sum + BB.store.invoiceInfo(i).calc.totalTax, 0));
    const inGst = BB.utils.round2(
      s.bills.filter(b => b.status !== 'void').reduce((sum, b) => sum + BB.store.billInfo(b).calc.totalTax, 0) +
      s.expenses.reduce((sum, e) => sum + (Number(e.amount) || 0) * ((Number(e.taxRate) || 0) / 100), 0)
    );

    const lines = [
      { acc: 'Cash & Bank Accounts', dr: Math.max(0, cashBank), cr: Math.max(0, -cashBank) },
      { acc: 'Accounts Receivable', dr: ar, cr: 0 },
      { acc: 'Input GST (ITC)', dr: inGst, cr: 0 },
      { acc: 'Purchases & Operating Expenses', dr: expenses, cr: 0 },
      { acc: 'Accounts Payable', dr: 0, cr: ap },
      { acc: 'Output GST Liability', dr: 0, cr: outGst },
      { acc: 'Sales Revenue', dr: 0, cr: sales }
    ];
    const totDr = BB.utils.round2(lines.reduce((x, l) => x + l.dr, 0));
    const totCr = BB.utils.round2(lines.reduce((x, l) => x + l.cr, 0));
    const capDiff = BB.utils.round2(totDr - totCr);
    if (capDiff > 0) lines.push({ acc: 'Opening Capital / Equity Adjustment', dr: 0, cr: capDiff });
    else if (capDiff < 0) lines.push({ acc: 'Drawings / Equity Adjustment', dr: Math.abs(capDiff), cr: 0 });
    const fDr = BB.utils.round2(lines.reduce((x, l) => x + l.dr, 0));
    const fCr = BB.utils.round2(lines.reduce((x, l) => x + l.cr, 0));

    el.innerHTML = `
      <div class="card-header"><h3 class="card-title">Trial Balance (As of ${BB.utils.fmtDate(BB.utils.today())})</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Account Head</th><th class="num">Debit</th><th class="num">Credit</th></tr></thead>
          <tbody>
            ${lines.map(l => `<tr><td class="fw-600">${BB.utils.esc(l.acc)}</td><td class="num">${l.dr ? BB.utils.fmtMoney(l.dr) : '—'}</td><td class="num">${l.cr ? BB.utils.fmtMoney(l.cr) : '—'}</td></tr>`).join('')}
          </tbody>
          <tfoot><tr><td>Total</td><td class="num text-primary">${BB.utils.fmtMoney(fDr)}</td><td class="num text-primary">${BB.utils.fmtMoney(fCr)}</td></tr></tfoot>
        </table>
      </div>
    `;
    return { filename: 'trial-balance.csv', headers: ['Account', 'Debit', 'Credit'], rows: lines.map(l => [l.acc, l.dr, l.cr]) };
  },

  renderForecast(el) {
    const s = BB.store.state;
    const today = BB.utils.today();
    const curBank = BB.utils.round2(s.bankAccounts.reduce((sum, a) => sum + BB.store.bankBalance(a.id), 0));

    const b = { d30: { in: 0, out: 0 }, d60: { in: 0, out: 0 }, d90: { in: 0, out: 0 } };
    s.invoices.filter(i => i.status !== 'void' && i.status !== 'draft').forEach(inv => {
      const info = BB.store.invoiceInfo(inv);
      if (info.balance <= 0) return;
      const days = inv.dueDate ? BB.utils.daysBetween(today, inv.dueDate) : 0;
      if (days <= 30) b.d30.in += info.balance;
      else if (days <= 60) b.d60.in += info.balance;
      else if (days <= 90) b.d90.in += info.balance;
    });
    // Include recurring invoice expected inflows
    (s.recurringInvoices || []).filter(r => r.status === 'active').forEach(r => {
      const cust = BB.store.getCustomer(r.customerId);
      const val = BB.utils.calcDocument({ items: r.items || [], placeOfSupply: cust ? cust.state : undefined, taxMode: s.settings.org.taxMode }, s.settings.org).total;
      if (r.frequency === 'monthly') { b.d30.in += val; b.d60.in += val; b.d90.in += val; }
      else if (r.frequency === 'quarterly') b.d90.in += val;
      else if (r.frequency === 'weekly') { b.d30.in += val * 4; b.d60.in += val * 4; b.d90.in += val * 4; }
    });
    s.bills.filter(bill => bill.status !== 'void').forEach(bill => {
      const info = BB.store.billInfo(bill);
      if (info.balance <= 0) return;
      const days = bill.dueDate ? BB.utils.daysBetween(today, bill.dueDate) : 0;
      if (days <= 30) b.d30.out += info.balance;
      else if (days <= 60) b.d60.out += info.balance;
      else if (days <= 90) b.d90.out += info.balance;
    });

    const p30 = BB.utils.round2(curBank + b.d30.in - b.d30.out);
    const p60 = BB.utils.round2(p30 + b.d60.in - b.d60.out);
    const p90 = BB.utils.round2(p60 + b.d90.in - b.d90.out);

    el.innerHTML = `
      <div class="card-header"><div><h3 class="card-title">90-Day Cash-Flow Forecast</h3><div class="card-subtitle">Projects live bank balance using unpaid invoices, active recurring contracts &amp; due bills</div></div></div>
      <div class="card-body">
        ${BB.charts.areaChart({ labels: ['Today', '+30 Days', '+60 Days', '+90 Days'], data: [curBank, p30, p60, p90], color: '#059669', height: 220 })}
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Window</th><th class="num">Projected Inflows</th><th class="num">Projected Outflows</th><th class="num">Net Change</th><th class="num">Projected Closing Balance</th></tr></thead>
          <tbody>
            <tr><td class="fw-600">Next 30 Days</td><td class="num text-success">+${BB.utils.fmtMoney(b.d30.in)}</td><td class="num text-danger">−${BB.utils.fmtMoney(b.d30.out)}</td><td class="num">${BB.utils.fmtMoney(b.d30.in - b.d30.out)}</td><td class="num fw-700">${BB.utils.fmtMoney(p30)}</td></tr>
            <tr><td class="fw-600">31 – 60 Days</td><td class="num text-success">+${BB.utils.fmtMoney(b.d60.in)}</td><td class="num text-danger">−${BB.utils.fmtMoney(b.d60.out)}</td><td class="num">${BB.utils.fmtMoney(b.d60.in - b.d60.out)}</td><td class="num fw-700">${BB.utils.fmtMoney(p60)}</td></tr>
            <tr><td class="fw-600">61 – 90 Days</td><td class="num text-success">+${BB.utils.fmtMoney(b.d90.in)}</td><td class="num text-danger">−${BB.utils.fmtMoney(b.d90.out)}</td><td class="num">${BB.utils.fmtMoney(b.d90.in - b.d90.out)}</td><td class="num fw-700 text-primary">${BB.utils.fmtMoney(p90)}</td></tr>
          </tbody>
        </table>
      </div>
    `;

    return {
      filename: 'cash-flow-forecast-90d.csv',
      headers: ['Period', 'Projected Inflow', 'Projected Outflow', 'Closing Balance'],
      rows: [['Next 30 Days', b.d30.in, b.d30.out, p30], ['31-60 Days', b.d60.in, b.d60.out, p60], ['61-90 Days', b.d90.in, b.d90.out, p90]]
    };
  }
};
