(function (global) {
  'use strict';

  var Planner = global.Planner || {};
  var cfg = Planner.CONFIG;
  var utils = Planner.utils;

  var client = null;

  function getClient() {
    if (client) return client;
    if (!global.supabase || typeof global.supabase.createClient !== 'function') {
      throw new Error('Library Supabase gagal dimuat. Periksa koneksi internet Anda.');
    }
    client = global.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });
    return client;
  }

  function formatError(err) {
    if (!err) return 'Terjadi kesalahan koneksi database.';
    var msg = err.message || String(err);
    if (msg.indexOf('Could not find the table') !== -1 || msg.indexOf('does not exist') !== -1 || err.code === '42P01' || err.code === 'PGRST205') {
      return 'Tabel Supabase belum dibuat. Jalankan query SQL dari supabase/schema.sql di SQL Editor Supabase terlebih dahulu.';
    }
    if (err.code === '23514' || msg.indexOf('planner_items_kind_check') !== -1) {
      return 'Constraint tabel Supabase belum mendukung Target Bulanan. Jalankan query SQL dari supabase/migration_monthly_goals.sql di SQL Editor Supabase.';
    }
    if (err.code === '42501' || msg.indexOf('row-level security') !== -1 || msg.indexOf('permission denied') !== -1) {
      return 'Izin akses tabel ditolak (RLS). Pastikan policy pada supabase/schema.sql sudah dijalankan.';
    }
    return msg;
  }

  function fetchAll() {
    var sb = getClient();
    return Promise.all([
      sb.from('planner_items').select('*').order('created_at', { ascending: true }),
      sb.from('planner_status').select('*')
    ]).then(function (results) {
      var itemsRes = results[0];
      var statusRes = results[1];
      if (itemsRes.error) throw new Error(formatError(itemsRes.error));
      if (statusRes.error) throw new Error(formatError(statusRes.error));

      var state = utils.emptyState();
      var rows = itemsRes.data || [];
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var uiItem = utils.rowToItem(row);
        if (row.kind === 'weekly') state.weekly.push(uiItem);
        else if (row.kind === 'monthly') state.monthly.push(uiItem);
        else if (row.kind === 'special') state.special.push(uiItem);
        else if (row.kind === 'daily') state.daily.push(uiItem);
        else if (row.kind === 'goal') state.goal.push(uiItem);
      }

      var statusRows = statusRes.data || [];
      for (var j = 0; j < statusRows.length; j++) {
        var st = statusRows[j];
        state.status[st.status_key] = st.state;
      }

      return state;
    });
  }

  function upsertItem(kind, item) {
    var sb = getClient();
    var row = utils.itemToRow(kind, item);
    return sb
      .from('planner_items')
      .upsert(row, { onConflict: 'id' })
      .then(function (res) {
        if (res.error) throw new Error(formatError(res.error));
        return true;
      });
  }

  function deleteItem(id) {
    var sb = getClient();
    return sb
      .from('planner_items')
      .delete()
      .eq('id', id)
      .then(function (res) {
        if (res.error) throw new Error(formatError(res.error));
        return true;
      });
  }

  function setStatus(statusKey, targetDate, itemId, value) {
    var sb = getClient();
    if (value === 'done' || value === 'skip') {
      return sb
        .from('planner_status')
        .upsert(
          {
            status_key: statusKey,
            item_id: itemId,
            target_date: targetDate,
            state: value
          },
          { onConflict: 'status_key' }
        )
        .then(function (res) {
          if (res.error) throw new Error(formatError(res.error));
          return true;
        });
    }

    return sb
      .from('planner_status')
      .delete()
      .eq('status_key', statusKey)
      .then(function (res) {
        if (res.error) throw new Error(formatError(res.error));
        return true;
      });
  }

  function importBatch(payload) {
    var sb = getClient();
    var items = (payload && payload.items) ? payload.items : [];
    var statuses = (payload && payload.statuses) ? payload.statuses : [];

    var step1 = items.length
      ? sb.from('planner_items').upsert(items, { onConflict: 'id', ignoreDuplicates: true })
      : Promise.resolve({ error: null });

    return step1.then(function (res1) {
      if (res1.error) throw new Error(formatError(res1.error));
      if (!statuses.length) return { error: null };
      return sb.from('planner_status').upsert(statuses, { onConflict: 'status_key', ignoreDuplicates: true });
    }).then(function (res2) {
      if (res2.error) throw new Error(formatError(res2.error));
      return true;
    });
  }

  function subscribeRealtime(callbacks) {
    var sb = getClient();
    var channelName = 'planner-realtime-' + Date.now();
    var channel = sb
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'planner_items' },
        function (payload) {
          if (callbacks && typeof callbacks.onItemChange === 'function') {
            callbacks.onItemChange(payload);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'planner_status' },
        function (payload) {
          if (callbacks && typeof callbacks.onStatusChange === 'function') {
            callbacks.onStatusChange(payload);
          }
        }
      )
      .subscribe(function (status) {
        if (callbacks && typeof callbacks.onStatus === 'function') {
          callbacks.onStatus(status);
        }
      });

    return function unsubscribe() {
      try {
        sb.removeChannel(channel);
      } catch (e) {
        // Abaikan error saat membersihkan channel
      }
    };
  }

  Planner.sync = {
    fetchAll: fetchAll,
    upsertItem: upsertItem,
    deleteItem: deleteItem,
    setStatus: setStatus,
    importBatch: importBatch,
    subscribeRealtime: subscribeRealtime
  };

  global.Planner = Planner;
})(window);
