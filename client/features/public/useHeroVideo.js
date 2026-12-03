import { useCallback, useEffect, useRef, useState } from 'react';

const RESTRICTED_CONNECTION_TYPES = new Set(['slow-2g', '2g', '3g']);
const SMALL_SCREEN_MAX_WIDTH = 640;
const STALL_TIMEOUT_MS = 4000;
const LOOP_FADE_OUT_SECONDS = 1.2;
const LOOP_FADE_IN_THRESHOLD_SECONDS = 1.2;

// Remember manual pause choice in memory for the current session only (no web storage).
let sessionUserPaused = false;

export function resetHeroVideoSessionForTests() {
  sessionUserPaused = false;
}

function nonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : '';
}

/**
 * Decide whether the progressive hero video is allowed to download and play.
 * Keeps first paint and low-bandwidth / reduced-motion visitors strictly on the poster.
 */
export function shouldLoadHeroVideo({ config, reducedMotion, connection, userPaused }) {
  if (reducedMotion) return false;
  if (userPaused) return false;
  if (connection?.saveData === true) return false;
  if (typeof connection?.effectiveType === 'string' && RESTRICTED_CONNECTION_TYPES.has(connection.effectiveType)) {
    return false;
  }
  const hasAnySource = Boolean(nonEmpty(config?.webm) || nonEmpty(config?.mp4) || nonEmpty(config?.mp4Small));
  return hasAnySource;
}

/**
 * Choose the appropriate source list for the viewport width and codec support.
 * On <= 640px screens, use the smaller 480p file to save bandwidth; otherwise prefer VP9 WebM then H.264 MP4.
 */
export function selectHeroVideoSources({ config, viewportWidth, canPlayWebm }) {
  const webm = nonEmpty(config?.webm);
  const mp4 = nonEmpty(config?.mp4);
  const mp4Small = nonEmpty(config?.mp4Small);

  if (Number.isFinite(viewportWidth) && viewportWidth <= SMALL_SCREEN_MAX_WIDTH) {
    if (mp4Small) return [{ src: mp4Small, type: 'video/mp4' }];
    if (mp4) return [{ src: mp4, type: 'video/mp4' }];
    return webm && canPlayWebm ? [{ src: webm, type: 'video/webm; codecs="vp9"' }] : [];
  }

  const sources = [];
  if (webm && canPlayWebm) {
    sources.push({ src: webm, type: 'video/webm; codecs="vp9"' });
  }
  if (mp4) {
    sources.push({ src: mp4, type: 'video/mp4' });
  }
  return sources;
}

/**
 * Drive the soft dissolve around the loop boundary without jank or NaN/Infinity issues.
 */
export function computeLoopFadeState({ currentTime, duration, wasFading, isPaused }) {
  if (isPaused) return Boolean(wasFading);
  if (!Number.isFinite(duration) || !Number.isFinite(currentTime) || duration <= 2.2) {
    return false;
  }
  if (currentTime >= duration - LOOP_FADE_OUT_SECONDS) return true;
  if (currentTime < LOOP_FADE_IN_THRESHOLD_SECONDS) return false;
  return Boolean(wasFading);
}

function clearVideoSources(video) {
  if (!video) return;
  try {
    video.pause();
  } catch {
    // Ignore pause errors on detached elements.
  }
  while (video.firstChild) {
    video.removeChild(video.firstChild);
  }
  video.removeAttribute('src');
  video.preload = 'none';
  try {
    video.load();
  } catch {
    // Ignore reset errors in non-media environments.
  }
}

/**
 * Progressive hero backdrop video hook.
 * - Never attaches sources until after window load + idle callback.
 * - Respects prefers-reduced-motion, Save-Data, slow connections (<= 3g), and autoplay blocks.
 * - Auto-pauses when scrolled out of view (<25%) or tab hidden; resumes when visible unless user paused.
 * - Cleans up completely on unmount so React Strict Mode double-mounts never attach duplicate sources.
 */
