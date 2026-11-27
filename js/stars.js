(function initStarfield() {
  const canvas = document.getElementById('starfield');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let width, height, stars = [], shootingStars = [];

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    stars = Array.from({ length: 110 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.4 + 0.3,
      alpha: Math.random() * 0.7 + 0.2,
      pulse: Math.random() * 0.015 + 0.005
    }));
  }

  function spawnShootingStar() {
    if (shootingStars.length < 2 && Math.random() < 0.015) {
      shootingStars.push({
        x: Math.random() * width * 0.8,
        y: Math.random() * height * 0.35,
        len: Math.random() * 90 + 60,
        speed: Math.random() * 8 + 7,
        alpha: 1
      });
    }
  }

  function animate() {
    ctx.clearRect(0, 0, width, height);

    // Étoiles fixes scintillantes
    for (const s of stars) {
      s.alpha += s.pulse;
      if (s.alpha > 0.95 || s.alpha < 0.2) s.pulse *= -1;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(216, 179, 106, ${s.alpha * 0.65})`;
      ctx.fill();
    }

    // Étoiles filantes or champagne / lilas
    spawnShootingStar();
    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const st = shootingStars[i];
      const grad = ctx.createLinearGradient(st.x, st.y, st.x - st.len, st.y - st.len * 0.45);
      grad.addColorStop(0, `rgba(216, 179, 106, ${st.alpha})`);
      grad.addColorStop(0.5, `rgba(184, 168, 230, ${st.alpha * 0.5})`);
      grad.addColorStop(1, 'rgba(11, 21, 48, 0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(st.x - st.len, st.y - st.len * 0.45);
      ctx.stroke();

      st.x += st.speed;
      st.y += st.speed * 0.45;
      st.alpha -= 0.016;
      if (st.alpha <= 0) shootingStars.splice(i, 1);
    }

    requestAnimationFrame(animate);
  }

  window.addEventListener('resize', resize);
  resize();
  animate();
})();
