'use strict';

/* ===== TELEGRAM BOT CONFIG ===== */
// Token and Chat ID are stored in Vercel Environment Variables (never in client code)
// Vercel Dashboard → Project → Settings → Environment Variables:
//   TG_TOKEN   = your bot token from @BotFather
//   TG_CHAT_ID = your group chat id (negative number, e.g. -1001234567890)

async function sendToTelegram(text) {
  // Завжди відправляємо на Vercel API — працює з будь-якого домену
  const apiUrl = 'https://lacar.vercel.app/api/send';

  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    const data = await res.json();
    if (!data.ok) {
      console.error('Telegram error:', data.error || data);
    }
    return data.ok;
  } catch (e) {
    console.error('Fetch error:', e);
    return false;
  }
}

/* ===== ANALYTICS & LOCALE HELPERS ===== */
const IS_RU = (document.documentElement.lang || '').toLowerCase().startsWith('ru');
const TXT = IS_RU ? {
  phoneEmpty: 'Введите номер телефона',
  phoneTooShort: 'Номер слишком короткий (минимум 9 цифр после кода)',
  phoneInvalidCode: 'Неверный код оператора Украины. Пример: +380 50 123 45 67',
  phoneInvalidFormat: 'Проверьте формат номера. Пример: +380..., +373..., +48...',
  phoneFake: 'Похоже на несуществующий номер. Проверьте, пожалуйста',
  orderBtnPrefix: 'Заказать поездку по номеру ',
  sending: 'Отправляем...',
  sent: 'Отправлено',
  sendBtn: 'Отправить',
  orderToastOk: 'Заказ отправлен! Мы свяжемся с вами.',
  orderToastErr: 'Ошибка. Попробуйте ещё раз или напишите напрямую.',
  msgToastOk: 'Сообщение отправлено!',
  msgToastErr: 'Ошибка отправки. Напишите нам напрямую.',
  phonePlaceholder: 'Введите телефон для бронирования',
  contactPhonePlaceholder: 'Введите номер телефона',
  notSpecified: 'Не указано',
  distPrefix: '~',
  distUnit: 'км',
  hourUnit: 'ч',
  countdown: (h, m) => `через ${h} ч ${m} мин`,
} : {
  phoneEmpty: 'Введіть номер телефону',
  phoneTooShort: 'Номер неповний: перевірте кількість цифр',
  phoneInvalidCode: 'Невірний код оператора України. Приклад: +380 50 123 45 67',
  phoneInvalidFormat: 'Перевірте формат номера. Приклад: +380..., +373..., +48...',
  phoneFake: 'Схоже на неіснуючий номер. Перевірте, будь ласка',
  orderBtnPrefix: 'Замовити поїздку за номером ',
  sending: 'Надсилаємо...',
  sent: 'Надіслано',
  sendBtn: 'Відправити',
  orderToastOk: 'Замовлення надіслано! Ми зв\'яжемося з Вами.',
  orderToastErr: 'Помилка. Спробуйте ще раз або напишіть напряму.',
  msgToastOk: 'Повідомлення надіслано!',
  msgToastErr: 'Помилка відправки. Напишіть нам напряму.',
  phonePlaceholder: 'Введіть телефон для бронювання',
  contactPhonePlaceholder: 'Введіть номер телефону',
  notSpecified: 'Не вказано',
  distPrefix: '~',
  distUnit: 'км',
  hourUnit: 'год',
  countdown: (h, m) => `через ${h} год ${m} хв`,
};

function trackEvent(eventName, params) {
  try {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params || {});
    }
    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push(Object.assign({ event: eventName }, params || {}));
    }
  } catch {}
}

/* ===== HELPERS: HTML-escape + International phone validation ===== */
function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const UA_MOBILE_CODES = ['39','50','63','66','67','68','73','75','77','89','91','92','93','94','95','96','97','98','99'];
const MD_LOCAL_PREFIXES = ['60','61','62','64','65','69','76','78','79'];
const KNOWN_COUNTRY_PREFIXES = ['380','373','359','420','421','370','371','372','48','49','40','43','44','39','33','34','31','32','36'];

function normalizePhone(raw) {
  let s = String(raw || '').trim();
  const hasPlus = s.startsWith('+');
  let d = s.replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00') && d.length > 4) {
    return '+' + d.slice(2, 17);
  }
  if (hasPlus) {
    return '+' + d.slice(0, 15);
  }
  if (d.startsWith('380')) return '+' + d.slice(0, 12);
  if (d.startsWith('80') && d.length >= 10) return '+3' + d.slice(0, 11);
  if (d.startsWith('0')) {
    if (d.length === 9 && MD_LOCAL_PREFIXES.includes(d.slice(1, 3))) {
      return '+373' + d.slice(1);
    }
    return '+380' + d.slice(1, 10);
  }
  if (KNOWN_COUNTRY_PREFIXES.some(p => d.startsWith(p))) {
    return '+' + d.slice(0, 15);
  }
  return '+' + d.slice(0, 15);
}

function isGarbageDigits(sub) {
  if (!sub || sub.length < 6) return true;
  if (new Set(sub).size <= 2) return true;
  if (/(\d)\1{4,}/.test(sub)) return true;
  if ('0123456789012345'.includes(sub) || '9876543210987654'.includes(sub)) return true;
  if (sub.length >= 8) {
    const tail = sub.slice(2);
    if (new Set(tail).size <= 2 || '0123456789012345'.includes(tail) || '9876543210987654'.includes(tail)) {
      return true;
    }
  }
  return false;
}

