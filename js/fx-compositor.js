/**
 * fx-compositor.js
 * Real-time 60fps Seamless Loop Dynamic Wallpaper FX Engine & Client-Side Video Recorder
 * Turns any static artwork or procedural gradient into an animated live wallpaper
 * with periodic harmonic phase closure (frame 0 === frame N) and UI safe-zone protection.
 */

export const FX_PRESETS = {
  none: {
    label: "关闭动态合成（保持原始静态/视频素材）",
    count: 0,
    bloom: 0,
    twinkle: 0,
    camera: 0,
  },
  feathers_gold: {
    label: "飞羽与王冠星火（赛马娘 · 东海帝皇印象）",
    count: 68,
    bloom: 42,
    twinkle: 55,
    camera: 38,
    colors: ["#ffcb57", "#ffe7a3", "#5b9dff", "#f2f7ff", "#fb7185"],
    sprite: "feather",
    flow: "arc_up",
  },
  sakura_breeze: {
    label: "樱吹雪与春风花瓣（和风学园印象）",
    count: 58,
    bloom: 28,
    twinkle: 25,
    camera: 30,
    colors: ["#ffd6e4", "#ffb3c9", "#fff5f8", "#ffe4b5"],
    sprite: "petal",
    flow: "breeze_down",
  },
  cosmic_accretion: {
    label: "深空星尘与引力潮汐（黑洞 · 吸积盘印象）",
    count: 85,
    bloom: 52,
    twinkle: 70,
    camera: 32,
    colors: ["#ffc477", "#ffdfa9", "#fff1df", "#93c5fd"],
    sprite: "orb",
    flow: "orbit",
  },
  firefly_forest: {
    label: "夏夜萤火与林间浮尘（静谧绿茵印象）",
    count: 52,
    bloom: 36,
    twinkle: 45,
    camera: 25,
    colors: ["#a7f3d0", "#fde68a", "#6ee7b7", "#fef3c7"],
    sprite: "orb",
    flow: "float_up",
  },
  cyber_rain: {
    label: "霓虹雨幕与赛博流光（都市夜景印象）",
    count: 90,
    bloom: 40,
    twinkle: 35,
    camera: 20,
    colors: ["#38bdf8", "#fbbf24", "#e0f2fe", "#f43f5e"],
    sprite: "streak",
    flow: "rain_diag",
  },
};

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function cubicBezier(t, p0, p1, p2, p3) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

export class DynamicFxCompositor {
  constructor() {
    this.config = {
      preset: "feathers_gold",
      count: 68,
      bloom: 42,
      twinkle: 55,
      camera: 38,
      loopSeconds: 10,
      protectSafeZone: true,
      safeSide: "left",
    };
    this.particles = [];
    this.sprites = [];
    this.stars = [];
    this.rebuildEntities();
  }

  setConfig(patch) {
    const prevPreset = this.config.preset;
    const prevCount = this.config.count;
    Object.assign(this.config, patch);
    if (patch.preset && patch.preset !== prevPreset && FX_PRESETS[patch.preset]) {
      const p = FX_PRESETS[patch.preset];
      if (patch.count === undefined) this.config.count = p.count;
      if (patch.bloom === undefined) this.config.bloom = p.bloom;
      if (patch.twinkle === undefined) this.config.twinkle = p.twinkle;
      if (patch.camera === undefined) this.config.camera = p.camera;
      this.rebuildEntities();
    } else if (patch.count !== undefined && patch.count !== prevCount) {
      this.rebuildEntities();
    }
  }

