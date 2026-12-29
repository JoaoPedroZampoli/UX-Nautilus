/* Abas ==================================================================== */

// Clique em uma aba
function switchTab(tabId) {
  activateTab(tabId, () => {
    // Voltar ao começo do conteúdo se a barra de abas já estiver presa no topo
    const contentTop = document.querySelector('.hero').offsetHeight;
    if (window.scrollY > contentTop) window.scrollTo(0, contentTop);
  });

  // Guardar a aba no endereço, para recarregar ou compartilhar a página nela
  try { history.replaceState(null, '', `#${tabId}`); } catch { /* endereço não editável aqui */ }
}

// Mostra a aba, leva a página ao ponto certo dela e só então refaz o índice
function activateTab(tabId, goToPlace) {
  const panel = document.getElementById(tabId);
  const index = [...document.querySelectorAll('.tab-content')].indexOf(panel);
  const button = document.querySelectorAll('.tab-button')[index];

  // Remover active de todas as abas e conteúdos
  document.querySelectorAll('.tab-button').forEach(btn => {
    btn.classList.remove('active');
    btn.removeAttribute('aria-current');
  });
  document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));

  // Adicionar active na aba e conteúdo selecionados
  button.classList.add('active');
  button.setAttribute('aria-current', 'true');
  panel.classList.add('active');

  // No celular, trazer a aba escolhida para dentro da faixa
  const strip = button.parentElement;
  strip.scrollLeft = button.offsetLeft - strip.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2;

  goToPlace();
  toggleJump(false);
  buildToc();
}

/* Setas nas pontas da faixa de abas: aparecem só quando há abas fora da tela */

(function tabArrows() {
  const strip = document.querySelector('.tabs-inner');
  const left = document.querySelector('.tabs-more-left');
  const right = document.querySelector('.tabs-more-right');
  const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  function update() {
    left.hidden = strip.scrollLeft < 8;
    right.hidden = strip.scrollLeft + strip.clientWidth > strip.scrollWidth - 8;
  }
  const move = side => strip.scrollBy({ left: side * strip.clientWidth * 0.65, behavior });

  left.addEventListener('click', () => move(-1));
  right.addEventListener('click', () => move(1));
  strip.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(strip);
  document.fonts.ready.then(update);
  update();
})();

/* Índice da aba ativa, a partir dos títulos: ao lado do texto no computador,
   em uma lista que abre sob as abas em telas menores ====================== */

const HEADINGS = ':is(h2, h3, h4.severity)';
let tocEntries = [];

// Endereço fixo para cada título, também nas abas que ainda não foram abertas
document.querySelectorAll('.tab-content').forEach(panel => {
  panel.querySelectorAll(HEADINGS).forEach((heading, i) => { heading.id ||= `${panel.id}-${i + 1}`; });
});

function buildToc() {
  tocEntries = [...document.querySelectorAll(`.tab-content.active ${HEADINGS}`)]
    .map(heading => ({ heading, links: [], group: null }));

  document.querySelector('.toc').replaceChildren(buildList());
  document.querySelector('.jump-panel').replaceChildren(buildList());
  markCurrent();
}

function buildList() {
  const list = document.createElement('ul');
  let group = null;

  for (const entry of tocEntries) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = `#${entry.heading.id}`;
    link.textContent = entry.heading.textContent;
    item.append(link);
    entry.links.push(link);

    if (entry.heading.tagName === 'H2' || !group) {
      list.append(item);
      group = entry;
    } else {
      const parent = group.links.at(-1).parentElement;
      if (!parent.querySelector('ul')) parent.append(document.createElement('ul'));
      parent.querySelector('ul').append(item);
    }
    entry.group = group;
  }
  return list;
}

function markCurrent() {
  if (!tocEntries.length) return;
  let current = tocEntries[0];
  for (const entry of tocEntries) {
    if (entry.heading.getBoundingClientRect().top > 140) break;
    current = entry;
  }
  // No fim da página, o último título pode não chegar ao topo
  const root = document.documentElement;
  if (window.scrollY > 0 && window.scrollY + window.innerHeight >= root.scrollHeight - 2) {
    current = tocEntries[tocEntries.length - 1];
  }
  for (const entry of tocEntries) {
    const [side, jump] = entry.links;
    side.classList.toggle('current', entry === current || entry === current.group);
    side.parentElement.classList.toggle('open', entry === current.group);
    jump.classList.toggle('current', entry === current);
  }
  showInBar(current);
}

