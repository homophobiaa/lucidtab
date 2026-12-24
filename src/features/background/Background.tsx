import { computed } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { settings } from '../../core/state';
import { clockHour } from '../../core/time';
import { animate, motionLevel, moves, SPRING } from '../../ui/motion';
import { Abstract } from './Abstract';
import {
  choose,
  fileOf,
  GRADIENTS,
  type LiveName,
  liveColors,
  liveCss,
  PAINTINGS,
  PHOTOS,
  type Picture,
  scrimFor,
  shift,
} from './catalog';
import { Horizon } from './Horizon';
import { load, media } from './media';

type Scene =
  | { id: string; type: 'picture'; pic: Picture }
  | { id: string; type: 'url' | 'video'; url: string; color: string; lum: number }
  | { id: string; type: 'css'; css: string; lum: number }
  | { id: string; type: 'live'; name: LiveName; colors: string[]; css: string; lum: number }
  | { id: string; type: 'abstract'; name: string };

export const backdrop = computed<Scene | null>(() => {
  const s = settings.value;
  clockHour.value;
  if (s.preset === 'lucid') return null;
  if (s.preset === 'editorial') {
    if (s.artKind === 'none') return null;
    if (s.artKind === 'abstract')
      return { id: `a:${s.artId || 'refraction'}`, type: 'abstract', name: s.artId || 'refraction' };
    const own = media.value.art;
    if (s.artKind === 'image' && own)
      return { id: own.url, type: 'url', url: own.url, color: own.color, lum: own.lum };
    const pic = choose(PAINTINGS, s.artId, { rotate: s.rotate, timeOfDay: false }, new Date(), shift.value);
    return { id: pic.id, type: 'picture', pic };
  }
  const own = media.value[s.bgKind as 'image' | 'video'];
  if ((s.bgKind === 'image' || s.bgKind === 'video') && own)
    return {
      id: own.url,
      type: s.bgKind === 'video' ? 'video' : 'url',
      url: own.url,
      color: own.color,
      lum: own.lum,
    };
  if (s.bgKind === 'live') {
    const colors = liveColors(s);
    return {
      id: `live:${s.bgLive}:${colors.join('')}`,
      type: 'live',
      name: s.bgLive,
      colors,
      css: liveCss(colors),
      // Pale colours of one's own need a stronger scrim, so that text stays readable.
      lum: s.bgLiveColor === 'own' ? Math.max(0.3, ...colors.map(hexLum)) : 0.3,
    };
  }
  if (s.bgKind === 'solid') return { id: s.bgSolid, type: 'css', css: s.bgSolid, lum: hexLum(s.bgSolid) };
  if (s.bgKind === 'gradient') {
    const g = GRADIENTS[s.bgGradient] ?? (GRADIENTS.dusk as (typeof GRADIENTS)[string]);
    return { id: `g:${s.bgGradient}`, type: 'css', css: g.css, lum: g.lum };
  }
  const pic = choose(PHOTOS, s.bgPhoto, s, new Date(), shift.value);
  return { id: pic.id, type: 'picture', pic };
});
export const credit = computed(() => (backdrop.value?.type === 'picture' ? backdrop.value.pic : null));