export function useHeroVideo({ heroRef, videoRef, config }) {
  const [isReady, setIsReady] = useState(false);
  const [isLoopFading, setIsLoopFading] = useState(false);
  const [isPaused, setIsPaused] = useState(() => sessionUserPaused);
  const [failed, setFailed] = useState(false);

  const userPausedRef = useRef(sessionUserPaused);
  const inViewRef = useRef(true);
  const isReadyRef = useRef(false);
  const isLoopFadingRef = useRef(false);

  const setLoopFadeSafe = useCallback((next) => {
    if (isLoopFadingRef.current !== next) {
      isLoopFadingRef.current = next;
      setIsLoopFading(next);
    }
  }, []);

  const togglePause = useCallback(() => {
    const video = videoRef.current;
    if (!video || !isReadyRef.current) return;

    if (userPausedRef.current) {
      userPausedRef.current = false;
      sessionUserPaused = false;
      setIsPaused(false);
      if (inViewRef.current && !document.hidden) {
        try {
          const playPromise = video.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              userPausedRef.current = true;
              sessionUserPaused = true;
              setIsPaused(true);
            });
          }
        } catch {
          userPausedRef.current = true;
          sessionUserPaused = true;
          setIsPaused(true);
        }
      }
    } else {
      userPausedRef.current = true;
      sessionUserPaused = true;
      setIsPaused(true);
      try {
        video.pause();
      } catch {
        // Ignore pause errors.
      }
    }
  }, [videoRef]);

  useEffect(() => {
    const video = videoRef.current;
    const hero = heroRef.current;
    if (!video || !hero) return undefined;

    let cancelled = false;
    let idleId = null;
    let fallbackTimer = null;
    let stallTimer = null;
    let rafId = null;
    let intersectionObserver = null;
    let loadHandler = null;
    const sourceErrorCleanups = [];

    const clearStallTimer = () => {
      if (stallTimer !== null) {
        window.clearTimeout(stallTimer);
        stallTimer = null;
      }
    };

    const stopRaf = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const abortVideo = () => {
      if (cancelled) return;
      clearStallTimer();
      stopRaf();
      clearVideoSources(video);
      isReadyRef.current = false;
      setIsReady(false);
      setLoopFadeSafe(false);
      setFailed(true);
    };

    const startStallWatchdog = () => {
      if (cancelled || userPausedRef.current || !inViewRef.current || document.hidden) return;
      clearStallTimer();
      stallTimer = window.setTimeout(() => {
        if (!cancelled && !userPausedRef.current && inViewRef.current && !document.hidden) {
          abortVideo();
        }
      }, STALL_TIMEOUT_MS);
    };

    const syncLoopFade = () => {
      if (cancelled) return;
      const next = computeLoopFadeState({
        currentTime: video.currentTime,
        duration: video.duration,
        wasFading: isLoopFadingRef.current,
        isPaused: userPausedRef.current || video.paused,
      });
      setLoopFadeSafe(next);
    };

    const scheduleRaf = () => {
      stopRaf();
      if (cancelled || userPausedRef.current || document.hidden || !inViewRef.current || !isReadyRef.current) {
        return;
      }
      const tick = () => {
        if (cancelled || userPausedRef.current || document.hidden || !inViewRef.current || video.paused) {
          rafId = null;
          return;
        }
        syncLoopFade();
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    };

    const attemptResume = () => {
      if (cancelled || userPausedRef.current || !inViewRef.current || document.hidden || !isReadyRef.current) {
        return;
      }
      try {
        const promise = video.play();
        if (promise && typeof promise.then === 'function') {
          promise
            .then(() => {
              if (!cancelled) scheduleRaf();
            })
            .catch(() => {
              // Autoplay blocked on resume: leave paused silently.
            });
        }
      } catch {
        // Ignore resume failure silently.
      }
    };

    const onPlaying = () => {
      if (cancelled) return;
      clearStallTimer();
      isReadyRef.current = true;
      setIsReady(true);
      syncLoopFade();
      scheduleRaf();
    };

    const onTimeUpdate = () => {
      if (!cancelled && isReadyRef.current) {
        syncLoopFade();
      }
    };

    const onStalledOrWaiting = () => {
      if (!cancelled) startStallWatchdog();
    };

    const onCanPlay = () => {
      if (!cancelled) clearStallTimer();
    };

    const onError = () => {
      abortVideo();
    };

    const onVisibilityChange = () => {
      if (cancelled || !isReadyRef.current) return;
      if (document.hidden) {
        stopRaf();
        clearStallTimer();
        try {
          video.pause();
        } catch {
          // Ignore pause error.
        }
      } else {
        attemptResume();
      }
    };

    const attachAndPlay = () => {
      if (cancelled) return;

      const reducedMotion = Boolean(
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
      const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;

      if (
        !shouldLoadHeroVideo({
          config,
          reducedMotion,
          connection,
          userPaused: userPausedRef.current,
        })
      ) {
        return;
      }

      const canPlayWebm =
        typeof video.canPlayType === 'function' &&
        video.canPlayType('video/webm; codecs="vp9"') !== '';

      const sources = selectHeroVideoSources({
        config,
        viewportWidth: window.innerWidth,
        canPlayWebm,
      });
      if (sources.length === 0) return;

      // Clean any previous sources first for Strict Mode safety.
      clearVideoSources(video);
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.loop = true;
      video.preload = 'auto';

      sources.forEach(({ src, type }, index) => {
        const sourceEl = document.createElement('source');
        sourceEl.src = src;
        sourceEl.type = type;
        // When the final fallback <source> fails to load, abort cleanly and keep the poster.
        if (index === sources.length - 1) {
          const onLastSourceError = () => abortVideo();
          sourceEl.addEventListener('error', onLastSourceError);
          sourceErrorCleanups.push(() => sourceEl.removeEventListener('error', onLastSourceError));
        }
        video.appendChild(sourceEl);
      });

      video.addEventListener('playing', onPlaying);
      video.addEventListener('timeupdate', onTimeUpdate);
      video.addEventListener('stalled', onStalledOrWaiting);
      video.addEventListener('waiting', onStalledOrWaiting);
      video.addEventListener('canplay', onCanPlay);
      video.addEventListener('error', onError);
      document.addEventListener('visibilitychange', onVisibilityChange);

      if (typeof IntersectionObserver !== 'undefined') {
        intersectionObserver = new IntersectionObserver(
          (entries) => {
            const visible = Boolean(entries[0] && entries[0].intersectionRatio >= 0.25);
            inViewRef.current = visible;
            if (!isReadyRef.current) return;
            if (!visible) {
              stopRaf();
              clearStallTimer();
              try {
                video.pause();
              } catch {
                // Ignore pause error.
              }
            } else {
              attemptResume();
            }
          },
          { threshold: [0, 0.25] }
        );
        intersectionObserver.observe(hero);
      }

      startStallWatchdog();
      try {
        video.load();
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Autoplay blocked or low-power mode: silently keep the poster and never show the pause button.
            abortVideo();
          });
        }
      } catch {
        abortVideo();
      }
    };

    const scheduleIdleAttach = () => {
      if (cancelled) return;
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(() => attachAndPlay(), { timeout: 1500 });
      } else {
        fallbackTimer = window.setTimeout(() => attachAndPlay(), 150);
      }
    };

    if (document.readyState === 'complete') {
      scheduleIdleAttach();
    } else {
      loadHandler = () => scheduleIdleAttach();
      window.addEventListener('load', loadHandler, { once: true });
    }

    return () => {
      cancelled = true;
      if (loadHandler) window.removeEventListener('load', loadHandler);
      if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      clearStallTimer();
      stopRaf();
      if (intersectionObserver) intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('stalled', onStalledOrWaiting);
      video.removeEventListener('waiting', onStalledOrWaiting);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('error', onError);
      for (const cleanup of sourceErrorCleanups) cleanup();
      clearVideoSources(video);
      isReadyRef.current = false;
    };
  }, [config, heroRef, setLoopFadeSafe, videoRef]);

  return {
    isReady: isReady && !failed,
    isLoopFading: isLoopFading && isReady && !failed,
    isPaused,
    showControl: isReady && !failed,
    togglePause,
  };
}
