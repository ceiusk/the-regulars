import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import type { RegularOpponent } from './data';
import { tr } from '../i18n';
import { writeIndex } from './storage';
import roomLayoutJson from '../data/roomLayout.json';
import type { ScoreEntry } from '../game/types';

interface OpponentSelectProps {
  opponents: RegularOpponent[];
  onBack?: () => void;
  onSitDown: (opponent: RegularOpponent) => void;
  result?: ScoreEntry | null;
  onRematch?: () => void;
  onStandUp?: () => void;
}

type RegularId = RegularOpponent['id'];

interface LayoutChar {
  id: RegularId;
  asset: string | null;
  anchor_x: number;
  anchor_y_bottom: number;
  height_ratio?: number;
  camera_center_x: number;
}

interface Camera {
  x: number;
  y: number;
  s: number;
  pb: number;
  pc: number;
  pf: number;
}

const BASE = import.meta.env.BASE_URL;
const WORLD_W = 2240;
const WORLD_H = 1120;

// A wide cover shot opens the room, then each focused person is framed by layout.json.
const FOCUS_FIGURE = 0.5; // focused cutout height as a share of the viewport height
const FOCUS_BOTTOM = 0.9; // focused cutout bottom edge
const PICK_ZOOM = 1.03; // small lean-in when the person looks up at you
const ESTABLISH_MS = 900; // wide establishing shot before the camera pushes into the first person
const PICK_CUT_MS = 120; // tap -> hard cut to picked_01 (room dims first)
const PICK_HOLD_MS = 900; // tap -> picked_01 held, then the ink frame fades and the camera pushes into the match
const PICK_PUSH_MS = 420; // camera push into the match
const INTRO_MS = 3200; // title + hint fade in, hold about 2s, fade out
const MIRROR_SCREEN = { left: 2060, top: 460, width: 140, height: 140 }; // world patch holding the CRT glass from room/interior.webp
const MIRROR_SCREEN_CENTER = { x: 2130, y: 533.5 };
const MIRROR_W = 280;
const MIRROR_H = 340;
const MIRROR_STATES = ['focused', 'closed', 'smug', 'grudge_anger'] as const;
const SWIPE_TAP_THRESHOLD_PX = 40;
const SNAP_THRESHOLD_PX = 48;

const MOOD: Record<RegularId, { ch: string; epi: [string, string] }> = {
  intern: { ch: 'CH.1', epi: ['counter duty', 'trực quầy'] },
  gremlin: { ch: 'CH.2', epi: ['double pudding', 'pudding đôi'] },
  accountant: { ch: 'CH.3', epi: ['snack fund', 'quỹ ăn vặt'] },
  monk: { ch: 'CH.4', epi: ['the wobbly table', 'cái bàn khập khiễng'] },
  sumo: { ch: 'CH.5', epi: ['good push', 'cú đẩy đẹp'] },
  queen: { ch: 'CH.6', epi: ['deadline', 'hạn chót'] },
  mirror: { ch: 'CH.7', epi: ['', ''] },
};

// Picker v4 activity frames: hard frame swaps on one shared canvas per character, ping-pong per README.
// 1 frame holds idle_01; 2-frame loops play 1-2; 4-frame loops play 1-2-3-4-3-2. `step` is ms per frame; Monk also rests longer on frame 1.
// Intern holds idle_01 only: its idle_02 is a separate drawing (head, hair, hand and table sit in different places),
// so any hard swap between the two pops regardless of alignment or squeezing. Breathing still keeps the pose alive.
const FRAMES: Partial<Record<RegularId, { count: number; step: number; holdFirst?: number }>> = {
  intern: { count: 1, step: 550 },
  gremlin: { count: 2, step: 380 },
  accountant: { count: 4, step: 600 },
  monk: { count: 2, step: 900, holdFirst: 1800 },
  sumo: { count: 4, step: 500 },
  queen: { count: 2, step: 650 },
};
const frameSeq = (count: number) => (count <= 1 ? [1] : count === 2 ? [1, 2] : [1, 2, 3, 4, 3, 2]);

