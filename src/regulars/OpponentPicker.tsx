import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import type { RegularOpponent } from './data';
import { tr } from '../i18n'
import { readIndex, writeIndex } from './storage';

interface OpponentSelectProps {
  opponents: RegularOpponent[];
  onBack?: () => void;
  onSitDown: (opponent: RegularOpponent) => void;
}

const BASE = import.meta.env.BASE_URL

// Room mood per person: light colour [r,g,b], epithet [en, vi], chapter.
const MOOD: Record<string, { ar: number; op: string; mw: number; rgb: string; ch: string; epi: [string, string] }> = {
  intern: { ar: 0.601, op: '50%', mw: 80, rgb: '255, 196, 120', ch: 'CH.1', epi: ['counter duty', 'trực quầy'] },
  gremlin: { ar: 0.615, op: '50%', mw: 80, rgb: '140, 235, 170', ch: 'CH.2', epi: ['double pudding', 'pudding đôi'] },
  accountant: { ar: 0.649, op: '50%', mw: 80, rgb: '255, 236, 170', ch: 'CH.3', epi: ['snack fund', 'quỹ ăn vặt'] },
  monk: { ar: 0.719, op: '50%', mw: 80, rgb: '255, 170, 90', ch: 'CH.4', epi: ['the wobbly table', 'cái bàn khập khiễng'] },
  sumo: { ar: 1.02, op: '63%', mw: 92, rgb: '255, 120, 96', ch: 'CH.5', epi: ['good push', 'cú đẩy đẹp'] },
  queen: { ar: 1.05, op: '46%', mw: 92, rgb: '214, 160, 255', ch: 'CH.6', epi: ['deadline', 'hạn chót'] },
  mirror: { ar: 0.767, op: '50%', mw: 80, rgb: '110, 225, 255', ch: 'CH.7', epi: ['', ''] },
}
const RAYS = Array.from({ length: 40 }, (_, i) => {
  const a = (i / 40) * Math.PI * 2, w = 0.035 + ((i * 7) % 5) * 0.012
  const p = (r: number, d: number) => `${50 + Math.cos(a + d) * r},${50 + Math.sin(a + d) * r}`
  return `${p(0, 0)} ${p(80, -w)} ${p(80, w)}`
})
const MOTES = Array.from({ length: 16 }, (_, i) => ({
  l: (i * 61) % 100, t: (i * 37) % 80, s: 2 + (i % 3), d: -((i * 1.7) % 9), u: 7 + (i % 5) * 2,
}))
const NEAR_SCALE = 1.9 // foreground = out-of-focus copy of the user's own panorama, this much larger
const SWIPE_TAP_THRESHOLD_PX = 40;
const SNAP_THRESHOLD_PX = 48;
const LAST_INDEX_KEY = 'last-opponent-index';

