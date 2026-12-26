/* BillBooks — Main App Shell, Router, Global Search & Quick-Add */
window.BB = window.BB || {};

BB.app = {
  currentPage: 'dashboard',

  navSections: [
    {
      label: null,
      items: [
        { id: 'dashboard', label: 'Home', icon: 'home' },
        { id: 'items', label: 'Items', icon: 'box', badge: 'lowStock' },
        { id: 'pos', label: 'POS Billing', icon: 'shoppingCart' }
      ]
    },
    {
      label: 'Sales',
      items: [
        { id: 'customers', label: 'Customers', icon: 'users' },
        { id: 'estimates', label: 'Estimates', icon: 'quote' },
        { id: 'invoices', label: 'Invoices', icon: 'fileText', badge: 'overdueInv' },
        { id: 'recurring', label: 'Recurring Invoices', icon: 'repeat' },
        { id: 'payments', label: 'Payments Received', icon: 'wallet' },
        { id: 'credit_notes', label: 'Credit Notes', icon: 'creditNote' }
      ]
    },
    {
      label: 'Purchases',
      items: [
        { id: 'vendors', label: 'Vendors', icon: 'truck' },
        { id: 'purchase_orders', label: 'Purchase Orders', icon: 'clipboardList' },
        { id: 'expenses', label: 'Expenses', icon: 'receipt' },
        { id: 'bills', label: 'Bills', icon: 'shoppingBag', badge: 'overdueBill' },
        { id: 'payments_made', label: 'Payments Made', icon: 'arrowUpRight' }
      ]
    },
    {
      label: 'Accounting',
      items: [
        { id: 'projects', label: 'Projects & Time', icon: 'briefcase' },
        { id: 'banking', label: 'Banking', icon: 'landmark' },
        { id: 'eway_bills', label: 'E-Way Bills', icon: 'truck' },
        { id: 'gst', label: 'GST Filing', icon: 'percent' },
        { id: 'reports', label: 'Reports', icon: 'barChart' }
      ]
    },
    {
      label: 'System',
      items: [
        { id: 'settings', label: 'Settings', icon: 'settings' }
      ]
    }
  ],

  init() {
    // Register offline PWA service worker on HTTP/HTTPS only
    if ('serviceWorker' in navigator && (window.location.protocol === 'http:' || window.location.protocol === 'https:')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }

    // Strict Multi-Account OTP Gate — loads the logged-in account's isolated storageKey!
    if (BB.otp && !BB.otp.boot()) {
      return;
    }

    if (BB.auth && BB.auth.ensure) BB.auth.ensure();
    this.finishBoot();
  },

  finishBoot() {
    const activeAcct = BB.otp && BB.otp.activeAccount ? BB.otp.activeAccount() : null;
    const acctType = activeAcct ? (activeAcct.accountType || 'business') : 'business';

    // CUSTOMER ROLE -> Dedicated Read-Only Client Portal (zero internal company accounting access!)
    if (acctType === 'customer') {
      this._renderCustomerPortal(activeAcct);
      return;
    }

    // Standalone shareable product catalog mode (?catalog=1)
    if (window.location.search.includes('catalog=1') && BB.pages.catalog) {
      BB.pages.catalog.renderStandalone();
      return;
    }

    if (BB.pages.recurring && BB.pages.recurring.autoRunDue) {
      const autoCount = BB.pages.recurring.autoRunDue(true);
      if (autoCount > 0) setTimeout(() => BB.ui.toast(`Auto-generated ${autoCount} due recurring invoice(s)!`, 'success'), 500);
    }

    if (BB.auth && !BB.auth.isUnlocked()) {
      setTimeout(() => BB.auth.showLockScreen(), 50);
    }

    // Populate static topbar/sidebar icons
    document.getElementById('searchIconSlot').innerHTML = BB.icons.search(15);
    document.getElementById('quickAddIconSlot').innerHTML = BB.icons.plus(14);
    document.getElementById('notifIconSlot').innerHTML = BB.icons.bell(17);
    document.getElementById('helpBtn').innerHTML = BB.icons.help(17);
    document.getElementById('mobileMenuBtn').innerHTML = BB.icons.menu(19);
    document.getElementById('sidebarCloseBtn').innerHTML = BB.icons.x(18);
    document.getElementById('backupIconSlot').innerHTML = BB.icons.download(15);
    const logoutSlot = document.getElementById('logoutIconSlot');
    if (logoutSlot) logoutSlot.innerHTML = BB.icons.logOut(15);

    this.bindChrome();
    this.renderSidebar();
    this.refreshChrome();

    // Default landing page tailored by account type!
    const defaultPage = acctType === 'retail' ? 'pos' : acctType === 'contractor' ? 'projects' : 'dashboard';
    const hash = (window.location.hash || '').replace('#', '').trim();
    const allowedIds = this._allowedNavIds(acctType);
    this.navigate(allowedIds.includes(hash) ? hash : defaultPage, true);

    if (!this._hashBound) {
      this._hashBound = true;
      window.addEventListener('hashchange', () => {
        const h = (window.location.hash || '').replace('#', '').trim();
        const ids = this._allowedNavIds((BB.otp.activeAccount() || {}).accountType || 'business');
        if (ids.includes(h) && h !== this.currentPage) this.navigate(h, true);
      });
    }
  },

  _allowedNavIds(acctType) {
    if (acctType === 'freelancer') return ['dashboard', 'items', 'customers', 'estimates', 'invoices', 'recurring', 'payments', 'expenses', 'reports', 'settings'];
    if (acctType === 'retail') return ['pos', 'dashboard', 'items', 'customers', 'invoices', 'payments', 'expenses', 'banking', 'reports', 'settings'];
    if (acctType === 'contractor') return ['projects', 'dashboard', 'items', 'customers', 'estimates', 'invoices', 'payments', 'vendors', 'purchase_orders', 'bills', 'expenses', 'eway_bills', 'gst', 'reports', 'settings'];
    return this.navSections.flatMap(s => s.items.map(i => i.id));
  },

  _renderCustomerPortal(acct) {
    let ownerOrg = { name: 'Patel Techlink Integrators', tagline: 'Customer Self-Service Portal', logoDataUrl: 'assets/logo-full.png' };
    let myInvoices = [];
    try {
      const ownerDb = JSON.parse(localStorage.getItem('billbooks_db_v1') || 'null');
      if (ownerDb && ownerDb.settings && ownerDb.settings.org) {
        ownerOrg = ownerDb.settings.org;
        const matchCust = (ownerDb.customers || []).find(c =>
          (c.email && acct.email && c.email.toLowerCase() === acct.email.toLowerCase()) ||
          (c.phone && acct.phone && c.phone.replace(/\D/g, '').endsWith(acct.phone.slice(-10)))
        );
        if (matchCust) {
          myInvoices = (ownerDb.invoices || []).filter(i => i.customerId === matchCust.id && i.status !== 'draft' && i.status !== 'void');
        }
      }
    } catch (e) {}

    const wrap = document.getElementById('pageContent');
    document.querySelector('.sidebar').style.display = 'none';
    document.querySelector('.main-wrapper').style.marginLeft = '0';
    document.querySelector('.topbar').innerHTML = `
      <div class="flex items-center gap-12">
        <img src="assets/logo-mark.png" alt="Logo" style="width:30px;height:30px;object-fit:contain;border-radius:6px;" />
        <strong>${BB.utils.esc(ownerOrg.name)} — Client Portal</strong>
      </div>
      <div class="flex items-center gap-12">
        <span class="fs-12 text-muted">${BB.utils.esc(acct.name)} (${BB.utils.esc(acct.phone || acct.email)})</span>
        <button class="btn btn-sm btn-danger-outline" id="cpLogoutBtn">Sign Out</button>
      </div>
    `;
    wrap.innerHTML = `
      <div style="max-width:960px;margin:0 auto;">
        <div class="card" style="padding:20px 24px;margin-bottom:16px;border-top:4px solid #f26722;">
          <h2 style="margin:0 0 4px;">Welcome, ${BB.utils.esc(acct.name)}</h2>
          <p class="fs-13 text-muted" style="margin:0;">This is your private Customer Portal. Internal company accounting, bills, and other customers are completely hidden.</p>
        </div>
        <div class="card mb-16">
          <div class="card-header"><h3 class="card-title">Your Invoices (${myInvoices.length})</h3></div>
          <div class="table-wrap">
            ${myInvoices.length ? `
              <table class="data-table">
                <thead><tr><th>Invoice #</th><th>Date</th><th>Due Date</th><th>Status</th><th class="num">Total</th></tr></thead>
                <tbody>
                  ${myInvoices.map(inv => {
                    const calc = BB.utils.calcDocument(inv, ownerOrg);
                    return `<tr><td class="fw-600">${BB.utils.esc(inv.number)}</td><td>${BB.utils.fmtDate(inv.date)}</td><td>${BB.utils.fmtDate(inv.dueDate)}</td><td>${BB.ui.badge(inv.status)}</td><td class="num fw-600">${BB.utils.fmtMoney(calc.total)}</td></tr>`;
                  }).join('')}
                </tbody>
              </table>
            ` : BB.ui.emptyState(BB.icons.fileText(24), 'No invoices linked yet', 'Once invoices are issued to your registered mobile/email, they will appear here.')}
          </div>
        </div>
        <div id="cpCatalogHost"></div>
      </div>
    `;
    document.getElementById('cpLogoutBtn').onclick = () => BB.otp.logout();
  },

  renderSidebar() {
    const nav = document.getElementById('sidebarNav');
    const activeAcct = BB.otp && BB.otp.activeAccount ? BB.otp.activeAccount() : null;
    const allowedIds = this._allowedNavIds(activeAcct ? (activeAcct.accountType || 'business') : 'business');

    const overdueInv = BB.store.state.invoices.filter(i => i.status !== 'void' && i.status !== 'draft' && BB.store.invoiceInfo(i).status === 'overdue').length;
    const overdueBill = BB.store.state.bills.filter(b => b.status !== 'void' && BB.store.billInfo(b).status === 'overdue').length;
    const lowStockCnt = BB.pages.stock ? BB.pages.stock.lowStockItems().length : 0;

    nav.innerHTML = this.navSections.map(sec => {
      const visibleItems = sec.items.filter(it => allowedIds.includes(it.id));
      if (!visibleItems.length) return '';
      return `
        ${sec.label ? `<div class="nav-section-label">${BB.utils.esc(sec.label)}</div>` : ''}
        ${visibleItems.map(it => {
          const badgeVal = it.badge === 'overdueInv' ? overdueInv : it.badge === 'overdueBill' ? overdueBill : it.badge === 'lowStock' ? lowStockCnt : 0;
          return `<button class="nav-item ${this.currentPage === it.id ? 'active' : ''}" data-page="${it.id}">
            <span class="nav-icon">${BB.icons[it.icon](16)}</span>
            <span>${BB.utils.esc(it.label)}</span>
            ${badgeVal > 0 ? `<span class="nav-badge">${badgeVal}</span>` : ''}
          </button>`;
        }).join('')}
      `;
    }).join('');

    nav.querySelectorAll('[data-page]').forEach(btn => {
      btn.onclick = () => {
        this.navigate(btn.dataset.page);
        this.closeMobileMenu();
      };
    });
  },

  refreshChrome() {
    const org = BB.store.state.settings.org;
    const activeAcct = BB.otp && BB.otp.activeAccount ? BB.otp.activeAccount() : null;
    const shortName = (org.name || 'Workspace').split(' ').slice(0, 2).join(' ');
    const roleLabel = activeAcct ? (activeAcct.accountType || 'business').toUpperCase() : '';
    const sbName = document.querySelector('.brand-name');
    if (sbName) sbName.textContent = shortName;
    const sbLogo = document.querySelector('.brand-logo');
    const isPT = (org.name || '').toLowerCase().includes('patel techlink');
    if (sbLogo) {
      sbLogo.innerHTML = isPT
        ? `<img src="assets/logo-mark.png" alt="" class="brand-logo-img" />`
        : (org.logoDataUrl ? `<img src="${org.logoDataUrl}" alt="" class="brand-logo-img" />` : `<span style="font-weight:800;font-size:15px;color:#0f2442;">${BB.utils.esc((org.name || 'B').charAt(0).toUpperCase())}</span>`);
    }
    const topName = document.getElementById('topbarOrgName');
    if (topName) topName.textContent = shortName;
    const subEl = document.getElementById('sidebarOrgSub');
    if (subEl) subEl.textContent = (org.currency || 'INR') + ' • ' + (roleLabel || org.taxMode || 'GST');
    const av = document.getElementById('orgAvatar');
    if (av) {
      if (isPT) { av.innerHTML = `<img src="assets/logo-mark.png" alt="" />`; av.style.background = '#fff'; }
      else if (org.logoDataUrl) { av.innerHTML = `<img src="${org.logoDataUrl}" alt="" />`; av.style.background = '#fff'; }
      else { av.textContent = (org.name || 'B').charAt(0).toUpperCase(); av.style.background = '#0f2442'; }
    }

    // Overdue notification badge
    const alerts = BB.store.getOverdueAlerts();
    const badge = document.getElementById('notifBadge');
    if (badge) {
      if (alerts.length > 0) { badge.textContent = alerts.length; badge.classList.remove('hidden'); }
      else badge.classList.add('hidden');
    }

    this.renderSidebar();
  },

  navigate(pageId, skipHash) {
    this.currentPage = pageId;
    if (!skipHash) window.location.hash = pageId;
    BB.ui.closeAllDropdowns();

    // Highlight sidebar active state
    document.querySelectorAll('#sidebarNav .nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.page === pageId);
    });

    const main = document.getElementById('pageContent');
    main.scrollTop = 0;
    window.scrollTo(0, 0);

    switch (pageId) {
      case 'dashboard': BB.pages.dashboard.render(main); break;
      case 'items': BB.pages.items.render(main); break;
      case 'pos': BB.pages.pos.render(main); break;
      case 'customers': BB.pages.sales.renderCustomers(main); break;
      case 'estimates': BB.pages.sales.renderEstimates(main); break;
      case 'invoices': BB.pages.sales.renderInvoices(main); break;
      case 'recurring': BB.pages.recurring.render(main); break;
      case 'payments': BB.pages.sales.renderPayments(main); break;
      case 'credit_notes': BB.pages.sales.renderCreditNotes(main); break;
      case 'vendors': BB.pages.purchases.renderVendors(main); break;
      case 'purchase_orders': BB.pages.purchaseOrders.render(main); break;
      case 'expenses': BB.pages.purchases.renderExpenses(main); break;
      case 'bills': BB.pages.purchases.renderBills(main); break;
      case 'payments_made': BB.pages.purchases.renderPaymentsMade(main); break;
      case 'projects': BB.pages.projects.render(main); break;
      case 'banking': BB.pages.banking.render(main); break;
      case 'eway_bills': BB.pages.ewayBills.render(main); break;
      case 'gst': BB.pages.gst.render(main); break;
      case 'reports': BB.pages.reports.render(main); break;
      case 'settings': BB.pages.settings.render(main); break;
      default: BB.pages.dashboard.render(main); break;
    }
  },

  rerender() {
    this.navigate(this.currentPage, true);
  },

  closeMobileMenu() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('open');
  },

  bindChrome() {
    if (this._chromeBound) return;
    this._chromeBound = true;
    // Mobile sidebar toggle
    document.getElementById('mobileMenuBtn').onclick = () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebarBackdrop').classList.add('open');
    };
    document.getElementById('sidebarCloseBtn').onclick = () => this.closeMobileMenu();
    document.getElementById('sidebarBackdrop').onclick = () => this.closeMobileMenu();

    // Quick backup button
    document.getElementById('quickBackupBtn').onclick = () => {
      BB.utils.downloadJSON(`patel-techlink-backup-${BB.utils.today()}.json`, BB.store.state);
      BB.ui.toast('Full JSON backup downloaded!', 'success');
    };

    // Sign out / lock workspace
    const loBtn = document.getElementById('logoutBtn');
    if (loBtn) loBtn.onclick = () => {
      BB.ui.confirm('Sign Out', 'Lock the workspace and require OTP login to view organization details again?', () => {
        BB.otp.logout();
      }, { okText: 'Sign Out' });
    };

    // Org pill -> Settings
    document.getElementById('orgPillBtn').onclick = () => this.navigate('settings');

    // Quick-Add "+" menu
    const qaBtn = document.getElementById('quickAddBtn');
    const qaMenu = document.getElementById('quickAddMenu');
    qaBtn.onclick = e => {
      e.stopPropagation();
      const wasHidden = qaMenu.classList.contains('hidden');
      BB.ui.closeAllDropdowns();
      if (!wasHidden) return;
      qaMenu.innerHTML = `
        <div class="dropdown-header">Quick Create</div>
        <button class="dropdown-item" data-qa="invoice">${BB.icons.fileText(15)} New Invoice</button>
        <button class="dropdown-item" data-qa="estimate">${BB.icons.quote(15)} New Estimate / Quote</button>
        <button class="dropdown-item" data-qa="payment">${BB.icons.wallet(15)} Record Payment</button>
        <button class="dropdown-item" data-qa="customer">${BB.icons.users(15)} New Customer</button>
        <div class="dropdown-divider"></div>
        <button class="dropdown-item" data-qa="expense">${BB.icons.receipt(15)} Record Expense</button>
        <button class="dropdown-item" data-qa="bill">${BB.icons.shoppingBag(15)} New Vendor Bill</button>
        <button class="dropdown-item" data-qa="po">${BB.icons.clipboardList(15)} New Purchase Order</button>
        <button class="dropdown-item" data-qa="ewb">${BB.icons.truck(15)} Generate E-Way Bill</button>
        <button class="dropdown-item" data-qa="vendor">${BB.icons.truck(15)} New Vendor</button>
        <button class="dropdown-item" data-qa="item">${BB.icons.box(15)} New Item / Service</button>
        <div class="dropdown-divider"></div>
        <button class="dropdown-item" data-qa="gst">${BB.icons.percent(15)} GST Fetch &amp; Push Hub</button>
      `;
      qaMenu.classList.remove('hidden');
      qaMenu.querySelectorAll('[data-qa]').forEach(btn => {
        btn.onclick = () => {
          BB.ui.closeAllDropdowns();
          const k = btn.dataset.qa;
          if (k === 'invoice') BB.pages.sales.openInvoiceEditor();
          else if (k === 'estimate') BB.pages.sales.openDocumentEditor('estimate');
          else if (k === 'payment') BB.pages.sales.openRecordPaymentModal({});
          else if (k === 'customer') BB.pages.sales.openCustomerModal();
          else if (k === 'expense') BB.pages.purchases.openExpenseModal();
          else if (k === 'bill') BB.pages.purchases.openBillEditor();
          else if (k === 'po') BB.pages.purchaseOrders.openEditor();
          else if (k === 'ewb') BB.pages.ewayBills.openModal();
          else if (k === 'vendor') BB.pages.purchases.openVendorModal();
          else if (k === 'item') BB.pages.items.openItemModal();
          else if (k === 'gst') this.navigate('gst');
        };
      });
    };

    // Notifications bell
    const nBtn = document.getElementById('notifBtn');
    const nMenu = document.getElementById('notifMenu');
    nBtn.onclick = e => {
      e.stopPropagation();
      const wasHidden = nMenu.classList.contains('hidden');
      BB.ui.closeAllDropdowns();
      if (!wasHidden) return;
      const alerts = BB.store.getOverdueAlerts();
      nMenu.innerHTML = `
        <div class="dropdown-header">Overdue Alerts (${alerts.length})</div>
        ${alerts.length ? alerts.map(a => `
          <button class="dropdown-item" style="flex-direction:column;align-items:flex-start;gap:2px;" data-alert-kind="${a.kind}" data-alert-id="${a.id}">
            <span class="fw-600 text-danger fs-12">${BB.utils.esc(a.title)}</span>
            <span class="fs-12 text-muted">${BB.utils.esc(a.sub)}</span>
          </button>
        `).join('') : `<div style="padding:18px;text-align:center;" class="fs-12 text-muted">All caught up! No overdue invoices or bills.</div>`}
      `;
      nMenu.classList.remove('hidden');
      nMenu.querySelectorAll('[data-alert-kind]').forEach(btn => {
        btn.onclick = () => {
          BB.ui.closeAllDropdowns();
          if (btn.dataset.alertKind === 'invoice') BB.pages.sales.openInvoiceDetail(btn.dataset.alertId);
          else BB.app.navigate('bills');
        };
      });
    };

    // Help / Shortcuts modal
    document.getElementById('helpBtn').onclick = () => {
      BB.ui.openModal({
        title: 'Patel Techlink Integrators — Guide & Shortcuts',
        size: 'sm',
        body: `
          <div class="flex-col gap-12 fs-13">
            <div><strong>Keyboard Shortcuts</strong></div>
            <div class="flex justify-between"><span>Global search</span><kbd style="padding:2px 6px;border:1px solid var(--border);border-radius:4px;background:var(--surface-subtle);">Ctrl + K</kbd></div>
            <div class="flex justify-between"><span>Close modal / dialog</span><kbd style="padding:2px 6px;border:1px solid var(--border);border-radius:4px;background:var(--surface-subtle);">Esc</kbd></div>
            <div class="dropdown-divider"></div>
            <div><strong>Data Storage &amp; Safety</strong></div>
            <p class="text-muted" style="margin:0;line-height:1.5;">Your records are saved automatically in this browser (100% private &amp; offline). Use <strong>Backup Data</strong> in the bottom-left sidebar periodically to save a JSON backup file.</p>
            <div><strong>GST Auto-Split</strong></div>
            <p class="text-muted" style="margin:0;line-height:1.5;">Set your business State in <strong>Settings</strong>. When a customer's Place of Supply matches your state, BillBooks applies <strong>CGST + SGST</strong>; otherwise it applies <strong>IGST</strong> automatically.</p>
          </div>
        `,
        footer: `<button class="btn btn-primary btn-sm" id="helpOk">Got it</button>`,
        onMount: (el, close) => { el.querySelector('#helpOk').onclick = close; }
      });
    };

    // Global Search
    const sInput = document.getElementById('globalSearchInput');
    const sDrop = document.getElementById('globalSearchResults');
    sInput.oninput = () => this.runGlobalSearch(sInput.value.trim(), sDrop);
    sInput.onfocus = () => { if (sInput.value.trim()) this.runGlobalSearch(sInput.value.trim(), sDrop); };

    document.addEventListener('click', e => {
      if (!e.target.closest('.quick-add-wrap') && !e.target.closest('.notif-wrap') && !e.target.closest('.global-search-wrap')) {
        BB.ui.closeAllDropdowns();
      }
    });

    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        sInput.focus();
        sInput.select();
      }
    });
  },

  runGlobalSearch(q, drop) {
    if (!q) { drop.classList.add('hidden'); return; }
    const lq = q.toLowerCase();
    const s = BB.store.state;

    const invs = s.invoices.filter(i => {
      const c = BB.store.getCustomer(i.customerId);
      return (i.number || '').toLowerCase().includes(lq) || (c && c.name.toLowerCase().includes(lq));
    }).slice(0, 5);
    const custs = s.customers.filter(c => (c.name || '').toLowerCase().includes(lq) || (c.email || '').toLowerCase().includes(lq) || (c.gstin || '').toLowerCase().includes(lq)).slice(0, 4);
    const items = s.items.filter(it => (it.name || '').toLowerCase().includes(lq) || (it.hsn || '').toLowerCase().includes(lq) || (it.sku || '').toLowerCase().includes(lq)).slice(0, 4);
    const bills = s.bills.filter(b => {
      const v = BB.store.getVendor(b.vendorId);
      return (b.number || '').toLowerCase().includes(lq) || (v && v.name.toLowerCase().includes(lq));
    }).slice(0, 3);

    if (!invs.length && !custs.length && !items.length && !bills.length) {
      drop.innerHTML = `<div style="padding:16px;text-align:center;" class="fs-12 text-muted">No matches for "${BB.utils.esc(q)}"</div>`;
      drop.classList.remove('hidden');
      return;
    }

    let html = '';
    if (invs.length) {
      html += `<div class="search-group-label">Invoices</div>` + invs.map(i => {
        const c = BB.store.getCustomer(i.customerId);
        const info = BB.store.invoiceInfo(i);
        return `<button class="search-result-item" data-sr="inv" data-id="${i.id}">
          <span><strong>${BB.utils.esc(i.number)}</strong> &mdash; ${BB.utils.esc(c ? c.name : '')}</span>
          <span class="num fs-12 fw-600">${BB.utils.fmtMoney(info.total)}</span>
        </button>`;
      }).join('');
    }
    if (custs.length) {
      html += `<div class="search-group-label">Customers</div>` + custs.map(c => `
        <button class="search-result-item" data-sr="cust" data-id="${c.id}">
          <span><strong>${BB.utils.esc(c.name)}</strong></span>
          <span class="fs-12 text-muted">${BB.utils.esc(c.state || '')}</span>
        </button>
      `).join('');
    }
    if (items.length) {
      html += `<div class="search-group-label">Items</div>` + items.map(it => `
        <button class="search-result-item" data-sr="item" data-id="${it.id}">
          <span>${BB.utils.esc(it.name)}</span>
          <span class="num fs-12">${BB.utils.fmtMoney(it.rate)}</span>
        </button>
      `).join('');
    }
    if (bills.length) {
      html += `<div class="search-group-label">Bills</div>` + bills.map(b => `
        <button class="search-result-item" data-sr="bill" data-id="${b.id}">
          <span><strong>${BB.utils.esc(b.number)}</strong></span>
          <span class="num fs-12">${BB.utils.fmtMoney(BB.store.billInfo(b).total)}</span>
        </button>
      `).join('');
    }

    drop.innerHTML = html;
    drop.classList.remove('hidden');
    drop.querySelectorAll('[data-sr]').forEach(btn => {
      btn.onclick = () => {
        drop.classList.add('hidden');
        document.getElementById('globalSearchInput').value = '';
        const t = btn.dataset.sr;
        if (t === 'inv') BB.pages.sales.openInvoiceDetail(btn.dataset.id);
        else if (t === 'cust') this.navigate('customers');
        else if (t === 'item') this.navigate('items');
        else if (t === 'bill') this.navigate('bills');
      };
    });
  }
};

document.addEventListener('DOMContentLoaded', () => BB.app.init());