// The activity frame is the static base layer; breathing lives on a masked copy of the upper body only,
// so tables, cups, notebooks, chairs and legs never move. picked swaps to picked_01 (hard cut).
function PersonSprite({ id, alt, picked, cut }: { id: RegularId; alt: string; picked: boolean; cut: boolean }) {
  const spec = FRAMES[id];
  const [pos, setPos] = useState(0);
  useEffect(() => {
    if (!spec || picked || spec.count <= 1) return;
    const seq = frameSeq(spec.count);
    const frameNo = seq[pos % seq.length];
    const delay = frameNo === 1 && spec.holdFirst ? spec.holdFirst : spec.step;
    const timer = window.setTimeout(() => setPos((p) => (p + 1) % seq.length), delay);
    return () => window.clearTimeout(timer);
  }, [spec, picked, pos]);
  const seq = spec ? frameSeq(spec.count) : [1];
  const frameNo = seq[pos % seq.length];
  const base = `${BASE}assets/room/frames/${id}`;
  const src = cut
    ? `${base}/picked_01.webp`
    : spec ? `${base}/idle_0${frameNo}.webp` : `${BASE}assets/room/characters/${id}_room.webp`;
  return (
    <>
      <img className="person-img" src={src} alt={alt} draggable={false} />
      <span className="person-breathe-top" aria-hidden="true">
        <img className="person-img" src={src} alt="" draggable={false} />
      </span>
    </>
  );
}
const BREATHE_DELAY: Record<RegularId, string> = {
  intern: '0s', gremlin: '-1.1s', accountant: '-2.4s', monk: '-1.7s', sumo: '-0.3s', queen: '-2.9s', mirror: '0s',
};
const BREATHE_DUR: Record<RegularId, string> = {
  gremlin: '3.4s', intern: '3.6s', accountant: '4.0s', queen: '3.8s', sumo: '3.9s', monk: '4.0s', mirror: '0s',
};
const BREATHE_ORIGIN: Record<RegularId, string> = {
  intern: '68%', gremlin: '74%', accountant: '64%', monk: '56%', sumo: '64%', queen: '62%', mirror: '92%',
};

// trimmed cutout width / height from scripts/room-assets.mjs, used to keep the focused figure inside the viewport
const FIG_ASPECT: Record<RegularId, number> = {
  intern: 988 / 1666,
  gremlin: 1137 / 1324,
  accountant: 939 / 1564,
  monk: 1040 / 1388,
  sumo: 1161 / 1462,
  queen: 1278 / 1609,
  mirror: 0.8,
};
const FOCUS_EDGE = 16; // px of breathing room between a focused cutout and the screen edge

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function lerpCam(a: Camera, b: Camera, t: number): Camera {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    s: a.s + (b.s - a.s) * t,
    pb: a.pb + (b.pb - a.pb) * t,
    pc: a.pc + (b.pc - a.pc) * t,
    pf: a.pf + (b.pf - a.pf) * t,
  };
}

function betweenCam(a: Camera, b: Camera, t: number, dip: number): Camera {
  const c = lerpCam(a, b, t);
  c.s *= 1 - dip * Math.sin(Math.PI * t);
  return c;
}

function coverS(vw: number, vh: number): number {
  const base = Math.max(vw / (WORLD_W * 0.94), vh / (WORLD_H * 0.94));
  // on desktop the room fits in one view and the people look clustered; zoom in a bit so they spread to their corners and the camera pans
  return vw >= 760 ? base * 1.25 : base;
}

// Wide shot that fills the whole viewport height: the room overflows the width and is never letterboxed.
function wideCam(vw: number, vh: number, worldX: number): Camera {
  const s = coverS(vw, vh);
  return { x: keepInteriorX(worldX, s, vw), y: WORLD_H / 2, s, pb: 0.94, pc: 1, pf: 1.16 };
}

function keepInteriorX(x: number, s: number, vw: number): number {
  // never let the left/right edge of the interior plate enter the frame
  const half = vw / (2 * s * 0.94);
  if (half * 2 >= WORLD_W) return WORLD_W / 2;
  return clamp(x, half, WORLD_W - half);
}