function uaPhoneValidate(value) {
  const raw = String(value || '').trim();
  const rawDigits = raw.replace(/\D/g, '');
  if (!rawDigits) {
    return { ok: false, empty: true, msg: TXT.phoneEmpty };
  }

  const normalized = normalizePhone(raw);
  const d = normalized.slice(1); // digits without '+'

  if (!d || d.startsWith('0')) {
    return { ok: false, partial: true, msg: TXT.phoneInvalidFormat };
  }

  // Ukraine: +380 + 9 digits
  if (d.startsWith('380')) {
    const nat = d.slice(3);
    if (nat.length < 9) return { ok: false, partial: true, msg: TXT.phoneTooShort };
    if (nat.length > 9) return { ok: false, msg: TXT.phoneInvalidFormat };
    if (!UA_MOBILE_CODES.includes(nat.slice(0, 2))) {
      return { ok: false, msg: TXT.phoneInvalidCode };
    }
    if (isGarbageDigits(nat.slice(2)) || isGarbageDigits(nat)) {
      return { ok: false, msg: TXT.phoneFake };
    }
    return { ok: true, value: '+' + d };
  }

  // Moldova: +373 + 8 digits (mobile 6x/7x or landline 2x/3x/5x)
  if (d.startsWith('373')) {
    const nat = d.slice(3);
    if (nat.length < 8) return { ok: false, partial: true, msg: TXT.phoneTooShort };
    if (nat.length > 8) return { ok: false, msg: TXT.phoneInvalidFormat };
    if (!/^[23567]/.test(nat)) return { ok: false, msg: TXT.phoneInvalidFormat };
    if (isGarbageDigits(nat)) return { ok: false, msg: TXT.phoneFake };
    return { ok: true, value: '+' + d };
  }

  // Poland: +48 + 9 digits
  if (d.startsWith('48')) {
    const nat = d.slice(2);
    if (nat.length < 9) return { ok: false, partial: true, msg: TXT.phoneTooShort };
    if (nat.length > 9 || !/^[4-8]/.test(nat)) return { ok: false, msg: TXT.phoneInvalidFormat };
    if (isGarbageDigits(nat)) return { ok: false, msg: TXT.phoneFake };
    return { ok: true, value: '+' + d };
  }

  // Romania: +40 + 9 digits
  if (d.startsWith('40')) {
    const nat = d.slice(2);
    if (nat.length < 9) return { ok: false, partial: true, msg: TXT.phoneTooShort };
    if (nat.length > 9 || !/^[237]/.test(nat)) return { ok: false, msg: TXT.phoneInvalidFormat };
    if (isGarbageDigits(nat)) return { ok: false, msg: TXT.phoneFake };
    return { ok: true, value: '+' + d };
  }

  // Germany: +49 + 10..12 digits
  if (d.startsWith('49')) {
    const nat = d.slice(2);
    if (nat.length < 10) return { ok: false, partial: true, msg: TXT.phoneTooShort };
    if (nat.length > 12 || !/^[1-9]/.test(nat)) return { ok: false, msg: TXT.phoneInvalidFormat };
    if (isGarbageDigits(nat)) return { ok: false, msg: TXT.phoneFake };
    return { ok: true, value: '+' + d };
  }

  // Bulgaria: +359 + 8..9 digits
  if (d.startsWith('359')) {
    const nat = d.slice(3);
    if (nat.length < 8) return { ok: false, partial: true, msg: TXT.phoneTooShort };
    if (nat.length > 9 || !/^[2-9]/.test(nat)) return { ok: false, msg: TXT.phoneInvalidFormat };
    if (isGarbageDigits(nat)) return { ok: false, msg: TXT.phoneFake };
    return { ok: true, value: '+' + d };
  }

  // Other international E.164 numbers: 10..15 digits
  if (d.length < 10) {
    return { ok: false, partial: true, msg: TXT.phoneTooShort };
  }
  if (d.length > 15) {
    return { ok: false, msg: TXT.phoneInvalidFormat };
  }
  if (isGarbageDigits(d.slice(2))) {
    return { ok: false, msg: TXT.phoneFake };
  }
  return { ok: true, value: '+' + d };
}

// Показує/ховає повідомлення про помилку під полем телефону
function uaPhoneShowError(input, msg) {
  const host = input.closest('.footer__contact-row') || input;
  let el = host.nextElementSibling;
  if (!el || !el.classList.contains('phone-error')) {
    el = document.createElement('div');
    el.className = 'phone-error';
    el.setAttribute('role', 'alert');
    el.hidden = true;
    host.insertAdjacentElement('afterend', el);
  }
  if (msg) {
    el.textContent = msg;
    el.hidden = false;
    input.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
  } else {
    el.hidden = true;
    input.classList.remove('is-invalid');
    input.removeAttribute('aria-invalid');
  }
}

/* ===== NEXT TRIP COUNTDOWN (skip when route satisfaction rating is active) ===== */
(function() {
  const infoEl = document.querySelector('.next-trip__info');
  if (!infoEl || infoEl.id === 'satisfactionScore') return;

  const path = window.location.pathname;
  const match = path.match(/(?:\/ru)?\/routes\/([^.]+)\.html/);
  if (!match) return;
  const key = match[1];

  function getCountdown(isoStr) {
    if (!isoStr) return null;
    const diff = new Date(isoStr) - new Date();
    if (diff <= 0) return null;
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    return TXT.countdown(h, m);
  }

  const base = window.location.origin + path.replace(/(?:ru\/)?routes\/.*/, '');

  fetch(base + 'trips.json?_=' + Date.now())
    .then(r => r.json())
    .then(data => {
      const cd = getCountdown(data[key]);
      if (cd) {
        infoEl.textContent = cd;
        setInterval(() => {
          const newCd = getCountdown(data[key]);
          if (newCd) infoEl.textContent = newCd;
        }, 30000);
      }
    })
    .catch(() => {});
})();
const heroVideo = document.getElementById('heroVideo');
if (heroVideo) {
  let reversed = false;

  heroVideo.addEventListener('ended', () => {
    reversed = !reversed;
    // playbackRate = -1 works in Safari; other browsers fall back to simple loop
    try {
      heroVideo.playbackRate = reversed ? -1 : 1;
      heroVideo.play();
    } catch {
      heroVideo.currentTime = 0;
      heroVideo.play();
    }
  });
}

/* ===== PRELOADER ===== */
window.addEventListener('load', () => {
  const preloader = document.getElementById('preloader');
  if (preloader) setTimeout(() => preloader.classList.add('is-hidden'), 400);
});

/* ===== BURGER / MOBILE NAV ===== */
const burger = document.getElementById('burger');
const nav = document.getElementById('nav');

burger?.addEventListener('click', () => {
  const isOpen = burger.classList.toggle('is-open');
  nav?.classList.toggle('is-open', isOpen);
  burger.setAttribute('aria-expanded', String(isOpen));
  document.body.style.overflow = isOpen ? 'hidden' : '';
});

nav?.querySelectorAll('.nav__link').forEach(link => {
  link.addEventListener('click', () => {
    burger?.classList.remove('is-open');
    nav.classList.remove('is-open');
    burger?.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  });
});

/* ===== TOAST ===== */
function showToast(msg) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('is-visible');
  setTimeout(() => toast.classList.remove('is-visible'), 4000);
}

/* ===== FADE-IN ON SCROLL ===== */
const fadeEls = document.querySelectorAll('.service-card, .route-chip');
fadeEls.forEach(el => {
  el.style.opacity = '0';
  el.style.transform = 'translateY(16px)';
  el.style.transition = 'opacity 0.45s ease, transform 0.45s ease';
});

const fadeObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const idx = Array.from(entry.target.parentElement?.children || []).indexOf(entry.target);
      setTimeout(() => {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateY(0)';
      }, idx * 60);
      fadeObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.08 });

fadeEls.forEach(el => fadeObserver.observe(el));

/* ===== FLOATING NAV SCROLL ===== */
document.querySelector('.float-nav__btn--outline')?.addEventListener('click', (e) => {
  const target = document.getElementById('calc') || document.getElementById('faq');
  if (target) {
    e.preventDefault();
    target.scrollIntoView({ behavior: 'smooth' });
  }
  // If no local target (route pages) — let href navigate normally
});

document.querySelector('.float-nav__btn--gold')?.addEventListener('click', (e) => {
  const target = document.getElementById('contacts');
  if (target) {
    e.preventDefault();
    target.scrollIntoView({ behavior: 'smooth' });
  }
});