/* Barra "Nesta aba": o nome novo empurra o antigo no sentido da rolagem,
   e a linha embaixo avança conforme as seções passam */

let barHeading = null;

function showInBar(entry) {
  if (entry.heading === barHeading) return;
  const position = document.DOCUMENT_POSITION_FOLLOWING;
  const up = barHeading && entry.heading.compareDocumentPosition(barHeading) & position;
  const first = !barHeading;
  barHeading = entry.heading;

  const slot = document.querySelector('.jump-current');
  const old = slot.lastElementChild;
  const label = document.createElement('span');
  label.textContent = entry.heading.textContent;
  slot.replaceChildren(...(old ? [old, label] : [label]));

  const progress = (tocEntries.indexOf(entry) + 1) / tocEntries.length;
  document.querySelector('.jump-toggle').style.setProperty('--progress', progress);

  if (first || matchMedia('(prefers-reduced-motion: reduce)').matches) { old?.remove(); return; }
  const side = up ? -1 : 1;
  const timing = { duration: 380, easing: 'cubic-bezier(0.25, 0.9, 0.3, 1)', fill: 'both' };
  old.setAttribute('aria-hidden', 'true');
  old.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${-100 * side}%)`, opacity: 0 }], timing)
    .finished.then(() => old.remove(), () => {});
  label.animate([{ transform: `translateY(${100 * side}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], timing);
}

let tocFrame = 0;
window.addEventListener('scroll', () => {
  if (!tocFrame) tocFrame = requestAnimationFrame(() => { tocFrame = 0; markCurrent(); });
}, { passive: true });

function toggleJump(open) {
  const button = document.querySelector('.jump-toggle');
  const panel = document.querySelector('.jump-panel');
  if (open) {
    // Leva a barra ao topo, para a lista ter a tela toda para abrir
    const contentTop = document.querySelector('.hero').offsetHeight;
    if (window.scrollY < contentTop) window.scrollTo(0, contentTop);
  }
  button.setAttribute('aria-expanded', open);
  panel.hidden = !open;
  // Rola só a lista, sem mexer na página, até a seção atual
  const current = open && panel.querySelector('.current');
  if (current) panel.scrollTop = current.offsetTop - panel.clientHeight / 2;
}

(function jumpMenu() {
  const menu = document.querySelector('.jump');
  const button = menu.querySelector('.jump-toggle');
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';

  button.addEventListener('click', () => toggleJump(!isOpen()));
  menu.querySelector('.jump-panel').addEventListener('click', e => { if (e.target.closest('a')) toggleJump(false); });
  document.addEventListener('pointerdown', e => { if (isOpen() && !menu.contains(e.target)) toggleJump(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && isOpen()) { toggleJump(false); button.focus(); }
  });
})();

/* Endereço com #seção: abre a aba certa antes de ir até o título ========== */

function openFromHash() {
  const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const panel = target?.closest('.tab-content');
  if (!panel || panel.classList.contains('active')) return;

  activateTab(panel.id, () => { if (target !== panel) target.scrollIntoView(); });
  if (target === panel) return;

  // As imagens da aba ainda podem empurrar o título; corrigir quando chegarem,
  // a não ser que a pessoa já tenha rolado a página
  const settled = window.scrollY;
  if (document.readyState !== 'complete') {
    window.addEventListener('load', () => {
      if (Math.abs(window.scrollY - settled) < 2) target.scrollIntoView();
    }, { once: true });
  }
}

buildToc();
openFromHash();
window.addEventListener('hashchange', openFromHash);

/* Mini-mapa com som =======================================================
   Um mini-mapa de jogo: o jogador fica no centro e três sons se revezam nas
   ruas em volta dele. Cada tipo de som tem ícone, cor e formato de onda
   próprios, para não depender só da cor.

   A onda segue a acústica básica: reflete uma vez nas bordas e nos
   quarteirões e contorna as quinas (difração), enfraquecendo à medida que
   entra na área escondida. Os graves (explosão, carro) contornam bem; os
   agudos (passos) quase somem. Ao chegar ao jogador, um arco mostra de que lado
   ela veio e o cone de visão se vira para lá.
   ======================================================================= */

