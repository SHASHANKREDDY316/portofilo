(() => {
  const canvas = document.querySelector("#world-canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const world = canvas.closest(".gallery");
  const buttons = [...world.querySelectorAll("[data-stop]")];
  const location = world.querySelector("#world-location");
  const projectLink = world.querySelector("#world-project");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const overview = { id: "overview", name: "Overview", x: 0, z: 0, yaw: .34 };
  const stations = [
    { id: "anavaya", name: "Anavaya", x: 0, z: 5.7, color: "#9db5ff", sides: 6, yaw: .15 },
    { id: "rire", name: "RIRE", x: -5, z: 3, color: "#e9bc7b", sides: 12, yaw: -.15, profile: [[.58, .9], [.76, 1.55], [1, 1.62], [.96, 1.87], [.66, 2.12], [.18, 2.38]] },
    { id: "smartfood", name: "SmartFood", x: 4.7, z: 1.9, color: "#bdc5a9", sides: 5, yaw: -.35 },
    { id: "music", name: "Mood Music", x: -2.7, z: -4.5, color: "#b6c5ce", sides: 3, yaw: .45 },
    { id: "signature", name: "Signature", x: 5.1, z: -5.2, color: "#cfa895", sides: 4, yaw: -.15 }
  ];
  const stops = [overview, ...stations];
  const camera = { x: 0, z: 0, yaw: overview.yaw, pitch: .53, distance: 24 };
  let target = { ...camera };
  let selected = overview;
  let frame = 0;
  let lastTime = 0;
  let width = 0;
  let height = 0;
  let drag = null;
  let hitAreas = [];
  let trails = [];
  let particles = [];
  let routeProgress = 1;
  let routeOrigin = overview;
  let impact = null;
  const tau = Math.PI * 2;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const terrain = (x, z) => -.37 + .28 * Math.sin(x * .48) * Math.cos(z * .44);
  const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

  function project(x, y, z) {
    const dx = x - camera.x;
    const dz = z - camera.z;
    const sin = Math.sin(camera.yaw);
    const cos = Math.cos(camera.yaw);
    const across = dx * cos - dz * sin;
    const forward = dx * sin + dz * cos;
    const pitchSin = Math.sin(camera.pitch);
    const pitchCos = Math.cos(camera.pitch);
    const depth = camera.distance - forward * pitchCos - y * pitchSin;
    if (depth < .6) return null;

    const scale = Math.min(width, height * 1.33) * 1.12 / depth;
    return { x: width / 2 + across * scale, y: height * .52 + (forward * pitchSin - y * pitchCos) * scale, scale, depth };
  }

  function line(points, color, thickness = 1) {
    ctx.beginPath();
    let started = false;
    for (const point of points) {
      if (!point) {
        started = false;
        continue;
      }
      if (started) ctx.lineTo(point.x, point.y);
      else ctx.moveTo(point.x, point.y);
      started = true;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }

  function drawGrid(color) {
    for (let i = -15; i <= 15; i += 1.5) {
      const across = [];
      const forward = [];
      for (let j = -15; j <= 15; j += 1.5) {
        across.push(project(i, terrain(i, j), j));
        forward.push(project(j, terrain(j, i), i));
      }
      line(across, color);
      line(forward, color);
    }
  }

  function drawWorld() {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#0b1436");
    sky.addColorStop(.52, "#203e90");
    sky.addColorStop(1, "#101d47");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 62; i++) {
      const x = ((i * 1957 + 71) % 997) / 997 * width;
      const y = ((i * 157 + 29) % 503) / 503 * height * .58;
      ctx.fillStyle = i % 5 === 0 ? "#e1ca9c80" : "#bba68044";
      ctx.fillRect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
    drawGrid("#8796c248");

    for (const trail of trails) {
      const radius = 65 + 30 * (1 - trail.life);
      const glow = ctx.createRadialGradient(trail.x, trail.y, 0, trail.x, trail.y, radius);
      glow.addColorStop(0, `rgba(112, 144, 255, ${trail.life * .22})`);
      glow.addColorStop(1, "rgba(112, 144, 255, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(trail.x - radius, trail.y - radius, radius * 2, radius * 2);
    }

    if (trails.length) {
      ctx.save();
      ctx.beginPath();
      for (const trail of trails) {
        const radius = 35 * Math.sqrt(trail.life);
        ctx.moveTo(trail.x + radius, trail.y);
        ctx.arc(trail.x, trail.y, radius, 0, tau);
      }
      ctx.clip();
      drawGrid("#acc5ffbf");
      ctx.restore();
    }

    const linked = selected === overview ? stations : [selected];
    for (const station of linked) {
      const route = [];
      const isOverview = selected === overview;
      const origin = isOverview ? overview : routeOrigin;
      const progress = isOverview ? 1 : routeProgress;
      const segments = Math.max(1, Math.ceil(progress * 24));
      for (let step = 0; step <= segments; step++) {
        const t = step / segments * progress;
        const curve = Math.sin(Math.PI * t) * .75;
        const x = origin.x + (station.x - origin.x) * t + curve;
        const z = origin.z + (station.z - origin.z) * t;
        route.push(project(x, terrain(x, z) + .09, z));
      }
      if (isOverview) ctx.setLineDash([4, 6]);
      else line(route, "#7596ff44", 7);
      line(route, isOverview ? station.color + "65" : "#adbeff", isOverview ? 1.25 : 2.3);
      ctx.setLineDash([]);
    }
  }

  function ring(station, radius, elevation, rotation, sides) {
    return Array.from({ length: sides + 1 }, (_, i) => {
      const angle = rotation + i * tau / sides;
      return project(station.x + Math.cos(angle) * radius, elevation, station.z + Math.sin(angle) * radius);
    });
  }

  function drawStation(station, base, time) {
    const active = selected === station;
    const floor = terrain(station.x, station.z);
    const energy = impact?.station === station ? Math.exp(-impact.age * 3) : 0;
    const spin = energy ? (1 - Math.exp(-impact.age * 5)) * tau : 0;
    const phase = reducedMotion.matches ? 0 : time * .00055 + spin;
    const lift = reducedMotion.matches ? 0 : Math.sin(phase * 2 + station.x) * .12 + (energy ? Math.sin(impact.age * 12) * energy * .38 : 0);
    const center = project(station.x, floor + 1.65 + lift, station.z);
    if (!center) return;

    line(ring(station, 1.55, floor + .03, 0, 32), station.color + (active ? "e6" : "70"), 1.5);
    line(ring(station, 1.85, floor + .025, 0, 32), station.color + "42");
    line([base, center], station.color + "55");

    const profile = station.profile ?? [[.98, 1.2], [.85, 2.07]];
    const layers = profile.map(([radius, elevation], index) =>
      ring(station, radius, floor + elevation + lift, phase + (station.profile ? 0 : .23 * index), station.sides));
    const halo = ctx.createRadialGradient(center.x, center.y, 0, center.x, center.y, center.scale * 2.2);
    halo.addColorStop(0, station.color + (active ? "72" : "40"));
    halo.addColorStop(1, station.color + "00");
    ctx.fillStyle = halo;
    ctx.fillRect(center.x - center.scale * 2.2, center.y - center.scale * 2.2, center.scale * 4.4, center.scale * 4.4);

    for (let layer = 1; layer < layers.length; layer++) {
      const upper = layers[layer];
      const lower = layers[layer - 1];
      for (let i = 0; i < station.sides; i++) {
        const face = [upper[i], upper[i + 1], lower[i + 1], lower[i]];
        if (face.some(point => !point)) continue;
        ctx.beginPath();
        ctx.moveTo(face[0].x, face[0].y);
        for (const point of face.slice(1)) ctx.lineTo(point.x, point.y);
        ctx.closePath();
        ctx.fillStyle = station.color + (active ? "38" : "20");
        ctx.fill();
        ctx.strokeStyle = station.color + (layer === 1 ? "ff" : "ad");
        ctx.lineWidth = active ? 1.6 : 1;
        ctx.stroke();
      }
    }

    const label = project(station.x, floor + 3 + lift, station.z);
    if (!label || label.x < 25 || label.x > width - 25 || label.y < 52 || label.y > height - 50) return;
    ctx.font = `600 ${active ? 14 : 12}px system-ui, sans-serif`;
    const labelWidth = ctx.measureText(station.name).width + 18;
    ctx.fillStyle = "#0e1b40ee";
    ctx.fillRect(label.x - labelWidth / 2, label.y - 12, labelWidth, 24);
    ctx.strokeStyle = station.color + (active ? "ff" : "75");
    ctx.strokeRect(label.x - labelWidth / 2, label.y - 12, labelWidth, 24);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f7efde";
    ctx.fillText(station.name, label.x, label.y);
    hitAreas.push({ station, center, label, labelWidth });
  }

  function draw(time) {
    const delta = Math.min((time - lastTime) / 1000, .05);
    lastTime = time;
    const blend = reducedMotion.matches ? 1 : 1 - Math.exp(-delta * 4.8);
    for (const key of Object.keys(camera)) camera[key] += (target[key] - camera[key]) * blend;
    if (!width || !height) return;
    routeProgress = reducedMotion.matches ? 1 : Math.min(1, routeProgress + delta * 1.65);
    if (impact) impact.age += delta;
    drawWorld();

    hitAreas = [];
    const visible = stations.map(station => ({ station, base: project(station.x, terrain(station.x, station.z), station.z) }))
      .filter(item => item.base)
      .sort((a, b) => b.base.depth - a.base.depth);
    for (const { station, base } of visible) drawStation(station, base, time);

    for (const particle of particles) {
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.z += particle.vz * delta;
      particle.vy -= 4 * delta;
      particle.life -= delta * 1.65;
      const fragment = project(particle.x, particle.y, particle.z);
      if (!fragment) continue;
      ctx.globalAlpha = clamp(particle.life, 0, 1);
      ctx.fillStyle = particle.color;
      const size = clamp(fragment.scale * .09, 1, 5);
      ctx.fillRect(fragment.x, fragment.y, size, size);
    }
    ctx.globalAlpha = 1;
    particles = particles.filter(particle => particle.life > 0);
    for (const trail of trails) trail.life -= delta * 2.6;
    trails = trails.filter(trail => trail.life > 0);
  }

  function animate(time) {
    frame = 0;
    draw(time);
    if (!reducedMotion.matches && onScreen && !document.hidden) frame = requestAnimationFrame(animate);
  }

  function refresh() {
    if (frame || !onScreen || document.hidden) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(animate);
  }

  function resize() {
    const screen = canvas.getBoundingClientRect();
    width = screen.width;
    height = screen.height;
    const pixelRatio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    refresh();
  }

  function travel(stop) {
    const wide = stop === overview;
    routeOrigin = { x: camera.x, z: camera.z };
    selected = stop;
    routeProgress = wide ? 1 : 0;
    if (!wide && !reducedMotion.matches) {
      impact = { station: stop, age: 0 };
      particles = Array.from({ length: 38 }, (_, index) => {
        const angle = index * tau / 38;
        const speed = 1.5 + Math.random() * 3.5;
        return {
          x: stop.x + Math.cos(angle) * .75,
          y: terrain(stop.x, stop.z) + 1.2 + Math.random() * .95,
          z: stop.z + Math.sin(angle) * .75,
          vx: Math.cos(angle) * speed, vy: Math.random() * 3, vz: Math.sin(angle) * speed,
          color: index % 2 ? stop.color : "#a9bfff", life: 1
        };
      });
    }
    target = {
      x: stop.x, z: stop.z, pitch: wide ? .53 : .43,
      yaw: camera.yaw + wrapAngle(stop.yaw - camera.yaw),
      distance: wide ? 24 : 12.5
    };
    location.textContent = stop.name;
    projectLink.href = wide ? "#projects" : `#${stop.id}`;
    projectLink.textContent = wide ? "Browse projects" : "View project";
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.stop === stop.id));
    refresh();
  }

  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  function at(position) {
    return hitAreas.slice().reverse().find(({ center, label, labelWidth }) =>
      Math.hypot(center.x - position.x, center.y - position.y) < Math.max(19, center.scale * 1.2) ||
      (Math.abs(label.x - position.x) < labelWidth / 2 && Math.abs(label.y - position.y) < 14));
  }

  canvas.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, yaw: target.yaw };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", event => {
    const position = point(event);
    if (drag?.id === event.pointerId && Math.abs(event.clientX - drag.x) > 5) drag.moved = true;
    if (drag?.id === event.pointerId && drag.moved) {
      target.yaw = drag.yaw - (event.clientX - drag.x) * .008;
      refresh();
    } else {
      canvas.style.cursor = at(position) ? "pointer" : "grab";
    }
    if (!reducedMotion.matches && event.pointerType !== "touch") {
      if (trails.length >= 12) trails.shift();
      trails.push({ ...position, life: 1 });
    }
  });
  canvas.addEventListener("pointerup", event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved) {
      const hit = at(point(event));
      if (hit) travel(hit.station);
    }
    drag = null;
  });
  canvas.addEventListener("pointercancel", () => { drag = null; });
  canvas.addEventListener("lostpointercapture", () => { drag = null; });
  canvas.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    if (!["arrowleft", "arrowright", "home", "w", "a", "s", "d", "+", "=", "-"].includes(key)) return;
    event.preventDefault();
    if (key === "home") {
      travel(overview);
      return;
    }
    if (key === "arrowleft" || key === "arrowright") {
      target.yaw += key === "arrowleft" ? -.28 : .28;
    } else if (key === "+" || key === "=" || key === "-") {
      target.distance = clamp(target.distance + (key === "-" ? 2 : -2), 9, 33);
    } else {
      const side = (Number(key === "d") - Number(key === "a")) * 1.2;
      const forward = (Number(key === "w") - Number(key === "s")) * 1.2;
      const sin = Math.sin(target.yaw);
      const cos = Math.cos(target.yaw);
      target.x = clamp(target.x + side * cos + forward * sin, -11, 11);
      target.z = clamp(target.z - side * sin + forward * cos, -11, 11);
    }
    refresh();
  });

  for (const button of buttons) {
    button.addEventListener("click", () => travel(stops.find(stop => stop.id === button.dataset.stop)));
  }

  let onScreen = true;
  world.hidden = false;
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    refresh();
  });
  visibility.observe(canvas);
  document.addEventListener("visibilitychange", refresh);
  reducedMotion.addEventListener("change", () => {
    particles = [];
    trails = [];
    impact = null;
    refresh();
  });
  resize();
  startAtmosphere();

  function startAtmosphere() {
    const overlay = document.querySelector(".world-atmosphere");
    const paint = overlay?.getContext("2d");
    if (!paint) return;

    const zones = [
      { id: "home", positions: [[.06, .31, 0], [.91, .20, 3], [.94, .77, 4]] },
      { id: "gallery", positions: [[.08, .15, 3], [.91, .09, 0]] },
      { id: "projects", positions: [[.035, .15, 1], [.96, .27, 0], [.045, .58, 2], [.96, .82, 4]] },
      { id: "about", positions: [[.045, .31, 2], [.93, .22, 3], [.95, .81, 4]] },
      { id: "contact", positions: [[.08, .81, 4], [.92, .18, 0]] }
    ].map(zone => ({ ...zone, element: document.getElementById(zone.id) }));
    const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
    const pointer = { x: 0, y: 0, lastX: 0, lastY: 0, active: false };
    const wisps = [];
    let bounds = [];
    let screenWidth = 0;
    let screenHeight = 0;
    let atmosphereFrame = 0;
    let dirty = true;
    let previousTime = 0;

    function resizeAtmosphere() {
      screenWidth = overlay.clientWidth;
      screenHeight = overlay.clientHeight;
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      overlay.width = Math.round(screenWidth * ratio);
      overlay.height = Math.round(screenHeight * ratio);
      paint.setTransform(ratio, 0, 0, ratio, 0, 0);
      dirty = true;
      wake();
    }

    function trace(points) {
      paint.beginPath();
      paint.moveTo(points[0][0], points[0][1]);
      for (const [x, y] of points.slice(1)) paint.lineTo(x, y);
      paint.stroke();
    }

    function drawEcho(station, x, y, size, time, seed) {
      const yaw = time * .00055 + seed;
      const tilt = .28 + Math.sin(time * .00035 + seed) * .22;
      const height = y + Math.sin(time * .0012 + seed) * 10;
      const layers = station.profile ?? [[.98, 1.2], [.85, 2.07]];
      const vertices = layers.map(([radius, elevation], layer) =>
        Array.from({ length: station.sides + 1 }, (_, i) => {
          const angle = i * tau / station.sides + yaw + layer * .14;
          const localX = Math.cos(angle) * radius;
          const localZ = Math.sin(angle) * radius;
          const localY = elevation - 1.6;
          const depth = localZ * Math.cos(tilt) + localY * Math.sin(tilt);
          const vertical = localY * Math.cos(tilt) - localZ * Math.sin(tilt);
          const perspective = 4 / (4 + depth);
          return [x + localX * size * perspective, height - vertical * size * perspective];
        }));

      paint.strokeStyle = station.color;
      paint.lineWidth = 1;
      paint.globalAlpha = .76;
      for (const layer of vertices) trace(layer);
      for (let layer = 1; layer < vertices.length; layer++) {
        for (let i = 0; i < station.sides; i++) {
          trace([vertices[layer - 1][i], vertices[layer][i]]);
        }
      }
      paint.globalAlpha = .31;
      paint.beginPath();
      paint.ellipse(x, y + size * .9, size * 1.25, size * .32, -.12, 0, tau);
      paint.stroke();
      paint.globalAlpha = 1;
    }

    function drawCursor(delta) {
      for (const wisp of wisps) {
        wisp.life -= delta * 2.8;
        if (wisp.life <= 0) continue;
        const radius = 36 + (1 - wisp.life) * 32;
        const glow = paint.createRadialGradient(wisp.x, wisp.y, 1, wisp.x, wisp.y, radius);
        glow.addColorStop(0, `rgba(105, 139, 255, ${wisp.life * .17})`);
        glow.addColorStop(1, "rgba(105, 139, 255, 0)");
        paint.fillStyle = glow;
        paint.fillRect(wisp.x - radius, wisp.y - radius, radius * 2, radius * 2);
      }
      while (wisps[0]?.life <= 0) wisps.shift();

      if (!pointer.active) return;
      const radius = 43;
      paint.save();
      paint.beginPath();
      paint.arc(pointer.x, pointer.y, radius, 0, tau);
      paint.clip();
      const light = document.documentElement.dataset.theme === "light";
      paint.strokeStyle = light ? "#3159b44d" : "#9db5ff60";
      paint.lineWidth = 1;
      const grid = 11;
      const minX = pointer.x - radius;
      const minY = pointer.y - radius;
      for (let x = Math.floor(minX / grid) * grid; x < pointer.x + radius; x += grid) {
        trace([[x, minY], [x, pointer.y + radius]]);
      }
      for (let y = Math.floor(minY / grid) * grid; y < pointer.y + radius; y += grid) {
        trace([[minX, y], [pointer.x + radius, y]]);
      }
      paint.restore();
    }

    function paintAtmosphere(time) {
      atmosphereFrame = 0;
      if (reducedMotion.matches || document.hidden) return;
      const delta = Math.min(.05, (time - previousTime) / 1000);
      previousTime = time;
      if (dirty) {
        bounds = zones.map(zone => ({ ...zone, rect: zone.element.getBoundingClientRect() }));
        dirty = false;
      }

      paint.clearRect(0, 0, screenWidth, screenHeight);
      const small = screenWidth < 680;
      for (const { rect, positions } of bounds) {
        if (!rect.height || rect.bottom < 0 || rect.top > screenHeight) continue;
        for (const [x, y, model] of positions) {
          const offset = rect.top + rect.height * y;
          if (offset < -70 || offset > screenHeight + 70) continue;
          const horizontal = small ? (x < .5 ? .015 : .985) : x;
          drawEcho(stations[model], screenWidth * horizontal, offset, small ? 15 : 24, time, y * 8);
        }
      }
      drawCursor(delta);
      wake();
    }

    function wake() {
      if (!atmosphereFrame && !document.hidden && !reducedMotion.matches) {
        atmosphereFrame = requestAnimationFrame(paintAtmosphere);
      }
    }

    window.addEventListener("pointermove", event => {
      if (!finePointer.matches || reducedMotion.matches || event.pointerType === "touch" || canvas.contains(event.target)) {
        pointer.active = false;
        return;
      }
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (!pointer.active || Math.hypot(pointer.x - pointer.lastX, pointer.y - pointer.lastY) > 8) {
        if (wisps.length >= 9) wisps.shift();
        wisps.push({ x: pointer.x, y: pointer.y, life: 1 });
        pointer.lastX = pointer.x;
        pointer.lastY = pointer.y;
      }
      pointer.active = true;
    }, { passive: true });

    document.addEventListener("pointerleave", () => { pointer.active = false; });
    window.addEventListener("blur", () => { pointer.active = false; });
    window.addEventListener("scroll", () => { dirty = true; }, { passive: true });
    window.addEventListener("resize", resizeAtmosphere);
    new ResizeObserver(() => { dirty = true; }).observe(document.body);
    document.addEventListener("visibilitychange", wake);
    reducedMotion.addEventListener("change", () => {
      pointer.active = false;
      wisps.length = 0;
      paint.clearRect(0, 0, screenWidth, screenHeight);
      resizeAtmosphere();
    });
    resizeAtmosphere();
  }
})();