/* ===== DATE MASK — дд.мм.рррр ===== */
const dateInput = document.getElementById('calcDate');
dateInput?.addEventListener('input', (e) => {
  let v = e.target.value.replace(/\D/g, '').slice(0, 8);
  if (v.length >= 5) v = v.slice(0,2) + '.' + v.slice(2,4) + '.' + v.slice(4);
  else if (v.length >= 3) v = v.slice(0,2) + '.' + v.slice(2);
  e.target.value = v;
  calcUpdate();
});

/* ===== CALCULATOR — LIVE (BIDIRECTIONAL + UK/RU) ===== */
const CANON_CITY = {
  'Київ': 'Київ', 'Киев': 'Київ',
  'Львів': 'Львів', 'Львов': 'Львів',
  'Одеса': 'Одеса', 'Одесса': 'Одеса',
  'Харків': 'Харків', 'Харьков': 'Харків',
  'Дніпро': 'Дніпро', 'Днепр': 'Дніпро',
  'Миколаїв': 'Миколаїв', 'Николаев': 'Миколаїв',
  'Херсон': 'Херсон',
  'Варшава': 'Варшава',
  'Краків': 'Краків', 'Краков': 'Краків',
  'Вроцлав': 'Вроцлав',
  'Гданськ': 'Гданськ', 'Гданьск': 'Гданськ',
  'Бухарест': 'Бухарест',
  'Кишинів': 'Кишинів', 'Кишинёв': 'Кишинів', 'Кишинев': 'Кишинів',
  'Аеропорт Кишинева (KIV)': 'Аеропорт Кишинева (KIV)',
  'Аэропорт Кишинёва (KIV)': 'Аеропорт Кишинева (KIV)',
  'Софія': 'Софія', 'София': 'Софія',
  'Берлін': 'Берлін', 'Берлин': 'Берлін',
};

// Расстояния: from → to в км (симметричный поиск)
const DISTANCES = {
  'Київ':     { 'Варшава':780, 'Краків':740, 'Вроцлав':990, 'Гданськ':1150, 'Бухарест':1050, 'Кишинів':470, 'Аеропорт Кишинева (KIV)':470, 'Софія':1480, 'Берлін':1580 },
  'Львів':    { 'Варшава':540, 'Краків':440, 'Вроцлав':780, 'Гданськ':960,  'Бухарест':1050, 'Кишинів':670, 'Аеропорт Кишинева (KIV)':670, 'Софія':1500, 'Берлін':1370 },
  'Одеса':    { 'Варшава':1200,'Краків':1150,'Вроцлав':1400,'Гданськ':1560, 'Бухарест':430,  'Кишинів':180, 'Аеропорт Кишинева (KIV)':175, 'Софія':1050, 'Берлін':1780 },
  'Харків':   { 'Варшава':1400,'Краків':1350,'Вроцлав':1600,'Гданськ':1760, 'Бухарест':1200, 'Кишинів':730, 'Аеропорт Кишинева (KIV)':730, 'Софія':1650, 'Берлін':1980 },
  'Дніпро':   { 'Варшава':1300,'Краків':1250,'Вроцлав':1500,'Гданськ':1660, 'Бухарест':980,  'Кишинів':610, 'Аеропорт Кишинева (KIV)':610, 'Софія':1550, 'Берлін':1880 },
  'Миколаїв': { 'Кишинів':310, 'Аеропорт Кишинева (KIV)':310 },
  'Херсон':   { 'Кишинів':380, 'Аеропорт Кишинева (KIV)':380 },
};

// Час в пути (часы)
const HOURS = {
  'Київ':     { 'Варшава':14, 'Краків':13, 'Вроцлав':16, 'Гданськ':18, 'Бухарест':16, 'Кишинів':8,  'Аеропорт Кишинева (KIV)':8,  'Софія':22, 'Берлін':24 },
  'Львів':    { 'Варшава':8,  'Краків':7,  'Вроцлав':13, 'Гданськ':15, 'Бухарест':17, 'Кишинів':11, 'Аеропорт Кишинева (KIV)':11, 'Софія':23, 'Берлін':20 },
  'Одеса':    { 'Варшава':18, 'Краків':17, 'Вроцлав':21, 'Гданськ':23, 'Бухарест':7,  'Кишинів':3,  'Аеропорт Кишинева (KIV)':3,  'Софія':16, 'Берлін':26 },
  'Харків':   { 'Варшава':20, 'Краків':19, 'Вроцлав':23, 'Гданськ':25, 'Бухарест':18, 'Кишинів':11, 'Аеропорт Кишинева (KIV)':11, 'Софія':24, 'Берлін':28 },
  'Дніпро':   { 'Варшава':19, 'Краків':18, 'Вроцлав':22, 'Гданськ':24, 'Бухарест':15, 'Кишинів':9,  'Аеропорт Кишинева (KIV)':9,  'Софія':23, 'Берлін':27 },
  'Миколаїв': { 'Кишинів':5,  'Аеропорт Кишинева (KIV)':5 },
  'Херсон':   { 'Кишинів':6,  'Аеропорт Кишинева (KIV)':6 },
};

const PRICE_OVERRIDES = {
  'Київ|Варшава': 880,
  'Одеса|Кишинів': 150,
  'Одеса|Аеропорт Кишинева (KIV)': 180,
};

function getRouteMetrics(rawFrom, rawTo) {
  const from = CANON_CITY[rawFrom] || rawFrom;
  const to   = CANON_CITY[rawTo]   || rawTo;
  if (!from || !to || from === to) return null;

  let km = DISTANCES[from]?.[to];
  let hours = HOURS[from]?.[to];
  let price = PRICE_OVERRIDES[`${from}|${to}`];

  if (km == null) {
    km = DISTANCES[to]?.[from];
    hours = HOURS[to]?.[from];
    price = PRICE_OVERRIDES[`${to}|${from}`];
  }
  if (km == null) return null;
  return { km, hours, price: price ?? km };
}

function calcUpdate() {
  const fromEl = document.getElementById('calcFrom');
  const toEl   = document.getElementById('calcTo');
  const dateEl = document.getElementById('calcDate');
  const passEl = document.getElementById('calcPassengers');
  const result = document.getElementById('ticketResult');
  if (!result) return;

  const fromCity = fromEl?.value;
  const toCity   = toEl?.value;
  const date     = dateEl?.value || '';
  const pax      = parseInt(passEl?.value);

  // Показываем только когда все 4 поля заполнены корректно
  const now = new Date();
  const dateValid = (() => {
    if (!/^\d{2}\.\d{2}\.\d{4}$/.test(date)) return false;
    const [d, m, y] = date.split('.').map(Number);
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return false;
    if (dt < new Date(now.getFullYear(), now.getMonth(), now.getDate())) return false;
    return true;
  })();

  // Highlight date field red if fully typed but invalid
  if (dateEl) {
    const fullyTyped = date.length === 10;
    dateEl.style.borderBottomColor = fullyTyped && !dateValid ? '#e05252' : '';
    dateEl.style.color = fullyTyped && !dateValid ? '#e05252' : '';
  }
  const allFilled = fromCity && toCity && dateValid && pax >= 1;

  if (!allFilled) {
    result.classList.remove('is-visible');
    setTimeout(() => { if (!result.classList.contains('is-visible')) result.hidden = true; }, 350);
    return;
  }

  const metrics = getRouteMetrics(fromCity, toCity);
  if (!metrics) {
    result.classList.remove('is-visible');
    setTimeout(() => { if (!result.classList.contains('is-visible')) result.hidden = true; }, 350);
    return;
  }

  document.getElementById('resDist').textContent  = `${TXT.distPrefix}${metrics.km} ${TXT.distUnit}`;
  document.getElementById('resTime').textContent  = `${TXT.distPrefix}${metrics.hours} ${TXT.hourUnit}`;
  document.getElementById('resPrice').textContent = `${metrics.price} €`;

  if (result.hidden) {
    result.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => result.classList.add('is-visible')));
    trackEvent('calc_result', { from: fromCity, to: toCity, price: metrics.price, passengers: pax });
  }
}

