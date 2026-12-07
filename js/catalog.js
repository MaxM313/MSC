/* MAX SPATIAL CRAFT — catalog.js
   JEDYNE źródło cen i wariantów. Używane przez przeglądarkę (window.MSC_CATALOG)
   ORAZ przez serwer (api/checkout.js), który liczy cenę sam — klient nie może jej zmienić.
   Zmieniasz cenę? Zmień ją tylko tutaj (i w tekście ceny na stronie, jeśli jest wpisany ręcznie).
*/
(function (root) {
  var COLORS = ['Biały', 'Czarny', 'Czerwony', 'Zielony', 'Niebieski', 'Marble'];

  var CATALOG = {
    currency: 'PLN',
    shipping: { cost: 15, freeFrom: 150, carrier: 'Kurier InPost', countries: ['PL'] },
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

  if (typeof module !== 'undefined' && module.exports) module.exports = CATALOG;
  else root.MSC_CATALOG = CATALOG;
})(this);
