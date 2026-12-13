(function (global) {
  'use strict';

  var Planner = global.Planner || {};

  function pad2(n) {
    return (n < 10 ? '0' : '') + String(n);
  }

  function iso(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function splitIso(s) {
    var parts = String(s || '').split('-');
    return {
      y: Number(parts[0]) || 1970,
      m: Number(parts[1]) || 1,
      d: Number(parts[2]) || 1
    };
  }

  function parseDate(s) {
    var p = splitIso(s);
    return new Date(p.y, p.m - 1, p.d, 12, 0, 0, 0);
  }

  function shiftDate(s, deltaDays) {
    var d = parseDate(s);
    d.setDate(d.getDate() + deltaDays);
    return iso(d);
  }

  function fmtDate(s, opts) {
    var options = opts || {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    };
    return parseDate(s).toLocaleDateString('id-ID', options);
  }

  var SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  function shiftMonth(ym, deltaMonths) {
    var parts = String(ym || '').split('-');
    var y = Number(parts[0]) || 1970;
    var m = Number(parts[1]) || 1;
    var d = new Date(y, m - 1 + deltaMonths, 1, 12, 0, 0, 0);
    return iso(d).slice(0, 7);
  }

  function fmtMonthLong(ym) {
    return fmtDate(String(ym) + '-01', { month: 'long', year: 'numeric' });
  }

  function fmtMonthShort(ym) {
    var parts = String(ym || '').split('-');
    var y = parts[0] || '';
    var m = Number(parts[1]) || 1;
    var label = SHORT_MONTHS[m - 1] || '';
    return label + ' ' + y;
  }

  /* 17 Agustus 1945 = Jumat Legi (memakai Date.UTC agar konsisten di semua Safari/timezone) */
  function pasaran(s) {
    var list = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon'];
    var p = splitIso(s);
    var targetUtc = Date.UTC(p.y, p.m - 1, p.d);
    var baseUtc = Date.UTC(1945, 7, 17);
    var diffDays = Math.round((targetUtc - baseUtc) / 86400000);
    var idx = ((diffDays % 5) + 5) % 5;
    return list[idx];
  }

  function uid() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }

  function normalizeTime24(t) {
    if (!t) return '';
    var raw = String(t).trim().toUpperCase();
    var m12 = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
    if (m12) {
      var h12 = Number(m12[1]);
      var min12 = Number(m12[2]);
      var per = m12[3];
      if (h12 >= 1 && h12 <= 12 && min12 >= 0 && min12 <= 59) {
        var h24 = h12 % 12;
        if (per === 'PM') h24 += 12;
        return pad2(h24) + ':' + pad2(min12);
      }
    }
    var m24 = raw.match(/^(\d{1,2}):(\d{2})$/);
    if (m24) {
      var h = Number(m24[1]);
      var min = Number(m24[2]);
      if (h >= 0 && h <= 23 && min >= 0 && min <= 59) {
        return pad2(h) + ':' + pad2(min);
      }
    }
    return '';
  }

  function formatTime12(t) {
    var t24 = normalizeTime24(t);
    if (!t24) return '';
    var parts = t24.split(':');
    var h24 = Number(parts[0]);
    var min = Number(parts[1]);
    var period = h24 >= 12 ? 'PM' : 'AM';
    var h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    return pad2(h12) + ':' + pad2(min) + ' ' + period;
  }

  function splitTime12(t) {
    var t24 = normalizeTime24(t);
    if (!t24) {
      return { hour: '', minute: '00', period: 'AM' };
    }
    var parts = t24.split(':');
    var h24 = Number(parts[0]);
    var min = Number(parts[1]);
    var period = h24 >= 12 ? 'PM' : 'AM';
    var h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    return {
      hour: pad2(h12),
      minute: pad2(min),
      period: period
    };
  }

  function joinTime24(hour12, minute, period) {
    if (!hour12) return '';
    var h = Number(hour12);
    var m = Number(minute);
    if (!(h >= 1 && h <= 12)) return '';
    if (!(m >= 0 && m <= 59)) m = 0;
    var h24 = h % 12;
    if (period === 'PM') h24 += 12;
    return pad2(h24) + ':' + pad2(m);
  }

  function byTime(a, b) {
    var ta = (a && a.time) ? (normalizeTime24(a.time) || '99:99') : '99:99';
    var tb = (b && b.time) ? (normalizeTime24(b.time) || '99:99') : '99:99';
    return ta.localeCompare(tb);
  }

  function emptyState() {
    return {
      weekly: [],
      monthly: [],
      special: [],
      daily: [],
      goal: [],
      status: {}
    };
  }

  /* Konversi row DB Supabase -> objek UI */
  function rowToItem(row) {
    var item = {
      id: row.id,
      kind: row.kind,
      name: row.name,
      cat: row.cat,
      time: row.time || ''
    };
    if (row.kind === 'weekly') {
      item.day = Number(row.day_of_week);
    } else if (row.kind === 'monthly') {
      item.date = Number(row.day_of_month);
    } else if (row.kind === 'special') {
      item.date = row.target_date;
    } else if (row.kind === 'daily') {
      item.date = row.target_date;
      if (row.done_on) {
        item.doneOn = row.done_on;
      }
    } else if (row.kind === 'goal') {
      item.month = row.target_date;
      if (row.done_on) {
        item.doneMonth = row.done_on;
      }
    }
    return item;
  }

  /* Konversi objek UI -> row DB Supabase */
  function itemToRow(kind, item) {
    var targetDate = null;
    if (kind === 'daily' || kind === 'special') {
      targetDate = String(item.date);
    } else if (kind === 'goal') {
      targetDate = String(item.month);
    }

    var doneOn = null;
    if (kind === 'daily' && item.doneOn) {
      doneOn = String(item.doneOn);
    } else if (kind === 'goal' && item.doneMonth) {
      doneOn = String(item.doneMonth);
    }

    return {
      id: item.id,
      kind: kind,
      name: item.name,
      cat: item.cat,
      time: item.time || '',
      day_of_week: kind === 'weekly' ? Number(item.day) : null,
      day_of_month: kind === 'monthly' ? Number(item.date) : null,
      target_date: targetDate,
      done_on: doneOn
    };
  }

  /* Data contoh awal (ID deterministik agar aman bila dipicu ulang) */
  function buildSeedPayload() {
    var today = iso(new Date());
    var weeklyRaw = {
      1: 'Yoga|Puput;IELTS|Puput|10:00;Adam les|Adam|19:00;Vit. D3 + Ever E|Puput',
      2: 'Yasin|Puput;Hanum les|Hanum|08:00;IELTS|Puput|10:00;Double Cleansing & Tretinoin|Puput',
      3: 'Ratib|Puput;IELTS|Puput|10:00;France|Puput|18:00',
      4: 'Gaji Mingguan Bibi|Rumah;Tiket Kereta|Puput;Double Cleansing & Tretinoin|Puput',
      5: 'Full Ngajar Pagi-Malam|Puput|08:00;Kahfi|Puput',
      6: 'Hanum NSC|Hanum|11:00;Konten Butik & Review|Puput;Double Cleansing & Tretinoin|Puput',
      0: 'Bimbingan Skripsi/PKL/Karil|Puput;Feedback UT|Puput;Ganti sprei & mukena|Rumah'
    };

    var items = [];
    Object.keys(weeklyRaw).forEach(function (dayStr) {
      var entries = weeklyRaw[dayStr].split(';');
      entries.forEach(function (entry, idx) {
        var parts = entry.split('|');
        items.push({
          id: 'seed-w-' + dayStr + '-' + idx,
          kind: 'weekly',
          name: parts[0],
          cat: parts[1],
          time: parts[2] || '',
          day_of_week: Number(dayStr),
          day_of_month: null,
          target_date: null,
          done_on: null
        });
      });
    });

    items.push(
      {
        id: 'seed-m-0',
        kind: 'monthly',
        name: 'Bayar Tagihan Bulanan & PDAM',
        cat: 'Rumah',
        time: '',
        day_of_week: null,
        day_of_month: 1,
        target_date: null,
        done_on: null
      },
      {
        id: 'seed-m-1',
        kind: 'monthly',
        name: 'Cek stok kain butik',
        cat: 'Puput',
        time: '',
        day_of_week: null,
        day_of_month: 15,
        target_date: null,
        done_on: null
      },
      {
        id: 'seed-s-0',
        kind: 'special',
        name: 'Pesan pijat',
        cat: 'Puput',
        time: '',
        day_of_week: null,
        day_of_month: null,
        target_date: shiftDate(today, 2),
        done_on: null
      },
      {
        id: 'seed-s-1',
        kind: 'special',
        name: 'Kondangan Ida',
        cat: 'Puput',
        time: '',
        day_of_week: null,
        day_of_month: null,
        target_date: shiftDate(today, 6),
        done_on: null
      },
      {
        id: 'seed-d-0',
        kind: 'daily',
        name: 'Balas chat klien kebaya',
        cat: 'Puput',
        time: '',
        day_of_week: null,
        day_of_month: null,
        target_date: shiftDate(today, -1),
        done_on: null
      },
      {
        id: 'seed-d-1',
        kind: 'daily',
        name: 'Beli galon air',
        cat: 'Rumah',
        time: '',
        day_of_week: null,
        day_of_month: null,
        target_date: today,
        done_on: null
      },
      {
        id: 'seed-d-2',
        kind: 'daily',
        name: 'Servis motor',
        cat: 'Mas Sandhi',
        time: '',
        day_of_week: null,
        day_of_month: null,
        target_date: today,
        done_on: null
      }
    );

    return { items: items, statuses: [] };
  }

  function readLegacyLocalData(storageKey) {
    try {
      var raw = global.localStorage ? global.localStorage.getItem(storageKey) : null;
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;

      var items = [];
      var kinds = ['weekly', 'monthly', 'special', 'daily'];
      kinds.forEach(function (k) {
        var arr = Array.isArray(parsed[k]) ? parsed[k] : [];
        arr.forEach(function (x) {
          if (x && x.id && x.name) {
            items.push(itemToRow(k, x));
          }
        });
      });

      var itemIdSet = {};
      items.forEach(function (it) {
        itemIdSet[it.id] = true;
      });

      var statuses = [];
      if (parsed.status && typeof parsed.status === 'object') {
        Object.keys(parsed.status).forEach(function (key) {
          var val = parsed.status[key];
          if (val !== 'done' && val !== 'skip') return;
          var sep = key.indexOf('|');
          if (sep === -1) return;
          var targetDate = key.slice(0, sep);
          var itemId = key.slice(sep + 1);
          if (!itemIdSet[itemId]) return;
          statuses.push({
            status_key: key,
            item_id: itemId,
            target_date: targetDate,
            state: val
          });
        });
      }

      if (!items.length) return null;
      return { items: items, statuses: statuses };
    } catch (e) {
      return null;
    }
  }

  Planner.utils = {
    pad2: pad2,
    iso: iso,
    parseDate: parseDate,
    shiftDate: shiftDate,
    fmtDate: fmtDate,
    shiftMonth: shiftMonth,
    fmtMonthLong: fmtMonthLong,
    fmtMonthShort: fmtMonthShort,
    pasaran: pasaran,
    uid: uid,
    normalizeTime24: normalizeTime24,
    formatTime12: formatTime12,
    splitTime12: splitTime12,
    joinTime24: joinTime24,
    byTime: byTime,
    emptyState: emptyState,
    rowToItem: rowToItem,
    itemToRow: itemToRow,
    buildSeedPayload: buildSeedPayload,
    readLegacyLocalData: readLegacyLocalData
  };

  global.Planner = Planner;
})(window);