['calcFrom', 'calcTo', 'calcPassengers'].forEach(id => {
  const el = document.getElementById(id);
  el?.addEventListener('change', () => {
    if (el.tagName === 'SELECT') el.classList.toggle('has-value', el.value !== '');
    calcUpdate();
  });
  el?.addEventListener('input', calcUpdate);
});

/* ===== ORDER BUTTON — international phone-to-button flow ===== */
(function() {
  const phoneInput = document.getElementById('ticketPhone');
  const orderBtn   = document.getElementById('ticketOrderBtn');
  const resetBtn   = document.getElementById('ticketResetBtn');
  const phoneWrap  = document.getElementById('ticketOrderPhone');
  if (!phoneInput || !orderBtn) return;

  phoneInput.addEventListener('input', () => {
    const cleaned = phoneInput.value.replace(/[^\d+\s()-]/g, '').slice(0, 20);
    if (phoneInput.value !== cleaned) phoneInput.value = cleaned;

    const digitsLen = cleaned.replace(/\D/g, '').length;
    const v = uaPhoneValidate(cleaned);
    if (v.ok) {
      uaPhoneShowError(phoneInput, '');
      phoneWrap.style.display = 'none';
      orderBtn.hidden = false;
      if (resetBtn) resetBtn.hidden = false;
      orderBtn.textContent = TXT.orderBtnPrefix + v.value;
    } else {
      uaPhoneShowError(phoneInput, (!v.partial && digitsLen >= 9) ? v.msg : '');
      phoneWrap.style.display = '';
      orderBtn.hidden = true;
      if (resetBtn) resetBtn.hidden = true;
    }
  });

  phoneInput.addEventListener('blur', () => {
    if (!phoneInput.value.trim()) {
      phoneInput.value = '';
      phoneInput.placeholder = TXT.phonePlaceholder;
      uaPhoneShowError(phoneInput, '');
      return;
    }
    const v = uaPhoneValidate(phoneInput.value);
    if (!v.ok) uaPhoneShowError(phoneInput, v.msg);
  });

  orderBtn.addEventListener('click', async () => {
    const from  = document.getElementById('calcFrom')?.value  || '—';
    const to    = document.getElementById('calcTo')?.value    || '—';
    const date  = document.getElementById('calcDate')?.value  || '—';
    const pax   = document.getElementById('calcPassengers')?.value || '—';
    const price = document.getElementById('resPrice')?.textContent || '—';
    const pv = uaPhoneValidate(phoneInput.value);
    if (!pv.ok) {
      uaPhoneShowError(phoneInput, pv.msg);
      phoneWrap.style.display = '';
      orderBtn.hidden = true;
      showToast(pv.msg);
      return;
    }
    const phone = pv.value;

    const msg = `🚗 <b>Нове замовлення поїздки</b>\n\n`
      + `📍 Маршрут: <b>${escapeHtml(from)} → ${escapeHtml(to)}</b>\n`
      + `📅 Дата: <b>${escapeHtml(date)}</b>\n`
      + `👥 Пасажири: <b>${escapeHtml(pax)}</b>\n`
      + `💶 Ціна: <b>${escapeHtml(price)}</b>\n`
      + `📞 Телефон: <b>${escapeHtml(phone)}</b>`;

    orderBtn.disabled = true;
    orderBtn.textContent = TXT.sending;
    const ok = await sendToTelegram(msg);
    if (ok) {
      trackEvent('generate_lead', { lead_type: 'calculator', from, to, price, passengers: pax });
      showToast(TXT.orderToastOk);
      orderBtn.textContent = TXT.sent;
    } else {
      showToast(TXT.orderToastErr);
      orderBtn.textContent = TXT.orderBtnPrefix + phone;
      orderBtn.disabled = false;
    }
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      ['calcFrom','calcTo','calcDate','calcPassengers'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.value = ''; el.classList.remove('has-value'); }
      });
      const result = document.getElementById('ticketResult');
      if (result) { result.classList.remove('is-visible'); result.hidden = true; }
      phoneInput.value = '';
      phoneInput.placeholder = TXT.phonePlaceholder;
      uaPhoneShowError(phoneInput, '');
      phoneWrap.style.display = '';
      orderBtn.hidden = true;
      resetBtn.hidden = true;
    });
  }
})();

/* ===== LIGHT THEME TOGGLE ===== */
function toggleTheme() {
  const isLight = document.documentElement.classList.toggle('light');
  localStorage.setItem('theme', isLight ? 'light' : 'dark');
  document.body.style.transition = 'background 0.4s ease';
}

// Shake-to-toggle disabled safely without ReferenceError
const SHAKE_TOGGLE_ENABLED = false;
let lastShake = 0;
let lastX = 0, lastY = 0, lastZ = 0;

function handleMotion(e) {
  if (!SHAKE_TOGGLE_ENABLED) return;
  const acc = e.accelerationIncludingGravity;
  if (!acc) return;
  const dx = Math.abs((acc.x || 0) - lastX);
  const dy = Math.abs((acc.y || 0) - lastY);
  const dz = Math.abs((acc.z || 0) - lastZ);
  lastX = acc.x || 0; lastY = acc.y || 0; lastZ = acc.z || 0;

  const shake = dx + dy + dz;
  const now = Date.now();
  if (shake > 80 && now - lastShake > 1200) {
    lastShake = now;
    toggleTheme();
    navigator.vibrate?.(80);
  }
}

if (SHAKE_TOGGLE_ENABLED && typeof DeviceMotionEvent !== 'undefined') {
  if (typeof DeviceMotionEvent.requestPermission === 'function') {
    document.addEventListener('click', async function reqPerm() {
      try {
        const perm = await DeviceMotionEvent.requestPermission();
        if (perm === 'granted') window.addEventListener('devicemotion', handleMotion);
      } catch {}
      document.removeEventListener('click', reqPerm);
    }, { once: true });
  } else {
    window.addEventListener('devicemotion', handleMotion, { passive: true });
  }
}

