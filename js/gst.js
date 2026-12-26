/* Patel Techlink Integrators — GST Fetch, Reconciliation, GSTR-1/2B/3B & E-Invoice Engine */
window.BB = window.BB || {};

BB.gst = {
  STATE_CODES: {
    '01': 'Jammu & Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh',
    '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan',
    '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim', '12': 'Arunachal Pradesh',
    '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram', '16': 'Tripura',
    '17': 'Meghalaya', '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand',
    '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh', '24': 'Gujarat',
    '25': 'Daman & Diu', '26': 'Dadra & Nagar Haveli and Daman & Diu', '27': 'Maharashtra',
    '28': 'Andhra Pradesh', '29': 'Karnataka', '30': 'Goa', '31': 'Lakshadweep',
    '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry', '35': 'Andaman & Nicobar Islands',
    '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh', '97': 'Other / Outside India'
  },

  ENTITY_TYPES: {
    C: 'Company (Pvt Ltd / Ltd)',
    P: 'Individual / Proprietorship',
    H: 'Hindu Undivided Family (HUF)',
    F: 'Partnership Firm / LLP',
    A: 'Association of Persons (AOP)',
    T: 'Trust',
    B: 'Body of Individuals (BOI)',
    L: 'Local Authority',
    J: 'Artificial Juridical Person',
    G: 'Government'
  },

  getStateCode(stateName) {
    const s = (stateName || '').trim().toLowerCase();
    for (const [code, name] of Object.entries(this.STATE_CODES)) {
      if (name.toLowerCase() === s) return code;
    }
    return '27';
  },

  defaultConfig() {
    return {
      enabled: false,
      provider: 'custom',
      gstinLookupUrl: '',
      gstr1PushUrl: '',
      gstr2bFetchUrl: '',
      einvoicePushUrl: '',
      apiKey: '',
      authHeader: 'x-api-key',
      authToken: '',
      useProxy: true,
      sandbox: true,
      lastGstr2b: null,
      history: []
    };
  },

  getConfig() {
    if (!BB.store.state.gst || typeof BB.store.state.gst !== 'object') {
      BB.store.state.gst = this.defaultConfig();
    } else {
      const def = this.defaultConfig();
      Object.keys(def).forEach(k => {
        if (BB.store.state.gst[k] === undefined) BB.store.state.gst[k] = def[k];
      });
    }
    return BB.store.state.gst;
  },

  addHistory(action, period, status, summary, count) {
    const cfg = this.getConfig();
    cfg.history.unshift({
      id: BB.utils.uid('gstlog'),
      time: new Date().toISOString().slice(0, 16).replace('T', ' '),
      action,
      period: period || '',
      status, // 'success' | 'warning' | 'error'
      summary,
      count: count || 0
    });
    if (cfg.history.length > 50) cfg.history.length = 50;
    BB.store.save();
  },

  /* Official GSTIN Mod-36 Checksum Verification */
  verifyChecksum(gstin) {
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) return false;
    let factor = 2, sum = 0;
    for (let i = 13; i >= 0; i--) {
      const codePoint = chars.indexOf(gstin[i]);
      if (codePoint < 0) return false;
      let addend = factor * codePoint;
      factor = factor === 2 ? 1 : 2;
      addend = Math.floor(addend / 36) + (addend % 36);
      sum += addend;
    }
    const checkCode = (36 - (sum % 36)) % 36;
    return chars[checkCode] === gstin[14];
  },

  /* Offline Instant GSTIN Parser */
  parseGSTIN(raw) {
    const gstin = String(raw || '').trim().toUpperCase();
    if (!gstin) return { valid: false, error: 'Please enter a 15-character GSTIN.' };
    if (gstin.length !== 15) return { valid: false, error: `GSTIN must be 15 characters (entered ${gstin.length}).` };
    const formatOk = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin);
    const stateCode = gstin.slice(0, 2);
    const state = this.STATE_CODES[stateCode] || '';
    const pan = gstin.slice(2, 12);
    const entityChar = pan.charAt(3);
    const entityType = this.ENTITY_TYPES[entityChar] || 'Business Entity';
    const checksumOk = formatOk ? this.verifyChecksum(gstin) : false;

    if (!formatOk) {
      return { valid: false, gstin, error: 'Invalid GSTIN format. Expected e.g. 27AABCP1234A1Z5.' };
    }
    return {
      valid: true,
      checksumOk,
      gstin,
      stateCode,
      state: state || 'Other / Outside India',
      pan,
      entityType,
      status: checksumOk ? 'Valid Format & Checksum' : 'Format Valid (Checksum Mismatch — double-check digit)'
    };
  },

  /* Internal HTTP request helper (routes via local /api/gst-proxy when enabled to avoid CORS) */
  async _request(method, url, payload) {
    const cfg = this.getConfig();
    const headers = { 'Content-Type': 'application/json' };
    if (cfg.apiKey && cfg.authHeader) headers[cfg.authHeader] = cfg.apiKey;
    if (cfg.authToken) headers['Authorization'] = cfg.authToken.startsWith('Bearer ') ? cfg.authToken : 'Bearer ' + cfg.authToken;

    const isHttpLocal = window.location.protocol === 'http:';
    if (cfg.useProxy && isHttpLocal) {
      const resp = await fetch('/api/gst-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method, url, headers, body: payload || null })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data._proxyError) {
        throw new Error(data.error || data._proxyError || `HTTP ${resp.status}`);
      }
      return data.data !== undefined ? data.data : data;
    }

    const resp = await fetch(url, {
      method,
      headers,
      body: method !== 'GET' && payload ? JSON.stringify(payload) : undefined
    });
    const text = await resp.text();
    let json = {};
    try { json = JSON.parse(text); } catch (e) { json = { raw: text }; }
    if (!resp.ok) throw new Error(json.message || json.error || `HTTP ${resp.status}`);
    return json;
  },

  /* Auto-fetch Party Details from GSTIN (Live API if configured, else Instant Offline Decode) */
  async fetchGSTIN(rawGstin) {
    const parsed = this.parseGSTIN(rawGstin);
    if (!parsed.valid) return { ok: false, source: 'offline', error: parsed.error };

    const cfg = this.getConfig();
    if (cfg.enabled && cfg.gstinLookupUrl) {
      try {
        const url = cfg.gstinLookupUrl.replace(/\{gstin\}/gi, encodeURIComponent(parsed.gstin));
        const res = await this._request('GET', url);
        // Normalize across common Indian GSP response shapes (GSTN / ClearTax / AppyFlow / Sandbox / Masters India)
        const d = res.taxpayerInfo || res.data || res;
        const addrObj = (d.pradr && d.pradr.addr) || d.principalPlaceOfBusiness?.address || {};
        const addrParts = typeof d.pradr === 'string' ? [d.pradr] : [
          addrObj.bno, addrObj.bnm, addrObj.st, addrObj.loc, addrObj.dst || addrObj.city,
          addrObj.pncd ? 'PIN - ' + addrObj.pncd : ''
        ].filter(Boolean);
        const liveState = addrObj.stcd || d.state || parsed.state;
        const result = {
          ok: true,
          source: 'live',
          gstin: parsed.gstin,
          legalName: d.lgnm || d.legalName || d.legal_name || '',
          tradeName: d.tradeNam || d.tradeName || d.trade_name || '',
          state: BB.INDIAN_STATES.includes(liveState) ? liveState : parsed.state,
          stateCode: parsed.stateCode,
          pan: parsed.pan,
          entityType: d.ctb || parsed.entityType,
          status: d.sts || d.status || 'Active',
          address: addrParts.join(', ')
        };
        this.addHistory('GSTIN Fetch', '', 'success', `Fetched ${parsed.gstin} via live API (${result.tradeName || result.legalName || 'OK'})`, 1);
        return result;
      } catch (err) {
        this.addHistory('GSTIN Fetch', '', 'warning', `Live API failed (${err.message}); used offline decode`, 1);
        return {
          ok: true,
          source: 'offline-fallback',
          warning: `Live API error: ${err.message}. State & PAN auto-filled offline.`,
          ...parsed,
          legalName: '',
          tradeName: '',
          address: ''
        };
      }
    }

    return {
      ok: true,
      source: 'offline',
      ...parsed,
      legalName: '',
      tradeName: '',
      address: ''
    };
  },

  /* Helper: Period YYYY-MM */
  currentPeriod() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  },

  periodToFP(ym) {
    // '2026-12' -> '122026' (GSTN format MMYYYY)
    const [y, m] = String(ym || this.currentPeriod()).split('-');
    return String(m).padStart(2, '0') + String(y);
  },

  fmtGSTDate(dateStr) {
    // '2026-12-26' -> '26-12-2026' (GSTN format DD-MM-YYYY)
    if (!dateStr) return '';
    const p = String(dateStr).split('-');
    return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : dateStr;
  },

  /* Build Official GST Portal GSTR-1 JSON Payload */
  buildGSTR1(periodYM) {
    const s = BB.store.state;
    const org = s.settings.org;
    const fp = this.periodToFP(periodYM);
    const matchesPeriod = d => !periodYM || periodYM === 'all' || String(d || '').startsWith(periodYM);

    const invoices = s.invoices.filter(i => i.status !== 'void' && i.status !== 'draft' && matchesPeriod(i.date));
    const creditNotes = s.creditNotes.filter(c => matchesPeriod(c.date));

    const b2bMap = {};
    const b2csMap = {};
    const cdnrMap = {};
    const hsnMap = {};

    const b2bRows = [];
    const b2csRows = [];
    const cdnrRows = [];

    invoices.forEach(inv => {
      const cust = BB.store.getCustomer(inv.customerId) || {};
      const calc = BB.utils.calcDocument(inv, org);
      const posCode = this.getStateCode(inv.placeOfSupply || cust.state || org.state);
      const gstin = (cust.gstin || '').trim().toUpperCase();
      const isReg = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin);

      // Aggregate HSN
      calc.items.forEach(l => {
        const hk = (l.hsn || '998314') + '|' + l.taxRate;
        if (!hsnMap[hk]) {
          hsnMap[hk] = { hsn_sc: l.hsn || '998314', desc: l.name || 'Service', uqc: l.unit === 'Pcs' ? 'PCS' : 'OTH', qty: 0, rt: l.taxRate, txval: 0, iamt: 0, camt: 0, samt: 0, csamt: 0 };
        }
        hsnMap[hk].qty = BB.utils.round2(hsnMap[hk].qty + (Number(l.qty) || 0));
        hsnMap[hk].txval = BB.utils.round2(hsnMap[hk].txval + l.adjTaxable);
        hsnMap[hk].iamt = BB.utils.round2(hsnMap[hk].iamt + l.igst);
        hsnMap[hk].camt = BB.utils.round2(hsnMap[hk].camt + l.cgst);
        hsnMap[hk].samt = BB.utils.round2(hsnMap[hk].samt + l.sgst);
      });

      if (isReg) {
        if (!b2bMap[gstin]) b2bMap[gstin] = { ctin: gstin, customerName: cust.name || '', inv: [] };
        const itms = calc.rateSummary.map((r, idx) => ({
          num: (idx + 1) * 100 + Math.round(r.rate),
          itm_det: {
            rt: r.rate,
            txval: r.taxable,
            iamt: r.igst,
            camt: r.cgst,
            samt: r.sgst,
            csamt: 0
          }
        }));
        b2bMap[gstin].inv.push({
          inum: inv.number,
          idt: this.fmtGSTDate(inv.date),
          val: calc.total,
          pos: posCode,
          rchrg: 'N',
          inv_typ: 'R',
          itms
        });
        b2bRows.push({
          gstin,
          customer: cust.name || '—',
          number: inv.number,
          date: inv.date,
          pos: inv.placeOfSupply || cust.state,
          taxable: calc.taxableTotal,
          cgst: calc.cgst,
          sgst: calc.sgst,
          igst: calc.igst,
          total: calc.total
        });
      } else {
        calc.rateSummary.forEach(r => {
          const k = posCode + '|' + r.rate + '|' + (calc.isInterState ? 'INTER' : 'INTRA');
          if (!b2csMap[k]) {
            b2csMap[k] = { sply_ty: calc.isInterState ? 'INTER' : 'INTRA', pos: posCode, state: inv.placeOfSupply || org.state, typ: 'OE', rt: r.rate, txval: 0, iamt: 0, camt: 0, samt: 0, csamt: 0 };
          }
          b2csMap[k].txval = BB.utils.round2(b2csMap[k].txval + r.taxable);
          b2csMap[k].iamt = BB.utils.round2(b2csMap[k].iamt + r.igst);
          b2csMap[k].camt = BB.utils.round2(b2csMap[k].camt + r.cgst);
          b2csMap[k].samt = BB.utils.round2(b2csMap[k].samt + r.sgst);
        });
        b2csRows.push({
          customer: cust.name || 'Unregistered',
          number: inv.number,
          date: inv.date,
          pos: inv.placeOfSupply || org.state,
          taxable: calc.taxableTotal,
          cgst: calc.cgst,
          sgst: calc.sgst,
          igst: calc.igst,
          total: calc.total
        });
      }
    });

    creditNotes.forEach(cn => {
      const cust = BB.store.getCustomer(cn.customerId) || {};
      const calc = BB.utils.calcDocument(cn, org);
      const gstin = (cust.gstin || '').trim().toUpperCase();
      const posCode = this.getStateCode(cn.placeOfSupply || cust.state || org.state);
      if (gstin) {
        if (!cdnrMap[gstin]) cdnrMap[gstin] = { ctin: gstin, nt: [] };
        cdnrMap[gstin].nt.push({
          ntty: 'C',
          nt_num: cn.number,
          nt_dt: this.fmtGSTDate(cn.date),
          val: calc.total,
          pos: posCode,
          rchrg: 'N',
          inv_typ: 'R',
          itms: calc.rateSummary.map((r, idx) => ({
            num: (idx + 1) * 100 + Math.round(r.rate),
            itm_det: { rt: r.rate, txval: r.taxable, iamt: r.igst, camt: r.cgst, samt: r.sgst, csamt: 0 }
          }))
        });
      }
      cdnrRows.push({
        gstin: gstin || 'URD',
        customer: cust.name || '—',
        number: cn.number,
        date: cn.date,
        reason: cn.reason || 'Credit Note',
        taxable: calc.taxableTotal,
        tax: calc.totalTax,
        total: calc.total
      });
    });

    const hsnList = Object.values(hsnMap).map((h, i) => ({ num: i + 1, ...h }));
    const payload = {
      gstin: (org.gstin || '').toUpperCase(),
      fp,
      version: 'GST3.1.2',
      hash: 'hash',
      b2b: Object.values(b2bMap).map(g => ({ ctin: g.ctin, inv: g.inv })),
      b2cs: Object.values(b2csMap).map(({ state, ...rest }) => rest),
      cdnr: Object.values(cdnrMap),
      hsn: { data: hsnList }
    };

    const totals = {
      taxable: BB.utils.round2(invoices.reduce((sum, i) => sum + BB.utils.calcDocument(i, org).taxableTotal, 0)),
      cgst: BB.utils.round2(invoices.reduce((sum, i) => sum + BB.utils.calcDocument(i, org).cgst, 0)),
      sgst: BB.utils.round2(invoices.reduce((sum, i) => sum + BB.utils.calcDocument(i, org).sgst, 0)),
      igst: BB.utils.round2(invoices.reduce((sum, i) => sum + BB.utils.calcDocument(i, org).igst, 0)),
      tax: BB.utils.round2(invoices.reduce((sum, i) => sum + BB.utils.calcDocument(i, org).totalTax, 0)),
      invCount: invoices.length
    };

    return { payload, b2bRows, b2csRows, b2csSummary: Object.values(b2csMap), cdnrRows, hsnList, totals, fp };
  },

  /* Build GSTR-3B Summary with ITC Cross-Utilization Set-Off */
  buildGSTR3B(periodYM) {
    const s = BB.store.state;
    const org = s.settings.org;
    const matchesPeriod = d => !periodYM || periodYM === 'all' || String(d || '').startsWith(periodYM);

    const g1 = this.buildGSTR1(periodYM);
    const out = { taxable: g1.totals.taxable, igst: g1.totals.igst, cgst: g1.totals.cgst, sgst: g1.totals.sgst };

    // Eligible ITC from Bills + Expenses
    let itcIgst = 0, itcCgst = 0, itcSgst = 0;
    s.bills.filter(b => b.status !== 'void' && matchesPeriod(b.date)).forEach(b => {
      const calc = BB.utils.calcDocument(b, org);
      itcIgst += calc.igst;
      itcCgst += calc.cgst;
      itcSgst += calc.sgst;
    });
    s.expenses.filter(e => matchesPeriod(e.date)).forEach(e => {
      const tax = (Number(e.amount) || 0) * ((Number(e.taxRate) || 0) / 100);
      itcCgst += tax / 2;
      itcSgst += tax / 2;
    });
    const itc = {
      igst: BB.utils.round2(itcIgst),
      cgst: BB.utils.round2(itcCgst),
      sgst: BB.utils.round2(itcSgst),
      total: BB.utils.round2(itcIgst + itcCgst + itcSgst)
    };

    // Standard GST ITC Set-off order (IGST -> CGST/SGST)
    let remOutI = out.igst, remOutC = out.cgst, remOutS = out.sgst;
    let remItcI = itc.igst, remItcC = itc.cgst, remItcS = itc.sgst;

    const uII = Math.min(remOutI, remItcI); remOutI -= uII; remItcI -= uII;
    const uIC = Math.min(remOutC, remItcI); remOutC -= uIC; remItcI -= uIC;
    const uIS = Math.min(remOutS, remItcI); remOutS -= uIS; remItcI -= uIS;
    const uCC = Math.min(remOutC, remItcC); remOutC -= uCC; remItcC -= uCC;
    const uCI = Math.min(remOutI, remItcC); remOutI -= uCI; remItcC -= uCI;
    const uSS = Math.min(remOutS, remItcS); remOutS -= uSS; remItcS -= uSS;
    const uSI = Math.min(remOutI, remItcS); remOutI -= uSI; remItcS -= uSI;

    const cash = {
      igst: BB.utils.round2(Math.max(0, remOutI)),
      cgst: BB.utils.round2(Math.max(0, remOutC)),
      sgst: BB.utils.round2(Math.max(0, remOutS))
    };
    cash.total = BB.utils.round2(cash.igst + cash.cgst + cash.sgst);

    const creditCarry = {
      igst: BB.utils.round2(Math.max(0, remItcI)),
      cgst: BB.utils.round2(Math.max(0, remItcC)),
      sgst: BB.utils.round2(Math.max(0, remItcS))
    };

    const json = {
      gstin: (org.gstin || '').toUpperCase(),
      ret_period: this.periodToFP(periodYM),
      sup_details: {
        osup_det: { txval: out.taxable, iamt: out.igst, camt: out.cgst, samt: out.sgst, csamt: 0 }
      },
      itc_elg: {
        itc_avl: [{ ty: 'OTH', iamt: itc.igst, camt: itc.cgst, samt: itc.sgst, csamt: 0 }]
      },
      tax_payable_cash: cash
    };

    return { out, itc, cash, creditCarry, usedItc: { igst: BB.utils.round2(out.igst - cash.igst), cgst: BB.utils.round2(out.cgst - cash.cgst), sgst: BB.utils.round2(out.sgst - cash.sgst) }, json };
  },

  /* NIC e-Invoice (IRN) v1.1 Payload Generator */
  buildEInvoiceJSON(invoiceId) {
    const inv = BB.store.getInvoice(invoiceId);
    if (!inv) return null;
    const org = BB.store.state.settings.org;
    const cust = BB.store.getCustomer(inv.customerId) || {};
    const calc = BB.utils.calcDocument(inv, org);

    return {
      Version: '1.1',
      TranDtls: { TaxSch: 'GST', SupTyp: 'B2B', RegRev: 'N' },
      DocDtls: { Typ: 'INV', No: inv.number, Dt: this.fmtGSTDate(inv.date).replace(/-/g, '/') },
      SellerDtls: {
        Gstin: (org.gstin || '').toUpperCase(),
        LglNm: org.name,
        Addr1: (org.address || '').split('\n')[0] || 'Office',
        Loc: org.state || 'Maharashtra',
        Pin: 400051,
        Stcd: this.getStateCode(org.state)
      },
      BuyerDtls: {
        Gstin: (cust.gstin || 'URP').toUpperCase(),
        LglNm: cust.company || cust.name || 'Buyer',
        Pos: this.getStateCode(inv.placeOfSupply || cust.state || org.state),
        Addr1: (cust.address || '').split('\n')[0] || 'Customer Address',
        Loc: cust.state || org.state,
        Stcd: this.getStateCode(cust.state || org.state)
      },
      ItemList: calc.items.map((l, idx) => ({
        SlNo: String(idx + 1),
        PrdDesc: l.name,
        IsServc: (l.hsn || '').startsWith('99') ? 'Y' : 'N',
        HsnCd: l.hsn || '998314',
        Qty: l.qty,
        Unit: l.unit === 'Pcs' ? 'PCS' : 'OTH',
        UnitPrice: l.rate,
        TotAmt: l.gross,
        Discount: l.lineDiscount,
        AssAmt: l.adjTaxable,
        GstRt: l.taxRate,
        IgstAmt: l.igst,
        CgstAmt: l.cgst,
        SgstAmt: l.sgst,
        TotItemVal: l.lineTotal
      })),
      ValDtls: {
        AssVal: calc.taxableTotal,
        CgstVal: calc.cgst,
        SgstVal: calc.sgst,
        IgstVal: calc.igst,
        Discount: calc.docDiscount,
        OthChrg: BB.utils.round2(calc.shipping + calc.adjustment),
        RndOffAmt: calc.roundOffAmt,
        TotInvVal: calc.total
      }
    };
  },

  /* Parse & Reconcile Official GSTR-2B JSON against Books (Bills) */
  parseGSTR2BEntries(json) {
    const entries = [];
    // Support standard GSTN GSTR-2B format: data.docdata.b2b
    const b2bList = (json && json.data && json.data.docdata && json.data.docdata.b2b)
      || (json && json.docdata && json.docdata.b2b)
      || (json && Array.isArray(json.b2b) ? json.b2b : []);

    b2bList.forEach(supp => {
      const ctin = (supp.ctin || '').toUpperCase();
      const trdnm = supp.trdnm || supp.supplierName || ctin;
      (supp.inv || []).forEach(inv => {
        const dtParts = String(inv.dt || '').split('-');
        const isoDate = dtParts.length === 3 && dtParts[2].length === 4 ? `${dtParts[2]}-${dtParts[1]}-${dtParts[0]}` : (inv.dt || BB.utils.today());
        let txval = 0, igst = 0, cgst = 0, sgst = 0;
        const items = (inv.items || inv.itms || []).map(it => {
          const d = it.itm_det || it;
          txval += Number(d.txval) || 0;
          igst += Number(d.iamt) || 0;
          cgst += Number(d.camt) || 0;
          sgst += Number(d.samt) || 0;
          return { rt: Number(d.rt) || 0, txval: Number(d.txval) || 0 };
        });
        const totalTax = BB.utils.round2(igst + cgst + sgst);
        const val = BB.utils.round2(Number(inv.val) || (txval + totalTax));
        const maxRate = items.length ? Math.max(...items.map(i => i.rt)) : 18;
        entries.push({
          ctin,
          supplierName: trdnm,
          inum: inv.inum || '',
          date: isoDate,
          pos: inv.pos || '27',
          txval: BB.utils.round2(txval),
          igst: BB.utils.round2(igst),
          cgst: BB.utils.round2(cgst),
          sgst: BB.utils.round2(sgst),
          tax: totalTax,
          val,
          taxRate: maxRate
        });
      });
    });
    return entries;
  },

  reconcileGSTR2B(gstr2bJson) {
    const entries = this.parseGSTR2BEntries(gstr2bJson);
    const bills = BB.store.state.bills.filter(b => b.status !== 'void');
    const results = entries.map(e => {
      const match = bills.find(b => {
        const vend = BB.store.getVendor(b.vendorId);
        const refMatch = (b.reference || '').trim().toLowerCase() === e.inum.trim().toLowerCase()
          || (b.number || '').trim().toLowerCase() === e.inum.trim().toLowerCase();
        const gstMatch = vend && (vend.gstin || '').trim().toUpperCase() === e.ctin;
        return refMatch && (gstMatch || !e.ctin);
      });

      if (!match) return { ...e, status: 'missing', billId: null, billTotal: 0, diff: e.val };
      const bInfo = BB.store.billInfo(match);
      const diff = BB.utils.round2(e.val - bInfo.total);
      return {
        ...e,
        status: Math.abs(diff) <= 2 ? 'matched' : 'mismatch',
        billId: match.id,
        billNumber: match.number,
        billTotal: bInfo.total,
        diff
      };
    });

    const summary = {
      total: results.length,
      matched: results.filter(r => r.status === 'matched').length,
      mismatch: results.filter(r => r.status === 'mismatch').length,
      missing: results.filter(r => r.status === 'missing').length,
      totalItc: BB.utils.round2(results.reduce((s, r) => s + r.tax, 0))
    };
    return { results, summary };
  },

  /* 1-Click Import Missing GSTR-2B Entry as a Vendor & Bill in Books */
  importGSTR2BAsBill(entry) {
    const org = BB.store.state.settings.org;
    let vend = BB.store.state.vendors.find(v => (v.gstin || '').toUpperCase() === (entry.ctin || '').toUpperCase());
    if (!vend) {
      const p = this.parseGSTIN(entry.ctin);
      vend = {
        id: BB.utils.uid('vend'),
        name: entry.supplierName || entry.ctin,
        company: entry.supplierName || '',
        email: '',
        phone: '',
        gstin: entry.ctin,
        state: p.valid ? p.state : (org.state || 'Maharashtra'),
        address: ''
      };
      BB.store.state.vendors.unshift(vend);
    }

    const bill = {
      id: BB.utils.uid('bill'),
      number: BB.store.nextNumber('bill'),
      vendorId: vend.id,
      date: entry.date || BB.utils.today(),
      dueDate: BB.utils.addDays(entry.date || BB.utils.today(), 30),
      placeOfSupply: this.STATE_CODES[entry.pos] || vend.state || org.state,
      taxMode: 'GST',
      status: 'open',
      reference: entry.inum,
      items: [{
        itemId: '',
        name: `Purchase Invoice ${entry.inum} (Imported from GSTR-2B)`,
        desc: `Auto-imported supplier bill from ${entry.supplierName}`,
        hsn: '',
        qty: 1,
        unit: 'Nos',
        rate: entry.txval,
        discount: 0,
        discountType: 'percent',
        taxRate: entry.taxRate || 18
      }],
      discountType: 'percent',
      discountValue: 0,
      shipping: 0,
      adjustment: 0,
      roundOff: true,
      amountPaid: 0,
      notes: 'Imported automatically from GSTR-2B reconciliation.'
    };
    BB.store.consumeNumber('bill');
    BB.store.state.bills.unshift(bill);
    BB.store.log(`Imported bill ${bill.number} from GSTR-2B (${entry.inum})`, '#059669');
    BB.store.save();
    return bill;
  },

  /* Realistic Sample GSTR-2B JSON for Immediate Demo / Testing */
  createSampleGSTR2B() {
    const today = BB.utils.today();
    const dStr = this.fmtGSTDate(today);
    return {
      data: {
        gstin: (BB.store.state.settings.org.gstin || '27AABCP0000A1Z5'),
        rtnprd: this.periodToFP(this.currentPeriod()),
        docdata: {
          b2b: [
            {
              ctin: '27AABCT7766N1Z3',
              trdnm: 'TechCore Hardware Distributors',
              inv: [{
                inum: 'TC-8891', dt: dStr, val: 49206, pos: '27',
                items: [{ itm_det: { rt: 18, txval: 41700, camt: 3753, samt: 3753, iamt: 0 } }]
              }]
            },
            {
              ctin: '27AABFS4411H1Z6',
              trdnm: 'Skyline Coworking Spaces',
              inv: [{
                inum: 'SKY-DEC-402', dt: dStr, val: 46020, pos: '27',
                items: [{ itm_det: { rt: 18, txval: 39000, camt: 3510, samt: 3510, iamt: 0 } }]
              }]
            },
            {
              ctin: '27AAICS9988K1Z7',
              trdnm: 'VoltEdge Electricals Pvt. Ltd.',
              inv: [{
                inum: 'VE-2026-419', dt: dStr, val: 28320, pos: '27',
                items: [{ itm_det: { rt: 18, txval: 24000, camt: 2160, samt: 2160, iamt: 0 } }]
              }]
            }
          ]
        }
      }
    };
  },

  /* Live Push GSTR-1 / E-Invoice to Configured GSP API */
  async pushToAPI(kind, payload, periodYM) {
    const cfg = this.getConfig();
    const url = kind === 'einvoice' ? cfg.einvoicePushUrl : cfg.gstr1PushUrl;
    if (!cfg.enabled || !url) {
      throw new Error('Live GSP API URL is not configured. Open "API Setup" tab or use Download JSON for direct portal upload.');
    }
    const res = await this._request('POST', url, payload);
    this.addHistory(kind === 'einvoice' ? 'Push e-Invoice' : 'Push GSTR-1', periodYM, 'success', `Pushed successfully to API endpoint`, 1);
    return res;
  },

  /* Live Fetch GSTR-2B from Configured GSP API */
  async fetchGSTR2BFromAPI(periodYM) {
    const cfg = this.getConfig();
    if (!cfg.enabled || !cfg.gstr2bFetchUrl) {
      throw new Error('Live GSTR-2B Fetch URL is not configured. Upload a .json file from gst.gov.in or configure API Setup.');
    }
    const fp = this.periodToFP(periodYM);
    const url = cfg.gstr2bFetchUrl.replace(/\{fp\}/gi, fp).replace(/\{gstin\}/gi, encodeURIComponent(BB.store.state.settings.org.gstin || ''));
    const json = await this._request('GET', url);
    cfg.lastGstr2b = json;
    const rec = this.reconcileGSTR2B(json);
    this.addHistory('Fetch GSTR-2B', periodYM, 'success', `Fetched ${rec.summary.total} supplier invoices (${rec.summary.matched} matched, ${rec.summary.missing} missing)`, rec.summary.total);
    return json;
  }
};
