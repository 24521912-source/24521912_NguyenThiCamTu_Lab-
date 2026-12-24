import type { Reel } from '@s3t/contracts';
import { memo, useEffect, useRef } from 'react';

import { formatDateTime } from '../lib/format.ts';
import { recordVideoFps } from '../state/telemetry.ts';

const SAMPLE_MS = 1000;

/** Reports how many frames per second the browser really presents while the video plays. */
function measureFps(video: HTMLVideoElement): () => void {
  if (!('requestVideoFrameCallback' in video)) return () => {};
  let handle = 0;
  let start: { time: number; frames: number } | null = null;
  const onFrame = (time: number, { presentedFrames }: VideoFrameCallbackMetadata) => {
    if (!start || time - start.time > SAMPLE_MS * 2) start = { time, frames: presentedFrames };
    else if (time - start.time >= SAMPLE_MS) {
      recordVideoFps(((presentedFrames - start.frames) * 1000) / (time - start.time));
      start = { time, frames: presentedFrames };
    }
    handle = video.requestVideoFrameCallback(onFrame);
  };
  handle = video.requestVideoFrameCallback(onFrame);
  return () => video.cancelVideoFrameCallback(handle);
}

/** Plays through the browser's own controls, which already support keyboard and touch. */
export const ReelPlayer = memo(function ReelPlayer({ reel }: { reel: Reel }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return undefined;
    const stopMeasuring = measureFps(video);
    // A reel that is scrolled away stops using the decoder.
    const observer = new IntersectionObserver(([entry]) => !entry?.isIntersecting && video.pause());
    observer.observe(video);
    return () => {
      stopMeasuring();
      observer.disconnect();
      recordVideoFps(null);
    };
  }, []);

  return (
    <article className="panel reel" aria-labelledby={`reel-${reel.id}`}>
      <h2 id={`reel-${reel.id}`}>
        {reel.title}
        {reel.isDemo && <span className="tag">Demo</span>}
      </h2>
      <video
        ref={ref}
        src={reel.videoUrl}
        controls
        loop
        playsInline
        preload="metadata"
        aria-label={reel.title}
        aria-describedby={`reel-text-${reel.id}`}
        onPlay={(event) => {
          // One reel at a time.
          for (const other of document.querySelectorAll('video')) if (other !== event.currentTarget) other.pause();
        }}
      />
      <p id={`reel-text-${reel.id}`}>{reel.description}</p>
      <p className="muted">
        {reel.authorName}, <time dateTime={reel.createdAt}>{formatDateTime(reel.createdAt)}</time>
      </p>
    </article>
  );
});