/* ===== CARS 3D CAROUSEL ===== */
(function() {
  const carousel = document.getElementById('cars3d');
  if (!carousel) return;

  const slides = Array.from(carousel.querySelectorAll('.car-slide'));
  const total = slides.length;
  let active = 0;

  function update() {
    slides.forEach((slide, i) => {
      let diff = i - active;
      if (diff > total / 2) diff -= total;
      if (diff < -total / 2) diff += total;
      if (diff === 0)       slide.dataset.position = '0';
      else if (diff === 1)  slide.dataset.position = '1';
      else if (diff === -1) slide.dataset.position = '-1';
      else                  slide.dataset.position = 'hide';
    });
  }

  slides.forEach((slide, i) => {
    slide.addEventListener('click', () => { active = i; update(); });
  });

  let touchStartX = 0, touchStartTime = 0;
  carousel.addEventListener('touchstart', e => {
    touchStartX = e.touches[0].clientX;
    touchStartTime = Date.now();
  }, { passive: true });
  carousel.addEventListener('touchend', e => {
    const dx = touchStartX - e.changedTouches[0].clientX;
    if (Math.abs(dx) > 40 && Date.now() - touchStartTime < 500) {
      active = (active + (dx > 0 ? 1 : -1) + total) % total;
      update();
    }
  });

  let mouseStartX = 0, isDragging = false;
  carousel.addEventListener('mousedown', e => { mouseStartX = e.clientX; isDragging = true; });
  carousel.addEventListener('mouseup', e => {
    if (!isDragging) return;
    isDragging = false;
    const dx = mouseStartX - e.clientX;
    if (Math.abs(dx) > 40) { active = (active + (dx > 0 ? 1 : -1) + total) % total; update(); }
  });
  carousel.addEventListener('mouseleave', () => { isDragging = false; });

  update();
})();

/* ===== 3D MODEL — swing animation + particles ===== */
(function() {
  const mv = document.getElementById('heroModel');
  const canvas = document.getElementById('heroParticles');
  if (!mv || !canvas) return;

  let swingT = 0;
  let isDragging = false;
  const ctx = canvas.getContext('2d');
  let particles = [];

  function resizeCanvas() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas, { passive: true });

  let goldT = 0;
  let heroVisible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      heroVisible = entries[0]?.isIntersecting ?? true;
    }, { threshold: 0.01 }).observe(mv);
  }

  function swingTick() {
    if (!isDragging && heroVisible && !document.hidden) {
      swingT += 0.012;
      goldT  += 0.022;
      const theta = Math.sin(swingT) * 18;
      const phi   = 90 + Math.sin(swingT * 0.5) * 8;
      mv.cameraOrbit = `${theta}deg ${phi}deg 105%`;
      mv.exposure = 2.8 + Math.sin(goldT) * 1.0;

      if (Math.random() < 0.10) {
        const rect = mv.getBoundingClientRect();
        const cx = rect.left + rect.width  * 0.5 + (Math.random() - 0.5) * rect.width  * 0.6;
        const cy = rect.top  + rect.height * 0.5 + (Math.random() - 0.5) * rect.height * 0.6;
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 1.0 + 0.2;
        particles.push({
          x: cx, y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: Math.random() * 1.0 + 0.5,
          r: 0.4 + Math.random() * 0.8,
          color: Math.random() > 0.5 ? '#e8c56c' : '#f5d67b'
        });
      }
    }
    requestAnimationFrame(swingTick);
  }

  mv.addEventListener('load', () => {
    const model = mv.model;
    if (model) {
      model.materials.forEach(mat => {
        mat.pbrMetallicRoughness.setBaseColorFactor([1.0, 0.78, 0.22, 1.0]);
        mat.pbrMetallicRoughness.setMetallicFactor(1.0);
        mat.pbrMetallicRoughness.setRoughnessFactor(0.15);
      });
    }
    swingTick();
  });

  mv.addEventListener('mousedown',  () => { isDragging = true; });
  mv.addEventListener('touchstart', () => { isDragging = true; }, { passive: true });
  window.addEventListener('mouseup',  () => { isDragging = false; });
  window.addEventListener('touchend', () => { isDragging = false; });

  // Only rotate on drag; no click/tap burst transform or dblclick pan/shift
  mv.addEventListener('dblclick', (e) => {
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true });

  function draw() {
    if (heroVisible && !document.hidden) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles = particles.filter(p => p.life > 0);
      for (const p of particles) {
        p.x  += p.vx;
        p.y  += p.vy;
        p.vy += 0.02;
        p.vx *= 0.99;
        p.life -= 0.012;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life * 0.25);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 4;
        ctx.shadowColor = 'rgba(255,255,255,0.6)';
        ctx.fill();
        ctx.restore();
      }
    }
    requestAnimationFrame(draw);
  }
  draw();
})();

/* ===== PHONE INPUT VALIDATION (INTERNATIONAL) ===== */
(function() {
  const phone = document.getElementById('contactPhone');
  if (!phone) return;

  phone.addEventListener('input', () => {
    const cleaned = phone.value.replace(/[^\d+\s()-]/g, '').slice(0, 20);
    if (phone.value !== cleaned) phone.value = cleaned;

    const digitsLen = cleaned.replace(/\D/g, '').length;
    const v = uaPhoneValidate(cleaned);
    uaPhoneShowError(phone, (!v.ok && !v.partial && digitsLen >= 9) ? v.msg : '');
  });

  phone.addEventListener('blur', () => {
    if (!phone.value.trim()) {
      phone.value = '';
      phone.placeholder = TXT.contactPhonePlaceholder;
      uaPhoneShowError(phone, '');
      return;
    }
    const v = uaPhoneValidate(phone.value);
    if (!v.ok) uaPhoneShowError(phone, v.msg);
    else uaPhoneShowError(phone, '');
  });
})();

/* ===== CONTACT FORM — send to Telegram ===== */
(function() {
  const sendBtn = document.getElementById('contactSendBtn');
  if (!sendBtn) return;

  sendBtn.addEventListener('click', async () => {
    const phoneEl = document.getElementById('contactPhone');
    const name  = (document.getElementById('contactName')?.value  || '').trim().slice(0, 100);
    const msg   = (document.getElementById('contactMsg')?.value   || '').trim().slice(0, 1500);

    const pv = uaPhoneValidate(phoneEl?.value || '');
    if (!pv.ok) {
      if (phoneEl) { uaPhoneShowError(phoneEl, pv.msg); phoneEl.focus(); }
      showToast(pv.msg);
      return;
    }
    const phone = pv.value;

    const text = `📬 <b>Нове повідомлення з сайту</b>\n\n`
      + `👤 Ім'я: <b>${escapeHtml(name) || TXT.notSpecified}</b>\n`
      + `📞 Телефон: <b>${escapeHtml(phone)}</b>\n`
      + (msg ? `💬 Повідомлення: ${escapeHtml(msg)}` : '');

    sendBtn.disabled = true;
    sendBtn.textContent = TXT.sending;
    const ok = await sendToTelegram(text);

    if (ok) {
      trackEvent('generate_lead', { lead_type: 'contact_form' });
      showToast(TXT.msgToastOk);
      sendBtn.textContent = TXT.sent;
      document.getElementById('contactPhone').value = '';
      uaPhoneShowError(document.getElementById('contactPhone'), '');
      document.getElementById('contactName').value  = '';
      document.getElementById('contactMsg').value   = '';
    } else {
      showToast(TXT.msgToastErr);
      sendBtn.textContent = TXT.sendBtn;
      sendBtn.disabled = false;
    }
  });
})();

