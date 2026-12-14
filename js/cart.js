/* MAX SPATIAL CRAFT — cart.js
   Fizyczne wydruki 3D — dostawa InPost. Ceny z js/catalog.js (ładowany wcześniej).
   Koszyk trzymany w localStorage ("msc-cart") — technologia niezbędna, nie wymaga zgody cookies.
*/
(function () {
  var C = window.MSC_CATALOG;
  if (!C) { console.error('Brak js/catalog.js'); return; }
  var FREE_FROM = C.shipping.freeFrom;
  var GEO_SRC = 'https://geowidget.inpost.pl/inpost-geowidget';
  var lastFocus = null;

  /* ── STAN ───────────────────────────────────── */
  var cart = [];
  try { cart = JSON.parse(localStorage.getItem('msc-cart') || '[]'); } catch (e) { cart = []; }
  // Usuń pozycje ze starego formatu lub z nieaktualną ceną/wariantem
  cart = (Array.isArray(cart) ? cart : []).filter(function (i) {
    var p = i && C.products[i.product];
    return p && p.colors.indexOf(i.color) !== -1 && p.sizes[i.size] !== undefined && i.qty > 0;
  }).map(function (i) {
    var p = C.products[i.product];
    return { id: i.id, product: i.product, color: i.color, size: i.size, name: lineName(i.product, i.size, i.color), price: p.sizes[i.size], qty: Math.min(i.qty, C.maxQtyPerItem) };
  });

  // Dostawa: { method: 'kurier' } albo { method: 'paczkomat', point: { name: 'MYS01M', address: '…' } }
  var delivery = { method: 'kurier', point: null };
  try {
    var d = JSON.parse(localStorage.getItem('msc-delivery') || 'null');
    if (d && C.deliveryAvailable(d.method)) {
      delivery.method = d.method;
      var pn = d.point && C.normalizePoint(d.point.name);
      if (pn) delivery.point = { name: pn, address: String(d.point.address || '').slice(0, 200) };
    }
  } catch (e) {}
  function saveDelivery() { try { localStorage.setItem('msc-delivery', JSON.stringify(delivery)); } catch (e) {} }

  function lineName(key, size, color) { return C.products[key].name + ' ' + size + ' — ' + color; }
  function save() { try { localStorage.setItem('msc-cart', JSON.stringify(cart)); } catch (e) {} }
  function fmt(n) { return (Math.round(n * 100) / 100).toString().replace('.', ',') + ' zł'; }
  function subtotal() { return cart.reduce(function (s, i) { return s + i.price * i.qty; }, 0); }
  function shipping() { return C.shippingCost(delivery.method, subtotal()); }
  function grand() { return subtotal() + shipping(); }
  function count() { return cart.reduce(function (s, i) { return s + i.qty; }, 0); }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* ── MARKUP KOSZYKA (jedno miejsce dla wszystkich stron) ── */
  function injectCart() {
    if ($('cartSidebar')) return;
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<div class="cart-overlay" id="cartOverlay" aria-hidden="true"></div>' +
      '<div class="cart-sidebar" id="cartSidebar" role="dialog" aria-modal="true" aria-labelledby="cartTitle" hidden>' +
        '<div class="cart-hdr">' +
          '<div style="display:flex;align-items:baseline;gap:10px;"><h2 class="cart-hdr-title" id="cartTitle">Koszyk</h2><span class="cart-hdr-count" id="cartCountLabel"></span></div>' +
          '<button type="button" class="cart-x" id="cartClose" aria-label="Zamknij koszyk">✕</button>' +
        '</div>' +
        '<div class="cart-body" id="cartItems"></div>' +
        '<div class="cart-foot" id="cartFoot" style="display:none;">' +
          '<div class="free-ship-wrap"><div id="freeShippingMsg" class="free-ship-msg"></div><div class="free-ship-track" aria-hidden="true"><div id="freeShippingBar" class="free-ship-fill"></div></div></div>' +
          '<fieldset class="dlv"><legend class="dlv-legend">Dostawa</legend>' +
            '<label class="dlv-opt"><input type="radio" name="dlvMethod" value="kurier"> <span class="dlv-name">' + C.shipping.methods.kurier.label + '</span> <span class="dlv-price" data-dlv-price="kurier"></span></label>' +
            (C.deliveryAvailable('paczkomat')
              ? '<label class="dlv-opt"><input type="radio" name="dlvMethod" value="paczkomat"> <span class="dlv-name">' + C.shipping.methods.paczkomat.label + '</span> <span class="dlv-price" data-dlv-price="paczkomat"></span></label>' +
                '<div class="dlv-point" id="dlvPoint" hidden><p class="dlv-point-txt" id="dlvPointText"></p><button type="button" class="dlv-pick" id="dlvPick">Wybierz Paczkomat</button></div>'
              : '') +
          '</fieldset>' +
          '<div class="cs-rows">' +
            '<div class="cs-row"><span class="cs-l">Produkty</span><span class="cs-v" id="sidebarSubtotal">0 zł</span></div>' +
            '<div class="cs-row"><span class="cs-l" id="shippingLabel">Dostawa</span><span class="cs-v" id="shippingCost"></span></div>' +
            '<div class="cs-row total"><span class="cs-l">Do zapłaty (cena końcowa)</span><span class="cs-v big" id="sidebarTotal">0 zł</span></div>' +
          '</div>' +
          '<p class="cart-note">Płatność kartą lub BLIK-iem przez Stripe. Wysyłka w ciągu ' + C.dispatchDays + ' dni roboczych od zaksięgowania płatności, InPost (kurier' + (C.deliveryAvailable('paczkomat') ? ' lub Paczkomat' : '') + '), tylko na terenie Polski. Darmowa dostawa od ' + FREE_FROM + ' zł. ' +
          'Masz 14 dni na odstąpienie od umowy — <a href="zwroty.html">zasady zwrotów</a>.</p>' +
          '<div class="cart-terms"><input type="checkbox" id="termsAck"> <label for="termsAck">Akceptuję <a href="regulamin.html" target="_blank" rel="noopener">Regulamin</a> i zapoznałem/am się z <a href="polityka-prywatnosci.html" target="_blank" rel="noopener">Polityką prywatności</a>. <span class="req">(wymagane)</span></label></div>' +
          '<p class="cart-err" id="termsErr" role="alert"></p>' +
          '<button type="button" class="btn-to-pay" id="btnToPay">Przejdź do płatności →</button>' +
          '<button type="button" class="btn-back" id="btnBack">Kontynuuj zakupy</button>' +
        '</div>' +
      '</div>' +
      '<button type="button" class="cart-float" id="cartFloat" aria-haspopup="dialog" aria-controls="cartSidebar"><span aria-hidden="true">🛒</span> Koszyk <span class="cf-badge" id="cfBadge">0</span></button>' +
      '<div class="sr-only" id="cartLive" role="status" aria-live="polite"></div>' +
      (C.deliveryAvailable('paczkomat')
        ? '<div class="inpost-modal" id="inpostModal" role="dialog" aria-modal="true" aria-labelledby="inpostTitle" hidden>' +
            '<div class="inpost-box"><div class="inpost-hdr"><h2 class="inpost-title" id="inpostTitle">Wybierz Paczkomat</h2>' +
            '<button type="button" class="cart-x" id="inpostClose" aria-label="Zamknij mapę Paczkomatów">✕</button></div>' +
            '<div class="inpost-map" id="inpostMap"><p class="inpost-loading" id="inpostLoading">Ładuję mapę InPost…</p></div></div></div>'
        : '');
    while (wrap.firstChild) document.body.appendChild(wrap.firstChild);
  }

  /* ── OTWIERANIE / ZAMYKANIE (z obsługą klawiatury) ── */
  function focusables() {
    return Array.prototype.slice.call($('cartSidebar').querySelectorAll('a[href],button:not([disabled]),input:not([disabled])'));
  }
  function openCart() {
    lastFocus = document.activeElement;
    var s = $('cartSidebar');
    s.hidden = false;
    // klatka później, żeby zadziałała animacja
    requestAnimationFrame(function () { s.classList.add('open'); $('cartOverlay').classList.add('open'); });
    document.body.style.overflow = 'hidden';
    $('cartClose').focus();
  }
  function closeCart() {
    var s = $('cartSidebar');
    s.classList.remove('open'); $('cartOverlay').classList.remove('open');
    document.body.style.overflow = '';
    setTimeout(function () { if (!s.classList.contains('open')) s.hidden = true; }, 400);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  /* ── MAPA PACZKOMATÓW (InPost Geowidget v5, ładowany dopiero po kliknięciu) ── */
  var geoLoaded = false;
  function loadGeowidget() {
    if (geoLoaded) return;
    geoLoaded = true;
    var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = GEO_SRC + '.css';
    var js = document.createElement('script'); js.src = GEO_SRC + '.js'; js.defer = true;
    js.onerror = function () {
      $('inpostLoading').textContent = 'Nie udało się załadować mapy InPost. Zamknij okno i spróbuj ponownie.';
      geoLoaded = false;
      var old = $('inpostMap').querySelector('inpost-geowidget'); if (old) old.remove();
    };
    document.head.appendChild(css); document.head.appendChild(js);
    var w = document.createElement('inpost-geowidget');
    w.setAttribute('token', C.shipping.geowidgetToken);
    w.setAttribute('language', 'pl');
    w.setAttribute('config', 'parcelCollect');
    w.setAttribute('onpoint', 'mscInpostPoint');
    w.addEventListener('inpost.geowidget.init', function () { $('inpostMap').classList.add('ready'); });
    $('inpostMap').appendChild(w);
  }
  function openMap() {
    loadGeowidget();
    $('inpostModal').hidden = false;
    $('inpostClose').focus();
  }
  function closeMap() {
    var m = $('inpostModal'); if (!m || m.hidden) return;
    m.hidden = true;
    if ($('dlvPick')) $('dlvPick').focus();
  }
  function pointAddress(point) {
    var a = point.address || {};
    var parts = [a.line1, a.line2];
    if (!a.line1 && point.address_details) {
      var ad = point.address_details;
      parts = [[ad.street, ad.building_number].filter(Boolean).join(' '), [ad.post_code, ad.city].filter(Boolean).join(' ')];
    }
    return parts.filter(Boolean).join(', ').slice(0, 200);
  }
  function onPointSelected(point) {
    var name = point && C.normalizePoint(point.name);
    if (!name) return;
    delivery.method = 'paczkomat';
    delivery.point = { name: name, address: pointAddress(point) };
    $('termsErr').textContent = '';
    saveDelivery(); render(); closeMap();
    announce('Wybrano Paczkomat ' + name);
  }
  // Geowidget wywołuje funkcję o nazwie z atrybutu onpoint albo zdarzenie o tej nazwie — obsługujemy oba.
  window.mscInpostPoint = onPointSelected;
  document.addEventListener('mscInpostPoint', function (e) { onPointSelected(e.detail || e.details); });

  function onKey(e) {
    var m = $('inpostModal');
    if (m && !m.hidden) { if (e.key === 'Escape') { e.preventDefault(); closeMap(); } return; }
    var s = $('cartSidebar');
    if (!s || s.hidden) return;
    if (e.key === 'Escape') { closeCart(); return; }
    if (e.key === 'Tab') {
      var f = focusables(); if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  /* ── OPERACJE NA KOSZYKU ───────────────────── */
  function addToCart(key, size, color) {
    var p = C.products[key];
    if (!p || p.colors.indexOf(color) === -1 || p.sizes[size] === undefined) return;
    var id = key + '|' + size + '|' + color;
    var found = cart.filter(function (i) { return i.id === id; })[0];
    if (found) found.qty = Math.min(found.qty + 1, C.maxQtyPerItem);
    else cart.push({ id: id, product: key, size: size, color: color, name: lineName(key, size, color), price: p.sizes[size], qty: 1 });
    save(); render(); openCart();
    announce(lineName(key, size, color) + ' dodano do koszyka');
  }
  function changeQty(id, delta) {
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].id === id) {
        cart[i].qty = Math.min(C.maxQtyPerItem, Math.max(0, cart[i].qty + delta));
        if (cart[i].qty === 0) cart.splice(i, 1);
        break;
      }
    }
    save(); render();
  }
  function removeItem(id) { cart = cart.filter(function (i) { return i.id !== id; }); save(); render(); }

  /* ── RENDER (bez innerHTML z danymi — bez ryzyka XSS) ── */
  function render() {
    var c = count();
    var badge = $('cfBadge'); badge.textContent = c; badge.className = 'cf-badge' + (c > 0 ? ' show' : '');
    $('cartFloat').setAttribute('aria-label', 'Otwórz koszyk, produktów: ' + c);
    $('cartCountLabel').textContent = c > 0 ? '(' + c + ')' : '';
    var items = $('cartItems'), foot = $('cartFoot');
    items.textContent = '';

    if (cart.length === 0) {
      var empty = el('div', 'cart-empty');
      empty.appendChild(el('div', 'ce-num', '∅')).setAttribute('aria-hidden', 'true');
      empty.appendChild(el('div', 'ce-txt', 'Koszyk jest pusty'));
      items.appendChild(empty);
      foot.style.display = 'none';
      return;
    }
    foot.style.display = 'block';

    var list = el('ul', 'cart-list');
    cart.forEach(function (item) {
      var row = el('li', 'cart-item-row');
      row.appendChild(el('div', 'ci-thumb', item.name.substring(0, 2).toUpperCase())).setAttribute('aria-hidden', 'true');
      var info = el('div', 'ci-info');
      info.appendChild(el('div', 'ci-name', item.name));
      info.appendChild(el('div', 'ci-unit-price', fmt(item.price) + ' / szt.'));
      var q = el('div', 'ci-qty-row');
      var minus = el('button', 'cq-btn', '−'); minus.type = 'button'; minus.setAttribute('aria-label', 'Zmniejsz ilość: ' + item.name);
      minus.addEventListener('click', function () { changeQty(item.id, -1); });
      var n = el('span', 'cq-n', String(item.qty)); n.setAttribute('aria-label', 'Ilość: ' + item.qty);
      var plus = el('button', 'cq-btn', '+'); plus.type = 'button'; plus.setAttribute('aria-label', 'Zwiększ ilość: ' + item.name);
      plus.disabled = item.qty >= C.maxQtyPerItem;
      plus.addEventListener('click', function () { changeQty(item.id, 1); });
      q.appendChild(minus); q.appendChild(n); q.appendChild(plus); info.appendChild(q);
      row.appendChild(info);
      var right = el('div', 'ci-right');
      right.appendChild(el('span', 'ci-line', fmt(item.price * item.qty)));
      var del = el('button', 'ci-del', 'Usuń'); del.type = 'button'; del.setAttribute('aria-label', 'Usuń z koszyka: ' + item.name);
      del.addEventListener('click', function () { removeItem(item.id); announce('Usunięto: ' + item.name); $('cartClose').focus(); });
      right.appendChild(del);
      row.appendChild(right);
      list.appendChild(row);
    });
    items.appendChild(list);

    var sub = subtotal(), ship = shipping();
    $('sidebarSubtotal').textContent = fmt(sub);
    $('sidebarTotal').textContent = fmt(grand());
    $('shippingCost').textContent = ship === 0 ? 'Gratis' : fmt(ship);
    $('shippingLabel').textContent = 'Dostawa (' + C.shipping.methods[delivery.method].label + ')';
    Array.prototype.forEach.call(document.querySelectorAll('input[name="dlvMethod"]'), function (r) { r.checked = r.value === delivery.method; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-dlv-price]'), function (p) {
      var c = C.shippingCost(p.getAttribute('data-dlv-price'), sub);
      p.textContent = c === 0 ? 'gratis' : fmt(c);
    });
    var box = $('dlvPoint');
    if (box) {
      box.hidden = delivery.method !== 'paczkomat';
      $('dlvPointText').textContent = delivery.point
        ? 'Paczkomat ' + delivery.point.name + (delivery.point.address ? ' — ' + delivery.point.address : '')
        : 'Nie wybrano jeszcze Paczkomatu.';
      $('dlvPick').textContent = delivery.point ? 'Zmień Paczkomat' : 'Wybierz Paczkomat';
    }
    var bar = $('freeShippingBar'), msg = $('freeShippingMsg');
    if (ship === 0) { msg.textContent = '✓ Darmowa dostawa'; bar.style.width = '100%'; }
    else { msg.textContent = 'Jeszcze ' + fmt(FREE_FROM - sub) + ' do darmowej dostawy'; bar.style.width = Math.min(100, Math.round(sub / FREE_FROM * 100)) + '%'; }
    $('btnToPay').textContent = 'Przejdź do płatności (' + fmt(grand()) + ') →';
  }

  function announce(msg) {
    var live = $('cartLive'); if (live) { live.textContent = ''; setTimeout(function () { live.textContent = msg; }, 50); }
  }

  /* ── PŁATNOŚĆ ──────────────────────────────── */
  function goToStripe() {
    var btn = $('btnToPay'), err = $('termsErr');
    if (cart.length === 0) return;
    if (!$('termsAck').checked) {
      err.textContent = 'Zaznacz akceptację Regulaminu, aby przejść do płatności.';
      $('termsAck').focus();
      return;
    }
    if (delivery.method === 'paczkomat' && !delivery.point) {
      err.textContent = 'Wybierz Paczkomat, do którego mamy wysłać paczkę.';
      $('dlvPick').focus();
      return;
    }
    err.textContent = '';
    btn.textContent = 'Przekierowuję do Stripe…'; btn.disabled = true;
    fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart.map(function (i) { return { product: i.product, size: i.size, color: i.color, qty: i.qty }; }),
        delivery: { method: delivery.method, point: delivery.point ? delivery.point.name : null }
      })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.url) { window.location.href = data.url; return; }
        err.textContent = data.error || 'Spróbuj ponownie.';
        btn.disabled = false; render();
      })
      .catch(function () { err.textContent = 'Problem z połączeniem. Spróbuj ponownie.'; btn.disabled = false; render(); });
  }

  /* ── KARTY PRODUKTÓW: <div data-product="wazon"> z przyciskami data-color / data-size / data-add ── */
  function initProductCards() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-product]'), function (card) {
      var key = card.getAttribute('data-product');
      var p = C.products[key]; if (!p) return;
      var sel = { color: p.colors[0], size: Object.keys(p.sizes)[0] };
      var priceEl = card.querySelector('.prod-price');

      function pick(group, attr, value) {
        Array.prototype.forEach.call(card.querySelectorAll('[data-' + attr + ']'), function (b) {
          var on = b.getAttribute('data-' + attr) === value;
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        sel[attr] = value;
        if (priceEl) priceEl.textContent = p.sizes[sel.size] + ' zł';
      }
      Array.prototype.forEach.call(card.querySelectorAll('[data-color]'), function (b) {
        b.addEventListener('click', function () { pick('colors', 'color', b.getAttribute('data-color')); });
      });
      Array.prototype.forEach.call(card.querySelectorAll('[data-size]'), function (b) {
        b.addEventListener('click', function () { pick('sizes', 'size', b.getAttribute('data-size')); });
      });
      pick('colors', 'color', sel.color); pick('sizes', 'size', sel.size);
      var add = card.querySelector('[data-add]');
      if (add) add.addEventListener('click', function () { addToCart(key, sel.size, sel.color); });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    injectCart();
    $('cartFloat').addEventListener('click', openCart);
    $('cartClose').addEventListener('click', closeCart);
    $('cartOverlay').addEventListener('click', closeCart);
    $('btnBack').addEventListener('click', closeCart);
    $('btnToPay').addEventListener('click', goToStripe);
    Array.prototype.forEach.call(document.querySelectorAll('input[name="dlvMethod"]'), function (r) {
      r.addEventListener('change', function () {
        if (!r.checked) return;
        delivery.method = r.value; saveDelivery(); render();
        $('termsErr').textContent = '';
      });
    });
    if ($('dlvPick')) {
      $('dlvPick').addEventListener('click', openMap);
      $('inpostClose').addEventListener('click', closeMap);
      $('inpostModal').addEventListener('click', function (e) { if (e.target === $('inpostModal')) closeMap(); });
    }
    document.addEventListener('keydown', onKey);
    initProductCards();
    render();
    if (window.location.search.indexOf('cancelled=true') !== -1) {
      setTimeout(function () { openCart(); announce('Płatność anulowana — koszyk czeka na Ciebie'); }, 300);
    }
  });

  window.addToCart = addToCart;
})();
