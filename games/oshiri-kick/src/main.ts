import { LANDED } from './gags';
import { shoe } from './gear';
import { TOWN_END, zoneAt } from './route';
import { Arena } from './arena';
import { Desk } from './desk';
import { clampAngle, Flight, meters, NO_MODS, TICK } from './flight';
import type { Trap } from './flight';
import { CITIES, destination, distanceKm, HEADINGS, headingTo, nearest, routeStops, startById, STARTS, whereIs } from './geo';
import type { City, Names, Start } from './geo';
import { lookupArea, showFlight } from './map';
import { Online } from './online';
import { Sfx } from './sfx';
import { ScreenHistory } from '../../../platform/client/nav';
import { Music } from './music';
import { Social, variantOf } from './social';
import { CAST_NAMES, statLine } from './castinfo';
import './play.css';
import './mobile.css';

const flight = new Flight();
const online = new Online();
/** Tap log for the current round, by fixed-step tick; the server replays it to verify the distance. */
let taps: number[] = [];
let tick = 0;
let carry = 0;
type Mode = { kind: 'solo' } | { kind: 'race'; traps: Trap[]; startedAt: number };
let mode: Mode = { kind: 'solo' };
let posAt = 0;
let spaceHeld = false;
let round: { race: boolean; trip: ReturnType<typeof activeTrip> | null; rivalId: string | null } = { race: false, trip: null, rivalId: null };
let castTurn = 0;
/** Angle locked this round, sent with the tap log. New rounds start from the player's last aim. */
let lockedAngle = 30;
const AIM_KEY = 'oshiri.aim';
try { flight.aimDefault = clampAngle(Number(localStorage.getItem(AIM_KEY) ?? 30)); } catch { /* optional */ }

// Kick-off point and heading, remembered on this device. Races always start at Tokyo Station heading southwest.
// Relay: each kick starts where the last landed, until the goal city is reached.
type LatLng = { lat: number; lng: number };
interface Relay { origin: Start; goal: City; from: LatLng; legs: number; km: number; done: boolean; heading: number }
const TRIP_KEY = 'oshiri.trip';
let trip: { start: Start; heading: number } = { start: STARTS[0], heading: STARTS[0].heading };
let tripMode: 'single' | 'relay' = 'single';
let relay: Relay | null = null;
const okHeading = (h: unknown): h is number => Number.isInteger(h) && (h as number) >= 0 && (h as number) < 8;
try {
  const saved = JSON.parse(localStorage.getItem(TRIP_KEY) ?? 'null');
  const start = startById(saved?.start);
  if (start && okHeading(saved.heading)) trip = { start, heading: saved.heading };
  const r = saved?.relay;
  const origin = startById(r?.origin), goal = CITIES.find(c => c.id === r?.goal);
  if (origin && goal && typeof r.from?.lat === 'number' && typeof r.from?.lng === 'number' && okHeading(r.heading)) {
    relay = { origin, goal, from: { lat: r.from.lat, lng: r.from.lng }, legs: Number(r.legs) || 0, km: Number(r.km) || 0, done: !!r.done, heading: r.heading };
    if (saved.mode === 'relay') tripMode = 'relay';
  }
} catch { /* Storage is optional. */ }
function saveTrip(): void {
  const r = relay && { origin: relay.origin.id, goal: relay.goal.id, from: relay.from, legs: relay.legs, km: relay.km, done: relay.done, heading: relay.heading };
  try { localStorage.setItem(TRIP_KEY, JSON.stringify({ mode: tripMode, start: trip.start.id, heading: trip.heading, relay: r })); } catch { /* optional */ }
}
const nearNames = (p: LatLng): Names => {
  const w = whereIs(p).names;
  return w[0].startsWith('at ') ? [w[0].slice(3), w[1], w[2]] : w;
};
interface Active { id: string; names: Names; lat: number; lng: number; heading: number; relay: Relay | null }
const RACE_TRIP: Active = { ...STARTS[0], heading: STARTS[0].heading, relay: null };
function activeTrip(): Active {
  if (mode.kind === 'race') return RACE_TRIP;
  if (tripMode === 'relay' && relay && !relay.done) {
    const names = relay.legs === 0 ? relay.origin.names : nearNames(relay.from);
    return { id: 'relay', names, ...relay.from, heading: relay.heading, relay };
  }
  return { id: trip.start.id, names: trip.start.names, lat: trip.start.lat, lng: trip.start.lng, heading: trip.heading, relay: null };
}
const relayBadge = (r: Relay): Names => {
  const left = Math.round(distanceKm(r.from, r.goal));
  const km = r.km.toFixed(1);
  return [`Relay ${r.legs + 1} · ${km} km · ${left} km to ${r.goal.names[0]}`, `リレー${r.legs + 1}本目・累計${km}km・${r.goal.names[1]}まで${left}km`, `接力第${r.legs + 1}脚 · 累计${km}公里 · 距${r.goal.names[2]}${left}公里`];
};

