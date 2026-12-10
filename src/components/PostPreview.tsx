import { useEffect, useMemo, useRef, useState } from 'react';
import { POST_SIZE } from '../lib/post/scene';
import { drawPost, postAssets, type PostAssets, type PostOptions } from '../lib/post/render';

// The v14 post's live preview and the Save helper, used by the story pack (v15 section 7), which replaced the share sheet.

/** A small live preview of the post: the first frame, or the loop playing (muted, like the video). */
export function PostPreview({ options, play }: { options: PostOptions; play: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [assets, setAssets] = useState<PostAssets | null>(null);
  const key = useMemo(() => JSON.stringify([options.format, options.showNames, options.showPlace, options.decision?.place.id, options.decision?.how, options.counts]), [options]);
  // previews update straight away when a switch changes
  useEffect(() => { let live = true; postAssets(options).then(a => { if (live) setAssets(a); }); return () => { live = false; }; }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const c = canvas.current;
    if (!c || !assets) return;
    const { w, h } = POST_SIZE[options.format], scale = c.width / w;
    const ctx = c.getContext('2d')!;
    const draw = (t: number) => { ctx.setTransform(scale, 0, 0, scale, 0, 0); drawPost(ctx, assets, t); };
    if (!play) { draw(0); return; }
    let raf = 0, last = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      // about 20 frames a second is plenty for a thumbnail
      if (now - last > 48) { last = now; draw(((now - t0) / 1000) % 8); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    void h;
    return () => cancelAnimationFrame(raf);
  }, [assets, play]); // eslint-disable-line react-hooks/exhaustive-deps
  const { w, h } = POST_SIZE[options.format];
  return <canvas ref={canvas} className="post-preview" width={240} height={Math.round((240 * h) / w)} data-format={options.format} />;
}

export function download(file: File) {
  const url = URL.createObjectURL(file);
  const el = document.createElement('a');
  el.href = url; el.download = file.name;
  document.body.appendChild(el); el.click(); el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
