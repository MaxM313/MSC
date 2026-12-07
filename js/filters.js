/* MAX SPATIAL CRAFT — filters.js */
document.querySelectorAll('.f-btn').forEach(function(btn) {
  btn.addEventListener('click', function() {
    // deactivate all
    document.querySelectorAll('.f-btn').forEach(function(b){ b.classList.remove('active'); b.setAttribute('aria-pressed','false'); });
    btn.classList.add('active'); btn.setAttribute('aria-pressed','true');

    var filter = btn.dataset.filter;

    document.querySelectorAll('[data-cat]').forEach(function(card) {
      var cats = card.dataset.cat || '';
      var show = filter === 'all' || cats === 'all' || cats.split(' ').indexOf(filter) !== -1;
      card.style.display = show ? '' : 'none';
    });
  });
});
