/* Moto Parlour POS — single-screen app (no build step). English by default, Bangla on one click. */
(() => {
  'use strict';
  const C = window.MPPOS;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const r2 = (n) => Math.round((+n || 0) * 100) / 100;
  const fmt = (n) => r2(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const tk = (n) => '৳' + fmt(n);
  const num = (v) => (v === '' || v == null || isNaN(+v) ? null : +v);
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2));
  const ymd = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(d);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('mppos_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('mppos_' + k, JSON.stringify(v)); } catch { /* storage full or blocked */ } },
  };

  /* ----------------------------------------------------------------- i18n */
  const I18N = {
    en: {
      loading: 'Loading POS…', sell: 'Sell', sales: 'Sales', stock: 'Stock', online: 'Online', offline: 'Offline', manager: 'Manager',
      website: 'Website', settings: 'POS settings', fullscreen: 'Full screen', logout: 'Log out', lang: 'বাংলা',
      search: 'Search name / SKU or scan a barcode', refresh: 'Refresh product list', all: 'All',
      noPrice: 'No price', noStock: 'Out of stock', notCounted: 'Not counted', stockN: 'Stock {0}', soldOut: 'Sold out ({0})',
      nothingFound: 'Nothing found for “{0}”.', moreItems: '{0} more items, type to search',
      cart: 'Cart', items: '{0} items', hold: 'Hold', holdTip: 'Park this cart and serve another customer', held: 'Held ({0})', clear: 'Clear',
      phone: 'Mobile (optional)', custName: 'Customer name', cartEmpty: 'Cart is empty', cartEmptyHint: 'Tap a product or scan a barcode',
      remove: 'Remove', less: 'Less', more: 'More', price: 'Price', listPrice: 'List price {0} · discount {1}',
      subtotal: 'Subtotal', itemDisc: 'Item discount', extraDisc: 'Extra discount', payable: 'To pay',
      m_cash: 'Cash', m_bkash: 'bKash', m_nagad: 'Nagad', m_card: 'Card', m_due: 'Due',
      tendered: 'Customer paid ৳', exact: 'Exact ', change: 'Give change {0}', short: 'Still needs {0}',
      trx: 'Transaction ID / last 4 digits (optional)', dueNote: 'Sale on due: the customer mobile number is required. When the money comes, mark the order “Completed” in WooCommerce.',
      discOver: 'Total discount {0}%: above {1}%, needs the manager PIN', complete: 'Complete sale', saving: 'Saving…',
      stockWarn: 'Warning: only {1} of “{0}” in stock', needPriceToast: 'This product has no price. Type the price.',
      listUpdated: 'Product list updated', offlineCached: 'Offline: showing the saved product list',
      setPrices: 'Enter a price for every item', paidLess: 'The customer paid less than the total', dueNeedsPhone: 'A sale on due needs the customer mobile number',
      pinDisc: 'Discounts above {0}% need the manager PIN.', pinOversell: 'Selling more than the stock needs the manager PIN.',
      pinReturn: 'Returns need the manager PIN.', pinStock: 'Changing stock needs the manager PIN.', pinQueue: 'Submitting a blocked sale needs the manager PIN.',
      pinTitle: '🔒 Manager PIN', pinDefault: 'A manager has to approve this.', pinWrong: 'Wrong PIN (5 wrong tries lock it for 5 minutes)',
      pinNotSet: 'No manager PIN is set. Log in as a manager or set a PIN in POS settings.', cancel: 'Cancel', ok: 'OK', yes: 'Yes', no: 'No', close: 'Close',
      lowTitle: '⚠️ Not enough stock', lowText: 'The website stock is lower than this sale. Maybe it sold online, or the count is wrong.',
      product: 'Product', want: 'Want', have: 'Have', fixCart: 'Fix the cart', sellAnyway: 'Sell anyway (manager)',
      saleDone: 'Sale complete', savedOffline: 'Sale saved (offline)', willSync: 'It will be sent to the website when the internet is back.',
      invoice: 'Invoice #{0}', giveChange: 'Give change {0}', print: '🖨 Print', newSale: 'New sale ⏎',
      queued: '⏳ {0} sales waiting', blocked: '⚠️ {0} sales blocked', synced: '{0} offline sales sent to the website',
      queueTitle: 'Sales waiting to be sent', queueText: 'These were saved on this computer while offline. They are sent automatically when the internet is back.',
      time: 'Time', amount: 'Amount', status: 'Status', waiting: 'Waiting', forceSend: 'Send anyway', drop: 'Drop', retry: 'Try again',
      dropAsk: 'Drop this sale? It will not reach the website.', lowStock: 'Low stock',
      heldTitle: 'Held carts', customer: 'Customer', restore: 'Restore', cartHeld: 'Cart held', clearAsk: 'Clear the cart?',
      today: 'Today', yday: 'Yesterday', d7: '7 days', month: 'This month', show: 'Show',
      shopSales: 'Shop sales', receipts: '{0} receipts · {1} items', profit: 'Profit (after cost)', noCost: 'Cost price missing for some items',
      costOf: 'Cost {0}', discRet: 'Discount / returns', returned: 'Returned {0}', onlineOrders: 'Online orders', orders: '{0} orders',
      byPayment: 'By payment', onlyYours: 'Showing only your sales', noSales: 'No shop sales in this period',
      inv: 'Invoice', items_h: 'Items', payment: 'Payment', seller: 'Seller', due: 'Due', refundTag: 'Refunded',
      sellerC: 'Seller: {0} · Customer: {1}', qty: 'Qty', total: 'Total', ret: 'Return', reprint: '🖨 Reprint', takeReturn: '↩ Take return',
      confirmReturn: 'Confirm return', reason: 'Reason for return (e.g. wrong size)', backToStock: 'Returned items go back into stock automatically.',
      howMany: 'Type how many are coming back', returnedToast: 'Return done. Give the customer {0}', grand: 'Grand total',
      searchProducts: '🔍 Search products', allProducts: 'All products', f_nocount: 'Not counted', f_low: 'Low (3 or less)', f_out: 'Sold out',
      f_noprice: 'No price', f_nocost: 'No cost price', f_edited: 'Changed', modeCount: 'Stock count', modeAdd: 'Goods arrived (+)', history: '🕘 History',
      hintAdd: '<b>Goods arrived:</b> type only the number of new pieces. It is added to the current stock. Add the cost price too, the profit report needs it.',
      hintCount: '<b>Stock count:</b> type how many pieces you counted in the shop. Stock is set to exactly that number. Press Enter to jump to the next product.',
      colPrice: 'Price (regular) ৳', colCost: 'Cost ৳', colStock: 'In stock', colCount: 'Counted', colAdd: 'Add (+)',
      hidden: 'hidden', onOffer: 'Offer {0}', countPh: 'count', note: 'Note (e.g. supplier / invoice no.)', save: 'Save', saveN: 'Save {0} changes',
      shown: '{0} shown · {1}/{2} products counted', updated: '{0} products updated', historyTitle: 'Stock history', change_h: 'Change', after: 'After', details: 'Details',
      empty: 'Nothing yet', k_online: 'Online', 'k_pos-sale': 'Shop sale', k_count: 'Count', 'k_stock-in': 'Goods arrived', k_restore: 'Cancelled', k_return: 'Return', k_price: 'Price',
      oldCust: '✓ Returning customer · {0} past orders', newCust: 'New customer', notFound: 'Not found: {0}', manyFound: '{0} matches, pick from the list',
      noInternet: 'No internet connection', serverErr: 'Server problem ({0})', deleted: 'Deleted product #{0}',
      r_invoice: 'Invoice', r_date: 'Date', r_seller: 'Seller', r_customer: 'Customer', r_phone: 'Phone', r_subtotal: 'Subtotal', r_discount: 'Discount',
      r_total: 'Total', r_refund: 'Refunded', r_payment: 'Payment', r_paid: 'Paid', r_change: 'Change', r_offline: '(offline receipt)',
      err_empty: 'The cart is empty.', err_out_of_stock: 'Not enough stock for some products.', err_not_found: 'Sale not found.', err_forbidden: 'This sale belongs to another cashier.',
    },
    bn: {
      loading: 'POS লোড হচ্ছে…', sell: 'বিক্রি', sales: 'হিসাব', stock: 'স্টক', online: 'অনলাইন', offline: 'অফলাইন', manager: 'ম্যানেজার',
      website: 'ওয়েবসাইট', settings: 'POS সেটিংস', fullscreen: 'ফুল স্ক্রিন', logout: 'লগআউট', lang: 'English',
      search: 'পণ্যের নাম / SKU লিখুন বা বারকোড স্ক্যান করুন', refresh: 'তালিকা রিফ্রেশ', all: 'সব',
      noPrice: 'দাম নেই', noStock: 'স্টক নেই', notCounted: 'স্টক গোনা হয়নি', stockN: 'স্টক {0}', soldOut: 'শেষ ({0})',
      nothingFound: '“{0}” নামে কিছু পাওয়া যায়নি।', moreItems: 'আরও {0}টি পণ্য — নাম লিখে খুঁজুন',
      cart: 'কার্ট', items: '{0}টি পণ্য', hold: 'হোল্ড', holdTip: 'এই কার্ট পরে জন্য রেখে দিন', held: 'হোল্ড ({0})', clear: 'খালি',
      phone: 'মোবাইল (ঐচ্ছিক)', custName: 'কাস্টমারের নাম', cartEmpty: 'কার্ট খালি', cartEmptyHint: 'পণ্যে ক্লিক করুন বা বারকোড স্ক্যান করুন',
      remove: 'বাদ দিন', less: 'কম', more: 'বেশি', price: 'দাম', listPrice: 'আসল দাম {0} · ছাড় {1}',
      subtotal: 'মোট', itemDisc: 'পণ্যে ছাড়', extraDisc: 'অতিরিক্ত ছাড়', payable: 'মোট দেবেন',
      m_cash: 'ক্যাশ', m_bkash: 'bKash', m_nagad: 'Nagad', m_card: 'কার্ড', m_due: 'বাকি',
      tendered: 'কাস্টমার দিলেন ৳', exact: 'ঠিক ', change: 'ফেরত দিন {0}', short: 'আরও লাগবে {0}',
      trx: 'ট্রানজেকশন ID / শেষ ৪ সংখ্যা (ঐচ্ছিক)', dueNote: 'বাকিতে বিক্রি: কাস্টমারের মোবাইল নম্বর দিতে হবে। পরে টাকা পেলে WooCommerce-এ অর্ডারটি “Completed” করবেন।',
      discOver: 'মোট ছাড় {0}% — {1}% এর বেশি, ম্যানেজার PIN লাগবে', complete: 'বিক্রি সম্পন্ন', saving: 'জমা হচ্ছে…',
      stockWarn: 'সতর্কতা: “{0}” স্টকে আছে {1}টি', needPriceToast: 'এই পণ্যের দাম দেওয়া নেই — দাম লিখুন',
      listUpdated: 'পণ্যের তালিকা আপডেট হয়েছে', offlineCached: 'অফলাইন — আগের সেভ করা তালিকা দেখানো হচ্ছে',
      setPrices: 'সব পণ্যের দাম দিন', paidLess: 'কাস্টমার টাকা কম দিয়েছেন', dueNeedsPhone: 'বাকিতে বিক্রির জন্য কাস্টমারের মোবাইল নম্বর দিন',
      pinDisc: '{0}% এর বেশি ছাড় দিতে ম্যানেজার PIN লাগবে।', pinOversell: 'স্টকের বেশি বিক্রি করতে ম্যানেজার PIN লাগবে।',
      pinReturn: 'ফেরত নিতে ম্যানেজার PIN লাগবে।', pinStock: 'স্টক বদলাতে ম্যানেজার PIN লাগবে।', pinQueue: 'আটকে থাকা বিক্রি জমা দিতে ম্যানেজার PIN লাগবে।',
      pinTitle: '🔒 ম্যানেজার PIN', pinDefault: 'এই কাজের জন্য ম্যানেজার অনুমতি লাগবে।', pinWrong: 'PIN ভুল (৫ বার ভুল হলে ৫ মিনিট বন্ধ থাকবে)',
      pinNotSet: 'ম্যানেজার PIN সেট করা নেই — ম্যানেজার অ্যাকাউন্টে লগইন করুন বা সেটিংসে PIN দিন।', cancel: 'বাতিল', ok: 'ঠিক আছে', yes: 'হ্যাঁ', no: 'না', close: 'বন্ধ',
      lowTitle: '⚠️ স্টক কম', lowText: 'ওয়েবসাইটের হিসাবে এই পণ্যগুলো যথেষ্ট নেই। হয়তো অনলাইনে বিক্রি হয়েছে, বা স্টক গোনা ভুল।',
      product: 'পণ্য', want: 'চাই', have: 'আছে', fixCart: 'কার্ট ঠিক করি', sellAnyway: 'তবুও বিক্রি করুন (ম্যানেজার)',
      saleDone: 'বিক্রি সম্পন্ন', savedOffline: 'বিক্রি সেভ হয়েছে (অফলাইন)', willSync: 'নেট ফিরলে নিজে থেকে ওয়েবসাইটে জমা হবে।',
      invoice: 'ইনভয়েস #{0}', giveChange: 'ফেরত দিন {0}', print: '🖨 প্রিন্ট', newSale: 'নতুন বিক্রি ⏎',
      queued: '⏳ {0}টি বিক্রি জমা বাকি', blocked: '⚠️ {0}টি বিক্রি আটকে আছে', synced: '{0}টি অফলাইন বিক্রি ওয়েবসাইটে জমা হয়েছে',
      queueTitle: 'জমা বাকি বিক্রি', queueText: 'নেট না থাকায় এগুলো এই কম্পিউটারে সেভ আছে। নেট এলে নিজে থেকে জমা হয়।',
      time: 'সময়', amount: 'টাকা', status: 'অবস্থা', waiting: 'অপেক্ষায়', forceSend: 'জোর করে জমা', drop: 'বাদ', retry: 'আবার চেষ্টা করুন',
      dropAsk: 'এই বিক্রিটা বাদ দেবেন? (ওয়েবসাইটে জমা হবে না)', lowStock: 'স্টক কম',
      heldTitle: 'হোল্ড করা কার্ট', customer: 'কাস্টমার', restore: 'ফিরিয়ে আনুন', cartHeld: 'কার্ট হোল্ড করা হলো', clearAsk: 'কার্ট খালি করবেন?',
      today: 'আজ', yday: 'গতকাল', d7: '৭ দিন', month: 'এই মাস', show: 'দেখুন',
      shopSales: 'দোকানে বিক্রি', receipts: '{0}টি রসিদ · {1}টি পণ্য', profit: 'লাভ (কেনা দাম বাদে)', noCost: 'সব পণ্যের কেনা দাম দেওয়া নেই',
      costOf: 'কেনা দাম {0}', discRet: 'ছাড় / ফেরত', returned: 'ফেরত {0}', onlineOrders: 'অনলাইন অর্ডার', orders: '{0}টি অর্ডার',
      byPayment: 'পেমেন্ট অনুযায়ী', onlyYours: 'শুধু আপনার বিক্রি দেখানো হচ্ছে', noSales: 'এই সময়ে দোকানে কোনো বিক্রি নেই',
      inv: 'ইনভয়েস', items_h: 'পণ্য', payment: 'পেমেন্ট', seller: 'বিক্রেতা', due: 'বাকি', refundTag: 'ফেরত',
      sellerC: 'বিক্রেতা: {0} · কাস্টমার: {1}', qty: 'সংখ্যা', total: 'মোট', ret: 'ফেরত', reprint: '🖨 আবার প্রিন্ট', takeReturn: '↩ ফেরত নিন',
      confirmReturn: 'ফেরত নিশ্চিত করুন', reason: 'ফেরতের কারণ (যেমন: সাইজ মেলেনি)', backToStock: 'ফেরত দেওয়া পণ্য নিজে থেকে স্টকে ফিরে যাবে।',
      howMany: 'কতগুলো ফেরত নিচ্ছেন লিখুন', returnedToast: 'ফেরত হয়েছে — কাস্টমারকে {0} ফেরত দিন', grand: 'সর্বমোট',
      searchProducts: '🔍 পণ্য খুঁজুন', allProducts: 'সব পণ্য', f_nocount: 'স্টক গোনা হয়নি', f_low: 'কম (৩ বা কম)', f_out: 'শেষ',
      f_noprice: 'দাম নেই', f_nocost: 'কেনা দাম নেই', f_edited: 'যা বদলেছি', modeCount: 'স্টক গণনা', modeAdd: 'মাল এসেছে (+)', history: '🕘 ইতিহাস',
      hintAdd: '<b>মাল এসেছে:</b> নতুন যত পিস এসেছে শুধু সেই সংখ্যা লিখুন — আগের স্টকের সাথে যোগ হবে। কেনা দামও দিয়ে দিন, লাভের হিসাবে লাগবে।',
      hintCount: '<b>স্টক গণনা:</b> দোকানে গুনে যত পিস পেলেন সেটা লিখুন — স্টক ঠিক ঐ সংখ্যায় সেট হবে। Enter চাপলে পরের পণ্যে যাবে।',
      colPrice: 'দাম (রেগুলার) ৳', colCost: 'কেনা দাম ৳', colStock: 'এখন স্টক', colCount: 'গুনে পেলাম', colAdd: 'যোগ করুন (+)',
      hidden: 'লুকানো', onOffer: 'অফারে {0}', countPh: 'সংখ্যা', note: 'নোট (যেমন: সাপ্লায়ার/চালান নং)', save: 'সেভ করুন', saveN: '{0}টি পরিবর্তন সেভ করুন',
      shown: '{0}টি দেখানো হচ্ছে · {1}/{2}টি পণ্যের স্টক গোনা হয়েছে', updated: '{0}টি পণ্য আপডেট হয়েছে', historyTitle: 'স্টকের ইতিহাস', change_h: 'পরিবর্তন', after: 'পরে', details: 'বিস্তারিত',
      empty: 'এখনো কিছু নেই', k_online: 'অনলাইন', 'k_pos-sale': 'দোকানে বিক্রি', k_count: 'গণনা', 'k_stock-in': 'মাল এসেছে', k_restore: 'বাতিল', k_return: 'ফেরত', k_price: 'দাম',
      oldCust: '✓ পুরনো কাস্টমার · {0}টি আগের অর্ডার', newCust: 'নতুন কাস্টমার', notFound: 'পাওয়া যায়নি: {0}', manyFound: '{0}টি মিলেছে — তালিকা থেকে বেছে নিন',
      noInternet: 'ইন্টারনেট সংযোগ নেই', serverErr: 'সার্ভার সমস্যা ({0})', deleted: 'মুছে ফেলা পণ্য #{0}',
      r_invoice: 'ইনভয়েস', r_date: 'তারিখ', r_seller: 'বিক্রেতা', r_customer: 'কাস্টমার', r_phone: 'ফোন', r_subtotal: 'মোট', r_discount: 'ছাড়',
      r_total: 'সর্বমোট', r_refund: 'ফেরত', r_payment: 'পেমেন্ট', r_paid: 'দিয়েছেন', r_change: 'ফেরত দেওয়া', r_offline: '(অফলাইন রসিদ)',
      err_empty: 'কার্ট খালি।', err_out_of_stock: 'কিছু পণ্যের স্টক কম।', err_not_found: 'বিক্রি পাওয়া যায়নি।', err_forbidden: 'অন্য ক্যাশিয়ারের বিক্রি।',
    },
  };
  let lang = LS.get('lang', 'en') === 'bn' ? 'bn' : 'en';
  const t = (k, ...a) => (I18N[lang][k] ?? I18N.en[k] ?? k).replace(/\{(\d)\}/g, (_, i) => a[+i]);
  const errText = (e) => (e && e.code && I18N[lang]['err_' + e.code]) || (e && e.message) || '';
  const METHODS = ['cash', 'bkash', 'nagad', 'card', 'due'];
  const mName = (m) => t('m_' + m);

  const S = {
    items: [], byId: new Map(), bySku: new Map(), cats: [], tops: [], topOf: new Map(),
    q: '', cat: 0, view: 'sell', range: '',
    cart: LS.get('cart', []), disc: LS.get('disc', { v: '', pct: false }), cust: LS.get('cust', { name: '', phone: '' }),
    method: 'cash', tendered: '', ref: '', note: '', saleId: null,
    held: LS.get('held', []), queue: LS.get('queue', []),
    pin: '', pinAt: 0, busy: false, flushing: false, online: navigator.onLine,
    edits: new Map(), smode: 'count', added: 0, lastPay: null, custInfo: '',
  };
  const custText = () => (S.custInfo && S.custInfo.k ? t(S.custInfo.k, S.custInfo.n) : '');
  const saveCart = () => { LS.set('cart', S.cart); LS.set('disc', S.disc); LS.set('cust', S.cust); };

  /* ------------------------------------------------------------------ api */
  function pinHeader() { return S.pin && Date.now() - S.pinAt < 3 * 60 * 1000 ? S.pin : ''; }
  async function refreshNonce() {
    const r = await fetch(C.nonceUrl, { credentials: 'same-origin', cache: 'no-store' });
    if (!(r.headers.get('content-type') || '').includes('json')) { location.reload(); throw new Error('login'); }
    C.nonce = (await r.json()).nonce;
  }
  async function api(path, opts = {}) {
    let res;
    const headers = { 'X-WP-Nonce': C.nonce };
    if (opts.body) headers['Content-Type'] = 'application/json';
    const pin = opts.pin || pinHeader();
    if (pin) headers['X-MP-PIN'] = pin;
    try {
      res = await fetch(C.rest + path, { method: opts.method || 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'same-origin', cache: 'no-store' });
    } catch {
      setOnline(false);
      const err = new Error(t('noInternet')); err.offline = true; throw err;
    }
    setOnline(true);
    let data = {};
    try { data = await res.json(); } catch { /* not json */ }
    if (res.status === 403 && data.code === 'rest_cookie_invalid_nonce' && !opts.retried) {
      await refreshNonce();
      return api(path, { ...opts, retried: true });
    }
    if (!res.ok) {
      const err = new Error(data.message || t('serverErr', res.status));
      err.status = res.status; err.code = data.code; err.data = data.data || {};
      err.offline = res.status >= 502;
      throw err;
    }
    return data;
  }
  async function withManager(fn, msg) {
    try { return await fn(); } catch (e) {
      if (e.code !== 'needs_pin') throw e;
      if (!(await askPin(msg || e.message))) return null;
      return fn();
    }
  }

  /* ------------------------------------------------------------- feedback */
  let audio;
  function beep(ok = true) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = ok ? 1250 : 300; o.type = ok ? 'sine' : 'square';
      g.gain.value = 0.08; o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + (ok ? 0.07 : 0.25));
    } catch { /* no audio */ }
  }
  let toastT;
  function toast(msg, kind = 'ok') {
    const el = $('#toast'); el.textContent = msg; el.className = 'toast ' + kind;
    void el.offsetWidth; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), kind === 'err' ? 5000 : 2600);
  }
  function setOnline(on) {
    S.online = on;
    const el = $('#net'); if (!el) return;
    el.className = 'pill ' + (on ? 'on' : 'off'); el.innerHTML = `<i class="dot"></i>${on ? t('online') : t('offline')}`;
    if (on && S.queue.length) setTimeout(flushQueue, 500);
  }
  /** Product image flies from the card into the cart (or the mobile cart button). */
  function flyToCart(card) {
    if (reduceMotion || !card) return;
    const img = $('.thumb img, .thumb i', card);
    const fab = $('#cartFab');
    const target = fab && !fab.hidden && getComputedStyle(fab).display !== 'none' ? fab : $('#lines');
    if (!img || !target) return;
    const a = img.getBoundingClientRect(), b = target.getBoundingClientRect();
    const ghost = img.cloneNode(true);
    ghost.className = 'ghost';
    Object.assign(ghost.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    document.body.appendChild(ghost);
    const dx = b.left + Math.min(b.width, 120) / 2 - (a.left + a.width / 2), dy = b.top + 30 - (a.top + a.height / 2);
    ghost.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 60}px) scale(.6)`, opacity: 0.9, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(.2)`, opacity: 0.2 },
    ], { duration: 520, easing: 'cubic-bezier(.5,0,.2,1)' }).onfinish = () => ghost.remove();
  }
  function bump(el) { if (!el || reduceMotion) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  function shake(el) { if (!el || reduceMotion) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

  /* ---------------------------------------------------------------- modal */
  let modalClose = null;
  function modal(html, { wide = false, onClose = null } = {}) {
    const m = $('#modal');
    m.classList.remove('closing');
    m.innerHTML = `<div class="box ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><button class="mclose" aria-label="${t('close')}">✕</button>${html}</div>`;
    m.hidden = false;
    modalClose = onClose;
    $('.mclose', m).onclick = () => closeModal();
    const f = $('[autofocus]', m); if (f) setTimeout(() => f.focus(), 30);
    return $('.box', m);
  }
  /** silent = closed by our own button handler, so the onClose callback must not fire. */
  function closeModal(silent) {
    const m = $('#modal'); if (m.hidden) return;
    const cb = silent ? null : modalClose; modalClose = null;
    const box = $('.box', m);
    const done = () => { if ($('.box', m) === box) { m.hidden = true; m.innerHTML = ''; } m.classList.remove('closing'); };
    if (reduceMotion) done(); else { m.classList.add('closing'); setTimeout(done, 150); }
    if (cb) cb();
  }
  function confirmBox(msg, yes = t('yes'), no = t('no')) {
    return new Promise((res) => {
      const b = modal(`<h3>${esc(msg)}</h3><div class="mact"><button class="btn" data-a="no">${esc(no)}</button><button class="btn primary" data-a="yes" autofocus>${esc(yes)}</button></div>`, { onClose: () => res(false) });
      $('[data-a=yes]', b).onclick = () => { closeModal(true); res(true); };
      $('[data-a=no]', b).onclick = () => { closeModal(true); res(false); };
    });
  }
  async function askPin(msg) {
    if (!C.shop.hasPin) { toast(t('pinNotSet'), 'err'); return false; }
    if (!$('#modal').hidden) { closeModal(true); await sleep(170); }
    return new Promise((res) => {
      const b = modal(`<h3>${t('pinTitle')}</h3><p class="muted">${esc(msg || t('pinDefault'))}</p>
        <form class="pinform"><input type="password" inputmode="numeric" autocomplete="off" maxlength="8" class="pin" autofocus>
        <p class="pinerr"></p><div class="mact"><button type="button" class="btn" data-a="no">${t('cancel')}</button><button class="btn primary">${t('ok')}</button></div></form>`, { onClose: () => res(false) });
      $('[data-a=no]', b).onclick = () => closeModal();
      $('form', b).onsubmit = async (ev) => {
        ev.preventDefault();
        const pin = $('.pin', b).value.trim();
        try {
          const r = await api('pin', { method: 'POST', body: { pin } });
          if (r.ok) { S.pin = pin; S.pinAt = Date.now(); closeModal(true); await sleep(170); res(true); }
          else { $('.pinerr', b).textContent = t('pinWrong'); $('.pin', b).select(); beep(false); shake(b); }
        } catch (e) { $('.pinerr', b).textContent = e.message; }
      };
    });
  }

  /* -------------------------------------------------------------- catalog */
  function setCatalog(data) {
    S.items = data.items; S.byId = new Map(); S.bySku = new Map();
    for (const it of S.items) {
      it.key = (it.n + ' ' + it.s).toLowerCase();
      S.byId.set(it.id, it);
      if (it.s) S.bySku.set(it.s.toLowerCase(), it);
    }
    S.cats = data.cats;
    const byId = new Map(S.cats.map((c) => [c.id, c]));
    const top = (id) => { let c = byId.get(id), g = 0; while (c && c.p && byId.get(c.p) && g++ < 10) c = byId.get(c.p); return c ? c.id : 0; };
    S.topOf = new Map(S.cats.map((c) => [c.id, top(c.id)]));
    const used = new Map();
    for (const it of S.items) { it.tops = [...new Set(it.c.map((c) => S.topOf.get(c)).filter(Boolean))]; it.tops.forEach((x) => used.set(x, (used.get(x) || 0) + 1)); }
    S.tops = S.cats.filter((c) => !c.p && used.get(c.id)).sort((a, b) => (a.o || 99) - (b.o || 99) || a.n.localeCompare(b.n)).map((c) => ({ ...c, used: used.get(c.id) }));
    applyQueuedStock();
  }
  async function loadCatalog(showToast) {
    const first = !S.items.length;
    try {
      const d = await api('catalog');
      setCatalog(d); LS.set('catalog', d);
      if (showToast) toast(t('listUpdated'));
    } catch (e) {
      const cached = LS.get('catalog', null);
      if (cached && !S.items.length) { setCatalog(cached); toast(t('offlineCached'), 'warn'); }
      else if (!S.items.length) toast(e.message, 'err');
    }
    renderChips(); renderGrid(first); renderCart(); if (S.view === 'stock') renderStock();
  }
  function queuedQty() {
    const m = new Map();
    for (const q of S.queue) for (const l of q.items) m.set(l.id, (m.get(l.id) || 0) + l.qty);
    return m;
  }
  function applyQueuedStock() {
    for (const [id, q] of queuedQty()) { const it = S.byId.get(id); if (it && it.st != null && !it._q) { it.st -= q; it._q = 1; } }
  }
  function applyStock(map) {
    const m = queuedQty();
    for (const id in map) {
      const it = S.byId.get(+id); if (!it) continue;
      const [st, out] = map[id];
      it.st = st == null ? null : st - (m.get(+id) || 0); it.out = out; it._q = 1;
    }
  }
  async function pollStock() {
    if (document.hidden) return;
    try { const d = await api('stock'); applyStock(d.stock); if (S.view === 'sell') { refreshGridStock(); refreshLineStock(); } } catch { /* offline */ }
  }

  function stockBadge(it) {
    if (it.st == null) return it.out ? `<span class="stk out">${t('noStock')}</span>` : `<span class="stk na">${t('notCounted')}</span>`;
    const inCart = S.cart.filter((l) => l.id === it.id).reduce((a, l) => a + l.qty, 0);
    const left = it.st - inCart;
    if (left <= 0) return `<span class="stk out">${t('soldOut', fmt(it.st))}</span>`;
    return `<span class="stk ${left <= 3 ? 'low' : 'ok'}">${t('stockN', fmt(left))}</span>`;
  }
  function filtered() {
    const words = S.q.toLowerCase().split(/\s+/).filter(Boolean);
    let list = S.items.filter((it) => it.pub);
    if (S.cat) list = list.filter((it) => it.tops.includes(S.cat));
    if (words.length) {
      list = list.filter((it) => words.every((w) => it.key.includes(w)));
      const q = S.q.trim().toLowerCase();
      list.sort((a, b) => (b.s.toLowerCase() === q) - (a.s.toLowerCase() === q) || (b.n.toLowerCase().startsWith(q)) - (a.n.toLowerCase().startsWith(q)));
    }
    return list;
  }
  function renderChips() {
    $('#chips').innerHTML = `<button class="chip ${S.cat ? '' : 'on'}" data-cat="0">${t('all')} <small>${S.items.filter((i) => i.pub).length}</small></button>` +
      S.tops.map((c) => `<button class="chip ${S.cat === c.id ? 'on' : ''}" data-cat="${c.id}">${esc(c.n)} <small>${c.used}</small></button>`).join('');
  }
  function renderGrid(animate) {
    const list = filtered(), max = 240;
    const g = $('#grid');
    if (!S.items.length) { g.innerHTML = `<div class="skel">${'<span></span>'.repeat(12)}</div>`; return; }
    if (!list.length) { g.innerHTML = `<p class="empty">${t('nothingFound', esc(S.q))}</p>`; return; }
    g.classList.toggle('anim', !!animate && !reduceMotion);
    g.innerHTML = list.slice(0, max).map((it, i) => `
      <button class="card" data-id="${it.id}" style="--i:${Math.min(i, 24)}">
        <span class="thumb">${it.img ? `<img src="${esc(it.img)}" alt="" loading="lazy" decoding="async">` : '<i>📦</i>'}</span>
        <span class="nm">${esc(it.n)}</span>
        <span class="sku">${it.s ? 'SKU ' + esc(it.s) : '&nbsp;'}</span>
        <span class="foot"><b class="${it.p == null ? 'noprice' : ''}">${it.p == null ? t('noPrice') : tk(it.p)}</b><span class="stkw">${stockBadge(it)}</span></span>
        <span class="plus" aria-hidden="true">+</span>
      </button>`).join('') + (list.length > max ? `<p class="empty">${t('moreItems', list.length - max)}</p>` : '');
    if (animate) setTimeout(() => g.classList.remove('anim'), 900);
  }
  function refreshGridStock() {
    for (const el of $$('#grid .card')) { const it = S.byId.get(+el.dataset.id); if (it) $('.stkw', el).innerHTML = stockBadge(it); }
  }
  function refreshLineStock() {
    for (const el of $$('#lines .line')) { const it = S.byId.get(+el.dataset.id); const sb = el && $('.ln-name small .stk', el); if (it && sb) sb.outerHTML = stockBadge(it); }
  }

  /* ----------------------------------------------------------------- cart */
  function addToCart(id, qty = 1, card = null) {
    const it = S.byId.get(id); if (!it) return;
    let line = S.cart.find((l) => l.id === id);
    if (line) line.qty += qty;
    else { line = { id, qty, price: it.p ?? '' }; S.cart.push(line); }
    S.added = id; S.saleId = null;
    if (it.st != null && !it.bo) {
      const inCart = S.cart.filter((l) => l.id === id).reduce((a, l) => a + l.qty, 0);
      if (inCart > it.st) { toast(t('stockWarn', it.n, fmt(Math.max(0, it.st))), 'warn'); beep(false); } else beep(true);
    } else beep(true);
    flyToCart(card);
    saveCart(); renderCart(); refreshGridStock();
    S.added = 0;
    const el = $(`#lines .line[data-id="${id}"]`);
    if (el) el.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
    bump($('#cartFab'));
    if (it.p == null) { const pi = el && $('[data-f=price]', el); if (pi) { pi.focus(); toast(t('needPriceToast'), 'warn'); } }
  }
  function totals() {
    let list = 0, items = 0, count = 0;
    for (const l of S.cart) {
      const it = S.byId.get(l.id), price = +l.price || 0;
      const lp = it && it.p != null ? Math.max(it.p, price) : price;
      list += lp * l.qty; items += price * l.qty; count += l.qty;
    }
    const dv = +S.disc.v || 0;
    const extra = r2(Math.min(items, Math.max(0, S.disc.pct ? items * dv / 100 : dv)));
    const payable = r2(items - extra);
    const tendered = S.tendered === '' ? payable : +S.tendered;
    return { list: r2(list), items: r2(items), lineDisc: r2(list - items), extra, payable, count, discPct: list > 0 ? (list - payable) / list * 100 : 0, tendered, change: r2(tendered - payable) };
  }
  function renderCart() {
    const box = $('#lines');
    if (!S.cart.length) {
      box.innerHTML = `<div class="cart-empty"><div class="cart-ico">🛒</div><p>${t('cartEmpty')}</p><small>${t('cartEmptyHint')}</small></div>`;
    } else {
      box.innerHTML = S.cart.map((l, i) => {
        const it = S.byId.get(l.id) || { n: t('deleted', l.id), s: '', p: null };
        const under = it.p != null && +l.price < it.p;
        return `<div class="line ${S.added === l.id ? 'new' : ''}" data-i="${i}" data-id="${l.id}">
          <div class="ln-top"><div class="ln-name">${esc(it.n)}<small>${it.s ? 'SKU ' + esc(it.s) + ' · ' : ''}${stockBadge(it)}</small></div><button class="x" data-act="rm" title="${t('remove')}">✕</button></div>
          <div class="ln-ctl">
            <div class="qty"><button data-act="dec" aria-label="${t('less')}">−</button><input data-f="qty" inputmode="numeric" value="${l.qty}"><button data-act="inc" aria-label="${t('more')}">+</button></div>
            <label class="price ${l.price === '' ? 'need' : ''}">৳<input data-f="price" inputmode="decimal" value="${esc(l.price)}" placeholder="${t('price')}"></label>
            <b class="ln-total">${tk((+l.price || 0) * l.qty)}</b>
          </div>
          ${under ? `<div class="ln-note">${t('listPrice', tk(it.p), tk((it.p - l.price) * l.qty))}</div>` : ''}
        </div>`;
      }).join('');
    }
    $('#cPhone').value = S.cust.phone; $('#cName').value = S.cust.name; $('#custInfo').textContent = custText();
    $('#discV').value = S.disc.v; $('#discPct').textContent = S.disc.pct ? '%' : '৳';
    $$('#methods button').forEach((b) => b.classList.toggle('on', b.dataset.m === S.method));
    $('#tendered').value = S.tendered; $('#ref').value = S.ref;
    $('#heldBtn').textContent = t('held', S.held.length); $('#heldBtn').hidden = !S.held.length;
    renderTotals();
  }
  function renderTotals() {
    const x = totals();
    $('#cartCount').textContent = x.count ? t('items', fmt(x.count)) : '';
    $('#tList').textContent = tk(x.list);
    $('#rowLineDisc').hidden = !(x.lineDisc > 0); $('#tLineDisc').textContent = '−' + tk(x.lineDisc);
    $('#tExtra').textContent = x.extra ? '−' + tk(x.extra) : '';
    $('#tPay').textContent = tk(x.payable);
    if (S.lastPay !== null && S.lastPay !== x.payable) bump($('#tPay'));
    S.lastPay = x.payable;
    const over = !C.user.manager && x.discPct > C.shop.discountLimit + 0.01;
    $('#discWarn').hidden = !over;
    $('#discWarn').textContent = t('discOver', fmt(x.discPct), C.shop.discountLimit);
    const cash = S.method === 'cash';
    $('#cashBox').hidden = !cash; $('#refBox').hidden = !['bkash', 'nagad', 'card'].includes(S.method);
    $('#dueBox').hidden = S.method !== 'due';
    if (cash) {
      const ch = $('#change');
      ch.textContent = S.tendered === '' ? '' : x.change >= 0 ? t('change', tk(x.change)) : t('short', tk(-x.change));
      ch.className = 'change ' + (x.change < 0 ? 'short' : '');
      const quick = [...new Set([x.payable, Math.ceil(x.payable / 100) * 100, Math.ceil(x.payable / 500) * 500, Math.ceil(x.payable / 1000) * 1000])].filter((v) => v > 0).slice(0, 4);
      $('#quick').innerHTML = quick.map((v, i) => `<button data-q="${v}">${i === 0 ? t('exact') : ''}${tk(v)}</button>`).join('');
    }
    $('#submit').disabled = !S.cart.length || S.busy;
    $('#submit').classList.toggle('busy', S.busy);
    $('#submit').innerHTML = S.busy ? `<span class="spin"></span> ${t('saving')}` : `${t('complete')} <b>${tk(x.payable)}</b> <kbd>F9</kbd>`;
    $('#fabCount').textContent = fmt(x.count); $('#fabTotal').textContent = tk(x.payable);
    $('#cartFab').hidden = !S.cart.length;
  }
  function clearSale() {
    S.cart = []; S.disc = { v: '', pct: false }; S.cust = { name: '', phone: '' };
    S.method = 'cash'; S.tendered = ''; S.ref = ''; S.note = ''; S.saleId = null; S.custInfo = '';
    saveCart(); renderCart(); refreshGridStock();
  }

  /* ----------------------------------------------------------------- sale */
  async function submit(force = false) {
    if (S.busy || !S.cart.length) return;
    const missing = S.cart.findIndex((l) => l.price === '' || isNaN(+l.price));
    if (missing >= 0) { toast(t('setPrices'), 'warn'); const el = $(`#lines .line[data-i="${missing}"] [data-f=price]`); if (el) { document.body.classList.add('cart-open'); el.focus(); } return; }
    const x = totals();
    if (S.method === 'cash' && S.tendered !== '' && x.change < 0) { toast(t('paidLess'), 'warn'); $('#tendered').focus(); shake($('#cashBox')); return; }
    if (S.method === 'due' && S.cust.phone.replace(/\D/g, '').length < 11) { toast(t('dueNeedsPhone'), 'warn'); document.body.classList.add('cart-open'); $('#cPhone').focus(); return; }
    S.saleId = S.saleId || uuid();
    const payload = {
      uuid: S.saleId, items: S.cart.map((l) => ({ id: l.id, qty: l.qty, price: +l.price })), discount: x.extra,
      customer: { ...S.cust }, method: S.method, tendered: S.method === 'cash' ? x.tendered : x.payable, ref: S.ref, note: S.note, force,
    };
    if (!C.user.manager && x.discPct > C.shop.discountLimit + 0.01 && !pinHeader()) {
      if (!(await askPin(t('pinDisc', C.shop.discountLimit)))) return;
    }
    S.busy = true; renderTotals();
    try {
      const r = await api('sale', { method: 'POST', body: payload });
      S.busy = false;
      saleDone(r, false);
    } catch (e) {
      S.busy = false;
      if (e.offline) { queueSale(payload); return; }
      if (e.code === 'needs_pin') { renderTotals(); if (await askPin(t('pinDisc', C.shop.discountLimit))) return submit(force); return; }
      if (e.code === 'out_of_stock') { renderTotals(); return outOfStock(e, () => submit(true)); }
      toast(errText(e), 'err'); beep(false);
    } finally { renderTotals(); }
  }
  function outOfStock(e, onForce) {
    const rows = (e.data.items || []).map((i) => `<tr><td>${esc(i.n)}</td><td>${fmt(i.want)}</td><td><b class="red">${fmt(Math.max(0, i.have))}</b></td></tr>`).join('');
    const b = modal(`<h3>${t('lowTitle')}</h3><p class="muted">${t('lowText')}</p>
      <table class="tbl"><thead><tr><th>${t('product')}</th><th>${t('want')}</th><th>${t('have')}</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="mact"><button class="btn" data-a="fix" autofocus>${t('fixCart')}</button><button class="btn danger" data-a="force">${t('sellAnyway')}</button></div>`);
    $('[data-a=fix]', b).onclick = () => closeModal();
    $('[data-a=force]', b).onclick = async () => {
      if (!C.user.manager && !pinHeader() && !(await askPin(t('pinOversell')))) return;
      closeModal(true);
      onForce();
    };
    beep(false);
  }
  function saleDone(r, offline) {
    if (r.stock) applyStock(r.stock);
    document.body.classList.remove('cart-open');
    clearSale();
    const cash = r.method === 'cash';
    const b = modal(`<div class="done">
      ${offline ? '<div class="tick off">📥</div>' : '<svg class="tick" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg>'}
      <h2>${offline ? t('savedOffline') : t('saleDone')}</h2>
      <p class="muted">${offline ? t('willSync') : t('invoice', esc(r.number))}</p>
      <div class="bigtotal">${tk(r.total)}</div>
      ${cash && r.change > 0 ? `<div class="bigchange">${t('giveChange', tk(r.change))}</div>` : ''}
      <div class="mact"><button class="btn" data-a="print">${t('print')}</button><button class="btn primary" data-a="new" autofocus>${t('newSale')}</button></div>
    </div>`, { onClose: () => $('#q').focus() });
    $('[data-a=print]', b).onclick = () => printReceipt(r);
    $('[data-a=new]', b).onclick = () => closeModal();
    beep(true);
    if (C.shop.autoPrint) printReceipt(r);
    if (S.view === 'sales') loadSales();
  }

  /* ------------------------------------------------------- offline queue */
  function queueSale(payload) {
    payload.offline_at = Math.floor(Date.now() / 1000);
    S.queue.push(payload); LS.set('queue', S.queue);
    for (const l of payload.items) { const it = S.byId.get(l.id); if (it && it.st != null) it.st -= l.qty; }
    const lines = payload.items.map((l) => { const it = S.byId.get(l.id) || { n: '#' + l.id, s: '' }; return { n: it.n, s: it.s, qty: l.qty, unit: l.price, list: it.p ?? l.price, total: l.price * l.qty }; });
    const sub = lines.reduce((a, l) => a + l.list * l.qty, 0), total = r2(lines.reduce((a, l) => a + l.total, 0) - payload.discount);
    saleDone({ number: 'OFFLINE-' + S.queue.length, date: new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' }), cashier: C.user.name, customer: payload.customer, items: lines, subtotal: r2(sub), discount: r2(sub - total), total, method: payload.method, tendered: payload.tendered, change: r2(payload.tendered - total), ref: payload.ref, offline: true }, true);
    renderQueue();
  }
  function renderQueue() {
    const b = $('#queueBtn'); if (!b) return;
    const bad = S.queue.filter((q) => q.err).length;
    b.hidden = !S.queue.length;
    b.textContent = bad ? t('blocked', bad) : t('queued', S.queue.length);
    b.className = 'pill ' + (bad ? 'off' : 'warn');
  }
  async function flushQueue() {
    if (S.flushing || !S.queue.length) return;
    S.flushing = true;
    let sent = 0;
    try {
      for (const q of [...S.queue]) {
        if (q.err && !q.retry) continue;
        try {
          await api('sale', { method: 'POST', body: q });
          S.queue = S.queue.filter((y) => y.uuid !== q.uuid); sent++;
        } catch (e) {
          if (e.offline) break;
          q.err = e.code === 'out_of_stock' ? 'lowStock' : (e.message || 'error'); q.retry = false;
        }
        LS.set('queue', S.queue);
      }
    } finally { S.flushing = false; renderQueue(); }
    if (sent) { toast(t('synced', sent)); pollStock(); if (S.view === 'sales') loadSales(); }
  }
  function queueModal() {
    const rows = S.queue.map((q, i) => {
      const total = q.items.reduce((a, l) => a + l.price * l.qty, 0) - q.discount;
      return `<tr><td>${new Date(q.offline_at * 1000).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })}</td><td>${q.items.length}</td><td>${tk(total)}</td>
        <td>${q.err ? `<span class="red">${esc(q.err === 'lowStock' ? t('lowStock') : q.err)}</span>` : t('waiting')}</td>
        <td class="nowrap">${q.err ? `<button class="btn sm" data-force="${i}">${t('forceSend')}</button> <button class="btn sm danger" data-del="${i}">${t('drop')}</button>` : ''}</td></tr>`;
    }).join('');
    const b = modal(`<h3>${t('queueTitle')}</h3><p class="muted">${t('queueText')}</p>
      <table class="tbl"><thead><tr><th>${t('time')}</th><th>${t('items_h')}</th><th>${t('amount')}</th><th>${t('status')}</th><th></th></tr></thead><tbody>${rows}</tbody></table>
      <div class="mact"><button class="btn primary" data-a="retry">${t('retry')}</button></div>`, { wide: true });
    $('[data-a=retry]', b).onclick = () => { S.queue.forEach((q) => { if (!q.err) q.retry = true; }); closeModal(true); flushQueue(); };
    $$('[data-force]', b).forEach((el) => (el.onclick = async () => {
      const q = S.queue[+el.dataset.force];
      if (!C.user.manager && !pinHeader() && !(await askPin(t('pinQueue')))) return;
      closeModal(true);
      q.force = true; q.err = ''; q.retry = true; LS.set('queue', S.queue); flushQueue();
    }));
    $$('[data-del]', b).forEach((el) => (el.onclick = async () => {
      const i = +el.dataset.del;
      closeModal(true); await sleep(170);
      if (!(await confirmBox(t('dropAsk'), t('drop'), t('no')))) return;
      S.queue.splice(i, 1); LS.set('queue', S.queue); renderQueue(); loadCatalog();
    }));
  }

  /* -------------------------------------------------------------- receipt */
  function receiptHTML(r) {
    const paper = C.shop.paper, w = paper === '58' ? '48mm' : paper === '80' ? '72mm' : '180mm';
    const page = paper === 'a4' ? 'A4' : paper + 'mm auto';
    const items = r.items.map((l) => `<tr><td colspan="2" class="n">${esc(l.n)}</td></tr>
      <tr><td>${fmt(l.qty)} × ${fmt(l.unit)}${l.list > l.unit ? ` <s>${fmt(l.list)}</s>` : ''}</td><td class="r">${fmt(l.total)}</td></tr>`).join('');
    const cust = r.customer && (r.customer.phone || (r.customer.name && r.customer.name !== 'Walk-in Customer')) ? `<div>${t('r_customer')}: ${esc(r.customer.name || '')} ${esc(r.customer.phone || '')}</div>` : '';
    return `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@500;700&display=swap"><style>
      @page{size:${page};margin:${paper === 'a4' ? '12mm' : '1.5mm'}}*{box-sizing:border-box}
      body{width:${w};margin:0 auto;font:500 ${paper === '58' ? '11px' : '12.5px'}/1.35 'Hind Siliguri',Arial,sans-serif;color:#000}
      .c{text-align:center}.logo{max-width:60%;max-height:16mm;filter:grayscale(1)}h1{font-size:1.45em;margin:2px 0}
      hr{border:0;border-top:1px dashed #000;margin:5px 0}table{width:100%;border-collapse:collapse}td{padding:0;vertical-align:top}
      .r{text-align:right;white-space:nowrap}.n{font-weight:700;padding-top:3px}s{color:#444}.big td{font-size:1.25em;font-weight:700;padding-top:2px}
      .muted{font-size:.9em}</style></head><body>
      <div class="c">${C.shop.logo ? `<img class="logo" src="${esc(C.shop.logo)}" alt="">` : ''}<h1>${esc(C.shop.name)}</h1>
      <div class="muted">${esc(C.shop.address)}</div><div class="muted">${t('r_phone')}: ${esc(C.shop.phone)}</div></div><hr>
      <div>${t('r_invoice')}: <b>#${esc(r.number)}</b></div><div>${t('r_date')}: ${esc(r.date)}</div><div>${t('r_seller')}: ${esc(r.cashier)}</div>${cust}<hr>
      <table>${items}</table><hr>
      <table>
        <tr><td>${t('r_subtotal')}</td><td class="r">${fmt(r.subtotal)}</td></tr>
        ${r.discount > 0 ? `<tr><td>${t('r_discount')}</td><td class="r">-${fmt(r.discount)}</td></tr>` : ''}
        <tr class="big"><td>${t('r_total')}</td><td class="r">৳${fmt(r.total)}</td></tr>
        ${r.refunded > 0 ? `<tr><td>${t('r_refund')}</td><td class="r">-${fmt(r.refunded)}</td></tr>` : ''}
        <tr><td>${t('r_payment')}</td><td class="r">${esc(mName(r.method || 'cash'))}</td></tr>
        ${r.method === 'cash' && r.tendered ? `<tr><td>${t('r_paid')}</td><td class="r">${fmt(r.tendered)}</td></tr><tr><td>${t('r_change')}</td><td class="r">${fmt(r.change)}</td></tr>` : ''}
        ${r.ref ? `<tr><td>TrxID</td><td class="r">${esc(r.ref)}</td></tr>` : ''}
      </table><hr>
      <div class="c">${esc(C.shop.footer)}</div><div class="c muted">${esc(location.host)}</div>
      ${r.offline ? `<div class="c muted">${t('r_offline')}</div>` : ''}<div style="height:6mm"></div></body></html>`;
  }
  function printReceipt(r) {
    let f = $('#printer');
    if (f) f.remove();
    f = document.createElement('iframe'); f.id = 'printer'; f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(f);
    f.onload = () => {
      const go = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch { toast('Print failed', 'err'); } };
      const fonts = f.contentDocument.fonts;
      Promise.race([fonts ? fonts.ready : Promise.resolve(), sleep(1200)]).then(() => setTimeout(go, 150));
    };
    f.srcdoc = receiptHTML(r);
  }

  /* ---------------------------------------------------------------- hold */
  function hold() {
    if (!S.cart.length) return;
    S.held.push({ at: Date.now(), cart: S.cart, disc: S.disc, cust: S.cust });
    LS.set('held', S.held);
    S.cart = []; S.disc = { v: '', pct: false }; S.cust = { name: '', phone: '' }; S.tendered = ''; S.saleId = null; S.custInfo = '';
    saveCart(); renderCart(); refreshGridStock(); toast(t('cartHeld')); bump($('#heldBtn'));
  }
  function heldModal() {
    const rows = S.held.map((h, i) => {
      const total = h.cart.reduce((a, l) => a + (+l.price || 0) * l.qty, 0);
      return `<tr><td>${new Date(h.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</td><td>${esc(h.cust.name || h.cust.phone || '—')}</td><td>${h.cart.length}</td><td>${tk(total)}</td>
        <td class="nowrap"><button class="btn sm primary" data-res="${i}">${t('restore')}</button> <button class="btn sm" data-del="${i}">✕</button></td></tr>`;
    }).join('');
    const b = modal(`<h3>${t('heldTitle')}</h3><table class="tbl"><thead><tr><th>${t('time')}</th><th>${t('customer')}</th><th>${t('items_h')}</th><th>${t('amount')}</th><th></th></tr></thead><tbody>${rows}</tbody></table>`, { wide: true });
    $$('[data-res]', b).forEach((el) => (el.onclick = () => {
      const h = S.held.splice(+el.dataset.res, 1)[0];
      if (S.cart.length) S.held.push({ at: Date.now(), cart: S.cart, disc: S.disc, cust: S.cust });
      S.cart = h.cart; S.disc = h.disc; S.cust = h.cust; S.saleId = null; S.custInfo = '';
      LS.set('held', S.held); saveCart(); closeModal(true); renderCart(); refreshGridStock();
    }));
    $$('[data-del]', b).forEach((el) => (el.onclick = async () => {
      S.held.splice(+el.dataset.del, 1); LS.set('held', S.held); closeModal(true); renderCart();
      if (S.held.length) { await sleep(170); heldModal(); }
    }));
  }

  /* --------------------------------------------------------------- sales */
  function salesRange(kind) {
    const now = new Date(), d = (n) => ymd(new Date(now.getTime() - n * 864e5));
    if (kind === 'today') return [d(0), d(0)];
    if (kind === 'yday') return [d(1), d(1)];
    if (kind === '7') return [d(6), d(0)];
    if (kind === 'month') { const x = d(0); return [x.slice(0, 8) + '01', x]; }
    return [$('#sFrom').value || d(0), $('#sTo').value || d(0)];
  }
  async function loadSales(kind) {
    if (kind) { const [a, b] = salesRange(kind); $('#sFrom').value = a; $('#sTo').value = b; S.range = kind; }
    $$('#salesBar [data-range]').forEach((x) => x.classList.toggle('on', x.dataset.range === S.range));
    const from = $('#sFrom').value || ymd(), to = $('#sTo').value || from;
    $('#salesBody').innerHTML = `<tr><td colspan="8"><div class="skel rows">${'<span></span>'.repeat(4)}</div></td></tr>`;
    try {
      const d = await api(`sales?from=${from}&to=${to}`);
      const s = d.summary;
      const methods = Object.entries(s.methods).map(([m, v]) => `<span class="mchip">${esc(mName(m))} ${tk(v)}</span>`).join('') || '<span class="muted">—</span>';
      $('#sumCards').innerHTML = `
        <div class="kpi main"><small>${t('shopSales')}</small><b data-count="${s.net}">${tk(s.net)}</b><span>${t('receipts', s.count, fmt(s.items))}</span></div>
        <div class="kpi"><small>${t('profit')}</small><b ${s.profit == null ? '' : `data-count="${s.profit}"`}>${s.profit == null ? '—' : tk(s.profit)}</b><span>${s.profit == null ? t('noCost') : t('costOf', tk(s.cost))}</span></div>
        <div class="kpi"><small>${t('discRet')}</small><b data-count="${s.discount}">${tk(s.discount)}</b><span>${t('returned', tk(s.refunded))}</span></div>
        <div class="kpi"><small>${t('onlineOrders')}</small><b data-count="${d.online.total}">${tk(d.online.total)}</b><span>${t('orders', d.online.count)}</span></div>
        <div class="kpi wide"><small>${t('byPayment')}</small><div class="mchips">${methods}</div>${d.all ? '' : `<span class="muted">${t('onlyYours')}</span>`}</div>`;
      countUp($$('#sumCards [data-count]'));
      $('#salesBody').innerHTML = d.orders.length ? d.orders.map((o, i) => `<tr data-id="${o.id}" class="click" style="--i:${Math.min(i, 20)}">
        <td><b>#${esc(o.number)}</b></td><td>${esc(o.time)}</td><td>${esc(o.customer || '—')}</td><td>${fmt(o.items)}</td>
        <td>${esc(o.method)}</td><td class="r"><b>${tk(o.total)}</b>${o.refunded ? `<br><small class="red">${t('returned', '−' + tk(o.refunded))}</small>` : ''}</td><td>${esc(o.cashier)}</td>
        <td>${o.status === 'on-hold' ? `<span class="tag due">${t('due')}</span>` : o.status === 'refunded' ? `<span class="tag ref">${t('refundTag')}</span>` : ''}</td></tr>`).join('')
        : `<tr><td colspan="8" class="empty">${t('noSales')}</td></tr>`;
    } catch (e) { $('#salesBody').innerHTML = `<tr><td colspan="8" class="empty red">${esc(errText(e))}</td></tr>`; }
  }
  function countUp(els) {
    if (reduceMotion) return;
    for (const el of els) {
      const to = +el.dataset.count; if (!to) continue;
      const t0 = performance.now(), dur = 700;
      const step = (now) => { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = tk(Math.round(to * e)); if (p < 1) requestAnimationFrame(step); else el.textContent = tk(to); };
      requestAnimationFrame(step);
    }
  }
  async function saleDetail(id) {
    let r;
    try { r = await api('sales/' + id); } catch (e) { return toast(errText(e), 'err'); }
    const can = r.items.some((l) => l.qty - l.refunded > 0);
    const rows = r.items.map((l) => `<tr><td>${esc(l.n)}${l.s ? `<br><small class="muted">SKU ${esc(l.s)}</small>` : ''}</td><td>${fmt(l.qty)}${l.refunded ? `<br><small class="red">${t('returned', fmt(l.refunded))}</small>` : ''}</td><td class="r">${tk(l.unit)}</td><td class="r">${tk(l.total)}</td>
      <td class="retcol" hidden>${l.qty - l.refunded > 0 ? `<input type="number" class="retq" data-item="${l.item_id}" min="0" max="${l.qty - l.refunded}" value="0" step="1">` : '—'}</td></tr>`).join('');
    const b = modal(`<h3>${t('invoice', esc(r.number))} <small class="muted">${esc(r.date)}</small></h3>
      <p class="muted">${t('sellerC', esc(r.cashier), esc((r.customer.name + ' ' + r.customer.phone).trim()))} · ${esc(mName(r.method))}${r.ref ? ' · TrxID ' + esc(r.ref) : ''}</p>
      <table class="tbl"><thead><tr><th>${t('product')}</th><th>${t('qty')}</th><th class="r">${t('price')}</th><th class="r">${t('total')}</th><th class="retcol" hidden>${t('ret')}</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="sumline">${t('subtotal')} ${tk(r.subtotal)} ${r.discount ? `· −${tk(r.discount)}` : ''} · <b>${t('grand')} ${tk(r.total)}</b> ${r.refunded ? `· <span class="red">${t('returned', '−' + tk(r.refunded))}</span>` : ''}</div>
      <div class="retbox" hidden><input class="retreason" placeholder="${t('reason')}"><p class="muted">${t('backToStock')}</p></div>
      <div class="mact"><button class="btn" data-a="print">${t('reprint')}</button>${can ? `<button class="btn danger" data-a="ret">${t('takeReturn')}</button>` : ''}<button class="btn primary" data-a="retgo" hidden>${t('confirmReturn')}</button></div>`, { wide: true });
    $('[data-a=print]', b).onclick = () => printReceipt(r);
    const ret = $('[data-a=ret]', b);
    if (ret) ret.onclick = () => { $$('.retcol', b).forEach((x) => (x.hidden = false)); $('.retbox', b).hidden = false; ret.hidden = true; $('[data-a=retgo]', b).hidden = false; const q = $('.retq', b); if (q) { q.value = 1; q.focus(); q.select(); } };
    $('[data-a=retgo]', b).onclick = async () => {
      const items = $$('.retq', b).map((x) => ({ item_id: +x.dataset.item, qty: Math.min(+x.max, Math.max(0, +x.value || 0)) })).filter((x) => x.qty > 0);
      const reason = $('.retreason', b).value;
      if (!items.length) return toast(t('howMany'), 'warn');
      try {
        const res = await withManager(() => api(`sales/${id}/return`, { method: 'POST', body: { items, reason } }), t('pinReturn'));
        if (!res) return;
        if (res.stock) applyStock(res.stock);
        closeModal(true); toast(t('returnedToast', tk(res.refund))); loadSales(); refreshGridStock();
      } catch (e) { toast(errText(e), 'err'); }
    };
  }

  /* --------------------------------------------------------------- stock */
  function stockList() {
    const words = ($('#sq').value || '').toLowerCase().split(/\s+/).filter(Boolean), f = $('#sf').value;
    return S.items.filter((it) => {
      if (words.length && !words.every((w) => it.key.includes(w))) return false;
      if (f === 'nocount') return it.st == null;
      if (f === 'low') return it.st != null && it.st > 0 && it.st <= 3;
      if (f === 'out') return it.st != null && it.st <= 0;
      if (f === 'noprice') return it.p == null;
      if (f === 'nocost') return it.cost == null;
      if (f === 'edited') return S.edits.has(it.id);
      return true;
    });
  }
  function saveLabel() {
    $('#saveAll').disabled = !S.edits.size;
    $('#saveAll').textContent = S.edits.size ? t('saveN', S.edits.size) : t('save');
    $('.savebar').classList.toggle('dirty', S.edits.size > 0);
  }
  function renderStock() {
    if (!$('#stockBody')) return;
    const list = stockList(), max = 400, add = S.smode === 'add';
    $('#sHead').textContent = add ? t('colAdd') : t('colCount');
    $('#sHint').innerHTML = add ? t('hintAdd') : t('hintCount');
    $('#stockBody').innerHTML = list.slice(0, max).map((it) => {
      const e = S.edits.get(it.id) || {};
      return `<tr data-id="${it.id}" class="${S.edits.has(it.id) ? 'edited' : ''} ${it.pub ? '' : 'draft'}">
        <td class="pn">${it.img ? `<img src="${esc(it.img)}" alt="" loading="lazy">` : ''}<span>${esc(it.n)}${it.pub ? '' : ` <small class="tag">${t('hidden')}</small>`}</span></td>
        <td>${esc(it.s)}</td>
        <td><input data-f="price" inputmode="decimal" placeholder="${it.p == null ? t('noPrice') : ''}" value="${esc(e.price ?? (it.r ?? it.p ?? ''))}" class="${it.p == null ? 'need' : ''}">${it.p != null && it.r != null && it.p < it.r ? `<small class="offer">${t('onOffer', tk(it.p))}</small>` : ''}</td>
        <td><input data-f="cost" inputmode="decimal" placeholder="—" value="${esc(e.cost ?? (it.cost ?? ''))}"></td>
        <td class="r">${it.st == null ? `<span class="stk na">${t('notCounted')}</span>` : `<b class="${it.st <= 0 ? 'red' : ''}">${fmt(it.st)}</b>`}</td>
        <td><input data-f="qty" inputmode="numeric" placeholder="${add ? '+0' : it.st == null ? t('countPh') : fmt(it.st)}" value="${esc(e.qty ?? '')}"></td>
      </tr>`;
    }).join('') + (list.length > max ? `<tr><td colspan="6" class="empty">${t('moreItems', list.length - max)}</td></tr>` : '') + (list.length ? '' : `<tr><td colspan="6" class="empty">${t('nothingFound', esc($('#sq').value))}</td></tr>`);
    $('#sCount').textContent = t('shown', list.length, S.items.filter((i) => i.st != null).length, S.items.length);
    saveLabel();
  }
  function stockEdit(input) {
    const tr = input.closest('tr'), id = +tr.dataset.id, it = S.byId.get(id), f = input.dataset.f, v = input.value.trim();
    const e = S.edits.get(id) || {};
    e[f] = v;
    const orig = { price: String(it.r ?? it.p ?? ''), cost: String(it.cost ?? ''), qty: '' };
    for (const k of Object.keys(e)) if (String(e[k]) === orig[k]) delete e[k];
    if (Object.keys(e).length) S.edits.set(id, e); else S.edits.delete(id);
    tr.classList.toggle('edited', S.edits.has(id));
    saveLabel();
  }
  async function saveStock() {
    if (!S.edits.size) return;
    const items = [];
    for (const [id, e] of S.edits) {
      const row = { id };
      if (e.price !== undefined && num(e.price) != null) row.price = num(e.price);
      if (e.cost !== undefined && num(e.cost) != null) row.cost = num(e.cost);
      if (e.qty !== undefined && num(e.qty) != null) row[S.smode === 'add' ? 'add' : 'set'] = num(e.qty);
      items.push(row);
    }
    const note = $('#sNote').value;
    const btn = $('#saveAll'); btn.disabled = true; btn.innerHTML = `<span class="spin"></span> ${t('saving')}`;
    try {
      const r = await withManager(() => api('stock', { method: 'POST', body: { items, note } }), t('pinStock'));
      if (!r) { renderStock(); return; }
      for (const fresh of r.items) {
        const it = S.byId.get(fresh.id);
        if (it) Object.assign(it, fresh, { key: (fresh.n + ' ' + fresh.s).toLowerCase(), tops: it.tops });
      }
      const ids = r.items.map((i) => i.id);
      S.edits.clear(); $('#sNote').value = '';
      LS.set('catalog', { items: S.items, cats: S.cats });
      toast(t('updated', r.items.length)); renderStock(); renderGrid();
      for (const id of ids) { const tr = $(`#stockBody tr[data-id="${id}"]`); if (tr) tr.classList.add('saved'); }
    } catch (e) { toast(errText(e), 'err'); renderStock(); }
  }
  async function stockLog() {
    try {
      const r = await api('stock-log');
      modal(`<h3>${t('historyTitle')}</h3><div class="scroll"><table class="tbl"><thead><tr><th>${t('time')}</th><th>${t('product')}</th><th></th><th class="r">${t('change_h')}</th><th class="r">${t('after')}</th><th>${t('details')}</th></tr></thead><tbody>
        ${r.log.map((l) => `<tr><td class="nowrap">${esc(l.time)}</td><td>${esc(l.n)}</td><td>${esc(t('k_' + l.kind))}</td>
        <td class="r ${l.delta < 0 ? 'red' : 'green'}">${l.delta == null ? '' : (l.delta > 0 ? '+' : '') + fmt(l.delta)}</td><td class="r">${l.after == null ? '' : fmt(l.after)}</td><td>${esc(l.note)} <small class="muted">${esc(l.user)}</small></td></tr>`).join('') || `<tr><td colspan="6" class="empty">${t('empty')}</td></tr>`}
        </tbody></table></div>`, { wide: true });
    } catch (e) { toast(errText(e), 'err'); }
  }

  /* ---------------------------------------------------------------- views */
  function show(view) {
    S.view = view;
    $$('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
    moveTabInk();
    $$('.view').forEach((v) => (v.hidden = v.id !== 'v-' + view));
    document.body.dataset.view = view;
    if (view === 'sales') loadSales(S.range || 'today');
    if (view === 'stock') renderStock();
    if (view === 'sell') { renderGrid(true); renderCart(); setTimeout(() => $('#q').focus(), 30); }
  }
  function moveTabInk() {
    const on = $('.tabs button.on'), ink = $('.tabs .ink');
    if (!on || !ink) return;
    ink.style.width = on.offsetWidth + 'px'; ink.style.transform = `translateX(${on.offsetLeft}px)`;
  }

  function shell() {
    const u = C.user;
    document.documentElement.lang = lang;
    $('#app').className = '';
    $('#app').innerHTML = `
    <header class="top">
      <div class="brand">${C.shop.logo ? `<img src="${esc(C.shop.logo)}" alt="">` : ''}<span>POS</span></div>
      <nav class="tabs"><i class="ink"></i>
        <button data-view="sell">🛒 <span>${t('sell')}</span></button>
        <button data-view="sales">📊 <span>${t('sales')}</span></button>
        <button data-view="stock">📦 <span>${t('stock')}</span></button>
      </nav>
      <div class="status"><span id="net" class="pill on"></span><button id="queueBtn" class="pill warn" hidden></button></div>
      <button id="langBtn" class="langbtn" title="Language / ভাষা">${t('lang')}</button>
      <div class="user"><button id="userBtn">${esc(u.name)} ${u.manager ? `<small>${t('manager')}</small>` : ''} ▾</button>
        <div id="userMenu" class="menu" hidden>
          <a href="${esc(location.origin)}/" target="_blank">🌐 ${t('website')}</a>
          ${C.admin ? `<a href="${esc(C.admin)}" target="_blank">⚙️ ${t('settings')}</a>` : ''}
          <button id="fsBtn">⛶ ${t('fullscreen')}</button>
          <a href="${esc(C.logout)}">⎋ ${t('logout')}</a>
        </div></div>
    </header>
    <main>
      <section id="v-sell" class="view sell">
        <div class="catalog">
          <div class="searchbar">
            <span class="sicon">🔍</span>
            <input id="q" type="search" placeholder="${t('search')}" autocomplete="off" spellcheck="false">
            <kbd>F2</kbd><button id="reload" class="icon" title="${t('refresh')}">⟳</button>
          </div>
          <div id="chips" class="chips"></div>
          <div id="grid" class="grid"></div>
        </div>
        <aside class="cart" id="cart">
          <div class="cart-head"><button class="icon back" id="cartBack">←</button><b>${t('cart')}</b><span id="cartCount" class="muted"></span><span class="sp"></span>
            <button class="btn sm" id="heldBtn" hidden></button><button class="btn sm" id="holdBtn" title="${t('holdTip')}">⏸ ${t('hold')}</button><button class="btn sm" id="clearBtn">${t('clear')}</button></div>
          <div class="cust"><input id="cPhone" placeholder="📱 ${t('phone')}" inputmode="tel" autocomplete="off"><input id="cName" placeholder="${t('custName')}" autocomplete="off"><small id="custInfo" class="muted"></small></div>
          <div id="lines" class="lines"></div>
          <div class="pay">
            <div class="trow"><span>${t('subtotal')}</span><span id="tList"></span></div>
            <div class="trow" id="rowLineDisc" hidden><span>${t('itemDisc')}</span><span id="tLineDisc" class="green"></span></div>
            <div class="trow disc"><span>${t('extraDisc')}</span><span class="dwrap"><input id="discV" inputmode="decimal" placeholder="0"><button id="discPct" class="btn sm">৳</button></span><span id="tExtra" class="green"></span></div>
            <p id="discWarn" class="warnline" hidden></p>
            <div class="trow total"><span>${t('payable')}</span><b id="tPay"></b></div>
            <div id="methods" class="methods">${METHODS.map((k) => `<button data-m="${k}">${mName(k)}</button>`).join('')}</div>
            <div id="cashBox" class="cash"><input id="tendered" inputmode="decimal" placeholder="${t('tendered')}"><div id="quick" class="quick"></div><div id="change" class="change"></div></div>
            <div id="refBox" hidden><input id="ref" placeholder="${t('trx')}"></div>
            <p id="dueBox" class="warnline" hidden>${t('dueNote')}</p>
            <button id="submit" class="submit"></button>
          </div>
        </aside>
        <div class="scrim" id="scrim"></div>
        <button id="cartFab" class="fab" hidden>🛒 <span id="fabCount"></span> · <b id="fabTotal"></b></button>
      </section>

      <section id="v-sales" class="view" hidden>
        <div id="salesBar" class="toolbar">
          <button class="btn" data-range="today">${t('today')}</button><button class="btn" data-range="yday">${t('yday')}</button>
          <button class="btn" data-range="7">${t('d7')}</button><button class="btn" data-range="month">${t('month')}</button>
          <span class="sp"></span><input type="date" id="sFrom"><span>→</span><input type="date" id="sTo"><button class="btn primary" id="sGo">${t('show')}</button>
        </div>
        <div id="sumCards" class="kpis"></div>
        <div class="tablewrap"><table class="tbl sales"><thead><tr><th>${t('inv')}</th><th>${t('time')}</th><th>${t('customer')}</th><th>${t('items_h')}</th><th>${t('payment')}</th><th class="r">${t('amount')}</th><th>${t('seller')}</th><th></th></tr></thead><tbody id="salesBody"></tbody></table></div>
      </section>

      <section id="v-stock" class="view" hidden>
        <div class="toolbar">
          <input id="sq" type="search" placeholder="${t('searchProducts')}">
          <select id="sf"><option value="">${t('allProducts')}</option>${['nocount', 'low', 'out', 'noprice', 'nocost', 'edited'].map((k) => `<option value="${k}">${t('f_' + k)}</option>`).join('')}</select>
          <div class="seg" id="smode"><button data-m="count">${t('modeCount')}</button><button data-m="add">${t('modeAdd')}</button></div>
          <span class="sp"></span><button class="btn" id="slog">${t('history')}</button>
        </div>
        <p id="sHint" class="hint"></p>
        <div class="tablewrap"><table class="tbl stock"><thead><tr><th>${t('product')}</th><th>SKU</th><th>${t('colPrice')}</th><th>${t('colCost')}</th><th class="r">${t('colStock')}</th><th id="sHead"></th></tr></thead><tbody id="stockBody"></tbody></table></div>
        <div class="savebar"><span id="sCount" class="muted"></span><span class="sp"></span><input id="sNote" placeholder="${t('note')}"><button class="btn primary" id="saveAll" disabled>${t('save')}</button></div>
      </section>
    </main>
    <div id="modal" class="modal" hidden></div>
    <div id="toast" class="toast" role="status"></div>`;
    $$('#smode button').forEach((x) => x.classList.toggle('on', x.dataset.m === S.smode));
    bind();
    setOnline(S.online);
    renderQueue();
  }

  /** Switch language without losing the cart, filters or the open tab. */
  function setLang(l) {
    lang = l; LS.set('lang', l);
    const keep = { from: $('#sFrom').value, to: $('#sTo').value, sq: $('#sq').value, sf: $('#sf').value };
    shell();
    $('#q').value = S.q; $('#sFrom').value = keep.from; $('#sTo').value = keep.to; $('#sq').value = keep.sq; $('#sf').value = keep.sf;
    renderChips();
    show(S.view);
    if (!reduceMotion) { $('main').classList.remove('fadein'); void $('main').offsetWidth; $('main').classList.add('fadein'); }
  }

  /* ---------------------------------------------------------------- events */
  function bind() {
    $$('.tabs button').forEach((b) => (b.onclick = () => show(b.dataset.view)));
    $('#langBtn').onclick = () => setLang(lang === 'en' ? 'bn' : 'en');
    $('#userBtn').onclick = (e) => { e.stopPropagation(); $('#userMenu').hidden = !$('#userMenu').hidden; };
    $('#fsBtn').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
    $('#queueBtn').onclick = queueModal;
    $('#modal').addEventListener('mousedown', (e) => { if (e.target.id === 'modal') closeModal(); });

    let qt;
    $('#q').addEventListener('input', (e) => { S.q = e.target.value; clearTimeout(qt); qt = setTimeout(() => renderGrid(), 120); });
    $('#q').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const v = e.target.value.trim(); if (!v) return;
      const hit = S.bySku.get(v.toLowerCase());
      const list = hit ? [hit] : filtered();
      if (hit || list.length === 1) { addToCart(list[0].id, 1, $(`#grid .card[data-id="${list[0].id}"]`)); e.target.value = ''; S.q = ''; renderGrid(); }
      else if (!list.length) { toast(t('notFound', v), 'err'); beep(false); e.target.select(); shake($('.searchbar')); }
      else toast(t('manyFound', list.length), 'warn');
    });
    $('#reload').onclick = (e) => { const b = e.currentTarget; b.classList.add('spinning'); loadCatalog(true).finally(() => b.classList.remove('spinning')); };
    $('#chips').onclick = (e) => { const b = e.target.closest('[data-cat]'); if (!b) return; S.cat = +b.dataset.cat; renderChips(); renderGrid(true); };
    $('#grid').onclick = (e) => { const c = e.target.closest('.card'); if (c) addToCart(+c.dataset.id, 1, c); };

    const lines = $('#lines');
    lines.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const row = b.closest('.line'), id = +row.dataset.id;
      const removeRow = async () => { if (!reduceMotion) { row.classList.add('out'); await sleep(200); } S.cart = S.cart.filter((x) => x.id !== id); };
      const l = S.cart.find((x) => x.id === id); if (!l) return;
      if (b.dataset.act === 'rm') await removeRow();
      if (b.dataset.act === 'inc') l.qty++;
      if (b.dataset.act === 'dec') { if (l.qty <= 1) await removeRow(); else l.qty--; }
      S.saleId = null; saveCart(); renderCart(); refreshGridStock();
    });
    lines.addEventListener('input', (e) => {
      const f = e.target.dataset.f; if (!f) return;
      const line = e.target.closest('.line'), l = S.cart[+line.dataset.i];
      if (f === 'qty') { const q = parseFloat(e.target.value); if (q > 0) l.qty = q; }
      if (f === 'price') { l.price = e.target.value.trim() === '' ? '' : e.target.value.replace(/[^\d.]/g, ''); line.querySelector('.price').classList.toggle('need', l.price === ''); }
      $('.ln-total', line).textContent = tk((+l.price || 0) * l.qty);
      S.saleId = null; saveCart(); renderTotals();
    });
    lines.addEventListener('change', () => { renderCart(); refreshGridStock(); });
    lines.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.f) { e.preventDefault(); e.target.blur(); $('#q').focus(); } });

    $('#cPhone').addEventListener('input', (e) => { S.cust.phone = e.target.value; saveCart(); });
    $('#cName').addEventListener('input', (e) => { S.cust.name = e.target.value; saveCart(); });
    $('#cPhone').addEventListener('change', async (e) => {
      const p = e.target.value.replace(/\D/g, ''); S.custInfo = ''; $('#custInfo').textContent = '';
      if (p.length < 11) return;
      try {
        const r = await api('customer?phone=' + encodeURIComponent(p));
        if (r.found) { if (!S.cust.name) { S.cust.name = r.name; $('#cName').value = r.name; saveCart(); } S.custInfo = { k: 'oldCust', n: r.orders }; }
        else S.custInfo = { k: 'newCust' };
        $('#custInfo').textContent = custText();
      } catch { /* ignore */ }
    });

    $('#discV').addEventListener('input', (e) => { S.disc.v = e.target.value.replace(/[^\d.]/g, ''); S.saleId = null; saveCart(); renderTotals(); });
    $('#discPct').onclick = () => { S.disc.pct = !S.disc.pct; $('#discPct').textContent = S.disc.pct ? '%' : '৳'; saveCart(); renderTotals(); };
    $('#methods').onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; S.method = b.dataset.m; S.saleId = null; $$('#methods button').forEach((x) => x.classList.toggle('on', x === b)); renderTotals(); if (S.method === 'cash') $('#tendered').focus(); else if (S.method !== 'due') $('#ref').focus(); };
    $('#tendered').addEventListener('input', (e) => { S.tendered = e.target.value.replace(/[^\d.]/g, ''); renderTotals(); });
    $('#tendered').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    $('#quick').onclick = (e) => { const b = e.target.closest('[data-q]'); if (!b) return; S.tendered = b.dataset.q; $('#tendered').value = S.tendered; renderTotals(); };
    $('#ref').addEventListener('input', (e) => (S.ref = e.target.value));
    $('#submit').onclick = () => submit();
    $('#holdBtn').onclick = hold;
    $('#heldBtn').onclick = heldModal;
    $('#clearBtn').onclick = async () => { if (S.cart.length && (await confirmBox(t('clearAsk'), t('clear'), t('no')))) clearSale(); };
    $('#cartFab').onclick = () => document.body.classList.add('cart-open');
    $('#cartBack').onclick = () => document.body.classList.remove('cart-open');
    $('#scrim').onclick = () => document.body.classList.remove('cart-open');

    $('#salesBar').onclick = (e) => { const b = e.target.closest('[data-range]'); if (b) loadSales(b.dataset.range); };
    $('#sGo').onclick = () => { S.range = ''; loadSales(); };
    $('#salesBody').onclick = (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) saleDetail(+tr.dataset.id); };

    let st;
    $('#sq').addEventListener('input', () => { clearTimeout(st); st = setTimeout(renderStock, 150); });
    $('#sf').onchange = renderStock;
    $('#smode').onclick = (e) => {
      const b = e.target.closest('[data-m]'); if (!b || b.dataset.m === S.smode) return;
      for (const e2 of S.edits.values()) delete e2.qty;
      for (const [k, v] of S.edits) if (!Object.keys(v).length) S.edits.delete(k);
      S.smode = b.dataset.m; $$('#smode button').forEach((x) => x.classList.toggle('on', x === b)); renderStock();
    };
    $('#stockBody').addEventListener('input', (e) => { if (e.target.dataset.f) stockEdit(e.target); });
    $('#stockBody').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !e.target.dataset.f) return;
      e.preventDefault();
      const f = e.target.dataset.f, next = e.target.closest('tr').nextElementSibling;
      const n = next && $(`[data-f="${f}"]`, next); if (n) { n.focus(); n.select(); }
    });
    $('#saveAll').onclick = saveStock;
    $('#slog').onclick = stockLog;
  }

  /** Listeners on window/document are attached once (shell() is re-run on language change). */
  function bindGlobal() {
    document.addEventListener('click', () => { const m = $('#userMenu'); if (m) m.hidden = true; });
    document.addEventListener('keydown', (e) => {
      const modalOpen = !$('#modal').hidden;
      if (e.key === 'Escape') {
        if (modalOpen) closeModal();
        else if (document.body.classList.contains('cart-open')) document.body.classList.remove('cart-open');
        else if (S.view === 'sell' && $('#q').value) { $('#q').value = ''; S.q = ''; renderGrid(); }
        return;
      }
      if (modalOpen) {
        if (e.key === 'Enter' && !e.target.closest('input,textarea,button,select')) { const p = $('#modal .btn.primary:not([hidden])'); if (p) { e.preventDefault(); p.click(); } }
        return;
      }
      if (S.view !== 'sell') return;
      if (e.key === 'F2') { e.preventDefault(); $('#q').focus(); $('#q').select(); return; }
      if (e.key === 'F9') { e.preventDefault(); submit(); return; }
      if (e.key === 'F4') { e.preventDefault(); $('#tendered').focus(); return; }
      // A barcode scanner types like a keyboard: send stray keystrokes to the search box.
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input,textarea,select')) $('#q').focus();
    });
    window.addEventListener('online', () => { setOnline(true); flushQueue(); });
    window.addEventListener('offline', () => setOnline(false));
    window.addEventListener('resize', moveTabInk);
    window.addEventListener('beforeunload', (e) => { if (S.queue.length) { e.preventDefault(); e.returnValue = ''; } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pollStock(); });
  }

  /* ------------------------------------------------------------------ boot */
  shell();
  bindGlobal();
  const cached = LS.get('catalog', null);
  if (cached) setCatalog(cached);
  renderChips();
  show('sell');
  loadCatalog();
  if (document.fonts) document.fonts.ready.then(moveTabInk);
  setInterval(pollStock, 30000);
  setInterval(flushQueue, 20000);
  setInterval(() => loadCatalog(), 15 * 60 * 1000);
  if (S.queue.length) flushQueue();
})();
