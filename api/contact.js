// api/contact.js — formularz kontaktowy via Gmail
// Vercel Environment Variables:
//   GMAIL_USER    = twojmail@gmail.com
//   GMAIL_PASS    = hasło aplikacji Gmail (nie zwykłe hasło!)
//   CONTACT_EMAIL = adres, na który mają przychodzić maile
//
// Zmiany: escapowanie HTML (wcześniej ktoś mógł wstrzyknąć HTML/linki do Twojej skrzynki),
// limity długości, walidacja e-maila, wymagane potwierdzenie zapoznania się z Polityką prywatności,
// pole-pułapka na boty. Serwer NIE zapisuje danych — trafiają tylko do Twojej skrzynki.

const nodemailer = require('nodemailer');

const LIMITS = { name: 100, email: 150, phone: 30, company: 120, service: 150, budget: 60, deadline: 60, source: 60, message: 5000 };

function clean(v, max) {
  if (typeof v !== 'string') return '';
  return v.trim().slice(0, max);
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const body = req.body || {};

  // pole-pułapka: ludzie go nie widzą, boty wypełniają
  if (body.website) return res.status(200).json({ success: true });

  const d = {};
  Object.keys(LIMITS).forEach(function (k) { d[k] = clean(body[k], LIMITS[k]); });

  if (!d.name || !d.email || !d.message) {
    return res.status(400).json({ error: 'Uzupełnij imię, e-mail i wiadomość.' });
  }
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(d.email)) {
    return res.status(400).json({ error: 'Podaj poprawny adres e-mail.' });
  }
  if (body.privacyAck !== true) {
    return res.status(400).json({ error: 'Potwierdź zapoznanie się z Polityką prywatności.' });
  }

  const rows = [
    ['Imię i nazwisko', d.name], ['Email', d.email], ['Telefon', d.phone], ['Firma', d.company],
    ['Usługa', d.service], ['Budżet', d.budget], ['Termin', d.deadline], ['Skąd nas zna', d.source],
  ].filter(function (r) { return r[1]; })
   .map(function (r) {
     return '<tr><td style="padding:10px 0;border-bottom:1px solid #1e1e1e;color:#888;width:140px;">' + r[0] +
       '</td><td style="padding:10px 0;border-bottom:1px solid #1e1e1e;color:#fff;">' + esc(r[1]) + '</td></tr>';
   }).join('');

  const html =
    '<div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#0e0e0e;color:#e8e8e8;padding:32px;border-radius:4px;">' +
    '<div style="font-size:24px;font-weight:700;color:#d4f000;margin-bottom:24px;">MAX SPATIAL CRAFT</div>' +
    '<div style="font-size:18px;font-weight:600;margin-bottom:24px;color:#fff;">Nowe zapytanie z formularza</div>' +
    '<table style="width:100%;border-collapse:collapse;">' + rows + '</table>' +
    '<div style="margin-top:24px;color:#888;margin-bottom:8px;">Wiadomość:</div>' +
    '<div style="background:#141414;padding:16px;border-left:3px solid #d4f000;color:#e8e8e8;line-height:1.7;">' +
    esc(d.message).replace(/\n/g, '<br>') + '</div>' +
    '<div style="margin-top:24px;font-size:11px;color:#888;">Wysłano z formularza na maxspatialcraft.com. ' +
    'Nadawca potwierdził zapoznanie się z Polityką prywatności. Usuń wiadomość, gdy sprawa się zakończy i nie będzie potrzebna.</div>' +
    '</div>';

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_PASS },
  });

  try {
    await transporter.sendMail({
      from: '"MAX SPATIAL CRAFT" <' + process.env.GMAIL_USER + '>',
      to: process.env.CONTACT_EMAIL || process.env.GMAIL_USER,
      replyTo: d.email,
      subject: ('Nowe zapytanie od ' + d.name + ' — ' + (d.service || 'formularz kontaktowy')).replace(/[\r\n]+/g, ' '),
      html: html,
    });
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('Mail error:', err.message);
    return res.status(500).json({ error: 'Nie udało się wysłać wiadomości. Napisz bezpośrednio na maxspatialcraft@gmail.com.' });
  }
};
