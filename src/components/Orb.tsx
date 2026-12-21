import { useEffect, useId, useRef, type PointerEvent } from 'react';
import { onBeat } from '../audio/rhythm';
import { isRgb, rgbStart, rgbStop, tapBall } from '../fx/accent';
import { useStore } from '../store/useStore';

export function Pearl({ size = 32 }: { size?: number }) {
  return <span aria-hidden="true" className="pearl" style={{ width: size, height: size }} />;
}

export function CircleBackdrop() {
  return <div className="circle-sky" aria-hidden="true">
    {Array.from({ length: 9 }, (_, i) => <i key={i} />)}
  </div>;
}

// Keep pointer motion out of React's render cycle, including during playback.
export function Orb({ compact = false, stage = false }: { compact?: boolean; stage?: boolean }) {
  const playing = useStore((s) => s.playing);
  const motion = useStore((s) => s.motionEnabled);
  const filterId = useId();
  const droplet = useRef<SVGCircleElement>(null);
  const returnTimer = useRef(0);
  const pearl = useRef<HTMLSpanElement>(null);
  const shadow = useRef<HTMLSpanElement>(null);
  const dance = useRef<Animation[]>([]);
  const dot = useRef<HTMLSpanElement>(null);
  const stretch = useRef<HTMLSpanElement>(null);
  const bounce = useRef<Animation | null>(null);
  const physics = useRef({ x: 0, y: 0, vx: 0, vy: 0, frame: 0 });
  const gesture = useRef({ id: -1, x: 0, y: 0, last: 0, timer: 0, moved: false, rgb: false });

  useEffect(() => {
    const g = gesture.current;
    const p = physics.current;
    return () => {
      bounce.current?.cancel();
      clearTimeout(g.timer);
      clearTimeout(returnTimer.current);
      cancelAnimationFrame(p.frame);
      if (g.rgb) rgbStop(false);
    };
  }, []);

  useEffect(() => {
    if (!motion) {
      bounce.current?.cancel();
      stretch.current?.style.removeProperty('transform');
    }
  }, [motion]);

  useEffect(() => {
    if (!playing || !motion) return;
    const animations = dance.current;
    const unsubscribe = onBeat(({ strength, interval, side }) => {
      const el = pearl.current;
      if (!el || gesture.current.id !== -1 || el.closest('[data-flying]') || !el.getClientRects().length) return;
      animations.splice(0).forEach((animation) => animation.cancel());
      const jump = (stage ? 23 : 12) * strength;
      const shift = side * (stage ? 13 : 21) * strength;
      const k = .18 * strength;
      const timing = { duration: Math.min(660, Math.max(220, interval * .94)), easing: 'linear' };
      animations.push(el.animate([
        { transform: 'none', offset: 0 },
        { transform: `translateY(${k * 50}%) scale(${1 + k},${1 - k})`, offset: .1 },
        { transform: `translate(${shift * .5}%,${-jump * .7}%) scale(${1 - k * .6},${1 + k * .6})`, offset: .26 },
        { transform: `translate(${shift}%,${-jump}%)`, offset: .43, easing: 'ease-in' },
        { transform: `translate(${shift * .75}%,${k * 32}%) scale(${1 + k * .65},${1 - k * .65})`, offset: .73 },
        { transform: 'scale(.98,1.02)', offset: .89 },
        { transform: 'none', offset: 1 },
      ], timing));
      // The smaller mass trails the jump, then catches up just after landing.
      if (droplet.current) {
        const lag = 46 + 32 * strength;
        animations.push(droplet.current.animate([
          { transform: 'none' },
          { transform: `translate(${-side * lag * .76}px, ${lag * .65}px)`, offset: .34 },
          { transform: 'none', offset: .54 },
          { transform: `translate(${side * lag * .75}px, ${-lag * .55}px)`, offset: .76 },
          { transform: 'none' },
        ], timing));
      }
      if (shadow.current) {
        animations.push(shadow.current.animate([
          { transform: 'none', opacity: .23 },
          { transform: `translateX(${shift * 1.4}%) scaleX(${1 + k})`, opacity: .23 - k * .9, offset: .43 },
          { transform: `translateX(${shift}%) scaleX(.92)`, opacity: .28, offset: .73 },
          { transform: 'none', opacity: .23 },
        ], timing));
      }
    });
    return () => {
      unsubscribe();
      animations.splice(0).forEach((animation) => animation.cancel());
    };
  }, [playing, motion, stage]);

  // Recover from a squeeze along the contact axis with two smaller overshoots.
  function squish(sideways = false) {
    if (!dot.current || !useStore.getState().motionEnabled) return;
    bounce.current?.cancel();
    const spray = pearl.current?.querySelector('.spray');
    if (spray) {
      spray.getAnimations().filter(a => a.id === 'splash').forEach(a => a.cancel());
      spray.animate([
        { transform: sideways ? 'translate(77px,-25px)' : 'translate(-53px,-65px)', offset: .34 },
        { transform: sideways ? 'translate(45px,9px)' : 'translate(-57px,-15px)', offset: .69 },
      ], { id: 'splash', duration: 620, easing: 'ease-in-out' });
    }
    const scale = (w: number, h: number) => sideways ? `${h} ${w}` : `${w} ${h}`;
    bounce.current = dot.current.animate([
      { scale: scale(1.19, .76), offset: 0 },
      { scale: scale(.87, 1.14), offset: .24 },
      { scale: scale(1.07, .93), offset: .48 },
      { scale: scale(.98, 1.025), offset: .72 },
      { scale: '1 1', offset: 1 },
    ], { duration: 470, easing: 'ease-out' });
  }

  function place(button: HTMLButtonElement, x: number, y: number) {
    const el = dot.current;
    if (!el) return;
    const p = physics.current;
    const maxX = Math.max(0, (button.clientWidth - el.offsetWidth) / 2 - 5);
    const maxY = stage ? Math.max(0, (button.clientHeight - el.offsetHeight) / 2 - 4) : 0;
    p.x = Math.max(-maxX, Math.min(x, maxX));
    p.y = Math.max(-maxY, Math.min(y, maxY));
    const speed = Math.hypot(p.vx, p.vy);
    // SVG coordinates use a 100-unit diameter. Only fast throws pull a drop free.
    if (droplet.current) {
      const lag = speed > 1 ? Math.min(92, 92 * speed / (speed + 105)) / speed : 0;
      droplet.current.style.transform = `translate(${-p.vx * lag}px, ${-p.vy * lag}px)`;
    }
    if (stretch.current && useStore.getState().motionEnabled) {
      const angle = Math.atan2(p.vy, p.vx);
      const length = 1 + Math.min(stage ? .22 : .13, speed / 3500);
      stretch.current.style.transform = speed < 1 ? '' :
        `rotate(${angle}rad) scale(${length}, ${1 / length}) rotate(${-angle}rad)`;
    }
    if (gesture.current.id === -1 && speed > 100 && (p.x !== x || p.y !== y)) {
      squish(p.x !== x);
    }
    if (p.x !== x) p.vx *= -0.64;
    if (p.y !== y) p.vy *= -0.64;
    if (shadow.current) {
      shadow.current.style.translate = `${p.x}px 0`;
      shadow.current.style.setProperty('--contact', String(Math.max(.06, .23 + Math.min(0, p.y) * .005)));
    }
    el.style.transform = `translate3d(${p.x}px,${p.y}px,0)`;
  }

  function down(e: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    if (e.button !== 0 || g.id !== -1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    cancelAnimationFrame(physics.current.frame);
    dance.current.splice(0).forEach((animation) => animation.cancel());
    bounce.current?.cancel();
    stretch.current?.style.removeProperty('transform');
    physics.current.vx = physics.current.vy = 0;
    delete e.currentTarget.dataset.flying;
    clearTimeout(returnTimer.current);
    droplet.current?.style.removeProperty('transform');
    e.currentTarget.dataset.grab = 'press';
    Object.assign(g, { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.timeStamp, moved: false, rgb: false });
    g.timer = window.setTimeout(() => {
      if (!isRgb() && motion) {
        g.rgb = true;
        rgbStart();
      }
    }, 440);
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    if (g.id !== e.pointerId || g.rgb) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.moved && Math.hypot(dx, dy) < 5) return;
    clearTimeout(g.timer);
    g.moved = true;
    e.currentTarget.dataset.grab = 'drag';
    const p = physics.current;
    const dt = Math.max(10, e.timeStamp - g.last);
    p.vx = 1000 * dx / dt;
    p.vy = stage ? 1000 * dy / dt : 0;
    const box = e.currentTarget.getBoundingClientRect();
    place(e.currentTarget, e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2);
    Object.assign(g, { x: e.clientX, y: e.clientY, last: e.timeStamp });
    clearTimeout(returnTimer.current);
    returnTimer.current = window.setTimeout(() => {
      droplet.current?.style.removeProperty('transform');
      stretch.current?.style.removeProperty('transform');
    }, 95);
  }

  function release(e: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    if (e.pointerId !== g.id) return;
    clearTimeout(g.timer);
    clearTimeout(returnTimer.current);
    g.id = -1;
    if (g.rgb) rgbStop(e.type === 'pointerup');
    const p = physics.current;
    const button = e.currentTarget;
    delete button.dataset.grab;
    if (!g.moved && e.type === 'pointerup') squish();
    if (e.timeStamp - g.last > 100) p.vx = p.vy = 0;
    if (g.moved && motion) button.dataset.flying = '';
    function settle() {
      delete button.dataset.flying;
      p.vx = p.vy = 0;
      place(button, 0, 0);
    }
    if (!motion) return settle();
    let last = performance.now();
    function step(now: number) {
      // Integrate a damped spring in small steps even on low refresh rate displays.
      let elapsed = Math.max(0, (now - last) / 1000);
      last = now;
      if (elapsed > .5 || !useStore.getState().motionEnabled) {
        return settle();
      }
      while (elapsed > 0) {
        const dt = Math.min(1 / 90, elapsed);
        p.vx += (-54 * p.x - 7 * p.vx) * dt;
        p.vy += (-54 * p.y - 7 * p.vy) * dt;
        place(button, p.x + p.vx * dt, p.y + p.vy * dt);
        elapsed -= dt;
      }
      if (Math.hypot(p.x, p.y, p.vx, p.vy) > 0.6) p.frame = requestAnimationFrame(step);
      else settle();
    }
    p.frame = requestAnimationFrame(step);
  }

  const hint = motion ? 'Toca para cambiar el color, arrastra para lanzar o mantén pulsado para recorrer los colores' : 'Cambiar el color';
  return (
    <button type="button" className={`orb ${stage ? 'orb-stage' : compact ? 'orb-mini' : 'orb-strip'} ${playing ? 'play' : ''}`}
      aria-label={hint} title={hint} onPointerDown={down} onPointerMove={move}
      onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        const g = gesture.current;
        if (!e.detail) squish();
        if (!e.detail || (!g.moved && !g.rgb)) tapBall();
        g.rgb = g.moved = false;
      }}>
      {stage && <span className="orbits" aria-hidden="true"><i /><i /><i /></span>}
      {stage && <span ref={shadow} className="orb-shadow" aria-hidden="true" />}
      <span ref={dot} className="orb-body" aria-hidden="true">
        <span className="orb-stretch" ref={stretch}>
          <span ref={pearl} className="pearl">
            {stage && motion && (
              <svg className="liquid" viewBox="0 0 100 100" focusable="false">
                <defs>
                  <filter id={filterId} filterUnits="userSpaceOnUse" x="-75" y="-75" width="250" height="250" colorInterpolationFilters="sRGB">
                    <feGaussianBlur stdDeviation="6" />
                    <feComponentTransfer>
                      <feFuncA type="linear" slope="20" intercept="-8.5" />
                    </feComponentTransfer>
                  </filter>
                </defs>
                <g filter={`url(#${filterId})`}>
                  <circle cx="50" cy="50" r="42" />
                  <g className="current">
                    <circle cx="50" cy="50" r="30" />
                    <circle cx="50" cy="50" r="27" />
                    <circle cx="50" cy="50" r="24" />
                  </g>
                  <circle className="spray" cx="50" cy="50" r="10" />
                  <circle className="wake" ref={droplet} cx="50" cy="50" r="16" />
                </g>
              </svg>
            )}
          </span>
        </span>
      </span>
    </button>
  );
}
