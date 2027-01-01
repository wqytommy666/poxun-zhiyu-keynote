/*
 * 坡巡智驭 · 手机 / iPad / 桌面全端触控 Apple Keynote + 60 FPS 实时爬坡断索仿真引擎
 * 100% 纯前端零依赖 · 离线/GitHub Pages 均畅行 · 零外链
 */
(() => {
  const root = document.getElementById("mobKeynoteRoot");
  if (!root) return;

  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const mix = (a, b, t) => a + (b - a) * t;

  /* ==================== 1. 顶部目录抽屉 ==================== */
  const menuBtn = $("#mobMenuBtn");
  const drawer = $("#mobDrawer");
  if (menuBtn && drawer) {
    const toggleDrawer = (open) => {
      const next = typeof open === "boolean" ? open : drawer.hidden;
      drawer.hidden = !next;
      menuBtn.setAttribute("aria-expanded", String(next));
    };
    menuBtn.addEventListener("click", () => toggleDrawer());
    $$("[data-close-drawer]", drawer).forEach((a) => a.addEventListener("click", () => toggleDrawer(false)));
    document.addEventListener("click", (e) => {
      if (!drawer.hidden && !drawer.contains(e.target) && !menuBtn.contains(e.target)) toggleDrawer(false);
    });
  }

  /* ==================== 2. 指尖实时 0°-68° 爬坡与五重保护仿真台 ==================== */
  const simState = {
    slope: 68,
    load: 500,
    soil: "wet",
    snapped: false,
    protections: {
      drum_brake: true,
      captive_rail: true,
      pawl_stop: true,
      bed_brake: true,
      pawl_upgrade: true,
    },
  };
  const simSlider = $("#simSlopeSlider");
  const simSlopeVal = $("#simSlopeVal");
  const simAngleBig = $("#simAngleBig");
  const simSoilLabel = $("#simSoilLabel");
  const simModePill = $("#simModePill");
  const simStateTag = $("#simStateTag");
  const simRigLive = $("#simRigLive");
  const simLiveRail = $("#simLiveRail");
  const simLiveCable = $("#simLiveCable");
  const simLivePawl = $("#simLivePawl");
  const simRefuseOverlay = $("#simRefuseOverlay");
  const simFaultBanner = $("#simFaultBanner");
  const simSnapBtn = $("#simSnapBtn");
  const simSnapBtnLabel = $("#simSnapBtnLabel");

  function computeSimMetrics(s) {
    const th = s.slope;
    const rad = (Math.min(th, 68) * Math.PI) / 180;
    const totalMass = 420 + s.load;
    const downForceKn = (totalMass * 9.81 * Math.sin(rad)) / 1000;
    const wet = s.soil === "wet";

    if (th > 68) {
      return {
        mode: "超限拒止 · 禁止入坡",
        badgeClass: "mob-badge-refuse",
        statusTag: "安全中控 150 ms 拒止拦截",
        slip: "0.00%",
        baseSlip: "传统基线：瞬间倾翻滑失",
        tilt: "0.00°",
        baseTilt: "超出 68° 作业上限",
        tension: "0.0 kN",
        speed: "发车拦截：0.00 m/s",
        arrest: "已拒止",
        creep: "入坡拒止：未发车",
        showCable: false,
        showRail: false,
        cableColor: "#DC2626",
      };
    }

    let mode = "一档 · 自由电驱";
    let badgeClass = "mob-badge-go";
    let showCable = false;
    let showRail = false;
    let cableRatio = 0;
    if (th > 55) {
      mode = "三档 · 双索棘轨";
      badgeClass = "mob-badge-rail";
      showCable = true;
      showRail = true;
      cableRatio = 0.88;
    } else if (th >= 32 || (wet && th >= 26)) {
      mode = "二档 · 索履协同";
      badgeClass = "mob-badge-winch";
      showCable = true;
      showRail = false;
      cableRatio = 0.72;
    }

    const tensionKn = showCable ? Math.min(11.8, Math.max(1.2, downForceKn * cableRatio * 1.24)) : 0;
    const slipProp = s.snapped ? 0.0 : clamp(0.32 + (th / 68) * (wet ? 0.71 : 0.38), 0.2, 2.2);
    const pidSlipNum = wet
      ? (th < 18 ? 3.2 : th < 32 ? 5.1 : th < 48 ? 6.4 : 6.52)
      : (th < 22 ? 2.1 : th < 38 ? 3.8 : th < 54 ? 5.0 : 5.4);
    const pr = s.protections;
    const bedBrakeOff = s.snapped && !pr.bed_brake;
    const tipOverRisk = s.snapped && th >= 55 && (!pr.captive_rail || !pr.pawl_stop || !pr.pawl_upgrade);
    const drumFreeRun = s.snapped && !pr.drum_brake && !pr.captive_rail;

    const tiltProp = bedBrakeOff ? 93.85 : (s.snapped ? 0.74 : clamp(0.08 + (th / 68) * 0.21, 0.05, 0.35));
    const speedMps = s.snapped ? 0.0 : clamp(0.68 - (th / 68) * 0.32, 0.34, 0.68);
    const arrestMm = tipOverRisk || drumFreeRun ? 999.0 : (th >= 55 ? 4.9 : th >= 32 ? 18.4 : 24.0);
    const cableColor = tensionKn > 8.5 ? "#FF6A00" : tensionKn > 4.5 ? "#004098" : "#1D2B44";

    let statusTag = showRail ? "双索 + Q690D T 槽轨" : (showCable ? "伺服绞盘张力协同" : "履带免锚自主巡航");
    let alertHtml = "<strong>主索断裂 / 失电保护触发！</strong> 五重机械保护 35 ms 落锁，单索断截停中位 4.9 mm（1,500 次蒙特卡洛 0 翻车，最大 53.6 mm），稳态沉降 0.44 mm（Sf_min = 5.84 倍）";
    let alertDanger = false;
    if (s.snapped) {
      if (tipOverRisk) {
        statusTag = "保护关闭 · 抬头后翻！";
        alertHtml = "<strong>机械保护缺失导致失稳！</strong> 关闭防掀脱 T 槽轨或正向硬止挡后，68° 截停冲击引发车体后翻或撑杆跳（升级前 1,500 次蒙特卡洛失稳 393 次）。";
        alertDanger = true;
      } else if (bedBrakeOff) {
        statusTag = "抱闸关 · 果筐 93.85°！";
        alertHtml = "<strong>调平 24V 电磁抱闸已关闭！</strong> 滚珠丝杠无逆向自锁，68° 下坡失电后 500 kg 果筐自由翻转至 93.85°；开启抱闸可稳锁在 0.74°。";
        alertDanger = true;
      } else if (!pr.drum_brake) {
        statusTag = "绞盘关 · 棘轨硬截停";
        alertHtml = "<strong>绞盘 24V 抱闸已关闭！</strong> 断电瞬间卷筒自由放绳，由车底三爪三相 4.00 mm 错齿与 35 mm 缓冲座在 53.6 mm 内硬截停。";
      } else {
        statusTag = "五重保护 · 35 ms 锁止";
      }
    }

    return {
      mode,
      badgeClass,
      statusTag,
      alertHtml,
      alertDanger,
      bedBrakeOff,
      tipOverRisk,
      slip: `${slipProp.toFixed(2)}%`,
      baseSlip: `同双索定比 PID：${pidSlipNum.toFixed(2)}%`,
      tilt: bedBrakeOff ? "93.85° 翻倾" : `${tiltProp.toFixed(2)}°`,
      baseTilt: bedBrakeOff ? "启用 24V 抱闸可锁平至 0.74°" : "无抱闸失电：93.85° 翻倾",
      tension: s.snapped ? "0.0 kN (已断)" : `${tensionKn.toFixed(1)} kN`,
      speed: s.snapped ? (tipOverRisk ? "车体后翻失稳！" : "锁死驻坡：0.00 m/s") : `稳爬车速：${speedMps.toFixed(2)} m/s`,
      arrest: tipOverRisk ? "后翻失稳" : `${arrestMm.toFixed(1)} mm`,
      creep: tipOverRisk ? "需开启防掀脱 T 槽轨" : "锁后微沉降：0.44 mm",
      showCable,
      showRail,
      cableColor,
    };
  }

  function renderSim() {
    const m = computeSimMetrics(simState);
    const clampedSlider = Math.min(68, simState.slope);
    simSlider.value = String(clampedSlider);
    simSlider.style.setProperty("--pct", `${(clampedSlider / 68) * 100}%`);

    simSlopeVal.textContent = `${simState.slope.toFixed(1)}°`;
    simAngleBig.textContent = `${simState.slope}°`;
    simSoilLabel.textContent = `${simState.soil === "wet" ? "湿软泥坡 (1.4 kPa)" : "干硬壤土 (4.2 kPa)"} · ${simState.load} kg ${simState.load >= 500 ? "满载" : "半载"}`;
    simModePill.textContent = m.mode;
    simModePill.className = `mob-badge ${m.badgeClass}`;
    simStateTag.textContent = m.statusTag;

    const visualDeg = Math.min(simState.slope, 68) * 0.42;
    simRigLive.style.setProperty("--sim-th", visualDeg.toFixed(2));
    simRigLive.style.setProperty("--crate-extra-deg", m.bedBrakeOff ? "56" : "0");
    simRigLive.classList.toggle("is-tipped", Boolean(m.tipOverRisk));
    simLiveRail.style.opacity = m.showRail ? "1" : "0";
    simLiveCable.style.opacity = m.showCable ? "1" : "0";
    simLiveCable.style.setProperty("--cable-col", m.cableColor);
    simLiveCable.classList.toggle("is-snapped", simState.snapped && m.showCable);
    simLivePawl.classList.toggle("is-locked", simState.snapped && simState.slope <= 68 && !m.tipOverRisk);

    simRefuseOverlay.hidden = simState.slope <= 68;
    simFaultBanner.hidden = !(simState.snapped && simState.slope <= 68);
    simFaultBanner.innerHTML = m.alertHtml;
    simFaultBanner.classList.toggle("is-danger", Boolean(m.alertDanger));
    simSnapBtn.classList.toggle("is-snapped", simState.snapped);
    simSnapBtnLabel.textContent = simState.snapped ? "恢复主索与供电，继续 68° 稳爬" : "剪断主索 / 失电（验证五重保护）";

    const enabledCount = Object.values(simState.protections).filter(Boolean).length;
    const pCountEl = $("#mobProtCount");
    if (pCountEl) {
      pCountEl.textContent = `${enabledCount}/5 启用`;
      pCountEl.classList.toggle("is-warn", enabledCount < 5);
    }

    $("#kpiSimSlip").textContent = m.slip;
    $("#kpiBaseSlip").textContent = m.baseSlip;
    $("#kpiSimTilt").textContent = m.tilt;
    $("#kpiSimTilt").classList.toggle("kpi-bad", Boolean(m.bedBrakeOff));
    $("#kpiBaseTilt").textContent = m.baseTilt;
    $("#kpiSimTension").textContent = m.tension;
    $("#kpiSimSpeed").textContent = m.speed;
    $("#kpiSimArrest").textContent = m.arrest;
    $("#kpiSimArrest").classList.toggle("kpi-bad", Boolean(m.tipOverRisk));
    $("#kpiSimCreep").textContent = m.creep;

    $$(".mob-chip[data-sim-slope]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.simSlope) === simState.slope);
    });
  }

  simSlider.addEventListener("input", () => {
    simState.slope = Number(simSlider.value);
    if (simState.slope < 32) simState.snapped = false;
    renderSim();
  });
  $$(".mob-chip[data-sim-slope]").forEach((btn) => {
    btn.addEventListener("click", () => {
      simState.slope = Number(btn.dataset.simSlope);
      if (simState.slope > 68 || simState.slope < 32) simState.snapped = false;
      renderSim();
    });
  });
  $$("[data-sim-load]").forEach((btn) => {
    btn.addEventListener("click", () => {
      simState.load = Number(btn.dataset.simLoad);
      $$("[data-sim-load]").forEach((b) => b.classList.toggle("active", b === btn));
      renderSim();
    });
  });
  $$("[data-sim-soil]").forEach((btn) => {
    btn.addEventListener("click", () => {
      simState.soil = btn.dataset.simSoil;
      $$("[data-sim-soil]").forEach((b) => b.classList.toggle("active", b === btn));
      renderSim();
    });
  });
  simSnapBtn.addEventListener("click", () => {
    if (simState.slope > 68 || simState.slope < 32) simState.slope = 68;
    simState.snapped = !simState.snapped;
    renderSim();
  });
  $$("#mobProtBar .mob-prot-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const k = btn.dataset.prot;
      if (!k || !(k in simState.protections)) return;
      simState.protections[k] = !simState.protections[k];
      btn.classList.toggle("active", simState.protections[k]);
      btn.setAttribute("aria-pressed", String(simState.protections[k]));
      if (!simState.protections[k] && simState.slope <= 68) {
        if (simState.slope < 55) simState.slope = 68;
        simState.snapped = true;
      }
      renderSim();
    });
  });
  renderSim();

  /* ==================== 3. 九章 Keynote 滚动叙事引擎 ==================== */
  let vw = document.documentElement.clientWidth;
  let vh = innerHeight;

  const scenes = $$("[data-scene]", root).map((el) => ({
    el,
    key: el.dataset.scene,
    pinned: el.classList.contains("kn-scene"),
    shows: $$("[data-show]", el).map((n) => ({ n, r: n.dataset.show.split(",").map(Number) })),
    p: 0,
    top: 0,
    h: 0,
    ready: false,
  }));
  const byKey = Object.fromEntries(scenes.map((s) => [s.key, s]));

  function measure() {
    vw = document.documentElement.clientWidth;
    vh = innerHeight;
    scenes.forEach((s) => {
      const r = s.el.getBoundingClientRect();
      s.top = r.top + scrollY;
      s.h = r.height;
    });
  }

  function camera(cam, aspect, c) {
    const w = Math.max(vw, vh * aspect);
    const h = w / aspect;
    const s = c.s;
    const x = clamp(c.sx * vw - c.fx * w * s, vw - w * s, 0);
    const y = c.free ? c.sy * vh - c.fy * h * s : clamp(c.sy * vh - c.fy * h * s, vh - h * s, 0);
    cam.style.width = `${w}px`;
    cam.style.height = `${h}px`;
    cam.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${s.toFixed(4)})`;
  }

  const mixCam = (a, b, t) => ({
    fx: mix(a.fx, b.fx, t), fy: mix(a.fy, b.fy, t),
    sx: mix(a.sx, b.sx, t), sy: mix(a.sy, b.sy, t),
    s: Math.exp(mix(Math.log(a.s), Math.log(b.s), t)),
    free: a.free || b.free,
  });

  const heroCam = $(".kn-cam", byKey.hero.el);
  const scrollCue = $("#knScrollCue");
  const HERO = [
    { fx: 0.64, fy: 0.5, sx: 0.64, sy: 0.5, s: 1 },
    { fx: 0.566, fy: 0.42, sx: 0.67, sy: 0.5, s: 1.56 },
  ];
  function drawHero(p) {
    const c = mixCam(HERO[0], HERO[1], ease(seg(p, 0.1, 0.58)));
    if (vw <= 860) { c.sx = 0.5; c.sy = 0.74; c.s *= 0.48; c.free = true; }
    camera(heroCam, 16 / 9, c);
    heroCam.style.setProperty("--k", ease(seg(p, 0.46, 0.7)).toFixed(3));
    heroCam.style.setProperty("--kt", seg(p, 0.6, 0.72).toFixed(3));
  }

  const lits = $$("[data-lit]", byKey.pains.el).map((n) => ({ n, a: Number(n.dataset.lit) }));
  function drawPains(p) {
    lits.forEach((l) => l.n.style.setProperty("--lit", seg(p, l.a - 0.04, l.a + 0.12).toFixed(3)));
  }

  const xrayStage = $(".kn-stage", byKey.xray.el);
  const xrayCam = $(".kn-cam", byKey.xray.el);
  const at = (px, py, s) => ({ fx: px / 3840, fy: py / 2160, sx: 0.66, sy: 0.5, s });
  const XR = [
    { p: 0.06, c: { fx: 0.5, fy: 0.5, sx: 0.5, sy: 0.54, s: 1.04 } },
    { p: 0.27, c: at(2719, 1135, 2.2) },
    { p: 0.50, c: at(1480, 871, 2.3) },
    { p: 0.73, c: at(1356, 837, 2.8) },
    { p: 0.95, c: at(1546, 1028, 2.0) },
  ];
  function drawXray(p) {
    let i = 0;
    while (i < XR.length - 2 && p > XR[i + 1].p) i += 1;
    const a = XR[i];
    const b = XR[i + 1];
    const t = ease(seg(p, a.p + (i ? 0.07 : 0), b.p - 0.04));
    const c = mixCam(a.c, b.c, t);
    const narrow = vw <= 860;
    if (narrow) { c.sx = 0.5; c.sy = 0.72; c.s *= 0.65; c.free = true; }
    camera(xrayCam, 16 / 9, c);
    const settled = p > 0.18 ? Math.min(1, Math.abs(t - 0.5) * 2) : 0;
    xrayStage.style.setProperty("--scrim", seg(p, 0.1, 0.2).toFixed(3));
    xrayStage.style.setProperty("--pt", clamp((settled - 0.85) / 0.15).toFixed(3));
    const pt = $(".kn-point", xrayStage);
    if (pt) pt.style.left = narrow ? "50%" : "66%";
  }

  const slopeStage = $(".kn-stage", byKey.slope.el);
  const slopeNum = $("#knSlopeNum");
  const TH = [[0.02, 0], [0.18, 15], [0.34, 15], [0.50, 38], [0.64, 38], [0.85, 68], [1, 68]];
  function drawSlope(p) {
    let i = 0;
    while (i < TH.length - 2 && p > TH[i + 1][0]) i += 1;
    const th = mix(TH[i][1], TH[i + 1][1], ease(seg(p, TH[i][0], TH[i + 1][0])));
    slopeStage.style.setProperty("--th", th.toFixed(2));
    slopeStage.style.setProperty("--cable", ease(seg(th, 22, 37)).toFixed(3));
    slopeStage.style.setProperty("--rail", seg(th, 44, 58).toFixed(3));
    slopeNum.textContent = String(Math.round(th));
  }

  const snapCam = $(".kn-cam", byKey.snap.el);
  const reveal = $(".kn-reveal", byKey.snap.el);
  const cable = $(".kn-cable", byKey.snap.el);
  const cctx = cable.getContext("2d");
  let snapAt = 0;
  function drawSnap(p, now) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (cable.width !== Math.round(vw * dpr) || cable.height !== Math.round(vh * dpr)) {
      cable.width = Math.round(vw * dpr);
      cable.height = Math.round(vh * dpr);
    }
    if (p > 0.2 && !snapAt) snapAt = now;
    if (p < 0.16) snapAt = 0;
    cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cctx.clearRect(0, 0, vw, vh);
    if (p <= 0.72) {
      const y0 = vh * 0.30;
      const t = snapAt ? (reduced.matches ? 9 : (now - snapAt) / 1000) : 0;
      const back = snapAt ? 1 - Math.exp(-4.6 * t) : 0;
      const strain = snapAt || reduced.matches ? 0 : seg(p, 0.03, 0.2);
      cctx.lineCap = "round";
      for (const dir of [1, -1]) {
        const len = (vw / 2 + 2) * (1 - 0.7 * back);
        cctx.beginPath();
        for (let i = 0; i <= 48; i += 1) {
          const u = i / 48;
          const whip = snapAt ? Math.exp(-2.1 * t) * vh * 0.14 * u * Math.sin(u * 9 - t * 24) : 0;
          const droop = back * vh * 0.18 * u * u;
          const hum = strain * 2.0 * Math.sin(u * 36 + now / 14);
          const x = dir > 0 ? u * len : vw - u * len;
          const y = y0 + whip + droop + hum;
          if (i) cctx.lineTo(x, y); else cctx.moveTo(x, y);
        }
        cctx.lineWidth = 4.5;
        cctx.strokeStyle = "#8D99AB";
        cctx.stroke();
      }
    }
    const k = ease(seg(p, 0.46, 0.68));
    reveal.style.setProperty("--cx", `${mix(50, 0, k).toFixed(2)}%`);
    reveal.style.setProperty("--cy", `${mix(50, 0, k).toFixed(2)}%`);
    reveal.style.setProperty("--cr", `${mix(44, 0, k).toFixed(1)}px`);
    const c = mixCam(
      { fx: 0.52, fy: 0.62, sx: 0.5, sy: 0.5, s: vw <= 860 ? 1.5 : 2.1, free: true },
      { fx: 0.52, fy: 0.45, sx: 0.52, sy: 0.6, s: 1.04, free: true },
      ease(seg(p, 0.46, 0.86)),
    );
    camera(snapCam, 2280 / 1550, c);
  }

  /* 三爪三相 4.00 mm 错齿触控标尺 */
  const vern = $("#knVernier");
  const vGap = $("#knVGap");
  const X0 = 60;
  const MM = 1080 / 12;
  const PAWLS = ["A", "B", "C", "A"];
  vern.innerHTML = [
    ...Array.from({ length: 25 }, (_, i) => `<line class="v-tick" x1="${X0 + i * MM / 2}" x2="${X0 + i * MM / 2}" y1="170" y2="${i % 4 ? 180 : 192}"/>`),
    `<line class="v-base" x1="${X0}" x2="${X0 + 12 * MM}" y1="170" y2="170"/>`,
    ...PAWLS.map((n, i) => `<g transform="translate(${X0 + i * 4 * MM} 0)"><path class="v-pawl" d="M-15 84H15V112L0 146L-15 112Z"/><text y="66">${n}</text><text y="222">${i * 4} mm</text></g>`),
    '<line class="v-gap" y1="170" y2="170"/>',
    '<circle class="v-car" cy="170" r="13"/>',
  ].join("");
  const pawls = $$(".v-pawl", vern);
  const gapLine = $(".v-gap", vern);
  const car = $(".v-car", vern);
  let vHeld = -1;
  function drawVernier(mm) {
    const next = Math.min(3, Math.ceil(mm / 4 - 1e-6));
    pawls.forEach((el, i) => el.classList.toggle("hot", i === next));
    car.setAttribute("cx", X0 + mm * MM);
    gapLine.setAttribute("x1", X0 + mm * MM);
    gapLine.setAttribute("x2", X0 + next * 4 * MM);
    vGap.textContent = Math.max(0, next * 4 - mm).toFixed(1);
  }
  const vMove = (e) => {
    const r = vern.getBoundingClientRect();
    vHeld = clamp((((e.clientX - r.left) / r.width) * 1200 - X0) / MM, 0, 12);
    drawVernier(vHeld);
  };
  vern.addEventListener("pointerdown", (e) => {
    try { vern.setPointerCapture(e.pointerId); } catch (_) {}
    vMove(e);
  });
  vern.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" || vHeld >= 0) vMove(e);
  });
  vern.addEventListener("pointerup", () => { vHeld = -1; });
  vern.addEventListener("pointercancel", () => { vHeld = -1; });
  vern.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") vHeld = -1; });
  drawVernier(0.7);

  /* 八大总成拆解 */
  const EX = [2270, 1710];
  const PARTS = [
    ["track_l", [1110, 514, 1962, 858], [-0.08, 0.1], [0.74, 0.23], "左履带", "76.0 kg"],
    ["chassis", [567, 464, 1614, 1130], [0, 0], [0.14, 0.44], "车架与电驱", "200.0 kg"],
    ["rail", [949, 1258, 2110, 1656], [-0.1, -0.12], [0.58, 0.91], "独立 Q690D T 槽轨", "73.3 kg 另计"],
    ["track_r", [91, 1003, 981, 1424], [0.06, -0.075], [0.16, 0.82], "右履带", "76.0 kg"],
    ["ratchet", [1116, 1140, 1257, 1227], [0, -0.09], [0.57, 0.67], "止逆缓冲", "14.0 kg"],
    ["winch", [1780, 941, 2081, 1168], [-0.15, -0.07], [0.80, 0.69], "绞盘导轮", "31.0 kg"],
    ["turret", [1959, 807, 2069, 918], [-0.17, -0.02], null],
    ["crate", [878, 125, 1322, 416], [-0.02, 0.17], [0.60, 0.10], "双筐货台", "11.2 kg"],
    [null, null, null, [0.22, 0.23], "偏心摇篮", "11.8 kg"],
  ];
  const exBox = $("#knExplode");
  const parts = PARTS.map(([id, b, off, tag, name, mass]) => {
    const o = { off, img: null, tag: null };
    if (id) {
      o.img = document.createElement("img");
      o.img.alt = "";
      o.img.src = `./assets/keynote/ex_${id}.webp`;
      Object.assign(o.img.style, {
        left: `${(b[0] / EX[0]) * 100}%`, top: `${(b[1] / EX[1]) * 100}%`,
        width: `${((b[2] - b[0]) / EX[0]) * 100}%`,
      });
      exBox.append(o.img);
    }
    if (tag) {
      o.tag = document.createElement("div");
      o.tag.className = "kn-tag";
      o.tag.style.left = `${tag[0] * 100}%`;
      o.tag.style.top = `${tag[1] * 100}%`;
      o.tag.innerHTML = `<span>${name}</span><b>${mass}</b>`;
    }
    return o;
  });
  parts.forEach((o) => o.tag && exBox.append(o.tag));
  const massEl = $("#knMass");
  function drawExplode(p) {
    const w = exBox.clientWidth;
    const h = exBox.clientHeight;
    parts.forEach((o, i) => {
      if (o.img) {
        const t = ease(seg(p, 0.04 + i * 0.02, 0.5 + i * 0.02));
        const [dx, dy] = o.off;
        o.img.style.transform = `translate3d(${(dx * w * (1 - t)).toFixed(1)}px,${(dy * h * (1 - t)).toFixed(1)}px,0)`;
        o.img.style.opacity = dx || dy ? seg(t, 0.02, 0.3).toFixed(3) : "1";
      }
      if (o.tag) o.tag.style.setProperty("--tg", seg(p, 0.5 + i * 0.02, 0.62 + i * 0.02).toFixed(3));
    });
    massEl.textContent = String(Math.round(mix(200, 420, ease(seg(p, 0.06, 0.6)))));
  }

  const DRAW = { hero: drawHero, pains: drawPains, xray: drawXray, slope: drawSlope, snap: drawSnap, explode: drawExplode };

  function countUp(el) {
    const to = Number(el.dataset.count);
    if (reduced.matches || el._run) return;
    el._run = true;
    const t0 = performance.now();
    const step = (t) => {
      const k = clamp((t - t0) / 850);
      el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 4))));
      if (k < 1) requestAnimationFrame(step); else el._run = false;
    };
    requestAnimationFrame(step);
  }

  function setShows(s) {
    s.shows.forEach(({ n, r }) => {
      const on = s.p >= r[0] && s.p <= r[1];
      if (on && !n.classList.contains("on")) $$("[data-count]", n).forEach(countUp);
      n.classList.toggle("on", on);
      n.classList.toggle("past", s.p > r[1]);
    });
  }

  const io = new IntersectionObserver((es) => {
    es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  $$("[data-rise], .kn-plan", root).forEach((n) => io.observe(n));

  /* ==================== 4. 4K 展板放大 Lightbox ==================== */
  const lb = $("#mobLightbox");
  const lbImg = $("#lbImg");
  const lbTitle = $("#lbTitle");
  const lbStage = $("#lbStage");
  const lbZoomBtn = $("#lbZoomBtn");
  const lbCloseBtn = $("#lbCloseBtn");
  $$(".mob-sheet-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      lbImg.src = btn.dataset.sheetSrc;
      lbTitle.textContent = btn.dataset.sheetTitle || "工程展板";
      lbStage.classList.remove("is-zoomed");
      lbZoomBtn.textContent = "放大 2×";
      lb.hidden = false;
    });
  });
  lbZoomBtn.addEventListener("click", () => {
    const z = lbStage.classList.toggle("is-zoomed");
    lbZoomBtn.textContent = z ? "适应屏幕" : "放大 2×";
  });
  lbCloseBtn.addEventListener("click", () => { lb.hidden = true; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lb.hidden) lb.hidden = true; });

  /* ==================== 5. 主循环 ==================== */
  function frame(now) {
    requestAnimationFrame(frame);
    const y = scrollY;
    scenes.forEach((s) => {
      if (!s.pinned || !DRAW[s.key]) return;
      const near = y + vh * 1.25 > s.top && y < s.top + s.h + vh * 0.25;
      if (!near && s.ready) return;
      const target = clamp((y - s.top) / Math.max(1, s.h - vh));
      const d = target - s.p;
      const moving = Math.abs(d) > 0.0002;
      s.p = !s.ready || reduced.matches || !moving ? target : s.p + d * 0.18;
      if (moving || !s.ready || s.key === "snap") {
        DRAW[s.key](s.p, now);
        setShows(s);
      }
      s.ready = true;
    });
    if (vHeld < 0 && !reduced.matches) {
      const v = byKey.vernier;
      if (v && y + vh > v.top && y < v.top + v.h) drawVernier(((now / 1000) * 0.55) % 12);
    }
    if (scrollCue) scrollCue.classList.toggle("is-hidden", y > 40);
  }

  measure();
  addEventListener("resize", () => { measure(); scenes.forEach((s) => { s.ready = false; }); });
  requestAnimationFrame(() => requestAnimationFrame(frame));
})();
