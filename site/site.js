// Arcanum — живые части поисковых страниц (scripts/gen_site.py подключает файл с defer).
// Карта дня, игра «Угадай карту», отметки открытых карт, переворот карты, плавное появление блоков.
// Без этого файла страницы читаются целиком: он ничего не прячет, пока не запустился.
// Всё состояние — в localStorage браузера посетителя (ключи arcanum-*), на сервер ничего не уходит.
(function () {
  'use strict';

  // Адреса карт: gen_site.py сверяет эти три строки с контентом при каждой сборке
  var MAJORS = 'the-fool the-magician the-high-priestess the-empress the-emperor the-hierophant the-lovers the-chariot strength the-hermit wheel-of-fortune justice the-hanged-man death temperance the-devil the-tower the-star the-moon the-sun judgement the-world'.split(' ');
  var RANKS = 'ace two three four five six seven eight nine ten page knight queen king'.split(' ');
  var SUITS = 'wands cups swords pentacles'.split(' ');
  var SLUGS = MAJORS.slice();
  SUITS.forEach(function (s) {
    RANKS.forEach(function (r) {
      SLUGS.push(r + '-of-' + s);
    });
  });

  var doc = document;
  var LANG = doc.body.getAttribute('data-lang') || 'en';
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  doc.documentElement.classList.add('js');

  function load(key) {
    try {
      return JSON.parse(localStorage.getItem('arcanum-' + key));
    } catch (e) {
      return null;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem('arcanum-' + key, JSON.stringify(value));
    } catch (e) {}
  }

  function fmt(text, values) {
    return text.replace(/\{(\w+)\}/g, function (m, k) {
      return values[k];
    });
  }

  function each(selector, fn, root) {
    Array.prototype.forEach.call((root || doc).querySelectorAll(selector), fn);
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var x = a[i];
      a[i] = a[j];
      a[j] = x;
    }
    return a;
  }

  function dayKey(date) {
    return date.getFullYear() + '-' + ('0' + (date.getMonth() + 1)).slice(-2) + '-' + ('0' + date.getDate()).slice(-2);
  }

  function daysAgo(n) {
    var d = new Date();
    d.setDate(d.getDate() - n);
    return d;
  }

  // Колода языка: [адрес, название, ключевые слова, текст «карта дня»]; грузится один раз и по требованию
  var decks = {};
  function deck(el) {
    var url = el.getAttribute('data-deck');
    if (!decks[url]) {
      decks[url] = fetch(url).then(function (r) {
        return r.json();
      });
    }
    return decks[url];
  }

  function thumb(el, slug) {
    return el.getAttribute('data-img') + 'thumbs/' + slug + '.webp';
  }

  /* ── Открытые карты ── */

  var seen = load('seen') || [];
  var article = doc.querySelector('[data-slug]');
  var current = article && article.getAttribute('data-slug');
  if (current && seen.indexOf(current) === -1) {
    seen.push(current);
    save('seen', seen);
  }
  each('a[data-s]', function (a) {
    if (seen.indexOf(a.getAttribute('data-s')) !== -1) a.classList.add('seen');
  });
  each('[data-seen]', function (box) {
    if (!seen.length) return;
    box.querySelector('b').textContent = fmt(box.getAttribute('data-t'), { n: seen.length });
    box.querySelector('i').style.width = Math.max(2, Math.round((seen.length / SLUGS.length) * 100)) + '%';
    box.hidden = false;
  });

  // Случайная карта: сначала из тех, что ещё не открывали
  each('[data-random]', function (a) {
    a.addEventListener('click', function (e) {
      var fresh = SLUGS.filter(function (s) {
        return s !== current && seen.indexOf(s) === -1;
      });
      var pool = fresh.length ? fresh : SLUGS.filter(function (s) { return s !== current; });
      e.preventDefault();
      location.href = a.getAttribute('data-random') + pick(pool) + '.html';
    });
  });

  /* ── Страница карты: переворот ── */

  each('[data-flip]', function (button) {
    var image = doc.querySelector('.card-image');
    button.hidden = false;
    button.addEventListener('click', function () {
      var on = image.classList.toggle('rev');
      button.textContent = button.getAttribute(on ? 'data-b' : 'data-a');
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  });

  /* ── Карта дня ── */

  each('[data-day]', function (el) {
    var t = JSON.parse(el.getAttribute('data-t'));
    var buttons = el.querySelectorAll('.tcard');
    var result = el.querySelector('.day-result');
    var today = dayKey(new Date());
    var state = load('day') || {};
    var log = state.log || []; // [дата, адрес, место на столе], новые в конце

    function entryOf(key) {
      for (var i = log.length - 1; i >= 0; i--) if (log[i][0] === key) return log[i];
      return null;
    }

    function streak() {
      var n = 0;
      var from = entryOf(today) ? 0 : 1;
      while (entryOf(dayKey(daysAgo(from + n)))) n++;
      return n;
    }

    function week() {
      var box = el.querySelector('.week');
      var list = box.querySelector('ol');
      var names = new Intl.DateTimeFormat(LANG, { weekday: 'short' });
      var n = streak();
      if (!log.length) return;
      list.textContent = '';
      for (var i = 6; i >= 0; i--) {
        var date = daysAgo(i);
        var entry = entryOf(dayKey(date));
        var li = doc.createElement('li');
        var slot;
        if (entry) {
          slot = doc.createElement('a');
          slot.href = el.getAttribute('data-cards') + entry[1] + '.html';
          var img = doc.createElement('img');
          img.src = thumb(el, entry[1]);
          img.alt = '';
          img.width = 120;
          img.height = 207;
          slot.appendChild(img);
        } else {
          slot = doc.createElement('i');
        }
        if (i === 0) li.className = 'today';
        li.appendChild(slot);
        li.appendChild(doc.createElement('span')).textContent = names.format(date);
        list.appendChild(li);
      }
      el.querySelector('.day-streak').textContent = n > 1 ? '✦ ' + fmt(t.streak, { n: n }) : '';
      box.hidden = false;
    }

    function countdown() {
      var now = new Date();
      if (dayKey(now) !== today) return location.reload();
      var left = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 60000);
      el.querySelector('.day-next').textContent = fmt(t.next, { h: Math.floor(left / 60), m: left % 60 });
    }

    function show(entry, animate) {
      deck(el).then(function (cards) {
        var card = cards.filter(function (c) { return c[0] === entry[1]; })[0];
        var button = buttons[entry[2]] || buttons[1];
        var url = el.getAttribute('data-cards') + card[0] + '.html';
        var img = new Image();
        var chips = result.querySelector('.chips');

        function open() {
          button.querySelector('.tcard-face').appendChild(img);
          if (!animate) el.classList.add('instant');
          el.classList.add('picked');
          button.classList.add('on');
          result.hidden = false;
        }

        img.alt = card[1];
        img.width = 240;
        img.height = 413;
        img.onload = img.onerror = open;
        img.src = thumb(el, card[0]);

        result.querySelector('.day-name').textContent = fmt(t.result, { name: card[1] });
        chips.textContent = '';
        card[2].forEach(function (k) {
          chips.appendChild(doc.createElement('li')).textContent = k;
        });
        result.querySelector('.day-text').textContent = card[3];
        result.querySelector('[data-more]').href = url;
        each('.tcard', function (b) { b.disabled = b !== button; }, el);
        button.onclick = function () { location.href = url; };

        var share = result.querySelector('[data-share]');
        var label = share.textContent;
        share.onclick = function () {
          var full = new URL(url, location.href).href;
          var text = fmt(t.share_text, { name: card[1] });
          if (navigator.share) {
            navigator.share({ title: text, text: text, url: full }).catch(function () {});
          } else if (navigator.clipboard) {
            navigator.clipboard.writeText(text + ' ' + full).then(function () {
              share.textContent = t.copied;
              setTimeout(function () { share.textContent = label; }, 2000);
            });
          }
        };

        countdown();
        setInterval(countdown, 30000);
        week();
      });
    }

    var mine = entryOf(today);
    if (mine) {
      show(mine, false);
    } else {
      week();
      each('.tcard', function (button, index) {
        button.onclick = function () {
          if (entryOf(today)) return;
          var recent = log.slice(-14).map(function (e) { return e[1]; });
          var pool = SLUGS.filter(function (s) { return recent.indexOf(s) === -1; });
          var entry = [today, pick(pool), index];
          log.push(entry);
          log = log.slice(-40);
          save('day', { log: log });
          show(entry, !calm);
        };
      }, el);
      // Колоду подгружаем заранее, чтобы карта перевернулась без задержки
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (items) {
          if (items[0].isIntersecting) {
            deck(el);
            io.disconnect();
          }
        }, { rootMargin: '300px' });
        io.observe(el);
      }
    }
  });

  /* ── Игра «Угадай карту» ── */

  each('[data-quiz]', function (el) {
    var t = JSON.parse(el.getAttribute('data-t'));
    var ROUND = 5;
    var intro = el.querySelector('.quiz-intro');
    var play = el.querySelector('.quiz-play');
    var end = el.querySelector('.quiz-end');
    var image = play.querySelector('img');
    var opts = play.querySelector('.quiz-opts');
    var hint = play.querySelector('.quiz-kw');
    var bestBox = el.querySelector('.quiz-best');
    var order, step, score;

    function best() {
      var n = load('quiz');
      if (!n) return;
      bestBox.textContent = fmt(t.best, { n: n, m: ROUND });
      bestBox.hidden = false;
    }

    function finish() {
      play.hidden = true;
      end.hidden = false;
      end.querySelector('.quiz-score').textContent = fmt(t.score, { n: score, m: ROUND });
      end.querySelector('.quiz-msg').textContent = t.end[score === ROUND ? 2 : score > 2 ? 1 : 0];
      if (score > (load('quiz') || 0)) save('quiz', score);
      best();
    }

    function ask(cards) {
      if (step === ROUND) return finish();
      var card = order[step];
      var major = MAJORS.indexOf(card[0]) !== -1;
      var others = shuffle(cards.filter(function (c) {
        return c[0] !== card[0] && (MAJORS.indexOf(c[0]) !== -1) === major;
      })).slice(0, 3);
      play.querySelector('.quiz-step').textContent = fmt(t.q, { i: step + 1, n: ROUND });
      image.src = thumb(el, card[0]);
      hint.textContent = '';
      opts.textContent = '';
      shuffle(others.concat([card])).forEach(function (option) {
        var button = doc.createElement('button');
        button.type = 'button';
        button.textContent = option[1];
        button.onclick = function () {
          each('button', function (b) {
            b.disabled = true;
            if (b.textContent === card[1]) b.classList.add('ok');
          }, opts);
          if (option === card) score++;
          else button.classList.add('no');
          hint.textContent = card[1] + ': ' + card[2].join(', ');
          step++;
          setTimeout(function () { ask(cards); }, 1500);
        };
        opts.appendChild(button);
      });
    }

    each('[data-start]', function (button) {
      button.onclick = function () {
        deck(el).then(function (cards) {
          order = shuffle(cards).slice(0, ROUND);
          step = score = 0;
          intro.hidden = end.hidden = true;
          play.hidden = false;
          ask(cards);
        });
      };
    }, el);
    best();
  });

  /* ── Мелочи ── */

  // Выбранный язык запоминаем: корень сайта в следующий раз откроет его же
  each('.lang-switch a', function (a) {
    a.addEventListener('click', function () {
      try {
        localStorage.setItem('arcanum-lang', a.getAttribute('hreflang'));
      } catch (e) {}
    });
  });

  // Плашка приложения внизу экрана на телефоне: после прокрутки, закрывается до конца визита
  each('[data-bar]', function (bar) {
    var closed = false;
    try {
      closed = sessionStorage.getItem('arcanum-bar') === '1';
    } catch (e) {}
    if (closed) return;
    function onScroll() {
      if (window.scrollY < 1800) return;
      bar.hidden = false;
      doc.documentElement.classList.add('has-bar');
      window.removeEventListener('scroll', onScroll);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    bar.querySelector('button').onclick = function () {
      bar.hidden = true;
      doc.documentElement.classList.remove('has-bar');
      try {
        sessionStorage.setItem('arcanum-bar', '1');
      } catch (e) {}
    };
  });

  if (calm || !('IntersectionObserver' in window)) return;

  // Блоки ниже первого экрана появляются при прокрутке; то, что уже видно, не трогаем.
  // Считаем по событию прокрутки, а не наблюдателем: блок обязан показаться при любой раскладке.
  var waiting = [];
  var queued = false;
  each('section.block, .card-body > h2, .group-title, .card-grid > li', function (node) {
    if (node.getBoundingClientRect().top < window.innerHeight) return;
    node.classList.add('reveal');
    waiting.push(node);
  });
  function revealNow() {
    var edge = window.innerHeight * 0.94;
    queued = false;
    waiting = waiting.filter(function (node) {
      if (node.getBoundingClientRect().top > edge) return true;
      node.classList.add('in');
      return false;
    });
    if (!waiting.length) window.removeEventListener('scroll', onReveal);
  }
  function onReveal() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(revealNow);
  }
  window.addEventListener('scroll', onReveal, { passive: true });
  window.addEventListener('resize', onReveal);

  // Числа в блоке статистики досчитываются до своего значения
  each('.stats b', function (node) {
    var target = parseInt(node.textContent, 10);
    if (!target) return;
    var io = new IntersectionObserver(function (items) {
      if (!items[0].isIntersecting) return;
      io.disconnect();
      var start = null;
      function frame(now) {
        start = start || now;
        var k = Math.min(1, (now - start) / 900);
        node.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    io.observe(node);
  });
})();