function applyTrip(): void {
  const t = activeTrip();
  arena.stops = routeStops(t, t.heading, 160);
  desk.setTrip({ start: t.names, heading: HEADINGS[t.heading], badge: t.relay ? relayBadge(t.relay) : undefined });
  social.setRelay(relay);
}
const bestKey = 'oshiri.best';
let best = 0;
let newBest = false;
try { best = Math.max(0, Number(localStorage.getItem(bestKey)) || 0); } catch { /* Storage is optional. */ }

const sfx = new Sfx();
const music = new Music();
// The press-sound clip still announces the result; everything else is synthesized.
const extra = new Audio(`${import.meta.env.BASE_URL}assets/press_extra.wav`);
extra.volume = 0.4;
function play(clip: HTMLAudioElement): void {
  if (desk.muted) return;
  clip.currentTime = 0;
  void clip.play().catch(() => {});
}

// Inside LINE's in-app browser the page lays itself out as a mini-app (see mobile.css).
if (/\bLine\//i.test(navigator.userAgent)) document.documentElement.dataset.line = '';
// The phone's back button: from a kick or its result, back to the front page, not out of the game.
const nav = new ScreenHistory(() => goHome());
const desk = new Desk({
  tap,
  screen: screen => nav.at(screen === 'title' ? 0 : 1),
  home: () => goHome(),
  language: lang => social.setLang(lang),
  sound: enabled => { sfx.setMuted(!enabled); music.setMuted(!enabled); if (!enabled) extra.pause(); },
});
function goHome(): void {
  flight.phase = 'title';
  flight.time = 0;
  arena.reset();
  desk.update(flight, best, false);
  // Pick up kicks and ranking changes from other players.
  void online.refresh();
}
const arena = new Arena(desk.canvas);
arena.onPass = () => sfx.ding();
// The hit sounds when the foot lands, a swing after the finger lets go.
arena.onContact = kind => {
  if (kind === 'super') { sfx.superKick(); music.duck(.7, .5); buzz([18, 40, 30]); return; }
  sfx.kick(flight.power);
  music.duck(.3 + .4 * flight.power);
  if (flight.power >= .25) sfx.slideUp(flight.power);
  buzz(14);
};
// The jokes' sounds: the drum on the gag frame, the falling whistle, where the landing ends up.
arena.onGag = kind => {
  switch (kind) {
    case 'freeze': sfx.pon(); break;
    case 'weak': sfx.squeak(); break;
    case 'drop': sfx.tok(); break;
    case 'apex': sfx.slideDown(); break;
    case 'sweet': sfx.ripe(); buzz(10); break;
    case 'cloud': sfx.puff(); break;
    case 'boom': sfx.boom(); music.duck(); buzz(16); break;
    case 'sight:crow': sfx.caw(); break;
    case 'sight:plane': sfx.chime(); break;
    case 'sight:ufo': sfx.warble(); break;
    case 'land:river': sfx.splash(); break;
    case 'land:paddy': sfx.squelch(); break;
    case 'land:forest': sfx.rustle(); break;
    case 'land:houses': case 'land:highrise': case 'land:factory': sfx.crash(); break;
    case 'land:coast': sfx.thump(); break;
    case 'bounce:river': case 'bounce:coast': sfx.splash(); break;
    case 'bounce:paddy': sfx.squelch(); break;
    case 'bounce:forest': sfx.rustle(); break;
    case 'bounce:factory': sfx.clang(); break;
    default: if (kind.startsWith('sight:')) sfx.blip();
  }
};
// Respect a sound-off setting remembered from last time.
sfx.setMuted(desk.muted);
music.setMuted(desk.muted);
const social = new Social(online, {
  start(traps) {
    mode = { kind: 'race', traps, startedAt: performance.now() };
    // The race begins for everyone at once, whatever screen this player was on.
    flight.phase = 'title';
    arena.reset();
    tap(true);
  },
  peer(id, x, y, r) {
    arena.ghost(id, social.nameOf(id), variantOf(id), x, y, r);
  },
  ended() {
    mode = { kind: 'solo' };
    arena.ghosts.clear();
    applyTrip();
  },
  sound(kind, n = 1) {
    if (kind === 'payout') sfx.payout(n);
    else sfx[kind]();
  },
  trip(choice) {
    tripMode = choice.mode;
    if (choice.mode === 'single') trip = { start: choice.start, heading: choice.heading };
    else if (choice.resume && relay && !relay.done) relay.heading = choice.heading;
    else relay = { origin: choice.start, goal: choice.goal ?? CITIES[1], from: { lat: choice.start.lat, lng: choice.start.lng }, legs: 0, km: 0, done: false, heading: choice.heading };
    saveTrip();
    if (flight.phase === 'result') { flight.phase = 'title'; arena.reset(); }
    applyTrip();
    desk.update(flight, best, newBest);
  },
});
social.setLang(desk.lang);
// The mark in the corner leads back to the list of games.
const brand = document.querySelector<HTMLElement>('.brand');
if (brand) {
  brand.setAttribute('role', 'link');
  brand.tabIndex = 0;
  brand.style.cursor = 'pointer';
  brand.setAttribute('aria-label', 'ミニゲーム一覧 / All games');
  const home = () => { location.href = '../'; };
  brand.addEventListener('click', home);
  brand.addEventListener('keydown', e => { if (e.key === 'Enter') home(); });
}
// Every button answers the finger.
document.addEventListener('click', e => {
  if (e.target instanceof Element && e.target.closest('button, [data-open], summary')) { sfx.unlock(); sfx.tick(); }
}, true);
social.setPick(tripMode === 'relay' && relay ? relay.origin : trip.start, tripMode === 'relay' && relay ? relay.heading : trip.heading, tripMode, relay?.goal ?? null);
applyTrip();
online.onChange(() => {
  const account = online.account;
  if (account && account.best > best) best = account.best;
  desk.update(flight, best, newBest);
});
// A friend's share link (?ref=<id>): remember it until signed in, then befriend and kick them first.
const REF_KEY = 'oshiri.ref';
try {
  const ref = new URLSearchParams(location.search).get('ref');
  if (ref) sessionStorage.setItem(REF_KEY, ref);
} catch { /* optional */ }
online.onChange(() => {
  let ref: string | null = null;
  try { ref = sessionStorage.getItem(REF_KEY); } catch { /* optional */ }
  if (!ref || !online.account) return;
  try { sessionStorage.removeItem(REF_KEY); } catch { /* optional */ }
  if (ref === online.account.id) return;
  void online.befriend(ref).then(friend => {
    if (friend) social.challenge(friend);
    try { history.replaceState(null, '', location.pathname); } catch { /* optional */ }
  });
});
void online.boot().then(() => social.loadSpotlight());

function tap(forced = false): void {
  // During a race the next round starts only when the server says so.
  if (!forced && social.racing && (flight.phase === 'title' || flight.phase === 'result')) return;
  sfx.unlock();
  music.unlock();
  if (flight.phase === 'title' || flight.phase === 'result') {
    arena.reset();
    newBest = false;
    if (!forced && mode.kind === 'race') mode = { kind: 'solo' };
    tick = 0;
    carry = 0;
    taps = [];
    flight.mods = online.account ? shoe(online.account.wear).mods : NO_MODS;
    flight.traps = mode.kind === 'race' ? mode.traps : [];
    applyTrip();
    const rival = mode.kind === 'solo' ? social.rival : null;
    // Who gets kicked: a rival keeps their body type; otherwise the next of the six. Races use one body for fairness.
    // Signed in, the server decides the next body (it replays with it); offline we just cycle.
    flight.cast = mode.kind === 'race' ? 0 : rival ? rival.variant : online.account ? online.account.nextCast : (castTurn++ % 6);
    arena.castLine = statLine(flight.cast, desk.lang);
    arena.castName = rival ? null : CAST_NAMES[flight.cast][desk.lang];
    arena.victim = rival ? { name: rival.name, variant: rival.variant } : null;
    arena.setFaces(online.account?.picture ?? null, rival?.picture ?? null);
    desk.victimName = rival?.name ?? null;
    spaceHeld = false;
    // Everything the landing needs, fixed now: a race may end or the trip may change mid-flight.
    round = { race: mode.kind === 'race', trip: activeTrip(), rivalId: rival?.id ?? null };
  }
  if (flight.phase === 'power') {
    lockedAngle = flight.angle;
    flight.aimDefault = lockedAngle;
    try { localStorage.setItem(AIM_KEY, String(lockedAngle)); } catch { /* optional */ }
  }
  // Only taps that change something go in the log; the server rejects no-op taps.
  if (flight.tap()) taps.push(tick);
  if (flight.phase === 'angle') sfx.click();
  if (flight.phase === 'power') sfx.startCharge();
  else sfx.stopCharge();
  processEvents();
  desk.update(flight, best, newBest);
}

/** A light tap of vibration on phones that support it (Android; iPhones ignore it). */
function buzz(pattern: number | number[]): void {
  if (desk.muted) return;
  try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
}

let lastPower = 0;
/** Live commentary names the place below, first at 5 km and then every 15 km. */
let sayAtKm = 5;
const landShot = document.querySelector<HTMLCanvasElement>('[data-x="landShot"]');
let weakKicks = 0;
let goodKicks = 0;
try { goodKicks = Number(localStorage.getItem('oshiri.kicks')) || 0; } catch { /* optional */ }
arena.novice = goodKicks < 3;
// The kicker wears whatever pair the account has on.
online.onChange(() => { arena.shoe = online.account ? online.account.wear : -1; });
/** After each kick: grade it for the stamp, and teach by failure once if the player keeps tapping. */
function kicked(): void {
  sayAtKm = 5;
  // Three proper kicks and the player knows how; the in-scene coaching stops.
  if (flight.power >= .5 && arena.novice) {
    goodKicks += 1;
    try { localStorage.setItem('oshiri.kicks', String(goodKicks)); } catch { /* optional */ }
    arena.novice = goodKicks < 3;
  }
  arena.setGrade(flight.angle, flight.power);
  weakKicks = flight.power < .25 ? weakKicks + 1 : 0;
  let told = false;
  try { told = localStorage.getItem('oshiri.tipHold') === '1'; } catch { /* optional */ }
  if (weakKicks >= 2 && !told) {
    social.toast(['Hold longer to build power', '長押しでパワーが溜まる', '按久一点，力量会蓄满'][desk.lang]);
    try { localStorage.setItem('oshiri.tipHold', '1'); } catch { /* optional */ }
  }
}

function trapOwner(event: { kind: string; x: number; y: number }): void {
  const prop = flight.props.find(p => p.owner && p.kind === event.kind && p.x === event.x && p.y === event.y);
  if (prop) social.trapHit(prop.owner);
}

function processEvents(): void {
  for (const event of flight.events.splice(0)) {
    arena.effect(event, flight);
    switch (event.kind) {
      case 'result': {
        const distance = meters(flight.x);
        desk.coinOverride = null;
        newBest = distance > best;
        if (newBest) {
          best = distance;
          try { localStorage.setItem(bestKey, String(best)); } catch { /* Storage is optional. */ }
        }
        play(extra);
        sfx.stopWind();
        // The music's result jingle plays now; a coin chime marks a new best on top of it.
        if (newBest) sfx.coin(.4);
        const log = taps.slice();
        const t = round.trip ?? activeTrip();
        const landing = destination(t, t.heading, distance);
        const near = nearest(landing);
        const where = whereIs(landing).names;
        const legFrom = { lat: t.lat, lng: t.lng };
        let badge: Names | undefined;
        if (t.relay && !round.race) {
          // Advance the relay: next kick starts here, aimed at the goal.
          const r = t.relay;
          r.from = landing;
          r.legs += 1;
          r.km += distance;
          if (distanceKm(landing, r.goal) < 12) {
            r.done = true;
            // Back to single kicks; the picker offers a new relay.
            tripMode = 'single';
            badge = [`Reached ${r.goal.names[0]} · ${r.legs} kicks · ${r.km.toFixed(1)} km`, `${r.goal.names[1]}に到着！${r.legs}本・${r.km.toFixed(1)}km`, `抵达${r.goal.names[2]}！${r.legs}脚 · ${r.km.toFixed(1)}公里`];
            social.toast(badge[desk.lang]);
          } else {
            r.heading = headingTo(landing, r.goal);
            badge = relayBadge({ ...r, legs: r.legs - 1 });
          }
          saveTrip();
          social.setRelay(relay);
        }
        desk.setTrip({ start: t.names, heading: HEADINGS[t.heading], where, badge });
        const shown = desk.trip!;
        void lookupArea(landing).then(area => {
          // Off the GSI service: fall back to the nearest landmark's name.
          if (desk.trip === shown) shown.area = area ?? { pref: near.place.names, town: '' };
        });
        const mapHost = document.querySelector<HTMLElement>('[data-x="map"]');
        const l = desk.lang;
        if (mapHost) void showFlight(mapHost, legFrom, landing, { from: t.names[l], to: where[l] }).catch(() => { mapHost.hidden = true; });
        if (round.race) {
          // If the race ended while this round was in the air, it no longer counts anywhere.
          if (social.racing) social.raceDone(log, lockedAngle);
          social.resultRace();
        } else {
          const person = desk.victimName ?? ['a passer-by', '通行人', '路人'][l];
          const d = distance.toFixed(2);
          const how = flight.x > TOWN_END ? LANDED[zoneAt(flight.x).kind] : ['', '', ''];
          const text = [
            `I kicked ${person} ${d} km from ${t.names[0]}. They landed ${where[0]}. ${how[0]} Beat that?`,
            `${t.names[1]}から${person}を蹴ったら ${d} km 飛んで${where[1]}に着地。${how[1]} 超えられる？`,
            `我从${t.names[2]}把${person}踢飞了 ${d} 公里，落在${where[2]}。${how[2]} 你能超过吗？`,
          ][l];
          social.resultPending(desk.victimName ?? person, distance, text, () => arena.shotKey);
          if (online.account) void online.submit(log, lockedAngle, round.rivalId, t.id, t.heading, t.relay ? legFrom : null, arena.found).then(r => {
            if (!('error' in r)) desk.coinOverride = r.coins;
            social.resultVerdict(r, distance);
          });
        }
        break;
      }
      case 'super': sfx.swish(); kicked(); break;
      case 'godlike': sfx.superKick(); music.duck(.7, .5); buzz([18, 40, 30]); break;
      case 'kick': sfx.swish(); kicked(); break;
      case 'just': case 'butt': sfx.follow(true); buzz(10); break;
      case 'follow': sfx.follow(false); buzz(10); break;
      case 'awning': case 'manhole': case 'bounce': sfx.boing(); break;
      case 'balloon': sfx.pop(); break;
      case 'firework': sfx.firework(); break;
      case 'vending': sfx.clang(); trapOwner(event); break;
      case 'land': sfx.land(); music.duck(); buzz(22); break;
      case 'person': sfx.bonk(); break;
      case 'crow': sfx.caw(); trapOwner(event); break;
      case 'koinobori': sfx.whooshUp(); break;
      case 'torii': sfx.bell(); break;
      case 'dive': sfx.whooshUp(); break;
      case 'armed': sfx.armed(); buzz(8); break;
      case 'spring': sfx.boing(2); sfx.slideUp(.7); buzz([14, 30, 14]); break;
      case 'hop': sfx.boing(1); buzz(12); break;
      case 'skip': sfx.skip(); buzz(8); break;
      case 'roll': sfx.thump(); break;
      case 'godangle': sfx.coin(); break;
      case 'noticed': sfx.noticed(); break;
    }
  }
}

// Aiming: swipe the way you want to kick. The angle follows the direction from where the finger
// (or mouse) went down to where it is now; letting go locks it. A plain tap locks the current angle.
// Press and hold: the power bar charges while the finger is down, the swipe direction sets the
// angle, and letting go kicks. Mouse and Space work the same way.
let drag: { id: number; x: number; y: number; lastY: number; lastT: number; t0: number } | null = null;
/** A press shorter than this is a tap: it starts the charge and the next tap kicks, so a quick
    touch is never a wasted pat. */
const TAP_MS = 160;
desk.canvas.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  if (flight.phase === 'angle') {
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, lastY: event.clientY, lastT: event.timeStamp, t0: event.timeStamp };
    try { desk.canvas.setPointerCapture(event.pointerId); } catch { /* not supported */ }
    tap();
    return;
  }
  tap();
});
desk.canvas.addEventListener('pointermove', event => {
  if (flight.phase !== 'angle' && flight.phase !== 'power') return;
  // Mouse: the needle simply points at the cursor, no button needed. Touch: swipe from where the finger went down.
  if (event.pointerType === 'mouse') {
    const rect = desk.canvas.getBoundingClientRect();
    const a = arena.aimAt(event.clientX - rect.left, event.clientY - rect.top);
    if (a !== null) aimTo(a);
    return;
  }
  if (!drag || event.pointerId !== drag.id) return;
  // Slide up for steeper, down for flatter. Slow slides are fine (0.06° per px), fast ones coarse
  // (up to 0.45° per px), like pointer acceleration, so it is both quick and exact.
  const dy = drag.lastY - event.clientY;
  const v = Math.abs(dy) / Math.max(4, event.timeStamp - drag.lastT);
  const gain = Math.min(.45, .06 + v * .3);
  drag.lastY = event.clientY;
  drag.lastT = event.timeStamp;
  aimTo(flight.angle + dy * gain);
});
/** Set the angle; buzz lightly (where phones support it) on entering the super band. */
function aimTo(a: number): void {
  const was = flight.angle >= 35 && flight.angle <= 50;
  const before = flight.angle;
  flight.aim(a);
  if (flight.angle !== before) arena.showAim();
  const now = flight.angle >= 35 && flight.angle <= 50;
  if (now && !was) { try { navigator.vibrate?.(8); } catch { /* not supported */ } }
}
// Mouse wheel fine-tunes by 0.1° while aiming or charging.
// No long-press menu or image drag on the playfield.
desk.canvas.addEventListener('contextmenu', event => event.preventDefault());
desk.canvas.addEventListener('wheel', event => {
  if (flight.phase !== 'angle' && flight.phase !== 'power') return;
  event.preventDefault();
  aimTo(flight.angle + (event.deltaY < 0 ? .1 : -.1));
}, { passive: false });
const endDrag = (event: PointerEvent, lock: boolean) => {
  if (!drag || event.pointerId !== drag.id) return;
  const held = event.timeStamp - drag.t0;
  drag = null;
  // A cancelled touch (the system took the gesture) kicks too: better than a charge left running.
  void lock;
  if (flight.phase === 'power' && held >= TAP_MS) tap();
};
desk.canvas.addEventListener('pointerup', event => endDrag(event, true));
desk.canvas.addEventListener('pointercancel', event => endDrag(event, false));
window.addEventListener('keydown', event => {
  if ((flight.phase === 'angle' || flight.phase === 'power') && (event.code === 'ArrowUp' || event.code === 'ArrowDown' || event.code === 'ArrowLeft' || event.code === 'ArrowRight')) {
    const focused = event.target;
    if (focused instanceof HTMLElement && focused.closest('input, select, textarea, [contenteditable]')) return;
    event.preventDefault();
    // Arrows move 0.5°, with Shift 0.1°.
    aimTo(flight.angle + (event.code === 'ArrowUp' || event.code === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? .1 : .5));
    return;
  }
  if (event.code !== 'Space' || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
  const focused = event.target;
  if (focused instanceof HTMLElement && focused.closest('button:not([data-tap]), a, input, select, textarea, [contenteditable]')) return;
  event.preventDefault();
  if (event.repeat) return;
  if (flight.phase === 'angle') spaceHeld = true;
  tap();
});
// Space behaves like a finger: hold to charge, release to kick.
window.addEventListener('keyup', event => {
  if (event.code !== 'Space' || !spaceHeld) return;
  event.preventDefault();
  spaceHeld = false;
  if (flight.phase === 'power') tap();
});
// Leaving the window while holding Space must not kick later.
window.addEventListener('blur', () => { spaceHeld = false; drag = null; });

let previous: number | undefined;
function frame(now: number): void {
  const dt = previous === undefined ? 0 : Math.min(0.05, Math.max(0, (now - previous) / 1000));
  previous = now;
  // Fixed steps, so the tap log replays on the server to the same distance.
  carry += dt;
  while (carry >= TICK) {
    flight.step(TICK);
    tick++;
    carry -= TICK;
  }
  processEvents();
  // Continuous sounds: the charge tone follows power (wobbling once the leg cramps), the wind
  // follows speed and height in flight.
  if (flight.phase === 'power') {
    sfx.updateCharge(flight.power, Math.floor(flight.time / .85) % 2 === 1);
    // A tactile "now": one light tick each time the charge crosses the peak on the way up.
    if (flight.power > .93 && lastPower <= .93) buzz(8);
    lastPower = flight.power;
  } else {
    lastPower = 0;
    sfx.stopCharge();
  }
  if (flight.phase === 'flight' && flight.x / 100 >= sayAtKm) {
    sayAtKm += 15;
    const t = round.trip ?? activeTrip();
    const below = nearest(destination(t, t.heading, meters(flight.x))).place.names;
    arena.say([`Now over ${below[0]}!`, `ただいま${below[1]}上空！`, `现在飞过${below[2]}上空！`][desk.lang]);
  }
  arena.tapMode = flight.phase === 'power' && !drag && !spaceHeld;
  if (flight.phase === 'flight') sfx.windTo(Math.hypot(flight.vx, flight.vy), flight.y);
  else sfx.stopWind();
  // Music follows the screen: festival while aiming, chase in the air, a jingle on the result.
  music.play(flight.phase === 'result' ? 'result' : flight.phase === 'flight' || flight.phase === 'skid' || flight.phase === 'dizzy' ? 'flight' : 'title');
  // Nobody aims for nine minutes on purpose: send an idle round back to the title before the
  // server's replay limit (ten minutes) would reject it.
  if (mode.kind === 'solo' && flight.phase === 'angle' && tick > 120 * 540) { flight.phase = 'title'; arena.reset(); }
  if (mode.kind === 'race') {
    const waited = (now - mode.startedAt) / 1000;
    // Nobody holds up the room: aim and power lock themselves after a while.
    if ((flight.phase === 'angle' && waited > 7) || (flight.phase === 'power' && waited > 10)) tap(true);
    if (now - posAt > 90 && flight.phase !== 'angle' && flight.phase !== 'power') {
      posAt = now;
      social.sendPos(flight.x, flight.y, flight.rot, flight.phase);
    }
  }
  desk.update(flight, best, newBest);
  arena.update(flight, dt, best, desk.lang);
  if (flight.phase === 'result' && landShot) arena.shot(landShot, flight, desk.lang, desk.trip?.area === 'sea');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