/* ===== MESSENGER / CONTACT CLICK ANALYTICS ===== */
document.querySelectorAll('.footer__msg-btn, .routes__more, .float-nav__btn--gold, .reviews-head__btn, .avatar-stack, .review-card').forEach(link => {
  link.addEventListener('click', () => {
    const label = link.getAttribute('aria-label') || link.textContent.trim();
    trackEvent('contact_click', { channel: label, href: link.getAttribute('href') || '' });
  });
});

/* ===== 3D FLOATING STAMPS ===== */
(function() {
  const BASE = 'https://raw.githubusercontent.com/CakeBoxDeveloper/lacar/main/postcards/';
  const CARDS = [
    'Card_Berlin.glb','Card_Bujarest.glb','Card_Gdansk.glb',
    'Card_Krakow.glb','Card_Kyiv.glb','Card_Lviv.glb',
    'Card_Odessa.glb','Card_Sofia.glb','Card_Warsaw.glb'
  ];

  const st = document.createElement('style');
  st.textContent = `
    body { position: relative; }
  `;
  document.head.appendChild(st);

  let cardIdx = 0;
  const shuffled = [...CARDS].sort(() => Math.random() - 0.5);
  const nextCard = () => shuffled[cardIdx++ % shuffled.length];

  const rnd    = (a, b) => a + Math.random() * (b - a);
  const rndInt = (a, b) => Math.round(rnd(a, b));

  function addStamp(section, side, posStr, topPct, zIdx) {
    const size = rndInt(200, 280);

    const el = document.createElement('model-viewer');
    el.setAttribute('src', BASE + CARDS[cardIdx % CARDS.length]);
    el.setAttribute('alt', '');
    el.setAttribute('camera-orbit', '0deg 0deg 120%');
    el.setAttribute('field-of-view', '8deg');
    el.setAttribute('orientation', '0deg 0deg -90deg');
    el.setAttribute('disable-zoom', '');
    el.setAttribute('interaction-prompt', 'none');
    el.setAttribute('environment-image', 'neutral');
    el.setAttribute('exposure', '1.3');
    el.setAttribute('shadow-intensity', '0');
    cardIdx++;

    const sectionTop = section.getBoundingClientRect().top + window.scrollY;
    const sectionH   = section.offsetHeight;
    const topPx      = sectionTop + (topPct / 100) * sectionH;

    el.style.cssText = `
      position: absolute;
      width: ${size}px;
      height: ${size}px;
      ${side}: ${posStr};
      top: ${topPx}px;
      transform: translateY(-50%);
      z-index: ${zIdx};
      --progress-bar-height: 0px;
      --progress-bar-color: transparent;
      pointer-events: none;
      opacity: 1;
    `;

    document.body.appendChild(el);

    let tY   = Math.random() * Math.PI * 2;
    let tZ   = Math.random() * Math.PI * 2;
    let tX   = Math.random() * Math.PI * 2;
    let tF   = Math.random() * Math.PI * 2; // float фаза
    const spdY = 0.007 + Math.random() * 0.005;
    const spdZ = 0.005 + Math.random() * 0.004;
    const spdX = 0.006 + Math.random() * 0.004;
    const spdF = 0.004 + Math.random() * 0.003; // float медленнее всего
    const ampY = 4 + Math.random() * 4;  // ±4-8deg
    const ampZ = 4 + Math.random() * 4;  // ±4-8deg
    const ampX = 4 + Math.random() * 4;  // ±4-8deg
    const ampF = 10 + Math.random() * 10; // 10-20px вверх-вниз

    let stampVisible = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        stampVisible = entries[0]?.isIntersecting ?? true;
      }, { rootMargin: '120px' }).observe(el);
    }

    el.addEventListener('load', () => {
      (function tick() {
        if (stampVisible && !document.hidden) {
          tY += spdY;
          tZ += spdZ;
          tX += spdX;
          tF += spdF;
          const theta  = Math.sin(tY) * ampY;
          const phi    = Math.sin(tX) * ampX;
          const rz     = Math.sin(tZ) * ampZ;
          const floatY = Math.sin(tF) * ampF;
          el.style.transform = `translateY(calc(-50% + ${floatY.toFixed(2)}px)) rotateZ(${rz.toFixed(2)}deg)`;
          el.cameraOrbit = `${theta.toFixed(2)}deg ${phi.toFixed(2)}deg 120%`;
        }
        requestAnimationFrame(tick);
      })();
    });
  }

  // 4 columns per side. ALL z:-1 (always behind content).
  // Cols 0,1: near viewport edges (under/mid fade zone)
  // Cols 2,3: closer to content boundary (visible in the gap between fade end and content)
  const COL_DEFS = [
    { posStr: '6px',               zIdx: 0 },
    { posStr: '220px',             zIdx: 0 },
    { posStr: 'calc(50% - 400px)', zIdx: 0 },
    { posStr: 'calc(50% - 320px)', zIdx: 0 },
  ];

  // Collision check — vertical only, within same column+side
  function noCollision(placed, topPct, size, sectionH) {
    const aPx = (topPct / 100) * sectionH;
    for (const p of placed) {
      const bPx = (p.topPct / 100) * sectionH;
      if (Math.abs(aPx - bPx) < (size + p.size) / 2 + 16) return false;
    }
    return true;
  }

  // Skip stamps on mobile (viewport < 769px)
  if (window.innerWidth < 769) return;

  // Skip stamps on route pages — they have their own stamp system
  if (document.body.classList.contains('route-page')) return;

  const targets = [
    { sel: '.hero',   count: 3,  colsOnly: [0, 1] },
    { sel: '#perks',  count: 4,  colsOnly: [0, 1] },
    { sel: '#routes', count: 8,  colsOnly: [0, 1] },
    { sel: '#faq',    count: 8,  colsOnly: [0, 1] },
    { sel: '#cars',   count: 6,  colsOnly: [0, 1] },
    { sel: '#calc',   count: 6,  colsOnly: [0, 1] },
  ];

  targets.forEach(({ sel, count, colsOnly }) => {
    const section = document.querySelector(sel);
    if (!section) return;

    const sectionH = section.offsetHeight || 600;
    const placed = {};
    const availCols = colsOnly
      ? COL_DEFS.filter((_, i) => colsOnly.includes(i))
      : COL_DEFS;

    for (let i = 0; i < count; i++) {
      const col     = availCols[i % availCols.length];
      const topBase = count === 1 ? 50 : 15 + (i / (count - 1)) * 70;

      for (const side of ['left', 'right']) {
        const key = col.posStr + side;
        if (!placed[key]) placed[key] = [];

        for (let attempt = 0; attempt < 15; attempt++) {
          const topPct = topBase + rnd(-9, 9);
          const size   = rndInt(200, 280);
          if (noCollision(placed[key], topPct, size, sectionH)) {
            placed[key].push({ topPct, size });
            addStamp(section, side, col.posStr, topPct, col.zIdx);
            break;
          }
        }
      }
    }
  });

  document.documentElement.style.overflowX = 'hidden';
  document.body.style.overflowX = 'hidden';
})();