(function soundMap() {
  const RAYS = 720;                // raios em uma volta completa
  const LIFE = 4.6;                // segundos até o som sumir
  const EVERY = 2.7;               // segundos entre um som e outro
  const PACE = 0.31;               // velocidade do som, em alturas de mapa por segundo
  const STEP = 1 / 60;
  const BENDS = 2;                 // quantas quinas seguidas o som contorna
  const FAINT = 0.05;              // abaixo disso o jogador não ouve
  const BIN = 6;                   // trecho da borda que acende, em px
  const M = 3;                     // margem para a espessura da borda

  const WALL = [62, 112, 96];
  const STREET = '#1d4a3f', GRID = 'rgb(246 247 244 / 0.045)';
  const BLOCK = '#102f28', BLOCK_EDGE = '#336556';
  const INK = '#12382f', PERSON = '#eef2ec';
  const HEADSET = [126, 166, 150];

  // Desvio da onda em relação ao círculo perfeito, de -1 a 1, ao longo da volta
  const TURN = Math.PI * 2;
  const smooth = a => Math.sin(a * 45);
  const spiky = a => Math.asin(Math.sin(a * 48)) / (Math.PI / 2);

  const box = document.querySelector('.minimap');
  const canvas = box.querySelector('canvas');
  const toggle = box.querySelector('.minimap-toggle');
  const ctx = canvas.getContext('2d');

  // Quarteirões: esquerda, topo, direita e base, relativos ao tamanho do mapa
  const layout = [
    [0.27, -0.1, 0.41, 0.23],
    [0.18, 0.6, 0.35, 0.82],
    [0.68, 0.43, 0.87, 0.6],
    [0.43, 0.85, 0.6, 1.1],
  ];
  let blocks = [];

  // Posição e raio relativos ao tamanho do mapa
  // wrap: quanto o som se curva atrás de uma quina, em radianos (graves mais, agudos menos)
  const objects = [
    { icon: steps, color: [244, 208, 90], u: 0.15, v: 0.3, size: 0.07, wrap: 0.3, dashed: true },   // passos: tracejada
    { icon: blast, color: [242, 128, 102], u: 0.83, v: 0.24, size: 0.074, wrap: 1.9, shape: spiky }, // explosão: pontuda
    { icon: car, color: [140, 196, 234], u: 0.77, v: 0.79, size: 0.074, wrap: 1.4, shape: smooth },  // carro: ondulada
  ].map(o => ({ ...o, x: 0, y: 0, r: 0, beat: 0 }));
  const player = { x: 0, y: 0, r: 0, cues: [], aim: -Math.PI / 2, goal: -Math.PI / 2 };

  let W = 0, H = 0, speed = 100;
  let fronts = [], pending = [], walls = [];
  let clock = 0, nextAt = 0.4, turn = 0;
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = true, frame = 0, last = null, rest = 0, held = null;

  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ');

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || (w === W && h === H)) return;
    W = w; H = h;
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    speed = H * PACE;
    objects.forEach(o => {
      o.r = Math.max(15, o.size * H);
      o.x = o.u * W;
      o.y = o.v * H;
    });
    player.x = W / 2;
    player.y = H / 2;
    player.r = Math.max(23, H * 0.1);
    fronts = [];
    blocks = layout.map(([l, t, r, b]) => ({ l: l * W, t: t * H, r: r * W, b: b * H }));

    // Superfícies que refletem: as quatro bordas e os quatro lados de cada quarteirão
    walls = [];
    const surface = (flat, fixed, from, to) => {
      const count = Math.ceil((to - from) / BIN);
      walls.push({ flat, fixed, from, to, level: new Float32Array(count), source: new Array(count).fill(objects[0]) });
    };
    surface(true, 2, 0, W);
    surface(true, H - 2, 0, W);
    surface(false, 2, 0, H);
    surface(false, W - 2, 0, H);
    for (const { l, t, r, b } of blocks) {
      surface(true, t, l, r);
      surface(true, b, l, r);
      surface(false, l, t, b);
      surface(false, r, t, b);
    }
    pending = [];
    if (paused) for (let t = 0; t < 2.75; t += STEP) advance();            // quadro parado, já com som no ar
    draw();
  }

  /* Simulação ------------------------------------------------------------- */

  // Há um quarteirão entre os dois pontos?
  function blocked(ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    return blocks.some(({ l, t, r, b }) => {
      let near = 0, far = 1;
      for (const [p, d, lo, hi] of [[ax, dx, l + 0.5, r - 0.5], [ay, dy, t + 0.5, b - 0.5]]) {
        if (Math.abs(d) < 1e-6) { if (p <= lo || p >= hi) return false; continue; }
        const u = (lo - p) / d, v = (hi - p) / d;
        near = Math.max(near, Math.min(u, v));
        far = Math.min(far, Math.max(u, v));
      }
      return near < far;
    });
  }

  // Um leque de raios que sai de um ponto, entre dois ângulos
  function fan(sound, x, y, start, sweep, offset, age, gain, wrap = Infinity) {
    const n = Math.max(6, Math.round(RAYS * Math.abs(sweep) / TURN)) + 1;
    const f = {
      sound, age, n, born: age,
      x: new Float32Array(n), y: new Float32Array(n),
      dx: new Float32Array(n), dy: new Float32Array(n),
      angle: new Float32Array(n),       // direção de saída: mantém o desenho da onda contínuo entre leques
      side: new Int16Array(n),          // 0: ainda não refletiu; senão, a superfície em que refletiu
      loud: new Float32Array(n),        // força do raio: cai conforme ele entra na sombra
      gone: new Uint8Array(n),
    };
    for (let i = 0; i < n; i++) {
      f.loud[i] = gain * Math.exp(-Math.abs(sweep) * i / (n - 1) / wrap);
      const a = start + sweep * i / (n - 1);
      f.angle[i] = a;
      f.dx[i] = Math.cos(a);
      f.dy[i] = Math.sin(a);
      f.x[i] = x + f.dx[i] * offset;
      f.y[i] = y + f.dy[i] * offset;
    }
    return f;
  }

  // Difração: cada quina que faz sombra vira uma nova fonte, que
  // preenche só a área escondida e continua a frente original sem emendas
  function bend(sound, x, y, travelled, gain, depth, start, sweep) {
    if (depth === 0) return;
    for (const { l, t, r, b } of blocks) {
      for (const [cx, cy, sx, sy] of [[l, t, -1, -1], [r, t, 1, -1], [l, b, -1, 1], [r, b, 1, 1]]) {
        if (cx < 0 || cx > W || cy < 0 || cy > H || (cx === x && cy === y)) continue;
        const flatLit = (y - cy) * sy > 0.01, tallLit = (x - cx) * sx > 0.01;
        const alongFlat = Math.abs(y - cy) <= 0.01, alongTall = Math.abs(x - cx) <= 0.01;
        let hidden;                       // direção da face que fica na sombra
        if ((flatLit || alongFlat) && !tallLit && !alongTall) hidden = Math.atan2(-sy, 0);
        else if ((tallLit || alongTall) && !flatLit && !alongFlat) hidden = Math.atan2(0, -sx);
        else continue;

        const toward = Math.atan2(cy - y, cx - x), { wrap } = sound.from;
        let left = gain;                  // força com que o som chega a esta quina
        if (sweep !== undefined) {        // a quina precisa estar dentro do leque anterior
          const inside = Math.atan2(Math.sin(toward - start), Math.cos(toward - start)) * Math.sign(sweep);
          if (inside < -0.001 || inside > Math.abs(sweep) + 0.001) continue;
          left *= Math.exp(-Math.max(0, inside) / wrap);
        }
        if (blocked(x, y, cx, cy)) continue;

        const path = travelled + Math.hypot(cx - x, cy - y);
        if (path / speed > LIFE || left < 0.02) continue;
        const open = Math.atan2(Math.sin(hidden - toward), Math.cos(hidden - toward));
        pending.push({ at: sound.born + path / speed, build: () => fan(sound, cx, cy, toward, open, 0.1, path / speed, left, wrap) });
        bend(sound, cx, cy, path, left, depth - 1, toward, open);
      }
    }
  }

  function play(o) {
    o.beat = 1;
    const sound = { from: o, born: clock, heard: false };
    fronts.push(fan(sound, o.x, o.y, 0, TURN, o.r, 0, 1));
    bend(sound, o.x, o.y, -o.r, 1, BENDS);
  }

  const strength = f => Math.min(1, f.age / 0.3) * Math.max(0, 1 - f.age / LIFE) ** 1.15;

  // Primeira superfície atravessada no passo do raio, com o ponto exato
  function hitSurface(x, y, nx, ny) {
    if (ny < M) return { id: 1, flat: true, at: M };
    if (ny > H - M) return { id: 2, flat: true, at: H - M };
    if (nx < M) return { id: 3, flat: false, at: M };
    if (nx > W - M) return { id: 4, flat: false, at: W - M };
    for (let k = 0; k < blocks.length; k++) {
      const { l, t, r, b } = blocks[k];
      if (nx <= l || nx >= r || ny <= t || ny >= b) continue;
      const u = x <= l ? (l - x) / (nx - x) : x >= r ? (r - x) / (nx - x) : -1;
      const v = y <= t ? (t - y) / (ny - y) : y >= b ? (b - y) / (ny - y) : -1;
      if (u < 0 && v < 0) return { id: -1 };
      if (v >= u) return { id: 5 + k * 4 + (y <= t ? 0 : 1), flat: true, at: y <= t ? t : b };
      return { id: 5 + k * 4 + (x <= l ? 2 : 3), flat: false, at: x <= l ? l : r };
    }
    return null;
  }

  function light(id, along, amount, source) {
    const wall = walls[id - 1], count = wall.level.length;
    const bin = Math.min(count - 1, Math.max(0, (along - wall.from) / BIN | 0));
    for (let k = Math.max(0, bin - 2); k <= Math.min(count - 1, bin + 2); k++) {
      if (wall.level[k] <= amount) { wall.level[k] = amount; wall.source[k] = source; }
    }
  }

  function advance() {
    clock += STEP;
    if (clock >= nextAt) {
      play(objects[turn++ % objects.length]);
      nextAt = clock + EVERY;
    }
    pending = pending.filter(p => {
      if (p.at > clock) return true;
      fronts.push(p.build());
      return false;
    });
    for (const o of objects) o.beat *= 0.965;
    for (const { level } of walls) for (let i = 0; i < level.length; i++) level[i] *= 0.972;
    const swerve = Math.atan2(Math.sin(player.goal - player.aim), Math.cos(player.goal - player.aim));
    player.aim += swerve * 0.035;
    player.cues = player.cues.filter(c => (c.age += STEP) < c.life);

    const d = speed * STEP, reach = player.r * 1.12;
    for (const f of fronts) {
      f.age += STEP;
      const fresh = strength(f), { sound } = f;
      for (let i = 0; i < f.n; i++) {
        if (f.gone[i]) continue;
        const s = fresh * f.loud[i];
        let x = f.x[i] + f.dx[i] * d, y = f.y[i] + f.dy[i] * d;

        const hit = hitSurface(f.x[i], f.y[i], x, y);
        if (hit) {
          if (f.side[i] || hit.id < 0) { f.gone[i] = 1; continue; }   // reflete só uma vez
          f.side[i] = hit.id;
          light(hit.id, hit.flat ? x : y, s, sound.from);
          if (hit.flat) { y = 2 * hit.at - y; f.dy[i] *= -1; }
          else { x = 2 * hit.at - x; f.dx[i] *= -1; }
        }

        // O jogador ouve a primeira chegada, na direção em que ela veio
        if (!sound.heard && !f.side[i] && s > FAINT && (x - player.x) ** 2 + (y - player.y) ** 2 < reach * reach) {
          sound.heard = true;
          player.goal = Math.atan2(-f.dy[i], -f.dx[i]);
          player.cues.push({ color: sound.from.color, angle: player.goal, age: 0, life: 2.3, level: Math.min(1, 0.3 + s) });
        }
        f.x[i] = x;
        f.y[i] = y;
      }
    }
    fronts = fronts.filter(f => f.age < LIFE);
  }

  /* Desenho --------------------------------------------------------------- */

  function shape(fill, build) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    build();
    ctx.fill();
  }

  // Ícones, desenhados em um círculo de raio 1

  function steps(fill) {
    for (const [side, y] of [[-1, 0.2], [1, -0.2]]) {
      ctx.save();
      ctx.translate(side * 0.4, y);
      ctx.rotate(side * 0.12);
      shape(fill, () => ctx.ellipse(0, -0.26, 0.27, 0.44, 0, 0, TURN));
      shape(fill, () => ctx.ellipse(0, 0.5, 0.2, 0.21, 0, 0, TURN));
      ctx.restore();
    }
  }

  function blast(fill) {
    const star = (points, outer, inner, turn) => () => {
      for (let i = 0; i < points * 2; i++) {
        const a = turn + i * Math.PI / points, d = i % 2 ? inner : outer;
        ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
      }
      ctx.closePath();
    };
    shape(fill, star(9, 1.05, 0.62, 0.2));
    shape(INK, star(9, 0.46, 0.26, 0.2));
  }

  function car(fill) {
    shape(fill, () => {
      ctx.moveTo(-0.62, -0.02);
      ctx.lineTo(-0.4, -0.52);
      ctx.quadraticCurveTo(-0.36, -0.6, -0.26, -0.6);
      ctx.lineTo(0.26, -0.6);
      ctx.quadraticCurveTo(0.36, -0.6, 0.4, -0.52);
      ctx.lineTo(0.62, -0.02);
    });
    shape(fill, () => ctx.roundRect(-0.9, -0.12, 1.8, 0.62, 0.2));
    shape(fill, () => { ctx.roundRect(-0.76, 0.3, 0.36, 0.42, 0.1); ctx.roundRect(0.4, 0.3, 0.36, 0.42, 0.1); });
    shape(INK, () => { ctx.moveTo(-0.4, -0.12); ctx.lineTo(-0.25, -0.44); ctx.lineTo(0.25, -0.44); ctx.lineTo(0.4, -0.12); });
    shape(INK, () => { ctx.arc(-0.58, 0.18, 0.12, 0, TURN); ctx.arc(0.58, 0.18, 0.12, 0, TURN); });
  }

  const glow = c => c.level * Math.min(1, c.age / 0.25) * Math.min(1, (c.life - c.age) / 1.4);

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.scale(player.r, player.r);

    // Sinal visual: um arco do lado de onde veio o som, na cor dele
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.12;
    for (const c of player.cues) {
      ctx.strokeStyle = `rgb(${c.color.join(' ')} / ${glow(c)})`;
      ctx.beginPath();
      ctx.arc(0, 0, 1.42, c.angle - 0.42, c.angle + 0.42);
      ctx.stroke();
    }

    // Silhueta e fone
    shape(PERSON, () => ctx.arc(0, -0.3, 0.44, 0, TURN));
    shape(PERSON, () => ctx.roundRect(-0.72, 0.28, 1.44, 0.62, [0.5, 0.5, 0.14, 0.14]));
    ctx.strokeStyle = `rgb(${HEADSET.join(' ')})`;
    ctx.lineWidth = 0.13;
    ctx.beginPath();
    ctx.arc(0, -0.3, 0.6, Math.PI, TURN);
    ctx.stroke();
    for (const ear of [-1, 1]) {
      let tone = HEADSET.join(' ');
      for (const c of player.cues) {
        const lit = glow(c) * Math.max(0, Math.cos(c.angle) * ear);
        if (lit > 0.02) tone = mix(HEADSET, c.color, Math.min(1, lit * 1.3));
      }
      shape(`rgb(${tone})`, () => ctx.roundRect(ear * 0.57 - 0.14, -0.5, 0.28, 0.5, 0.13));
    }
    ctx.restore();
  }

  const CORNER = 16;

  function drawGround() {
    ctx.fillStyle = STREET;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const cell = H / 7;
    for (let x = (W / 2) % cell; x < W; x += cell) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = (H / 2) % cell; y < H; y += cell) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    // Cone de visão do jogador
    const reach = H * 0.42;
    const beam = ctx.createRadialGradient(player.x, player.y, player.r * 0.6, player.x, player.y, reach);
    beam.addColorStop(0, 'rgb(246 247 244 / 0.26)');
    beam.addColorStop(1, 'rgb(246 247 244 / 0)');
    shape(beam, () => {
      ctx.moveTo(player.x, player.y);
      for (let i = 0; i <= 80; i++) {      // a visão para no primeiro quarteirão
        const a = player.aim - 0.5 + i / 80, cos = Math.cos(a), sin = Math.sin(a);
        let far = reach;
        for (const { l, t, r, b } of blocks) {
          const u = [(l - player.x) / cos, (r - player.x) / cos], v = [(t - player.y) / sin, (b - player.y) / sin];
          const enter = Math.max(Math.min(...u), Math.min(...v)), leave = Math.min(Math.max(...u), Math.max(...v));
          if (enter > 0 && enter < leave) far = Math.min(far, enter);
        }
        ctx.lineTo(player.x + cos * far, player.y + sin * far);
      }
    });
  }

  function drawBlocks() {
    ctx.strokeStyle = BLOCK_EDGE;
    ctx.lineWidth = 1.5;
    for (const { l, t, r, b } of blocks) {
      shape(BLOCK, () => ctx.rect(l, t, r - l, b - t));
      ctx.stroke();
    }
  }

  function drawFrame() {
    ctx.lineCap = 'butt';
    ctx.lineWidth = 8;                     // metade fica fora do recorte
    ctx.strokeStyle = `rgb(${WALL.join(' ')})`;
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, CORNER);
    ctx.stroke();

    // Superfícies acesas onde o som acabou de bater
    walls.forEach(({ flat, fixed, from, to, level, source }, id) => {
      const edge = id < 4;
      ctx.lineWidth = edge ? 4 : 2.5;
      level.forEach((v, i) => {
        const a = from + i * BIN, b = Math.min(a + BIN, to);
        if (v < 0.03 || (edge && (a < CORNER || b > to - CORNER))) return;
        ctx.strokeStyle = `rgb(${mix(WALL, source[i].color, v * 0.85)})`;
        ctx.beginPath();
        if (flat) { ctx.moveTo(a, fixed); ctx.lineTo(b, fixed); }
        else { ctx.moveTo(fixed, a); ctx.lineTo(fixed, b); }
        ctx.stroke();
      });
    });

    // Norte
    const size = Math.max(12, H * 0.042);
    ctx.fillStyle = PERSON;
    ctx.font = `700 ${size}px 'Atkinson Hyperlegible Next', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('N', W / 2, size * 1.45);
    shape(PERSON, () => {
      ctx.moveTo(W / 2, size * 0.65);
      ctx.lineTo(W / 2 + size * 0.38, size * 1.25);
      ctx.lineTo(W / 2 - size * 0.38, size * 1.25);
    });
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, CORNER);
    ctx.clip();
    drawGround();

    // Frentes de onda: une raios vizinhos que tiveram o mesmo percurso
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const f of fronts) {
      const { color, shape: form, dashed } = f.sound.from;
      const cap = H * 0.017, full = Math.min(cap, f.age * speed * 0.05);
      const local = Math.min(cap, (f.age - f.born) * speed * 0.05);
      // Junto a uma quina a onda nasce lisa e ganha forma ao se abrir
      const swing = i => (f.born ? local + (full - local) * Math.exp(-i / 5) : full) * form(f.angle[i]);
      const px = i => f.x[i] + (form ? f.dx[i] * swing(i) : 0);
      const py = i => f.y[i] + (form ? f.dy[i] * swing(i) : 0);
      // Depois de uma quina a força varia ao longo da onda, então ela sai em trechos
      const part = f.born ? 5 : f.n;
      ctx.lineCap = f.born && !dashed ? 'butt' : 'round';
      for (const direct of [false, true]) {
        ctx.lineWidth = (dashed ? 3 : 2.2) * (direct ? 1 : 0.8);
        for (let first = 0; first < f.n - 1; first += part) {
          const end = Math.min(first + part, f.n - 1);
          const alpha = strength(f) * f.loud[(first + end) >> 1] * (direct ? 0.9 : 0.36);
          if (alpha < 0.012) continue;
          ctx.beginPath();
          for (let i = first, open = false; i < end; i++) {
            const n = i + 1;
            const joined = !f.gone[i] && !f.gone[n] && f.side[i] === f.side[n]
              && (f.side[i] === 0) === direct && !(dashed && ((f.angle[i] / TURN * 48) % 1 + 1) % 1 > 0.47);
            if (joined) {
              if (!open) ctx.moveTo(px(i), py(i));
              ctx.lineTo(px(n), py(n));
            }
            open = joined;
          }
          ctx.strokeStyle = `rgb(${color.join(' ')} / ${alpha})`;
          ctx.stroke();
        }
      }
    }
    drawBlocks();
    drawFrame();
    ctx.restore();

    for (const o of objects) {
      const size = o.r * (1 + o.beat * 0.14);
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.scale(size, size);
      o.icon(`rgb(${o.color.join(' ')})`);
      ctx.restore();
    }
    drawPlayer();
  }

  function tick(now) {
    rest += Math.min(0.1, (now - (last ?? now)) / 1000);
    last = now;
    while (rest >= STEP) { advance(); rest -= STEP; }
    draw();
    frame = !paused && visible ? requestAnimationFrame(tick) : 0;
    if (!frame) last = null;
  }

  const wake = () => { if (!frame && !paused && visible) frame = requestAnimationFrame(tick); };

  /* Interação ------------------------------------------------------------- */

  function showState() {
    toggle.classList.toggle('paused', paused);
    toggle.setAttribute('aria-label', paused ? 'Reproduzir animação' : 'Pausar animação');
  }
  toggle.addEventListener('click', () => { paused = !paused; showState(); wake(); });

  const locate = e => {
    const b = canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const under = p => objects.find(o => Math.hypot(p.x - o.x, p.y - o.y) < o.r + 12);

  canvas.addEventListener('pointerdown', e => {
    const p = locate(e), o = under(p);
    if (!o) return;
    held = { o, offX: p.x - o.x, offY: p.y - o.y };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });

  canvas.addEventListener('pointermove', e => {
    const p = locate(e);
    if (!held) { canvas.style.cursor = under(p) ? 'grab' : ''; return; }
    const { o } = held, edge = M + o.r + 3;
    let x = p.x - held.offX, y = p.y - held.offY;
    // Não passa por cima do jogador nem dos outros objetos
    for (const other of [player, ...objects]) {
      if (other === o) continue;
      const gap = o.r + (other === player ? player.r * 1.75 : other.r + 8);
      const far = Math.hypot(x - other.x, y - other.y) || 1;
      if (far < gap) { x = other.x + (x - other.x) / far * gap; y = other.y + (y - other.y) / far * gap; }
    }
    for (const { l, t, r, b } of blocks) {
      const g = o.r + 3;
      if (x <= l - g || x >= r + g || y <= t - g || y >= b + g) continue;
      // Sai pelo lado mais próximo que ainda fique dentro do mapa
      const exits = [[l - g, y], [r + g, y], [x, t - g], [x, b + g]]
        .filter(([ex, ey]) => ex >= edge && ex <= W - edge && ey >= edge && ey <= H - edge);
      [x, y] = exits.sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y))[0] ?? [o.x, o.y];
    }
    o.x = Math.min(W - edge, Math.max(edge, x));
    o.y = Math.min(H - edge, Math.max(edge, y));
    o.u = o.x / W;
    o.v = o.y / H;
    if (paused) draw();
  });

  // Ao soltar (ou só clicar), o objeto soa de onde está
  canvas.addEventListener('pointerup', () => {
    if (held && !paused) { play(held.o); nextAt = clock + EVERY; }
    held = null;
    canvas.style.cursor = '';
  });
  canvas.addEventListener('pointercancel', () => { held = null; canvas.style.cursor = ''; });

  // No celular, arrastar um objeto não rola a página; fora deles, rola normalmente
  canvas.addEventListener('touchstart', e => { if (under(locate(e.touches[0]))) e.preventDefault(); }, { passive: false });

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  document.fonts.ready.then(() => { if (W) draw(); });
  showState();
  resize();
  wake();
})();
