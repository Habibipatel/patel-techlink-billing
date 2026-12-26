/* BillBooks — Local-First State Store & Accounting Engine */
window.BB = window.BB || {};

const DEFAULT_STORAGE_KEY = 'billbooks_db_v1';

BB.store = {
  state: null,
  activeKey: DEFAULT_STORAGE_KEY,

  setActiveStorageKey(key) {
    this.activeKey = key || DEFAULT_STORAGE_KEY;
  },

  init(storageKey, seedProfile) {
    if (storageKey) this.activeKey = storageKey;
    try {
      const raw = localStorage.getItem(this.activeKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.settings && Array.isArray(parsed.invoices)) {
          this.state = parsed;
          this._ensureShape();
          return;
        }
      }
    } catch (e) {
      console.warn('BillBooks: failed to load localStorage, initializing workspace.', e);
    }
    this.state = seedProfile ? this.buildPersonalizedState(seedProfile) : BB.createSeedData();
    this.save();
  },

  buildPersonalizedState(profile) {
    const startFresh = !profile.loadDemo;
    const base = BB.createSeedData();
    base.settings.org = {
      ...base.settings.org,
      name: profile.orgName || (profile.name ? profile.name + ' Business' : 'My Business'),
      tagline: profile.tagline || (profile.accountType === 'freelancer' ? 'Independent Services & Consulting'
        : profile.accountType === 'retail' ? 'Retail Store & POS Billing'
        : profile.accountType === 'contractor' ? 'Installation, Projects & Commissioning'
        : 'Billing & Accounting'),
      email: profile.email || '',
      phone: profile.phone || '',
      website: '',
      address: profile.address || '',
      state: profile.state || 'Maharashtra',
      gstin: (profile.gstin || '').toUpperCase(),
      pan: profile.gstin && profile.gstin.length >= 12 ? profile.gstin.slice(2, 12).toUpperCase() : '',
      currency: profile.currency || 'INR',
      taxMode: profile.taxMode || 'GST',
      bankName: '',
      accountName: profile.orgName || profile.name || '',
      accountNo: '',
      ifsc: '',
      branch: '',
      upiId: profile.upiId || '',
      logoDataUrl: profile.logoDataUrl || '',
      accentColor: '#0f2442',
      defaultNotes: `Thank you for your business with ${profile.orgName || profile.name}!`
    };
    base.users = [{
      id: 'usr_owner',
      name: profile.name || 'Owner',
      email: profile.email || '',
      phone: profile.phone || '',
      role: 'admin',
      pin: ''
    }];
    base.security = { activeUserId: 'usr_owner', pinLockEnabled: false, autoSync: false, approvalThreshold: 100000 };
    base.otpConfig = { ...(BB.otp ? BB.otp.defaultConfig() : { enabled: true }), restrictToRegistered: true };

    if (startFresh) {
      base.items = [];
      base.customers = [];
      base.vendors = [];
      base.invoices = [];
      base.estimates = [];
      base.paymentsReceived = [];
      base.creditNotes = [];
      base.bills = [];
      base.paymentsMade = [];
      base.expenses = [];
      base.bankTransactions = [];
      base.purchaseOrders = [];
      base.ewayBills = [];
      base.recurringInvoices = [];
      base.stockMovements = [];
      base.projects = [];
      base.timesheets = [];
      base.bankAccounts = [{ id: 'bank_main', name: 'Primary Bank / Cash', type: 'Bank', accountNo: '', ifsc: '', openingBalance: 0, isDefault: true }];
      base.activity = [{ id: BB.utils.uid('act'), time: BB.utils.today(), text: `Workspace created for ${base.settings.org.name}`, color: '#059669' }];
      base.settings.numbering = { invoicePrefix: 'INV-', invoiceNext: 1001, estimatePrefix: 'EST-', estimateNext: 101, billPrefix: 'BILL-', billNext: 101, creditPrefix: 'CN-', creditNext: 101, paymentPrefix: 'PAY-', paymentNext: 101, poPrefix: 'PO-', poNext: 101, ewbPrefix: 'EWB-', ewbNext: 101 };
    }
    return base;
  },

  _ensureShape() {
    const def = BB.createSeedData();
    Object.keys(def).forEach(k => {
      if (this.state[k] === undefined || this.state[k] === null) this.state[k] = def[k];
    });
    if (!this.state.settings.org) this.state.settings.org = def.settings.org;
    if (!this.state.settings.numbering) this.state.settings.numbering = def.settings.numbering;
    if (!this.state.settings.numbering.poPrefix) { this.state.settings.numbering.poPrefix = 'PO-'; this.state.settings.numbering.poNext = 602; }
    if (!this.state.settings.numbering.ewbPrefix) { this.state.settings.numbering.ewbPrefix = 'EWB-'; this.state.settings.numbering.ewbNext = 702; }
    if (!Array.isArray(this.state.purchaseOrders)) this.state.purchaseOrders = def.purchaseOrders || [];
    if (!Array.isArray(this.state.ewayBills)) this.state.ewayBills = def.ewayBills || [];
    if (!Array.isArray(this.state.recurringInvoices)) this.state.recurringInvoices = def.recurringInvoices || [];
    if (!Array.isArray(this.state.stockMovements)) this.state.stockMovements = def.stockMovements || [];
    if (!Array.isArray(this.state.projects)) this.state.projects = def.projects || [];
    if (!Array.isArray(this.state.timesheets)) this.state.timesheets = def.timesheets || [];
    if (!Array.isArray(this.state.settings.taxRates)) this.state.settings.taxRates = [0, 5, 12, 18, 28];

    // One-time upgrade from initial placeholder org to Patel Techlink Integrators
    const org = this.state.settings.org;
    if (org.name === 'Apex Digital Solutions Pvt. Ltd.') {
      org.name = 'Patel Techlink Integrators';
      org.tagline = 'Complete Installation & Commissioning Solutions';
      org.accountName = 'Patel Techlink Integrators';
      if (org.email === 'billing@apexdigital.in') org.email = 'billing@pateltechlink.in';
      if (org.website === 'www.apexdigital.in') org.website = 'www.pateltechlink.in';
      if (org.upiId === 'apexdigital@hdfcbank') org.upiId = 'pateltechlink@upi';
      if (!org.logoDataUrl) org.logoDataUrl = 'assets/logo-full.png';
      if (org.accentColor === '#2563eb') org.accentColor = '#0f2442';
      if (org.defaultNotes === 'Thank you for your business!') {
        org.defaultNotes = 'Thank you for choosing Patel Techlink Integrators!';
      }
      this.save();
    }
  },

  save() {
    try {
      localStorage.setItem(this.activeKey || DEFAULT_STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      BB.ui && BB.ui.toast('Could not save data (storage limit reached). Please export a backup.', 'error');
    }
    if (BB.sync && BB.sync.scheduleAutoPush && this.activeKey === DEFAULT_STORAGE_KEY) BB.sync.scheduleAutoPush();
    if (BB.app && BB.app.refreshChrome) BB.app.refreshChrome();
  },

  log(text, color) {
    const active = (BB.auth && BB.auth.activeUser) ? BB.auth.activeUser() : null;
    const prefix = active && BB.store.state.users && BB.store.state.users.length > 1 ? `[${active.name}] ` : '';
    this.state.activity.unshift({
      id: BB.utils.uid('act'),
      time: BB.utils.today(),
      text: prefix + text,
      color: color || '#2563eb'
    });
    if (this.state.activity.length > 40) this.state.activity.length = 40;
  },

  resetDemo() {
    this.state = BB.createSeedData();
    this.save();
  },

  startFresh() {
    const fresh = BB.createSeedData();
    fresh.items = [];
    fresh.customers = [];
    fresh.vendors = [];
    fresh.invoices = [];
    fresh.estimates = [];
    fresh.paymentsReceived = [];
    fresh.creditNotes = [];
    fresh.bills = [];
    fresh.paymentsMade = [];
    fresh.expenses = [];
    fresh.bankTransactions = [];
    fresh.purchaseOrders = [];
    fresh.ewayBills = [];
    fresh.recurringInvoices = [];
    fresh.stockMovements = [];
    fresh.projects = [];
    fresh.timesheets = [];
    fresh.bankAccounts = [{ id: 'bank_main', name: 'Primary Bank Account', type: 'Bank', accountNo: '', ifsc: '', openingBalance: 0, isDefault: true }];
    fresh.activity = [{ id: BB.utils.uid('act'), time: BB.utils.today(), text: 'Fresh workspace initialized', color: '#2563eb' }];
    fresh.settings.numbering = { invoicePrefix: 'INV-', invoiceNext: 1001, estimatePrefix: 'EST-', estimateNext: 101, billPrefix: 'BILL-', billNext: 101, creditPrefix: 'CN-', creditNext: 101, paymentPrefix: 'PAY-', paymentNext: 101, poPrefix: 'PO-', poNext: 101, ewbPrefix: 'EWB-', ewbNext: 101 };
    this.state = fresh;
    this.save();
  },

  importJSON(jsonObj) {
    if (!jsonObj || typeof jsonObj !== 'object' || !jsonObj.settings || !Array.isArray(jsonObj.invoices)) {
      throw new Error('Invalid BillBooks backup file.');
    }
    this.state = jsonObj;
    this._ensureShape();
    this.save();
  },

  nextNumber(kind) {
    const num = this.state.settings.numbering;
    const map = {
      invoice: ['invoicePrefix', 'invoiceNext', 'INV-'],
      estimate: ['estimatePrefix', 'estimateNext', 'EST-'],
      bill: ['billPrefix', 'billNext', 'BILL-'],
      credit: ['creditPrefix', 'creditNext', 'CN-'],
      payment: ['paymentPrefix', 'paymentNext', 'PAY-'],
      po: ['poPrefix', 'poNext', 'PO-'],
      ewb: ['ewbPrefix', 'ewbNext', 'EWB-']
    }[kind];
    if (!map) return 'DOC-' + Date.now();
    const prefix = num[map[0]] || map[2];
    const next = Number(num[map[1]]) || 1;
    return prefix + next;
  },

  consumeNumber(kind) {
    const num = this.state.settings.numbering;
    const map = {
      invoice: 'invoiceNext',
      estimate: 'estimateNext',
      bill: 'billNext',
      credit: 'creditNext',
      payment: 'paymentNext',
      po: 'poNext',
      ewb: 'ewbNext'
    }[kind];
    if (map) num[map] = (Number(num[map]) || 1) + 1;
  },

  getCustomer(id) {
    return this.state.customers.find(c => c.id === id) || null;
  },
  getVendor(id) {
    return this.state.vendors.find(v => v.id === id) || null;
  },
  getItem(id) {
    return this.state.items.find(i => i.id === id) || null;
  },
  getInvoice(id) {
    return this.state.invoices.find(i => i.id === id) || null;
  },
  getEstimate(id) {
    return this.state.estimates.find(e => e.id === id) || null;
  },
  getBill(id) {
    return this.state.bills.find(b => b.id === id) || null;
  },
  getBank(id) {
    return this.state.bankAccounts.find(a => a.id === id) || null;
  },

  /* Derived Invoice Metrics & Effective Status */
  invoiceInfo(inv) {
    const calc = BB.utils.calcDocument(inv, this.state.settings.org);
    const total = calc.total;
    const paid = BB.utils.round2(this.state.paymentsReceived
      .filter(p => p.invoiceId === inv.id)
      .reduce((s, p) => s + (Number(p.amount) || 0), 0));
    const balance = Math.max(0, BB.utils.round2(total - paid));
    let status = inv.status || 'draft';
    if (status !== 'void') {
      if (paid >= total && total > 0) {
        status = 'paid';
      } else if (paid > 0 && balance > 0) {
        status = (inv.dueDate && inv.dueDate < BB.utils.today()) ? 'overdue' : 'partial';
      } else if (status === 'draft') {
        status = 'draft';
      } else {
        status = (inv.dueDate && inv.dueDate < BB.utils.today()) ? 'overdue' : 'sent';
      }
    }
    const daysOverdue = (status === 'overdue' && inv.dueDate) ? BB.utils.daysBetween(inv.dueDate, BB.utils.today()) : 0;
    return { calc, total, paid, balance, status, daysOverdue };
  },

  /* Derived Bill Metrics & Effective Status */
  billInfo(bill) {
    const calc = BB.utils.calcDocument(bill, this.state.settings.org);
    const total = calc.total;
    const paid = BB.utils.round2(this.state.paymentsMade
      .filter(p => p.billId === bill.id)
      .reduce((s, p) => s + (Number(p.amount) || 0), 0));
    const balance = Math.max(0, BB.utils.round2(total - paid));
    let status = bill.status || 'open';
    if (status !== 'void') {
      if (paid >= total && total > 0) status = 'paid';
      else if (paid > 0) status = (bill.dueDate && bill.dueDate < BB.utils.today()) ? 'overdue' : 'partial';
      else status = (bill.dueDate && bill.dueDate < BB.utils.today()) ? 'overdue' : 'open';
    }
    const daysOverdue = (status === 'overdue' && bill.dueDate) ? BB.utils.daysBetween(bill.dueDate, BB.utils.today()) : 0;
    return { calc, total, paid, balance, status, daysOverdue };
  },

  customerBalance(customerId) {
    return BB.utils.round2(
      this.state.invoices
        .filter(i => i.customerId === customerId && i.status !== 'void' && i.status !== 'draft')
        .reduce((s, i) => s + this.invoiceInfo(i).balance, 0)
    );
  },

  vendorBalance(vendorId) {
    return BB.utils.round2(
      this.state.bills
        .filter(b => b.vendorId === vendorId && b.status !== 'void')
        .reduce((s, b) => s + this.billInfo(b).balance, 0)
    );
  },

  bankBalance(accountId) {
    const acc = this.getBank(accountId);
    if (!acc) return 0;
    let bal = Number(acc.openingBalance) || 0;
    this.state.paymentsReceived.forEach(p => { if (p.accountId === accountId) bal += Number(p.amount) || 0; });
    this.state.paymentsMade.forEach(p => { if (p.accountId === accountId) bal -= Number(p.amount) || 0; });
    this.state.expenses.forEach(e => { if (e.accountId === accountId) bal -= this.expenseTotal(e); });
    this.state.bankTransactions.forEach(t => {
      if (t.accountId === accountId) {
        if (t.type === 'deposit') bal += Number(t.amount) || 0;
        else if (t.type === 'withdrawal') bal -= Number(t.amount) || 0;
      }
      if (t.toAccountId === accountId && t.type === 'transfer') bal += Number(t.amount) || 0;
      if (t.accountId === accountId && t.type === 'transfer') bal -= Number(t.amount) || 0;
    });
    return BB.utils.round2(bal);
  },

  expenseTotal(exp) {
    const base = Number(exp.amount) || 0;
    const tax = base * ((Number(exp.taxRate) || 0) / 100);
    return BB.utils.round2(base + tax);
  },

  syncInvoiceStatus(invoiceId) {
    const inv = this.getInvoice(invoiceId);
    if (!inv || inv.status === 'void') return;
    const info = this.invoiceInfo(inv);
    inv.amountPaid = info.paid;
    if (info.paid >= info.total && info.total > 0) inv.status = 'paid';
    else if (info.paid > 0) inv.status = 'partial';
    else if (inv.status === 'paid' || inv.status === 'partial') inv.status = 'sent';
  },

  syncBillStatus(billId) {
    const b = this.getBill(billId);
    if (!b || b.status === 'void') return;
    const info = this.billInfo(b);
    b.amountPaid = info.paid;
    if (info.paid >= info.total && info.total > 0) b.status = 'paid';
    else if (info.paid > 0) b.status = 'partial';
    else if (b.status === 'paid' || b.status === 'partial') b.status = 'open';
  },

  /* Dashboard Aggregates */
  getReceivablesSummary() {
    let current = 0, overdue = 0;
    this.state.invoices.forEach(inv => {
      if (inv.status === 'void' || inv.status === 'draft') return;
      const info = this.invoiceInfo(inv);
      if (info.balance <= 0) return;
      if (info.status === 'overdue') overdue += info.balance;
      else current += info.balance;
    });
    return { current: BB.utils.round2(current), overdue: BB.utils.round2(overdue), total: BB.utils.round2(current + overdue) };
  },

  getPayablesSummary() {
    let current = 0, overdue = 0;
    this.state.bills.forEach(b => {
      if (b.status === 'void') return;
      const info = this.billInfo(b);
      if (info.balance <= 0) return;
      if (info.status === 'overdue') overdue += info.balance;
      else current += info.balance;
    });
    return { current: BB.utils.round2(current), overdue: BB.utils.round2(overdue), total: BB.utils.round2(current + overdue) };
  },

  getOverdueAlerts() {
    const alerts = [];
    this.state.invoices.forEach(inv => {
      if (inv.status === 'void' || inv.status === 'draft') return;
      const info = this.invoiceInfo(inv);
      if (info.status === 'overdue') {
        const cust = this.getCustomer(inv.customerId);
        alerts.push({ kind: 'invoice', id: inv.id, title: `${inv.number} overdue (${info.daysOverdue}d)`, sub: (cust ? cust.name : 'Customer') + ' • ' + BB.utils.fmtMoney(info.balance) });
      }
    });
    this.state.bills.forEach(b => {
      if (b.status === 'void') return;
      const info = this.billInfo(b);
      if (info.status === 'overdue') {
        const vend = this.getVendor(b.vendorId);
        alerts.push({ kind: 'bill', id: b.id, title: `${b.number} bill overdue (${info.daysOverdue}d)`, sub: (vend ? vend.name : 'Vendor') + ' • ' + BB.utils.fmtMoney(info.balance) });
      }
    });
    return alerts;
  }
};
