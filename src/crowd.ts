import laughImgSrc from './assets/friends/lianweijun-laugh.png';

const canvas = document.getElementById('crowd-canvas') as HTMLCanvasElement | null;
if (canvas) {
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const idx = Number(params.get('i') ?? '0') || 0;
  const phase = idx * 0.95;

  const img = new Image();
  img.src = laughImgSrc;

  const resize = () => {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };

  resize();
  window.addEventListener('resize', resize);

  const start = performance.now();
  const render = (now: number) => {
    if (ctx) {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      ctx.clearRect(0, 0, w, h);

      if (img.complete && img.naturalWidth > 0) {
        const t = (now - start) / 1000;
        const bounce = Math.abs(Math.sin(t * 7.2 + phase)) * 18;
        const swayX = Math.sin(t * 3.6 + phase) * 5;
        const tilt = Math.sin(t * 4.2 + phase) * 0.16;
        const squash = 1 + Math.sin(t * 14.4 + phase) * 0.04;

        const maxDrawH = h * 0.82;
        const maxDrawW = w * 0.86;
        const scale = Math.min(maxDrawW / img.naturalWidth, maxDrawH / img.naturalHeight);
        const drawW = img.naturalWidth * scale;
        const drawH = img.naturalHeight * scale;

        ctx.save();
        ctx.translate(w * 0.5 + swayX, h * 0.92 - bounce);
        ctx.rotate(tilt);
        ctx.scale(2 - squash, squash);
        ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
        ctx.restore();
      }
    }
    requestAnimationFrame(render);
  };

  requestAnimationFrame(render);
}