  rebuildEntities() {
    const presetInfo = FX_PRESETS[this.config.preset] || FX_PRESETS.feathers_gold;
    const palette = presetInfo.colors || ["#ffcb57", "#ffe7a3", "#5b9dff", "#ffffff"];
    const rng = seededRandom(19910420);

    this.particles = [];
    const total = Math.max(0, Math.min(180, Number(this.config.count || 0)));
    for (let i = 0; i < total; i++) {
      this.particles.push({
        phase0: rng(),
        cycles: rng() > 0.45 ? 1 : 2, // integer cycles per loop => exact 0-seam loop!
        spreadX: (rng() - 0.5) * 0.34,
        spreadY: (rng() - 0.5) * 0.34,
        laneX: rng(),
        laneY: rng(),
        size: 1.4 + rng() * 3.2,
        twFreq: 2 + Math.floor(rng() * 4),
        twOff: rng() * Math.PI * 2,
        color: palette[Math.floor(rng() * palette.length)],
      });
    }

    this.sprites = [];
    const spriteCount = presetInfo.sprite === "feather" || presetInfo.sprite === "petal"
      ? Math.min(14, Math.ceil(total / 7))
      : 0;
    for (let i = 0; i < spriteCount; i++) {
      this.sprites.push({
        phase0: (i / Math.max(spriteCount, 1) + rng() * 0.08) % 1,
        x0: 0.42 + rng() * 0.46,
        y0: 0.18 + rng() * 0.72,
        dx: presetInfo.flow === "breeze_down" ? -0.24 - rng() * 0.18 : 0.22 + rng() * 0.2,
        dy: presetInfo.flow === "breeze_down" ? 0.28 + rng() * 0.22 : -0.2 - rng() * 0.18,
        scale: 0.65 + rng() * 0.75,
        rotBase: (rng() - 0.5) * 1.4,
        rotAmp: 0.25 + rng() * 0.4,
        swayAmp: 0.015 + rng() * 0.025,
        opacity: 0.48 + rng() * 0.35,
      });
    }

    this.stars = [];
    for (let i = 0; i < 46; i++) {
      this.stars.push({
        x: rng(),
        y: rng() * 0.62,
        r: 0.7 + rng() * 1.5,
        freq: 1 + Math.floor(rng() * 4),
        off: rng() * Math.PI * 2,
      });
    }
  }

  isActive() {
    return (
      this.config.preset !== "none" &&
      (this.config.count > 0 || this.config.bloom > 0 || this.config.twinkle > 0 || this.config.camera > 0)
    );
  }

  safeZoneAttenuation(xn, yn) {
    if (!this.config.protectSafeZone) return 1.0;
    const inY = yn < 0.49;
    const inX = this.config.safeSide === "right" ? xn > 0.59 : xn < 0.41;
    if (!inX || !inY) return 1.0;
    return 0.08;
  }

