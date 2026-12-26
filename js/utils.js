/* BillBooks — Formatting, GST / Tax Engine, Amount in Words & Helpers */
window.BB = window.BB || {};

BB.INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Madhya Pradesh', 'Maharashtra',
  'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal', 'Other / Outside India'
];

BB.CURRENCIES = {
  INR: { symbol: '₹', locale: 'en-IN', name: 'Indian Rupee (INR)' },
  USD: { symbol: '$', locale: 'en-US', name: 'US Dollar (USD)' },
  EUR: { symbol: '€', locale: 'en-IE', name: 'Euro (EUR)' },
  GBP: { symbol: '£', locale: 'en-GB', name: 'British Pound (GBP)' },
  AED: { symbol: 'AED ', locale: 'en-US', name: 'UAE Dirham (AED)' }
};

BB.EXPENSE_CATEGORIES = [
  'Rent & Office Lease',
  'Salaries & Wages',
  'Software & Subscriptions',
  'Cloud Hosting & Servers',
  'Marketing & Advertising',
  'Travel & Conveyance',
  'Utilities & Internet',
  'Office Supplies',
  'Professional & Legal Fees',
  'Bank Charges',
  'Repairs & Maintenance',
  'Cost of Goods Sold',
  'Telephone & Mobile',
  'Meals & Entertainment',
  'Taxes & Licenses',
  'Other Expenses'
];

BB.PAYMENT_MODES = [
  'Bank Transfer (NEFT/RTGS/IMPS)',
  'UPI',
  'Cash',
  'Cheque',
  'Credit Card',
  'Debit Card',
  'Online Gateway'
];

