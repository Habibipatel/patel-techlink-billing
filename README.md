# Patel Techlink Integrators — Billing & Accounting Software

A zero-dependency, offline-first GST billing, accounting, inventory, POS, and project-management web application built for **Patel Techlink Integrators** (*Complete Installation & Commissioning Solutions*).

## Features

- **Core Billing & Invoicing:** GST & Non-GST Tax Invoices (auto **CGST + SGST** intra-state / **IGST** inter-state), HSN/SAC codes, 3 printable A4 templates (`Standard`, `Modern Accent`, `Classic Boxed`), discounts, shipping, round-off, amount in words, and **UPI QR Code** (`SCAN TO PAY`).
- **Quotations & Project Billing:** Estimates/BOQs with 1-click **Convert to Invoice** and **Progress / Milestone Invoicing** (e.g. `30% / 40% / 30%` staged billing).
- **Recurring Billing & Automation:** Weekly/Monthly/Quarterly/Yearly schedules with auto-generation on due date.
- **POS Counter & Barcodes:** Fast touch/barcode POS billing screen, **80mm thermal receipt** print preview, and offline **Code 128B Barcode Label Printer**.
- **Purchases & Inventory:** Vendors, Vendor Statements, **Purchase Orders** (1-click Convert to Bill), Vendor Bills (auto Stock-IN), Expenses, Payments Made, Stock Adjustments, Movement Log & **Low-Stock Alerts**.
- **GST Filing & Sync Hub:** Offline GSTIN validation/decoding + optional live GSP API fetch/push (`server.ps1` HTTPS proxy), **GSTR-1** official JSON/CSV export, **GSTR-2B** JSON upload + auto-reconciliation + 1-click bill creation, **IMS** actions (`Accept / Reject / Pending`), **GSTR-3B** ITC set-off summary, **e-Invoice (IRN v1.1)** JSON, and **E-Way Bills**.
- **Accounting & Projects:** Banking & Cash ledger, **Bank Statement CSV Auto-Reconciliation**, **Profit & Loss**, **Balance Sheet**, **Trial Balance**, **90-Day Cash-Flow Forecast**, Receivables Aging, Sales/Expense reports, and **Projects & Timesheets** profitability tracking.
- **Sharing, Sync & PWA:** 1-click **WhatsApp & SMS** sharing, **Installable Offline PWA** (`manifest.json` + `sw.js`), **Shared Office Wi-Fi Sync** (`data/office-db.json`), Team Users/Roles/optional PIN Lock, and standalone **Shareable Catalog (`?catalog=1`)**.

## Quick Start

### Windows (PC + Phone/Wi-Fi)
Double-click **`Start Patel Techlink Billing.bat`** (runs the zero-admin PowerShell HTTP server `server.ps1`).
- PC: `http://localhost:8080/`
- Phone / Tablet on same Wi-Fi: URL printed in the launcher window (e.g. `http://192.168.x.x:8080/`)
- Shareable Catalog: `http://localhost:8080/?catalog=1`

### Offline Direct Open
Simply double-click **`index.html`** in Chrome or Edge.

### Static Cloud Hosting (Netlify / Cloudflare Pages / Vercel)
Upload the web files (`index.html`, `manifest.json`, `sw.js`, `css/`, `js/`, `assets/`) — no build step required.

## Data Privacy
All business data is stored privately in browser `localStorage` (and optionally synced locally to `data/office-db.json`, which is ignored by `.gitignore`). Use **Backup Data** regularly to export JSON backups.
