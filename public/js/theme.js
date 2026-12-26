/* Runs before the page is drawn, so a chosen dark or light theme does not flash. */
(function () {
  try {
    var t = JSON.parse(localStorage.getItem('bandsix.look') || '{}');
    if (t.theme) document.documentElement.dataset.theme = t.theme;
    if (t.size) document.documentElement.dataset.size = t.size;
  } catch (e) {}
})();
