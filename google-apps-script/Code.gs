/**
 * PriyoMan — Super-Easy Google Sheets ERP & Storefront Backend (Apps Script v3)
 * ---------------------------------------------------------------------------
 * Tabs auto-created by setupPriyoManSheet():
 *   1. Dashboard   -> Automatic Sales, Cost, Expenses, Net Profit & Stock Value!
 *   2. Inventory   -> SUPER EASY 1 row per Color (S, M, L, XL, XXL, FreeSize columns!)
 *                     3 colors of a T-shirt = just 3 rows! (Bangla hints + Dropdowns!)
 *   3. Offers      -> Animated Flash Sale / Offer photocards + countdown timer!
 *   4. Banners     -> Superfast Hero Banner slider links & headlines
 *   5. PromoCodes  -> Strong Discount engine (percent + MaxCap, fixed, freeship, ShowOnSite toggle)
 *   6. Orders      -> Website orders + automatic stock deduction + Profit calculation
 *   7. Expenses    -> Daily business costs (Ads, Rent, Packaging, Courier)
 *   8. Settings    -> Store contact, WhatsApp, bKash/Nagad, Delivery fees & showDiscountBox
 *
 * SETUP IN 3 MINUTES (ZERO CODING):
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Replace old code with this whole script -> Save.
 * 3. Select "setupPriyoManSheet" in the top bar -> Run (allow permission once).
 * 4. Deploy -> Manage deployments -> Edit (or New deployment) -> Web app:
 *      Execute as: Me
 *      Who has access: Anyone
 * 5. Copy the Web App URL -> paste into website "Sheet Setup" OR src/config.ts
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('PriyoMan Business')
    .addItem('Setup / Repair All Tabs', 'setupPriyoManSheet')
    .addItem('Re-apply Dropdowns & Column Widths', 'applyEasyDropdowns_')
    .addToUi();
}

function cleanHeaderKey_(raw) {
  return String(raw || '').replace(/\([^)]*\)/g, '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'all';
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var out = {};

  if (action === 'all' || action === 'inventory') {
    out.inventory = readObjects_(ss.getSheetByName('Inventory'));
  }
  if (action === 'all' || action === 'banners') {
    out.banners = readObjects_(ss.getSheetByName('Banners'));
  }
  if (action === 'all' || action === 'offers') {
    out.offers = readObjects_(ss.getSheetByName('Offers'));
  }
  if (action === 'all' || action === 'promos') {
    out.promoCodes = readObjects_(ss.getSheetByName('PromoCodes'));
  }
  if (action === 'all' || action === 'settings') {
    out.settings = readKeyValues_(ss.getSheetByName('Settings'));
  }

  return ContentService
    .createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var payload = JSON.parse(e.postData.contents);
    if (payload.action === 'createOrder' && payload.order) {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var ordersSheet = ss.getSheetByName('Orders') || createOrdersSheet_(ss);
      var invSheet = ss.getSheetByName('Inventory');
      var o = payload.order;

      var itemsText = (o.items || []).map(function(i) {
        return i.name + ' [' + (i.sku || '') + '] (' + i.size + ', ' + i.color + ') x' + i.quantity;
      }).join(' | ');

      var totalCost = Number(o.totalCost || 0);
      var revenue = Number(o.subtotal || 0) - Number(o.discount || 0);
      var profit = revenue - totalCost;

      ordersSheet.appendRow([
        new Date(),
        o.orderId || '',
        'Pending',
        o.customerName || '',
        "'" + (o.phone || ''),
        o.address || '',
        o.city || '',
        o.deliveryZone || '',
        o.paymentMethod || 'COD',
        o.trxId || '',
        itemsText,
        Number(o.subtotal || 0),
        o.promoCode || '',
        Number(o.discount || 0),
        Number(o.deliveryFee || 0),
        Number(o.total || 0),
        totalCost,
        profit,
        o.note || ''
      ]);

      // Smart Stock Deduction: supports BOTH new 1-Row-Per-Color (S/M/L/XL/XXL/FreeSize)
      // AND legacy 1-Row-Per-Size (Size + Stock) sheets!
      if (invSheet && o.items && o.items.length > 0) {
        var data = invSheet.getDataRange().getValues();
        var keys = data[0].map(cleanHeaderKey_);
        var nameCol = keys.indexOf('productname');
        var colorCol = keys.indexOf('color');
        var skuCol = keys.indexOf('sku');
        var legacySizeCol = keys.indexOf('size');
        var legacyStockCol = keys.indexOf('stock');

        var sizeMap = {
          'S': keys.indexOf('s'),
          'M': keys.indexOf('m'),
          'L': keys.indexOf('l'),
          'XL': keys.indexOf('xl'),
          'XXL': keys.indexOf('xxl'),
          'FREE SIZE': keys.indexOf('freesize')
        };
        var isMatrix = sizeMap['M'] !== -1 || sizeMap['L'] !== -1;

        o.items.forEach(function(item) {
          var itemSizeKey = String(item.size || '').trim().toUpperCase();
          var targetCol = isMatrix ? sizeMap[itemSizeKey] : -1;

          for (var r = 1; r < data.length; r++) {
            var rowName = nameCol !== -1 ? String(data[r][nameCol]).trim().toLowerCase() : '';
            var rowColor = colorCol !== -1 ? String(data[r][colorCol]).trim().toLowerCase() : '';
            var matchProductColor =
              rowName === String(item.name || '').trim().toLowerCase() &&
              rowColor === String(item.color || '').trim().toLowerCase();

            if (isMatrix && targetCol !== -1 && matchProductColor) {
              var cur = Number(data[r][targetCol]) || 0;
              var next = Math.max(0, cur - Number(item.quantity || 1));
              invSheet.getRange(r + 1, targetCol + 1).setValue(next);
              data[r][targetCol] = next;
              break;
            }

            if (!isMatrix && legacyStockCol !== -1) {
              var skuMatch = skuCol !== -1 && item.sku && String(data[r][skuCol]).trim() === String(item.sku).trim();
              var rowSize = legacySizeCol !== -1 ? String(data[r][legacySizeCol]).trim().toUpperCase() : '';
              if (skuMatch || (matchProductColor && rowSize === itemSizeKey)) {
                var curOld = Number(data[r][legacyStockCol]) || 0;
                var nextOld = Math.max(0, curOld - Number(item.quantity || 1));
                invSheet.getRange(r + 1, legacyStockCol + 1).setValue(nextOld);
                data[r][legacyStockCol] = nextOld;
                break;
              }
            }
          }
        });
      }

      return ContentService
        .createTextOutput(JSON.stringify({ ok: true, orderId: o.orderId }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: 'Unknown action' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function readObjects_(sheet) {
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0].map(function(h) { return String(h).trim(); });
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (row.every(function(c) { return c === '' || c === null; })) continue;
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      if (headers[c]) obj[headers[c]] = row[c];
    }
    rows.push(obj);
  }
  return rows;
}

function readKeyValues_(sheet) {
  if (!sheet) return {};
  var values = sheet.getDataRange().getValues();
  var out = {};
  for (var r = 1; r < values.length; r++) {
    var rawKey = String(values[r][0] || '').trim();
    var k = rawKey.replace(/\([^)]*\)/g, '').trim();
    if (k) out[k] = values[r][1];
  }
  return out;
}

function createOrdersSheet_(ss) {
  var sheet = ss.insertSheet('Orders');
  sheet.appendRow([
    'Timestamp (সময়)','OrderID (অর্ডার নং)','Status (স্ট্যাটাস)','CustomerName (ক্রেতার নাম)',
    'Phone (ফোন)','Address (ঠিকানা)','City (এলাকা/জেলা)','DeliveryZone (ডেলিভারি এরিয়া)',
    'PaymentMethod (পেমেন্ট)','TrxID (ট্রানজেকশন আইডি)','Items (পণ্য তালিকা)',
    'Subtotal (মোট দাম)','PromoCode (কোড)','Discount (ছাড়)','DeliveryFee (ডেলিভারি চার্জ)',
    'TotalPayable (মোট বিল)','ProductCost (কেনা খরচ)','NetProfit (লাভ)','Note (নোট)'
  ]);
  sheet.getRange('A1:S1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
  sheet.setFrozenRows(1);
  return sheet;
}

function applyEasyDropdowns_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var boolRule = SpreadsheetApp.newDataValidation().requireValueInList(['TRUE','FALSE'], true).build();

  // Inventory easy dropdowns (23-column easy Color-Row layout with ColorHex in E)
  var inv = ss.getSheetByName('Inventory');
  if (inv && inv.getLastColumn() >= 21) {
    var catRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['Winter Collection','T-Shirts','Bottoms','Accessories','Panjabi','Shirts'], true)
      .setAllowInvalid(true).build();
    var subRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['Heavyweight Hoodies','Sweatshirts','Jackets & Layers','Drop Shoulder','Polo Shirts','Regular Tees','Joggers','Cargo Pants','Caps & Headwear'], true)
      .setAllowInvalid(true).build();
    var colorRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['Jet Black','Chalk White','Midnight Navy','Espresso Brown','Oxblood Maroon','Forest Green','Deep Olive','Ash Grey','Charcoal','Burnt Ember','Sandstone','Steel Blue','Sky Blue','Mint Green','Cream','Off White','Beige','Khaki','Mustard','Bottle Green','Coffee','Rust','Teal','Lavender','Pink','Red','Maroon','Purple'], true)
      .setAllowInvalid(true).build();
    var gsmRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['180 GSM','200 GSM','210 GSM','220 GSM','230 GSM','240 GSM','260 GSM','280 GSM','310 GSM','320 GSM','340 GSM','360 GSM','380 GSM','400 GSM'], true)
      .setAllowInvalid(true).build();
    var silRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['dropshoulder','hoodie','sweatshirt','polo','jacket','jogger','cap','tote'], true).build();
    var badgeRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['New Drop','Bestseller','Limited Run','Hot Sale','Flash Sale','Restocked'], true)
      .setAllowInvalid(true).build();

    inv.getRange('B2:B500').setDataValidation(catRule);
    inv.getRange('C2:C500').setDataValidation(subRule);
    inv.getRange('D2:D500').setDataValidation(colorRule);
    inv.getRange('Q2:Q500').setDataValidation(gsmRule);
    inv.getRange('R2:R500').setDataValidation(silRule);
    inv.getRange('S2:S500').setDataValidation(boolRule);
    inv.getRange('T2:T500').setDataValidation(badgeRule);
    inv.getRange('U2:U500').setDataValidation(boolRule);
    inv.getRange('A1:W1').setWrap(true);
    inv.setRowHeight(1, 44);
  }

  // Offers dropdowns
  var offers = ss.getSheetByName('Offers');
  if (offers) {
    var offerBadgeRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['FLASH SALE','LIMITED OFFER','BUNDLE DEAL','EID SPECIAL','FREE DELIVERY','HOT DEAL'], true)
      .setAllowInvalid(true).build();
    var offerCatRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['All','Winter Collection','T-Shirts','Bottoms','Accessories'], true)
      .setAllowInvalid(true).build();
    var themeRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['orange','navy','crimson','emerald'], true).build();
    offers.getRange('A2:A100').setDataValidation(boolRule);
    offers.getRange('C2:C100').setDataValidation(offerBadgeRule);
    offers.getRange('H2:H100').setDataValidation(offerCatRule);
    offers.getRange('J2:J100').setDataValidation(themeRule);
    offers.getRange('A1:J1').setWrap(true);
    offers.setRowHeight(1, 44);
  }

  // PromoCodes dropdowns
  var promos = ss.getSheetByName('PromoCodes');
  if (promos) {
    var typeRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['percent','fixed','freeship'], true).build();
    var pCatRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['All','Winter Collection','T-Shirts','Bottoms','Accessories'], true)
      .setAllowInvalid(true).build();
    promos.getRange('B2:B100').setDataValidation(typeRule);
    promos.getRange('G2:G100').setDataValidation(pCatRule);
    promos.getRange('K2:L100').setDataValidation(boolRule);
    promos.getRange('A1:L1').setWrap(true);
    promos.setRowHeight(1, 44);
  }
}

function setupPriyoManSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. SUPER EASY Inventory Tab (1 Row = 1 Color! 3 Colors = Only 3 Rows!)
  var inv = ss.getSheetByName('Inventory') || ss.insertSheet('Inventory');
  if (inv.getLastRow() === 0) {
    inv.appendRow([
      'ProductName (প্রোডাক্টের নাম)',
      'Category (ক্যাটাগরি - অটো বাটন হবে)',
      'Subcategory (সাব-ক্যাটাগরি)',
      'Color (রঙের নাম)',
      'ColorHex (কালার কোড #000000)',
      'S (স্টক)',
      'M (স্টক)',
      'L (স্টক)',
      'XL (স্টক)',
      'XXL (স্টক)',
      'FreeSize (স্টক)',
      'BuyCost (কেনা দাম - হিসাবের জন্য)',
      'SellPrice (বিক্রি দাম)',
      'ComparePrice (আগের দাম - কাটা দাগ)',
      'ImageURL (ছবির লিংক)',
      'Fabric (কাপড়ের নাম)',
      'GSM (কাপড়ের পুরুত্ব)',
      'Silhouette (ছবি না থাকলে ডিজাইন)',
      'Featured (আগে দেখাবে?)',
      'Badge (ছবির ওপরের ট্যাগ)',
      'Active (ওয়েবসাইটে দেখাবে?)',
      'Description (প্রোডাক্টের বিবরণ)',
      'SKU (খালি রাখলে অটো হবে)'
    ]);
    inv.appendRow([
      'Core Drop Shoulder Tee','T-Shirts','Drop Shoulder','Jet Black','#1A1C20',
      '',5,10,4,0,'',340,690,850,'','100% Combed Single Jersey','220 GSM',
      'dropshoulder','TRUE','New Drop','TRUE','Boxy drop shoulder tee with thick ribbed collar.',''
    ]);
    inv.appendRow([
      'Core Drop Shoulder Tee','T-Shirts','Drop Shoulder','Chalk White','#F1F3F5',
      '',8,12,6,2,'',340,690,850,'','100% Combed Single Jersey','220 GSM',
      'dropshoulder','TRUE','New Drop','TRUE','Boxy drop shoulder tee with thick ribbed collar.',''
    ]);
    inv.appendRow([
      'Core Drop Shoulder Tee','T-Shirts','Drop Shoulder','Midnight Navy','#192334',
      '',4,9,0,3,'',340,690,850,'','100% Combed Single Jersey','220 GSM',
      'dropshoulder','TRUE','New Drop','TRUE','Boxy drop shoulder tee with thick ribbed collar.',''
    ]);
    inv.appendRow([
      'Signature Fleece Hoodie','Winter Collection','Heavyweight Hoodies','Espresso Brown','#4A2E25',
      '',4,9,2,0,'',980,1650,1950,'','100% Cotton Brushed Fleece','380 GSM',
      'hoodie','TRUE','Bestseller','TRUE','Heavyweight brushed fleece hoodie for winter.',''
    ]);
    inv.getRange('A1:W1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
    inv.setFrozenRows(1);
    inv.setFrozenColumns(1);
  }

  // 2. Offers Tab (Animated Flash Sale & Photocard Offers — Turn ON/OFF anytime!)
  var offers = ss.getSheetByName('Offers') || ss.insertSheet('Offers');
  if (offers.getLastRow() === 0) {
    offers.appendRow([
      'Active (দেখাবে? হ্যাঁ/না)',
      'Title (অফারের নাম)',
      'Badge (ছোট ট্যাগ)',
      'DiscountText (ছাড়ের লেখা)',
      'Subtitle (বিস্তারিত লেখা)',
      'ImageURL (অফার ছবির লিংক)',
      'ButtonText (বাটনের লেখা)',
      'TargetCategory (কোন ক্যাটাগরি খুলবে)',
      'EndDate (শেষ তারিখ YYYY-MM-DD)',
      'AccentColor (রঙের থিম)'
    ]);
    offers.appendRow([
      'FALSE','Winter Hoodie Flash Sale','FLASH SALE','UP TO 18% OFF',
      'Heavyweight 380 GSM fleece hoodies — limited sizes available.','',
      'Shop Hoodies','Winter Collection','2026-12-31','orange'
    ]);
    offers.appendRow([
      'FALSE','Drop Shoulder Combo Deal','BUNDLE DEAL','SAVE ৳200',
      'Pick any 2+ combed cotton drop shoulder tees today.','',
      'Explore T-Shirts','T-Shirts','','navy'
    ]);
    offers.getRange('A1:J1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
    offers.setFrozenRows(1);
  }

  // 3. Banners Tab (Hero slider links)
  var banners = ss.getSheetByName('Banners') || ss.insertSheet('Banners');
  if (banners.getLastRow() === 0) {
    banners.appendRow([
      'SlideNo (স্লাইড নং)',
      'ImageURL (ডেস্কটপ ব্যানার লিংক)',
      'MobileImageURL (মোবাইল ব্যানার লিংক)',
      'Kicker (ছোট লেখা)',
      'Title (বড় শিরোনাম)',
      'Subtitle (বিস্তারিত লেখা)',
      'ButtonText (বাটনের লেখা)',
      'TargetCategory (কোন ক্যাটাগরি খুলবে)',
      'Active (দেখাবে?)'
    ]);
    banners.appendRow([
      1,'','','Winter Collection · Made from Bangladesh','Wear Your Confidence.',
      'Heavyweight 380 GSM brushed fleece hoodies tailored for modern style.',
      'Shop Winter Collection','Winter Collection','TRUE'
    ]);
    banners.appendRow([
      2,'','','Fast Delivery Across Bangladesh','Inside Bhairab ৳30, Outside ৳130.',
      'Free nationwide delivery on orders over ৳2,500.',
      'Shop All Products','All','TRUE'
    ]);
    banners.getRange('A1:I1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
    banners.setFrozenRows(1);
  }

  // 4. Strong PromoCodes / Discount Tab (ShowOnSite = FALSE keeps codes secret!)
  var promos = ss.getSheetByName('PromoCodes') || ss.insertSheet('PromoCodes');
  if (promos.getLastRow() === 0) {
    promos.appendRow([
      'Code (ডিসকাউন্ট কোড)',
      'Type (ধরন: percent/fixed/freeship)',
      'Value (ছাড়ের মান)',
      'MaxDiscount (সর্বোচ্চ ছাড় টাকা)',
      'MinOrder (সর্বনিম্ন অর্ডার টাকা)',
      'MinQty (সর্বনিম্ন পিস সংখ্যা)',
      'TargetCategory (কোন ক্যাটাগরিতে)',
      'StartDate (শুরু তারিখ)',
      'EndDate (শেষ তারিখ)',
      'Label (অফারের বিবরণ)',
      'ShowOnSite (কার্টে দেখাবে?)',
      'Active (চালু আছে?)'
    ]);
    promos.appendRow(['PRIYO10','percent',10,500,0,1,'All','','','10% off (up to ৳500)','FALSE','TRUE']);
    promos.appendRow(['WINTER200','fixed',200,0,1500,1,'Winter Collection','','','৳200 off Winter orders over ৳1,500','FALSE','TRUE']);
    promos.appendRow(['FREESHIP','freeship',0,0,1200,2,'All','','','Free delivery (2+ items over ৳1,200)','FALSE','TRUE']);
    promos.getRange('A1:L1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
    promos.setFrozenRows(1);
  }

  // 5. Orders Tab
  if (!ss.getSheetByName('Orders')) {
    createOrdersSheet_(ss);
  }

  // 6. Expenses Tab
  var exp = ss.getSheetByName('Expenses') || ss.insertSheet('Expenses');
  if (exp.getLastRow() === 0) {
    exp.appendRow(['Date (তারিখ)','Category (খাত)','Description (বিবরণ)','Amount (টাকা)']);
    exp.appendRow([new Date(),'Facebook Ads','Winter Hoodie Boost (Example)',500]);
    exp.appendRow([new Date(),'Packaging','Poly bags & tags (Example)',350]);
    exp.getRange('A1:D1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
    exp.setFrozenRows(1);
  }

  // 7. Settings Tab
  var settings = ss.getSheetByName('Settings') || ss.insertSheet('Settings');
  if (settings.getLastRow() === 0) {
    settings.appendRow(['Key (সেটিং নাম)','Value (মান)']);
    settings.appendRow(['brandName','PriyoMan']);
    settings.appendRow(['tagline','Wear Your Confidence']);
    settings.appendRow(['whatsapp','8801604340801']);
    settings.appendRow(['phoneDisplay','+880 1604-340801']);
    settings.appendRow(['email','priyomanfashionbrand21@gmail.com']);
    settings.appendRow(['address','Rahim Mansion, Ground Floor, Ideal School Road, Bhairab Bazar, Bangladesh']);
    settings.appendRow(['insideBhairabFee',30]);
    settings.appendRow(['outsideBhairabFee',130]);
    settings.appendRow(['freeShipThreshold',2500]);
    settings.appendRow(['showDiscountBox','TRUE']);
    settings.appendRow(['bkashNumber','01604340801']);
    settings.appendRow(['nagadNumber','01604340801']);
    settings.appendRow(['announcement','Winter Hoodie Drop · Inside Bhairab ৳30 · Outside ৳130 · Free delivery over ৳2,500']);
    settings.appendRow(['tickerItems','PriyoMan Winter Drop | Live Google Sheet Stock | Made from Bangladesh | Cash on Delivery Nationwide | Inside Bhairab ৳30 · Outside ৳130 | Bhairab Bazar Display Center']);
    settings.appendRow(['aboutTitle','Crafted for everyday confidence, straight from Bangladesh.']);
    settings.appendRow(['aboutText','PriyoMan brings together durable heavyweight fleece, enzyme-washed cotton tees, and tailored modern essentials designed for lasting comfort and style.']);
    settings.appendRow(['facebookUrl','']);
    settings.appendRow(['instagramUrl','']);
    settings.appendRow(['tiktokUrl','https://www.tiktok.com/@priyoman.brand']);
    settings.appendRow(['youtubeUrl','']);
    settings.appendRow(['footerText','Wear Your Confidence · Quality everyday essentials crafted in Bangladesh.']);
    settings.appendRow(['copyrightText','© 2026 PriyoMan. All rights reserved.']);
    settings.getRange('A1:B1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
    settings.setFrozenRows(1);
  }

  // 8. Automatic Business Hisab Dashboard Tab
  var dash = ss.getSheetByName('Dashboard') || ss.insertSheet('Dashboard', 0);
  dash.clear();
  dash.getRange('A1:C1').merge().setValue('PRIYOMAN — BUSINESS HISAB & PROFIT DASHBOARD (অটো হিসাব)')
    .setFontWeight('bold').setFontSize(13).setBackground('#141D2B').setFontColor('#FFFFFF');
  dash.getRange('A3:B3').setValues([['Metric (হিসাব)', 'Amount / Count (মোট)']])
    .setFontWeight('bold').setBackground('#F98636').setFontColor('#0E1520');

  dash.getRange('A4:B13').setValues([
    ['Total Orders Received (মোট অর্ডার)', '=COUNTA(Orders!B2:B)'],
    ['Pending Orders (পেন্ডিং অর্ডার)', '=COUNTIF(Orders!C2:C,"Pending")'],
    ['Total Sales Revenue (মোট বিক্রি)', '=SUM(Orders!L2:L)-SUM(Orders!N2:N)'],
    ['Total Product Cost (মোট কেনা খরচ)', '=SUM(Orders!Q2:Q)'],
    ['Gross Profit (মোট লাভ)', '=SUM(Orders!R2:R)'],
    ['Total Business Expenses (ব্যবসার খরচ)', '=SUM(Expenses!D2:D)'],
    ['NET PROFIT (খরচ বাদে আসল লাভ)', '=B8-B9'],
    ['Total Stock Units Left (মোট স্টক পিস)', '=SUM(Inventory!F2:K500)'],
    ['Stock Value (স্টকের কেনা মূল্য)', '=SUMPRODUCT((Inventory!F2:F500+Inventory!G2:G500+Inventory!H2:H500+Inventory!I2:I500+Inventory!J2:J500+Inventory!K2:K500), Inventory!L2:L500)'],
    ['Active Flash Offers (চালু অফার)', '=COUNTIF(Offers!A2:A100,"TRUE")']
  ]);
  dash.getRange('B6:B10').setNumberFormat('#,##0');
  dash.getRange('B12').setNumberFormat('#,##0');
  dash.getRange('A10:B10').setFontWeight('bold').setBackground('#FFF4EC');
  dash.setColumnWidth(1, 310);
  dash.setColumnWidth(2, 160);

  applyEasyDropdowns_();
}
