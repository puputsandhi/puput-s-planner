(function (global) {
  'use strict';

  var Planner = global.Planner || {};

  Planner.CONFIG = {
    supabaseUrl: 'https://gudqffhvjvtmmkkgwjpn.supabase.co',
    supabaseKey: 'sb_publishable_04j6iTMzx9W9VBhtLEReeQ_PRzpy5be',
    legacyLocalStorageKey: 'planner-v1'
  };

  Planner.CAT = {
    'Puput': '#86a886',
    'Mas Sandhi': '#4d5f83',
    'Adam': '#85b9dc',
    'Hanum': '#dc92a4',
    'Rumah': '#d6a94f'
  };

  Planner.CAT_ORDER = ['Puput', 'Mas Sandhi', 'Adam', 'Hanum', 'Rumah'];

  Planner.DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  Planner.DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

  Planner.NETON_PRESETS = [
    ['Adam', 'Adam'],
    ['Hanum', 'Hanum'],
    ['Mas Sandhi', 'Mas Sandhi'],
    ['Ibu', 'Puput'],
    ['Bapak', 'Puput']
  ];

  global.Planner = Planner;
})(window);
