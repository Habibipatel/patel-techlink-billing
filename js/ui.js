/* BillBooks — Modals, Toasts, Badges & UI Helpers */
window.BB = window.BB || {};

BB.ui = {
  _escHandler: null,

  toast(message, type) {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    const cls = type === 'error' ? 'toast-error' : type === 'warning' ? 'toast-warning' : type === 'success' ? 'toast-success' : '';
    const icon = type === 'error' ? BB.icons.alertCircle(16) : type === 'success' ? BB.icons.checkCircle(16) : BB.icons.check(16);
    el.className = 'toast ' + cls;
    el.innerHTML = `<span style="display:flex;flex-shrink:0;">${icon}</span><span>${BB.utils.esc(message)}</span>`;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 0.2s, transform 0.2s';
      setTimeout(() => el.remove(), 220);
    }, 3200);
  },

  badge(status) {
    const label = BB.utils.statusLabel(status);
    return `<span class="badge badge-${BB.utils.esc(status || 'draft')}">${BB.utils.esc(label)}</span>`;
  },

  openModal(opts) {
    const root = document.getElementById('modalRoot');
    const container = document.getElementById('modalContainer');
    const sizeCls = opts.size ? 'modal-' + opts.size : '';
    container.className = 'modal-container ' + sizeCls;
    container.innerHTML = `
      <div class="modal-header">
        <h3 class="modal-title">${BB.utils.esc(opts.title || '')}</h3>
        <button class="icon-btn" id="modalCloseX" aria-label="Close">${BB.icons.x(18)}</button>
      </div>
      <div class="modal-body" id="modalBody">${opts.body || ''}</div>
      ${opts.footer !== false ? `<div class="modal-footer" id="modalFooter">${opts.footer || ''}</div>` : ''}
    `;
    root.classList.remove('hidden');

    const close = () => this.closeModal();
    document.getElementById('modalCloseX').onclick = close;
    document.getElementById('modalBackdrop').onclick = opts.dismissable === false ? null : close;

    if (this._escHandler) document.removeEventListener('keydown', this._escHandler);
    this._escHandler = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', this._escHandler);

    if (typeof opts.onMount === 'function') opts.onMount(container, close);
  },

  closeModal() {
    const root = document.getElementById('modalRoot');
    if (root) root.classList.add('hidden');
    if (this._escHandler) {
      document.removeEventListener('keydown', this._escHandler);
      this._escHandler = null;
    }
  },

  confirm(title, message, onConfirm, opts) {
    const danger = opts && opts.danger;
    this.openModal({
      title: title || 'Confirm Action',
      size: 'sm',
      body: `<p style="margin:0;color:var(--text-secondary);line-height:1.55;">${BB.utils.esc(message)}</p>`,
      footer: `
        <button class="btn" id="confirmCancelBtn">Cancel</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirmOkBtn">${BB.utils.esc((opts && opts.okText) || 'Confirm')}</button>
      `,
      onMount: (el, close) => {
        el.querySelector('#confirmCancelBtn').onclick = close;
        el.querySelector('#confirmOkBtn').onclick = () => {
          close();
          if (onConfirm) onConfirm();
        };
      }
    });
  },

  emptyState(iconHtml, title, text, ctaHtml) {
    return `<div class="empty-state">
      <div class="empty-state-icon">${iconHtml}</div>
      <h3>${BB.utils.esc(title)}</h3>
      <p>${BB.utils.esc(text)}</p>
      ${ctaHtml || ''}
    </div>`;
  },

  closeAllDropdowns() {
    document.querySelectorAll('.dropdown-menu, .search-results-dropdown').forEach(el => el.classList.add('hidden'));
  }
};
