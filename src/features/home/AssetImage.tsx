import { useState, type ReactNode } from 'react';

interface Props {
  /** Path relative to the app base, e.g. `assets/brand/logo-wordmark.png`. */
  src: string;
  className?: string;
  /** Rendered when the file is missing (assets may not exist yet). */
  fallback: ReactNode;
  alt?: string;
}

/** `<img>` that degrades to `fallback` when the file cannot be loaded. */
export function AssetImage({ src, className, fallback, alt = '' }: Props) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  return <img className={className} src={`${import.meta.env.BASE_URL}${src}`} alt={alt} decoding="async" onError={() => setFailed(true)} draggable={false} />;
}