  /**
   * Draw one frame at normalized loop progress tn in [0, 1).
   * If sourceDrawable is passed (for export recording), draws background with camera breathe + filters too!
   */
  renderFrame(ctx, width, height, tn, sourceDrawable = null, wallFilter = null) {
    const tau = Math.PI * 2 * tn;
    const presetInfo = FX_PRESETS[this.config.preset] || FX_PRESETS.none;

    if (sourceDrawable) {
      ctx.save();
      ctx.fillStyle = "#080c16";
      ctx.fillRect(0, 0, width, height);
      if (wallFilter) {
        const br = Number(wallFilter.bright ?? 100);
        const bl = Number(wallFilter.blur ?? 0);
        ctx.filter = `brightness(${br}%) blur(${bl}px)`;
      }
      const camAmp = (Number(this.config.camera || 0) / 100) * 0.016;
      const scale = 1 + camAmp * 1.35;
      const shiftX = Math.sin(tau) * width * camAmp * 0.55;
      const shiftY = Math.cos(tau) * height * camAmp * 0.45;
      const sw = sourceDrawable.videoWidth || sourceDrawable.naturalWidth || sourceDrawable.width || width;
      const sh = sourceDrawable.videoHeight || sourceDrawable.naturalHeight || sourceDrawable.height || height;

      // Cover fit geometry
      const fit = wallFilter?.fit || "cover";
      let dw = width * scale;
      let dh = height * scale;
      const srcAspect = sw / Math.max(sh, 1);
      const dstAspect = width / Math.max(height, 1);
      if (fit === "contain") {
        if (srcAspect > dstAspect) dh = dw / srcAspect;
        else dw = dh * srcAspect;
      } else {
        if (srcAspect > dstAspect) dw = dh * srcAspect;
        else dh = dw / srcAspect;
      }
      const dx = (width - dw) * 0.5 + shiftX;
      let dy = (height - dh) * 0.5 + shiftY;
      if (fit === "top") dy = shiftY;
      if (fit === "bottom") dy = height - dh + shiftY;

      ctx.drawImage(sourceDrawable, dx, dy, dw, dh);
      ctx.restore();
    } else {
      ctx.clearRect(0, 0, width, height);
    }

    if (!this.isActive()) return;

    const scaleFactor = width / 1280;

    // 1. Breathing ambient highlight bloom
    if (this.config.bloom > 0) {
      const bAlpha = (this.config.bloom / 100) * (0.14 + 0.14 * (0.5 + 0.5 * Math.sin(2 * tau)));
      const gx = this.config.safeSide === "right" ? width * 0.24 : width * 0.78;
      const gy = height * 0.28;
      const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, width * 0.45);
      const tint = (presetInfo.colors && presetInfo.colors[0]) || "#ffcb57";
      grad.addColorStop(0, tint);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = bAlpha;
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 2. Multi-harmonic starfield twinkle
    if (this.config.twinkle > 0) {
      const tStrength = this.config.twinkle / 100;
      ctx.save();
      ctx.fillStyle = "#f4f8ff";
      for (const st of this.stars) {
        const pulse = 0.5 + 0.5 * Math.sin(st.freq * tau + st.off);
        ctx.globalAlpha = tStrength * (0.12 + 0.58 * pulse);
        ctx.beginPath();
        ctx.arc(st.x * width, st.y * height, st.r * scaleFactor, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Periodic Particle Stream
    const flow = presetInfo.flow || "arc_up";
    for (const p of this.particles) {
      const s = (p.phase0 + p.cycles * tn) % 1;
      let xn, yn;
      if (flow === "arc_up") {
        const flip = this.config.safeSide === "right";
        const bx = cubicBezier(s, 0.5 + p.spreadX * 0.5, 0.85 + p.spreadX, 1.0 + p.spreadX * 0.7, 0.78 + p.spreadX);
        xn = flip ? 1 - bx : bx;
        yn = cubicBezier(s, 0.78 + p.spreadY * 0.6, 0.68 - p.spreadY * 0.5, 0.42 + p.spreadY * 0.5, 0.12 + p.spreadY * 0.4);
      } else if (flow === "breeze_down") {
        xn = (p.laneX - s * 0.32 + 1) % 1;
        yn = (p.laneY * 0.25 + s * 0.92) % 1;
      } else if (flow === "orbit") {
        const cx = this.config.safeSide === "right" ? 0.34 : 0.66;
        const cy = 0.5;
        const ang = s * Math.PI * 2 + p.twOff;
        const rx = 0.14 + Math.abs(p.spreadX) * 0.85;
        const ry = rx * 0.44;
        const tilt = -0.32;
        const ox = Math.cos(ang) * rx;
        const oy = Math.sin(ang) * ry;
        xn = cx + ox * Math.cos(tilt) - oy * Math.sin(tilt);
        yn = cy + ox * Math.sin(tilt) + oy * Math.cos(tilt);
      } else if (flow === "rain_diag") {
        xn = (p.laneX - s * 0.18 + 1) % 1;
        yn = s;
      } else {
        xn = p.laneX + Math.sin(2 * tau + p.twOff) * 0.03;
        yn = 0.96 - s * 0.82;
      }

      if (xn < -0.02 || xn > 1.02 || yn < -0.02 || yn > 1.02) continue;
      const guard = this.safeZoneAttenuation(xn, yn);
      const env = Math.pow(Math.sin(Math.PI * s), 1.3);
      const tw = 0.65 + 0.35 * Math.sin(p.twFreq * tau + p.twOff);
      const alpha = env * tw * guard;
      if (alpha < 0.03) continue;

      const px = xn * width;
      const py = yn * height;
      const rad = p.size * scaleFactor;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowBlur = 12 * scaleFactor;
      ctx.shadowColor = p.color;
      ctx.fillStyle = p.color;
      if (presetInfo.sprite === "streak") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, rad * 0.55);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + 9 * scaleFactor, py - 26 * scaleFactor);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Drifting Translucent Anime Feathers / Sakura Petals
    for (const sp of this.sprites) {
      const s = (sp.phase0 + tn) % 1;
      const flip = this.config.safeSide === "right";
      const rawX = sp.x0 + sp.dx * s;
      const xn = flip ? 1 - rawX : rawX;
      const yn = sp.y0 + sp.dy * s + Math.sin(2 * tau + sp.phase0 * 6.28) * sp.swayAmp;
      const guard = this.safeZoneAttenuation(xn, yn);
      const alpha = Math.pow(Math.sin(Math.PI * s), 1.2) * sp.opacity * guard;
      if (alpha < 0.03) continue;

      ctx.save();
      ctx.translate(xn * width, yn * height);
      ctx.rotate(sp.rotBase + Math.sin(2 * tau + sp.phase0 * 9) * sp.rotAmp);
      const sc = sp.scale * scaleFactor;
      ctx.scale(sc, sc);
      ctx.globalAlpha = alpha;

      if (presetInfo.sprite === "petal") {
        ctx.shadowBlur = 8;
        ctx.shadowColor = "#ffb3c9";
        ctx.fillStyle = "#ffe6ee";
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.bezierCurveTo(9, -8, 10, 5, 0, 11);
        ctx.bezierCurveTo(-10, 5, -9, -8, 0, -10);
        ctx.fill();
      } else {
        // Curved anime feather with soft golden halo & central rachis shaft
        ctx.shadowBlur = 10;
        ctx.shadowColor = "#ffe7a3";
        ctx.fillStyle = "#f7fbff";
        ctx.beginPath();
        ctx.moveTo(-20, 2);
        ctx.quadraticCurveTo(0, -7, 22, -1);
        ctx.quadraticCurveTo(2, 6, -20, 2);
        ctx.fill();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-23, 3);
        ctx.quadraticCurveTo(0, -1, 20, -1);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /**
   * Record a seamless periodic video wallpaper Blob right inside the browser!
   * Auto-selects MP4 (H.264) or WebM (VP9/VP8) supported by both browser & Tabrarium.
   */
  async recordSeamlessVideo({ sourceDrawable, wallFilter, width = 1920, height = 1080, fps = 30, onProgress }) {
    if (typeof MediaRecorder === "undefined") {
      throw new Error("当前浏览器不支持 MediaRecorder 视频录制");
    }

    const candidates = [
      { mime: "video/mp4;codecs=avc1.42E01E", outType: "video/mp4" },
      { mime: "video/mp4", outType: "video/mp4" },
      { mime: "video/webm;codecs=vp9", outType: "video/webm" },
      { mime: "video/webm;codecs=vp8", outType: "video/webm" },
      { mime: "video/webm", outType: "video/webm" },
    ];
    const chosen = candidates.find((c) => MediaRecorder.isTypeSupported(c.mime));
    if (!chosen) {
      throw new Error("当前浏览器没有可用的 MP4 或 WebM 编码器");
    }

    const recCanvas = document.createElement("canvas");
    recCanvas.width = width;
    recCanvas.height = height;
    const recCtx = recCanvas.getContext("2d");

    const stream = recCanvas.captureStream(fps);
    const chunks = [];
    const recorder = new MediaRecorder(stream, {
      mimeType: chosen.mime,
      videoBitsPerSecond: width >= 2560 ? 14_000_000 : 9_500_000,
    });

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const durationSec = Math.max(4, Math.min(20, Number(this.config.loopSeconds || 8)));
    const totalFrames = Math.round(durationSec * fps);
    const frameIntervalMs = 1000 / fps;

    // Render frame 0 before starting recorder so initial keyframe is pristine
    this.renderFrame(recCtx, width, height, 0, sourceDrawable, wallFilter);

    const stopped = new Promise((resolve, reject) => {
      recorder.onstop = resolve;
      recorder.onerror = (ev) => reject(ev.error || new Error("视频录制编码中断"));
    });

    recorder.start(250);
    const startPerf = performance.now();

    for (let f = 0; f < totalFrames; f++) {
      const tn = f / totalFrames;
      this.renderFrame(recCtx, width, height, tn, sourceDrawable, wallFilter);
      if (onProgress) onProgress((f + 1) / totalFrames, f + 1, totalFrames);

      const targetTime = startPerf + (f + 1) * frameIntervalMs;
      const wait = Math.max(0, targetTime - performance.now());
      await new Promise((r) => setTimeout(r, wait));
    }

    recorder.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());

    return new Blob(chunks, { type: chosen.outType });
  }
}
