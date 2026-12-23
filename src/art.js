/* 夜市套圈王 — 自绘摊位物品图标（纯 Canvas 矢量，不依赖 emoji 字体） */
(function (root) {
  'use strict';

  const OL = '#2a1730';
  const TAU = Math.PI * 2;

  function circle(ctx, x, y, r, fill, stroke) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke !== false) { ctx.strokeStyle = OL; ctx.lineWidth = 0.075; ctx.stroke(); }
  }
  function ellipse(ctx, x, y, rx, ry, fill, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.strokeStyle = OL; ctx.lineWidth = 0.075; ctx.stroke();
  }
  function rrect(ctx, x, y, w, h, r, fill) {
    ctx.beginPath();
    const rad = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.strokeStyle = OL; ctx.lineWidth = 0.075; ctx.stroke();
  }
  function poly(ctx, pts, fill, close) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    if (close !== false) ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.strokeStyle = OL; ctx.lineWidth = 0.075; ctx.stroke();
  }
  function line(ctx, x1, y1, x2, y2, color, w, cap) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = cap || 'round';
    ctx.stroke();
  }
  function clipPoly(ctx, pts, fn) {
    ctx.save();
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.clip();
    fn();
    ctx.restore();
  }
  function eye(ctx, x, y, r) {
    circle(ctx, x, y, r || 0.085, '#2a1730', false);
    circle(ctx, x - (r || 0.085) * 0.3, y - (r || 0.085) * 0.35, (r || 0.085) * 0.36, '#ffffff', false);
  }
  function smile(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = OL;
    ctx.lineWidth = 0.075;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  function highlight(ctx, x, y, rx, ry, rot, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 0.45 : alpha;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }

  const ART = {};

  // ── 小吃饮品 ────────────────────────────────────────────────
  ART.milktea = function (ctx) {
    line(ctx, 0.2, -0.35, 0.46, -1.0, '#ff7aa8', 0.14);
    poly(ctx, [[-0.56, -0.38], [0.56, -0.38], [0.4, 0.9], [-0.4, 0.9]], '#f3c98e');
    clipPoly(ctx, [[-0.56, -0.38], [0.56, -0.38], [0.4, 0.9], [-0.4, 0.9]], () => {
      ctx.fillStyle = '#cd9260';
      ctx.fillRect(-0.6, 0.12, 1.2, 0.9);
      circle(ctx, -0.2, 0.62, 0.1, '#3a2320', false);
      circle(ctx, 0.02, 0.76, 0.1, '#3a2320', false);
      circle(ctx, 0.22, 0.58, 0.1, '#3a2320', false);
      circle(ctx, 0.0, 0.5, 0.09, '#4a2c27', false);
      highlight(ctx, -0.28, 0.2, 0.06, 0.2, 0.08, 0.25);
    });
    poly(ctx, [[-0.56, -0.38], [0.56, -0.38], [0.4, 0.9], [-0.4, 0.9]], null);
    ellipse(ctx, 0, -0.4, 0.62, 0.16, '#fff4e0');
    circle(ctx, 0, 0.06, 0.17, '#ff8fb8', false);
    highlight(ctx, -0.05, 0.0, 0.05, 0.06, 0, 0.8);
  };

  ART.cola = function (ctx) {
    line(ctx, 0.12, -0.4, 0.34, -1.0, '#ffffff', 0.14);
    line(ctx, 0.18, -0.62, 0.3, -0.82, '#ef4f4f', 0.14);
    poly(ctx, [[-0.56, -0.36], [0.56, -0.36], [0.4, 0.9], [-0.4, 0.9]], '#e5484d');
    clipPoly(ctx, [[-0.56, -0.36], [0.56, -0.36], [0.4, 0.9], [-0.4, 0.9]], () => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-0.7, 0.05);
      ctx.quadraticCurveTo(0, 0.32, 0.7, 0.05);
      ctx.lineTo(0.7, 0.28);
      ctx.quadraticCurveTo(0, 0.55, -0.7, 0.28);
      ctx.closePath();
      ctx.fill();
      circle(ctx, -0.14, -0.12, 0.08, '#ffffff', false);
      circle(ctx, 0.16, 0.02, 0.06, '#ffd0d0', false);
      highlight(ctx, -0.3, 0.3, 0.05, 0.22, 0.06, 0.3);
    });
    poly(ctx, [[-0.56, -0.36], [0.56, -0.36], [0.4, 0.9], [-0.4, 0.9]], null);
    ellipse(ctx, 0, -0.38, 0.6, 0.15, '#ffffff');
  };

  ART.lemontea = function (ctx) {
    line(ctx, -0.18, -0.4, -0.36, -0.98, '#62c97a', 0.13);
    poly(ctx, [[-0.54, -0.36], [0.54, -0.36], [0.4, 0.9], [-0.4, 0.9]], '#f7e6a1');
    clipPoly(ctx, [[-0.54, -0.36], [0.54, -0.36], [0.4, 0.9], [-0.4, 0.9]], () => {
      ctx.fillStyle = '#f2cf62';
      ctx.fillRect(-0.6, 0.05, 1.2, 0.9);
      highlight(ctx, -0.26, 0.3, 0.06, 0.22, 0.06, 0.35);
    });
    poly(ctx, [[-0.54, -0.36], [0.54, -0.36], [0.4, 0.9], [-0.4, 0.9]], null);
    ellipse(ctx, 0, -0.36, 0.58, 0.14, '#fffbe8');
    // 柠檬片
    circle(ctx, 0.36, -0.56, 0.33, '#ffe14d');
    circle(ctx, 0.36, -0.56, 0.25, '#fff6b8', false);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 4;
      line(ctx, 0.36 - Math.cos(a) * 0.22, -0.56 - Math.sin(a) * 0.22, 0.36 + Math.cos(a) * 0.22, -0.56 + Math.sin(a) * 0.22, '#f4c92e', 0.04);
    }
    circle(ctx, 0.36, -0.56, 0.33, null);
  };

  ART.skewer = function (ctx) {
    line(ctx, -0.68, 0.95, 0.5, -0.92, '#8a5a34', 0.1);
    const chunks = [[-0.34, 0.5, '#d2703a'], [0.0, 0.02, '#e0874a'], [0.34, -0.46, '#c9652f']];
    chunks.forEach(([cx, cy]) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.68);
      rrect(ctx, -0.13, -0.34, 0.26, 0.68, 0.12, cy > 0.3 ? '#d2703a' : cy < -0.3 ? '#c9652f' : '#e0874a');
      line(ctx, -0.14, -0.14, 0.14, -0.1, '#7a3a1c', 0.05);
      line(ctx, -0.14, 0.06, 0.14, 0.1, '#7a3a1c', 0.05);
      highlight(ctx, -0.04, -0.2, 0.04, 0.1, 0, 0.28);
      ctx.restore();
    });
    // 青椒
    circle(ctx, -0.14, 0.28, 0.15, '#63c768');
    circle(ctx, 0.13, -0.2, 0.14, '#63c768');
  };

  ART.tanghulu = function (ctx) {
    line(ctx, 0, 0.98, 0, -0.95, '#9a6a3c', 0.1);
    [0.56, 0.02, -0.52].forEach((cy, idx) => {
      circle(ctx, 0, cy, 0.35, idx === 1 ? '#e23b45' : '#d92f3c');
      circle(ctx, 0, cy, 0.35, null);
      highlight(ctx, -0.12, cy - 0.13, 0.09, 0.12, -0.5, 0.75);
      ctx.beginPath();
      ctx.arc(0, cy, 0.25, 0.15 * Math.PI, 0.45 * Math.PI);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 0.05;
      ctx.stroke();
    });
    // 糖壳反光
    line(ctx, -0.2, -0.7, -0.05, -0.76, '#ffb3b8', 0.05);
  };

  ART.icecream = function (ctx) {
    poly(ctx, [[-0.46, 0.1], [0.46, 0.1], [0, 0.98]], '#e2a75c');
    line(ctx, -0.26, 0.3, 0.2, 0.52, '#b87b35', 0.055);
    line(ctx, -0.1, 0.55, 0.26, 0.24, '#b87b35', 0.055);
    line(ctx, -0.28, 0.62, 0.08, 0.82, '#b87b35', 0.055);
    circle(ctx, 0, -0.1, 0.46, '#ffa8c8');
    circle(ctx, 0.1, -0.52, 0.38, '#fff1cf');
    circle(ctx, 0.12, -0.52, 0.38, null);
    highlight(ctx, -0.02, -0.6, 0.1, 0.14, -0.4, 0.6);
    circle(ctx, 0.16, -0.9, 0.14, '#e03843');
    highlight(ctx, 0.11, -0.95, 0.04, 0.05, 0, 0.7);
  };

  ART.lollipop = function (ctx) {
    line(ctx, 0.24, 0.98, 0.02, 0.12, '#fff6e0', 0.13);
    circle(ctx, 0, -0.28, 0.62, '#ff6fa5');
    ctx.beginPath();
    ctx.strokeStyle = '#ffe3ef';
    ctx.lineWidth = 0.1;
    ctx.lineCap = 'round';
    ctx.arc(0, -0.28, 0.38, 0.2, 4.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -0.28, 0.16, 1.2, 5.2);
    ctx.stroke();
    highlight(ctx, -0.24, -0.56, 0.12, 0.16, -0.6, 0.65);
    circle(ctx, 0, -0.28, 0.62, null);
  };

  ART.watermelon = function (ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, -0.05, 0.92, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#2f9e62';
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 0.075;
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(0, -0.05, 0.79, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#f4f7e8';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -0.05, 0.68, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#ff5d6c';
    ctx.fill();
    [[-0.33, 0.2], [-0.08, 0.38], [0.2, 0.26], [0.38, 0.12], [0.02, 0.14], [-0.2, 0.04]].forEach(([x, y]) => {
      ellipse(ctx, x, y, 0.055, 0.085, '#3a1f28', x * 0.5);
    });
    highlight(ctx, -0.4, 0.08, 0.12, 0.05, 0.4, 0.35);
    line(ctx, -0.9, -0.05, 0.9, -0.05, OL, 0.075);
  };

  ART.strawberry = function (ctx) {
    ctx.beginPath();
    ctx.moveTo(-0.62, -0.24);
    ctx.bezierCurveTo(-0.72, 0.24, -0.36, 0.66, 0, 0.94);
    ctx.bezierCurveTo(0.36, 0.66, 0.72, 0.24, 0.62, -0.24);
    ctx.bezierCurveTo(0.4, -0.52, 0.16, -0.46, 0, -0.4);
    ctx.bezierCurveTo(-0.16, -0.46, -0.4, -0.52, -0.62, -0.24);
    ctx.closePath();
    ctx.fillStyle = '#f43f5e';
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 0.075;
    ctx.stroke();
    [[-0.32, 0.08], [0.02, 0.16], [0.34, 0.06], [-0.14, 0.42], [0.18, 0.44], [0.0, 0.7]].forEach(([x, y]) => {
      ellipse(ctx, x, y, 0.04, 0.065, '#ffe37a');
    });
    highlight(ctx, -0.32, -0.12, 0.1, 0.16, 0.3, 0.4);
    // 叶子
    for (let k = -2; k <= 2; k++) {
      ctx.save();
      ctx.translate(0, -0.4);
      ctx.rotate(k * 0.55);
      ellipse(ctx, 0, -0.16, 0.15, 0.26, '#3fbf5e');
      ctx.restore();
    }
    circle(ctx, 0, -0.42, 0.09, '#2f9e4a');
  };

  ART.popcorn = function (ctx) {
    poly(ctx, [[-0.52, 0.02], [0.52, 0.02], [0.4, 0.88], [-0.4, 0.88]], '#fff4e2');
    clipPoly(ctx, [[-0.52, 0.02], [0.52, 0.02], [0.4, 0.88], [-0.4, 0.88]], () => {
      ctx.fillStyle = '#ef4f5e';
      ctx.fillRect(-0.2, 0, 0.16, 1);
      ctx.fillRect(0.18, 0, 0.16, 1);
      ctx.fillRect(-0.46, 0, 0.12, 1);
      ctx.fillRect(0.4, 0, 0.12, 1);
    });
    poly(ctx, [[-0.52, 0.02], [0.52, 0.02], [0.4, 0.88], [-0.4, 0.88]], null);
    [[-0.36, -0.18, 0.26, '#fff3d4'], [-0.06, -0.34, 0.28, '#ffe9b8'], [0.28, -0.2, 0.26, '#fff3d4'], [0.1, -0.06, 0.24, '#ffdf8f'], [-0.24, 0.02, 0.2, '#ffdf8f']].forEach(([x, y, r, c]) => {
      // 用圆形和微小凹口模拟爆米花
      circle(ctx, x, y, r, c);
      ctx.beginPath();
      ctx.arc(x - r * 0.2, y - r * 0.15, r * 0.35, 0, TAU);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 0.04;
      ctx.stroke();
    });
    highlight(ctx, -0.3, 0.4, 0.04, 0.22, 0, 0.4);
  };

  ART.donut = function (ctx) {
    ctx.beginPath();
    ctx.arc(0, 0, 0.54, 0, TAU);
    ctx.strokeStyle = OL;
    ctx.lineWidth = 0.56;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 0.54, 0, TAU);
    ctx.strokeStyle = '#e9a05a';
    ctx.lineWidth = 0.42;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 0.54, 0.1, Math.PI * 1.85);
    ctx.strokeStyle = '#ff8fb8';
    ctx.lineWidth = 0.34;
    ctx.stroke();
    const sprinkles = [[0.54, 0.1, '#fff6d6'], [0.3, 0.45, '#5eead4'], [-0.08, 0.56, '#ffd166'], [-0.45, 0.3, '#ffffff'], [-0.56, -0.08, '#7aa2ff'], [-0.34, -0.44, '#ffd166'], [0.05, -0.56, '#ffffff'], [0.42, -0.38, '#ff5d73']];
    sprinkles.forEach(([a, b, c]) => {
      const ang = Math.atan2(b, a);
      const cx = Math.cos(ang) * 0.54, cy = Math.sin(ang) * 0.54;
      line(ctx, cx - 0.08, cy - 0.04, cx + 0.08, cy + 0.04, c, 0.065);
    });
    highlight(ctx, -0.14, -0.14, 0.12, 0.08, -0.6, 0);
  };

  ART.cupcake = function (ctx) {
    poly(ctx, [[-0.54, 0.12], [0.54, 0.12], [0.4, 0.9], [-0.4, 0.9]], '#f5a04b');
    [-0.26, -0.02, 0.22].forEach((x) => line(ctx, x, 0.18, x * 0.78, 0.86, '#d17d2c', 0.06));
    circle(ctx, -0.32, -0.06, 0.36, '#ffd9e8');
    circle(ctx, 0.32, -0.06, 0.36, '#ffd9e8');
    circle(ctx, 0, -0.36, 0.4, '#ffe6f0');
    circle(ctx, 0, -0.34, 0.4, null);
    circle(ctx, -0.32, -0.06, 0.36, null);
    circle(ctx, 0.32, -0.06, 0.36, null);
    ctx.save();
    ctx.translate(0.02, -0.7);
    ctx.rotate(0.28);
    rrect(ctx, -0.07, 0, 0.14, 0.3, 0.06, '#5a3a2a');
    ctx.restore();
    circle(ctx, 0, -0.84, 0.15, '#e03843');
    highlight(ctx, 0.05, -0.9, 0.045, 0.055, 0, 0.7);
  };

  // ── 玩偶玩具 ────────────────────────────────────────────────
  ART.chick = function (ctx) {
    poly(ctx, [[-0.24, 0.68], [-0.3, 0.94], [-0.06, 0.76]], '#ff9a2e');
    poly(ctx, [[0.24, 0.68], [0.3, 0.94], [0.06, 0.76]], '#ff9a2e');
    ellipse(ctx, 0, 0.12, 0.68, 0.66, '#ffd447');
    ellipse(ctx, -0.28, 0.28, 0.3, 0.22, '#f7bc1f');
    ctx.beginPath();
    ctx.arc(0.02, -0.18, 0.16, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.strokeStyle = '#f0a91e';
    ctx.lineWidth = 0.09;
    ctx.lineCap = 'round';
    ctx.stroke();
    eye(ctx, -0.2, -0.1, 0.085);
    eye(ctx, 0.24, -0.1, 0.085);
    poly(ctx, [[-0.1, 0.06], [0.1, 0.06], [0, 0.24]], '#ff8a2a');
    circle(ctx, -0.36, 0.16, 0.09, '#ff9fb0', false);
    circle(ctx, 0.4, 0.16, 0.09, '#ff9fb0', false);
    highlight(ctx, -0.26, -0.34, 0.08, 0.1, 0.5, 0.5);
  };

  ART.duck = function (ctx) {
    ellipse(ctx, 0.06, 0.3, 0.7, 0.5, '#ffd84a');
    ellipse(ctx, 0.22, 0.32, 0.34, 0.24, '#f4c21b');
    circle(ctx, -0.26, -0.3, 0.42, '#ffe066');
    ellipse(ctx, -0.68, -0.22, 0.28, 0.14, '#ff8c2e');
    eye(ctx, -0.34, -0.42, 0.09);
    highlight(ctx, -0.42, -0.54, 0.07, 0.09, 0.6, 0.6);
    ellipse(ctx, 0.3, 0.52, 0.3, 0.12, '#f4c21b');
  };

  ART.frog = function (ctx) {
    circle(ctx, -0.42, -0.42, 0.32, '#6fd35c');
    circle(ctx, 0.42, -0.42, 0.32, '#6fd35c');
    circle(ctx, -0.42, -0.44, 0.23, '#ffffff');
    circle(ctx, 0.44, -0.44, 0.23, '#ffffff');
    circle(ctx, -0.4, -0.42, 0.12, '#2a1730', false);
    circle(ctx, 0.46, -0.42, 0.12, '#2a1730', false);
    ellipse(ctx, 0, 0.12, 0.8, 0.62, '#6fd35c');
    ellipse(ctx, 0, 0.42, 0.46, 0.24, '#c8f5a6');
    smile(ctx, 0, 0.16, 0.36);
    circle(ctx, -0.02, 0.06, 0.045, '#2a1730', false);
    circle(ctx, 0.18, 0.06, 0.045, '#2a1730', false);
    circle(ctx, -0.54, 0.26, 0.11, '#ff9fb0', false);
    circle(ctx, 0.56, 0.26, 0.11, '#ff9fb0', false);
    highlight(ctx, -0.3, -0.1, 0.12, 0.08, -0.6, 0.35);
  };

  ART.bunny = function (ctx) {
    ctx.save();
    ctx.translate(-0.28, -0.66); ctx.rotate(-0.14);
    ellipse(ctx, 0, 0, 0.17, 0.46, '#fff3e8');
    ellipse(ctx, 0, 0.02, 0.08, 0.32, '#ffc2d4'); ctx.restore();
    ctx.save();
    ctx.translate(0.28, -0.66); ctx.rotate(0.14);
    ellipse(ctx, 0, 0, 0.17, 0.46, '#fff3e8');
    ellipse(ctx, 0, 0.02, 0.08, 0.32, '#ffc2d4'); ctx.restore();
    circle(ctx, 0, 0.14, 0.64, '#fff3e8');
    eye(ctx, -0.24, -0.02, 0.085);
    eye(ctx, 0.24, -0.02, 0.085);
    ellipse(ctx, 0, 0.14, 0.09, 0.065, '#ff8fb8');
    ctx.beginPath();
    ctx.moveTo(0, 0.2); ctx.lineTo(0, 0.3);
    ctx.moveTo(0, 0.3); ctx.quadraticCurveTo(-0.1, 0.38, -0.16, 0.3);
    ctx.moveTo(0, 0.3); ctx.quadraticCurveTo(0.1, 0.38, 0.16, 0.3);
    ctx.strokeStyle = OL; ctx.lineWidth = 0.065; ctx.lineCap = 'round'; ctx.stroke();
    circle(ctx, -0.42, 0.2, 0.1, '#ffc2d4', false);
    circle(ctx, 0.42, 0.2, 0.1, '#ffc2d4', false);
    highlight(ctx, -0.24, -0.24, 0.1, 0.13, 0.5, 0.4);
  };

  ART.bear = function (ctx) {
    circle(ctx, -0.48, -0.46, 0.26, '#b97a4a');
    circle(ctx, 0.48, -0.46, 0.26, '#b97a4a');
    circle(ctx, -0.48, -0.46, 0.14, '#e9bd93', false);
    circle(ctx, 0.48, -0.46, 0.14, '#e9bd93', false);
    circle(ctx, 0, 0.1, 0.68, '#c98a55');
    ellipse(ctx, 0, 0.32, 0.36, 0.28, '#f3d8b8');
    ellipse(ctx, 0, 0.18, 0.14, 0.1, '#3a2320');
    eye(ctx, -0.26, -0.06, 0.08);
    eye(ctx, 0.26, -0.06, 0.08);
    ctx.beginPath();
    ctx.moveTo(0, 0.26); ctx.lineTo(0, 0.35);
    ctx.moveTo(0, 0.35); ctx.quadraticCurveTo(-0.08, 0.44, -0.16, 0.36);
    ctx.moveTo(0, 0.35); ctx.quadraticCurveTo(0.08, 0.44, 0.16, 0.36);
    ctx.strokeStyle = OL; ctx.lineWidth = 0.065; ctx.lineCap = 'round'; ctx.stroke();
    highlight(ctx, -0.26, -0.26, 0.1, 0.14, 0.5, 0.35);
  };

  ART.panda = function (ctx) {
    circle(ctx, -0.5, -0.5, 0.27, '#2c2430');
    circle(ctx, 0.5, -0.5, 0.27, '#2c2430');
    circle(ctx, 0, 0.08, 0.7, '#fff6ee');
    ctx.save(); ctx.translate(-0.28, -0.08); ctx.rotate(-0.5);
    ellipse(ctx, 0, 0, 0.2, 0.28, '#2c2430'); ctx.restore();
    ctx.save(); ctx.translate(0.28, -0.08); ctx.rotate(0.5);
    ellipse(ctx, 0, 0, 0.2, 0.28, '#2c2430'); ctx.restore();
    circle(ctx, -0.27, -0.1, 0.075, '#ffffff', false);
    circle(ctx, 0.27, -0.1, 0.075, '#ffffff', false);
    circle(ctx, -0.27, -0.1, 0.045, '#2a1730', false);
    circle(ctx, 0.27, -0.1, 0.045, '#2a1730', false);
    ellipse(ctx, 0, 0.24, 0.13, 0.09, '#2c2430');
    ctx.beginPath();
    ctx.moveTo(0, 0.32); ctx.lineTo(0, 0.4);
    ctx.moveTo(0, 0.4); ctx.quadraticCurveTo(-0.1, 0.48, -0.16, 0.4);
    ctx.moveTo(0, 0.4); ctx.quadraticCurveTo(0.1, 0.48, 0.16, 0.4);
    ctx.strokeStyle = OL; ctx.lineWidth = 0.06; ctx.lineCap = 'round'; ctx.stroke();
    circle(ctx, -0.46, 0.28, 0.1, '#ffb3c8', false);
    circle(ctx, 0.46, 0.28, 0.1, '#ffb3c8', false);
    highlight(ctx, 0.2, -0.44, 0.12, 0.08, 0.4, 0.4);
  };

  ART.balloon = function (ctx) {
    ellipse(ctx, 0, -0.18, 0.58, 0.7, '#ff5d73');
    ellipse(ctx, -0.2, -0.46, 0.12, 0.2, '#ffffff', -0.4);
    // 高光（半透明椭圆，不带描边）
    ctx.save(); ctx.globalAlpha = 0.45;
    ctx.beginPath(); ctx.ellipse(-0.2, -0.46, 0.1, 0.18, -0.4, 0, TAU);
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore();
    poly(ctx, [[-0.1, 0.48], [0.1, 0.48], [0, 0.62]], '#ff5d73');
    ctx.beginPath();
    ctx.moveTo(0, 0.62);
    ctx.bezierCurveTo(-0.22, 0.74, 0.22, 0.84, 0, 0.98);
    ctx.strokeStyle = '#ffe3b0';
    ctx.lineWidth = 0.07;
    ctx.lineCap = 'round';
    ctx.stroke();
    circle(ctx, 0, -0.18, 0.58, null);
  };

  ART.soccer = function (ctx) {
    circle(ctx, 0, 0, 0.8, '#ffffff');
    // 中央五边形
    const pent = [];
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k * TAU) / 5;
      pent.push([Math.cos(a) * 0.3, Math.sin(a) * 0.3]);
    }
    poly(ctx, pent, '#2f2a3a');
    // 外圈黑色块
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k * TAU) / 5 + TAU / 10;
      const cx = Math.cos(a) * 0.66, cy = Math.sin(a) * 0.66;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a + Math.PI / 2);
      poly(ctx, [[-0.18, -0.1], [0.18, -0.1], [0.13, 0.16], [-0.13, 0.16]], '#2f2a3a');
      ctx.restore();
      const a2 = -Math.PI / 2 + (k * TAU) / 5;
      line(ctx, Math.cos(a2) * 0.3, Math.sin(a2) * 0.3, Math.cos(a2) * 0.55, Math.sin(a2) * 0.55, '#2f2a3a', 0.055);
    }
    highlight(ctx, -0.3, -0.34, 0.16, 0.1, -0.6, 0.8);
  };

  ART.goldfish = function (ctx) {
    poly(ctx, [[-0.42, 0], [-0.86, -0.42], [-0.7, 0], [-0.86, 0.42]], '#ff6b2c');
    poly(ctx, [[-0.2, -0.34], [0.04, -0.6], [0.16, -0.32]], '#ff8a3d');
    ellipse(ctx, 0.1, 0, 0.58, 0.42, '#ff8a3d');
    ellipse(ctx, 0.02, 0.12, 0.36, 0.2, '#ffd0a1');
    eye(ctx, 0.36, -0.12, 0.12);
    ctx.beginPath();
    ctx.moveTo(0.58, 0.1);
    ctx.quadraticCurveTo(0.7, 0.14, 0.66, 0.04);
    ctx.strokeStyle = OL; ctx.lineWidth = 0.065; ctx.stroke();
    circle(ctx, -0.16, 0.04, 0.12, '#ffd166', false);
    circle(ctx, -0.34, -0.34, 0.07, '#ffffff', false);
    circle(ctx, -0.52, -0.5, 0.045, '#bfefff', false);
    highlight(ctx, 0.14, -0.22, 0.14, 0.08, -0.3, 0.35);
  };

  ART.robot = function (ctx) {
    line(ctx, 0, -0.66, 0, -0.92, '#8a95b8', 0.08);
    circle(ctx, 0, -0.96, 0.13, '#ff5d73');
    rrect(ctx, -0.62, -0.66, 1.24, 0.94, 0.24, '#9fb8e8');
    rrect(ctx, -0.36, -0.36, 0.28, 0.22, 0.07, '#48e0ff');
    rrect(ctx, 0.08, -0.36, 0.28, 0.22, 0.07, '#48e0ff');
    circle(ctx, -0.28, -0.28, 0.045, '#ffffff', false);
    circle(ctx, 0.16, -0.28, 0.045, '#ffffff', false);
    rrect(ctx, -0.26, -0.02, 0.52, 0.16, 0.06, '#5b6ea8');
    [-0.14, 0, 0.14].forEach((x) => line(ctx, x, 0.02, x, 0.1, '#9fb8e8', 0.035));
    circle(ctx, -0.7, -0.16, 0.13, '#ffd166');
    circle(ctx, 0.7, -0.16, 0.13, '#ffd166');
    rrect(ctx, -0.46, 0.38, 0.92, 0.48, 0.18, '#7d96cf');
    circle(ctx, 0, 0.6, 0.13, '#ffd166', false);
    circle(ctx, -0.62, 0.06, 0.09, '#ff5d73', false);
    circle(ctx, 0.62, 0.06, 0.09, '#5eead4', false);
    highlight(ctx, -0.3, -0.56, 0.2, 0.06, 0, 0.4);
  };

  ART.toycar = function (ctx) {
    rrect(ctx, -0.42, -0.46, 0.84, 0.54, 0.18, '#ef4f4f');
    rrect(ctx, -0.34, -0.38, 0.3, 0.32, 0.07, '#9fe3ff');
    rrect(ctx, 0.02, -0.38, 0.3, 0.32, 0.07, '#9fe3ff');
    rrect(ctx, -0.8, 0.04, 1.6, 0.5, 0.2, '#ef4f4f');
    circle(ctx, 0.7, 0.22, 0.09, '#ffe066', false);
    line(ctx, -0.5, 0.2, 0.1, 0.2, '#ffd0d0', 0.06);
    circle(ctx, -0.46, 0.5, 0.23, '#3a3446');
    circle(ctx, 0.46, 0.5, 0.23, '#3a3446');
    circle(ctx, -0.46, 0.5, 0.11, '#b9b3c6', false);
    circle(ctx, 0.46, 0.5, 0.11, '#b9b3c6', false);
    highlight(ctx, -0.3, -0.06, 0.16, 0.05, 0, 0.4);
  };

  // ── 后排大奖 ────────────────────────────────────────────────
  ART.dragon = function (ctx) {
    // 身体（描边 + 绿色粗线）
    ctx.beginPath();
    ctx.moveTo(-0.78, 0.5);
    ctx.bezierCurveTo(-0.5, 0.9, -0.2, 0.2, 0.05, 0.55);
    ctx.bezierCurveTo(0.25, 0.82, 0.5, 0.5, 0.56, 0.16);
    ctx.strokeStyle = OL; ctx.lineWidth = 0.5; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = '#4fbf6b'; ctx.lineWidth = 0.36; ctx.stroke();
    // 背刺
    [[-0.56, 0.6], [-0.34, 0.62], [-0.1, 0.52], [0.12, 0.6], [0.34, 0.52]].forEach(([x, y]) => {
      poly(ctx, [[x - 0.1, y + 0.06], [x, y - 0.2], [x + 0.1, y + 0.1]], '#ffb347');
    });
    // 头
    ellipse(ctx, 0.34, -0.36, 0.42, 0.36, '#4fbf6b');
    ellipse(ctx, 0.72, -0.24, 0.26, 0.2, '#7ada8c');
    poly(ctx, [[0.16, -0.62], [0.04, -0.95], [0.34, -0.72]], '#ffd166');
    poly(ctx, [[0.48, -0.64], [0.6, -0.96], [0.68, -0.62]], '#ffd166');
    eye(ctx, 0.44, -0.44, 0.1);
    circle(ctx, 0.82, -0.22, 0.045, '#2a1730', false);
    // 胡须
    ctx.beginPath();
    ctx.moveTo(0.9, -0.14); ctx.quadraticCurveTo(1.02, -0.28, 1.06, -0.44);
    ctx.moveTo(0.86, -0.06); ctx.quadraticCurveTo(1.0, 0.0, 1.08, -0.08);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 0.055; ctx.lineCap = 'round'; ctx.stroke();
    // 肚皮纹
    ctx.beginPath();
    ctx.moveTo(-0.4, 0.5);
    ctx.quadraticCurveTo(-0.1, 0.74, 0.2, 0.5);
    ctx.strokeStyle = '#fff1b8'; ctx.lineWidth = 0.07; ctx.stroke();
    highlight(ctx, 0.24, -0.5, 0.12, 0.07, 0, 0.35);
  };

  ART.unicorn = function (ctx) {
    // 鬃毛
    [['#ff8fc7', -0.5, 0.06, 0.24], ['#7fd8ff', -0.56, -0.24, 0.23], ['#b79cff', -0.46, -0.52, 0.22], ['#ffd166', -0.24, -0.7, 0.2]].forEach(([c, x, y, r]) => {
      circle(ctx, x, y, r, c);
    });
    // 角
    poly(ctx, [[0.02, -0.5], [0.32, -0.98], [0.36, -0.46]], '#ffd166');
    line(ctx, 0.12, -0.64, 0.28, -0.6, '#e8a93a', 0.05);
    line(ctx, 0.18, -0.78, 0.32, -0.74, '#e8a93a', 0.05);
    // 耳朵
    poly(ctx, [[-0.36, -0.44], [-0.48, -0.78], [-0.2, -0.56]], '#fff0f6');
    circle(ctx, -0.06, 0.06, 0.58, '#fff0f6');
    ellipse(ctx, 0.38, 0.3, 0.36, 0.28, '#ffe0ee');
    eye(ctx, 0.02, -0.02, 0.095);
    ctx.beginPath();
    ctx.arc(0.02, 0.05, 0.14, 0.1 * Math.PI, 0.35 * Math.PI);
    ctx.strokeStyle = OL; ctx.lineWidth = 0.05; ctx.stroke();
    circle(ctx, 0.56, 0.22, 0.035, '#c98aa8', false);
    circle(ctx, 0.18, 0.3, 0.1, '#ffb3c8', false);
    smile(ctx, 0.36, 0.34, 0.14);
    highlight(ctx, -0.2, -0.18, 0.12, 0.15, 0.5, 0.5);
  };

  ART.diamond = function (ctx) {
    poly(ctx, [[-0.56, -0.42], [0.56, -0.42], [0.84, -0.1], [0, 0.88], [-0.84, -0.1]], '#7fe8ff');
    poly(ctx, [[-0.56, -0.42], [0.56, -0.42], [0.68, -0.14], [-0.68, -0.14]], '#d6faff');
    poly(ctx, [[-0.68, -0.14], [0.68, -0.14], [0, 0.88]], '#57d2f2', false);
    ctx.beginPath();
    ctx.moveTo(-0.68, -0.14); ctx.lineTo(0, 0.88); ctx.lineTo(0.68, -0.14);
    ctx.moveTo(-0.28, -0.42); ctx.lineTo(-0.3, -0.14); ctx.lineTo(0, 0.88);
    ctx.moveTo(0.28, -0.42); ctx.lineTo(0.3, -0.14); ctx.lineTo(0, 0.88);
    ctx.moveTo(-0.3, -0.14); ctx.lineTo(0.3, -0.14);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 0.05; ctx.stroke();
    // 闪光
    const spark = (x, y, s) => {
      line(ctx, x - s, y, x + s, y, '#ffffff', 0.065);
      line(ctx, x, y - s, x, y + s, '#ffffff', 0.065);
    };
    spark(-0.52, -0.34, 0.13);
    spark(0.56, 0.12, 0.1);
    spark(0.34, -0.56, 0.08);
  };

  ART.trophy = function (ctx) {
    // 把手
    ctx.beginPath(); ctx.arc(-0.48, -0.32, 0.24, Math.PI * 0.55, Math.PI * 1.45);
    ctx.strokeStyle = OL; ctx.lineWidth = 0.2; ctx.stroke();
    ctx.strokeStyle = '#ffcc3d'; ctx.lineWidth = 0.1; ctx.stroke();
    ctx.beginPath(); ctx.arc(0.48, -0.32, 0.24, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.strokeStyle = OL; ctx.lineWidth = 0.2; ctx.stroke();
    ctx.strokeStyle = '#ffcc3d'; ctx.lineWidth = 0.1; ctx.stroke();
    // 杯身
    ctx.beginPath();
    ctx.moveTo(-0.54, -0.74);
    ctx.lineTo(0.54, -0.74);
    ctx.bezierCurveTo(0.54, -0.1, 0.3, 0.12, 0, 0.14);
    ctx.bezierCurveTo(-0.3, 0.12, -0.54, -0.1, -0.54, -0.74);
    ctx.closePath();
    ctx.fillStyle = '#ffcc3d'; ctx.fill();
    ctx.strokeStyle = OL; ctx.lineWidth = 0.075; ctx.stroke();
    rrect(ctx, -0.6, -0.86, 1.2, 0.18, 0.08, '#ffe27a');
    // 五角星
    const star = [];
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 0.09 : 0.2;
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      star.push([Math.cos(a) * r, -0.32 + Math.sin(a) * r]);
    }
    poly(ctx, star, '#fff6d6', true);
    // 杯柱与底座
    rrect(ctx, -0.09, 0.12, 0.18, 0.3, 0.05, '#f5b81e');
    poly(ctx, [[-0.42, 0.42], [0.42, 0.42], [0.34, 0.62], [-0.34, 0.62]], '#7a4a2c');
    rrect(ctx, -0.44, 0.6, 0.88, 0.24, 0.07, '#5e3620');
    rrect(ctx, -0.16, 0.66, 0.32, 0.12, 0.03, '#ffd166');
    highlight(ctx, -0.3, -0.5, 0.08, 0.2, 0.2, 0.4);
  };

  ART.console = function (ctx) {
    // 手柄
    circle(ctx, -0.46, 0.34, 0.36, '#e8e6ff');
    circle(ctx, 0.46, 0.34, 0.36, '#e8e6ff');
    rrect(ctx, -0.66, -0.44, 1.32, 0.82, 0.3, '#efeaff');
    circle(ctx, -0.46, 0.34, 0.36, null);
    circle(ctx, 0.46, 0.34, 0.36, null);
    rrect(ctx, -0.66, -0.44, 1.32, 0.82, 0.3, null);
    // 十字键
    rrect(ctx, -0.44, -0.16, 0.1, 0.32, 0.04, '#454065');
    rrect(ctx, -0.55, -0.05, 0.32, 0.1, 0.04, '#454065');
    // 按钮
    circle(ctx, 0.32, -0.16, 0.085, '#ff5d73', false);
    circle(ctx, 0.5, -0.16, 0.085, '#ffd166', false);
    circle(ctx, 0.41, -0.28, 0.085, '#5eead4', false);
    circle(ctx, 0.41, -0.02, 0.085, '#7aa2ff', false);
    // 中间键
    rrect(ctx, -0.09, -0.14, 0.08, 0.14, 0.03, '#9b94c4');
    rrect(ctx, 0.03, -0.14, 0.08, 0.14, 0.03, '#9b94c4');
    highlight(ctx, -0.4, -0.36, 0.18, 0.05, 0, 0.6);
  };

  ART.phone = function (ctx) {
    rrect(ctx, -0.44, -0.82, 0.88, 1.64, 0.16, '#2b2540');
    rrect(ctx, -0.36, -0.68, 0.72, 1.36, 0.08, '#6b5bff');
    ctx.save();
    ctx.beginPath(); ctx.rect(-0.36, -0.68, 0.72, 1.36); ctx.clip();
    circle(ctx, 0.3, -0.4, 0.42, '#ff7fb8', false);
    circle(ctx, -0.34, 0.46, 0.44, '#48d8ff', false);
    ctx.restore();
    ctx.beginPath(); ctx.rect(-0.36, -0.68, 0.72, 1.36); ctx.strokeStyle = OL; ctx.lineWidth = 0.05; ctx.stroke();
    rrect(ctx, -0.16, -0.76, 0.32, 0.1, 0.05, '#1c1830');
    [[-0.12, -0.2], [0.12, 0.04], [-0.06, 0.32]].forEach(([x, y]) => {
      line(ctx, x - 0.07, y, x + 0.07, y, '#ffffff', 0.05);
      line(ctx, x, y - 0.07, x, y + 0.07, '#ffffff', 0.05);
    });
    highlight(ctx, -0.26, -0.5, 0.06, 0.24, 0.18, 0.3);
  };

  ART.redpacket = function (ctx) {
    rrect(ctx, -0.52, -0.78, 1.04, 1.56, 0.14, '#e8323c');
    // 封口
    ctx.beginPath();
    ctx.moveTo(-0.52, -0.78);
    ctx.quadraticCurveTo(-0.5, -0.14, 0, 0.02);
    ctx.quadraticCurveTo(0.5, -0.14, 0.52, -0.78);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 0.075;
    ctx.stroke();
    // 金色圆币
    circle(ctx, 0, 0.26, 0.27, '#ffd166');
    circle(ctx, 0, 0.26, 0.17, '#f5b81e', false);
    ctx.save();
    ctx.translate(0, 0.26); ctx.rotate(Math.PI / 4);
    rrect(ctx, -0.08, -0.08, 0.16, 0.16, 0.02, '#e8a93a');
    ctx.restore();
    // 小星星点缀
    const sp = (x, y, s) => {
      line(ctx, x - s, y, x + s, y, '#ffe9a8', 0.055);
      line(ctx, x, y - s, x, y + s, '#ffe9a8', 0.055);
    };
    sp(-0.32, -0.5, 0.08);
    sp(0.34, -0.42, 0.07);
    sp(0.3, 0.62, 0.06);
    highlight(ctx, -0.38, 0.06, 0.05, 0.3, 0, 0.22);
  };

  ART.crown = function (ctx) {
    poly(ctx, [[-0.72, 0.4], [-0.82, -0.32], [-0.38, 0.02], [0, -0.62], [0.38, 0.02], [0.82, -0.32], [0.72, 0.4]], '#ffd23f');
    rrect(ctx, -0.74, 0.36, 1.48, 0.3, 0.08, '#f5b81e');
    circle(ctx, -0.82, -0.34, 0.13, '#ff5d73');
    circle(ctx, 0, -0.66, 0.14, '#5eead4');
    circle(ctx, 0.82, -0.34, 0.13, '#7aa2ff');
    circle(ctx, -0.4, 0.51, 0.085, '#5eead4', false);
    circle(ctx, 0, 0.51, 0.1, '#ff5d73', false);
    circle(ctx, 0.4, 0.51, 0.085, '#7aa2ff', false);
    highlight(ctx, -0.2, 0.06, 0.14, 0.07, -0.5, 0.4);
  };

  function draw(ctx, id, x, y, size, t) {
    const fn = ART[id];
    if (!fn) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 2, size / 2);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    fn(ctx, t || 0);
    ctx.restore();
  }

  const exported = { draw, ART };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  if (root) root.RING_ART = exported;
})(typeof window !== 'undefined' ? window : null);