const hexLum = (h: string) => {
  const v = [1, 3, 5].map((i) => (Number.parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.2126 * (v[0] ?? 0) + 0.7152 * (v[1] ?? 0) + 0.0722 * (v[2] ?? 0);
};
const clear = (list: HTMLElement[]) => {
  for (const o of list) o.remove();
};
const lumOf = (s: Scene | null) =>
  !s || s.type === 'abstract' ? 0 : s.type === 'picture' ? s.pic.lum : s.lum;

/** What the next page needs for its very first frame. */
function remember(s: Scene | null): void {
  const pic = s?.type === 'picture' ? s.pic : null;
  localStorage.setItem(
    'lt.boot',
    JSON.stringify({
      preset: settings.value.preset,
      color: pic?.color ?? (s && 'color' in s ? s.color : ''),
      tiny: pic?.tiny ?? '',
      css: s && 'css' in s ? s.css : '',
    }),
  );
}

/** Read on every frame, so the sliders work at once without starting the scene again. */
const tune = () => {
  const s = settings.peek();
  return { speed: s.bgLiveSpeed, pull: s.bgLivePull, save: s.saveBattery };
};

export function Background() {
  const s = settings.value;
  const scene = backdrop.value;
  const ref = useRef<HTMLDivElement>(null);
  const prev = useRef<string>('');

  useEffect(() => {
    if (s.preset === 'editorial' && s.artKind === 'image') void load('art');
    if (s.preset === 'atmosphere' && (s.bgKind === 'image' || s.bgKind === 'video')) void load(s.bgKind);
  }, [s.preset, s.bgKind, s.artKind]);

  // Each scene is its own layer, managed outside the virtual DOM so the old one can fade beneath.
  useLayoutEffect(() => {
    const box = ref.current;
    remember(scene);
    document.documentElement.style.setProperty('--scrim', String(scrimFor(lumOf(scene))));
    if (!box || !scene || scene.type === 'abstract') {
      box?.replaceChildren();
      prev.current = scene?.id ?? '';
      return;
    }
    const id = scene.type === 'live' ? `${scene.id}:${motionLevel()}` : scene.id;
    if (prev.current === id && box.childElementCount) return;
    const first = !prev.current;
    prev.current = id;
    const layer = document.createElement('div');
    layer.className = 'layer';
    let wait: Promise<unknown> = Promise.resolve();
    if (scene.type === 'css') layer.style.background = scene.css;
    else if (scene.type === 'live') {
      layer.style.background = scene.css;
      const c = document.createElement('canvas');
      c.className = 'media';
      layer.append(c);
      // It stops by itself once the canvas has left the page.
      wait = import('./live')
        .then((m) => {
          if (c.isConnected && !m.play(c, scene.name, scene.colors, motionLevel() !== 'full', tune))
            c.remove();
          animate(c, { opacity: [0, 1] }, 'soft', { duration: 500 });
        })
        .catch((e) => {
          console.debug('LucidTab: live background unavailable', e);
          c.remove();
        });
    } else {
      const video = scene.type === 'video';
      const color = scene.type === 'picture' ? scene.pic.color : scene.color;
      layer.style.backgroundColor = color;
      if (scene.type === 'picture') layer.style.backgroundImage = `url(${scene.pic.tiny})`;
      const m = document.createElement(video ? 'video' : 'img') as HTMLVideoElement & HTMLImageElement;
      m.className = 'media';
      if (video) {
        Object.assign(m, { muted: true, loop: true, playsInline: true, autoplay: motionLevel() === 'full' });
        m.disablePictureInPicture = true;
        wait = new Promise((r) => m.addEventListener('loadeddata', r, { once: true }));
        m.src = scene.url;
      } else {
        m.alt = '';
        m.decoding = 'async';
        const wide = box.clientWidth * devicePixelRatio;
        m.src =
          scene.type === 'picture'
            ? fileOf(scene.pic.id, wide > 2100 ? 'full' : 'mid')
            : (scene as { url: string }).url;
        if (scene.type === 'picture') m.style.objectPosition = scene.pic.focus;
        wait = m.decode().catch(() => {});
      }
      layer.append(m);
      m.style.opacity = '0';
      wait.then(() => {
        m.style.opacity = '';
        animate(m, { opacity: [0, 1] }, 'soft', { duration: first ? 260 : 500, easing: 'ease-out' });
      });
    }
    const old = [...box.children] as HTMLElement[];
    box.append(layer);
    if (first || !moves()) wait.then(() => clear(old));
    else {
      layer.style.opacity = '0';
      wait.then(() => {
        layer.style.opacity = '';
        const a = animate(
          layer,
          { opacity: [0, 1], scale: ['1.08', '1'], filter: ['blur(14px)', 'blur(0px)'] },
          'soft',
          {
            duration: SPRING.soft.ms * 1.3,
          },
        );
        (a?.finished ?? Promise.resolve()).finally(() => clear(old));
      });
    }
  }, [scene?.id, s.preset, scene?.type === 'live' && s.motion]);

  // Video never plays for a page nobody is looking at.
  useEffect(() => {
    if (scene?.type !== 'video') return;
    const f = () => {
      const v = ref.current?.querySelector('video');
      if (!v) return;
      if (document.hidden || motionLevel() !== 'full') v.pause();
      else void v.play().catch(() => {});
    };
    f();
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [scene?.id, s.motion]);

  // A few pixels of depth that follow the pointer, eased by one transition instead of a loop.
  useEffect(() => {
    if (s.preset !== 'atmosphere' || !s.bgParallax || s.bgKind === 'live' || motionLevel() !== 'full') return;
    let raf = 0;
    const f = (e: PointerEvent) => {
      if (raf || e.pointerType !== 'mouse') return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const x = (e.clientX / innerWidth - 0.5) * -1.1;
        const y = (e.clientY / innerHeight - 0.5) * -1.1;
        if (ref.current) ref.current.style.translate = `${x}% ${y}%`;
      });
    };
    addEventListener('pointermove', f, { passive: true });
    return () => {
      removeEventListener('pointermove', f);
      cancelAnimationFrame(raf);
      if (ref.current) ref.current.style.translate = '';
    };
  }, [s.preset, s.bgKind, s.bgParallax, s.motion]);

  if (s.preset === 'lucid') return <Horizon />;
  if (s.preset === 'editorial')
    return (
      <div class={`art art-${s.artKind}`} data-side={s.artSide}>
        <div class="layers" ref={ref} />
        {scene?.type === 'abstract' && <Abstract name={scene.name} />}
        {s.grain && <div class="grain" />}
      </div>
    );
  return (
    <div class="backdrop">
      <div
        class="layers"
        ref={ref}
        style={{
          filter: `blur(${s.bgBlur}px) contrast(${s.bgContrast}%)`,
          inset: s.bgBlur ? `-${s.bgBlur * 2 + 12}px` : '',
        }}
      />
      <div class="scrim" style={{ '--dim': s.bgDim / 100 }} />
    </div>
  );
}