BB.utils = {
  uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  },

  esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  },

  today() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  },

  addDays(dateStr, days) {
    const d = dateStr ? new Date(dateStr + 'T00:00:00') : new Date();
    d.setDate(d.getDate() + Number(days || 0));
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  },

  daysBetween(a, b) {
    const d1 = new Date((a || this.today()) + 'T00:00:00');
    const d2 = new Date((b || this.today()) + 'T00:00:00');
    return Math.floor((d2 - d1) / 86400000);
  },

  fmtDate(dateStr) {
    if (!dateStr) return '—';
    const parts = String(dateStr).split('-');
    if (parts.length !== 3) return dateStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const m = months[parseInt(parts[1], 10) - 1] || parts[1];
    return `${parseInt(parts[2], 10)} ${m} ${parts[0]}`;
  },

  fmtMoney(amount, currencyCode) {
    const org = (BB.store && BB.store.state && BB.store.state.settings && BB.store.state.settings.org) || {};
    const code = currencyCode || org.currency || 'INR';
    const cur = BB.CURRENCIES[code] || BB.CURRENCIES.INR;
    const val = Number(amount) || 0;
    const neg = val < 0;
    const abs = Math.abs(val);
    let formatted;
    try {
      formatted = abs.toLocaleString(cur.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch (e) {
      formatted = abs.toFixed(2);
    }
    return (neg ? '-' : '') + cur.symbol + formatted;
  },

  fmtCompact(amount) {
    const org = (BB.store && BB.store.state && BB.store.state.settings && BB.store.state.settings.org) || {};
    const code = org.currency || 'INR';
    const cur = BB.CURRENCIES[code] || BB.CURRENCIES.INR;
    const val = Number(amount) || 0;
    const abs = Math.abs(val);
    const sign = val < 0 ? '-' : '';
    if (code === 'INR') {
      if (abs >= 1e7) return sign + cur.symbol + (abs / 1e7).toFixed(2) + 'Cr';
      if (abs >= 1e5) return sign + cur.symbol + (abs / 1e5).toFixed(1) + 'L';
      if (abs >= 1e3) return sign + cur.symbol + (abs / 1e3).toFixed(1) + 'K';
      return sign + cur.symbol + Math.round(abs);
    } else {
      if (abs >= 1e6) return sign + cur.symbol + (abs / 1e6).toFixed(2) + 'M';
      if (abs >= 1e3) return sign + cur.symbol + (abs / 1e3).toFixed(1) + 'K';
      return sign + cur.symbol + Math.round(abs);
    }
  },

  /**
   * Compute full invoice/estimate/bill/credit note totals with GST split
   * Intra-state (placeOfSupply === org.state) => CGST + SGST (50/50)
   * Inter-state (placeOfSupply !== org.state) => IGST (100%)
   */
  calcDocument(doc, orgSettings) {
    const org = orgSettings || (BB.store && BB.store.state && BB.store.state.settings && BB.store.state.settings.org) || {};
    const taxMode = doc.taxMode || org.taxMode || 'GST';
    const isGST = taxMode === 'GST';
    const orgState = (org.state || 'Maharashtra').trim().toLowerCase();
    const pos = (doc.placeOfSupply || org.state || 'Maharashtra').trim().toLowerCase();
    const isInterState = isGST && pos && orgState && pos !== orgState;

    const items = (doc.items || []).map(line => {
      const qty = Number(line.qty) || 0;
      const rate = Number(line.rate) || 0;
      const gross = this.round2(qty * rate);
      const discVal = Number(line.discount) || 0;
      const discType = line.discountType === 'flat' ? 'flat' : 'percent';
      const lineDiscount = discType === 'flat' ? this.round2(discVal) : this.round2(gross * (discVal / 100));
      const taxable = Math.max(0, this.round2(gross - lineDiscount));
      const taxRate = taxMode === 'NONE' ? 0 : (Number(line.taxRate) || 0);
      return {
        ...line,
        qty,
        rate,
        gross,
        discount: discVal,
        discountType: discType,
        lineDiscount,
        taxable,
        taxRate
      };
    });

    const subTotal = this.round2(items.reduce((s, l) => s + l.taxable, 0));
    const totalLineDiscount = this.round2(items.reduce((s, l) => s + l.lineDiscount, 0));

    const docDiscVal = Number(doc.discountValue) || 0;
    const docDiscType = doc.discountType === 'flat' ? 'flat' : 'percent';
    const docDiscount = docDiscType === 'flat' ? this.round2(docDiscVal) : this.round2(subTotal * (docDiscVal / 100));
    const afterDocDiscFactor = subTotal > 0 ? Math.max(0, (subTotal - docDiscount) / subTotal) : 1;

    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    let simpleTax = 0;
    const hsnMap = {};
    const rateMap = {};

    const calculatedItems = items.map(line => {
      const adjTaxable = this.round2(line.taxable * afterDocDiscFactor);
      const taxAmt = this.round2(adjTaxable * (line.taxRate / 100));
      let lCgst = 0, lSgst = 0, lIgst = 0;
      if (isGST) {
        if (isInterState) {
          lIgst = taxAmt;
          igst += taxAmt;
        } else {
          lCgst = this.round2(taxAmt / 2);
          lSgst = this.round2(taxAmt - lCgst);
          cgst += lCgst;
          sgst += lSgst;
        }
      } else {
        simpleTax += taxAmt;
      }

      if (line.taxRate > 0 || line.hsn) {
        const hsnKey = (line.hsn || 'N/A') + '|' + line.taxRate;
        if (!hsnMap[hsnKey]) {
          hsnMap[hsnKey] = { hsn: line.hsn || '—', taxRate: line.taxRate, taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0 };
        }
        hsnMap[hsnKey].taxable = this.round2(hsnMap[hsnKey].taxable + adjTaxable);
        hsnMap[hsnKey].cgst = this.round2(hsnMap[hsnKey].cgst + lCgst);
        hsnMap[hsnKey].sgst = this.round2(hsnMap[hsnKey].sgst + lSgst);
        hsnMap[hsnKey].igst = this.round2(hsnMap[hsnKey].igst + lIgst);
        hsnMap[hsnKey].tax = this.round2(hsnMap[hsnKey].tax + taxAmt);
      }

      const rKey = String(line.taxRate);
      if (!rateMap[rKey]) rateMap[rKey] = { rate: line.taxRate, taxable: 0, tax: 0, cgst: 0, sgst: 0, igst: 0 };
      rateMap[rKey].taxable = this.round2(rateMap[rKey].taxable + adjTaxable);
      rateMap[rKey].tax = this.round2(rateMap[rKey].tax + taxAmt);
      rateMap[rKey].cgst = this.round2(rateMap[rKey].cgst + lCgst);
      rateMap[rKey].sgst = this.round2(rateMap[rKey].sgst + lSgst);
      rateMap[rKey].igst = this.round2(rateMap[rKey].igst + lIgst);

      return { ...line, adjTaxable, taxAmount: taxAmt, cgst: lCgst, sgst: lSgst, igst: lIgst, lineTotal: this.round2(adjTaxable + taxAmt) };
    });

    cgst = this.round2(cgst);
    sgst = this.round2(sgst);
    igst = this.round2(igst);
    simpleTax = this.round2(simpleTax);
    const totalTax = isGST ? this.round2(cgst + sgst + igst) : simpleTax;
    const taxableTotal = this.round2(Math.max(0, subTotal - docDiscount));
    const shipping = this.round2(Number(doc.shipping) || 0);
    const adjustment = this.round2(Number(doc.adjustment) || 0);
    const rawTotal = this.round2(taxableTotal + totalTax + shipping + adjustment);
    const doRound = doc.roundOff !== false;
    const grandTotal = doRound ? Math.round(rawTotal) : rawTotal;
    const roundOffAmt = this.round2(grandTotal - rawTotal);

    return {
      items: calculatedItems,
      taxMode,
      isGST,
      isInterState,
      subTotal,
      totalLineDiscount,
      docDiscount,
      taxableTotal,
      cgst,
      sgst,
      igst,
      simpleTax,
      totalTax,
      shipping,
      adjustment,
      rawTotal,
      roundOffAmt,
      total: grandTotal,
      hsnSummary: Object.values(hsnMap),
      rateSummary: Object.values(rateMap).sort((a, b) => a.rate - b.rate)
    };
  },

  amountInWords(num, currencyCode) {
    const code = currencyCode || ((BB.store && BB.store.state && BB.store.state.settings.org.currency) || 'INR');
    const val = Math.abs(this.round2(num));
    const whole = Math.floor(val);
    const fraction = Math.round((val - whole) * 100);

    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
      'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    const twoDigit = n => {
      if (n < 20) return ones[n];
      return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
    };
    const threeDigit = n => {
      const h = Math.floor(n / 100);
      const r = n % 100;
      return (h ? ones[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? twoDigit(r) : '');
    };

    let words = '';
    if (whole === 0) {
      words = 'Zero';
    } else if (code === 'INR') {
      const crore = Math.floor(whole / 10000000);
      const lakh = Math.floor((whole % 10000000) / 100000);
      const thousand = Math.floor((whole % 100000) / 1000);
      const rest = whole % 1000;
      const parts = [];
      if (crore) parts.push(threeDigit(crore) + ' Crore');
      if (lakh) parts.push(twoDigit(lakh) + ' Lakh');
      if (thousand) parts.push(twoDigit(thousand) + ' Thousand');
      if (rest) parts.push(threeDigit(rest));
      words = parts.join(' ');
    } else {
      const billion = Math.floor(whole / 1e9);
      const million = Math.floor((whole % 1e9) / 1e6);
      const thousand = Math.floor((whole % 1e6) / 1e3);
      const rest = whole % 1e3;
      const parts = [];
      if (billion) parts.push(threeDigit(billion) + ' Billion');
      if (million) parts.push(threeDigit(million) + ' Million');
      if (thousand) parts.push(threeDigit(thousand) + ' Thousand');
      if (rest) parts.push(threeDigit(rest));
      words = parts.join(' ');
    }

    const units = {
      INR: ['Rupees', 'Paise'],
      USD: ['Dollars', 'Cents'],
      EUR: ['Euros', 'Cents'],
      GBP: ['Pounds', 'Pence'],
      AED: ['Dirhams', 'Fils']
    }[code] || ['Units', 'Subunits'];

    let res = `${units[0]} ${words}`;
    if (fraction > 0) res += ` and ${twoDigit(fraction)} ${units[1]}`;
    return res + ' Only';
  },

  exportCSV(filename, headers, rows) {
    const escapeCell = v => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [headers.map(escapeCell).join(',')];
    rows.forEach(r => lines.push(r.map(escapeCell).join(',')));
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    this.downloadBlob(filename, blob);
  },

  downloadJSON(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    this.downloadBlob(filename, blob);
  },

  downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  },

  statusLabel(status) {
    const map = {
      draft: 'Draft',
      sent: 'Sent',
      partial: 'Partially Paid',
      partially_paid: 'Partially Paid',
      paid: 'Paid',
      overdue: 'Overdue',
      void: 'Void',
      accepted: 'Accepted',
      declined: 'Declined',
      invoiced: 'Invoiced',
      open: 'Open',
      closed: 'Closed',
      unpaid: 'Unpaid'
    };
    return map[status] || (status ? status.charAt(0).toUpperCase() + status.slice(1) : '—');
  },

  monthKey(dateStr) {
    return dateStr ? String(dateStr).slice(0, 7) : '';
  },

  monthLabel(ym) {
    const [y, m] = ym.split('-');
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return (names[parseInt(m, 10) - 1] || m) + ' ' + String(y).slice(2);
  },

  lastNMonths(n) {
    const res = [];
    const now = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      res.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'));
    }
    return res;
  }
};
