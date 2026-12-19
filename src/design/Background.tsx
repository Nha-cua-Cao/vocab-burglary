import { useEffect, useState } from 'react';
import { cx } from './cx';
import s from './design.module.css';

export const BACKGROUND_URL = `${import.meta.env.BASE_URL}assets/backgrounds/bg-aurora-dark.webp`;

/** Fixed full-viewport aurora. The CSS gradient fallback is always rendered; the image fades in once it loads. */
export function Background() {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (alive) setLoaded(true);
    };
    img.onerror = () => {
      if (alive) setLoaded(false);
    };
    img.src = BACKGROUND_URL;
    return () => {
      alive = false;
      img.onload = null;
      img.onerror = null;
    };
  }, []);

  return (
    <div className={s.bg} aria-hidden="true">
      <div className={s.bgFallback} />
      <div
        className={cx(s.bgImage, loaded && s.bgImageOn)}
        style={loaded ? { backgroundImage: `url(${BACKGROUND_URL})` } : undefined}
      />
    </div>
  );
}
