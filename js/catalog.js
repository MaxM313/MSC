/* MAX SPATIAL CRAFT — catalog.js
   JEDYNE źródło cen i wariantów. Używane przez przeglądarkę (window.MSC_CATALOG)
   ORAZ przez serwer (api/checkout.js), który liczy cenę sam — klient nie może jej zmienić.
   Zmieniasz cenę? Zmień ją tylko tutaj (i w tekście ceny na stronie, jeśli jest wpisany ręcznie).
*/
(function (root) {
  var COLORS = ['Biały', 'Czarny', 'Czerwony', 'Zielony', 'Niebieski', 'Marble'];

  var CATALOG = {
    currency: 'PLN',
    shipping: {
      freeFrom: 150,            // darmowa dostawa (każda metoda) od tej wartości produktów
      countries: ['PL'],
      methods: {
        kurier:    { label: 'Kurier InPost',    cost: 15 },
        paczkomat: { label: 'Paczkomat InPost', cost: 15 }
      },
      // PUBLICZNY token Geowidget z Managera Paczek InPost (Moje konto > API > Geowidget).
      // Pusty = opcja „Paczkomat InPost” jest ukryta w koszyku i odrzucana przez serwer.
      geowidgetToken: ''
    },
    // Czas wysyłki — jedna wartość używana w koszyku, regulaminie i Stripe.
    dispatchDays: 3,          // wysyłka w ciągu X dni roboczych od zaksięgowania płatności
    maxQtyPerItem: 10,
    products: {
      'stojak-sluchawki': {
        name: 'Stojak na słuchawki',
        material: 'PLA',
        colors: COLORS,
        sizes: { M: 40 }
      },
      'stojak-grecki': {
        name: 'Stojak na słuchawki grecki',
        material: 'PLA',
        colors: COLORS,
        sizes: { M: 50 }
      },
      'wazon': {
        name: 'Wazon',
        material: 'PLA',
        colors: COLORS,
        sizes: { S: 40, M: 48, L: 55 }
      }
    }
  };

  // Metody dostawy dostępne teraz (Paczkomat tylko z tokenem mapy).
  CATALOG.deliveryAvailable = function (method) {
    if (!Object.prototype.hasOwnProperty.call(CATALOG.shipping.methods, method)) return false;
    return method !== 'paczkomat' || !!CATALOG.shipping.geowidgetToken;
  };
  // Kod Paczkomatu, np. MYS01M, KRA010M, POP-KRA30. Zwraca kod albo null.
  CATALOG.normalizePoint = function (raw) {
    var p = String(raw == null ? '' : raw).trim().toUpperCase();
    if (!/^[A-Z0-9-]{4,20}$/.test(p) || !/[A-Z]/.test(p) || !/[0-9]/.test(p)) return null;
    return p;
  };
  CATALOG.shippingCost = function (method, subtotal) {
    return subtotal >= CATALOG.shipping.freeFrom ? 0 : CATALOG.shipping.methods[method].cost;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CATALOG;
  else root.MSC_CATALOG = CATALOG;
})(this);
