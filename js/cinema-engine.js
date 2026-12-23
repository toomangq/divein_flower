// DIVE IN FLOWER — 60fps Generative Cinema & 4-Season Neon Particle Engine
// Creates underwater caustic light beams + seasonal animatic particles (Spring/Summer/Autumn/Winter)

(function () {
  const SEASON_CONFIGS = {
    spring: {
      nameKo: "봄 · SPRING",
      label: "COBALT & SAKURA NEON",
      tagline: "코발트 블루 빛결 사이로 흩날리는 봄꽃 네온 — 새순이 움트는 일광의 봄 플랜트 컬렉션.",
      beamColor: "rgba(255, 112, 207, 0.08)",
      beamColor2: "rgba(92, 242, 199, 0.07)",
      particleColors: ["#ff70cf", "#ffb8e6", "#5cf2c7", "#5aa2ff"],
      mode: "petals",
      count: 46
    },
    summer: {
      nameKo: "여름 · SUMMER",
      label: "DEEP ILGWANG SEA & CYAN",
      tagline: "부산 일광의 푸른 바다 속으로 잠기듯(Dive In) — 청량한 아쿠아 네온과 싱그러운 트로피컬 플랜트.",
      beamColor: "rgba(0, 240, 255, 0.095)",
      beamColor2: "rgba(40, 120, 255, 0.09)",
      particleColors: ["#00f0ff", "#52b2ff", "#9eff63", "#ffffff"],
      mode: "bubbles",
      count: 58
    },
    autumn: {
      nameKo: "가을 · AUTUMN",
      label: "INDIGO TWILIGHT & AMBER",
      tagline: "깊어지는 인디고 블루 황혼 위로 번지는 앰버 네온 — 차분한 오브제가 되어줄 가을의 반려식물.",
      beamColor: "rgba(255, 148, 71, 0.085)",
      beamColor2: "rgba(59, 110, 255, 0.08)",
      particleColors: ["#ff9447", "#ffd166", "#ff6b6b", "#6495ff"],
      mode: "leaves",
      count: 44
    },
    winter: {
      nameKo: "겨울 · WINTER",
      label: "WINTER WHITE & SOFT SNOW",
      tagline: "고요한 겨울빛 속 — 공간을 따뜻하게 채워줄 연말·겨울 플랜트.",
      beamColor: "rgba(0, 51, 225, 0.025)",
      beamColor2: "rgba(140, 165, 210, 0.025)",
      particleColors: ["#c9d8f5", "#b6cae8", "#dce6f7", "#9fb8e3"],
      mode: "snow",
      count: 64
    }
  };

  window.DIVE_IN_SEASONS = SEASON_CONFIGS;

  const canvas = document.getElementById("cinema-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let particles = [];
  let currentSeason = "summer";
  let paused = false;
  let mouseX = 0.5;
  let mouseY = 0.5;
  let time = 0;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createParticle(season, randomY) {
    const cfg = SEASON_CONFIGS[season] || SEASON_CONFIGS.summer;
    const color = cfg.particleColors[Math.floor(Math.random() * cfg.particleColors.length)];
    const size = cfg.mode === "bubbles"
      ? 2 + Math.random() * 6
      : cfg.mode === "snow"
      ? 1.5 + Math.random() * 4.2
      : 4 + Math.random() * 7;

    let y = randomY ? Math.random() * height : (cfg.mode === "bubbles" ? height + 20 : -20);
    return {
      x: Math.random() * width,
      y,
      size,
      color,
      alpha: 0.25 + Math.random() * 0.65,
      vx: (Math.random() - 0.5) * 0.55,
      vy: cfg.mode === "bubbles"
        ? -(0.35 + Math.random() * 0.95)
        : 0.35 + Math.random() * 0.9,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.03,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.01 + Math.random() * 0.025
    };
  }

  function initParticles(season) {
    const cfg = SEASON_CONFIGS[season] || SEASON_CONFIGS.summer;
    particles = [];
    for (let i = 0; i < cfg.count; i++) {
      particles.push(createParticle(season, true));
    }
  }

  function drawCausticBeams(cfg) {
    ctx.save();
    const beamCount = 5;
    for (let i = 0; i < beamCount; i++) {
      const baseX = (width / (beamCount - 0.5)) * i + Math.sin(time * 0.008 + i * 1.4) * 70 + (mouseX - 0.5) * 45;
      const topW = 60 + Math.sin(time * 0.012 + i) * 24;
      const botW = 220 + Math.cos(time * 0.009 + i) * 60;
      const grad = ctx.createLinearGradient(baseX, 0, baseX + 120, height * 0.88);
      grad.addColorStop(0, i % 2 === 0 ? cfg.beamColor : cfg.beamColor2);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(baseX - topW * 0.5, -20);
      ctx.lineTo(baseX + topW * 0.5, -20);
      ctx.lineTo(baseX + botW * 0.7 + 90, height);
      ctx.lineTo(baseX - botW * 0.3 + 90, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticle(p, mode) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.globalAlpha = p.alpha;
    ctx.shadowBlur = 14;
    ctx.shadowColor = p.color;

    if (mode === "bubbles") {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.beginPath();
      ctx.arc(-p.size * 0.3, -p.size * 0.3, p.size * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === "petals") {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.2, p.size * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === "leaves") {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 1.2);
      ctx.quadraticCurveTo(p.size * 0.95, 0, 0, p.size * 1.2);
      ctx.quadraticCurveTo(-p.size * 0.95, 0, 0, -p.size * 1.2);
      ctx.fill();
    } else {
      // Winter midnight snowfall with depth bokeh & occasional crystal flake
      ctx.shadowBlur = p.size > 3.2 ? 12 : 6;
      ctx.shadowColor = "rgba(255, 255, 255, 0.85)";
      if (p.size > 3.6) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 0.9;
        const r = p.size * 1.15;
        for (let k = 0; k < 3; k++) {
          const a = (Math.PI / 3) * k;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -r, Math.sin(a) * -r);
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let tabHidden = document.hidden;

  document.addEventListener("visibilitychange", () => {
    tabHidden = document.hidden;
  });

  function tick() {
    if (!paused && !tabHidden && !prefersReduced) {
      time += 1;
      ctx.clearRect(0, 0, width, height);
      const cfg = SEASON_CONFIGS[currentSeason] || SEASON_CONFIGS.summer;

      drawCausticBeams(cfg);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.wobble += p.wobbleSpeed;
        p.x += p.vx + Math.sin(p.wobble) * 0.45 + (mouseX - 0.5) * 0.18;
        p.y += p.vy;
        p.angle += p.spin;

        if (cfg.mode === "bubbles" && p.y < -30) {
          particles[i] = createParticle(currentSeason, false);
        } else if (cfg.mode !== "bubbles" && p.y > height + 30) {
          particles[i] = createParticle(currentSeason, false);
        }
        if (p.x < -30) p.x = width + 25;
        if (p.x > width + 30) p.x = -25;

        drawParticle(p, cfg.mode);
      }
    }
    requestAnimationFrame(tick);
  }

  window.addEventListener("resize", resize);
  window.addEventListener("mousemove", (e) => {
    mouseX = e.clientX / Math.max(window.innerWidth, 1);
    mouseY = e.clientY / Math.max(window.innerHeight, 1);
  });

  window.DiveInCinema = {
    setSeason(season) {
      if (!SEASON_CONFIGS[season]) return;
      currentSeason = season;
      initParticles(season);
    },
    setPaused(val) {
      paused = !!val;
    },
    isPaused() {
      return paused;
    }
  };

  resize();
  initParticles(currentSeason);
  tick();
})();
