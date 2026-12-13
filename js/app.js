(function (global) {
  'use strict';

  var React = global.React;
  var ReactDOM = global.ReactDOM;
  var h = global.htm.bind(React.createElement);

  var useState = React.useState;
  var useEffect = React.useEffect;
  var useRef = React.useRef;
  var useCallback = React.useCallback;

  var Planner = global.Planner;
  var CAT = Planner.CAT;
  var CAT_ORDER = Planner.CAT_ORDER || Object.keys(CAT);
  var DAYS = Planner.DAYS;
  var DAY_ORDER = Planner.DAY_ORDER;
  var NETON_PRESETS = Planner.NETON_PRESETS;
  var CONFIG = Planner.CONFIG;
  var utils = Planner.utils;
  var sync = Planner.sync;

  function Dot(props) {
    var color = CAT[props.c] || '#86a886';
    return h`<span className="cat-dot" style=${{ background: color }} />`;
  }

  function Badge(props) {
    return h`<span className="cat-badge"><${Dot} c=${props.c} />${props.c}</span>`;
  }

  function Del(props) {
    var pair = useState(false);
    var ask = pair[0];
    var setAsk = pair[1];

    useEffect(function () {
      if (!ask) return;
      var timer = setTimeout(function () {
        setAsk(false);
      }, 3500);
      return function () {
        clearTimeout(timer);
      };
    }, [ask]);

    function handleClick() {
      if (ask) {
        setAsk(false);
        props.onYes();
      } else {
        setAsk(true);
      }
    }

    return h`<button type="button" className="btn-mute" onBlur=${function () { setAsk(false); }} onClick=${handleClick}>${ask ? 'Yakin?' : (props.label || 'Hapus')}</button>`;
  }

  var HOUR_OPTIONS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
  var MINUTE_OPTIONS = [];
  for (var mi = 0; mi < 60; mi++) {
    MINUTE_OPTIONS.push(utils.pad2(mi));
  }

  function Form(props) {
    var init = props.init || {};
    var kind = props.kind;

    function makeBlank() {
      var tp = utils.splitTime12(init.time || '');
      return {
        id: init.id || '',
        name: init.name || '',
        cat: init.cat || 'Puput',
        hour: tp.hour,
        minute: tp.minute,
        period: tp.period,
        day: typeof init.day === 'number' ? init.day : 1,
        date: init.date !== undefined ? init.date : 1,
        doneOn: init.doneOn || ''
      };
    }

    var pair = useState(makeBlank);
    var f = pair[0];
    var setF = pair[1];

    function up(key) {
      return function (e) {
        var next = {};
        Object.keys(f).forEach(function (k) {
          next[k] = f[k];
        });
        next[key] = e.target.value;
        setF(next);
      };
    }

    function submit(e) {
      e.preventDefault();
      var trimmed = String(f.name || '').trim();
      if (!trimmed) return;

      var payload = {
        name: trimmed,
        cat: f.cat,
        time: utils.joinTime24(f.hour, f.minute, f.period)
      };
      if (f.id) payload.id = f.id;
      if (f.doneOn) payload.doneOn = f.doneOn;

      if (kind === 'week') {
        payload.day = Number(f.day);
      } else if (kind === 'month') {
        var parsedDate = Number(f.date) || 1;
        payload.date = Math.min(31, Math.max(1, parsedDate));
      } else if (init.date && typeof init.date === 'string') {
        payload.date = init.date;
      }

      props.onSave(payload);
      setF(makeBlank());
    }

    var catKeys = CAT_ORDER;

    return h`<form onSubmit=${submit} className="task-form">
      <input type="text" className="input-full" placeholder="Nama tugas / agenda" aria-label="Nama" value=${f.name} onChange=${up('name')} />
      <select aria-label="Kategori" className="input-flex" value=${f.cat} onChange=${up('cat')}>
        ${catKeys.map(function (c) { return h`<option key=${c} value=${c}>${c}</option>`; })}
      </select>
      <div className="time-picker-group" role="group" aria-label="Jam (format 12 jam, opsional)">
        <select aria-label="Jam" className="time-hour" value=${f.hour} onChange=${up('hour')}>
          <option value="">Jam bebas</option>
          ${HOUR_OPTIONS.map(function (hr) { return h`<option key=${hr} value=${hr}>${hr}</option>`; })}
        </select>
        <select aria-label="Menit" className="time-min" value=${f.minute} disabled=${!f.hour} onChange=${up('minute')}>
          ${MINUTE_OPTIONS.map(function (mn) { return h`<option key=${mn} value=${mn}>${mn}</option>`; })}
        </select>
        <select aria-label="AM atau PM" className="time-period" value=${f.period} disabled=${!f.hour} onChange=${up('period')}>
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
      </div>
      ${kind === 'week' && h`<select aria-label="Hari" value=${f.day} onChange=${up('day')}>
        ${DAY_ORDER.map(function (d) { return h`<option key=${d} value=${d}>${DAYS[d]}</option>`; })}
      </select>`}
      ${kind === 'month' && h`<label className="label-inline">Tgl <input type="number" min="1" max="31" className="input-date-num" value=${f.date} onChange=${up('date')} /></label>`}
      <button type="submit" className="btn-primary">${init && init.id ? 'Simpan' : 'Tambah'}</button>
      ${props.onCancel && h`<button type="button" className="btn" onClick=${props.onCancel}>Batal</button>`}
    </form>`;
  }

  function Row(props) {
    var it = props.it;
    var pair = useState(false);
    var edit = pair[0];
    var setEdit = pair[1];

    if (edit) {
      return h`<li><${Form} init=${it} kind=${props.kind} onCancel=${function () { setEdit(false); }} onSave=${function (v) { props.save(v); setEdit(false); }} /></li>`;
    }

    return h`<li className="task-row">
      <${Dot} c=${it.cat} />
      <div className="task-body">
        <div>${props.prefix || ''}${it.name}</div>
        <div className="text-xs mute-text">${it.cat}, ${it.time ? utils.formatTime12(it.time) : 'jam bebas'}</div>
      </div>
      <button type="button" className="btn-edit" onClick=${function () { setEdit(true); }}>Edit</button>
      <${Del} onYes=${props.remove} />
    </li>`;
  }

  function GoalForm(props) {
    var init = props.init || {};

    function makeBlank() {
      return {
        id: init.id || '',
        name: init.name || '',
        cat: init.cat || 'Puput',
        month: init.month || '',
        doneMonth: init.doneMonth || ''
      };
    }

    var pair = useState(makeBlank);
    var f = pair[0];
    var setF = pair[1];

    function up(key) {
      return function (e) {
        var next = {};
        Object.keys(f).forEach(function (k) {
          next[k] = f[k];
        });
        next[key] = e.target.value;
        setF(next);
      };
    }

    function submit(e) {
      e.preventDefault();
      var trimmed = String(f.name || '').trim();
      if (!trimmed) return;

      var payload = {
        name: trimmed,
        cat: f.cat,
        time: ''
      };
      if (f.id) payload.id = f.id;
      if (f.month) payload.month = f.month;
      if (f.doneMonth) payload.doneMonth = f.doneMonth;

      props.onSave(payload);
      setF(makeBlank());
    }

    var catKeys = CAT_ORDER;

    return h`<form onSubmit=${submit} className="task-form">
      <input type="text" className="input-full" placeholder="Nama target / to-do bulanan" aria-label="Nama target bulanan" value=${f.name} onChange=${up('name')} />
      <select aria-label="Kategori target" className="input-flex" value=${f.cat} onChange=${up('cat')}>
        ${catKeys.map(function (c) { return h`<option key=${c} value=${c}>${c}</option>`; })}
      </select>
      <button type="submit" className="btn-primary">${init && init.id ? 'Simpan' : 'Tambah'}</button>
      ${props.onCancel && h`<button type="button" className="btn" onClick=${props.onCancel}>Batal</button>`}
    </form>`;
  }

  function Card(props) {
    return h`<section className="card">
      <h2 className="card-title">${props.title}</h2>
      ${props.children}
    </section>`;
  }

  function Empty(props) {
    return h`<p className="empty-text">${props.t}</p>`;
  }

  function SyncBadge(props) {
    var state = props.state;
    var dotClass = 'sync-dot ';
    var label = 'Menghubungkan...';
    if (state === 'ready') {
      dotClass += 'ok';
      label = 'Tersinkron';
    } else if (state === 'error') {
      dotClass += 'err';
      label = 'Offline / Error';
    } else {
      dotClass += 'busy';
      label = state === 'saving' ? 'Menyimpan...' : 'Menghubungkan...';
    }

    return h`<button type="button" className="sync-pill" onClick=${props.onRefresh} title="Ketuk untuk muat ulang data dari Supabase">
      <span className=${dotClass} />
      <span>${label}</span>
    </button>`;
  }

  function mergeItemIntoState(prev, row) {
    var item = utils.rowToItem(row);
    var kinds = ['weekly', 'monthly', 'special', 'daily', 'goal'];
    var next = {
      weekly: prev.weekly,
      monthly: prev.monthly,
      special: prev.special,
      daily: prev.daily,
      goal: prev.goal,
      status: prev.status
    };

    kinds.forEach(function (k) {
      var list = prev[k].filter(function (x) { return x.id !== item.id; });
      if (row.kind === k) {
        list.push(item);
      }
      next[k] = list;
    });

    return next;
  }

  function removeItemFromState(prev, id) {
    var nextStatus = {};
    var suffix = '|' + id;
    Object.keys(prev.status).forEach(function (k) {
      if (k.slice(-suffix.length) !== suffix) {
        nextStatus[k] = prev.status[k];
      }
    });

    return {
      weekly: prev.weekly.filter(function (x) { return x.id !== id; }),
      monthly: prev.monthly.filter(function (x) { return x.id !== id; }),
      special: prev.special.filter(function (x) { return x.id !== id; }),
      daily: prev.daily.filter(function (x) { return x.id !== id; }),
      goal: prev.goal.filter(function (x) { return x.id !== id; }),
      status: nextStatus
    };
  }

  function App() {
    var dataPair = useState(utils.emptyState);
    var data = dataPair[0];
    var setData = dataPair[1];

    var tabPair = useState('Daily');
    var tab = tabPair[0];
    var setTab = tabPair[1];

    var todayPair = useState(function () { return utils.iso(new Date()); });
    var today = todayPair[0];
    var setToday = todayPair[1];

    var datePair = useState(today);
    var date = datePair[0];
    var setDate = datePair[1];

    var monthPair = useState(function () { return today.slice(0, 7); });
    var month = monthPair[0];
    var setMonth = monthPair[1];

    var pickPair = useState(today);
    var pick = pickPair[0];
    var setPick = pickPair[1];

    var syncPair = useState('loading');
    var syncState = syncPair[0];
    var setSyncState = syncPair[1];

    var errPair = useState('');
    var errMsg = errPair[0];
    var setErrMsg = errPair[1];

    var loadedPair = useState(false);
    var hasLoaded = loadedPair[0];
    var setHasLoaded = loadedPair[1];

    var editDailyPair = useState(null);
    var editDailyId = editDailyPair[0];
    var setEditDailyId = editDailyPair[1];

    var goalMonthPair = useState(function () { return today.slice(0, 7); });
    var goalMonth = goalMonthPair[0];
    var setGoalMonth = goalMonthPair[1];

    var editGoalPair = useState(null);
    var editGoalId = editGoalPair[0];
    var setEditGoalId = editGoalPair[1];

    var goalPanelPair = useState(true);
    var goalPanelOpen = goalPanelPair[0];
    var setGoalPanelOpen = goalPanelPair[1];

    var legacyPayloadRef = useRef(utils.readLegacyLocalData(CONFIG.legacyLocalStorageKey));

    var refreshFromServer = useCallback(function (silent) {
      if (!silent) setSyncState('loading');
      return sync.fetchAll().then(function (remote) {
        setData(remote);
        setHasLoaded(true);
        setErrMsg('');
        setSyncState('ready');
      }).catch(function (err) {
        setErrMsg(err && err.message ? err.message : String(err));
        setSyncState('error');
      });
    }, []);

    /* Muat awal + subscribe Realtime Supabase */
    useEffect(function () {
      refreshFromServer(false);

      var unsubscribe = function () {};
      try {
        unsubscribe = sync.subscribeRealtime({
          onItemChange: function (payload) {
            if (payload.eventType === 'DELETE') {
              if (payload.old && payload.old.id) {
                setData(function (prev) { return removeItemFromState(prev, payload.old.id); });
              } else {
                refreshFromServer(true);
              }
              return;
            }
            if (payload.new && payload.new.id) {
              setData(function (prev) { return mergeItemIntoState(prev, payload.new); });
            }
          },
          onStatusChange: function (payload) {
            if (payload.eventType === 'DELETE') {
              if (payload.old && payload.old.status_key) {
                setData(function (prev) {
                  var nextStatus = {};
                  Object.keys(prev.status).forEach(function (k) {
                    if (k !== payload.old.status_key) nextStatus[k] = prev.status[k];
                  });
                  return {
                    weekly: prev.weekly,
                    monthly: prev.monthly,
                    special: prev.special,
                    daily: prev.daily,
                    status: nextStatus
                  };
                });
              } else {
                refreshFromServer(true);
              }
              return;
            }
            if (payload.new && payload.new.status_key) {
              setData(function (prev) {
                var nextStatus = {};
                Object.keys(prev.status).forEach(function (k) {
                  nextStatus[k] = prev.status[k];
                });
                nextStatus[payload.new.status_key] = payload.new.state;
                return {
                  weekly: prev.weekly,
                  monthly: prev.monthly,
                  special: prev.special,
                  daily: prev.daily,
                  goal: prev.goal,
                  status: nextStatus
                };
              });
            }
          },
          onStatus: function (status) {
            if (status === 'SUBSCRIBED') {
              setSyncState(function (cur) { return cur === 'error' ? 'error' : 'ready'; });
            }
          }
        });
      } catch (e) {
        setErrMsg(e && e.message ? e.message : String(e));
        setSyncState('error');
      }

      return function () {
        unsubscribe();
      };
    }, [refreshFromServer]);

    /* Refresh otomatis saat ganti hari, Safari dibuka kembali dari background (iOS), atau koneksi online lagi */
    useEffect(function () {
      var dayTimer = setInterval(function () {
        var nowIso = utils.iso(new Date());
        setToday(function (prev) { return prev === nowIso ? prev : nowIso; });
      }, 30000);

      function handleWake() {
        if (!document.visibilityState || document.visibilityState === 'visible') {
          var nowIso = utils.iso(new Date());
          setToday(nowIso);
          refreshFromServer(true);
        }
      }

      document.addEventListener('visibilitychange', handleWake);
      global.addEventListener('online', handleWake);

      return function () {
        clearInterval(dayTimer);
        document.removeEventListener('visibilitychange', handleWake);
        global.removeEventListener('online', handleWake);
      };
    }, [refreshFromServer]);

    function runPersist(promise) {
      setSyncState('saving');
      promise.then(function () {
        setErrMsg('');
        setSyncState('ready');
      }).catch(function (err) {
        setErrMsg(err && err.message ? err.message : String(err));
        setSyncState('error');
        refreshFromServer(true);
      });
    }

    function add(kind, val) {
      var newItem = {};
      Object.keys(val).forEach(function (k) { newItem[k] = val[k]; });
      newItem.id = utils.uid();

      setData(function (prev) {
        var next = {
          weekly: prev.weekly,
          monthly: prev.monthly,
          special: prev.special,
          daily: prev.daily,
          goal: prev.goal,
          status: prev.status
        };
        next[kind] = prev[kind].concat([newItem]);
        return next;
      });

      runPersist(sync.upsertItem(kind, newItem));
    }

    function save(kind, val) {
      setData(function (prev) {
        var next = {
          weekly: prev.weekly,
          monthly: prev.monthly,
          special: prev.special,
          daily: prev.daily,
          goal: prev.goal,
          status: prev.status
        };
        next[kind] = prev[kind].map(function (x) { return x.id === val.id ? val : x; });
        return next;
      });

      runPersist(sync.upsertItem(kind, val));
    }

    function remove(kind, id) {
      setData(function (prev) {
        return removeItemFromState(prev, id);
      });

      runPersist(sync.deleteItem(id));
    }

    function mark(statusKey, targetDate, itemId, val) {
      setData(function (prev) {
        var nextStatus = {};
        Object.keys(prev.status).forEach(function (k) {
          nextStatus[k] = prev.status[k];
        });
        if (val) {
          nextStatus[statusKey] = val;
        } else {
          delete nextStatus[statusKey];
        }
        return {
          weekly: prev.weekly,
          monthly: prev.monthly,
          special: prev.special,
          daily: prev.daily,
          goal: prev.goal,
          status: nextStatus
        };
      });

      runPersist(sync.setStatus(statusKey, targetDate, itemId, val));
    }

    function handleSeedExamples() {
      var payload = utils.buildSeedPayload();
      setSyncState('saving');
      sync.importBatch(payload).then(function () {
        return refreshFromServer(false);
      }).catch(function (err) {
        setErrMsg(err && err.message ? err.message : String(err));
        setSyncState('error');
      });
    }

    function handleImportLegacy() {
      var payload = legacyPayloadRef.current;
      if (!payload) return;
      setSyncState('saving');
      sync.importBatch(payload).then(function () {
        legacyPayloadRef.current = null;
        return refreshFromServer(false);
      }).catch(function (err) {
        setErrMsg(err && err.message ? err.message : String(err));
        setSyncState('error');
      });
    }

    /* Komputasi tampilan Daily */
    var dt = utils.parseDate(date);
    var dayOfWeek = dt.getDay();
    var dayOfMonth = dt.getDate();

    var routine = []
      .concat(data.weekly.filter(function (x) { return Number(x.day) === dayOfWeek; }).map(function (x) { return Object.assign({}, x, { src: 'Mingguan' }); }))
      .concat(data.monthly.filter(function (x) { return Number(x.date) === dayOfMonth; }).map(function (x) { return Object.assign({}, x, { src: 'Bulanan' }); }))
      .concat(data.special.filter(function (x) { return x.date === date; }).map(function (x) { return Object.assign({}, x, { src: 'Kalender' }); }))
      .map(function (x) {
        var key = date + '|' + x.id;
        return Object.assign({}, x, { key: key, state: data.status[key] });
      });

    var own = data.daily
      .map(function (x) {
        var show = x.doneOn || (x.date < today ? today : x.date);
        return Object.assign({}, x, {
          show: show,
          state: x.doneOn ? 'done' : undefined,
          late: show > x.date
        });
      })
      .filter(function (x) { return x.show === date; });

    var all = routine.concat(own)
      .filter(function (x) { return x.state !== 'skip'; })
      .sort(utils.byTime);

    var skipped = routine.filter(function (x) { return x.state === 'skip'; });
    var open = all.filter(function (x) { return x.state !== 'done'; });
    var done = all.filter(function (x) { return x.state === 'done'; });

    function toggle(x) {
      if (x.src) {
        mark(x.key, date, x.id, x.state === 'done' ? null : 'done');
      } else {
        var updated = {
          id: x.id,
          name: x.name,
          cat: x.cat,
          time: x.time,
          date: x.date
        };
        if (!x.doneOn) {
          updated.doneOn = date;
        }
        save('daily', updated);
      }
    }

    function renderTask(x) {
      if (!x.src && editDailyId === x.id) {
        return h`<li key=${x.id} style=${{ padding: '4px 0' }}>
          <${Form}
            init=${x}
            onCancel=${function () { setEditDailyId(null); }}
            onSave=${function (v) { save('daily', v); setEditDailyId(null); }}
          />
        </li>`;
      }

      return h`<li key=${x.key || x.id} className="task-row">
        <input
          type="checkbox"
          className="task-checkbox"
          aria-label=${'Selesai: ' + x.name}
          checked=${x.state === 'done'}
          onChange=${function () { toggle(x); }}
        />
        ${x.time && h`<b className="task-time">${utils.formatTime12(x.time)}</b>`}
        <div className="task-body">
          <div className=${x.state === 'done' ? 'task-done' : ''}>${x.name}</div>
          <div className="task-meta">
            <${Badge} c=${x.cat} />
            ${x.late && h`<span className="tag-pill">Dari kemarin</span>`}
          </div>
        </div>
        ${x.src
          ? h`<button type="button" className="btn-mute" title="Hanya untuk tanggal ini" onClick=${function () { mark(x.key, date, x.id, 'skip'); }}>Lewati</button>`
          : h`<span style=${{ display: 'inline-flex', alignItems: 'center' }}>
              <button type="button" className="btn-edit" onClick=${function () { setEditDailyId(x.id); }}>Edit</button>
              <${Del} onYes=${function () { remove('daily', x.id); }} />
            </span>`
        }
      </li>`;
    }

    function renderList(arr, emptyText) {
      if (!arr.length) return h`<${Empty} t=${emptyText} />`;
      return h`<ul>${arr.map(renderTask)}</ul>`;
    }

    /* Komputasi Kalender Bulanan & Neton */
    var ymParts = month.split('-');
    var y = Number(ymParts[0]);
    var m = Number(ymParts[1]);
    var lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    var len = new Date(y, m, 0).getDate();

    function moveMonth(delta) {
      var nextIso = utils.iso(new Date(y, m - 1 + delta, 1));
      setMonth(nextIso.slice(0, 7));
      setPick(nextIso);
    }

    var picked = data.special
      .filter(function (x) { return x.date === pick; })
      .slice()
      .sort(utils.byTime);

    /* Komputasi Target & To-Do Bulanan (termasuk carry-over bulan sebelumnya) */
    var currentMonth = today.slice(0, 7);
    var allGoalsComputed = data.goal.map(function (x) {
      var showMonth = x.doneMonth || (x.month < currentMonth ? currentMonth : x.month);
      return Object.assign({}, x, {
        showMonth: showMonth,
        isDone: Boolean(x.doneMonth),
        late: showMonth > x.month
      });
    });

    var goalViewItems = allGoalsComputed
      .filter(function (x) { return x.showMonth === goalMonth; })
      .sort(function (a, b) {
        if (a.isDone === b.isDone) return 0;
        return a.isDone ? 1 : -1;
      });

    var currentGoalsOpen = allGoalsComputed.filter(function (x) {
      return !x.isDone && x.showMonth === currentMonth;
    });

    function toggleGoal(x, completedInMonth) {
      var updated = {
        id: x.id,
        name: x.name,
        cat: x.cat,
        time: '',
        month: x.month
      };
      if (!x.doneMonth) {
        updated.doneMonth = completedInMonth;
      }
      save('goal', updated);
    }

    function renderGoalRow(x, completedInMonth, allowEditDelete) {
      if (allowEditDelete && editGoalId === x.id) {
        return h`<li key=${x.id} style=${{ padding: '4px 0' }}>
          <${GoalForm}
            init=${x}
            onCancel=${function () { setEditGoalId(null); }}
            onSave=${function (v) { save('goal', v); setEditGoalId(null); }}
          />
        </li>`;
      }

      return h`<li key=${x.id} className="task-row">
        <input
          type="checkbox"
          className="task-checkbox"
          aria-label=${'Selesai target: ' + x.name}
          checked=${x.isDone}
          onChange=${function () { toggleGoal(x, completedInMonth); }}
        />
        <div className="task-body">
          <div className=${x.isDone ? 'task-done' : ''}>${x.name}</div>
          <div className="task-meta">
            <${Badge} c=${x.cat} />
            ${x.late && h`<span className="tag-pill">Dari ${utils.fmtMonthShort(x.month)}</span>`}
          </div>
        </div>
        ${allowEditDelete && h`<span style=${{ display: 'inline-flex', alignItems: 'center' }}>
          <button type="button" className="btn-edit" onClick=${function () { setEditGoalId(x.id); }}>Edit</button>
          <${Del} onYes=${function () { remove('goal', x.id); }} />
        </span>`}
      </li>`;
    }

    var totalItems = data.weekly.length + data.monthly.length + data.special.length + data.daily.length + data.goal.length;
    var showEmptyDbBanner = hasLoaded && totalItems === 0 && !errMsg;

    var leadCells = [];
    for (var li = 0; li < lead; li++) {
      leadCells.push(h`<div key=${'lead-' + li} />`);
    }

    var dayCells = [];
    for (var di = 1; di <= len; di++) {
      (function (dayNum) {
        var s = month + '-' + utils.pad2(dayNum);
        var marks = data.special.filter(function (x) { return x.date === s; });
        var cellClass = 'cal-cell' + (pick === s ? ' is-picked' : '');
        var numClass = 'cal-day-num' + (s === today ? ' is-today' : '');

        dayCells.push(h`<button type="button" key=${s} aria-pressed=${pick === s} onClick=${function () { setPick(s); }} className=${cellClass}>
          <div className=${numClass}>${dayNum}</div>
          <div className="cal-pasaran">${utils.pasaran(s)}</div>
          <div className="cal-dots">
            ${marks.slice(0, 4).map(function (mx) {
              return h`<span key=${mx.id} className="cal-dot" style=${{ background: CAT[mx.cat] || '#86a886' }} />`;
            })}
          </div>
        </button>`);
      })(di);
    }

    return h`<main className="app-shell">
      <header className="app-header">
        <h1 className="app-title">My Daily, Weekly & Monthly Planner</h1>
        <${SyncBadge} state=${syncState} onRefresh=${function () { refreshFromServer(false); }} />
      </header>

      <nav className="sticky-tabs" aria-label="Navigasi Planner">
        ${['Daily', 'Weekly', 'Monthly'].map(function (t) {
          return h`<button type="button" key=${t} aria-pressed=${tab === t} className=${tab === t ? 'btn-primary' : 'btn'} onClick=${function () { setTab(t); }}>${t}</button>`;
        })}
      </nav>

      <div className="stack-md">
        ${errMsg && h`<div className="notice notice-err" role="alert">
          <div>${errMsg}</div>
          <div className="notice-actions">
            <button type="button" className="btn btn-sm" onClick=${function () { refreshFromServer(false); }}>Coba Hubungkan Lagi</button>
          </div>
        </div>`}

        ${showEmptyDbBanner && h`<div className="notice">
          <div>Database Supabase masih kosong. ${legacyPayloadRef.current ? 'Ditemukan data planner lama di browser ini.' : 'Anda bisa langsung menambah jadwal baru atau memuat jadwal contoh awal.'}</div>
          <div className="notice-actions">
            ${legacyPayloadRef.current && h`<button type="button" className="btn-primary btn-sm" onClick=${handleImportLegacy}>Impor Data Lokal ke Supabase</button>`}
            <button type="button" className="btn btn-sm" onClick=${handleSeedExamples}>Muat Jadwal Contoh Awal</button>
          </div>
        </div>`}

        ${tab === 'Daily' && h`<div className="stack-md" style=${{ marginTop: 0 }}>
          <div>
            <h2 className="date-title">${utils.fmtDate(date)}</h2>
            <p className="text-sm mute-text" style=${{ margin: '2px 0 0 0' }}>${utils.pasaran(date)}${date === today ? ', hari ini' : ''}</p>
            <div className="date-nav">
              <button type="button" className="btn" onClick=${function () { setDate(utils.shiftDate(date, -1)); }} aria-label="Hari sebelumnya">‹ Sebelumnya</button>
              <button type="button" className="btn" onClick=${function () { setDate(today); }}>Hari Ini</button>
              <button type="button" className="btn" onClick=${function () { setDate(utils.shiftDate(date, 1)); }} aria-label="Hari berikutnya">Berikutnya ›</button>
              <input type="date" aria-label="Pilih tanggal" value=${date} onChange=${function (e) { if (e.target.value) setDate(e.target.value); }} />
            </div>
          </div>

          <${Card} title="Jadwal Terjadwal (Pakai Jam)">${renderList(open.filter(function (x) { return Boolean(x.time); }), 'Belum ada agenda berjam.')}<//>
          <${Card} title="To-Do Jam Bebas">${renderList(open.filter(function (x) { return !x.time; }), 'Tidak ada to-do tersisa.')}<//>
          <${Form} key=${'daily-form-' + date} onSave=${function (v) { add('daily', { name: v.name, cat: v.cat, time: v.time, date: date }); }} />
          <${Card} title="Selesai Hari Ini">${renderList(done, 'Belum ada yang dicentang.')}<//>

          ${skipped.length > 0 && h`<button type="button" className="btn-link" onClick=${function () {
            skipped.forEach(function (x) { mark(x.key, date, x.id, null); });
          }}>Tampilkan lagi ${skipped.length} agenda yang dilewati</button>`}

          <section className="card">
            <button
              type="button"
              className="collapse-toggle"
              aria-expanded=${goalPanelOpen}
              onClick=${function () { setGoalPanelOpen(!goalPanelOpen); }}
            >
              <span>Harus Dikerjakan Bulan Ini (${currentGoalsOpen.length})</span>
              <span className="collapse-chevron" aria-hidden="true">${goalPanelOpen ? '▾' : '▸'}</span>
            </button>
            ${goalPanelOpen && h`<div className="collapse-body">
              ${currentGoalsOpen.length
                ? h`<ul>${currentGoalsOpen.map(function (gx) { return renderGoalRow(gx, currentMonth, false); })}</ul>`
                : h`<${Empty} t="Semua target bulan ini sudah selesai." />`}
            </div>`}
          </section>
        </div>`}

        ${tab === 'Weekly' && h`<div className="stack-md" style=${{ marginTop: 0 }}>
          <${Form} kind="week" onSave=${function (v) { add('weekly', v); }} />
          ${DAY_ORDER.map(function (d) {
            var items = data.weekly.filter(function (x) { return Number(x.day) === d; }).slice().sort(utils.byTime);
            return h`<${Card} key=${d} title=${DAYS[d]}>
              <ul>
                ${items.map(function (x) {
                  return h`<${Row} key=${x.id} it=${x} kind="week" save=${function (v) { save('weekly', v); }} remove=${function () { remove('weekly', x.id); }} />`;
                })}
              </ul>
              ${!items.length && h`<${Empty} t="Kosong." />`}
            <//>`;
          })}
        </div>`}

        ${tab === 'Monthly' && h`<div className="stack-md" style=${{ marginTop: 0 }}>
          <${Card} title="Target & To-Do Bulan Ini">
            <div className="goal-month-nav">
              <button type="button" className="btn" onClick=${function () { setGoalMonth(utils.shiftMonth(goalMonth, -1)); }} aria-label="Bulan target sebelumnya">‹ Sebelumnya</button>
              <button type="button" className="btn" onClick=${function () { setGoalMonth(currentMonth); }}>Bulan Ini</button>
              <button type="button" className="btn" onClick=${function () { setGoalMonth(utils.shiftMonth(goalMonth, 1)); }} aria-label="Bulan target berikutnya">Berikutnya ›</button>
            </div>
            <p className="goal-month-heading">
              <b>${utils.fmtMonthLong(goalMonth)}</b>
              ${goalMonth === currentMonth && h`<span className="mute-text"> (bulan ini)</span>`}
            </p>
            ${goalViewItems.length
              ? h`<ul className="goal-list">${goalViewItems.map(function (gx) { return renderGoalRow(gx, goalMonth, true); })}</ul>`
              : h`<${Empty} t="Belum ada target untuk bulan ini." />`}
            <div className="mt-3">
              <${GoalForm} key=${'goal-form-' + goalMonth} onSave=${function (v) { add('goal', { name: v.name, cat: v.cat, time: '', month: goalMonth }); }} />
            </div>
          <//>

          <h2 className="section-heading">Rutinitas Bulanan & Kalender Neton</h2>

          <${Card} title="Rutin Tanggal Tetap">
            <ul>
              ${data.monthly.slice().sort(function (a, b) { return a.date - b.date; }).map(function (x) {
                return h`<${Row} key=${x.id} it=${x} kind="month" prefix=${'Tgl ' + x.date + ': '} save=${function (v) { save('monthly', v); }} remove=${function () { remove('monthly', x.id); }} />`;
              })}
            </ul>
            ${!data.monthly.length && h`<${Empty} t="Belum ada jadwal rutin bulanan." />`}
            <div className="mt-3">
              <${Form} kind="month" onSave=${function (v) { add('monthly', v); }} />
            </div>
          <//>

          <${Card} title="Kalender Neton & Agenda Khusus">
            <div className="cal-header">
              <button type="button" className="btn" aria-label="Bulan sebelumnya" onClick=${function () { moveMonth(-1); }}>‹</button>
              <b>${utils.fmtDate(month + '-01', { month: 'long', year: 'numeric' })}</b>
              <button type="button" className="btn" aria-label="Bulan berikutnya" onClick=${function () { moveMonth(1); }}>›</button>
            </div>

            <div className="cal-grid">
              ${DAY_ORDER.map(function (d) {
                return h`<div key=${'hdr-' + d} className="cal-weekday">${DAYS[d].slice(0, 3)}</div>`;
              })}
              ${leadCells}
              ${dayCells}
            </div>

            <h2 className="picked-title">${utils.fmtDate(pick)}, ${utils.pasaran(pick)}</h2>

            <div className="neton-presets">
              ${NETON_PRESETS.map(function (pair) {
                var who = pair[0];
                var cat = pair[1];
                var name = 'Puasa Neton ' + who;
                var has = picked.some(function (x) { return x.name === name; });
                return h`<button type="button" key=${who} disabled=${has} className="btn" onClick=${function () {
                  add('special', { name: name, cat: cat, time: '', date: pick });
                }}><${Dot} c=${cat} />${has ? '✓' : '+'} ${name}</button>`;
              })}
            </div>

            <ul className="neton-list">
              ${picked.map(function (x) {
                return h`<${Row} key=${x.id} it=${x} save=${function (v) { save('special', v); }} remove=${function () { remove('special', x.id); }} />`;
              })}
            </ul>

            <${Form} key=${'special-form-' + pick} onSave=${function (v) { add('special', { name: v.name, cat: v.cat, time: v.time, date: pick }); }} />

            <div className="mt-3">
              <button type="button" className="btn-link" onClick=${function () { setDate(pick); setTab('Daily'); }}>Buka tanggal ini di Daily</button>
            </div>
          <//>
        </div>`}
      </div>
    </main>`;
  }

  var rootEl = document.getElementById('root');
  if (ReactDOM && typeof ReactDOM.createRoot === 'function') {
    ReactDOM.createRoot(rootEl).render(h`<${App} />`);
  } else {
    ReactDOM.render(h`<${App} />`, rootEl);
  }
})(window);
