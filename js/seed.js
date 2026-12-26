/* BillBooks — Realistic initial demo dataset (Indian GST ready) */
window.BB = window.BB || {};

BB.createSeedData = function () {
  const daysAgo = n => BB.utils.addDays(BB.utils.today(), -n);
  const daysAhead = n => BB.utils.addDays(BB.utils.today(), n);

  const settings = {
    org: {
      name: 'Patel Techlink Integrators',
      tagline: 'Complete Installation & Commissioning Solutions',
      email: 'billing@pateltechlink.in',
      phone: '+91 98201 44520',
      website: 'www.pateltechlink.in',
      address: 'Update your office address in Settings',
      state: 'Maharashtra',
      gstin: '27AABCP0000A1Z5',
      pan: 'AABCP0000A',
      currency: 'INR',
      taxMode: 'GST',
      bankName: 'HDFC Bank Ltd.',
      accountName: 'Patel Techlink Integrators',
      accountNo: 'Update A/C No in Settings',
      ifsc: 'HDFC0000000',
      branch: 'Main Branch',
      upiId: 'pateltechlink@upi',
      logoDataUrl: 'assets/logo-full.png',
      signatoryName: 'Authorized Signatory',
      invoiceTemplate: 'standard',
      accentColor: '#0f2442',
      defaultTerms: '1. Payment is due within the specified due date.\n2. Please mention Invoice Number in payment reference.\n3. All disputes subject to local jurisdiction.',
      defaultNotes: 'Thank you for choosing Patel Techlink Integrators!'
    },
    numbering: {
      invoicePrefix: 'INV-',
      invoiceNext: 1008,
      estimatePrefix: 'EST-',
      estimateNext: 204,
      billPrefix: 'BILL-',
      billNext: 504,
      creditPrefix: 'CN-',
      creditNext: 302,
      paymentPrefix: 'PAY-',
      paymentNext: 405,
      poPrefix: 'PO-',
      poNext: 602,
      ewbPrefix: 'EWB-',
      ewbNext: 702
    },
    taxRates: [0, 5, 12, 18, 28]
  };

  const bankAccounts = [
    { id: 'bank_hdfc', name: 'HDFC Business Current', type: 'Bank', accountNo: '•••• 2044', ifsc: 'HDFC0001248', openingBalance: 245000, isDefault: true },
    { id: 'bank_cash', name: 'Petty Cash Drawer', type: 'Cash', accountNo: 'Office Cash', ifsc: '', openingBalance: 18500, isDefault: false }
  ];

  const items = [
    { id: 'itm_1', name: 'Website Design & Development', type: 'Service', sku: 'SRV-WEB', hsn: '998314', unit: 'Project', rate: 65000, cost: 28000, taxRate: 18, stock: null, desc: 'Responsive UI/UX design, frontend & CMS integration' },
    { id: 'itm_2', name: 'Monthly Cloud Retainer', type: 'Service', sku: 'SRV-CLD', hsn: '998315', unit: 'Month', rate: 18000, cost: 7500, taxRate: 18, stock: null, desc: 'Managed AWS/Azure DevOps, backups & 24x7 monitoring' },
    { id: 'itm_3', name: 'Mobile App Development (iOS/Android)', type: 'Service', sku: 'SRV-APP', hsn: '998314', unit: 'Sprint', rate: 45000, cost: 22000, taxRate: 18, stock: null, desc: '2-week agile development sprint with QA & release' },
    { id: 'itm_4', name: 'SEO & Performance Marketing', type: 'Service', sku: 'SRV-SEO', hsn: '998361', unit: 'Month', rate: 22000, cost: 8000, taxRate: 18, stock: null, desc: 'Technical SEO, analytics & Google Ads optimization' },
    { id: 'itm_5', name: 'Annual ERP Software License', type: 'Goods', sku: 'LIC-ERP', hsn: '852380', unit: 'License', rate: 24000, cost: 9000, taxRate: 18, stock: 18, desc: 'Single-company annual desktop & cloud license key' },
    { id: 'itm_6', name: 'Thermal Receipt Printer (80mm)', type: 'Goods', sku: 'HW-TRP80', hsn: '844332', unit: 'Pcs', rate: 4800, cost: 3400, taxRate: 18, stock: 14, desc: 'USB + Bluetooth POS thermal printer with auto-cutter' },
    { id: 'itm_7', name: 'Barcode Scanner Handheld', type: 'Goods', sku: 'HW-BCS01', hsn: '847160', unit: 'Pcs', rate: 2200, cost: 1450, taxRate: 18, stock: 26, desc: '1D/2D wireless USB barcode scanner' },
    { id: 'itm_8', name: 'Technical Consultation', type: 'Service', sku: 'SRV-CNS', hsn: '998311', unit: 'Hour', rate: 2500, cost: 0, taxRate: 18, stock: null, desc: 'Architecture review and advisory session' }
  ];

  const customers = [
    { id: 'cust_1', name: 'Mehta Retail Ventures', company: 'Mehta Retail Ventures LLP', email: 'accounts@mehtaretail.in', phone: '+91 98200 11223', gstin: '27AADFM5544P1Z2', state: 'Maharashtra', address: '12, Linking Road, Santacruz West\nMumbai - 400054', paymentTerms: 15, creditLimit: 300000 },
    { id: 'cust_2', name: 'Kaveri Foods & Spices', company: 'Kaveri Foods Pvt. Ltd.', email: 'finance@kaverifoods.co.in', phone: '+91 98450 77889', gstin: '29AABCK2211M1Z8', state: 'Karnataka', address: '88, Indiranagar 100 Feet Road\nBengaluru - 560038', paymentTerms: 30, creditLimit: 500000 },
    { id: 'cust_3', name: 'Sahyadri Logistics', company: 'Sahyadri Logistics India', email: 'billing@sahyadrilogistics.in', phone: '+91 98220 33445', gstin: '27AABCS1199L1Z1', state: 'Maharashtra', address: 'Plot B-14, MIDC Chakan\nPune - 410501', paymentTerms: 15, creditLimit: 250000 },
    { id: 'cust_4', name: 'Nova Health Diagnostics', company: 'Nova Health Labs Pvt. Ltd.', email: 'ap@novahealth.in', phone: '+91 98101 66778', gstin: '07AABCN8844R1Z9', state: 'Delhi', address: '54, Connaught Place, Inner Circle\nNew Delhi - 110001', paymentTerms: 30, creditLimit: 400000 },
    { id: 'cust_5', name: 'GreenLeaf Organics', company: 'GreenLeaf Organics', email: 'orders@greenleaf.in', phone: '+91 98980 55442', gstin: '24AABCG3322Q1Z4', state: 'Gujarat', address: 'SG Highway, Satellite\nAhmedabad - 380015', paymentTerms: 15, creditLimit: 150000 }
  ];

  const vendors = [
    { id: 'vend_1', name: 'Amazon Web Services India', company: 'AWS India Pvt. Ltd.', email: 'billing@aws-india.example', phone: '+91 22 6123 4000', gstin: '27AAICA3918J1Z1', state: 'Maharashtra', address: 'One BKC, Mumbai - 400051' },
    { id: 'vend_2', name: 'TechCore Hardware Distributors', company: 'TechCore Electronics', email: 'sales@techcore.in', phone: '+91 98211 90876', gstin: '27AABCT7766N1Z3', state: 'Maharashtra', address: 'Lamington Road, Grant Road\nMumbai - 400007' },
    { id: 'vend_3', name: 'Skyline Coworking Spaces', company: 'Skyline Realty LLP', email: 'accounts@skylinework.in', phone: '+91 98205 66211', gstin: '27AABFS4411H1Z6', state: 'Maharashtra', address: 'Bandra Kurla Complex, Mumbai - 400051' },
    { id: 'vend_4', name: 'BrightPixel Media', company: 'BrightPixel Ads', email: 'pay@brightpixel.in', phone: '+91 98451 12090', gstin: '29AABCB9988D1Z5', state: 'Karnataka', address: 'Koramangala 4th Block, Bengaluru' }
  ];

  const invoices = [
    {
      id: 'inv_1001', number: 'INV-1001', customerId: 'cust_1', date: daysAgo(110), dueDate: daysAgo(95),
      placeOfSupply: 'Maharashtra', taxMode: 'GST', status: 'paid',
      items: [
        { itemId: 'itm_1', name: 'Website Design & Development', desc: 'Corporate storefront redesign', hsn: '998314', qty: 1, unit: 'Project', rate: 65000, discount: 0, discountType: 'percent', taxRate: 18 },
        { itemId: 'itm_6', name: 'Thermal Receipt Printer (80mm)', desc: 'Store billing counter hardware', hsn: '844332', qty: 3, unit: 'Pcs', rate: 4800, discount: 0, discountType: 'percent', taxRate: 18 }
      ],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true,
      notes: 'Thank you for your business!', terms: settings.org.defaultTerms, amountPaid: 93692
    },
    {
      id: 'inv_1002', number: 'INV-1002', customerId: 'cust_2', date: daysAgo(82), dueDate: daysAgo(52),
      placeOfSupply: 'Karnataka', taxMode: 'GST', status: 'paid',
      items: [
        { itemId: 'itm_3', name: 'Mobile App Development (iOS/Android)', desc: 'Phase 1 distributor ordering app', hsn: '998314', qty: 2, unit: 'Sprint', rate: 45000, discount: 5, discountType: 'percent', taxRate: 18 },
        { itemId: 'itm_2', name: 'Monthly Cloud Retainer', desc: 'Production hosting setup', hsn: '998315', qty: 1, unit: 'Month', rate: 18000, discount: 0, discountType: 'percent', taxRate: 18 }
      ],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true,
      notes: 'Inter-state supply (IGST 18%).', terms: settings.org.defaultTerms, amountPaid: 122130
    },
    {
      id: 'inv_1003', number: 'INV-1003', customerId: 'cust_3', date: daysAgo(55), dueDate: daysAgo(40),
      placeOfSupply: 'Maharashtra', taxMode: 'GST', status: 'paid',
      items: [
        { itemId: 'itm_5', name: 'Annual ERP Software License', desc: 'Fleet & billing portal licenses', hsn: '852380', qty: 2, unit: 'License', rate: 24000, discount: 0, discountType: 'percent', taxRate: 18 },
        { itemId: 'itm_7', name: 'Barcode Scanner Handheld', desc: 'Warehouse dispatch scanners', hsn: '847160', qty: 4, unit: 'Pcs', rate: 2200, discount: 0, discountType: 'percent', taxRate: 18 }
      ],
      discountType: 'percent', discountValue: 0, shipping: 500, adjustment: 0, roundOff: true,
      notes: 'Delivered via BlueDart.', terms: settings.org.defaultTerms, amountPaid: 67524
    },
    {
      id: 'inv_1004', number: 'INV-1004', customerId: 'cust_4', date: daysAgo(44), dueDate: daysAgo(14),
      placeOfSupply: 'Delhi', taxMode: 'GST', status: 'sent',
      items: [
        { itemId: 'itm_1', name: 'Website Design & Development', desc: 'Patient lab report portal', hsn: '998314', qty: 1, unit: 'Project', rate: 58000, discount: 0, discountType: 'percent', taxRate: 18 }
      ],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true,
      notes: 'Kindly clear within payment terms.', terms: settings.org.defaultTerms, amountPaid: 0
    },
    {
      id: 'inv_1005', number: 'INV-1005', customerId: 'cust_2', date: daysAgo(24), dueDate: daysAhead(6),
      placeOfSupply: 'Karnataka', taxMode: 'GST', status: 'partial',
      items: [
        { itemId: 'itm_3', name: 'Mobile App Development (iOS/Android)', desc: 'Sprint 3 — Payment gateway & notifications', hsn: '998314', qty: 1, unit: 'Sprint', rate: 45000, discount: 0, discountType: 'percent', taxRate: 18 },
        { itemId: 'itm_4', name: 'SEO & Performance Marketing', desc: 'Launch campaign retainer', hsn: '998361', qty: 1, unit: 'Month', rate: 22000, discount: 0, discountType: 'percent', taxRate: 18 }
      ],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true,
      notes: 'Advance received; balance due on delivery.', terms: settings.org.defaultTerms, amountPaid: 40000
    },
    {
      id: 'inv_1006', number: 'INV-1006', customerId: 'cust_1', date: daysAgo(8), dueDate: daysAhead(7),
      placeOfSupply: 'Maharashtra', taxMode: 'GST', status: 'sent',
      items: [
        { itemId: 'itm_2', name: 'Monthly Cloud Retainer', desc: 'December 2026 cloud operations', hsn: '998315', qty: 1, unit: 'Month', rate: 18000, discount: 0, discountType: 'percent', taxRate: 18 },
        { itemId: 'itm_8', name: 'Technical Consultation', desc: 'POS migration advisory (6 hrs)', hsn: '998311', qty: 6, unit: 'Hour', rate: 2500, discount: 0, discountType: 'percent', taxRate: 18 }
      ],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true,
      notes: 'Thank you for your continued partnership!', terms: settings.org.defaultTerms, amountPaid: 0
    },
    {
      id: 'inv_1007', number: 'INV-1007', customerId: 'cust_5', date: daysAgo(2), dueDate: daysAhead(13),
      placeOfSupply: 'Gujarat', taxMode: 'GST', status: 'draft',
      items: [
        { itemId: 'itm_5', name: 'Annual ERP Software License', desc: 'Billing & inventory suite', hsn: '852380', qty: 1, unit: 'License', rate: 24000, discount: 10, discountType: 'percent', taxRate: 18 },
        { itemId: 'itm_6', name: 'Thermal Receipt Printer (80mm)', desc: 'Outlet printer kit', hsn: '844332', qty: 2, unit: 'Pcs', rate: 4800, discount: 0, discountType: 'percent', taxRate: 18 }
      ],
      discountType: 'percent', discountValue: 0, shipping: 350, adjustment: 0, roundOff: true,
      notes: 'Draft awaiting customer PO confirmation.', terms: settings.org.defaultTerms, amountPaid: 0
    }
  ];

  const estimates = [
    {
      id: 'est_201', number: 'EST-201', customerId: 'cust_5', date: daysAgo(12), expiryDate: daysAhead(18),
      placeOfSupply: 'Gujarat', taxMode: 'GST', status: 'sent',
      items: [
        { itemId: 'itm_1', name: 'Website Design & Development', desc: 'D2C organic store on custom stack', hsn: '998314', qty: 1, unit: 'Project', rate: 72000, discount: 0, discountType: 'percent', taxRate: 18 },
        { itemId: 'itm_4', name: 'SEO & Performance Marketing', desc: '3-month launch SEO plan', hsn: '998361', qty: 3, unit: 'Month', rate: 20000, discount: 10, discountType: 'percent', taxRate: 18 }
      ],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true,
      notes: 'Valid for 30 days from quote date.', terms: '50% advance upon acceptance.'
    },
    {
      id: 'est_202', number: 'EST-202', customerId: 'cust_3', date: daysAgo(6), expiryDate: daysAhead(24),
      placeOfSupply: 'Maharashtra', taxMode: 'GST', status: 'accepted',
      items: [
        { itemId: 'itm_3', name: 'Mobile App Development (iOS/Android)', desc: 'Driver tracking companion app', hsn: '998314', qty: 2, unit: 'Sprint', rate: 45000, discount: 0, discountType: 'percent', taxRate: 18 }
      ],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true,
      notes: 'Ready to convert to invoice.', terms: 'Milestone-based billing.'
    },
    {
      id: 'est_203', number: 'EST-203', customerId: 'cust_1', date: daysAgo(1), expiryDate: daysAhead(29),
      placeOfSupply: 'Maharashtra', taxMode: 'GST', status: 'draft',
      items: [
        { itemId: 'itm_6', name: 'Thermal Receipt Printer (80mm)', desc: 'New branch POS hardware', hsn: '844332', qty: 5, unit: 'Pcs', rate: 4800, discount: 5, discountType: 'percent', taxRate: 18 },
        { itemId: 'itm_7', name: 'Barcode Scanner Handheld', desc: 'New branch scanners', hsn: '847160', qty: 5, unit: 'Pcs', rate: 2200, discount: 0, discountType: 'percent', taxRate: 18 }
      ],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true,
      notes: '', terms: 'Subject to stock availability.'
    }
  ];

  const paymentsReceived = [
    { id: 'pay_401', number: 'PAY-401', customerId: 'cust_1', invoiceId: 'inv_1001', date: daysAgo(98), amount: 93692, mode: 'Bank Transfer (NEFT/RTGS/IMPS)', reference: 'NEFT88291042', accountId: 'bank_hdfc', notes: 'Full settlement against INV-1001' },
    { id: 'pay_402', number: 'PAY-402', customerId: 'cust_2', invoiceId: 'inv_1002', date: daysAgo(60), amount: 122130, mode: 'Bank Transfer (NEFT/RTGS/IMPS)', reference: 'RTGS77319201', accountId: 'bank_hdfc', notes: 'Full payment INV-1002' },
    { id: 'pay_403', number: 'PAY-403', customerId: 'cust_3', invoiceId: 'inv_1003', date: daysAgo(42), amount: 67524, mode: 'UPI', reference: 'UPI62910448120', accountId: 'bank_hdfc', notes: 'Received via UPI' },
    { id: 'pay_404', number: 'PAY-404', customerId: 'cust_2', invoiceId: 'inv_1005', date: daysAgo(18), amount: 40000, mode: 'Bank Transfer (NEFT/RTGS/IMPS)', reference: 'IMPS44819203', accountId: 'bank_hdfc', notes: 'Partial advance payment' }
  ];

  const creditNotes = [
    {
      id: 'cn_301', number: 'CN-301', customerId: 'cust_1', invoiceId: 'inv_1001', date: daysAgo(20),
      placeOfSupply: 'Maharashtra', taxMode: 'GST', status: 'open', reason: 'Service goodwill credit',
      items: [
        { itemId: 'itm_8', name: 'Technical Consultation', desc: 'Promotional discount credit', hsn: '998311', qty: 1, unit: 'Hour', rate: 2500, discount: 0, discountType: 'percent', taxRate: 18 }
      ],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true, notes: 'Adjustable against next invoice.'
    }
  ];

  const bills = [
    {
      id: 'bill_501', number: 'BILL-501', vendorId: 'vend_1', date: daysAgo(65), dueDate: daysAgo(35),
      placeOfSupply: 'Maharashtra', taxMode: 'GST', status: 'paid', reference: 'AWS-IN-2026-10',
      items: [{ itemId: '', name: 'Cloud Server Infrastructure (Oct)', desc: 'EC2, RDS & S3 usage', hsn: '998315', qty: 1, unit: 'Month', rate: 26000, discount: 0, discountType: 'percent', taxRate: 18 }],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true, amountPaid: 30680, notes: 'Monthly hosting invoice'
    },
    {
      id: 'bill_502', number: 'BILL-502', vendorId: 'vend_2', date: daysAgo(38), dueDate: daysAgo(8),
      placeOfSupply: 'Maharashtra', taxMode: 'GST', status: 'open', reference: 'TC-8891',
      items: [
        { itemId: 'itm_6', name: 'Thermal Receipt Printer (80mm)', desc: 'Stock replenishment', hsn: '844332', qty: 8, unit: 'Pcs', rate: 3400, discount: 0, discountType: 'percent', taxRate: 18 },
        { itemId: 'itm_7', name: 'Barcode Scanner Handheld', desc: 'Stock replenishment', hsn: '847160', qty: 10, unit: 'Pcs', rate: 1450, discount: 0, discountType: 'percent', taxRate: 18 }
      ],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true, amountPaid: 0, notes: 'Hardware purchase bill'
    },
    {
      id: 'bill_503', number: 'BILL-503', vendorId: 'vend_3', date: daysAgo(10), dueDate: daysAhead(10),
      placeOfSupply: 'Maharashtra', taxMode: 'GST', status: 'open', reference: 'SKY-DEC-402',
      items: [{ itemId: '', name: 'Office Lease & Maintenance (Dec)', desc: 'Suite 402 BKC', hsn: '997212', qty: 1, unit: 'Month', rate: 38000, discount: 0, discountType: 'percent', taxRate: 18 }],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true, amountPaid: 0, notes: 'Monthly office lease'
    }
  ];

  const paymentsMade = [
    { id: 'pm_1', number: 'PM-101', vendorId: 'vend_1', billId: 'bill_501', date: daysAgo(36), amount: 30680, mode: 'Credit Card', reference: 'CC-AWS-OCT', accountId: 'bank_hdfc', notes: 'Auto-charged AWS bill' }
  ];

  const expenses = [
    { id: 'exp_1', date: daysAgo(92), category: 'Rent & Office Lease', vendorId: 'vend_3', amount: 38000, taxRate: 0, mode: 'Bank Transfer (NEFT/RTGS/IMPS)', accountId: 'bank_hdfc', reference: 'RENT-SEP', notes: 'September studio rent' },
    { id: 'exp_2', date: daysAgo(70), category: 'Cloud Hosting & Servers', vendorId: 'vend_1', amount: 24500, taxRate: 18, mode: 'Credit Card', accountId: 'bank_hdfc', reference: 'AWS-SEP', notes: 'September AWS usage' },
    { id: 'exp_3', date: daysAgo(45), category: 'Marketing & Advertising', vendorId: 'vend_4', amount: 18500, taxRate: 18, mode: 'Bank Transfer (NEFT/RTGS/IMPS)', accountId: 'bank_hdfc', reference: 'ADS-OCT', notes: 'Google & LinkedIn ads' },
    { id: 'exp_4', date: daysAgo(28), category: 'Software & Subscriptions', vendorId: '', amount: 9400, taxRate: 18, mode: 'Credit Card', accountId: 'bank_hdfc', reference: 'SAAS-NOV', notes: 'Figma, GitHub, Workspace' },
    { id: 'exp_5', date: daysAgo(14), category: 'Utilities & Internet', vendorId: '', amount: 4200, taxRate: 0, mode: 'UPI', accountId: 'bank_hdfc', reference: 'FIBRE-DEC', notes: 'Office fiber broadband' },
    { id: 'exp_6', date: daysAgo(5), category: 'Office Supplies', vendorId: '', amount: 2850, taxRate: 0, mode: 'Cash', accountId: 'bank_cash', reference: 'CASH-014', notes: 'Stationery, toner & pantry' }
  ];

  const bankTransactions = [
    { id: 'bt_1', date: daysAgo(15), accountId: 'bank_hdfc', type: 'deposit', amount: 25000, description: 'Interest & miscellaneous refund', reference: 'MISC-01' }
  ];

  const purchaseOrders = [
    {
      id: 'po_601', number: 'PO-601', vendorId: 'vend_2', date: daysAgo(5), deliveryDate: daysAhead(4),
      placeOfSupply: 'Maharashtra', taxMode: 'GST', status: 'approved',
      items: [
        { itemId: 'itm_6', name: 'Thermal Receipt Printer (80mm)', desc: 'Client site commissioning lot', hsn: '844332', qty: 5, unit: 'Pcs', rate: 3400, discount: 0, discountType: 'percent', taxRate: 18 },
        { itemId: 'itm_7', name: 'Barcode Scanner Handheld', desc: 'Warehouse dispatch scanners', hsn: '847160', qty: 6, unit: 'Pcs', rate: 1450, discount: 0, discountType: 'percent', taxRate: 18 }
      ],
      discountType: 'percent', discountValue: 0, shipping: 0, adjustment: 0, roundOff: true,
      notes: 'Deliver to Mumbai office store before 6 PM.'
    }
  ];

  const ewayBills = [
    {
      id: 'ewb_701', ewbNumber: 'EWB-701', invoiceId: 'inv_1003', docNumber: 'INV-1003',
      date: daysAgo(55), validUntil: daysAgo(53), supplyType: 'Outward',
      transMode: 'Road', vehicleType: 'Regular', vehicleNo: 'MH04JK4421', distance: 165,
      fromPin: '400051', toPin: '410501', transporterName: 'VRL Logistics', transporterId: '',
      lrNo: 'VRL-99210', totalValue: 67524
    }
  ];

  const recurringInvoices = [
    {
      id: 'rec_1', profileName: 'Monthly Cloud & AMC Retainer', customerId: 'cust_1',
      frequency: 'monthly', nextDate: daysAhead(5), endDate: '', paymentTerms: 15,
      autoCreate: true, markSent: true, status: 'active', generatedCount: 2,
      notes: 'Monthly AMC & monitoring retainer.',
      items: [{ itemId: 'itm_2', name: 'Monthly Cloud Retainer', desc: 'Managed hosting & AMC', hsn: '998315', qty: 1, unit: 'Month', rate: 18000, discount: 0, discountType: 'percent', taxRate: 18 }]
    }
  ];

  const stockMovements = [
    { id: 'stk_1', date: daysAgo(38), itemId: 'itm_6', itemName: 'Thermal Receipt Printer (80mm)', delta: 8, reason: 'Vendor Bill (Stock-IN)', ref: 'BILL-502' },
    { id: 'stk_2', date: daysAgo(38), itemId: 'itm_7', itemName: 'Barcode Scanner Handheld', delta: 10, reason: 'Vendor Bill (Stock-IN)', ref: 'BILL-502' }
  ];

  const projects = [
    { id: 'prj_1', code: 'PRJ-101', name: 'Mehta Retail — POS & Network Commissioning', customerId: 'cust_1', budget: 120000, hourlyRate: 1800, costRate: 700, status: 'active' },
    { id: 'prj_2', code: 'PRJ-102', name: 'Kaveri Foods — Cold Storage Telemetry Setup', customerId: 'cust_2', budget: 160000, hourlyRate: 2000, costRate: 850, status: 'active' }
  ];

  const timesheets = [
    { id: 'ts_1', projectId: 'prj_1', date: daysAgo(4), user: 'Site Engineer', task: 'POS counter cabling & thermal printer setup', hours: 6, billable: true, billed: false },
    { id: 'ts_2', projectId: 'prj_1', date: daysAgo(2), user: 'Lead Integrator', task: 'Router config & commissioning sign-off', hours: 4, billable: true, billed: false },
    { id: 'ts_3', projectId: 'prj_2', date: daysAgo(3), user: 'Automation Tech', task: 'Sensor rack installation & testing', hours: 8, billable: true, billed: false }
  ];

  const activity = [
    { id: 'act_1', time: daysAgo(2), text: 'Draft invoice INV-1007 created for GreenLeaf Organics', color: '#64748b' },
    { id: 'act_2', time: daysAgo(8), text: 'Invoice INV-1006 sent to Mehta Retail Ventures', color: '#2563eb' },
    { id: 'act_3', time: daysAgo(18), text: 'Received ₹40,000.00 partial payment for INV-1005', color: '#059669' },
    { id: 'act_4', time: daysAgo(6), text: 'Estimate EST-202 accepted by Sahyadri Logistics', color: '#059669' }
  ];

  return {
    version: 1,
    settings,
    bankAccounts,
    items,
    customers,
    vendors,
    invoices,
    estimates,
    paymentsReceived,
    creditNotes,
    bills,
    paymentsMade,
    expenses,
    bankTransactions,
    purchaseOrders,
    ewayBills,
    recurringInvoices,
    stockMovements,
    projects,
    timesheets,
    activity
  };
};