/* ===== GEO HIGHLIGHT — підсвічування маршрутів за містом ===== */
(function() {
  // Маппінг: назва міста (en/uk варіанти) → які route-chip підсвічувати
  // Ключ — підрядок який шукаємо в назві href чипа
  const CITY_MAP = {
    // Україна — відправні міста
    'kyiv':       ['kyiv-warsaw','kyiv-berlin','kyiv-bucharest','kyiv-chisinau','kyiv-gdansk','kyiv-krakow','kyiv-sofia','kyiv-wroclaw'],
    'kiev':       ['kyiv-warsaw','kyiv-berlin','kyiv-bucharest','kyiv-chisinau','kyiv-gdansk','kyiv-krakow','kyiv-sofia','kyiv-wroclaw'],
    'київ':       ['kyiv-warsaw','kyiv-berlin','kyiv-bucharest','kyiv-chisinau','kyiv-gdansk','kyiv-krakow','kyiv-sofia','kyiv-wroclaw'],
    'киев':       ['kyiv-warsaw','kyiv-berlin','kyiv-bucharest','kyiv-chisinau','kyiv-gdansk','kyiv-krakow','kyiv-sofia','kyiv-wroclaw'],
    'lviv':       ['lviv-warsaw'],
    'львів':      ['lviv-warsaw'],
    'львов':      ['lviv-warsaw'],
    'odesa':      ['odesa-warsaw','odesa-chisinau','chisinau-odesa','odesa-chisinau-airport','chisinau-airport-odesa'],
    'odessa':     ['odesa-warsaw','odesa-chisinau','chisinau-odesa','odesa-chisinau-airport','chisinau-airport-odesa'],
    'одеса':      ['odesa-warsaw','odesa-chisinau','chisinau-odesa','odesa-chisinau-airport','chisinau-airport-odesa'],
    'одесса':     ['odesa-warsaw','odesa-chisinau','chisinau-odesa','odesa-chisinau-airport','chisinau-airport-odesa'],
    'kherson':    ['kherson-chisinau'],
    'херсон':     ['kherson-chisinau'],
    'kharkiv':    ['kharkiv-chisinau'],
    'харків':     ['kharkiv-chisinau'],
    'харьков':    ['kharkiv-chisinau'],
    'dnipro':     ['dnipro-chisinau'],
    'дніпро':     ['dnipro-chisinau'],
    'днепр':      ['dnipro-chisinau'],
    'mykolaiv':   ['mykolaiv-chisinau'],
    'миколаїв':   ['mykolaiv-chisinau'],
    'николаев':   ['mykolaiv-chisinau'],
    // Країни призначення — підсвічуємо маршрути туди
    'poland':     ['kyiv-warsaw','kyiv-gdansk','kyiv-krakow','kyiv-wroclaw','lviv-warsaw','odesa-warsaw'],
    'warsaw':     ['kyiv-warsaw','lviv-warsaw','odesa-warsaw'],
    'варшава':    ['kyiv-warsaw','lviv-warsaw','odesa-warsaw'],
    'krakow':     ['kyiv-krakow'],
    'kraków':     ['kyiv-krakow'],
    'краків':     ['kyiv-krakow'],
    'краков':     ['kyiv-krakow'],
    'wroclaw':    ['kyiv-wroclaw'],
    'вроцлав':    ['kyiv-wroclaw'],
    'gdansk':     ['kyiv-gdansk'],
    'gdańsk':     ['kyiv-gdansk'],
    'гданськ':    ['kyiv-gdansk'],
    'гданьск':    ['kyiv-gdansk'],
    'berlin':     ['kyiv-berlin'],
    'берлін':     ['kyiv-berlin'],
    'берлин':     ['kyiv-berlin'],
    'bucharest':  ['kyiv-bucharest'],
    'бухарест':   ['kyiv-bucharest'],
    'chisinau':   ['kyiv-chisinau','odesa-chisinau','chisinau-odesa','odesa-chisinau-airport','chisinau-airport-odesa','kharkiv-chisinau','dnipro-chisinau','mykolaiv-chisinau','kherson-chisinau'],
    'chișinău':   ['kyiv-chisinau','odesa-chisinau','chisinau-odesa','odesa-chisinau-airport','chisinau-airport-odesa','kharkiv-chisinau','dnipro-chisinau','mykolaiv-chisinau','kherson-chisinau'],
    'кишинів':    ['kyiv-chisinau','odesa-chisinau','chisinau-odesa','odesa-chisinau-airport','chisinau-airport-odesa','kharkiv-chisinau','dnipro-chisinau','mykolaiv-chisinau','kherson-chisinau'],
    'кишинёв':    ['kyiv-chisinau','odesa-chisinau','chisinau-odesa','odesa-chisinau-airport','chisinau-airport-odesa','kharkiv-chisinau','dnipro-chisinau','mykolaiv-chisinau','kherson-chisinau'],
    'кишинев':    ['kyiv-chisinau','odesa-chisinau','chisinau-odesa','odesa-chisinau-airport','chisinau-airport-odesa','kharkiv-chisinau','dnipro-chisinau','mykolaiv-chisinau','kherson-chisinau'],
    'sofia':      ['kyiv-sofia'],
    'софія':      ['kyiv-sofia'],
    'софия':      ['kyiv-sofia'],
  };

  function highlightRoutes(city, country) {
    const chips = document.querySelectorAll('.route-chip');
    if (!chips.length) return;

    const cityLow    = (city    || '').toLowerCase().trim();
    const countryLow = (country || '').toLowerCase().trim();

    let toHighlight = new Set();

    [cityLow, countryLow].forEach(token => {
      Object.keys(CITY_MAP).forEach(key => {
        if (token.includes(key) || key.includes(token)) {
          CITY_MAP[key].forEach(r => toHighlight.add(r));
        }
      });
    });

    if (!toHighlight.size) return;

    chips.forEach(chip => {
      const href = chip.getAttribute('href') || '';
      const matched = [...toHighlight].some(r => href.includes(r));
      if (matched) {
        chip.classList.add('route-chip--geo');
      }
    });
  }

  // Запрос геолокації — тихо, без блокування
  fetch('https://ipapi.co/json/', { signal: AbortSignal.timeout(4000) })
    .then(r => r.json())
    .then(d => highlightRoutes(d.city, d.country_name))
    .catch(() => {}); // якщо заблоковано — нічого не робимо
})();

