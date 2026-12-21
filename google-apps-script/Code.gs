/**
 * PriyoMan — Complete Free Business ERP & Storefront Backend (Apps Script)
 * ------------------------------------------------------------------------
 * Tabs auto-created by setupPriyoManSheet():
 *   1. Dashboard   -> Automatic Sales, Cost, Expenses, Net Profit & Stock Value!
 *   2. Inventory   -> Easy 1 row per Color + Size (with live Stock auto-deduction)
 *   3. Banners     -> Superfast Hero Banner slider links & headlines
 *   4. PromoCodes  -> Discount codes (percent, fixed, freeship)
 *   5. Orders      -> Website orders + Buying Cost + Profit calculation
 *   6. Expenses    -> Daily business costs (Ads, Rent, Packaging, Courier)
 *   7. Settings    -> Store contact, WhatsApp, bKash/Nagad, Delivery charges
 *
 * SETUP IN 3 MINUTES (ZERO CODING):
 * 1. Create a new Google Sheet -> Extensions -> Apps Script.
 * 2. Delete default code, paste this whole script, Save.
 * 3. Pick "setupPriyoManSheet" in the top bar -> Run (allow permission once).
 * 4. Deploy -> New deployment -> Web app:
 *      Execute as: Me
 *      Who has access: Anyone
 * 5. Copy the Web App URL -> paste into website "Sheet Setup" OR src/config.ts
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('PriyoMan Business')
    .addItem('Setup / Repair All Tabs', 'setupPriyoManSheet')
    .addToUi();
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

      // Automatically deduct sold quantity from the exact matching SKU in Inventory!
      if (invSheet && o.items && o.items.length > 0) {
        var data = invSheet.getDataRange().getValues();
        var headers = data[0].map(function(h) { return String(h).trim(); });
        var skuCol = headers.indexOf('SKU');
        var nameCol = headers.indexOf('ProductName');
        var colorCol = headers.indexOf('Color');
        var sizeCol = headers.indexOf('Size');
        var stockCol = headers.indexOf('Stock');

        if (stockCol !== -1) {
          o.items.forEach(function(item) {
            for (var r = 1; r < data.length; r++) {
              var skuMatch = skuCol !== -1 && item.sku && String(data[r][skuCol]).trim() === String(item.sku).trim();
              var variantMatch =
                nameCol !== -1 && colorCol !== -1 && sizeCol !== -1 &&
                String(data[r][nameCol]).trim().toLowerCase() === String(item.name || '').trim().toLowerCase() &&
                String(data[r][colorCol]).trim().toLowerCase() === String(item.color || '').trim().toLowerCase() &&
                String(data[r][sizeCol]).trim().toLowerCase() === String(item.size || '').trim().toLowerCase();

              if (skuMatch || variantMatch) {
                var currentStock = Number(data[r][stockCol]) || 0;
                var newStock = Math.max(0, currentStock - Number(item.quantity || 1));
                invSheet.getRange(r + 1, stockCol + 1).setValue(newStock);
                data[r][stockCol] = newStock;
                break;
              }
            }
          });
        }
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
    var k = String(values[r][0] || '').trim();
    if (k) out[k] = values[r][1];
  }
  return out;
}

function createOrdersSheet_(ss) {
  var sheet = ss.insertSheet('Orders');
  sheet.appendRow([
    'Timestamp','OrderID','Status','CustomerName','Phone','Address','City',
    'DeliveryZone','PaymentMethod','TrxID','Items','Subtotal','PromoCode',
    'Discount','DeliveryFee','TotalPayable','ProductCost','NetProfit','Note'
  ]);
  sheet.getRange('A1:S1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
  sheet.setFrozenRows(1);
  return sheet;
}

function setupPriyoManSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Inventory tab (Simple 1 row per Color + Size)
  var inv = ss.getSheetByName('Inventory') || ss.insertSheet('Inventory');
  if (inv.getLastRow() === 0) {
    inv.appendRow([
      'SKU','ProductName','Category','Subcategory','Color','ColorHex','Size',
      'Stock','BuyCost','SellPrice','ComparePrice','ImageURL','Fabric','GSM',
      'Silhouette','Featured','Badge','Active','Description'
    ]);
    inv.appendRow([
      'PM-HD-ESP-M','Signature Fleece Hoodie','Winter Collection','Heavyweight Hoodies',
      'Espresso Brown','#4A2E25','M',5,980,1650,1950,'','100% Cotton Brushed Fleece','380 GSM',
      'hoodie','TRUE','Bestseller','TRUE','Relaxed drop-shoulder silhouette with brushed fleece.'
    ]);
    inv.appendRow([
      'PM-HD-ESP-L','Signature Fleece Hoodie','Winter Collection','Heavyweight Hoodies',
      'Espresso Brown','#4A2E25','L',9,980,1650,1950,'','100% Cotton Brushed Fleece','380 GSM',
      'hoodie','TRUE','Bestseller','TRUE','Relaxed drop-shoulder silhouette with brushed fleece.'
    ]);
    inv.appendRow([
      'PM-HD-ESP-XL','Signature Fleece Hoodie','Winter Collection','Heavyweight Hoodies',
      'Espresso Brown','#4A2E25','XL',0,980,1650,1950,'','100% Cotton Brushed Fleece','380 GSM',
      'hoodie','TRUE','Bestseller','TRUE','Relaxed drop-shoulder silhouette with brushed fleece.'
    ]);
    inv.appendRow([
      'PM-DS-WHT-L','Core Drop Shoulder Tee','T-Shirts','Drop Shoulder',
      'Chalk White','#F1F3F5','L',18,340,690,850,'','100% Combed Single Jersey','220 GSM',
      'dropshoulder','TRUE','','TRUE','Everyday oversized tee with thick 1-inch collar rib.'
    ]);
    inv.getRange('A1:S1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
    inv.setFrozenRows(1);

    var sizeRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['XS','S','M','L','XL','XXL','Free Size'], true).build();
    inv.getRange('G2:G500').setDataValidation(sizeRule);
    var boolRule = SpreadsheetApp.newDataValidation().requireValueInList(['TRUE','FALSE'], true).build();
    inv.getRange('P2:P500').setDataValidation(boolRule);
    inv.getRange('R2:R500').setDataValidation(boolRule);
  }

  // 2. Banners tab (Hero slider links)
  var banners = ss.getSheetByName('Banners') || ss.insertSheet('Banners');
  if (banners.getLastRow() === 0) {
    banners.appendRow([
      'SlideNo','ImageURL','MobileImageURL','Kicker','Title','Subtitle','ButtonText','TargetCategory','Active'
    ]);
    banners.appendRow([
      1,'','','Winter Collection · Made from Bangladesh','Wear Your Confidence.',
      'Heavyweight 380 GSM brushed fleece hoodies tailored for modern style.',
      'Shop Winter Collection','Winter Collection','TRUE'
    ]);
    banners.appendRow([
      2,'','','Everyday Essentials','Boxy Drop Shoulder Tees.',
      '220 GSM combed cotton with crisp ribbed collars.',
      'Explore T-Shirts','T-Shirts','TRUE'
    ]);
    banners.getRange('A1:I1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
    banners.setFrozenRows(1);
  }

  // 3. PromoCodes tab
  var promos = ss.getSheetByName('PromoCodes') || ss.insertSheet('PromoCodes');
  if (promos.getLastRow() === 0) {
    promos.appendRow(['Code','Type','Value','MinOrder','Label','Active']);
    promos.appendRow(['PRIYO10','percent',10,0,'10% off your order','TRUE']);
    promos.appendRow(['WINTER200','fixed',200,1500,'200 BDT off orders over 1,500','TRUE']);
    promos.appendRow(['FREESHIP','freeship',0,1200,'Free delivery over 1,200','TRUE']);
    promos.getRange('A1:F1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
    promos.setFrozenRows(1);
  }

  // 4. Orders tab
  if (!ss.getSheetByName('Orders')) {
    createOrdersSheet_(ss);
  }

  // 5. Expenses tab
  var exp = ss.getSheetByName('Expenses') || ss.insertSheet('Expenses');
  if (exp.getLastRow() === 0) {
    exp.appendRow(['Date','Category','Description','Amount']);
    exp.appendRow([new Date(),'Facebook Ads','Winter Hoodie Boost (Example)',500]);
    exp.appendRow([new Date(),'Packaging','Poly bags & tags (Example)',350]);
    exp.getRange('A1:D1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
    exp.setFrozenRows(1);
  }

  // 6. Settings tab
  var settings = ss.getSheetByName('Settings') || ss.insertSheet('Settings');
  if (settings.getLastRow() === 0) {
    settings.appendRow(['Key','Value']);
    settings.appendRow(['brandName','PriyoMan']);
    settings.appendRow(['tagline','Wear Your Confidence']);
    settings.appendRow(['whatsapp','8801604340801']);
    settings.appendRow(['phoneDisplay','+880 1604-340801']);
    settings.appendRow(['email','priyomanfashionbrand21@gmail.com']);
    settings.appendRow(['address','Rahim Mansion, Ground Floor, Ideal School Road, Bhairab Bazar, Bangladesh']);
    settings.appendRow(['insideBhairabFee',30]);
    settings.appendRow(['outsideBhairabFee',130]);
    settings.appendRow(['freeShipThreshold',2500]);
    settings.appendRow(['bkashNumber','01604340801']);
    settings.appendRow(['nagadNumber','01604340801']);
    settings.appendRow(['announcement','Winter Hoodie Drop · Inside Bhairab ৳30 · Outside ৳130 · Free delivery over ৳2,500']);
    settings.getRange('A1:B1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
    settings.setFrozenRows(1);
  }

  // 7. Automatic Business Hisab Dashboard tab
  var dash = ss.getSheetByName('Dashboard') || ss.insertSheet('Dashboard', 0);
  dash.clear();
  dash.getRange('A1:C1').merge().setValue('PRIYOMAN — BUSINESS HISAB & PROFIT DASHBOARD')
    .setFontWeight('bold').setFontSize(13).setBackground('#141D2B').setFontColor('#FFFFFF');
  dash.getRange('A3:B3').setValues([['Metric', 'Amount / Count']])
    .setFontWeight('bold').setBackground('#F98636').setFontColor('#0E1520');

  dash.getRange('A4:B13').setValues([
    ['Total Orders Received', '=COUNTA(Orders!B2:B)'],
    ['Pending Orders', '=COUNTIF(Orders!C2:C,"Pending")'],
    ['Total Sales Revenue (BDT)', '=SUM(Orders!L2:L)-SUM(Orders!N2:N)'],
    ['Total Product Cost (COGS)', '=SUM(Orders!Q2:Q)'],
    ['Gross Profit (Orders)', '=SUM(Orders!R2:R)'],
    ['Total Business Expenses', '=SUM(Expenses!D2:D)'],
    ['NET PROFIT (After Expenses)', '=B8-B9'],
    ['Total Stock Units Left', '=SUM(Inventory!H2:H)'],
    ['Stock Value (Buy Cost)', '=SUMPRODUCT(Inventory!H2:H, Inventory!I2:I)'],
    ['Low Stock Variants (<= 3)', '=COUNTIFS(Inventory!H2:H,"<=3",Inventory!R2:R,"TRUE")']
  ]);
  dash.getRange('B6:B10').setNumberFormat('#,##0');
  dash.getRange('B12').setNumberFormat('#,##0');
  dash.getRange('A10:B10').setFontWeight('bold').setBackground('#FFF4EC');
  dash.setColumnWidth(1, 260);
  dash.setColumnWidth(2, 160);
}
`;
