// api/checkout.js — Vercel Serverless Function
// Zmienne środowiskowe w Vercel Dashboard:
//   STRIPE_SECRET_KEY = sk_live_... (lub sk_test_... do testów)
//   NEXT_PUBLIC_URL   = https://maxspatialcraft.com
//
// BEZPIECZEŃSTWO: cena i nazwa produktu są liczone TUTAJ na podstawie js/catalog.js.
// Przeglądarka wysyła tylko: produkt, kolor, rozmiar, ilość. Wcześniej serwer brał cenę
// z przeglądarki — każdy mógł kupić produkt za 0,01 zł edytując localStorage.

const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const CATALOG = require('../js/catalog.js');

function buildLineItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
    throw new Error('Koszyk jest pusty lub nieprawidłowy.');
  }
  return items.map(function (raw) {
    const item = raw || {};
    const product = CATALOG.products[item.product];
    if (!product) throw new Error('Nieznany produkt.');
    if (product.colors.indexOf(item.color) === -1) throw new Error('Nieprawidłowy kolor.');
    if (!Object.prototype.hasOwnProperty.call(product.sizes, item.size)) throw new Error('Nieprawidłowy rozmiar.');
    const qty = Number(item.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > CATALOG.maxQtyPerItem) throw new Error('Nieprawidłowa ilość.');
    const price = product.sizes[item.size];
    return {
      unitPrice: price,
      qty: qty,
      stripe: {
        price_data: {
          currency: 'pln',
          product_data: {
            name: product.name + ' ' + item.size + ' — ' + item.color,
            description: 'Wydruk 3D (' + product.material + '), wysyłka InPost',
          },
          unit_amount: Math.round(price * 100),
        },
        quantity: qty,
      },
    };
  });
}

// Metoda dostawy z koszyka: { method: 'kurier' } albo { method: 'paczkomat', point: 'MYS01M' }.
// Brak pola = kurier (zgodność ze starszą wersją koszyka zapisaną w przeglądarce).
function resolveDelivery(raw, subtotal) {
  const d = raw || {};
  const method = d.method === undefined ? 'kurier' : d.method;
  if (typeof method !== 'string' || !CATALOG.deliveryAvailable(method)) {
    throw new Error('Wybrana metoda dostawy jest niedostępna.');
  }
  let point = null;
  if (method === 'paczkomat') {
    point = CATALOG.normalizePoint(d.point);
    if (!point) throw new Error('Wybierz Paczkomat, do którego mamy wysłać paczkę.');
  }
  return {
    method: method,
    label: CATALOG.shipping.methods[method].label,
    point: point,
    cost: CATALOG.shippingCost(method, subtotal),
  };
}

function buildSessionParams(lines, delivery, baseUrl) {
  const deliveryName = delivery.point ? delivery.label + ' ' + delivery.point : delivery.label;
  const params = {
    payment_method_types: ['card', 'blik'],
    line_items: lines.map(function (l) { return l.stripe; }),
    mode: 'payment',
    locale: 'pl',
    custom_text: {
      submit: {
        message: (delivery.point ? 'Dostawa do Paczkomatu ' + delivery.point + '. ' : '') +
          'Klikając „Zapłać”, składasz zamówienie z obowiązkiem zapłaty i akceptujesz Regulamin: ' +
          baseUrl + '/regulamin.html. Prawo odstąpienia: ' + baseUrl + '/zwroty.html',
      },
    },
    success_url: baseUrl + '/success.html?session_id={CHECKOUT_SESSION_ID}',
    cancel_url: baseUrl + '/shop.html?cancelled=true',
    metadata: {
      type: 'physical_product',
      terms_accepted: 'regulamin.html', // klient zaznaczył akceptację w koszyku przed przekierowaniem
      delivery_method: delivery.method,
      items: JSON.stringify(lines.map(function (l) { return l.stripe.price_data.product_data.name + ' x' + l.qty; })).slice(0, 500),
    },
    payment_intent_data: { description: 'MSC — ' + deliveryName },
  };

  if (delivery.method === 'kurier') {
    // Bez zmian względem wcześniejszej wersji: adres zbiera Stripe, dostawa jako opcja wysyłki.
    params.shipping_address_collection = { allowed_countries: CATALOG.shipping.countries };
    params.shipping_options = [
      {
        shipping_rate_data: {
          type: 'fixed_amount',
          fixed_amount: { amount: Math.round(delivery.cost * 100), currency: 'pln' },
          display_name: delivery.cost === 0 ? 'Darmowa dostawa — ' + delivery.label : delivery.label,
          delivery_estimate: {
            // wysyłka do X dni roboczych + zwykle 1–2 dni doręczenia
            minimum: { unit: 'business_day', value: 1 },
            maximum: { unit: 'business_day', value: CATALOG.dispatchDays + 2 },
          },
        },
      },
    ];
  } else {
    // Paczkomat: adres domowy niepotrzebny. InPost wymaga imienia i nazwiska, telefonu i e-maila odbiorcy
    // (e-mail Stripe zbiera zawsze). Koszt dostawy to osobna pozycja, żeby kod Paczkomatu był widoczny w zamówieniu.
    params.metadata.paczkomat = delivery.point;
    params.phone_number_collection = { enabled: true };
    params.custom_fields = [
      {
        key: 'odbiorca',
        label: { type: 'custom', custom: 'Imię i nazwisko odbiorcy' },
        type: 'text',
        text: { minimum_length: 3, maximum_length: 100 },
      },
    ];
    if (delivery.cost > 0) {
      params.line_items.push({
        price_data: {
          currency: 'pln',
          product_data: { name: 'Dostawa: ' + deliveryName },
          unit_amount: Math.round(delivery.cost * 100),
        },
        quantity: 1,
      });
    }
  }
  return params;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const body = req.body || {};
  let lines, delivery;
  try {
    lines = buildLineItems(body.items);
    const subtotal = lines.reduce(function (s, l) { return s + l.unitPrice * l.qty; }, 0);
    delivery = resolveDelivery(body.delivery, subtotal);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }

  const baseUrl = process.env.NEXT_PUBLIC_URL || 'http://localhost:3000';

  try {
    const session = await stripe.checkout.sessions.create(buildSessionParams(lines, delivery, baseUrl));
    return res.status(200).json({ url: session.url });
  } catch (err) {
    console.error('Stripe error:', err.message);
    return res.status(500).json({ error: 'Nie udało się rozpocząć płatności. Spróbuj ponownie.' });
  }
};

module.exports.buildLineItems = buildLineItems;
module.exports.resolveDelivery = resolveDelivery;
module.exports.buildSessionParams = buildSessionParams;
