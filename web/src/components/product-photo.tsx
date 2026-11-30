"use client";

import { useState } from "react";
import Image from "next/image";

type ProductPhotoProps = {
  src?: string | null;
  alt: string;
  width: number;
  height: number;
  className?: string;
};

export function ProductPhoto({ src, alt, width, height, className = "" }: ProductPhotoProps) {
  // Remember which source failed, so a new src gets a fresh attempt without an effect.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

  if (!src || failed) return <div aria-label={`${alt} image unavailable`} className={`bg-slate-200 ${className}`} role="img" />;

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      unoptimized
      onError={() => setFailedSrc(src ?? null)}
      className={className}
    />
  );
}
