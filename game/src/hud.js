// The HUD: a lit glass cockpit drawn on a 2D canvas over the 3D view —
// compass tape, airspeed, altimeter, artificial horizon, fuel, throttle,
// mission panel and warnings. Amber-on-dark, glowing like flown instruments.
export class Hud {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  resize() {
    const w = this.canvas.clientWidth || 1280;
    const h = this.canvas.clientHeight || 800;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  panel(x, y, w, h, alpha = 0.55) {
    const c = this.ctx;
    c.save();
    c.fillStyle = `rgba(8, 14, 24, ${alpha})`;
    c.strokeStyle = 'rgba(255, 190, 90, 0.55)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.roundRect(x, y, w, h, 10);
    c.fill();
    c.stroke();
    c.restore();
  }

  text(str, x, y, size, color = '#ffd98a', align = 'left', weight = '600') {
    const c = this.ctx;
    c.save();
    c.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.shadowColor = 'rgba(255, 170, 60, 0.8)';
    c.shadowBlur = 8;
    c.fillText(str, x, y);
    c.restore();
  }

  // state: {plane, mission, camera, time, paused, wind}
  draw(state) {
    const c = this.ctx;
    this.resize();
    const w = this.canvas.width;
    const h = this.canvas.height;
    c.clearRect(0, 0, w, h);
    const p = state.plane;
    const m = state.mission;
    const speedKmh = Math.round(p.speed * 3.6);
    const altM = Math.max(0, Math.round(p.y));
    const headingDeg = ((Math.round((-p.heading * 180) / Math.PI) % 360) + 360) % 360;

    // --- top centre: heading compass tape ---
    const tapeW = 420;
    const tapeX = (w - tapeW) / 2;
    this.panel(tapeX, 14, tapeW, 44);
    c.save();
    c.beginPath();
    c.rect(tapeX, 14, tapeW, 44);
    c.clip();
    const degPerPx = 0.35;
    for (let d = -60; d <= 60; d += 5) {
      const deg = ((headingDeg + d) % 360 + 360) % 360;
      const x = tapeX + tapeW / 2 + d / degPerPx;
      const major = deg % 30 === 0;
      c.strokeStyle = major ? '#ffd98a' : 'rgba(255, 217, 138, 0.4)';
      c.lineWidth = major ? 2 : 1;
      c.beginPath();
      c.moveTo(x, 18);
      c.lineTo(x, major ? 34 : 28);
      c.stroke();
      if (major) {
        const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg] ?? String(deg).padStart(3, '0');
        this.text(label, x, 46, 13, '#ffd98a', 'center');
      }
    }
    c.restore();
    // Heading readout sits on the tape's centre marker.
    c.save();
    c.fillStyle = '#ffbe5a';
    c.beginPath();
    c.moveTo(tapeX + tapeW / 2 - 7, 14);
    c.lineTo(tapeX + tapeW / 2 + 7, 14);
    c.lineTo(tapeX + tapeW / 2, 24);
    c.closePath();
    c.fill();
    c.restore();
    this.text(String(headingDeg).padStart(3, '0') + '° HDG', w / 2, 66, 13, '#ffe9bd', 'center');

    // --- left: airspeed + throttle ---
    this.panel(18, 14, 150, 108);
    this.text('AIRSPEED', 30, 30, 12, '#9fc4e8');
    this.text(`${speedKmh}`, 30, 62, 34, '#ffd98a');
    this.text('km/h', 108, 66, 13, '#9fc4e8');
    this.text(`THR ${Math.round(p.throttle * 100)}%`, 30, 98, 13, '#ffe9bd');
    c.save();
    c.fillStyle = 'rgba(255,255,255,0.15)';
    c.fillRect(30, 108, 126, 6);
    c.fillStyle = '#ffbe5a';
    c.fillRect(30, 108, 126 * p.throttle, 6);
    c.restore();

    // --- right: altitude + vertical speed + fuel ---
    this.panel(w - 168, 14, 150, 132);
    this.text('ALTITUDE', w - 156, 30, 12, '#9fc4e8');
    this.text(`${altM}`, w - 156, 62, 34, '#ffd98a');
    this.text('m', w - 62, 66, 13, '#9fc4e8');
    const vs = Math.round(p.verticalSpeed);
    this.text(`V/S ${vs >= 0 ? '+' : ''}${vs} m/s`, w - 156, 96, 13, vs < -6 ? '#ff7a6a' : '#ffe9bd');
    this.text(`FUEL ${Math.round(p.fuel)}%`, w - 156, 120, 13, p.fuel < 25 ? '#ff7a6a' : '#ffe9bd');
    c.save();
    c.fillStyle = 'rgba(255,255,255,0.15)';
    c.fillRect(w - 156, 130, 126, 6);
    c.fillStyle = p.fuel < 25 ? '#ff6a5a' : '#7ad07a';
    c.fillRect(w - 156, 130, 126 * (p.fuel / 100), 6);
    c.restore();