function focusCam(layout: LayoutChar, vw: number, vh: number, picked: boolean): Camera {
  if (layout.id === 'mirror') {
    const s = coverS(vw, vh) * (picked ? 2.35 : 2.25);
    // keep the interior plate's left and right edges outside the viewport; the CRT stays toward the right
    const x = keepInteriorX(layout.camera_center_x * WORLD_W, s, vw);
    const y = MIRROR_SCREEN_CENTER.y + (0.5 - 0.44) * (vh / s);
    return { x, y, s, pb: 0.94, pc: 1, pf: 1.16 };
  }
  const hr = layout.height_ratio ?? 0.54;
  const figurePx = FOCUS_FIGURE * vh * (picked ? PICK_ZOOM : 1);
  const s = Math.max(figurePx / (hr * WORLD_H), coverS(vw, vh));
  const anchorX = layout.anchor_x * WORLD_W;
  let x = layout.camera_center_x * WORLD_W;
  // if camera_center_x would push a wide cutout past an edge, nudge the camera just enough to keep the whole figure in view
  const halfFigure = (hr * WORLD_H * FIG_ASPECT[layout.id] * s) / 2;
  const minCenter = Math.min(vw / 2, halfFigure + FOCUS_EDGE);
  const maxCenter = Math.max(vw / 2, vw - halfFigure - FOCUS_EDGE);
  const centerAt = (cand: number) => vw / 2 + (anchorX - cand) * s;
  if (centerAt(x) < minCenter) x = anchorX - (minCenter - vw / 2) / s;
  else if (centerAt(x) > maxCenter) x = anchorX - (maxCenter - vw / 2) / s;
  x = keepInteriorX(x, s, vw);
  const y = layout.anchor_y_bottom * WORLD_H - (FOCUS_BOTTOM - 0.5) * (vh / s);
  return { x, y, s, pb: 0.94, pc: 1, pf: 1.16 };
}