/* ===== ROUTE MAP (OSM dark CSS + keyless Esri fallback, no CARTO API key) ===== */
(function() {
  function initRouteMap() {
    const el = document.getElementById('routeMap');
    if (!el || typeof L === 'undefined') return;

    const fromLat = parseFloat(el.dataset.fromLat);
    const fromLng = parseFloat(el.dataset.fromLng);
    const toLat   = parseFloat(el.dataset.toLat);
    const toLng   = parseFloat(el.dataset.toLng);
    const centerLat = parseFloat(el.dataset.centerLat) || (fromLat + toLat) / 2;
    const centerLng = parseFloat(el.dataset.centerLng) || (fromLng + toLng) / 2;
    const mapZoom = parseInt(el.dataset.zoom, 10) || 6;
    const fromName = el.dataset.fromName || '';
    const toName   = el.dataset.toName || '';
    if ([fromLat, fromLng, toLat, toLng].some(Number.isNaN)) return;

    const map = L.map(el, { zoomControl: true, scrollWheelZoom: false });
    const osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 18,
      className: 'osm-dark-tiles'
    }).addTo(map);

    let tileErrors = 0;
    let fallbackLoaded = false;
    osmLayer.on('tileerror', () => {
      tileErrors++;
      if (tileErrors >= 3 && !fallbackLoaded) {
        fallbackLoaded = true;
        map.removeLayer(osmLayer);
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
          attribution: '© Esri',
          maxZoom: 16
        }).addTo(map);
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 16,
          opacity: 0.85
        }).addTo(map);
      }
    });

    const from = [fromLat, fromLng];
    const to   = [toLat, toLng];
    const fromPopup = `<b>${escapeHtml(fromName)}</b>`;
    const toPopup   = `<b>${escapeHtml(toName)}</b>`;
    const markerStyle = { radius: 9, fillColor: '#e8c56c', color: '#fff', weight: 2, fillOpacity: 1 };

    fetch(`https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`)
      .then(res => res.json())
      .then(data => {
        if (!data.routes || !data.routes[0]) throw new Error('no route');
        const coords = data.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
        L.polyline(coords, { color: '#e8c56c', weight: 4, opacity: 0.9 }).addTo(map);
        map.fitBounds(L.latLngBounds(coords), { padding: [24, 24] });
        L.circleMarker(from, markerStyle).addTo(map).bindPopup(fromPopup).openPopup();
        L.circleMarker(to, markerStyle).addTo(map).bindPopup(toPopup);
      })
      .catch(() => {
        map.setView([centerLat, centerLng], mapZoom);
        L.circleMarker(from, markerStyle).addTo(map).bindPopup(fromPopup).openPopup();
        L.circleMarker(to, markerStyle).addTo(map).bindPopup(toPopup);
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initRouteMap);
  } else {
    initRouteMap();
  }
})();

/* ===== SECTION TITLE SCOREBOARD (with off-screen pause + aria-label) ===== */
(function() {
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const titles = document.querySelectorAll('.section__title');
  if (!titles.length) return;

  function splitNode(node, spans) {
    if (node.nodeType === Node.TEXT_NODE) {
      const frag = document.createDocumentFragment();
      for (const ch of node.textContent) {
        if (ch === ' ' || ch === '\n' || ch === '\t') {
          frag.appendChild(document.createTextNode(ch));
        } else {
          const sp = document.createElement('span');
          sp.textContent = ch;
          sp.setAttribute('aria-hidden', 'true');
          sp.style.display = 'inline-block';
          sp.style.transition = 'color 0.2s ease';
          frag.appendChild(sp);
          spans.push(sp);
        }
      }
      node.parentNode.replaceChild(frag, node);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      Array.from(node.childNodes).forEach(child => splitNode(child, spans));
    }
  }

  titles.forEach(title => {
    const plain = title.textContent.replace(/\s+/g, ' ').trim();
    if (plain && !title.getAttribute('aria-label')) {
      title.setAttribute('aria-label', plain);
    }
    const spans = [];
    Array.from(title.childNodes).forEach(child => splitNode(child, spans));
    if (!spans.length || prefersReduced) return;

    let visible = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        visible = entries[0]?.isIntersecting ?? true;
      }, { threshold: 0.05 }).observe(title);
    }

    let idx = 0;
    let lastStep = 0;
    (function tick(now) {
      if (visible && !document.hidden && now - lastStep >= 180) {
        lastStep = now;
        for (let i = 0; i < spans.length; i++) {
          if (i === idx) {
            spans[i].style.color = '#ffffff';
            spans[i].style.filter = 'brightness(1.6)';
            spans[i].style.textShadow = '0 0 18px #ffffff, 0 0 32px rgba(255,224,130,1), 0 0 48px rgba(232,197,108,0.9)';
          } else if (i === (idx - 1 + spans.length) % spans.length) {
            spans[i].style.color = '#ffe599';
            spans[i].style.filter = 'brightness(1.25)';
            spans[i].style.textShadow = '0 0 10px rgba(232,197,108,0.65)';
          } else {
            spans[i].style.color = '#8f722d';
            spans[i].style.filter = '';
            spans[i].style.textShadow = 'none';
          }
        }
        idx = (idx + 1) % spans.length;
      }
      requestAnimationFrame(tick);
    })(0);
  });
})();

/* ===== REVIEWS AUTO-CAROUSEL + INSTAGRAM DOTS (SEAMLESS LOOP) ===== */
(function() {
  const slider = document.getElementById('reviewsSlider');
  if (!slider) return;

  const origCards = Array.from(slider.querySelectorAll('.review-card'));
  const origCount = origCards.length;
  if (!origCount) return;

  // Clone cards for seamless infinite loop (active card always aligns left, next fades right)
  origCards.forEach(c => slider.appendChild(c.cloneNode(true)));
  const allCards = Array.from(slider.querySelectorAll('.review-card'));

  let current = 0;
  let paused = false;

  function setActive(idx) {
    current = ((idx % origCount) + origCount) % origCount;
  }

  function goTo(idx) {
    const target = allCards[idx];
    if (!target) return;
    slider.scrollTo({ left: target.offsetLeft - slider.offsetLeft, behavior: 'smooth' });
    setActive(idx);
    if (idx >= origCount) {
      setTimeout(() => {
        const resetTarget = allCards[idx % origCount];
        if (resetTarget) {
          slider.scrollTo({ left: resetTarget.offsetLeft - slider.offsetLeft, behavior: 'auto' });
        }
      }, 480);
    }
  }

  slider.addEventListener('scroll', () => {
    const loopWidth = allCards[origCount].offsetLeft - allCards[0].offsetLeft;
    if (loopWidth > 0 && slider.scrollLeft >= loopWidth) {
      slider.scrollLeft -= loopWidth;
    }
    const sl = slider.scrollLeft + slider.offsetLeft + 20;
    let best = 0;
    let minDiff = Infinity;
    origCards.forEach((c, i) => {
      const diff = Math.abs(c.offsetLeft - sl);
      if (diff < minDiff) { minDiff = diff; best = i; }
    });
    setActive(best);
  }, { passive: true });

  slider.addEventListener('mouseenter', () => { paused = true; });
  slider.addEventListener('mouseleave', () => { paused = false; });
  slider.addEventListener('touchstart', () => { paused = true; }, { passive: true });
  slider.addEventListener('touchend', () => { setTimeout(() => { paused = false; }, 2500); }, { passive: true });

  let reviewsVisible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      reviewsVisible = entries[0]?.isIntersecting ?? true;
    }, { threshold: 0.05 }).observe(slider);
  }

  setInterval(() => {
    if (paused || !reviewsVisible || document.hidden) return;
    goTo(current + 1);
  }, 4000);
})();
