import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { RegularOpponent } from './data';
import { tr } from '../i18n'
import { readIndex, writeIndex } from './storage';

interface OpponentSelectProps {
  opponents: RegularOpponent[];
  onSitDown: (opponent: RegularOpponent) => void;
}

const BASE = import.meta.env.BASE_URL
const SWIPE_TAP_THRESHOLD_PX = 40;
const SNAP_THRESHOLD_PX = 48;
const LAST_INDEX_KEY = 'last-opponent-index';

export default function OpponentSelect({ opponents, onSitDown }: OpponentSelectProps) {
  const [activeIndex, setActiveIndex] = useState<number>(() =>
    readIndex(LAST_INDEX_KEY, opponents.length, 0),
  );
  const [isPicked, setIsPicked] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [isPopping, setIsPopping] = useState(false);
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
    };
  }, []);

  const goToIndex = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(lastIndex, next));
      if (clamped !== activeIndex) {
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
    if (event.button !== 0 && event.pointerType === 'mouse') return;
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

  const panelVisualTranslateX = isDragging ? dragOffsetPx : 0;
  const showPickedState = isPicked && !activeOpponent.locked;

  return (
    <main className="regulars-shell" aria-label="Chọn đối thủ THE REGULARS">
      <section
        ref={stageRef}
        className={`scene-stage${showPickedState ? ' is-picked' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointer(e, false)}
        onPointerCancel={(e) => finishPointer(e, true)}
      >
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
        </div>

        <div className="panel-layer">
          <div
            className={`panel-track${isDragging ? ' is-dragging' : ''}`}
            style={{ transform: `translate3d(${panelVisualTranslateX}px, 0, 0)` }}
          >
            <div
              className={`panel-frame${isPopping ? ' is-popping' : ''}${isShaking ? ' is-shaking' : ''}`}
              data-panel-frame="true"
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
            </div>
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
        <div className="identity-row">
          <h1 className="opponent-name">{activeOpponent.displayName}</h1>
          <span className="opponent-rating">{activeOpponent.displayRating}</span>
        </div>

        <div className="dialogue-slot" aria-live="polite">
          {showPickedState ? (
            <p className="opponent-quote">&ldquo;{activeOpponent.quote}&rdquo;</p>
          ) : null}
        </div>

        <div className="action-slot">
          {showPickedState ? (
            <button
              type="button"
              className="sit-down-button"
              onClick={() => onSitDown(activeOpponent)}
            >
              {tr(['Sit down', 'Ngồi xuống'])}
            </button>
          ) : null}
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