export default function OpponentSelect({ opponents, onSitDown, onBack, result, onRematch, onStandUp }: OpponentSelectProps) {
  const byId = useMemo(() => Object.fromEntries(opponents.map((o) => [o.id, o])) as Record<RegularId, RegularOpponent>, [opponents]);
  const lastIndex = opponents.length - 1;
  const resultIndex = result ? opponents.findIndex((o) => o.id === result.botId) : -1;

  const [activeIndex, setActiveIndex] = useState<number>(() => (resultIndex >= 0 ? resultIndex : 0));
  const [wide, setWide] = useState(true);
  const [introOn, setIntroOn] = useState(() => !result);
  const [pickedId, setPickedId] = useState<RegularId | null>(() => (result ? result.botId : null));
  const [pickedCutId, setPickedCutId] = useState<RegularId | null>(() => (result ? result.botId : null));
  const [leaving, setLeaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [shakeId, setShakeId] = useState<RegularId | null>(null);
  const [mirrorFlash, setMirrorFlash] = useState<string | null>(null);
  const [vp, setVp] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));

  const layoutById = useMemo(
    () => Object.fromEntries(roomLayoutJson.characters.map((c) => [c.id, c as LayoutChar])) as Record<RegularId, LayoutChar>,
    [],
  );

  const activeOpponent = opponents[activeIndex];
  const isPicked = pickedId === activeOpponent.id;

  // ----- camera
  const initialWide = wideCam(vp.w, vp.h, layoutById[opponents[activeIndex].id].camera_center_x * WORLD_W);
  const camRef = useRef<Camera>(initialWide);
  const [cam, setCam] = useState<Camera>(initialWide);
  const animRef = useRef<number | null>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const cutTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const resultRef = useRef<ScoreEntry | null | undefined>(result);
  const mountedRef = useRef(false);

  const stopAnim = useCallback(() => {
    if (animRef.current !== null) cancelAnimationFrame(animRef.current);
    animRef.current = null;
  }, []);

  const setCameraNow = useCallback((c: Camera) => {
    camRef.current = c;
    setCam(c);
  }, []);

  const animateTo = useCallback((to: Camera, ms: number, dip = 0, fromOverride?: Camera) => {
    stopAnim();
    const from = fromOverride ?? camRef.current;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = clamp((now - t0) / ms, 0, 1);
      const e = easeInOut(t);
      const next = dip > 0 ? betweenCam(from, to, e, dip) : lerpCam(from, to, e);
      camRef.current = next;
      setCam(next);
      if (t < 1) animRef.current = requestAnimationFrame(tick);
      else animRef.current = null;
    };
    animRef.current = requestAnimationFrame(tick);
  }, [stopAnim]);

  // ----- pointer / drag bookkeeping
  const downRef = useRef<{ id: number; x: number; y: number; person: RegularId | null; moved: boolean } | null>(null);
  const dragRef = useRef<{ neighbor: number | null; progress: number; base: Camera | null }>({ neighbor: null, progress: 0, base: null });

  const measure = useCallback(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    setVp((old) => (Math.abs(old.w - w) < 1 && Math.abs(old.h - h) < 1 ? old : { w, h }));
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [measure]);

  useEffect(() => () => {
    stopAnim();
    if (leaveTimerRef.current !== null) window.clearTimeout(leaveTimerRef.current);
    if (cutTimerRef.current !== null) window.clearTimeout(cutTimerRef.current);
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
  }, [stopAnim]);

  // warm the v4 frame cache so hard frame swaps never show a blank frame
  useEffect(() => {
    for (const [id, spec] of Object.entries(FRAMES)) {
      if (!spec) continue;
      for (let i = 1; i <= spec.count; i++) {
        const img = new Image();
        img.src = `${BASE}assets/room/frames/${id}/idle_0${i}.webp`;
      }
      const pick = new Image();
      pick.src = `${BASE}assets/room/frames/${id}/picked_01.webp`;
    }
  }, []);

  useEffect(() => {
    writeIndex('last-opponent-index', activeIndex);
  }, [activeIndex]);

  // first load: a wide establishing shot (max 1.2s), then the camera pushes into Intern (or the bot from the match just played)
  useEffect(() => {
    mountedRef.current = true;
    const idx = resultRef.current ? Math.max(0, opponents.findIndex((o) => o.id === resultRef.current!.botId)) : activeIndex;
    const target = opponents[idx] ?? opponents[0];
    setCameraNow(wideCam(vp.w, vp.h, WORLD_W / 2));
    setWide(true);
    const timer = window.setTimeout(() => {
      setWide(false);
      animateTo(focusCam(layoutById[target.id], vp.w, vp.h, !!resultRef.current), 900, 0);
    }, ESTABLISH_MS);
    return () => {
      mountedRef.current = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the entry title and hint fade in, hold about two seconds, then fade out for good
  useEffect(() => {
    if (!introOn) return;
    const timer = window.setTimeout(() => setIntroOn(false), INTRO_MS);
    return () => window.clearTimeout(timer);
  }, [introOn]);

  // viewport changes: keep the current subject framed
  useEffect(() => {
    if (!mountedRef.current) return;
    const to = wide
      ? wideCam(vp.w, vp.h, WORLD_W / 2)
      : focusCam(layoutById[activeOpponent.id], vp.w, vp.h, isPicked);
    setCameraNow(to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vp.w, vp.h]);

  // after a match, "Đứng dậy" goes back to a wide establishing shot, then glides into the person you just played
  useEffect(() => {
    let timer: number | undefined;
    if (resultRef.current && !result) {
      setPickedId(null);
      setPickedCutId(null);
      setLeaving(false);
      setWide(true);
      setCameraNow(wideCam(vp.w, vp.h, WORLD_W / 2));
      timer = window.setTimeout(() => {
        setWide(false);
        animateTo(focusCam(layoutById[activeOpponent.id], vp.w, vp.h, false), 900, 0);
      }, ESTABLISH_MS);
    }
    resultRef.current = result;
    return () => { if (timer !== undefined) window.clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  // ----- mirror CRT idle flicker
  useEffect(() => {
    let blinkT: number | undefined;
    let moodT: number | undefined;
    const blink = window.setInterval(() => {
      setMirrorFlash('closed');
      blinkT = window.setTimeout(() => setMirrorFlash((m) => (m === 'closed' ? null : m)), 240);
    }, 3700);
    const mood = window.setInterval(() => {
      setMirrorFlash('smug');
      moodT = window.setTimeout(() => setMirrorFlash((m) => (m === 'smug' ? null : m)), 1500);
    }, 8900);
    return () => {
      window.clearInterval(blink);
      window.clearInterval(mood);
      if (blinkT !== undefined) window.clearTimeout(blinkT);
      if (moodT !== undefined) window.clearTimeout(moodT);
    };
  }, []);

  // ----- actions
  const triggerShake = useCallback((id: RegularId) => {
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    setShakeId(null);
    window.requestAnimationFrame(() => {
      setShakeId(id);
      shakeTimerRef.current = window.setTimeout(() => setShakeId(null), 260);
    });
  }, []);

  const cancelHold = useCallback(() => {
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    if (cutTimerRef.current !== null) {
      window.clearTimeout(cutTimerRef.current);
      cutTimerRef.current = null;
    }
    setPickedCutId(null);
  }, []);

  const focusIndex = useCallback((index: number, ms = 760, dip = 0.2) => {
    const clamped = clamp(index, 0, lastIndex);
    const from = camRef.current;
    cancelHold();
    setActiveIndex(clamped);
    setPickedId(null);
    setPickedCutId(null);
    setLeaving(false);
    setWide(false);
    setDragging(false);
    setIntroOn(false);
    animateTo(focusCam(layoutById[opponents[clamped].id], vp.w, vp.h, false), ms, dip, from);
  }, [animateTo, cancelHold, layoutById, lastIndex, opponents, vp.h, vp.w]);

  const pushIntoMatch = useCallback((id: RegularId) => {
    const opponent = opponents.find((o) => o.id === id);
    if (!opponent) return;
    setLeaving(true);
    const to = focusCam(layoutById[id], vp.w, vp.h, true);
    animateTo({ ...to, s: to.s * 1.06 }, PICK_PUSH_MS, 0);
    leaveTimerRef.current = window.setTimeout(() => onSitDown(opponent), PICK_PUSH_MS + 30);
  }, [animateTo, layoutById, onSitDown, opponents, vp.h, vp.w]);

  const pickPerson = useCallback((id: RegularId) => {
    if (leaving || result) return;
    const index = opponents.findIndex((o) => o.id === id);
    if (index < 0) return;
    if (wide || index !== activeIndex) {
      focusIndex(index, 780, 0);
      return;
    }
    const opponent = opponents[index];
    if (opponent.locked) {
      triggerShake(id);
      return;
    }
    if (pickedId === id) {
      // second selection: sit down and enter the match
      pushIntoMatch(id);
      return;
    }
    cancelHold();
    setIntroOn(false);
    setPickedId(id);
    animateTo(focusCam(layoutById[id], vp.w, vp.h, true), 380, 0);
    // 120ms: hard cut to picked_01; hold it, then fade the ink frame and push the camera into the match
    cutTimerRef.current = window.setTimeout(() => setPickedCutId(id), PICK_CUT_MS);
    // no auto push: the player must select (tap) a second time to sit down
  }, [activeIndex, animateTo, cancelHold, focusIndex, layoutById, leaving, opponents, pickedId, pushIntoMatch, result, triggerShake, vp.h, vp.w, wide]);

  // ----- keyboard (desktop)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (leaving || result) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        const next = activeIndex + 1;
        if (next <= lastIndex) focusIndex(next);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        const prev = activeIndex - 1;
        if (prev >= 0) focusIndex(prev);
      } else if (event.key === 'Escape') {
        if (pickedId) {
          cancelHold();
          setPickedId(null);
          animateTo(focusCam(layoutById[activeOpponent.id], vp.w, vp.h, false), 420, 0);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, activeOpponent.id, animateTo, cancelHold, focusIndex, lastIndex, layoutById, leaving, pickedId, result, vp.h, vp.w]);

  // ----- swipe / tap on the room
  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (leaving) return;
    const target = event.target as HTMLElement;
    if (target.closest('[data-ui="true"]')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const personEl = target.closest('[data-person-id]');
    const person = (personEl?.getAttribute('data-person-id') as RegularId | null) ?? null;
    downRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, person, moved: false };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* already released */ }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const down = downRef.current;
    if (!down || down.id !== event.pointerId) return;
    const dx = event.clientX - down.x;
    const dy = event.clientY - down.y;
    if (!dragging) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
      down.moved = true;
      cancelHold();
      setDragging(true);
      setPickedId(null);
      setIntroOn(false);
    }
    const dir = dx < 0 ? 1 : -1;
    const neighborIndex = activeIndex + dir;
    const neighbor = neighborIndex >= 0 && neighborIndex <= lastIndex ? neighborIndex : null;
    const base = wide
      ? wideCam(vp.w, vp.h, WORLD_W / 2)
      : focusCam(layoutById[activeOpponent.id], vp.w, vp.h, false);
    const progress = neighbor === null ? 0 : clamp(Math.abs(dx) / (vp.w * 0.62), 0, 1);
    dragRef.current = { neighbor, progress, base };
    if (neighbor === null) { setCameraNow(base); return; }
    const to = focusCam(layoutById[opponents[neighbor].id], vp.w, vp.h, false);
    setCameraNow(betweenCam(base, to, progress, 0.24));
  };

  const finishPointer = (event: ReactPointerEvent<HTMLElement>, cancelled: boolean) => {
    const down = downRef.current;
    if (!down || down.id !== event.pointerId) return;
    downRef.current = null;
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* already released */ }

    if (cancelled) {
      if (dragging) {
        const base = dragRef.current.base;
        setDragging(false);
        dragRef.current = { neighbor: null, progress: 0, base: null };
        animateTo(base ?? focusCam(layoutById[activeOpponent.id], vp.w, vp.h, isPicked), 320, 0);
      }
      return;
    }

    const dx = event.clientX - down.x;
    const dy = event.clientY - down.y;

    if (dragging) {
      const { neighbor, progress, base } = dragRef.current;
      setDragging(false);
      dragRef.current = { neighbor: null, progress: 0, base: null };
      if (neighbor !== null && (Math.abs(dx) >= SNAP_THRESHOLD_PX || progress >= 0.2)) {
        const from = camRef.current;
        setActiveIndex(neighbor);
        setPickedId(null);
        setWide(false);
        setIntroOn(false);
        animateTo(focusCam(layoutById[opponents[neighbor].id], vp.w, vp.h, false), 780, 0.1, from);
      } else {
        animateTo(base ?? focusCam(layoutById[activeOpponent.id], vp.w, vp.h, false), 340, 0);
      }
      return;
    }

    const isTap = Math.abs(dx) <= SWIPE_TAP_THRESHOLD_PX && Math.abs(dy) <= SWIPE_TAP_THRESHOLD_PX;
    if (!isTap) return;

    if (down.person) {
      pickPerson(down.person);
      return;
    }

    if (pickedId) {
      cancelHold();
      setPickedId(null);
      animateTo(focusCam(layoutById[activeOpponent.id], vp.w, vp.h, false), 420, 0);
    }
  };

  const onPersonKey = (event: ReactKeyboardEvent<HTMLButtonElement>, id: RegularId) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      pickPerson(id);
    }
  };

  const stopPointer = (event: ReactPointerEvent<HTMLElement>) => event.stopPropagation();

  // ----- derived visual state
  const resultOn = Boolean(result) && !leaving;
  const hasFocus = !wide && !dragging;
  // keep the subject sharp during the wide establishing shot so it does not pop when focus activates
  const focusId: RegularId | null = wide ? activeOpponent.id : (hasFocus ? activeOpponent.id : null);
  const mirrorMood = shakeId === 'mirror' ? 'grudge_anger' : pickedId === 'mirror' ? 'smug' : mirrorFlash ?? 'focused';
  const mirrorL = layoutById.mirror;
  const mirrorBox = {
    left: mirrorL.anchor_x * WORLD_W - MIRROR_W / 2,
    top: mirrorL.anchor_y_bottom * WORLD_H - MIRROR_H,
    width: MIRROR_W,
    height: MIRROR_H,
  };

  const plane = (p: number): CSSProperties => ({
    width: WORLD_W,
    height: WORLD_H,
    transform: `translate3d(${vp.w / 2 - cam.x * cam.s * p}px, ${vp.h / 2 - cam.y * cam.s * p}px, 0) scale(${cam.s * p})`,
  });

  const mood = MOOD[activeOpponent.id];
  const verdictWord = result ? (result.reason === 'out of hearts' ? tr(['DOWN!', 'GỤC!']) : result.result === 'win' ? tr(['WIN!', 'THẮNG!']) : result.result === 'loss' ? tr(['LOSS', 'THUA']) : tr(['DRAW', 'HOÀ'])) : '';
  const verdictReason = result ? (result.mateName?.toUpperCase() ?? (result.reason === 'resign' ? tr(['RESIGNED', 'XIN THUA']) : result.reason === 'draw' ? tr(['DRAW', 'HOÀ CỜ']) : result.reason === 'flag' ? tr(['OUT OF TIME', 'HẾT GIỜ']) : result.reason === 'out of hearts' ? tr(['OUT OF HEARTS', 'HẾT TIM']) : tr(['STALEMATE', 'HẾT NƯỚC ĐI']))) : '';

  return (
    <main
      className={`regulars-shell room-shell${wide ? ' is-wide' : ''}${hasFocus ? ' has-focus' : ''}${dragging ? ' is-swiping' : ''}${leaving ? ' is-leaving' : ''}${resultOn ? ' is-result' : ''}${isPicked ? ' is-picking' : ''}`}
      aria-label={tr(['Choose an opponent in the room', 'Chọn đối thủ trong phòng'])}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => finishPointer(e, false)}
      onPointerCancel={(e) => finishPointer(e, true)}
    >
      {/* farthest plane: interior */}
      <div className="room-plane room-bg" style={plane(cam.pb)} aria-hidden="true">
        <img className="room-floor-ext" src={`${BASE}assets/room/room/floor-extension.webp`} alt="" draggable={false} />
        <img className="room-bg-img" src={`${BASE}assets/room/room/interior.webp`} alt="" draggable={false} />
      </div>

      {/* Mirror lives on the interior plane, so its glass sits exactly on the CRT painted in interior.webp */}
      <div className="room-plane room-mirror-plane" style={plane(cam.pb)}>
        <button
          type="button"
          className={[
            'room-person',
            'room-mirror',
            focusId === 'mirror' ? 'is-focus' : '',
            pickedId === 'mirror' ? 'is-picked' : '',
            shakeId === 'mirror' ? 'is-shaking' : '',
            byId.mirror.locked ? 'is-locked' : '',
          ].filter(Boolean).join(' ')}
          data-person-id="mirror"
          data-state={pickedId === 'mirror' ? 'picked' : 'idle'}
          aria-label={byId.mirror.locked ? tr(['Locked opponent', 'Đối thủ chưa mở khóa']) : `${byId.mirror.displayName}, ${byId.mirror.displayRating}`}
          style={{ left: mirrorBox.left, top: mirrorBox.top, width: mirrorBox.width, height: mirrorBox.height }}
          onKeyDown={(e) => onPersonKey(e, 'mirror')}
        >
          <span className="mirror-lift">
            <span
              className="mirror-screen"
              aria-hidden="true"
              style={{
                left: MIRROR_SCREEN.left - mirrorBox.left,
                top: MIRROR_SCREEN.top - mirrorBox.top,
                width: MIRROR_SCREEN.width,
                height: MIRROR_SCREEN.height,
              }}
            >
              {MIRROR_STATES.map((state) => (
                <img
                  key={state}
                  className={mirrorMood === state ? 'on' : ''}
                  src={`${BASE}assets/room/mirror/${state}.webp`}
                  alt=""
                  draggable={false}
                />
              ))}
              <span className="mirror-static" aria-hidden="true" />
            </span>
          </span>
        </button>
      </div>

      {/* characters plane */}
      <div className="room-plane room-mid" style={plane(cam.pc)}>
        {roomLayoutJson.characters.filter((c) => c.asset).map((lc) => {
          const id = lc.id as RegularId;
          const opp = byId[id];
          const picked = pickedId === id;
          const cut = pickedCutId === id;
          const isFocus = focusId === id;
          const classes = [
            'room-person',
            `is-${id}`,
            isFocus ? 'is-focus' : '',
            picked ? 'is-picked' : '',
            shakeId === id ? 'is-shaking' : '',
            opp.locked ? 'is-locked' : '',
          ].filter(Boolean).join(' ');
          return (
            <button
              key={id}
              type="button"
              className={classes}
              data-person-id={id}
              data-state={picked ? 'picked' : 'idle'}
              aria-label={opp.locked ? tr(['Locked opponent', 'Đối thủ chưa mở khóa']) : `${opp.displayName}, ${opp.displayRating}`}
              style={{
                left: `${lc.anchor_x * 100}%`,
                bottom: `${(1 - lc.anchor_y_bottom) * 100}%`,
                height: `${(lc.height_ratio ?? 0.54) * 100}%`,
              }}
              onKeyDown={(e) => onPersonKey(e, id)}
            >
              <span className="person-lift">
                <span className="person-breathe" style={{ ['--br-delay' as string]: BREATHE_DELAY[id], ['--br-dur' as string]: BREATHE_DUR[id], ['--br-origin' as string]: BREATHE_ORIGIN[id] } as CSSProperties}>
                  {cut && <span className="pick-tone" aria-hidden="true" />}
                  <PersonSprite id={id} alt={opp.locked ? tr(['Locked opponent', 'Đối thủ chưa mở khóa']) : opp.displayName} picked={picked} cut={cut} />
                  {cut && id === 'intern' && <span className="pick-fx fx-tap" aria-hidden="true"><i /><i /><i /></span>}
                  {cut && id === 'gremlin' && <span className="pick-fx fx-screen" aria-hidden="true" />}
                  {cut && id === 'accountant' && <span className="pick-fx fx-glint" aria-hidden="true" />}
                  {cut && id === 'sumo' && (
                    <>
                      <span className="pick-fx fx-clack" aria-hidden="true"><i /><i /></span>
                      <span className="pick-steam bento" aria-hidden="true"><i /><i /><i /></span>
                    </>
                  )}
                  {cut && id === 'queen' && <span className="pick-fx fx-page" aria-hidden="true" />}
                  {cut && (
                    <span className="pick-frame" aria-hidden="true"><i /><i /><i /><i /></span>
                  )}
                </span>
              </span>
            </button>
          );
        })}

      </div>

      {/* fastest plane: keyed foreground leaves and furniture, masked clear through the middle so it never crosses a face */}
      <div className="room-fg-view" aria-hidden="true">
        <div className="room-plane room-fg" style={plane(cam.pf)}>
          <img src={`${BASE}assets/room/room/foreground.webp`} alt="" draggable={false} />
        </div>
      </div>

      <div className={`room-shade${hasFocus ? ' on' : ''}${resultOn ? ' result' : ''}`} aria-hidden="true" />

      {onBack && (
        <button
          type="button"
          className="room-ui room-back"
          data-ui="true"
          onPointerDown={stopPointer}
          onPointerUp={stopPointer}
          onClick={onBack}
        >
          {tr(['BACK', 'QUAY LẠI'])}
        </button>
      )}

      {pickedId && !leaving && !result && (
        <button
          type="button"
          className="room-ui room-sit"
          data-ui="true"
          onPointerDown={stopPointer}
          onPointerUp={stopPointer}
          onClick={() => pushIntoMatch(pickedId)}
        >
          {tr(['SIT DOWN', 'NGỒI XUỐNG'])}
        </button>
      )}

      {introOn && !result && !pickedId && !leaving && (
        <div className="room-intro" aria-hidden="true">
          <p className="intro-eyebrow">THE REGULARS</p>
          <p className="intro-line">{tr(['Swipe to move along the room. Tap once to look, tap again to sit down.', 'Quẹt để lia qua phòng. Chạm một lần để nhìn, chạm lần nữa để ngồi xuống.'])}</p>
        </div>
      )}

      {resultOn && result && (
        <section className={`room-verdict is-${result.result}`} data-ui="true" aria-live="polite" onPointerDown={stopPointer} onPointerUp={stopPointer}>
          <p className="verdict-eyebrow">{mood.ch} · {activeOpponent.displayName} · {result.mode.toUpperCase()}</p>
          <h2 className="verdict-word">{verdictWord}</h2>
          <p className="verdict-sub">{verdictReason}{result.title ? ` · ${result.title}` : ''}</p>
          <div className="verdict-actions">
            <button type="button" className="verdict-sit" onClick={onRematch}>{tr(['Sit again', 'Ngồi lại'])}</button>
            <button type="button" className="verdict-leave" onClick={onStandUp}>{tr(['Stand up', 'Đứng dậy'])}</button>
          </div>
        </section>
      )}
    </main>
  );
}
