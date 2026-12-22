/* AloChef free tools. Plain JS, no libraries. Every tool recalculates on input. */
(function () {
  'use strict';
  var USD0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0, minimumFractionDigits: 0 });
  var USD2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2, minimumFractionDigits: 2 });
  var N1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
  var N2 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  function fin(n) { return isFinite(n) ? n : 0; }
  function m0(n) { n = Math.round(fin(n)); return USD0.format(n === 0 ? 0 : n); }
  function m2(n) { n = Math.round(fin(n) * 100) / 100; return USD2.format(n === 0 ? 0 : n); }
  function n1(n) { return N1.format(fin(n)); }
  function n2(n) { return N2.format(fin(n)); }
  function pc(n, d) { if (!isFinite(n)) return 'n/a'; return (n * 100).toFixed(d == null ? 1 : d) + '%'; }
  function el(id) { return document.getElementById(id); }
  function num(x) { var n = parseFloat(String(x == null ? '' : x).replace(/[,$%\s]/g, '')); return isFinite(n) ? n : 0; }
  function val(id) { var e = el(id); return e ? num(e.value) : 0; }
  function str(id) { var e = el(id); return e ? String(e.value).trim() : ''; }
  function set(id, t) { var e = el(id); if (e) e.textContent = t; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function plural(n, one, many) { return n1(n) + ' ' + (Math.abs(n - 1) < 1e-9 ? one : many); }
  function live(root, fn) {
    root.addEventListener('input', fn);
    root.addEventListener('change', fn);
    root.addEventListener('submit', function (e) { e.preventDefault(); fn(); });
    fn();
  }
  function words(t) { t = String(t).trim(); return t ? t.split(/\s+/).length : 0; }
  function isoPlus(days) { var d = new Date(); d.setDate(d.getDate() + days); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function prettyDate(s) {
    if (!s) return '';
    var p = s.split('-'); if (p.length !== 3) return s;
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }

  /* copy and print, shared */
  function flash(btn, msg) {
    if (!btn) return;
    var old = btn.getAttribute('data-label') || btn.textContent;
    btn.setAttribute('data-label', old);
    btn.textContent = msg;
    setTimeout(function () { btn.textContent = old; }, 1600);
  }
  function copyText(text, btn) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.className = 'sr-only';
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      flash(btn, ok ? 'Copied' : 'Select and copy');
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { flash(btn, 'Copied'); }, fallback);
    } else { fallback(); }
  }
  function printHTML(html) {
    var r = el('printRoot');
    if (!r) { r = document.createElement('div'); r.id = 'printRoot'; document.body.appendChild(r); }
    r.innerHTML = html;
    document.body.classList.add('print-doc');
    var done = function () { document.body.classList.remove('print-doc'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
    setTimeout(done, 1500);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy-target]');
    if (b) {
      var t = el(b.getAttribute('data-copy-target'));
      if (t) copyText(t.getAttribute('data-text') || t.innerText || t.textContent, b);
    }
  });

  var T = {};

  /* 1. Missed call revenue */
  T.missed = function (r) {
    live(r, function () {
      var c = val('mcCalls'), p = val('mcMissed') / 100, s = val('mcOrders') / 100, t = val('mcTicket'), d = Math.min(val('mcDays'), 7);
      var missed = c * p, lost = missed * s, wk = lost * t * d, mo = wk * 52 / 12, yr = wk * 52;
      set('mcMonth', m0(mo)); set('mcWeek', m0(wk)); set('mcYear', m0(yr));
      set('mcLostDay', n1(lost)); set('mcLostMonth', n1(lost * d * 52 / 12));
      set('mcSay', 'You miss about ' + plural(missed, 'call', 'calls') + ' a day. If ' + pc(s, 0) + ' of those callers wanted to order, that’s ' + plural(lost, 'lost order', 'lost orders') + ' a day and about ' + m0(yr) + ' a year walking to the next restaurant.');
      set('mcFormula', n1(c) + ' calls × ' + pc(p, 0) + ' missed × ' + pc(s, 0) + ' orders × ' + m2(t) + ' × ' + n1(d) + ' days = ' + m0(wk) + ' a week. Month = week × 52 ÷ 12.');
    });
  };

  /* 2. AI answering ROI, real AloChef pricing */
  T.roi = function (r) {
    live(r, function () {
      var o = val('roOrders'), t = val('roTicket'), m = Math.min(val('roMissed'), 90) / 100;
      var rec = m > 0 ? o * m / (1 - m) : 0, recRev = rec * t, allRev = (o + rec) * t;
      var entry = 99 + 0.05 * allRev, unl = 399;
      var netE = recRev - entry, netU = recRev - unl;
      var best = entry <= unl ? 'Entry' : 'Unlimited', bestCost = Math.min(entry, unl), bestNet = recRev - bestCost;
      var perDay = recRev / 30;
      var payDays = perDay > 0 ? bestCost / perDay : Infinity;
      var be = t > 0 ? 6000 / t : 0;
      var needU = t > 0 ? Math.ceil(unl / t) : 0;
      var needE = t > 0 ? Math.ceil((99 + 0.05 * o * t) / (0.95 * t)) : 0;
      set('roBig', m0(bestNet)); set('roBigCap', 'a month on ' + best + ', after the plan cost');
      set('roRec', n1(rec)); set('roRecRev', m0(recRev));
      set('roEntry', m2(entry)); set('roUnl', m2(unl));
      set('roNetE', m0(netE)); set('roNetU', m0(netU));
      set('roNeedE', needE + ' orders'); set('roNeedU', needU + ' orders');
      set('roBE', Math.ceil(be) + ' phone orders a month');
      set('roPay', isFinite(payDays) ? (payDays <= 30 ? 'about ' + n1(payDays) + ' days of recovered orders' : 'not inside a month at these numbers') : 'no recovered orders at 0% missed');
      var say = 'At ' + pc(m, 0) + ' missed, you’re losing about ' + plural(rec, 'order', 'orders') + ' a month (' + m0(recRev) + '). ';
      say += best === 'Unlimited' ? 'At ' + n1(o + rec) + ' phone orders a month you’re past the ' + Math.ceil(be) + ' order break even, so Unlimited at $399 costs less than Entry.' : 'Below ' + Math.ceil(be) + ' phone orders a month, Entry at $99 plus 5% costs less than Unlimited.';
      say += bestNet > 0 ? ' Either way the first 30 days are free.' : ' At these numbers the plan costs more than it recovers, so the honest answer is to wait.';
      set('roSay', say);
      set('roFormula', 'Missed orders = ' + n1(o) + ' × ' + pc(m, 0) + ' ÷ ' + pc(1 - m, 0) + ' = ' + n1(rec) + '. Entry = $99 + 5% × ' + m0(allRev) + ' = ' + m2(entry) + '.');
    });
  };

  /* 3. After hours revenue */
  T.afterhours = function (r) {
    live(r, function () {
      var h = Math.min(val('ahHours'), 24), c = val('ahCalls'), s = val('ahOrders') / 100, n = val('ahNever') / 100, t = val('ahTicket'), d = Math.min(val('ahDays'), 7);
      var calls = h * c, lost = calls * s * n, wk = lost * t * d, mo = wk * 52 / 12, yr = wk * 52;
      set('ahMonth', m0(mo)); set('ahYear', m0(yr)); set('ahWeek', m0(wk));
      set('ahCallsDay', n1(calls)); set('ahLostMonth', n1(lost * d * 52 / 12));
      set('ahSay', 'About ' + plural(calls, 'call', 'calls') + ' a day reach a closed restaurant. ' + pc(s, 0) + ' want to order and ' + pc(n, 0) + ' of those never call back, so roughly ' + plural(lost * d * 52 / 12, 'order', 'orders') + ' a month go somewhere else.');
      set('ahFormula', n1(h) + ' hours × ' + n1(c) + ' calls × ' + pc(s, 0) + ' orders × ' + pc(n, 0) + ' never call back × ' + m2(t) + ' × ' + n1(d) + ' days = ' + m0(wk) + ' a week.');
    });
  };

  /* 4. Phone greeting generator */
  T.greeting = function (r) {
    var out = el('grOut');
    live(r, function () {
      var name = str('grName') || 'our restaurant', hours = str('grHours'), site = str('grSite'), hol = str('grHoliday'), holH = str('grHolidayHours'),
        back = str('grBack'), cat = str('grCatering'), sp = el('grSpanish') && el('grSpanish').checked;
      var online = site ? ' You can also order online at ' + site + '.' : '';
      var S = [
        ['Open hours, line busy', 'Thanks for calling ' + name + '. We’re helping other guests and we’ll be with you in a moment. Please stay on the line.' + online],
        ['After hours', 'Thanks for calling ' + name + '. We’re closed right now. Our hours are ' + (hours || 'posted on our website') + '.' + (site ? ' You can order ahead any time at ' + site + '.' : '') + ' Leave your name and number and we’ll call you back when we open.'],
        ['Holiday', 'Thanks for calling ' + name + '. For ' + (hol || 'the holiday') + ', we’re ' + (holH || 'keeping special hours') + '. ' + (back ? 'Regular hours return ' + back + '. ' : '') + 'Thank you for calling, and happy holidays from all of us.'],
        ['Busy night', 'Thanks for calling ' + name + '. It’s a full house tonight and everyone is cooking or serving. Stay on the line and we’ll pick up as soon as a hand is free.' + (site ? ' To skip the wait, order at ' + site + '.' : '')],
        ['Catering', 'Thanks for calling ' + name + ' catering. Please leave your name, number, event date and guest count, and we’ll call you back ' + (cat || 'within one business day') + '. We look forward to feeding your group.'],
        ['AI answering service', 'Thanks for calling ' + name + '. I’m the ordering assistant. I can take your pickup order, answer questions about our menu and hours, or pass a message to the team.' + (sp ? ' Para español, solo hábleme en español.' : '') + ' What can I get started for you?']
      ];
      var h = '';
      S.forEach(function (x, i) {
        var w = words(x[1]), sec = Math.round(w / 2.5);
        h += '<article class="t-card"><h3>' + esc(x[0]) + '</h3><p class="t-script" id="grS' + i + '">' + esc(x[1]) + '</p>' +
          '<p class="t-meta">' + w + ' words · about ' + sec + ' seconds spoken' + (sec > 20 ? ' · trim it' : '') + '</p>' +
          '<div class="t-actions"><button class="btn btn-outline btn-sm" type="button" data-copy-target="grS' + i + '">Copy script</button></div></article>';
      });
      out.innerHTML = h;
    });
  };

  /* 5. Review reply generator */
  T.reviews = function (r) {
    var out = el('rvOut');
    var TOPIC = {
      phone: ['we didn’t pick up when you called', 'your call went unanswered', 'you couldn’t reach us by phone'],
      wait: ['you waited longer than you should have', 'the wait was too long', 'your food took too long to reach you'],
      wrong: ['your order wasn’t right', 'we got your order wrong', 'something was missing or wrong in your order'],
      cold: ['your food arrived cold', 'your food wasn’t hot when it reached you', 'your meal wasn’t at the temperature it should be'],
      rude: ['a member of our team was rude to you', 'you weren’t treated with the respect you deserve', 'the way you were spoken to fell short'],
      general: ['your visit fell short', 'we let you down', 'your experience wasn’t what it should be'],
      great: ['you had a great visit', 'you enjoyed your meal', 'you had a good time with us']
    };
    var FIX = {
      phone: ['We’re changing how we cover the phone during the rush so this doesn’t keep happening.', 'Every missed call is a guest we should have helped, and we’re fixing how calls get answered at peak times.', 'We’ve shared this with the team and we’re putting better phone coverage in place.'],
      wait: ['We’re looking at how we pace orders on busy nights so guests aren’t left waiting.', 'I’ve shared this with the kitchen and front of house so we can set honest wait times.', 'We should have told you how long it would take, and we’re working on that.'],
      wrong: ['We’re tightening how we read orders back and check bags before they go out.', 'I’ve walked the team through this so every order gets checked against the ticket.', 'We’d like to make it right on your next order.'],
      cold: ['We’re looking at how long food sits before it goes out, and how we pack it.', 'I’ve talked with the kitchen about timing so food leaves hot.', 'Hot food is the least you should expect, and we’re fixing it.'],
      rude: ['That’s not how we treat guests, and I’m addressing it with the team directly.', 'I take this seriously and I’m following up with the staff involved.', 'Everyone who walks in or calls deserves kindness, and we’ll do better.'],
      general: ['I’ve shared your feedback with the team so we can improve.', 'Your notes help us get better, and we’re acting on them.', 'We’d like the chance to show you a better visit.'],
      great: ['We’ll pass your kind words to the kitchen and the floor.', 'Reviews like this make the team’s week, and I’ll be sure they see it.', 'We’re glad it showed, and the team will love hearing it.']
    };
    live(r, function () {
      var name = str('rvName') || 'our restaurant', guest = str('rvGuest'), stars = val('rvStars') || 5, topic = str('rvTopic') || 'great',
        sign = str('rvSign'), contact = str('rvContact');
      var hi = guest ? 'Hi ' + guest + ', ' : 'Hi there, ';
      var low = stars <= 2, mid = stars === 3, good = topic === 'great';
      var tp = TOPIC[topic] || TOPIC.general, fx = FIX[topic] || FIX.general;
      var drafts = [];
      for (var i = 0; i < 3; i++) {
        var open, body, close;
        if (good && stars >= 4) {
          open = [hi + 'thank you for the ' + stars + ' stars! ', hi + 'thanks so much for taking the time to write this. ', hi + 'this made our day. '][i];
          body = ['We’re so glad ' + tp[i] + ' at ' + name + '. ', 'It means a lot to hear ' + tp[i] + '. ', 'Hearing ' + tp[i] + ' is exactly why we do this. '][i] + fx[i];
          close = [' We hope to see you again soon.', ' Come back and see us any time.', ' See you next time!'][i];
        } else if (good) {
          open = [hi + 'thank you for the feedback. ', hi + 'thanks for writing this. ', hi + 'we appreciate you sharing this. '][i];
          body = 'We’re glad parts of your visit worked for you, but ' + stars + ' stars tells us something was missing. ' + ['We’d like to know what would have made it a five star visit.', 'If you’re willing, tell us what we could have done better.', 'Your honest notes help us get it right.'][i];
          close = contact ? ' You can reach us at ' + contact + '.' : ' Feel free to message us any time.';
        } else {
          open = low ? [hi + 'I’m sorry ' + tp[i] + '. ', hi + 'thank you for telling us, and I apologize that ' + tp[i] + '. ', hi + 'this isn’t the experience we want for anyone, and I’m sorry ' + tp[i] + '. '][i]
            : [hi + 'thanks for the honest review. I’m sorry ' + tp[i] + '. ', hi + 'we appreciate the feedback, and I apologize that ' + tp[i] + '. ', hi + 'thank you for giving us ' + stars + ' stars and for being straight with us about how ' + tp[i] + '. '][i];
          if (stars >= 4 && !low && !mid) open = [hi + 'thank you for the ' + stars + ' stars, and I’m sorry ' + tp[i] + '. ', hi + 'we’re glad you gave us a good rating, even though ' + tp[i] + '. ', hi + 'thanks for the kind rating. I’m sorry ' + tp[i] + '. '][i];
          body = fx[i];
          close = contact ? [' Please reach out at ' + contact + ' so we can make it right.', ' If you’re open to it, contact us at ' + contact + ' and I’ll take care of you personally.', ' I’d like to talk with you directly. You can reach me at ' + contact + '.'][i]
            : [' We hope you’ll give us another chance.', ' We’d love the chance to make it right next time.', ' Thank you for helping us get better.'][i];
        }
        var txt = open + body + close + (sign ? '\n\n' + sign + ', ' + name : '');
        drafts.push(txt);
      }
      var h = '';
      drafts.forEach(function (d, i) {
        h += '<article class="t-card"><h3>Draft ' + (i + 1) + '</h3><p class="t-script" id="rvD' + i + '">' + esc(d) + '</p><p class="t-meta">' + words(d) + ' words</p>' +
          '<div class="t-actions"><button class="btn btn-outline btn-sm" type="button" data-copy-target="rvD' + i + '">Copy reply</button></div></article>';
      });
      out.innerHTML = h;
    });
  };

  /* 6. Food cost */
  T.foodcost = function (r) {
    live(r, function () {
      var plate = val('fcPlate'), price = val('fcPrice');
      var p = price > 0 ? plate / price : NaN;
      set('fcPct', pc(p)); set('fcGP', m2(price - plate));
      var b = val('fcBegin'), pu = val('fcPurch'), e = val('fcEnd'), s = val('fcSales');
      var cogs = b + pu - e, pp = s > 0 ? cogs / s : NaN, per = str('fcPeriod') || 'month';
      set('fcCogs', m0(cogs)); set('fcPeriodPct', pc(pp));
      set('fcSay', 'This plate runs ' + pc(p) + ' food cost and leaves ' + m2(price - plate) + ' for labor, rent and profit. For the ' + per + ', you used ' + m0(cogs) + ' of food against ' + m0(s) + ' in food sales, a ' + pc(pp) + ' food cost.');
      var diff = (pp - 0.33) * 100;
      set('fcBench', isFinite(diff) ? 'That’s ' + (Math.abs(diff) < 0.5 ? 'right at' : n1(Math.abs(diff)) + ' points ' + (diff > 0 ? 'above' : 'below')) + ' the roughly 33% food cost the National Restaurant Association describes for a typical independent restaurant before the pandemic.' : '');
      set('fcFormula', '(' + m0(b) + ' + ' + m0(pu) + ' − ' + m0(e) + ') ÷ ' + m0(s) + ' = ' + pc(pp));
    });
  };

  /* 7. Menu price */
  function roundUp(p, mode) {
    if (!(p > 0)) return 0;
    var c = Math.round(p * 100) / 100;
    if (mode === '99') { var x = Math.floor(c) + 0.99; return x >= c ? x : x + 1; }
    if (mode === '49') { var f = Math.floor(c); if (f + 0.49 >= c) return f + 0.49; if (f + 0.99 >= c) return f + 0.99; return f + 1.49; }
    if (mode === '25') return Math.ceil(c * 4 - 1e-9) / 4;
    if (mode === '1') return Math.ceil(c - 1e-9);
    return c;
  }
  T.menuprice = function (r) {
    live(r, function () {
      var cost = val('mpCost'), method = str('mpMethod'), tgt = val('mpTarget') / 100, mult = val('mpMult'), mode = str('mpRound');
      el('mpTargetWrap').hidden = method !== 'pct';
      el('mpMultWrap').hidden = method !== 'mult';
      var raw = method === 'pct' ? (tgt > 0 ? cost / tgt : 0) : cost * mult;
      var price = roundUp(raw, mode), fc = price > 0 ? cost / price : NaN;
      set('mpPrice', m2(price)); set('mpRaw', m2(raw)); set('mpActual', pc(fc)); set('mpProfit', m2(price - cost)); set('mpMarkup', n2(cost > 0 ? price / cost : 0) + '×');
      set('mpSay', 'Charge ' + m2(price) + '. That puts this dish at ' + pc(fc) + ' food cost and leaves ' + m2(price - cost) + ' a plate before labor and overhead.');
      set('mpFormula', method === 'pct' ? m2(cost) + ' ÷ ' + pc(tgt, 0) + ' = ' + m2(raw) + ', rounded up to ' + m2(price) : m2(cost) + ' × ' + n2(mult) + ' = ' + m2(raw) + ', rounded up to ' + m2(price));
    });
  };

  /* 8. Recipe cost, repeatable ingredient rows */
  T.recipe = function (r) {
    var rows = el('rcRows'), tpl = el('rcTpl');
    function calc() {
      var total = 0;
      rows.querySelectorAll('.t-line').forEach(function (row) {
        var g = function (k) { return num(row.querySelector('[data-f=' + k + ']').value); };
        var price = g('price'), qty = g('qty'), used = g('used'), y = g('yield') / 100;
        var c = qty > 0 && y > 0 ? price / qty * used / y : 0;
        total += c;
        row.querySelector('.t-cost').textContent = m2(c);
      });
      var serv = val('rcServ'), tgt = val('rcTarget') / 100;
      var per = serv > 0 ? total / serv : 0, menu = tgt > 0 ? per / tgt : 0;
      set('rcTotal', m2(total)); set('rcPer', m2(per)); set('rcMenu', m2(menu));
      set('rcSay', 'The full batch costs ' + m2(total) + '. Split ' + n1(serv) + ' ways that’s ' + m2(per) + ' a serving, so a ' + pc(tgt, 0) + ' food cost means a menu price near ' + m2(menu) + '.');
    }
    r.addEventListener('click', function (e) {
      if (e.target.closest('.t-x')) { var row = e.target.closest('.t-line'); if (rows.children.length > 1) row.remove(); calc(); }
      if (e.target.closest('#rcAdd')) { rows.appendChild(tpl.content.firstElementChild.cloneNode(true)); calc(); var i = rows.lastElementChild.querySelector('input'); if (i) i.focus(); }
    });
    live(r, calc);
  };

  /* 9. Labor cost */
  T.labor = function (r) {
    live(r, function () {
      var h = val('lbHours'), w = val('lbWage'), sal = val('lbSalary'), bur = val('lbBurden') / 100, s = val('lbSales'), f = val('lbFood');
      var labor = (h * w + sal) * (1 + bur), lp = s > 0 ? labor / s : NaN, prime = s > 0 ? (labor + f) / s : NaN, splh = h > 0 ? s / h : 0;
      set('lbPct', pc(lp)); set('lbCost', m0(labor)); set('lbPrime', pc(prime)); set('lbSplh', m2(splh));
      set('lbSay', 'Labor is ' + m0(labor) + ' on ' + m0(s) + ' in sales, a ' + pc(lp) + ' labor cost. Add food and your prime cost is ' + pc(prime) + ', and each hourly labor hour brings in ' + m2(splh) + ' in sales.');
      var dl = (lp - 0.33) * 100, dp = (prime - 0.66) * 100;
      set('lbBench', isFinite(dl) ? 'Labor is ' + n1(Math.abs(dl)) + ' points ' + (dl >= 0 ? 'above' : 'below') + ' and prime cost ' + n1(Math.abs(dp)) + ' points ' + (dp >= 0 ? 'above' : 'below') + ' the typical independent restaurant figures the National Restaurant Association gives (about 33% labor and 33% food, so about 66% prime).' : '');
      set('lbFormula', '(' + n1(h) + ' h × ' + m2(w) + ' + ' + m0(sal) + ') × ' + (1 + bur).toFixed(2) + ' = ' + m0(labor) + ' ÷ ' + m0(s) + ' = ' + pc(lp));
    });
  };

  /* 10. Delivery commission. Rates checked on each platform's own pricing page, Dec 21, 2026. */
  var PLATFORMS = [
    ['DoorDash Basic', 0.15, 0.06], ['DoorDash Plus', 0.25, 0.06], ['DoorDash Premier', 0.30, 0.06],
    ['Uber Eats Lite', 0.20, 0.07], ['Uber Eats Plus', 0.25, 0.07], ['Uber Eats Premium', 0.30, 0.07],
    ['Grubhub Basic + Grubhub Delivery', 0.15, 0.05], ['Grubhub Plus + Grubhub Delivery', 0.25, 0.15], ['Grubhub All-access + Grubhub Delivery', 0.30, 0.20]
  ];
  var DCOLS = ['Channel and plan', 'Rate', 'Per order', 'Per month', 'Per year', 'You keep a month'];
  function row(name, rate, per, mo, yr, keep, cls) {
    var v = [name, rate, per, mo, yr, keep];
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + v.map(function (x, i) { return '<td' + (i ? ' class="num"' : '') + ' data-label="' + DCOLS[i] + '">' + x + '</td>'; }).join('') + '</tr>';
  }
  T.delivery = function (r) {
    live(r, function () {
      var o = val('dcOrders'), t = val('dcTicket'), pk = Math.min(val('dcPickup'), 100) / 100, gross = o * t;
      var rows = '';
      var dd = null;
      PLATFORMS.forEach(function (p) {
        var rate = p[1] * (1 - pk) + p[2] * pk, per = t * rate, mo = per * o;
        if (p[0] === 'DoorDash Plus') dd = mo;
        rows += row(esc(p[0]), pc(p[1], 0) + ' / ' + pc(p[2], 0), m2(per), m0(mo), m0(mo * 12), m0(gross - mo), '');
      });
      var ae = 99 + 0.05 * gross;
      rows += row('Direct phone order, AloChef Entry', '5% + $99/mo', m2(o > 0 ? ae / o : 0), m0(ae), m0(ae * 12), m0(gross - ae), 'is-you');
      rows += row('Direct phone order, AloChef Unlimited', '$399/mo flat', m2(o > 0 ? 399 / o : 0), m0(399), m0(399 * 12), m0(gross - 399), 'is-you');
      el('dcBody').innerHTML = rows;
      set('dcGross', m0(gross));
      set('dcSay', 'On ' + n1(o) + ' orders a month at ' + m2(t) + ', DoorDash Plus takes about ' + m0(dd) + ' a month. The same orders taken by phone through AloChef Entry cost ' + m0(ae) + ', a difference of ' + m0(dd - ae) + ' a month before card processing and your own delivery costs.');
    });
  };

  /* 11. Tip pool */
  T.tips = function (r) {
    var rows = el('tpRows'), tpl = el('tpTpl');
    function calc() {
      var mode = str('tpMode');
      el('tpPoolWrap').hidden = mode === 'tipout';
      el('tpOutWrap').hidden = mode !== 'tipout';
      el('tpStaffWrap').hidden = mode === 'tipout';
      rows.querySelectorAll('.t-line').forEach(function (row) { row.classList.toggle('no-points', mode !== 'points'); });
      var body = '', foot = '';
      if (mode === 'tipout') {
        var sales = val('toSales'), tips = val('toTips');
        var groups = [['Bussers', val('toBus'), val('toBusN')], ['Bar', val('toBar'), val('toBarN')], ['Kitchen', val('toKit'), val('toKitN')]];
        var out = 0;
        groups.forEach(function (g) {
          var amt = sales * g[1] / 100, n = Math.max(1, Math.round(g[2])); out += amt;
          body += '<tr><td>' + g[0] + '</td><td class="num">' + n2(g[1]) + '% of sales</td><td class="num">' + m2(amt) + '</td><td class="num">' + n + '</td><td class="num">' + m2(amt / n) + '</td></tr>';
        });
        body += '<tr class="is-you"><td>Server keeps</td><td class="num"></td><td class="num">' + m2(tips - out) + '</td><td class="num">1</td><td class="num">' + m2(tips - out) + '</td></tr>';
        el('tpHead').innerHTML = '<tr><th>Who</th><th class="num">Rule</th><th class="num">Total</th><th class="num">People</th><th class="num">Each</th></tr>';
        set('tpSay', 'On ' + m0(sales) + ' in sales the server tips out ' + m2(out) + ' (' + pc(tips > 0 ? out / tips : 0) + ' of their ' + m2(tips) + ' in tips) and keeps ' + m2(tips - out) + '.');
      } else {
        var pool = val('tpPool'), list = [], tot = 0;
        rows.querySelectorAll('.t-line').forEach(function (row) {
          var g = function (k) { return row.querySelector('[data-f=' + k + ']'); };
          var h = num(g('hours').value), p = mode === 'points' ? num(g('points').value) : 1;
          var wt = h * p; tot += wt;
          list.push([g('name').value || 'Staff', g('role').value, h, p, wt]);
        });
        list.forEach(function (x) {
          var share = tot > 0 ? pool * x[4] / tot : 0;
          body += '<tr><td>' + esc(x[0]) + '</td><td>' + esc(x[1]) + '</td><td class="num">' + n2(x[2]) + '</td>' + (mode === 'points' ? '<td class="num">' + n2(x[3]) + '</td>' : '') + '<td class="num">' + m2(share) + '</td></tr>';
        });
        el('tpHead').innerHTML = '<tr><th>Name</th><th>Role</th><th class="num">Hours</th>' + (mode === 'points' ? '<th class="num">Points</th>' : '') + '<th class="num">Payout</th></tr>';
        var unit = tot > 0 ? pool / tot : 0;
        set('tpSay', mode === 'points' ? 'The pool pays ' + m2(unit) + ' per point hour across ' + n2(tot) + ' point hours.' : 'The pool pays ' + m2(unit) + ' per hour worked across ' + n2(tot) + ' hours.');
        foot = '<tr><td>Total</td><td></td><td class="num"></td>' + (mode === 'points' ? '<td></td>' : '') + '<td class="num">' + m2(pool) + '</td></tr>';
      }
      el('tpBody').innerHTML = body; el('tpFoot').innerHTML = foot;
    }
    r.addEventListener('click', function (e) {
      if (e.target.closest('.t-x')) { var row = e.target.closest('.t-line'); if (rows.children.length > 1) row.remove(); calc(); }
      if (e.target.closest('#tpAdd')) { rows.appendChild(tpl.content.firstElementChild.cloneNode(true)); calc(); var i = rows.lastElementChild.querySelector('input'); if (i) i.focus(); }
    });
    live(r, calc);
  };

  /* 12. Pour cost */
  T.pour = function (r) {
    live(r, function () {
      var cost = val('pcBottle'), size = str('pcSize'), oz = size === 'custom' ? val('pcOz') : num(size) / 29.5735;
      el('pcOzWrap').hidden = size !== 'custom';
      var pour = val('pcPour'), other = val('pcOther'), price = val('pcPrice'), tgt = val('pcTarget') / 100;
      var perOz = oz > 0 ? cost / oz : 0, drink = perOz * pour + other, pct = price > 0 ? drink / price : NaN, tp = tgt > 0 ? drink / tgt : 0, pours = pour > 0 ? oz / pour : 0;
      set('pcPct', pc(pct)); set('pcDrink', m2(drink)); set('pcPerOz', m2(perOz)); set('pcPours', n1(pours)); set('pcTp', m2(tp)); set('pcProfit', m2(price - drink));
      set('pcSay', 'Each drink costs ' + m2(drink) + ' to pour, so at ' + m2(price) + ' your pour cost is ' + pc(pct) + '. To hit ' + pc(tgt, 0) + ', price it at ' + m2(tp) + '.');
      set('pcFormula', m2(cost) + ' ÷ ' + n2(oz) + ' oz = ' + m2(perOz) + '/oz × ' + n2(pour) + ' oz + ' + m2(other) + ' = ' + m2(drink) + ' ÷ ' + m2(price) + ' = ' + pc(pct));
    });
  };

  /* 13. Catering quantity */
  T.cateringqty = function (r) {
    live(r, function () {
      var g = val('cqGuests'), ap = num(str('cqAppetite')) || 1, mains = Math.max(1, Math.round(val('cqMains'))), sides = Math.max(0, Math.round(val('cqSides'))), buf = 1 + val('cqBuffer') / 100;
      var capM = val('cqCapMain') || 1, capS = val('cqCapSide') || 1, capR = val('cqCapRice') || 1;
      var k = g * ap * buf;
      var perMain = 6 / mains, perSide = sides >= 3 ? 3 : 4;
      var items = [];
      for (var i = 1; i <= mains; i++) items.push(['Main ' + i, perMain, k * perMain / 16, capM]);
      items.push(['Rice or other starch', 5, k * 5 / 16, capR]);
      for (var j = 1; j <= sides; j++) items.push(['Side ' + j, perSide, k * perSide / 16, capS]);
      var body = '', trays = 0;
      items.forEach(function (x) {
        var t = Math.ceil(x[2] / x[3] - 1e-9); trays += t;
        body += '<tr><td>' + x[0] + '</td><td class="num">' + n1(x[1] * ap) + ' oz</td><td class="num">' + n1(x[2]) + ' lb</td><td class="num">' + t + '</td></tr>';
      });
      body += '<tr><td>Rolls or bread</td><td class="num">1.5 pieces</td><td class="num">' + Math.ceil(g * 1.5 * buf) + ' pieces</td><td class="num"></td></tr>';
      if (el('cqDessert').checked) body += '<tr><td>Dessert</td><td class="num">1 piece</td><td class="num">' + Math.ceil(g * buf) + ' pieces</td><td class="num"></td></tr>';
      el('cqBody').innerHTML = body;
      set('cqTrays', trays + ' half trays');
      set('cqSay', 'For ' + n1(g) + ' guests, plan about ' + n1(k * 6 / 16) + ' lb of cooked main dishes in total and ' + trays + ' half trays of hot food, including a ' + pc(buf - 1, 0) + ' cushion for seconds.');
    });
  };

  /* 14. Catering pricing */
  T.cateringprice = function (r) {
    live(r, function () {
      var g = val('cpGuests'), food = val('cpFood'), lh = val('cpLaborH'), lr = val('cpLaborR'), rent = val('cpRent'), del = val('cpDel'), oh = val('cpOver') / 100, mg = Math.min(val('cpMargin'), 90) / 100;
      var labor = lh * lr, direct = food + labor + rent + del, over = direct * oh, cost = direct + over;
      var price = mg < 1 ? cost / (1 - mg) : 0, pp = g > 0 ? price / g : 0, ppR = Math.ceil(pp * 4 - 1e-9) / 4, quote = ppR * g;
      set('cpPP', m2(ppR)); set('cpQuote', m2(quote)); set('cpCost', m2(cost)); set('cpProfit', m2(quote - cost)); set('cpRaw', m2(pp)); set('cpFoodPct', pc(quote > 0 ? food / quote : NaN));
      set('cpSay', 'Your costs come to ' + m2(cost) + '. To keep ' + pc(mg, 0) + ' of the price as profit, charge ' + m2(ppR) + ' a guest, rounded up to the quarter, for a ' + m2(quote) + ' quote.');
      set('cpFormula', '(' + m0(food) + ' food + ' + m0(labor) + ' labor + ' + m0(rent) + ' rentals + ' + m0(del) + ' delivery) × ' + (1 + oh).toFixed(2) + ' = ' + m2(cost) + ' ÷ ' + (1 - mg).toFixed(2) + ' = ' + m2(price) + ' ÷ ' + n1(g) + ' guests');
    });
  };

  /* 15. Catering quote */
  T.quote = function (r) {
    if (!el('qtValid').value) el('qtValid').value = isoPlus(14);
    if (!el('qtDate').value) el('qtDate').value = isoPlus(30);
    var lastText = '', lastHTML = '';
    live(r, function () {
      var biz = str('qtBiz') || 'Your restaurant', bc = str('qtBizContact'), client = str('qtClient'), ev = str('qtEvent'), date = str('qtDate'), g = val('qtGuests'),
        valid = str('qtValid'), svc = val('qtSvc') / 100, tax = val('qtTax') / 100, dep = val('qtDep') / 100, notes = str('qtNotes');
      var addons = [];
      for (var a = 1; a <= 3; a++) { var an = str('qtA' + a), ap = val('qtA' + a + 'p'), at = str('qtA' + a + 't'); if (an && ap) addons.push([an, ap, at]); }
      var tiers = [];
      for (var i = 1; i <= 3; i++) { var tn = str('qtT' + i), tp = val('qtT' + i + 'p'), td = str('qtT' + i + 'd'); if (tn && tp) tiers.push([tn, tp, td]); }
      var H = '<div class="doc"><h3>' + esc(biz) + '</h3>' + (bc ? '<p>' + esc(bc) + '</p>' : '') + '<h4>Catering quote</h4><div class="doc-grid">' +
        (client ? '<p><strong>Prepared for:</strong> ' + esc(client) + '</p>' : '') + (ev ? '<p><strong>Event:</strong> ' + esc(ev) + '</p>' : '') +
        '<p><strong>Event date:</strong> ' + esc(prettyDate(date)) + '</p><p><strong>Guests:</strong> ' + n1(g) + '</p>' +
        '<p><strong>Valid until:</strong> ' + esc(prettyDate(valid)) + '</p></div>';
      var X = biz + (bc ? '\n' + bc : '') + '\n\nCATERING QUOTE\n' + (client ? 'Prepared for: ' + client + '\n' : '') + (ev ? 'Event: ' + ev + '\n' : '') +
        'Event date: ' + prettyDate(date) + '\nGuests: ' + n1(g) + '\nValid until: ' + prettyDate(valid) + '\n';
      var summary = [];
      tiers.forEach(function (t) {
        var food = t[1] * g, rowsH = '<tr><td>' + esc(t[0]) + ' package, ' + n1(g) + ' guests × ' + m2(t[1]) + '</td><td class="num">' + m2(food) + '</td></tr>', rowsX = '  ' + t[0] + ' package, ' + n1(g) + ' guests x ' + m2(t[1]) + ': ' + m2(food) + '\n';
        var sub = food;
        addons.forEach(function (x) {
          var amt = x[2] === 'pp' ? x[1] * g : x[1]; sub += amt;
          var lbl = x[0] + (x[2] === 'pp' ? ' (' + m2(x[1]) + ' per guest)' : '');
          rowsH += '<tr><td>' + esc(lbl) + '</td><td class="num">' + m2(amt) + '</td></tr>'; rowsX += '  ' + lbl + ': ' + m2(amt) + '\n';
        });
        var s = sub * svc, tx = (sub + s) * tax, tot = sub + s + tx, d = tot * dep;
        summary.push([t[0], tot, g > 0 ? tot / g : 0]);
        H += '<div class="doc-tier"><h4>' + esc(t[0]) + ' · ' + m2(t[1]) + ' per guest</h4>' + (t[2] ? '<p>' + esc(t[2]) + '</p>' : '') +
          '<table><tbody>' + rowsH + '<tr><td>Subtotal</td><td class="num">' + m2(sub) + '</td></tr>' +
          (svc ? '<tr><td>Service charge ' + pc(svc, 1) + '</td><td class="num">' + m2(s) + '</td></tr>' : '') +
          (tax ? '<tr><td>Sales tax ' + pc(tax, 2) + '</td><td class="num">' + m2(tx) + '</td></tr>' : '') +
          '<tr class="doc-total"><td>Total</td><td class="num">' + m2(tot) + '</td></tr>' +
          (dep ? '<tr><td>Deposit to confirm, ' + pc(dep, 0) + '</td><td class="num">' + m2(d) + '</td></tr>' : '') + '</tbody></table></div>';
        X += '\n' + t[0].toUpperCase() + ', ' + m2(t[1]) + ' per guest\n' + (t[2] ? t[2] + '\n' : '') + rowsX + '  Subtotal: ' + m2(sub) + '\n' +
          (svc ? '  Service charge ' + pc(svc, 1) + ': ' + m2(s) + '\n' : '') + (tax ? '  Sales tax ' + pc(tax, 2) + ': ' + m2(tx) + '\n' : '') +
          '  TOTAL: ' + m2(tot) + '\n' + (dep ? '  Deposit to confirm, ' + pc(dep, 0) + ': ' + m2(d) + '\n' : '');
      });
      if (notes) { H += '<h4>Notes</h4><p>' + esc(notes) + '</p>'; X += '\nNotes: ' + notes + '\n'; }
      H += '<p class="t-src">Prices are good until ' + esc(prettyDate(valid)) + '. Final guest count due 7 days before the event.</p></div>';
      X += '\nPrices are good until ' + prettyDate(valid) + '. Final guest count due 7 days before the event.\n';
      el('qtDoc').innerHTML = tiers.length ? H : '<p class="t-say">Add at least one package with a name and a per guest price.</p>';
      el('qtText').setAttribute('data-text', X);
      lastText = X; lastHTML = H;
      set('qtSay', summary.map(function (s) { return s[0] + ': ' + m2(s[1]) + ' total, ' + m2(s[2]) + ' a guest all in'; }).join('. ') + (summary.length ? '.' : ''));
    });
    el('qtPrint').addEventListener('click', function () { printHTML(lastHTML); });
  };

  /* 16. BEO */
  function lines(id) { return str(id).split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }
  function pairs(id) { return lines(id).map(function (l) { var i = l.indexOf('|'); return i < 0 ? [l, ''] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }); }
  T.beo = function (r) {
    if (!el('bDate').value) el('bDate').value = isoPlus(21);
    var lastHTML = '';
    live(r, function () {
      var F = function (id) { return esc(str(id)); };
      var g = val('bGuests'), pp = val('bPP'), depo = val('bDeposit'), tot = g * pp, today = isoPlus(0);
      var no = 'BEO ' + (str('bDate') || today).replace(/-/g, '') + '-' + (Math.round(g) || 0);
      var tl = pairs('bTimeline'), menu = pairs('bMenu');
      var H = '<div class="doc"><div class="doc-grid"><div><h3>' + (F('bBiz') || 'Your restaurant') + '</h3><p>Banquet event order</p></div><div><p><strong>' + esc(no) + '</strong></p><p>Issued ' + esc(prettyDate(today)) + '</p></div></div>' +
        '<h4>Event</h4><div class="doc-grid">' +
        '<p><strong>Event:</strong> ' + F('bEvent') + '</p><p><strong>Client:</strong> ' + F('bClient') + '</p>' +
        '<p><strong>Contact:</strong> ' + F('bPhone') + '</p><p><strong>Date:</strong> ' + esc(prettyDate(str('bDate'))) + '</p>' +
        '<p><strong>Time:</strong> ' + F('bStart') + ' to ' + F('bEnd') + '</p><p><strong>Guaranteed guests:</strong> ' + n1(g) + '</p>' +
        '<p><strong>Location:</strong> ' + F('bVenue') + '</p><p><strong>Service style:</strong> ' + F('bStyle') + '</p></div>' +
        '<h4>Timeline</h4><table><thead><tr><th>Time</th><th>What happens</th></tr></thead><tbody>' + tl.map(function (x) { return '<tr><td class="num">' + esc(x[0]) + '</td><td>' + esc(x[1]) + '</td></tr>'; }).join('') + '</tbody></table>' +
        '<h4>Menu and quantities</h4><table><thead><tr><th>Item</th><th class="num">Quantity</th></tr></thead><tbody>' + menu.map(function (x) { return '<tr><td>' + esc(x[0]) + '</td><td class="num">' + esc(x[1]) + '</td></tr>'; }).join('') + '</tbody></table>' +
        '<h4>Allergies and dietary notes</h4><p class="doc-alert">' + (F('bAllergy') || 'None reported. Confirm with the client before the event.') + '</p>' +
        '<h4>Staffing</h4>' + lines('bStaff').map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') +
        '<h4>Rentals and equipment</h4>' + lines('bRentals').map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') +
        '<h4>Billing</h4><table><tbody><tr><td>' + n1(g) + ' guests × ' + m2(pp) + '</td><td class="num">' + m2(tot) + '</td></tr>' +
        '<tr><td>Deposit received</td><td class="num">' + m2(depo) + '</td></tr><tr class="doc-total"><td>Balance due ' + esc(F('bDue')) + '</td><td class="num">' + m2(tot - depo) + '</td></tr></tbody></table>' +
        '<p class="t-src">Food and service total before tax, service charge and any add ons not listed above.</p>' +
        (str('bNotes') ? '<h4>Notes</h4><p>' + F('bNotes') + '</p>' : '') +
        '<div class="doc-sign"><div>Client signature and date</div><div>Catering manager signature and date</div></div></div>';
      var X = (str('bBiz') || 'Your restaurant') + '\nBANQUET EVENT ORDER ' + no + '\n\nEvent: ' + str('bEvent') + '\nClient: ' + str('bClient') + '\nContact: ' + str('bPhone') +
        '\nDate: ' + prettyDate(str('bDate')) + '\nTime: ' + str('bStart') + ' to ' + str('bEnd') + '\nGuaranteed guests: ' + n1(g) + '\nLocation: ' + str('bVenue') + '\nService style: ' + str('bStyle') +
        '\n\nTIMELINE\n' + tl.map(function (x) { return '  ' + x[0] + '  ' + x[1]; }).join('\n') +
        '\n\nMENU\n' + menu.map(function (x) { return '  ' + x[0] + (x[1] ? ': ' + x[1] : ''); }).join('\n') +
        '\n\nALLERGIES\n  ' + (str('bAllergy') || 'None reported') + '\n\nSTAFFING\n' + lines('bStaff').map(function (l) { return '  ' + l; }).join('\n') +
        '\n\nRENTALS\n' + lines('bRentals').map(function (l) { return '  ' + l; }).join('\n') +
        '\n\nBILLING\n  ' + n1(g) + ' guests x ' + m2(pp) + ': ' + m2(tot) + '\n  Deposit received: ' + m2(depo) + '\n  Balance due ' + str('bDue') + ': ' + m2(tot - depo) +
        (str('bNotes') ? '\n\nNOTES\n  ' + str('bNotes') : '') + '\n\nClient signature: ____________________  Date: ________\nCatering manager: ____________________  Date: ________\n';
      el('bDoc').innerHTML = H; el('bText').setAttribute('data-text', X); lastHTML = H;
    });
    el('bPrint').addEventListener('click', function () { printHTML(lastHTML); });
  };

  /* 17. SEO audit. Calls the AloChef audit service; never invents a score. */
  T.seo = function (r) {
    var btn = el('saRun'), msg = el('saMsg'), out = el('saOut');
    var LABEL = { name: 'Name on Google', address: 'Address', rating: 'Rating', reviewCount: 'Reviews', userRatingCount: 'Reviews', photoCount: 'Photos', primaryCategory: 'Primary category', primaryType: 'Primary category', hours: 'Hours listed', hoursPresent: 'Hours listed', phone: 'Phone', phonePresent: 'Phone listed', website: 'Website', websitePresent: 'Website listed' };
    function show(t) { msg.textContent = t; }
    function fmt(v) { if (v === true) return 'Yes'; if (v === false) return 'No'; if (v == null || v === '') return 'Not found'; return String(v); }
    function render(d) {
      var score = Math.max(0, Math.min(100, Math.round(d.score)));
      set('saScore', String(score));
      set('saScoreCap', score >= 85 ? 'out of 100. Strong. Keep it fresh.' : score >= 65 ? 'out of 100. Solid, with clear fixes below.' : 'out of 100. Real room to win more map calls.');
      var L = d.listing && typeof d.listing === 'object' ? d.listing : {}, lh = '';
      Object.keys(L).forEach(function (k) { var v = L[k]; if (v !== null && typeof v === 'object') return; lh += '<tr><td>' + esc(LABEL[k] || k) + '</td><td>' + esc(fmt(v)) + '</td></tr>'; });
      el('saListing').innerHTML = lh || '<tr><td colspan="2">No Google listing details came back.</td></tr>';
      var rank = { fail: 0, warn: 1, pass: 2 };
      var checks = d.checks.slice().filter(function (c) { return c && c.label; });
      var ch = '';
      checks.forEach(function (c) {
        var st = (c.status === 'pass' || c.status === 'warn' || c.status === 'fail') ? c.status : 'warn';
        ch += '<li class="sa-item"><div class="sa-top"><span>' + esc(c.label) + '</span><span class="sa-pill ' + st + '">' + (st === 'pass' ? 'Pass' : st === 'warn' ? 'Needs work' : 'Missing') + '</span></div>' +
          (c.detail ? '<p>' + esc(c.detail) + '</p>' : '') + (st !== 'pass' && c.fix ? '<p><strong>Fix:</strong> ' + esc(c.fix) + '</p>' : '') + '</li>';
      });
      el('saChecks').innerHTML = ch;
      var fixes = checks.filter(function (c) { return c.status !== 'pass' && c.fix; }).sort(function (a, b) { var ra = a.status in rank ? rank[a.status] : 1, rb = b.status in rank ? rank[b.status] : 1; return ra - rb; }).slice(0, 5);
      el('saFixes').innerHTML = fixes.length ? fixes.map(function (c) { return '<li>' + esc(c.fix) + '</li>'; }).join('') : '<li>Nothing urgent. Keep adding photos and replying to reviews.</li>';
      out.hidden = false;
      show('');
    }
    r.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = str('saName'), city = str('saCity'), site = str('saSite');
      if (!name || !city) { show('Type your restaurant name and city to run the audit.'); return; }
      if (site && !/^https?:\/\//i.test(site)) site = 'https://' + site;
      var body = { name: name, city: city }; if (site) body.website = site;
      btn.disabled = true; out.hidden = true; show('Running the audit. This usually takes a few seconds.');
      var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 30000);
      fetch('/api/seo-audit', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
        .then(function (res) { if (!res.ok) throw new Error('status ' + res.status); return res.json(); })
        .then(function (d) { if (!d || typeof d.score !== 'number' || !isFinite(d.score) || !Array.isArray(d.checks)) throw new Error('shape'); render(d); })
        .catch(function () { show('The audit service is warming up, try again in a moment. We only show a score when a real audit runs, so nothing is shown yet.'); })
        .then(function () { clearTimeout(tm); btn.disabled = false; });
    });
  };

  /* Addendum 1. Pizza dough, baker's percentages */
  function grams(g) { g = fin(g); return (Math.abs(g) >= 100 ? g.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : g.toFixed(2)) + ' g'; }
  function kilos(g) { return (fin(g) / 1000).toFixed(3) + ' kg'; }
  T.dough = function (r) {
    live(r, function () {
      var n = Math.max(0, Math.round(val('dgBalls'))), w = val('dgWeight'), loss = val('dgLoss') / 100;
      var parts = [['Flour', 100], ['Water', val('dgHyd')], ['Yeast', val('dgYeast')], ['Salt', val('dgSalt')], ['Sugar', val('dgSugar')], ['Oil', val('dgOil')]];
      var sumPct = 0; parts.forEach(function (p) { sumPct += p[1]; });
      var total = n * w * (1 + loss), flour = sumPct > 0 ? total / (sumPct / 100) : 0;
      var rows = '', lines = [], check = 0;
      parts.forEach(function (p, i) {
        if (i > 3 && p[1] <= 0) return;
        var g = flour * p[1] / 100; check += g;
        rows += '<tr><td data-label="Ingredient">' + p[0] + '</td><td class="num" data-label="Baker’s %">' + n2(p[1]) + '%</td><td class="num" data-label="Grams">' + grams(g) + '</td><td class="num" data-label="Kilograms">' + kilos(g) + '</td><td class="num" data-label="Per ball">' + (n > 0 ? grams(g / n) : 'n/a') + '</td></tr>';
        lines.push(p[0] + ': ' + grams(g) + ' (' + n2(p[1]) + '%)');
      });
      rows += '<tr class="is-you"><td data-label="Ingredient">Total dough</td><td class="num" data-label="Baker’s %">' + n2(sumPct) + '%</td><td class="num" data-label="Grams">' + grams(check) + '</td><td class="num" data-label="Kilograms">' + kilos(check) + '</td><td class="num" data-label="Per ball">' + (n > 0 ? grams(check / n) : 'n/a') + '</td></tr>';
      el('dgBody').innerHTML = rows;
      set('dgTotal', grams(total)); set('dgTotalCap', kilos(total) + ' for ' + plural(n, 'ball', 'balls') + (loss > 0 ? ', including ' + pc(loss, 1) + ' for loss' : ''));
      set('dgSay', 'Weigh ' + grams(flour) + ' of flour for ' + plural(n, 'ball', 'balls') + ' at ' + n1(w) + ' g. Every other ingredient is a percent of that flour weight, so the dough is the same at any batch size.');
      set('dgFormula', 'Flour = ' + grams(total) + ' ÷ (' + n2(sumPct) + '% ÷ 100) = ' + grams(flour) + '. Each ingredient = flour × its percent.');
      set('dgCopy', 'Dough for ' + plural(n, 'ball', 'balls') + ' at ' + n1(w) + ' g. ' + lines.join('. ') + '. Total ' + grams(total) + '. Made with the free AloChef pizza dough calculator, alochef.ai/tools/pizza-dough-calculator');
    });
  };

  /* Addendum 2. Pizzeria opening cost, planning ranges */
  T.opencost = function (r) {
    var plan = {}; try { plan = JSON.parse(el('ocPlan').getAttribute('data-plan')); } catch (e) { plan = {}; }
    function fill() {
      var p = plan[str('ocType')]; if (!p) return;
      var bo = p[str('ocSpace')] || p.bo2, eq = p[str('ocEquip')] || p.eqN;
      el('ocBoLo').value = bo[0]; el('ocBoHi').value = bo[1]; el('ocEqLo').value = eq[0]; el('ocEqHi').value = eq[1];
      el('ocPosLo').value = p.pos[0]; el('ocPosHi').value = p.pos[1]; el('ocInvLo').value = p.inv[0]; el('ocInvHi').value = p.inv[1];
      el('ocStaff').value = p.staff;
    }
    ['ocType', 'ocSpace', 'ocEquip'].forEach(function (id) { el(id).addEventListener('change', fill); });
    function k(n) { return Math.round(fin(n) / 1000) * 1000; }
    live(r, function () {
      var size = val('ocSize'), dep = val('ocRent') * val('ocDep'), train = val('ocStaff') * val('ocHours') * val('ocWage'), cont = val('ocCont') / 100;
      var items = [
        ['Build out', size * val('ocBoLo'), size * val('ocBoHi'), n1(size) + ' sq ft × ' + m0(val('ocBoLo')) + ' to ' + m0(val('ocBoHi'))],
        ['Equipment', val('ocEqLo'), val('ocEqHi'), str('ocEquip') === 'eqU' ? 'Used or refurbished' : 'New'],
        ['Rent deposit', dep, dep, m0(val('ocRent')) + ' × ' + n1(val('ocDep')) + ' months'],
        ['Permits and licenses', val('ocPermLo'), val('ocPermHi'), 'Planning range'],
        ['POS hardware and setup', val('ocPosLo'), val('ocPosHi'), 'Planning range'],
        ['Opening inventory', val('ocInvLo'), val('ocInvHi'), 'Planning range'],
        ['Staff training', train, train, n1(val('ocStaff')) + ' × ' + n1(val('ocHours')) + ' h × ' + m2(val('ocWage'))],
        ['Launch marketing', val('ocMktLo'), val('ocMktHi'), 'Planning range']];
      var lo = 0, hi = 0, rows = '';
      items.forEach(function (it) {
        var a = Math.min(it[1], it[2]), b = Math.max(it[1], it[2]); lo += a; hi += b;
        rows += '<tr><td data-label="Line item">' + it[0] + '<br><span class="t-hint">' + esc(it[3]) + '</span></td><td class="num" data-label="Low">' + m0(a) + '</td><td class="num" data-label="High">' + m0(b) + '</td></tr>';
      });
      var cLo = lo * cont, cHi = hi * cont, tLo = lo + cLo, tHi = hi + cHi;
      rows += '<tr><td data-label="Line item">Contingency<br><span class="t-hint">' + pc(cont, 0) + ' of the subtotal</span></td><td class="num" data-label="Low">' + m0(cLo) + '</td><td class="num" data-label="High">' + m0(cHi) + '</td></tr>';
      rows += '<tr class="is-you"><td data-label="Line item">Total, rounded</td><td class="num" data-label="Low">' + m0(k(tLo)) + '</td><td class="num" data-label="High">' + m0(k(tHi)) + '</td></tr>';
      el('ocBody').innerHTML = rows;
      set('ocTotal', m0(k(tLo)) + ' to ' + m0(k(tHi)));
      set('ocTotalCap', 'before working capital, ' + (plan[str('ocType')] ? plan[str('ocType')].label.toLowerCase() : '') + ', ' + n1(size) + ' sq ft');
      var big = items.slice().sort(function (x, y) { return y[2] - x[2]; })[0];
      set('ocSay', 'Plan on roughly ' + m0(k(tLo)) + ' to ' + m0(k(tHi)) + ' to open, plus working capital for the first months. The biggest line is ' + big[0].toLowerCase() + ', so that is the quote to get first.');
      set('ocFormula', 'Subtotal ' + m0(lo) + ' to ' + m0(hi) + ' + ' + pc(cont, 0) + ' contingency = ' + m0(tLo) + ' to ' + m0(tHi) + ', rounded to the nearest $1,000.');
    });
  };

  /* Addendum 3. Review catch up */
  function needFor(R, N, T, a) { // smallest whole x with (R*N + a*x)/(N + x) >= T
    if (R >= T - 1e-9) return 0;
    if (a <= T + 1e-9) return Infinity;
    return Math.max(0, Math.ceil(N * (T - R) / (a - T) - 1e-9));
  }
  T.catchup = function (r) {
    live(r, function () {
      var comp = str('cuMode') === 'comp';
      el('cuTargetWrap').hidden = comp; el('cuCompWrap').hidden = !comp; el('cuCompNWrap').hidden = !comp;
      var R = Math.min(Math.max(val('cuRating'), 1), 5), N = Math.max(0, Math.round(val('cuCount'))), a = Math.min(Math.max(val('cuAvg'), 1), 5), pace = val('cuPace');
      var T0 = comp ? val('cuCompR') : val('cuTarget'); T0 = Math.min(Math.max(T0, 1), 5);
      var x = needFor(R, N, T0, a);
      var pass = comp && isFinite(x) ? (R > T0 + 1e-9 ? 0 : Math.floor(N * (T0 - R) / (a - T0) + 1e-9) + 1) : x;
      if (comp && R >= T0 - 1e-9 && R <= T0 + 1e-9) pass = a > T0 ? 1 : Infinity;
      var goal = comp ? pass : x;
      if (!isFinite(goal)) {
        set('cuNeed', 'Not reachable'); set('cuNeedCap', 'new reviews averaging ' + n2(a) + ' stars can’t lift you to ' + n2(T0));
        ['cuWeeks', 'cuDate', 'cuNewCount', 'cuNewRating'].forEach(function (id) { set(id, 'n/a'); });
        set('cuSay', 'If new reviews average ' + n2(a) + ' stars, your rating can only move toward ' + n2(a) + ', never past it. Raise the experience first, then the review count.');
        set('cuFormula', 'x = ' + N + ' × (' + n2(T0) + ' − ' + n2(R) + ') ÷ (' + n2(a) + ' − ' + n2(T0) + '), and the bottom is zero or negative.');
        set('cuShare', ''); return;
      }
      var weeks = pace > 0 ? goal / pace : Infinity, newN = N + goal, newR = newN > 0 ? (R * N + a * goal) / newN : R;
      var d = new Date(); if (isFinite(weeks)) d.setDate(d.getDate() + Math.ceil(weeks * 7));
      set('cuNeed', goal.toLocaleString('en-US')); set('cuNeedCap', goal === 0 ? 'you’re already there' : 'new ' + (a === 5 ? '5 star' : n2(a) + ' star average') + ' reviews to ' + (comp ? 'pass ' + n2(T0) + ' stars' : 'reach ' + n2(T0) + ' stars'));
      set('cuWeeks', goal === 0 ? '0' : isFinite(weeks) ? n1(weeks) + ' weeks' : 'add a weekly pace');
      set('cuDate', goal === 0 ? 'Today' : isFinite(weeks) ? d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'n/a');
      set('cuNewCount', newN.toLocaleString('en-US')); set('cuNewRating', newR.toFixed(2) + ' stars');
      var say;
      if (goal === 0) say = 'You’re at ' + n2(R) + ' stars, already at or above ' + n2(T0) + '. Keep the pace up so it stays there.';
      else {
        say = 'From ' + n2(R) + ' stars and ' + N + ' reviews, you need ' + goal + ' new reviews averaging ' + n2(a) + ' stars to ' + (comp ? 'pass the competitor at ' + n2(T0) : 'reach ' + n2(T0)) + '.';
        if (isFinite(weeks)) say += ' At ' + n1(pace) + ' a week that’s about ' + n1(weeks) + ' weeks.';
        if (comp) { var cn = Math.round(val('cuCompN')); say += ' You’d have ' + newN + ' reviews to their ' + cn + (newN >= cn ? ', so you’d lead on count too.' : ', so they’d still have more reviews.'); }
      }
      set('cuSay', say);
      set('cuFormula', 'x = ' + N + ' × (' + n2(T0) + ' − ' + n2(R) + ') ÷ (' + n2(a) + ' − ' + n2(T0) + ') = ' + n2(N * (T0 - R) / (a - T0)) + (comp ? ', then the next whole review to pass them = ' + goal : ', rounded up = ' + goal) + '.');
      set('cuShare', goal === 0 ? '' : 'Our goal: ' + goal + ' new 5 star reviews to ' + (comp ? 'pass ' + n2(T0) + ' stars' : 'reach ' + n2(T0) + ' stars on Google') + (isFinite(weeks) ? '. That’s ' + n1(pace) + ' a week for ' + n1(weeks) + ' weeks.' : '.') + ' Math from the free AloChef review catch up calculator, alochef.ai/tools/review-catch-up-calculator');
    });
  };

  /* Addendum 4. Restaurant break even */
  T.breakeven = function (r) {
    live(r, function () {
      var fixed = val('beRent') + val('beLabor') + val('beOther'), cm = 1 - val('beFood') / 100 - val('beVar') / 100, t = val('beTicket'), days = Math.min(Math.max(val('beDays'), 1), 31), s = val('beSales');
      if (cm <= 1e-9) { cm = Math.max(cm, 0);
        ['beMonth', 'beDay', 'beOrders', 'beOrdersMo', 'beCMo', 'beNow'].forEach(function (id) { set(id, 'n/a'); }); set('beCM', pc(cm, 0));
        set('beSay', 'Food and variable costs take every dollar of sales, so no amount of sales breaks even. Lower the food cost or raise prices first.');
        set('beFormula', 'Kept from each $1 = 1 − ' + pc(val('beFood') / 100, 1) + ' − ' + pc(val('beVar') / 100, 1) + ' = ' + pc(cm, 1) + '.'); return;
      }
      var mo = fixed / cm, day = mo / days, ord = t > 0 ? Math.ceil(day / t - 1e-9) : 0, ordMo = t > 0 ? Math.ceil(mo / t - 1e-9) : 0, now = s * cm - fixed;
      set('beMonth', m0(mo)); set('beDay', m2(day)); set('beOrders', t > 0 ? ord.toLocaleString('en-US') : 'add a ticket'); set('beOrdersMo', t > 0 ? ordMo.toLocaleString('en-US') : 'n/a');
      set('beCM', m2(cm)); set('beCMo', m2(t * cm));
      set('beNow', s > 0 ? (now >= 0 ? m0(now) + ' profit' : m0(-now) + ' short') : 'skipped');
      var say = 'You need about ' + m0(mo) + ' a month, ' + m0(day) + ' a day over ' + n1(days) + ' days' + (t > 0 ? ', which is ' + ord + ' orders a day at ' + m2(t) + '.' : '.');
      if (s > 0) say += now >= 0 ? ' At ' + m0(s) + ' a month you clear break even by ' + m0(now) + '.' : ' At ' + m0(s) + ' a month you’re ' + m0(-now) + ' short of covering your costs.';
      set('beSay', say);
      set('beFormula', m0(fixed) + ' fixed ÷ ' + n2(cm) + ' kept per $1 = ' + m0(mo) + ' a month. ' + m0(mo) + ' ÷ ' + n1(days) + ' days = ' + m2(day) + (t > 0 ? ' ÷ ' + m2(t) + ' = ' + n2(day / t) + ' orders, rounded up to ' + ord + '.' : '.'));
    });
  };

  document.querySelectorAll('[data-tool]').forEach(function (root) {
    var f = T[root.getAttribute('data-tool')];
    if (f) { try { f(root); } catch (e) { if (window.console) console.error(e); } }
  });
})();
