/* BillBooks — Items & Services Catalog */
window.BB = window.BB || {};
BB.pages = BB.pages || {};

BB.pages.items = {
  filterType: 'all',
  searchQuery: '',

  render(container) {
    const items = BB.store.state.items;
    const lowStock = BB.pages.stock ? BB.pages.stock.lowStockItems() : [];
    const lowIds = new Set(lowStock.map(x => x.id));
    const filtered = items.filter(it => {
      if (this.filterType === 'low') { if (!lowIds.has(it.id)) return false; }
      else if (this.filterType !== 'all' && it.type !== this.filterType) return false;
      if (this.searchQuery) {
        const q = this.searchQuery.toLowerCase();
        return (it.name || '').toLowerCase().includes(q) || (it.sku || '').toLowerCase().includes(q) || (it.hsn || '').toLowerCase().includes(q);
      }
      return true;
    });

    const goodsCount = items.filter(i => i.type === 'Goods').length;
    const svcCount = items.filter(i => i.type === 'Service').length;

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-group">
          <h1>Items</h1>
          <p class="page-subtitle">Manage products, services, HSN/SAC codes, tax rates, barcodes &amp; stock</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-sm" id="itemCatalogBtn">${BB.icons.eye(14)} Catalog View</button>
          <button class="btn btn-sm" id="itemStockLogBtn">${BB.icons.clock(14)} Stock Log</button>
          <button class="btn btn-sm" id="itemBarcodesBtn">${BB.icons.barcode(14)} Print Barcodes</button>
          <button class="btn btn-sm" id="exportItemsCsv">${BB.icons.download(14)} Export CSV</button>
          <button class="btn btn-primary btn-sm" id="newItemBtn">${BB.icons.plus(14)} New Item</button>
        </div>
      </div>

      ${lowStock.length ? `
        <div class="card mb-16" style="padding:11px 16px;background:var(--danger-soft);border-color:#fecaca;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <span class="fs-13 fw-600 text-danger">${BB.icons.alertCircle(15)} ${lowStock.length} item${lowStock.length === 1 ? '' : 's'} running low on stock: ${lowStock.map(x => `${BB.utils.esc(x.name)} (${x.stock})`).join(', ')}</span>
          <button class="btn btn-xs btn-danger-outline" id="viewLowStockBtn">View Low Stock</button>
        </div>
      ` : ''}

      <div class="card">
        <div class="tabs">
          <button class="tab-btn ${this.filterType === 'all' ? 'active' : ''}" data-tab="all">All <span class="tab-count">${items.length}</span></button>
          <button class="tab-btn ${this.filterType === 'Goods' ? 'active' : ''}" data-tab="Goods">Goods <span class="tab-count">${goodsCount}</span></button>
          <button class="tab-btn ${this.filterType === 'Service' ? 'active' : ''}" data-tab="Service">Services <span class="tab-count">${svcCount}</span></button>
          <button class="tab-btn ${this.filterType === 'low' ? 'active' : ''}" data-tab="low">Low Stock <span class="tab-count" style="${lowStock.length ? 'background:var(--danger-soft);color:var(--danger);' : ''}">${lowStock.length}</span></button>
        </div>
        <div class="table-toolbar">
          <div class="table-search">
            <span class="s-icon">${BB.icons.search(14)}</span>
            <input type="text" id="itemSearchInput" placeholder="Search name, SKU or HSN/SAC..." value="${BB.utils.esc(this.searchQuery)}" />
          </div>
          <span class="fs-12 text-muted">${filtered.length} item${filtered.length === 1 ? '' : 's'}</span>
        </div>
        <div class="table-wrap">
          ${filtered.length ? `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Name / Description</th>
                  <th>Type</th>
                  <th>SKU</th>
                  <th>HSN / SAC</th>
                  <th class="num">Rate</th>
                  <th class="num">Tax</th>
                  <th class="num">Stock</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(it => `
                  <tr>
                    <td>
                      <div class="fw-600">${BB.utils.esc(it.name)}</div>
                      ${it.desc ? `<div class="fs-12 text-muted">${BB.utils.esc(it.desc)}</div>` : ''}
                    </td>
                    <td><span class="badge ${it.type === 'Goods' ? 'badge-info' : 'badge-purple'}">${BB.utils.esc(it.type)}</span></td>
                    <td class="text-muted">${BB.utils.esc(it.sku || '—')}</td>
                    <td class="tabular">${BB.utils.esc(it.hsn || '—')}</td>
                    <td class="num fw-600">${BB.utils.esc(BB.utils.fmtMoney(it.rate))}<span class="fs-12 text-muted fw-500">/${BB.utils.esc(it.unit || 'Unit')}</span></td>
                    <td class="num">${Number(it.taxRate) || 0}%</td>
                    <td class="num">${it.type === 'Goods' && it.stock !== null && it.stock !== '' ? `<span class="${Number(it.stock) <= 5 ? 'text-danger fw-600' : ''}">${BB.utils.esc(it.stock)}</span>` : '<span class="text-muted">—</span>'}</td>
                    <td class="text-right">
                      <div class="row-actions">
                        ${it.type === 'Goods' ? `<button class="btn btn-xs" title="Adjust Stock" data-stk="${it.id}">Stock</button>` : ''}
                        <button class="icon-btn" title="Print Barcode" data-bc="${it.id}">${BB.icons.barcode(15)}</button>
                        <button class="icon-btn" title="Edit" data-edit="${it.id}">${BB.icons.edit(15)}</button>
                        <button class="icon-btn" title="Delete" data-del="${it.id}" style="color:var(--danger);">${BB.icons.trash(15)}</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : BB.ui.emptyState(BB.icons.box(24), 'No items found', 'Add products or services to speed up invoicing.', `<button class="btn btn-primary btn-sm" id="emptyAddItem">${BB.icons.plus(14)} Add Item</button>`)}
        </div>
      </div>
    `;

    container.querySelector('#newItemBtn').onclick = () => this.openItemModal();
    container.querySelector('#itemCatalogBtn').onclick = () => BB.pages.catalog.openModal();
    container.querySelector('#itemStockLogBtn').onclick = () => BB.pages.stock.openLogModal();
    container.querySelector('#itemBarcodesBtn').onclick = () => BB.pages.barcodes.open();
    const lowBtn = container.querySelector('#viewLowStockBtn');
    if (lowBtn) lowBtn.onclick = () => { this.filterType = 'low'; this.render(container); };
    container.querySelectorAll('[data-stk]').forEach(b => b.onclick = () => BB.pages.stock.openAdjustModal(b.dataset.stk));
    container.querySelectorAll('[data-bc]').forEach(b => b.onclick = () => BB.pages.barcodes.open(b.dataset.bc));
    const emptyBtn = container.querySelector('#emptyAddItem');
    if (emptyBtn) emptyBtn.onclick = () => this.openItemModal();

    container.querySelector('#exportItemsCsv').onclick = () => {
      BB.utils.exportCSV('billbooks-items.csv',
        ['Name', 'Type', 'SKU', 'HSN/SAC', 'Unit', 'Selling Rate', 'Cost Price', 'Tax Rate %', 'Stock', 'Description'],
        items.map(i => [i.name, i.type, i.sku, i.hsn, i.unit, i.rate, i.cost || 0, i.taxRate, i.stock === null ? '' : i.stock, i.desc])
      );
      BB.ui.toast('Items exported to CSV', 'success');
    };

    container.querySelectorAll('[data-tab]').forEach(btn => {
      btn.onclick = () => { this.filterType = btn.dataset.tab; this.render(container); };
    });

    const search = container.querySelector('#itemSearchInput');
    search.oninput = e => {
      this.searchQuery = e.target.value;
      const pos = e.target.selectionStart;
      this.render(container);
      const next = container.querySelector('#itemSearchInput');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    };

    container.querySelectorAll('[data-edit]').forEach(btn => {
      btn.onclick = () => this.openItemModal(BB.store.getItem(btn.dataset.edit));
    });
    container.querySelectorAll('[data-del]').forEach(btn => {
      btn.onclick = () => {
        const item = BB.store.getItem(btn.dataset.del);
        BB.ui.confirm('Delete Item', `Delete "${item.name}" from your catalog? Existing invoices won't be affected.`, () => {
          BB.store.state.items = BB.store.state.items.filter(x => x.id !== item.id);
          BB.store.save();
          BB.ui.toast('Item deleted', 'success');
          this.render(container);
        }, { danger: true, okText: 'Delete' });
      };
    });
  },

  openItemModal(existing, onSaved) {
    const it = existing || { type: 'Service', name: '', sku: '', hsn: '', unit: 'Pcs', rate: '', cost: '', taxRate: 18, stock: '', desc: '' };
    const rates = BB.store.state.settings.taxRates || [0, 5, 12, 18, 28];

    BB.ui.openModal({
      title: existing ? 'Edit Item' : 'New Item / Service',
      size: 'lg',
      body: `
        <form id="itemForm" class="form-grid">
          <div class="form-group">
            <label class="form-label">Item Name <span class="req">*</span></label>
            <input class="form-control" name="name" required value="${BB.utils.esc(it.name)}" placeholder="e.g. Web Development Service" />
          </div>
          <div class="form-group">
            <label class="form-label">Type</label>
            <select class="form-control" name="type">
              <option value="Service" ${it.type === 'Service' ? 'selected' : ''}>Service</option>
              <option value="Goods" ${it.type === 'Goods' ? 'selected' : ''}>Goods (Product)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Selling Rate <span class="req">*</span></label>
            <input class="form-control" type="number" step="0.01" min="0" name="rate" required value="${BB.utils.esc(it.rate)}" placeholder="0.00" />
          </div>
          <div class="form-group">
            <label class="form-label">Cost Price (Purchase)</label>
            <input class="form-control" type="number" step="0.01" min="0" name="cost" value="${BB.utils.esc(it.cost || '')}" placeholder="0.00" />
          </div>
          <div class="form-group">
            <label class="form-label">Tax Rate (%)</label>
            <select class="form-control" name="taxRate">
              ${rates.map(r => `<option value="${r}" ${Number(it.taxRate) === Number(r) ? 'selected' : ''}>${r}% GST/Tax</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Unit</label>
            <input class="form-control" name="unit" value="${BB.utils.esc(it.unit || 'Pcs')}" placeholder="Pcs, Hour, Month, Kg..." />
          </div>
          <div class="form-group">
            <label class="form-label">HSN / SAC Code</label>
            <input class="form-control" name="hsn" value="${BB.utils.esc(it.hsn || '')}" placeholder="e.g. 998314 or 844332" />
          </div>
          <div class="form-group">
            <label class="form-label">SKU</label>
            <input class="form-control" name="sku" value="${BB.utils.esc(it.sku || '')}" placeholder="Optional item code" />
          </div>
          <div class="form-group" id="stockGroup" style="${it.type === 'Goods' ? '' : 'opacity:0.6;'}">
            <label class="form-label">Stock On Hand (Goods)</label>
            <input class="form-control" type="number" step="1" name="stock" value="${it.stock === null || it.stock === undefined ? '' : BB.utils.esc(it.stock)}" placeholder="Optional quantity" />
          </div>
          <div class="form-group full">
            <label class="form-label">Description</label>
            <textarea class="form-control" name="desc" placeholder="Shown on invoices below item name">${BB.utils.esc(it.desc || '')}</textarea>
          </div>
        </form>
      `,
      footer: `
        <button class="btn" id="itemCancel">Cancel</button>
        <button class="btn btn-primary" id="itemSave">${existing ? 'Save Changes' : 'Create Item'}</button>
      `,
      onMount: (el, close) => {
        el.querySelector('#itemCancel').onclick = close;
        const form = el.querySelector('#itemForm');
        form.type.onchange = () => {
          el.querySelector('#stockGroup').style.opacity = form.type.value === 'Goods' ? '1' : '0.6';
        };
        el.querySelector('#itemSave').onclick = () => {
          if (!form.reportValidity()) return;
          const record = {
            id: existing ? existing.id : BB.utils.uid('itm'),
            name: form.name.value.trim(),
            type: form.type.value,
            rate: Number(form.rate.value) || 0,
            cost: Number(form.cost.value) || 0,
            taxRate: Number(form.taxRate.value) || 0,
            unit: form.unit.value.trim() || 'Unit',
            hsn: form.hsn.value.trim(),
            sku: form.sku.value.trim(),
            stock: form.type.value === 'Goods' && form.stock.value !== '' ? Number(form.stock.value) : null,
            desc: form.desc.value.trim()
          };
          if (existing) {
            const idx = BB.store.state.items.findIndex(x => x.id === existing.id);
            if (idx >= 0) BB.store.state.items[idx] = record;
            BB.ui.toast('Item updated', 'success');
          } else {
            BB.store.state.items.unshift(record);
            BB.store.log(`Added item "${record.name}"`, '#2563eb');
            BB.ui.toast('Item created', 'success');
          }
          BB.store.save();
          close();
          if (onSaved) onSaved(record);
          else BB.app.rerender();
        };
      }
    });
  }
};