export default function OpponentSelect({ opponents, onSitDown, onBack }: OpponentSelectProps) {
  const [activeIndex, setActiveIndex] = useState<number>(() =>
    readIndex(LAST_INDEX_KEY, opponents.length, 0),
  );
  const [isPicked, setIsPicked] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [isPopping, setIsPopping] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 390,
  );
  const [panoramaWidth, setPanoramaWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth * 3 : 1170,
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const panoramaImgRef = useRef<HTMLImageElement | null>(null);
  const pointerStartRef = useRef<{
    id: number;
    x: number;
    y: number;
    moved: boolean;
    onPanel: boolean;
  } | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const popTimerRef = useRef<number | null>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const dirRef = useRef(1);

  const activeOpponent = opponents[activeIndex];
  const lastIndex = opponents.length - 1;

  useEffect(() => {
    writeIndex(LAST_INDEX_KEY, activeIndex);
  }, [activeIndex]);

  const measureLayout = useCallback(() => {
    const nextViewportW = stageRef.current ? stageRef.current.clientWidth : window.innerWidth;
    setViewportWidth(nextViewportW);
    if (panoramaImgRef.current && panoramaImgRef.current.clientWidth > 0) {
      setPanoramaWidth(panoramaImgRef.current.clientWidth);
    } else {
      setPanoramaWidth(nextViewportW * 3);
    }
  }, []);

  useEffect(() => {
    measureLayout();
    window.addEventListener('resize', measureLayout);
    return () => window.removeEventListener('resize', measureLayout);
  }, [measureLayout]);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
      if (leaveTimerRef.current !== null) window.clearTimeout(leaveTimerRef.current);
    };
  }, []);

  const goToIndex = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(lastIndex, next));
      if (clamped !== activeIndex) {
        dirRef.current = clamped > activeIndex ? 1 : -1;
        setActiveIndex(clamped);
        setIsPicked(false);
        setIsPopping(false);
        setIsShaking(false);
      }
    },
    [activeIndex, lastIndex],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goToIndex(activeIndex - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goToIndex(activeIndex + 1);
      } else if (event.key === 'Escape') {
        setIsPicked(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, goToIndex]);

  const triggerShake = useCallback(() => {
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    setIsShaking(false);
    // Restart animation cleanly on repeated taps.
    window.requestAnimationFrame(() => {
      setIsShaking(true);
      shakeTimerRef.current = window.setTimeout(() => {
        setIsShaking(false);
      }, 220);
    });
  }, []);

  const triggerPick = useCallback(() => {
    if (activeOpponent.locked) {
      triggerShake();
      return;
    }
    if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
    setIsPicked(true);
    setIsPopping(true);
    popTimerRef.current = window.setTimeout(() => {
      setIsPopping(false);
    }, 120);
  }, [activeOpponent.locked, triggerShake]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (leaving || (event.button !== 0 && event.pointerType === 'mouse')) return;
    const target = event.target as HTMLElement;
    const onPanel = Boolean(target.closest('[data-panel-frame="true"]'));
    pointerStartRef.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      onPanel,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
    setDragOffsetPx(0);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const start = pointerStartRef.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) > SWIPE_TAP_THRESHOLD_PX) {
      start.moved = true;
    }

    // Gentle edge resistance at first/last opponent.
    let dampedDx = dx;
    if ((activeIndex === 0 && dx > 0) || (activeIndex === lastIndex && dx < 0)) {
      dampedDx = dx * 0.28;
    }
    setDragOffsetPx(dampedDx);
  };

  const finishPointer = (event: ReactPointerEvent<HTMLElement>, cancelled: boolean) => {
    const start = pointerStartRef.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    pointerStartRef.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);

    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if capture already released.
    }

    if (cancelled) return;

    const isTap = !start.moved && Math.abs(dx) <= SWIPE_TAP_THRESHOLD_PX;
    if (isTap) {
      if (start.onPanel) {
        triggerPick();
      } else {
        setIsPicked(false);
      }
      return;
    }

    if (Math.abs(dx) >= SNAP_THRESHOLD_PX) {
      if (dx < 0 && activeIndex < lastIndex) {
        goToIndex(activeIndex + 1);
      } else if (dx > 0 && activeIndex > 0) {
        goToIndex(activeIndex - 1);
      }
    }
  };

  // Use the actual rendered panorama width so index 0 shows the far-left corner and index 6 shows the far-right corner.
  const panoramaRangePx = Math.max(0, panoramaWidth - viewportWidth);
  const baseProgress = lastIndex > 0 ? activeIndex / lastIndex : 0;
  const dragProgressDelta =
    viewportWidth > 0 && lastIndex > 0 ? -dragOffsetPx / (viewportWidth * lastIndex) : 0;
  const clampedProgress = Math.max(0, Math.min(1, baseProgress + dragProgressDelta));
  const panoramaTranslateX = -clampedProgress * panoramaRangePx;

  const nearTranslateX = -clampedProgress * Math.max(0, panoramaWidth * NEAR_SCALE - viewportWidth);
  const sitDown = () => {
    if (leaving) return;
    setLeaving(true);
    leaveTimerRef.current = window.setTimeout(() => onSitDown(activeOpponent), 520);
  };
  const mood = MOOD[activeOpponent.id];
  const panelVisualTranslateX = isDragging ? dragOffsetPx : 0;
  const showPickedState = isPicked && !activeOpponent.locked;

  return (
    <main className="regulars-shell" aria-label="Chọn đối thủ THE REGULARS">
      <section
        ref={stageRef}
        className={`scene-stage${showPickedState ? ' is-picked' : ''}${leaving ? ' is-leaving' : ''}${activeOpponent.locked ? ' is-locked' : ''}`}
        style={{ '--glow': mood.rgb } as CSSProperties}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointer(e, false)}
        onPointerCancel={(e) => finishPointer(e, true)}
      >
        {onBack && (
          <button type="button" className="picker-back" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={onBack}>
            {tr(['BACK', 'QUAY LẠI'])}
          </button>
        )}
        <div className="world" style={{ animationName: activeIndex % 2 ? 'dolly-b' : 'dolly-a' }}>
          <div className="panorama-layer" aria-hidden="true">
            <img
              ref={panoramaImgRef}
              src={`${import.meta.env.BASE_URL}assets/cafe_panorama.webp`}
              alt=""
              className={`panorama-image${isDragging ? ' is-dragging' : ''}`}
              draggable={false}
              onLoad={measureLayout}
              style={{ transform: `translate3d(${panoramaTranslateX}px, 0, 0)` }}
            />
            <div className="panorama-wash" />
            <div className="room-glow" />
            {MOTES.map((m, i) => (
              <i key={i} className="mote" style={{ left: `${m.l}%`, top: `${m.t}%`, width: m.s, height: m.s, animationDelay: `${m.d}s`, animationDuration: `${m.u}s` }} />
            ))}
          </div>
        </div>

        <div className="panel-layer">
          <div
            className={`panel-track${isDragging ? ' is-dragging' : ''}`}
            style={{ transform: `translate3d(${panelVisualTranslateX}px, 0, 0)`, '--dx': `${panelVisualTranslateX}px` } as CSSProperties}
          >
            <svg className="rays" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {RAYS.map((pts, i) => <polygon key={i} points={pts} />)}
            </svg>
            <div className="panel-enter" key={activeIndex} style={{ '--dir': dirRef.current } as CSSProperties}>
              <div className="panel-pose">
                <div className="panel-backing" aria-hidden="true" />
                <div
                  className={`panel-frame${isPopping ? ' is-popping' : ''}${isShaking ? ' is-shaking' : ''}`}
                  data-panel-frame="true"
                  style={{ '--ar': mood.ar, '--op': mood.op, '--mw': `${mood.mw}vw` } as CSSProperties}
                  data-opponent-id={activeOpponent.id}
                  data-state={showPickedState ? 'picked' : 'idle'}
                  role="button"
                  tabIndex={0}
                  aria-label={
                    activeOpponent.locked
                      ? 'Đối thủ bị khóa'
                      : `Chọn ${activeOpponent.displayName}, rating ${activeOpponent.displayRating}`
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerPick();
                    }
                  }}
                >
                  <img
                    src={BASE + activeOpponent.idleSrc}
                    alt={activeOpponent.locked ? 'Đối thủ chưa mở khóa' : activeOpponent.displayName}
                    className="panel-img"
                    style={{ display: showPickedState ? 'none' : 'block' }}
                    draggable={false}
                  />
                  {!activeOpponent.locked && (
                    <img
                      src={BASE + activeOpponent.pickedSrc}
                      alt={activeOpponent.displayName}
                      className="panel-img"
                      style={{ display: showPickedState ? 'block' : 'none' }}
                      draggable={false}
                    />
                  )}
                  {activeOpponent.popIdleSrc && activeOpponent.popPickedSrc && (
                    <div className="pop-clip" aria-hidden="true"><div className="pop">
                      <img src={BASE + activeOpponent.popIdleSrc} alt="" className="panel-img" style={{ display: showPickedState ? 'none' : 'block' }} draggable={false} />
                      <img src={BASE + activeOpponent.popPickedSrc} alt="" className="panel-img" style={{ display: showPickedState ? 'block' : 'none' }} draggable={false} />
                    </div></div>
                  )}
                  {activeOpponent.locked && (
                    <>
                      <img src={BASE + activeOpponent.idleSrc} alt="" className="panel-img glitch glitch-a" draggable={false} />
                      <img src={BASE + activeOpponent.idleSrc} alt="" className="panel-img glitch glitch-b" draggable={false} />
                      <span className="crt-lines" />
                      <span className="crt-roll" />
                    </>
                  )}
                </div>
                <span className="rating-tag" aria-hidden="true">
                  <small>{mood.ch}</small>
                  {activeOpponent.displayRating}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="near-layer" aria-hidden="true">
          <div className={`near-track${isDragging ? ' is-dragging' : ''}`} style={{ transform: `translate3d(${nearTranslateX}px, 0, 0)` }}>
            <img src={`${BASE}assets/cafe_panorama.webp`} alt="" className="near-img" draggable={false} />
          </div>
        </div>
      </section>

      <footer
        className="paper-margin"
        onClick={(e) => {
          if (e.target === e.currentTarget && isPicked) {
            setIsPicked(false);
          }
        }}
      >
        <div className="identity-row" key={`i${activeIndex}`}>
          <h1 className={`opponent-name${activeOpponent.displayName.length > 8 ? ' long' : ''}`}>{activeOpponent.displayName}</h1>
          <span className="strength" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <i key={i} className={!activeOpponent.locked && i < Math.ceil(activeOpponent.rating / 300) ? 'on' : ''} style={{ height: 6 + i * 2 }} />
            ))}
          </span>
        </div>

        <div className="dialogue-slot" aria-live="polite">
          {showPickedState ? (
            <p className="opponent-quote" key="q">&ldquo;{activeOpponent.quote}&rdquo;</p>
          ) : (
            <p className="opponent-epithet" key="e">
              {mood.ch}{mood.epi[0] ? ` · ${tr(mood.epi)}` : ''}
            </p>
          )}
        </div>

        <div className="action-slot">
          {showPickedState ? (
            <button type="button" className="sit-down-button" onClick={sitDown}>
              {tr(['Sit down', 'Ngồi xuống'])}
            </button>
          ) : (
            <span className="hint">{activeOpponent.locked ? tr(['Not yet', 'Chưa tới lúc']) : tr(['Tap to pick', 'Chạm để chọn'])}</span>
          )}
          {!activeOpponent.locked && (
            <span className={`record${activeOpponent.beaten ? ' won' : ''}`}>{activeOpponent.beaten ? tr(['Beaten', 'Đã thắng']) : tr(['Not beaten', 'Chưa thắng'])}</span>
          )}
        </div>

        <div className="position-dots" role="tablist" aria-label="Vị trí đối thủ">
          {opponents.map((opponent, index) => (
            <button
              key={opponent.id}
              type="button"
              role="tab"
              aria-selected={index === activeIndex}
              aria-label={opponent.locked ? 'Đối thủ bị khóa' : opponent.displayName}
              className={`position-dot${index === activeIndex ? ' is-active' : ''}${opponent.locked ? ' is-locked' : ''}`}
              onClick={() => goToIndex(index)}
            />
          ))}
        </div>
      </footer>
    </main>
  );
}
