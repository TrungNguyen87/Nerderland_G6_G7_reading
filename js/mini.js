/* Mini-avontuur is a shared picture shelf, independent of school profiles.
   No reading timer, tickets or grades. A star is a device-local bookmark. */
'use strict';
const Mini = (() => {
  const root = $('screen-mini');
  const books = window.MINI_BOOKS;
  const shelfKey = 'leeskampioen.mini.v1';
  const stars = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(shelfKey));
    if (Array.isArray(saved)) saved.forEach(id => stars.add(id));
  } catch (e) { /* Play without storage. */ }

  const say = (nl, en) => LANG === 'nl' ? nl : en;
  const games = {
    pairs: { nl:'Zoek paren', en:'Pairs', icon:'🧩' },
    colors: { nl:'Kleuren', en:'Colours', icon:'🔴', toys:[
      ['red','rood','red','#ef2135'], ['blue','blauw','blue','#1767ee'],
      ['yellow','geel','yellow','#ffcd02'], ['green','groen','green','#06ac4d'],
      ['purple','paars','purple','#9730e6'], ['orange','oranje','orange','#ff700e']
    ] },
    shapes: { nl:'Vormen', en:'Shapes', icon:'⭐', toys:[
      ['star','ster','star'], ['circle','cirkel','circle'], ['square','vierkant','square'],
      ['heart','hart','heart'], ['triangle','driehoek','triangle'], ['diamond','ruit','diamond']
    ] },
    count: { nl:'Tellen', en:'Counting', icon:'🧮', toys:[
      ['1','één','one'], ['2','twee','two'], ['3','drie','three'], ['4','vier','four'], ['5','vijf','five']
    ] }
  };
  let cards, first, second;
  let origin, book, page, game, rounds, round, choices, solved;

  function open() {
    origin = S.screen;
    show('mini');
    menu();
  }
  function menu() {
    game = book = null;
    render();
  }
  function leave() {
    if (book || game) return menu();
    if (origin === 'worlds') renderWorlds();
    show(origin);
  }
  function mark(id) {
    stars.add(id);
    try { localStorage.setItem(shelfKey, JSON.stringify([...stars])); } catch (e) { /* session only */ }
  }
  function listen(text) {
    if (Sound.isOn() && Speech.available()) Speech.speak(text, LANG, .84);
  }
  function narration(text) {
    const replay = $('mini-listen');
    replay.disabled = !Speech.available();
    replay.onclick = () => {
      if (!Sound.isOn()) { Sound.setOn(true); updateSound(); }
      listen(text);
    };
    listen(text);
  }
  function picture(i) {
    const x = i % 2 ? 99.6 : .4;
    const y = [.35,50,99.65][Math.floor(i % 6 / 2)];
    return '<span class="picture' + (i >= 6 ? ' tales' : '') +
      '" style="background-position:' + x + '% ' + y + '%"></span>';
  }
  function shelf(from, to) {
    return '<div class="picture-shelf">' + books.slice(from,to).map((b, n) =>
      '<button data-book="' + b.id + '">' + picture(n + from) +
      (from === 0 ? '<small>' + (n+1) + '</small>' : '') +
      '<b>' + L(b.title) + '</b>' + (stars.has(b.id) ? '<i>⭐</i>' : '') + '</button>'
    ).join('') + '</div>';
  }
  function showMenu() {
    root.innerHTML += '<div class="mini-menu parchment"><h1 class="mini-heading">' + t('miniTitle') + '</h1>' +
      '<div class="mini-games">' + Object.keys(games).map(key =>
        '<button data-game="' + key + '"><span>' + games[key].icon + '</span>' + L(games[key]) +
        (stars.has(key) ? ' ★' : '') + '</button>').join('') + '</div>' +
      '<h2>' + say('Zadi en de duizend verhalen','Zadi and the thousand stories') + '</h2>' + shelf(0,6) +
      '<h2>' + say('Korte verhalen','Little stories') + '</h2>' + shelf(6,books.length) + '</div>';
    root.querySelectorAll('[data-book]').forEach(b => {
      b.onclick = () => read(books.find(item => item.id === b.dataset.book));
    });
    root.querySelectorAll('[data-game]').forEach(b => {
      b.onclick = () => play(b.dataset.game);
    });
  }

  function read(item) {
    book = item;
    page = 0;
    solved = false;
    choices = shuffle(book.options);
    render();
  }
  function play(key) {
    game = key;
    round = 0;
    solved = false;
    if (game === 'pairs') {
      first = second = null;
      const set = shuffle(games.shapes.toys).slice(0, 3);
      cards = shuffle([...set, ...set]).map(toy => ({ toy, found: false }));
      render();
      return;
    }
    const toys = games[game].toys;
    rounds = shuffle(toys).map((target, i) => {
      const others = shuffle(toys.filter(toy => toy !== target)).slice(0, i < 2 ? 1 : 2);
      return { target, options: shuffle([target, ...others]) };
    });
    render();
  }

  function hint(toy) {
    const [key,,,color] = toy;
    if (game === 'count') return key + ' <span class="dots">' + '●'.repeat(+key) + '</span>';
    return '<i class="symbol ' + (color ? 'ball' : key) + '" style="--paint:' + (color || '#6b49cd') + '"></i>';
  }
  function toyButton(toy) {
    const [key,nl,en,color] = toy;
    const kind = color ? 'ball' : game === 'count' ? 'star' : key;
    const paint = color || (game === 'count' ? '#ffa600' : '#6b49cd');
    return '<button data-shape="' + kind + '" data-count="' + (game === 'count' ? key : 1) +
      '" data-color="' + paint + '"><span class="toy" aria-hidden="true">' + hint(toy) +
      '</span><b>' + say(nl,en) + '</b></button>';
  }
  // Keep a mismatched pair face up until the next tap. Children can look
  // for as long as they want, and no delayed callback survives navigation.
  function pairs() {
    const prompt = say('Zoek twee dezelfde vormen!', 'Find two shapes that match!');
    root.innerHTML += '<div class="mini-panel parchment">' +
      '<div class="mini-question"><button id="mini-listen" class="sky-btn" aria-label="' + t('readAloud') + '">🔊</button>' +
      '<h2>' + prompt + '</h2></div><div id="mini-choices" class="pairs">' +
      cards.map(card => toyButton(card.toy)).join('') +
      '</div><div id="mini-status" role="status"></div><button class="go" id="mini-next" hidden></button></div>';
    const grid = $('mini-choices');
    const buttons = Array.from(grid.children);
    function refresh() {
      cards.forEach((card, i) => {
        const b = buttons[i];
        const shown = card.found || card === first || card === second;
        b.classList.toggle('covered', !shown);
        b.classList.toggle('right', card.found);
        b.setAttribute('aria-label', shown ? b.querySelector('b').textContent : say('Kaart ', 'Card ') + (i+1));
        b.setAttribute('aria-pressed', shown);
      });
      if (solved) {
        $('mini-status').textContent = say('Alle paren gevonden!', 'You found all the pairs!');
        $('mini-next').hidden = false;
        $('mini-next').textContent = say('Nog eens', 'Play again');
        $('mini-next').onclick = () => play('pairs');
      }
      Magic.mount(grid);
    }
    buttons.forEach((btn, i) => {
      btn.onclick = () => {
        const card = cards[i];
        if (card.found) return;
        if (second) { first = second = null; }
        if (card === first) return;
        const name = btn.querySelector('b').textContent;
        let message = '';
        if (!first) first = card;
        else if (first.toy !== card.toy) {
          second = card;
          message = say('Probeer nog eens!', 'Try again!');
        } else {
          first.found = card.found = true;
          first = null;
          Sound.correct();
          message = say('Een paar!', 'A pair!');
          solved = cards.every(c => c.found);
          if (solved) {
            mark(game);
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) FX.burst(48);
          }
        }
        $('mini-status').textContent = message;
        refresh();
        listen(name + '. ' + $('mini-status').textContent);
      };
    });
    refresh();
    narration(prompt);
  }

  function successLabel() {
    if (book) return books.indexOf(book) === books.length-1 ? say('Naar de boeken','Books') : say('Volgend verhaal','Next story');
    return round === rounds.length-1 ? say('Nog eens','Play again') : say('Verder','Next');
  }
  function answer(btn, right) {
    if (solved) return;
    Speech.stop();
    const status = $('mini-status');
    if (!right) {
      btn.classList.add('retry');
      status.textContent = say('Kijk nog eens!','Look again!');
      listen(status.textContent);
      return;
    }
    solved = true;
    if (book || round === rounds.length-1) mark(book ? book.id : game);
    Sound.correct();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) FX.burst(48);
    reward(btn);
    listen(status.textContent);
    $('mini-next').focus({preventScroll:true});
  }
  function reward(btn) {
    btn.classList.add('right');
    $('mini-status').textContent = say('Goed zo!','Well done!');
    const next = $('mini-next');
    next.hidden = false;
    next.textContent = successLabel() + ' →';
    next.onclick = () => {
      if (book) {
        const following = books[books.indexOf(book)+1];
        return following ? read(following) : menu();
      }
      if (++round === rounds.length) return play(game);
      solved = false;
      render();
    };
  }
  function question(options, target) {
    const grid = $('mini-choices');
    grid.innerHTML = options.map(o => book
      ? '<button><span class="toy' + (o.icon === '🐥🐥🐥' ? ' flock' : '') + '" aria-hidden="true">' + o.icon + '</span><b>' + L(o) + '</b></button>'
      : toyButton(o)).join('');
    grid.querySelectorAll('button').forEach((btn, i) => {
      btn.onclick = () => answer(btn, options[i] === target);
      if (solved && options[i] === target) reward(btn);
    });
    if (game) Magic.mount(grid);
  }

  function activity() {
    const pages = book && L(book.pages);
    const reading = book && page < pages.length;
    const current = game && rounds[round];
    const word = game && say(current.target[1], current.target[2]);
    const prompt = book ? (reading ? pages[page] : L(book.ask)) :
      game === 'count' ? say('Waar zie je ','Where can you see ') + word +
        (current.target[0] === '1' ? say(' ster?', ' star?') : say(' sterren?', ' stars?')) :
      game === 'shapes' ? say('Zoek ' + (['square','heart'].includes(current.target[0]) ? 'het ' : 'de '), 'Find the ') + word + '!' :
      say('Welke bal is ', 'Which ball is ') + word + '?';
    const index = book ? page : round;
    const total = book ? pages.length+1 : rounds.length;
    const heading = L(book ? book.title : games[game]);
    root.innerHTML += '<div class="mini-panel parchment' + (book ? ' with-picture' : '') + '">' +
      (book ? picture(books.indexOf(book)) : '') +
      '<div class="mini-play"><div class="mini-line"><b>' + heading + '</b><span>' + (index+1) + ' / ' + total + '</span></div>' +
      '<div class="mini-track"><i style="width:' + 100*(index+1)/total + '%"></i></div>' +
      '<div class="mini-question"><button id="mini-listen" class="sky-btn" aria-label="' + t('readAloud') + '">🔊</button>' +
      '<h2>' + prompt + '</h2></div>' +
      (game ? '<div class="mini-hint" aria-hidden="true">' + hint(current.target) + '</div>' : '') +
      (!reading ? '<div id="mini-choices"></div><div id="mini-status" role="status"></div>' : '') +
      '<div class="mini-nav">' + (book && page ? '<button id="mini-prev" class="sky-btn" aria-label="' + t('back') + '">←</button>' : '') +
      '<button class="go" id="mini-next" hidden></button></div></div></div>';
    if (book && page) $('mini-prev').onclick = () => { page--; render(); };
    if (reading) {
      const next = $('mini-next');
      next.hidden = false;
      next.textContent = page === pages.length-1 ? say('Speel mee →','Play along →') : t('next');
      next.onclick = () => { page++; render(); };
    } else if (book) question(choices, book.options[0]);
    else question(current.options, current.target);
    narration(!reading && solved ? $('mini-status').textContent : prompt);
  }

  function render() {
    Magic.clear();
    Speech.stop();
    root.innerHTML = '<button class="sky-btn" id="mini-back">← ' + t('back') + '</button>';
    if (game === 'pairs') pairs();
    else if (game || book) activity();
    else showMenu();
    $('mini-back').onclick = leave;
    window.scrollTo(0,0);
  }
  return { open, render };
})();
