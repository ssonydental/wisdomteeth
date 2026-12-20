/**
 * Soft Food Catch leaderboard for wisdomteeth.ssonydental.com
 *
 * Keeps the arcade Top 10 in a Google Sheet. Stores only 1 to 3 letters of
 * initials, a score and a timestamp. Nothing else about the player.
 *
 * Setup (one time):
 * 1. Create a new Google Sheet, e.g. "Soft Food Catch Scores".
 * 2. Extensions > Apps Script (or a standalone project at script.new with SHEET_ID set).
 *    Replace the code with this file. Save.
 * 3. Deploy > New deployment > type "Web app".
 *    Execute as: Me. Who has access: Anyone. Deploy, and authorize.
 * 4. Copy the web app URL (ends in /exec) into LB_URL in index.html.
 *
 * To remove a bad entry, delete its row in the "Scores" tab.
 */

var SHEET_ID = '179G0G8pLTuJv8GIlBOtdxrK7Y8F1vIRMSBFR_1BT9no'; // the "Soft Food Catch Scores" Google Sheet
var SHEET = 'Scores';
var MAX_SCORE = 20000;          // well above any realistic run
var MAX_ROWS = 300;             // the sheet trims itself to the best rows
var MAX_POSTS_PER_MIN = 30;     // simple flood guard across all players
var BLOCK = ['ASS','FUK','FUC','FCK','FKU','SHT','CUM','DIK','DIC','COK','KKK','NIG','NGR','FAG','SEX','TIT','XXX','WTF','BCH','VAG','PNS','JIZ','KYS','HOE','NAZ','SUK','SUX','DMN','PIS','POO','PEE','FML'];

function sheet_() {
  var ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    sh.appendRow(['Initials', 'Score', 'Time']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function rows_() {
  var sh = sheet_();
  var n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, 3).getValues()
    .filter(function (r) { return /^[A-Z]{1,3}$/.test(r[0]) && typeof r[1] === 'number' && r[1] > 0; })
    .sort(function (a, b) { return b[1] - a[1] || a[2] - b[2]; });
}

function top_() {
  return rows_().slice(0, 10).map(function (r) { return { i: r[0], s: r[1], t: r[2] }; });
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return out_({ ok: true, top: top_() });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return out_({ ok: false, top: top_() });
  try {
    var cache = CacheService.getScriptCache();
    var key = 'posts-' + Math.floor(Date.now() / 60000);
    var count = Number(cache.get(key) || 0);
    if (count >= MAX_POSTS_PER_MIN) return out_({ ok: false, top: top_() });
    cache.put(key, String(count + 1), 120);

    var d = {};
    try { d = JSON.parse(e.postData.contents); } catch (err) {}
    var ini = String(d.i || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    var s = Math.floor(Number(d.s));
    if (!ini || BLOCK.indexOf(ini) > -1 || !(s > 0 && s <= MAX_SCORE && s % 10 === 0)) {
      return out_({ ok: false, top: top_() });
    }

    var sh = sheet_();
    sh.appendRow([ini, s, Date.now()]);

    if (sh.getLastRow() - 1 > MAX_ROWS) {
      var keep = rows_().slice(0, MAX_ROWS);
      sh.getRange(2, 1, sh.getLastRow() - 1, 3).clearContent();
      sh.getRange(2, 1, keep.length, 3).setValues(keep);
    }
    return out_({ ok: true, top: top_() });
  } finally {
    lock.releaseLock();
  }
}