    // --- artificial horizon (bottom left; the cockpit dashboard replaces
    // it in cockpit view, so it is only drawn in chase view) ---
    if (state.camera !== 'cockpit') {
    const hx = 92;
    const hy = h - 92;
    const hr = 62;
    c.save();
    c.beginPath();
    c.arc(hx, hy, hr, 0, Math.PI * 2);
    c.clip();
    c.translate(hx, hy);
    c.rotate(-p.roll);
    const pitchPx = Math.max(-hr, Math.min(hr, p.pitch * 90));
    c.fillStyle = '#3a6ea8';
    c.fillRect(-hr, -hr - pitchPx, hr * 2, hr + pitchPx);
    c.fillStyle = '#c98a3a';
    c.fillRect(-hr, -pitchPx, hr * 2, hr + pitchPx);
    c.strokeStyle = 'rgba(255,255,255,0.8)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-hr, -pitchPx);
    c.lineTo(hr, -pitchPx);
    c.stroke();
    c.restore();
    c.save();
    c.strokeStyle = '#ffd98a';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(hx, hy, hr, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#ffd98a';
    c.beginPath();
    c.moveTo(hx - 5, hy);
    c.lineTo(hx + 5, hy);
    c.lineTo(hx, hy + 4);
    c.closePath();
    c.fill();
    c.restore();
    this.text('ATTITUDE', hx, hy + hr + 14, 11, '#9fc4e8', 'center');
    }

    // --- bottom centre: mission panel ---
    const leg = m ? (state.legs?.[m.legIndex] ?? null) : null;
    const panelW = 460;
    const panelX = (w - panelW) / 2;
    const panelY = h - 86;
    this.panel(panelX, panelY, panelW, 68);
    if (m && leg) {
      this.text(`✈ ${leg.name}`, panelX + 16, panelY + 16, 14, '#ffd98a');
      const ringText = m.ringIndex < 3
        ? `Fly through ring ${m.ringIndex + 1} of 3`
        : 'Rings done — land at the marked target';
      this.text(ringText, panelX + 16, panelY + 38, 13, '#e8f2ff');
      this.text(`SCORE ${m.score}`, panelX + panelW - 16, panelY + 16, 14, '#ffe9bd', 'right');
      this.text(`TIME ${Math.floor(m.legTime / 60)}:${String(Math.floor(m.legTime % 60)).padStart(2, '0')}`, panelX + panelW - 16, panelY + 38, 13, '#e8f2ff', 'right');
      // Ring pips.
      for (let i = 0; i < 3; i++) {
        c.save();
        c.fillStyle = i < m.ringIndex ? '#ffbe5a' : 'rgba(255,255,255,0.25)';
        c.beginPath();
        c.arc(panelX + 24 + i * 20, panelY + 56, 5, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    // --- centre: flight-path marker + stall warning ---
    c.save();
    c.strokeStyle = 'rgba(255, 217, 138, 0.9)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(w / 2, h / 2 - 30, 10, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(w / 2 - 16, h / 2 - 30);
    c.lineTo(w / 2 - 8, h / 2 - 30);
    c.moveTo(w / 2 + 8, h / 2 - 30);
    c.lineTo(w / 2 + 16, h / 2 - 30);
    c.moveTo(w / 2, h / 2 - 46);
    c.lineTo(w / 2, h / 2 - 38);
    c.stroke();
    c.restore();
    if (p.speed < 24 && !p.onGround && state.started) {
      const blink = Math.sin(state.time * 8) > 0;
      if (blink) this.text('⚠ STALL — THROTTLE UP, NOSE DOWN', w / 2, h / 2 - 90, 20, '#ff6a5a', 'center', '700');
    }
    if (p.fuel < 25 && p.fuel > 0) {
      this.text('LOW FUEL — LAND SOON', w / 2, h / 2 + 120, 16, '#ff9a5a', 'center', '700');
    }

    // --- transient message ---
    const msg = m ? m.message : '';
    if (msg && state.time < m.messageUntil) {
      this.text(msg, w / 2, 108, 18, '#ffffff', 'center', '700');
    }

    // --- cockpit view: a lit dashboard along the bottom ---
    if (state.camera === 'cockpit') {
      this.panel(0, h - 150, w, 150, 0.85);
      c.save();
      c.fillStyle = 'rgba(20, 26, 36, 0.9)';
      c.fillRect(0, h - 150, w, 150);
      c.restore();
      const gauges = [
        { label: 'AIRSPEED', value: speedKmh, max: 300, unit: 'km/h' },
        { label: 'ALTITUDE', value: altM, max: 400, unit: 'm' },
        { label: 'HEADING', value: headingDeg, max: 360, unit: '°' },
        { label: 'FUEL', value: Math.round(p.fuel), max: 100, unit: '%' },
      ];
      gauges.forEach((g, i) => {
        const gx = w / 2 - 220 + i * 150;
        const gy = h - 76;
        const gr = 52;
        c.save();
        c.strokeStyle = '#ffd98a';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(gx, gy, gr, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = 'rgba(255, 217, 138, 0.12)';
        c.fill();
        const frac = Math.max(0, Math.min(1, g.value / g.max));
        c.strokeStyle = '#ffbe5a';
        c.lineWidth = 5;
        c.beginPath();
        c.arc(gx, gy, gr - 7, -Math.PI * 0.75, -Math.PI * 0.75 + frac * Math.PI * 1.5);
        c.stroke();
        c.restore();
        this.text(String(g.value), gx, gy - 4, 22, '#ffd98a', 'center');
        this.text(g.unit, gx, gy + 18, 11, '#9fc4e8', 'center');
        this.text(g.label, gx, gy + gr + 12, 11, '#ffe9bd', 'center');
      });
    }

    // --- footer hints (hidden in cockpit view: the dashboard covers them) ---
    if (state.camera !== 'cockpit') {
      this.text('W/S pitch · A/D bank · ↑/↓ throttle · C camera · R reset · P pause', w - 18, h - 16, 12, 'rgba(232,242,255,0.75)', 'right');
    }
  }
}
