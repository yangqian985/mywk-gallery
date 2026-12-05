(() => {
  'use strict';

  /* ========================================================================
     1. 六大「景物构字」意象坐标与策展注脚（严格对齐原作 724×1024 像素比例）
     ======================================================================== */
  const MOTIFS = {
    swallow: {
      tag: '「自」之首撇 · 飞燕纸鸢',
      title: '推窗见飞燕 · 纸鸢乘风起',
      body: '以振翅素燕与粉色纸鸢化作「自」字顶部灵动的一撇，打破建筑屋脊的规整边界，让整个字形从起笔便拥有向上舒展的自由气韵。',
      u: 0.54,
      v: 0.165,
      r: 0.12
    },
    lantern: {
      tag: '「自」之中景 · 飞檐轩窗',
      title: '清风穿廊过 · 暖灯映轩窗',
      body: '紫瓦金脊与对称木构围合出「自」的外框，中段一抹松石青风带与敞开的木格轩窗、暖黄檐灯相映，寓意敞开心扉、迎风纳景。',
      u: 0.56,
      v: 0.315,
      r: 0.14
    },
    lock: {
      tag: '「自」之底横 · 解锁书卷',
      title: '金锁既开 · 书卷自展',
      body: '「自」字底部以徐徐展开的明黄书卷与已开启的金色锁扣收束，呼应 “BREAK THE CAGE”，象征思想松绑与自我觉醒。',
      u: 0.54,
      v: 0.456,
      r: 0.11
    },
    cage: {
      tag: '「由」之左翼 · 开笼放羽',
      title: '轩门已启 · 放羽归云',
      body: '石桥左岸悬着一扇已然敞开的金丝鸟笼，轻触即可放飞素白飞燕，直白而诗意地诠释“打破桎梏”的自由起点。',
      u: 0.335,
      v: 0.682,
      r: 0.085
    },
    dandelion: {
      tag: '「由」之中竖 · 蒲公英',
      title: '一茎贯云端 · 绒毛逐清风',
      body: '一株挺拔的金色蒲公英穿桥而出，化作「由」字最关键的中竖主笔，细碎绒毛随风飘散，为沉稳的字形注入轻盈的生命力。',
      u: 0.53,
      v: 0.555,
      r: 0.1
    },
    sail: {
      tag: '「由」之右弧 · 扬帆踏浪',
      title: '乘风破浪 · 素履以往',
      body: '饱受清风的暖金船帆与层叠碧波构成「由」字的右侧与底托，与左上角「自」字呼应，完成从“推窗望风”到“扬帆远航”的视觉叙事。',
      u: 0.68,
      v: 0.745,
      r: 0.13
    }
  };

  /* ========================================================================
     2. DOM 引用与全局运行态
     ======================================================================== */
  const posterFrame = document.getElementById('posterFrame');
  const glCanvas = document.getElementById('posterGlCanvas');
  const fxCanvas = document.getElementById('posterFxCanvas');
  const fxCtx = fxCanvas.getContext('2d');
  const hotspotLayer = document.getElementById('hotspotLayer');
  const motifPins = Array.from(document.querySelectorAll('.motif-pin'));
  const gestureHint = document.getElementById('gestureHint');

  const gpuTelemetry = document.getElementById('gpuTelemetry');
  const windTelemetry = document.getElementById('windTelemetry');

  const liveNoteCard = document.getElementById('liveNoteCard');
  const liveNoteTag = document.getElementById('liveNoteTag');
  const liveNoteHeading = document.getElementById('liveNoteHeading');
  const liveNoteBody = document.getElementById('liveNoteBody');
  const mobileNoteToast = document.getElementById('mobileNoteToast');
  const mobileNoteTitle = document.getElementById('mobileNoteTitle');
  const mobileNoteBody = document.getElementById('mobileNoteBody');
  const mobileNoteClose = document.getElementById('mobileNoteClose');

  const btnBurstFreedom = document.getElementById('btnBurstFreedom');
  const btnWindMode = document.getElementById('btnWindMode');
  const windModeLabel = document.getElementById('windModeLabel');
  const btnAtmosphere = document.getElementById('btnAtmosphere');
  const atmosphereLabel = document.getElementById('atmosphereLabel');
  const btnTogglePins = document.getElementById('btnTogglePins');
  const btnToggleAudio = document.getElementById('btnToggleAudio');
  const audioLabel = document.getElementById('audioLabel');
  const btnToggleMotion = document.getElementById('btnToggleMotion');
  const motionLabel = document.getElementById('motionLabel');
  const btnSaveFrame = document.getElementById('btnSaveFrame');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let isMotionPlaying = !prefersReducedMotion;
  let isStrongWind = false;
  let isDusk = false;
  let duskBlend = 0; // 平滑插值到 0（晨岚）或 1（暮灯）
  let pinsVisible = false;
  let audioOn = false;
  let hintDismissed = false;
  let posterImg = null;
  let imgReady = false;

  // 实时风场与弹簧微倾状态
  const wind = {
    baseX: 0.42,
    baseY: -0.09,
    gustX: 0,
    gustY: 0,
    energy: 0,
    pointerU: 0.5,
    pointerV: 0.5,
    pointerSpeed: 0,
    isDown: false
  };

  const tilt = {
    targetX: 0,
    targetY: 0,
    curX: 0,
    curY: 0
  };

  /* ========================================================================
     3. 0 KB 纯 WebAudio 东方清风、竹韵风铃与划风回响声景
     ======================================================================== */
  let audioCtx = null;
  let breezeNode = null;
  let breezeGain = null;
  let breezeFilter = null;
  let chimeTimer = null;
  let lastSwipeSoundAt = 0;
  const CHIME_NOTES = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66]; // D5 E5 F#5 A5 B5 D6

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playChime(freq, vol = 0.034, dur = 2.6, delay = 0) {
    if (!audioOn) return;
    ensureAudio();
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime + delay;
      const master = audioCtx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(vol, now + 0.014);
      master.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      [
        [1, 1.0],
        [2.0, 0.2],
        [3.01, 0.055]
      ].forEach(([ratio, amp]) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * ratio, now);
        g.gain.value = amp;
        osc.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + dur + 0.06);
      });

      master.connect(audioCtx.destination);
    } catch (_) {
      /* ignore */
    }
  }

  function playWindSwell(strength = 0.5) {
    if (!audioOn) return;
    ensureAudio();
    if (!audioCtx) return;
    try {
      const dur = 0.62;
      const sr = audioCtx.sampleRate;
      const buf = audioCtx.createBuffer(1, Math.floor(sr * dur), sr);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        last = (last + 0.032 * (Math.random() * 2 - 1)) / 1.032;
        const env = Math.sin((i / data.length) * Math.PI);
        data[i] = last * 2.8 * env;
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(480, audioCtx.currentTime);
      bp.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + dur * 0.45);
      bp.frequency.exponentialRampToValueAtTime(390, audioCtx.currentTime + dur);
      bp.Q.value = 1.45;
      const g = audioCtx.createGain();
      g.gain.value = 0.042 * Math.min(1.4, strength);
      src.connect(bp);
      bp.connect(g);
      g.connect(audioCtx.destination);
      src.start();
    } catch (_) {
      /* ignore */
    }
  }

  function startBreezeBed() {
    ensureAudio();
    if (!audioCtx || breezeNode) return;
    try {
      const sr = audioCtx.sampleRate;
      const len = sr * 4;
      const buf = audioCtx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = (last + 0.024 * (Math.random() * 2 - 1)) / 1.024;
        data[i] = last * 2.3;
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 440;
      bp.Q.value = 0.85;

      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      g.gain.linearRampToValueAtTime(0.018, audioCtx.currentTime + 1.1);

      src.connect(bp);
      bp.connect(g);
      g.connect(audioCtx.destination);
      src.start();
      breezeNode = src;
      breezeFilter = bp;
      breezeGain = g;
    } catch (_) {
      /* ignore */
    }
  }

  function stopBreezeBed() {
    if (!breezeNode || !audioCtx) return;
    const node = breezeNode;
    const g = breezeGain;
    breezeNode = null;
    breezeGain = null;
    breezeFilter = null;
    try {
      const now = audioCtx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      setTimeout(() => { try { node.stop(); } catch (_) {} }, 520);
    } catch (_) {
      /* ignore */
    }
  }

  function setAudio(on) {
    audioOn = Boolean(on);
    if (chimeTimer) {
      clearInterval(chimeTimer);
      chimeTimer = null;
    }
    btnToggleAudio.setAttribute('aria-pressed', String(audioOn));
    audioLabel.textContent = audioOn ? '声景 · 开' : '声景';
    if (audioOn) {
      startBreezeBed();
      playChime(587.33, 0.034, 2.8, 0.05);
      playChime(880.0, 0.026, 3.0, 0.28);
      chimeTimer = setInterval(() => {
        if (!audioOn || document.hidden || !isMotionPlaying) return;
        const n1 = CHIME_NOTES[Math.floor(Math.random() * CHIME_NOTES.length)];
        playChime(n1, 0.022, 2.8, 0);
        if (Math.random() < 0.45) {
          const n2 = CHIME_NOTES[Math.floor(Math.random() * CHIME_NOTES.length)];
          playChime(n2, 0.016, 2.6, 0.34);
        }
      }, 3600);
    } else {
      stopBreezeBed();
    }
  }

  /* ========================================================================
     4. WebGL2 (GLSL ES 3.00) 局部无散度流体着色引擎（支持 WebGL1 & Canvas2D 降级）
        严格遵循 shader-art-coding：PCG 整数哈希、解析梯度 Curl-Noise、
        sRGB<->Linear 物理色彩管线、Krystek 黑体暖灯、TPDF 去色带抖动
     ======================================================================== */
  let gl = null;
  let glVersion = 0; // 2 = WebGL2, 1 = WebGL1, 0 = Canvas2D fallback
  let webglAttempted = false;
  let glProg = null;
  let glTex = null;
  let glLoc = {};

  const VERT_SRC_GL2 = `#version 300 es
  in vec2 aPos;
  out vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }`;

  const FRAG_SRC_GL2 = `#version 300 es
  precision highp float;

  in vec2 vUv;
  out vec4 fragColor;

  uniform sampler2D uTex;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uWind;
  uniform float uDusk;
  uniform vec2 uGust;
  uniform vec2 uPtr;
  uniform float uPtrPower;
  uniform vec2 uTilt;

  const float TAU = 6.28318530718;

  // --- shader-art-coding / hash.glsl: bit-exact PCG integer hash (zero sin() hashes) ---
  uint pcgHash(uint v) {
    uint state = v * 747796405u + 2891336453u;
    uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
    return (word >> 22u) ^ word;
  }

  float uintToUnit(uint h) {
    return float(h >> 8u) * (1.0 / 16777216.0);
  }

  float hash12(vec2 p) {
    uvec2 q = uvec2(ivec2(floor(p)));
    return uintToUnit(pcgHash(q.x + pcgHash(q.y)));
  }

  // --- shader-art-coding / noise.glsl: quintic-fade gradient noise + divergence-free curl ---
  vec2 quinticFade(vec2 f) { return f * f * f * (f * (f * 6.0 - 15.0) + 10.0); }
  vec2 quinticFadeDeriv(vec2 f) { return 30.0 * f * f * (f * (f - 2.0) + 1.0); }

  vec2 latticeGradient(vec2 cell) {
    float a = TAU * hash12(cell);
    return vec2(cos(a), sin(a));
  }

  vec3 gradientNoiseD(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = quinticFade(f), du = quinticFadeDeriv(f);
    vec2 ga = latticeGradient(i);
    vec2 gb = latticeGradient(i + vec2(1.0, 0.0));
    vec2 gc = latticeGradient(i + vec2(0.0, 1.0));
    vec2 gd = latticeGradient(i + vec2(1.0, 1.0));
    float va = dot(ga, f);
    float vb = dot(gb, f - vec2(1.0, 0.0));
    float vc = dot(gc, f - vec2(0.0, 1.0));
    float vd = dot(gd, f - vec2(1.0, 1.0));
    float k = va - vb - vc + vd;
    float value = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k;
    vec2 deriv = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd)
               + du * (vec2(vb - va, vc - va) + u.yx * k);
    return vec3(value, deriv);
  }

  vec2 curlNoise(vec2 p) {
    vec3 n = gradientNoiseD(p);
    return vec2(n.z, -n.y);
  }

  // --- shader-art-coding / color.glsl: exact sRGB EOTF/OETF + blackbody ---
  vec3 srgbToLinear(vec3 c) {
    c = max(c, 0.0);
    return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
  }

  vec3 linearToSrgb(vec3 c) {
    c = max(c, 0.0);
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }

  // 平滑椭圆局部区域遮罩（顶左归一化坐标 p）
  float softEllipse(vec2 p, vec2 c, vec2 r) {
    vec2 d = (p - c) / r;
    return smoothstep(1.0, 0.14, dot(d, d));
  }

  void main() {
    // 顶左坐标系 p（v=0 顶部，v=1 底部），与 724x1024 实测构图坐标完全一致
    vec2 p = vec2(vUv.x, 1.0 - vUv.y);
    float t = mod(uTime, 600.0);
    float w = uWind;
    vec2 off = vec2(0.0);

    // 共享解析 Curl 风场（在插画局部区域内提供自然旋涡质感，彻底消除僵硬正弦感）
    vec2 flowSlow = curlNoise(p * 4.5 + vec2(-t * 0.34, t * 0.14));
    vec2 flowFast = curlNoise(p * 9.0 + vec2(-t * 0.72, -t * 0.22));

    // 1) 飞燕轻盈滑翔 + 粉色纸鸢及飘带旋风拂动
    float mSwallow = softEllipse(p, vec2(0.535, 0.162), vec2(0.145, 0.062));
    off.y += (sin(t * 1.85 + p.x * 5.2) * 0.0020 + flowSlow.y * 0.0008) * mSwallow * w;
    off.x += (cos(t * 1.25) * 0.0010 + flowSlow.x * 0.0006) * mSwallow * w;

    float mKite = softEllipse(p, vec2(0.684, 0.158), vec2(0.094, 0.058));
    off += (vec2(sin(t * 1.9 + p.y * 12.0) * 0.0016, sin(t * 2.9 - p.x * 18.0) * 0.0029)
            + flowFast * 0.0012) * mKite * w;

    // 2) 右檐暖灯微摆（顶挂点 v=0.246 严格锚定）
    float mLantern = softEllipse(p, vec2(0.686, 0.282), vec2(0.036, 0.035));
    float lanternPivot = clamp((p.y - 0.246) / 0.065, 0.0, 1.0);
    float lanternSwing = sin(t * 1.52 + uGust.x * 1.5) + flowSlow.x * 0.28;
    off.x += lanternSwing * 0.0026 * lanternPivot * mLantern * w;

    // 3) 「自」字中段松石清风缎带：无散度 Curl 丝绸涟漪
    float mRibbon = softEllipse(p, vec2(0.535, 0.326), vec2(0.196, 0.033));
    off.y += (sin(p.x * 23.0 - t * 2.75) * 0.0028 + flowFast.y * 0.0014) * mRibbon * w;
    off.x += (cos(p.x * 14.0 - t * 2.0) * 0.0012 + flowSlow.x * 0.0009) * mRibbon * w;

    // 4) 「由」字中央蒲公英花球与花茎：根部锚定，随风弹性摇曳
    float mDand = softEllipse(p, vec2(0.525, 0.558), vec2(0.088, 0.078));
    float dandPivot = clamp((0.642 - p.y) / 0.145, 0.0, 1.0);
    float dandBend = sin(t * 1.62) * 0.0034 + flowSlow.x * 0.0014 + uGust.x * 0.0046;
    off.x += dandBend * dandPivot * mDand * w;
    off.y += cos(t * 1.62) * 0.0009 * dandPivot * mDand * w;

    // 5) 暖金船帆鼓风呼吸（仅作用于帆腹，保持桅杆稳固）
    float mSail = softEllipse(p, vec2(0.702, 0.705), vec2(0.088, 0.095));
    float sailBreath = sin(t * 2.05 + p.y * 14.0) * 0.0025 + flowSlow.x * 0.0011 + uGust.x * 0.0024;
    off.x += sailBreath * mSail * w;
    off.y += cos(t * 1.68 + p.x * 9.5) * 0.0011 * mSail * w;

    // 6) 底部碧波水浪双层流荡
    float mWaves = softEllipse(p, vec2(0.535, 0.826), vec2(0.288, 0.039));
    vec3 waveN = gradientNoiseD(vec2(p.x * 16.0 - t * 1.25, p.y * 28.0 + t * 0.4));
    off.x += (sin(p.y * 42.0 - t * 2.75) * 0.0031 + waveN.z * 0.00075) * mWaves * w;
    off.y += (cos(p.x * 26.0 - t * 2.35) * 0.0019 - waveN.y * 0.00055) * mWaves * w;

    // 7) 交互指尖清风微拂（严格限定在插画中心区，确保四周文字排印 100% 锐利不动）
    float artZone = smoothstep(0.115, 0.175, p.y) * smoothstep(0.878, 0.828, p.y) *
                    smoothstep(0.225, 0.305, p.x) * smoothstep(0.865, 0.785, p.x);
    float ptrDist = length(p - uPtr);
    float ptrMask = exp(-ptrDist * ptrDist * 88.0) * uPtrPower * artZone;
    off += (uGust * 0.0062 + flowFast * 0.0018) * ptrMask;

    // 采样原作并解码至线性光空间
    vec2 sampleUv = clamp(vec2(vUv.x - off.x, vUv.y + off.y), 0.001, 0.999);
    vec3 lin = srgbToLinear(texture(uTex, sampleUv).rgb);

    // 8) 晨岚 / 暮灯双展厅线性光影分级（uDusk=0 时严格保持原画本色）
    if (uDusk > 0.001) {
      vec3 duskGrade = vec3(0.56, 0.54, 0.74);
      float vignette = smoothstep(0.95, 0.25, length((p - vec2(0.52, 0.46)) * vec2(1.0, 1.12)));
      vec3 graded = lin * mix(vec3(0.46, 0.44, 0.65), duskGrade, vignette);
      lin = mix(lin, graded, uDusk * 0.72);
    }

    // 9) 暖灯物理烛光呼吸（2400K 暖琥珀色 + 梯度噪声微颤 + 周边木构暖反光）
    float flicker = 0.84 + 0.16 * gradientNoiseD(vec2(t * 2.1, 3.7)).x;
    vec2 dLamp = (p - vec2(0.686, 0.278)) / vec2(0.052, 0.042);
    float lampCore = exp(-dot(dLamp, dLamp));
    vec2 dLampWide = (p - vec2(0.665, 0.305)) / vec2(0.145, 0.125);
    float lampBounce = exp(-dot(dLampWide, dLampWide));
    vec3 candleAmber = vec3(1.0, 0.62, 0.19);
    float lampIntensity = mix(0.075, 0.34, uDusk) * flicker * (0.45 + 0.55 * clamp(w, 0.0, 1.5));
    lin += candleAmber * (lampCore * lampIntensity + lampBounce * lampIntensity * mix(0.18, 0.58, uDusk));

    // 10) 暖金船帆随风起伏的微弱侧光高光
    float sailHighlight = max(0.0, sin(p.y * 12.0 - t * 2.05) * 0.5 + 0.5) * mSail;
    lin += vec3(1.0, 0.83, 0.48) * sailHighlight * mix(0.022, 0.055, uDusk) * w;

    // 11) 碧波水面解析梯度碎金焦散高光
    float caustic = pow(clamp(0.5 + 0.5 * sin(p.x * 54.0 - t * 3.1 + waveN.x * 4.2), 0.0, 1.0), 7.0);
    vec3 glintCol = mix(vec3(0.86, 0.98, 1.0), vec3(1.0, 0.86, 0.54), uDusk);
    lin += glintCol * caustic * mWaves * mix(0.06, 0.14, uDusk) * w;

    // 12) 美术馆微倾掠射光 + 极轻宣纸纤维微颗粒（线性空间内微弱叠合）
    float raking = clamp(dot(p - vec2(0.5), uTilt) * 0.12, -0.028, 0.028);
    lin *= (1.0 + raking);

    float fiber = (hash12(gl_FragCoord.xy * 0.85) - 0.5) * 0.011;
    lin = max(lin + vec3(fiber), 0.0);

    // 编码回 sRGB 并叠加 TPDF 抖动消除 8-bit 柔渐变色带
    vec3 srgb = linearToSrgb(lin);
    float tpdf = (hash12(gl_FragCoord.xy) + hash12(gl_FragCoord.xy + vec2(17.0, 31.0)) - 1.0) / 255.0;
    fragColor = vec4(clamp(srgb + tpdf, 0.0, 1.0), 1.0);
  }`;

  // WebGL1 兼容降级着色器（仅当设备不支持 WebGL2 时启用）
  const VERT_SRC_GL1 = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }`;

  const FRAG_SRC_GL1 = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uTex;
  uniform float uTime;
  uniform float uWind;
  uniform float uDusk;
  uniform vec2 uGust;
  uniform vec2 uPtr;
  uniform float uPtrPower;
  float softEllipse(vec2 p, vec2 c, vec2 r) {
    vec2 d = (p - c) / r;
    return smoothstep(1.0, 0.16, dot(d, d));
  }
  void main() {
    vec2 p = vec2(vUv.x, 1.0 - vUv.y);
    vec2 off = vec2(0.0);
    float w = uWind;
    float mSwallow = softEllipse(p, vec2(0.535, 0.162), vec2(0.145, 0.062));
    off.y += sin(uTime * 1.85 + p.x * 5.0) * 0.0020 * mSwallow * w;
    float mKite = softEllipse(p, vec2(0.684, 0.158), vec2(0.094, 0.058));
    off.y += sin(uTime * 2.9 - p.x * 18.0) * 0.0029 * mKite * w;
    float mLantern = softEllipse(p, vec2(0.686, 0.282), vec2(0.036, 0.035));
    off.x += sin(uTime * 1.55 + uGust.x * 1.5) * 0.0026 * clamp((p.y - 0.246) / 0.065, 0.0, 1.0) * mLantern * w;
    float mRibbon = softEllipse(p, vec2(0.535, 0.326), vec2(0.196, 0.033));
    off.y += sin(p.x * 23.0 - uTime * 2.75) * 0.0030 * mRibbon * w;
    float mDand = softEllipse(p, vec2(0.525, 0.558), vec2(0.088, 0.078));
    off.x += (sin(uTime * 1.65) * 0.0035 + uGust.x * 0.0045) * clamp((0.642 - p.y) / 0.145, 0.0, 1.0) * mDand * w;
    float mSail = softEllipse(p, vec2(0.702, 0.705), vec2(0.088, 0.095));
    off.x += sin(uTime * 2.1 + p.y * 14.0) * 0.0026 * mSail * w;
    float mWaves = softEllipse(p, vec2(0.535, 0.826), vec2(0.288, 0.039));
    off.x += sin(p.y * 42.0 - uTime * 2.8) * 0.0032 * mWaves * w;
    float artZone = smoothstep(0.115, 0.175, p.y) * smoothstep(0.878, 0.828, p.y) *
                    smoothstep(0.225, 0.305, p.x) * smoothstep(0.865, 0.785, p.x);
    float ptrDist = length(p - uPtr);
    off += uGust * 0.0062 * exp(-ptrDist * ptrDist * 88.0) * uPtrPower * artZone;
    vec2 sampleUv = clamp(vec2(vUv.x - off.x, vUv.y + off.y), 0.001, 0.999);
    vec3 col = texture2D(uTex, sampleUv).rgb;
    col = mix(col, col * vec3(0.72, 0.70, 0.86), uDusk * 0.65);
    float lampGlow = exp(-dot((p - vec2(0.686, 0.278)) / vec2(0.052, 0.042), (p - vec2(0.686, 0.278)) / vec2(0.052, 0.042)));
    col += vec3(1.0, 0.78, 0.36) * lampGlow * mix(0.05, 0.22, uDusk);
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }`;

  function compileShader(ctx, type, src) {
    const s = ctx.createShader(type);
    ctx.shaderSource(s, src);
    ctx.compileShader(s);
    if (!ctx.getShaderParameter(s, ctx.COMPILE_STATUS)) {
      console.error('[Freedom Shader Error]', ctx.getShaderInfoLog(s));
      ctx.deleteShader(s);
      return null;
    }
    return s;
  }

  function initWebGL(img) {
    webglAttempted = true;
    const opts = { antialias: true, alpha: false, preserveDrawingBuffer: true };
    gl = glCanvas.getContext('webgl2', opts);
    if (gl) {
      glVersion = 2;
    } else {
      gl = glCanvas.getContext('webgl', opts) || glCanvas.getContext('experimental-webgl', opts);
      glVersion = gl ? 1 : 0;
    }
    if (!gl) {
      if (gpuTelemetry) gpuTelemetry.textContent = 'RENDER · CANVAS2D';
      return false;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, glVersion === 2 ? VERT_SRC_GL2 : VERT_SRC_GL1);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, glVersion === 2 ? FRAG_SRC_GL2 : FRAG_SRC_GL1);
    if (!vs || !fs) {
      glVersion = 0;
      if (gpuTelemetry) gpuTelemetry.textContent = 'RENDER · CANVAS2D';
      return false;
    }

    glProg = gl.createProgram();
    gl.attachShader(glProg, vs);
    gl.attachShader(glProg, fs);
    gl.linkProgram(glProg);
    if (!gl.getProgramParameter(glProg, gl.LINK_STATUS)) {
      console.error('[Freedom Program Link Error]', gl.getProgramInfoLog(glProg));
      glVersion = 0;
      return false;
    }

    gl.useProgram(glProg);
    // 全屏单三角形（webgl-experience 标准，避免对角接缝）
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(glProg, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    glTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, glTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

    glLoc = {
      uRes: gl.getUniformLocation(glProg, 'uRes'),
      uTime: gl.getUniformLocation(glProg, 'uTime'),
      uWind: gl.getUniformLocation(glProg, 'uWind'),
      uDusk: gl.getUniformLocation(glProg, 'uDusk'),
      uGust: gl.getUniformLocation(glProg, 'uGust'),
      uPtr: gl.getUniformLocation(glProg, 'uPtr'),
      uPtrPower: gl.getUniformLocation(glProg, 'uPtrPower'),
      uTilt: gl.getUniformLocation(glProg, 'uTilt')
    };

    glCanvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      glVersion = 0;
      if (gpuTelemetry) gpuTelemetry.textContent = 'RENDER · CANVAS2D';
      drawFallbackPoster();
    });

    if (gpuTelemetry) {
      gpuTelemetry.textContent = glVersion === 2 ? 'GPU · WEBGL2' : 'GPU · WEBGL1';
    }
    return true;
  }

  function drawFallbackPoster() {
    if (!imgReady || !posterImg || !webglAttempted || glVersion > 0) return;
    const ctx2 = glCanvas.getContext('2d');
    if (!ctx2) return;
    ctx2.drawImage(posterImg, 0, 0, glCanvas.width, glCanvas.height);
    if (duskBlend > 0.01) {
      ctx2.save();
      ctx2.fillStyle = `rgba(34, 24, 58, ${(duskBlend * 0.36).toFixed(3)})`;
      ctx2.fillRect(0, 0, glCanvas.width, glCanvas.height);
      ctx2.restore();
    }
  }

  /* ========================================================================
     5. Genjutsu Canvas-Generative：2D 解析旋度风场 + 零 GC 对象池粒子系统
        含：青金气韵风丝、蒲公英绒毛、落梅花瓣、放飞白燕、暮灯萤点、墨韵划风轨迹
     ======================================================================== */
  function hash2JS(ix, iy) {
    let h = (ix * 374761393 + iy * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise2D(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = hash2JS(ix, iy);
    const b = hash2JS(ix + 1, iy);
    const c = hash2JS(ix, iy + 1);
    const d = hash2JS(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  // 2D 数值旋度流场（与 GPU 端风场保持和谐节奏，令花瓣与绒毛沿连贯气流旋动）
  function curlField(u, v, t) {
    const eps = 0.015;
    const sx = u * 3.8 - t * 0.24;
    const sy = v * 3.8 + t * 0.11;
    const n1 = valueNoise2D(sx, sy + eps);
    const n2 = valueNoise2D(sx, sy - eps);
    const n3 = valueNoise2D(sx + eps, sy);
    const n4 = valueNoise2D(sx - eps, sy);
    return {
      x: (n1 - n2) / (2 * eps),
      y: -(n3 - n4) / (2 * eps)
    };
  }

  function createPool(size, factory) {
    const items = new Array(size);
    for (let i = 0; i < size; i++) {
      items[i] = factory();
      items[i].alive = false;
    }
    let cursor = 0;
    return {
      items,
      acquire() {
        for (let i = 0; i < size; i++) {
          const idx = (cursor + i) % size;
          if (!items[idx].alive) {
            cursor = (idx + 1) % size;
            items[idx].alive = true;
            return items[idx];
          }
        }
        const slot = items[cursor];
        cursor = (cursor + 1) % size;
        slot.alive = true;
        return slot;
      }
    };
  }

  const seedPool = createPool(96, () => ({
    alive: false, u: 0, v: 0, vx: 0, vy: 0, rot: 0, vrot: 0, scale: 1, life: 0, maxLife: 5, phase: 0
  }));

  const petalPool = createPool(52, () => ({
    alive: false, u: 0, v: 0, vx: 0, vy: 0, rot: 0, vrot: 0, rx: 4, ry: 2.2, color: '#E67385', life: 0, maxLife: 5, phase: 0
  }));

  const birdPool = createPool(14, () => ({
    alive: false, u: 0, v: 0, vx: 0, vy: 0, scale: 1, flapSpeed: 9, phase: 0, life: 0, maxLife: 5
  }));

  const ripplePool = createPool(16, () => ({
    alive: false, u: 0, v: 0, r: 0.008, maxR: 0.095, color: '#2B9A8C', life: 0, maxLife: 0.85
  }));

  const sparkPool = createPool(44, () => ({
    alive: false, u: 0, v: 0, vx: 0, vy: 0, r: 1.5, color: '#F0B857', life: 0, maxLife: 1.2
  }));

  // 6 条长弧青金气韵风丝（沿着画面中部插画流场柔缓穿行，避开四周排印留白）
  const wisps = Array.from({ length: 6 }, (_, idx) => ({
    pts: [],
    u: 0.24 + (idx * 0.09) % 0.45,
    v: 0.26 + idx * 0.095,
    life: idx * 0.8,
    maxLife: 4.6 + (idx % 3) * 1.1,
    hue: idx % 2 === 0 ? 'teal' : 'gold'
  }));

  const windTrail = [];

  function spawnSeed(u = 0.53, v = 0.545, burst = false) {
    const s = seedPool.acquire();
    const ang = burst ? (Math.random() * Math.PI * 1.4 - Math.PI * 0.9) : (-0.35 + (Math.random() - 0.5) * 0.7);
    const spd = burst ? (0.042 + Math.random() * 0.085) : (0.014 + Math.random() * 0.024);
    s.u = u + (Math.random() - 0.5) * 0.045;
    s.v = v + (Math.random() - 0.5) * 0.035;
    s.vx = Math.cos(ang) * spd + 0.016;
    s.vy = Math.sin(ang) * spd - 0.011;
    s.rot = (Math.random() - 0.5) * 0.9;
    s.vrot = (Math.random() - 0.5) * 0.8;
    s.scale = 0.72 + Math.random() * 0.56;
    s.life = 0;
    s.maxLife = 4.6 + Math.random() * 4.2;
    s.phase = Math.random() * Math.PI * 2;
  }

  function spawnPetal(u = 0.32, v = 0.20, burst = false) {
    const p = petalPool.acquire();
    p.u = u + (Math.random() - 0.5) * 0.09;
    p.v = v + (Math.random() - 0.5) * 0.04;
    p.vx = (burst ? 0.036 : 0.012) + Math.random() * 0.024;
    p.vy = 0.017 + Math.random() * 0.021;
    p.rot = Math.random() * Math.PI * 2;
    p.vrot = (Math.random() - 0.5) * 2.2;
    p.rx = 3.4 + Math.random() * 2.5;
    p.ry = 2.0 + Math.random() * 1.3;
    p.color = Math.random() > 0.35 ? '#E67385' : '#F4A2AE';
    p.life = 0;
    p.maxLife = 5.0 + Math.random() * 3.8;
    p.phase = Math.random() * Math.PI * 2;
  }

  function spawnBird(u = 0.335, v = 0.675, delay = 0) {
    const b = birdPool.acquire();
    b.u = u;
    b.v = v;
    b.vx = 0.056 + Math.random() * 0.05;
    b.vy = -(0.075 + Math.random() * 0.044);
    b.scale = 0.78 + Math.random() * 0.36;
    b.flapSpeed = 8.5 + Math.random() * 3.0;
    b.phase = Math.random() * Math.PI * 2;
    b.life = -delay;
    b.maxLife = 4.8 + Math.random() * 1.4;
  }

  function spawnRipple(u, v, color = '#2B9A8C') {
    const rp = ripplePool.acquire();
    rp.u = u;
    rp.v = v;
    rp.r = 0.008;
    rp.maxR = 0.095;
    rp.color = color;
    rp.life = 0;
    rp.maxLife = 0.85;
  }

  function spawnSpark(u, v, color = '#F0B857') {
    const sp = sparkPool.acquire();
    sp.u = u + (Math.random() - 0.5) * 0.016;
    sp.v = v + (Math.random() - 0.5) * 0.016;
    sp.vx = (Math.random() - 0.35) * 0.032;
    sp.vy = -(0.008 + Math.random() * 0.024);
    sp.r = 1.2 + Math.random() * 1.7;
    sp.color = color;
    sp.life = 0;
    sp.maxLife = 0.75 + Math.random() * 0.85;
  }

  function triggerFreedomBurst() {
    wind.gustX += 1.4;
    wind.gustY -= 0.45;
    wind.energy = Math.min(1.65, wind.energy + 1.15);
    for (let i = 0; i < 24; i++) spawnSeed(0.53, 0.545, true);
    for (let i = 0; i < 12; i++) spawnPetal(0.32, 0.20, true);
    for (let i = 0; i < 14; i++) spawnSpark(0.53 + (Math.random() - 0.5) * 0.2, 0.52 + (Math.random() - 0.5) * 0.2, i % 2 ? '#4ECBB9' : '#F0B857');
    spawnBird(0.335, 0.675, 0);
    spawnBird(0.34, 0.665, 0.16);
    spawnBird(0.52, 0.165, 0.28);
    spawnRipple(0.53, 0.545, '#D99538');
    spawnRipple(0.335, 0.682, '#2B9A8C');
    playWindSwell(1.2);
    playChime(587.33, 0.038, 2.8, 0.05);
    playChime(739.99, 0.03, 2.8, 0.18);
    playChime(1174.66, 0.026, 3.0, 0.34);
  }

  function drawDandelionSeed(ctx, x, y, scale, rot, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    ctx.strokeStyle = isDusk ? 'rgba(244, 198, 108, 0.92)' : 'rgba(206, 152, 62, 0.88)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.lineTo(0, -6);
    ctx.stroke();

    ctx.fillStyle = isDusk ? '#F0B857' : '#C98A32';
    ctx.beginPath();
    ctx.ellipse(0, 6.2, 1.4, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 248, 230, 0.96)';
    ctx.lineWidth = 0.95;
    for (let i = -3; i <= 3; i++) {
      const a = -Math.PI / 2 + i * 0.34;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(Math.cos(a) * 8.5, -6 + Math.sin(a) * 7.2);
      ctx.stroke();
    }

    ctx.fillStyle = isDusk ? 'rgba(255, 224, 134, 0.9)' : 'rgba(240, 194, 96, 0.72)';
    ctx.beginPath();
    ctx.arc(0, -6, 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawBird(ctx, x, y, scale, flap, angle, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    const wingY = Math.sin(flap) * 7.5;
    ctx.fillStyle = '#FFF9EC';
    ctx.strokeStyle = '#3B8F85';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-8, -7 - wingY, -16, -2 - wingY * 0.8);
    ctx.quadraticCurveTo(-9, 1 - wingY * 0.2, 0, 2.5);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(6, -8 - wingY * 0.9, 14, -4 - wingY * 0.7);
    ctx.quadraticCurveTo(7, 1, 0, 2.5);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#C99A5B';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-2, 2);
    ctx.lineTo(-10, 6);
    ctx.moveTo(-1, 2.5);
    ctx.lineTo(-7, 8);
    ctx.stroke();

    ctx.restore();
  }

  /* ========================================================================
     6. 意象注脚展示 & 交互事件（划动生风 + 点击景物 + 键盘无障碍）
     ======================================================================== */
  function showMotifNote(key) {
    const m = MOTIFS[key];
    if (!m) return;
    liveNoteTag.textContent = m.tag;
    liveNoteHeading.textContent = m.title;
    liveNoteBody.textContent = m.body;

    // 展签轻弹反馈（无障碍减弱动态下自动静音）
    if (liveNoteCard && !prefersReducedMotion) {
      liveNoteCard.classList.remove('is-pulsed');
      void liveNoteCard.offsetWidth;
      liveNoteCard.classList.add('is-pulsed');
    }

    mobileNoteTitle.textContent = `${m.tag} · ${m.title}`;
    mobileNoteBody.textContent = m.body;
    mobileNoteToast.hidden = false;

    motifPins.forEach((p) => p.classList.toggle('is-selected', p.dataset.motif === key));
  }

  function activateMotif(key) {
    showMotifNote(key);
    const m = MOTIFS[key];
    if (!m) return;
    spawnRipple(m.u, m.v, key === 'cage' || key === 'lantern' ? '#2B9A8C' : '#D99538');
    if (key === 'cage') {
      spawnBird(0.335, 0.675, 0);
      spawnBird(0.342, 0.662, 0.18);
      playChime(880.0, 0.036, 2.4, 0);
      playChime(1174.66, 0.028, 2.6, 0.14);
    } else if (key === 'dandelion') {
      for (let i = 0; i < 16; i++) spawnSeed(0.53, 0.545, true);
      wind.gustX += 0.72;
      playWindSwell(0.9);
      playChime(739.99, 0.032, 2.5, 0.04);
    } else if (key === 'swallow') {
      spawnBird(0.54, 0.165, 0);
      for (let i = 0; i < 6; i++) spawnPetal(0.33, 0.20, true);
      playChime(987.77, 0.032, 2.4, 0);
    } else if (key === 'sail') {
      wind.gustX += 1.05;
      wind.energy = Math.min(1.5, wind.energy + 0.8);
      playWindSwell(1.1);
      playChime(587.33, 0.036, 2.8, 0);
    } else if (key === 'lock') {
      for (let i = 0; i < 8; i++) spawnSeed(0.56, 0.45, true);
      for (let i = 0; i < 6; i++) spawnSpark(0.58, 0.46, '#F0B857');
      playChime(659.25, 0.036, 2.6, 0);
    } else if (key === 'lantern') {
      for (let i = 0; i < 5; i++) spawnPetal(0.34, 0.21, false);
      for (let i = 0; i < 8; i++) spawnSpark(0.686, 0.278, '#F6C76B');
      wind.gustX += 0.6;
      playChime(739.99, 0.03, 2.5, 0);
    }
  }

  function dismissHint() {
    if (hintDismissed) return;
    hintDismissed = true;
    gestureHint.classList.add('is-faded');
  }

  function getPointerUV(ev) {
    const rect = posterFrame.getBoundingClientRect();
    return {
      u: Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)),
      v: Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height))
    };
  }

  let prevPtr = null;
  let downPtr = null;
  let downTime = 0;
  let lastDragSeedAt = 0;

  fxCanvas.addEventListener('pointerdown', (ev) => {
    dismissHint();
    const uv = getPointerUV(ev);
    wind.isDown = true;
    prevPtr = uv;
    downPtr = uv;
    downTime = performance.now();
    wind.pointerU = uv.u;
    wind.pointerV = uv.v;
    try { fxCanvas.setPointerCapture(ev.pointerId); } catch (_) {}
  });

  fxCanvas.addEventListener('pointermove', (ev) => {
    const uv = getPointerUV(ev);
    if (!prefersReducedMotion && isMotionPlaying && ev.pointerType === 'mouse') {
      tilt.targetX = (0.5 - uv.v) * 4.4;
      tilt.targetY = (uv.u - 0.5) * 4.8;
    }

    if (!prevPtr) {
      prevPtr = uv;
      return;
    }
    const du = uv.u - prevPtr.u;
    const dv = uv.v - prevPtr.v;
    const speed = Math.hypot(du, dv);
    prevPtr = uv;

    if (speed > 0.002 && (wind.isDown || ev.pointerType === 'mouse')) {
      dismissHint();
      const mult = wind.isDown ? 26 : 11;
      wind.gustX = Math.max(-2.4, Math.min(2.4, wind.gustX + du * mult));
      wind.gustY = Math.max(-1.8, Math.min(1.8, wind.gustY + dv * mult));
      wind.energy = Math.min(1.65, wind.energy + speed * (wind.isDown ? 6.5 : 2.2));
      wind.pointerU = uv.u;
      wind.pointerV = uv.v;
      wind.pointerSpeed = Math.min(1.0, wind.pointerSpeed + speed * 14);

      if (wind.isDown || speed > 0.009) {
        windTrail.push({ u: uv.u, v: uv.v, spd: Math.min(1, speed * 28), life: 0, maxLife: 0.68 });
        if (windTrail.length > 42) windTrail.shift();
        if (Math.random() < 0.36) {
          spawnSpark(uv.u, uv.v, Math.random() > 0.45 ? '#4ECBB9' : '#F0B857');
        }
      }

      const now = performance.now();
      if (wind.isDown && speed > 0.025 && now - lastSwipeSoundAt > 520) {
        lastSwipeSoundAt = now;
        playWindSwell(0.45 + speed * 6);
      }

      if (Math.hypot(uv.u - 0.53, uv.v - 0.545) < 0.12 && now - lastDragSeedAt > 75) {
        lastDragSeedAt = now;
        spawnSeed(0.53, 0.545, true);
        spawnSeed(0.52, 0.55, true);
      }
      if (Math.hypot(uv.u - 0.33, uv.v - 0.20) < 0.1 && now - lastDragSeedAt > 95) {
        lastDragSeedAt = now;
        spawnPetal(uv.u, uv.v, true);
      }
    }
  });

  function finishPointer(ev) {
    if (!wind.isDown) return;
    wind.isDown = false;
    const uv = getPointerUV(ev);
    const moved = downPtr ? Math.hypot(uv.u - downPtr.u, uv.v - downPtr.v) : 1;
    const elapsedTap = performance.now() - downTime;

    if (moved < 0.03 && elapsedTap < 360) {
      let hitKey = null;
      let bestDist = 9;
      Object.entries(MOTIFS).forEach(([k, m]) => {
        const d = Math.hypot(uv.u - m.u, uv.v - m.v);
        if (d < m.r && d < bestDist) {
          bestDist = d;
          hitKey = k;
        }
      });
      if (hitKey) {
        activateMotif(hitKey);
      } else {
        spawnRipple(uv.u, uv.v, '#2B9A8C');
        spawnSeed(uv.u, uv.v, true);
        spawnSpark(uv.u, uv.v, '#F0B857');
        playChime(CHIME_NOTES[Math.floor(Math.random() * CHIME_NOTES.length)], 0.022, 2.2, 0);
      }
    }
    downPtr = null;
  }

  fxCanvas.addEventListener('pointerup', finishPointer);
  fxCanvas.addEventListener('pointercancel', () => { wind.isDown = false; downPtr = null; });
  posterFrame.addEventListener('pointerleave', () => {
    tilt.targetX = 0;
    tilt.targetY = 0;
    prevPtr = null;
  });

  // 意象注脚按钮（支持点击与键盘 Enter/Space）
  motifPins.forEach((pin) => {
    pin.addEventListener('click', (e) => {
      e.stopPropagation();
      dismissHint();
      activateMotif(pin.dataset.motif);
    });
  });

  mobileNoteClose.addEventListener('click', () => {
    mobileNoteToast.hidden = true;
  });

  // 底部美术馆控制条
  btnBurstFreedom.addEventListener('click', () => {
    dismissHint();
    if (!isMotionPlaying) toggleMotion(true);
    triggerFreedomBurst();
  });

  btnWindMode.addEventListener('click', () => {
    isStrongWind = !isStrongWind;
    btnWindMode.setAttribute('aria-pressed', String(isStrongWind));
    windModeLabel.textContent = isStrongWind ? '清风 · 乘风疾行' : '清风 · 柔和';
    wind.baseX = isStrongWind ? 1.05 : 0.42;
    if (isStrongWind) {
      for (let i = 0; i < 10; i++) spawnSeed(0.53, 0.545, true);
      for (let i = 0; i < 6; i++) spawnPetal(0.32, 0.20, true);
      playWindSwell(1.0);
    }
  });

  btnAtmosphere.addEventListener('click', () => {
    isDusk = !isDusk;
    btnAtmosphere.setAttribute('aria-pressed', String(isDusk));
    atmosphereLabel.textContent = isDusk ? '光影 · 暮灯' : '光影 · 晨岚';
    document.body.dataset.atmosphere = isDusk ? 'dusk' : 'morning';
    if (isDusk) {
      for (let i = 0; i < 12; i++) {
        spawnSpark(0.686 + (Math.random() - 0.5) * 0.25, 0.278 + (Math.random() - 0.5) * 0.3, '#F6C76B');
      }
      playChime(659.25, 0.028, 3.0, 0.04);
    } else {
      playChime(880.0, 0.026, 2.6, 0.04);
    }
  });

  btnTogglePins.addEventListener('click', () => {
    pinsVisible = !pinsVisible;
    btnTogglePins.setAttribute('aria-pressed', String(pinsVisible));
    hotspotLayer.hidden = !pinsVisible;
    if (pinsVisible) {
      dismissHint();
      showMotifNote('dandelion');
    } else {
      mobileNoteToast.hidden = true;
    }
  });

  btnToggleAudio.addEventListener('click', () => {
    setAudio(!audioOn);
  });

  function toggleMotion(forcePlay) {
    isMotionPlaying = typeof forcePlay === 'boolean' ? forcePlay : !isMotionPlaying;
    motionLabel.textContent = isMotionPlaying ? '暂停动态' : '继续动态';
    document.body.dataset.motion = isMotionPlaying ? 'playing' : 'paused';
    if (!isMotionPlaying) {
      tilt.targetX = 0;
      tilt.targetY = 0;
      tilt.curX = 0;
      tilt.curY = 0;
      posterFrame.style.transform = '';
    }
  }

  btnToggleMotion.addEventListener('click', () => {
    toggleMotion();
  });

  // 合成并导出当前互动瞬间的高清截帧 PNG
  btnSaveFrame.addEventListener('click', () => {
    if (!imgReady) return;
    const out = document.createElement('canvas');
    out.width = glCanvas.width;
    out.height = glCanvas.height;
    const ctx = out.getContext('2d');
    ctx.drawImage(glCanvas, 0, 0, out.width, out.height);
    ctx.drawImage(fxCanvas, 0, 0, out.width, out.height);
    const link = document.createElement('a');
    link.download = `自由_FREEDOM_${isDusk ? '暮灯版' : '晨岚版'}_动态海报截帧.png`;
    link.href = out.toDataURL('image/png');
    link.click();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && breezeGain && audioCtx) {
      breezeGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.15);
    } else if (!document.hidden && audioOn && breezeGain && audioCtx) {
      breezeGain.gain.setTargetAtTime(0.018, audioCtx.currentTime, 0.3);
    }
  });

  /* ========================================================================
     7. DPR 自适应尺寸同步（ResizeObserver）与 60fps 主渲染循环
     ======================================================================== */
  let cssW = 548;
  let cssH = 775;
  let dpr = 1;

  function resizeCanvases() {
    const rect = posterFrame.getBoundingClientRect();
    cssW = Math.max(260, rect.width);
    cssH = Math.max(360, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);

    if (glCanvas.width !== pw || glCanvas.height !== ph) {
      glCanvas.width = pw;
      glCanvas.height = ph;
      fxCanvas.width = pw;
      fxCanvas.height = ph;
    }
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (glVersion > 0 && gl) {
      gl.viewport(0, 0, pw, ph);
    } else {
      drawFallbackPoster();
    }
  }

  let elapsed = 0;
  let lastTs = performance.now();
  let autoSeedAcc = 0;
  let autoPetalAcc = 0;
  let autoSparkAcc = 0;
  let fpsFrames = 0;
  let fpsAcc = 0;

  function renderFrame(now) {
    requestAnimationFrame(renderFrame);
    const rawDt = (now - lastTs) / 1000;
    const dt = Number.isFinite(rawDt) && rawDt > 0 ? Math.min(rawDt, 0.05) : 0.016;
    lastTs = now;

    if (!imgReady || document.hidden) return;

    // 无论播放与否都平滑过渡晨岚/暮灯氛围
    const targetDusk = isDusk ? 1 : 0;
    duskBlend += (targetDusk - duskBlend) * Math.min(1, dt * 4.5);

    if (isMotionPlaying) {
      elapsed += dt;

      // 弹簧阻尼更新 3D 展框微倾（零抖动）
      const tiltLerp = 1 - Math.exp(-dt * 8.5);
      tilt.curX += (tilt.targetX - tilt.curX) * tiltLerp;
      tilt.curY += (tilt.targetY - tilt.curY) * tiltLerp;
      if (Math.abs(tilt.curX) > 0.01 || Math.abs(tilt.curY) > 0.01) {
        posterFrame.style.transform = `rotateX(${tilt.curX.toFixed(2)}deg) rotateY(${tilt.curY.toFixed(2)}deg)`;
      } else if (posterFrame.style.transform) {
        posterFrame.style.transform = '';
      }

      // 阵风物理衰减
      const decay = Math.exp(-dt * 2.05);
      wind.gustX *= decay;
      wind.gustY *= decay;
      wind.energy *= Math.exp(-dt * 1.55);
      wind.pointerSpeed *= Math.exp(-dt * 4.2);

      const windFactor = (isStrongWind ? 1.72 : 1.0) + wind.energy * 0.65;

      // 同步调整风声底噪滤波频率
      if (audioOn && breezeFilter && audioCtx) {
        const targetFreq = 400 + Math.min(480, windFactor * 165);
        breezeFilter.frequency.setTargetAtTime(targetFreq, audioCtx.currentTime, 0.25);
      }

      // 补充自然飘散的蒲公英、落梅与暮灯萤点
      autoSeedAcc += dt * (isStrongWind ? 2.5 : 1.15);
      if (autoSeedAcc >= 1) {
        autoSeedAcc = 0;
        spawnSeed(0.53, 0.545, false);
      }
      autoPetalAcc += dt * (isStrongWind ? 1.35 : 0.52);
      if (autoPetalAcc >= 1) {
        autoPetalAcc = 0;
        spawnPetal(0.32, 0.20, false);
      }
      if (duskBlend > 0.35) {
        autoSparkAcc += dt * 2.2;
        if (autoSparkAcc >= 1) {
          autoSparkAcc = 0;
          spawnSpark(0.686 + (Math.random() - 0.5) * 0.32, 0.278 + (Math.random() - 0.35) * 0.45, '#F6C76B');
        }
      }

      // 1) WebGL2 局部流体光影绘制（或在纯无 WebGL 设备下刷新 Canvas2D 氛围）
      if (glVersion > 0 && gl) {
        if (glLoc.uRes) gl.uniform2f(glLoc.uRes, glCanvas.width, glCanvas.height);
        gl.uniform1f(glLoc.uTime, elapsed);
        gl.uniform1f(glLoc.uWind, windFactor);
        if (glLoc.uDusk) gl.uniform1f(glLoc.uDusk, duskBlend);
        gl.uniform2f(glLoc.uGust, wind.gustX, wind.gustY);
        gl.uniform2f(glLoc.uPtr, wind.pointerU, wind.pointerV);
        gl.uniform1f(glLoc.uPtrPower, wind.pointerSpeed);
        if (glLoc.uTilt) gl.uniform2f(glLoc.uTilt, tilt.curY * 0.22, -tilt.curX * 0.22);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else {
        drawFallbackPoster();
      }

      // 2) Canvas2D 流场气韵与粒子层
      fxCtx.clearRect(0, 0, cssW, cssH);

      // 2a) 暖灯呼吸光晕（暮灯模式下光晕更为温润丰盈）
      const lx = cssW * 0.686;
      const ly = cssH * 0.278;
      const lRad = cssW * (0.068 + 0.048 * duskBlend + 0.011 * Math.sin(elapsed * 2.3));
      const lg = fxCtx.createRadialGradient(lx, ly, 1, lx, ly, lRad);
      lg.addColorStop(0, `rgba(255, 224, 134, ${(0.24 + 0.26 * duskBlend).toFixed(3)})`);
      lg.addColorStop(0.5, `rgba(248, 186, 82, ${(0.08 + 0.14 * duskBlend).toFixed(3)})`);
      lg.addColorStop(1, 'rgba(248, 186, 82, 0)');
      fxCtx.fillStyle = lg;
      fxCtx.beginPath();
      fxCtx.arc(lx, ly, lRad, 0, Math.PI * 2);
      fxCtx.fill();

      // 2b) 青金气韵风丝（沿 2D 旋度流场穿过中央插画区，赋予空气流动感）
      fxCtx.save();
      fxCtx.lineCap = 'round';
      for (let i = 0; i < wisps.length; i++) {
        const ws = wisps[i];
        ws.life += dt;
        if (ws.life >= ws.maxLife || ws.u > 0.86 || ws.v < 0.14 || ws.v > 0.85) {
          ws.life = 0;
          ws.u = 0.22 + Math.random() * 0.18;
          ws.v = 0.22 + Math.random() * 0.56;
          ws.pts.length = 0;
          continue;
        }
        const cf = curlField(ws.u, ws.v, elapsed);
        ws.u += ((wind.baseX + wind.gustX * 0.55) * 0.11 + cf.x * 0.022) * dt;
        ws.v += ((wind.baseY + wind.gustY * 0.45) * 0.06 + cf.y * 0.022) * dt;
        ws.pts.push({ u: ws.u, v: ws.v });
        if (ws.pts.length > 26) ws.pts.shift();

        if (ws.pts.length >= 4) {
          const env = Math.sin((ws.life / ws.maxLife) * Math.PI);
          const alpha = env * (0.14 + duskBlend * 0.09 + wind.energy * 0.07);
          fxCtx.strokeStyle = ws.hue === 'teal'
            ? `rgba(43, 154, 140, ${alpha.toFixed(3)})`
            : `rgba(232, 174, 72, ${alpha.toFixed(3)})`;
          fxCtx.lineWidth = 1.15;
          fxCtx.beginPath();
          fxCtx.moveTo(ws.pts[0].u * cssW, ws.pts[0].v * cssH);
          for (let j = 1; j < ws.pts.length - 1; j++) {
            const xc = (ws.pts[j].u + ws.pts[j + 1].u) * 0.5 * cssW;
            const yc = (ws.pts[j].v + ws.pts[j + 1].v) * 0.5 * cssH;
            fxCtx.quadraticCurveTo(ws.pts[j].u * cssW, ws.pts[j].v * cssH, xc, yc);
          }
          fxCtx.stroke();
        }
      }
      fxCtx.restore();

      // 2c) 划动墨韵清风轨迹（渐变锥度笔触）
      for (let i = windTrail.length - 1; i >= 0; i--) {
        windTrail[i].life += dt;
        if (windTrail[i].life >= windTrail[i].maxLife) windTrail.splice(i, 1);
      }
      if (windTrail.length >= 2) {
        fxCtx.save();
        fxCtx.lineCap = 'round';
        for (let i = 1; i < windTrail.length; i++) {
          const a = windTrail[i - 1];
          const b = windTrail[i];
          const frac = 1 - b.life / b.maxLife;
          const alpha = frac * (0.34 + duskBlend * 0.14);
          fxCtx.strokeStyle = i % 2 === 0
            ? `rgba(62, 184, 168, ${alpha.toFixed(3)})`
            : `rgba(236, 178, 76, ${(alpha * 0.88).toFixed(3)})`;
          fxCtx.lineWidth = frac * (2.6 + b.spd * 3.4);
          fxCtx.beginPath();
          fxCtx.moveTo(a.u * cssW, a.v * cssH);
          fxCtx.lineTo(b.u * cssW, b.v * cssH);
          fxCtx.stroke();
        }
        fxCtx.restore();
      }

      // 2d) 落梅花瓣（受旋度风场牵引）
      for (let i = 0; i < petalPool.items.length; i++) {
        const p = petalPool.items[i];
        if (!p.alive) continue;
        p.life += dt;
        if (p.life >= p.maxLife || p.u > 1.08 || p.v > 1.05) {
          p.alive = false;
          continue;
        }
        const cf = curlField(p.u, p.v, elapsed);
        const curWindX = (wind.baseX + wind.gustX) * 0.052 + cf.x * 0.015;
        const curWindY = (wind.baseY + wind.gustY) * 0.024 + cf.y * 0.011;
        p.u += (p.vx + curWindX) * dt;
        p.v += (p.vy + curWindY) * dt;
        p.rot += p.vrot * dt;

        const fadeIn = Math.min(1, p.life / 0.45);
        const fadeOut = Math.min(1, (p.maxLife - p.life) / 0.85);
        fxCtx.save();
        fxCtx.translate(p.u * cssW, p.v * cssH);
        fxCtx.rotate(p.rot);
        fxCtx.globalAlpha = fadeIn * fadeOut * 0.82;
        fxCtx.fillStyle = p.color;
        fxCtx.beginPath();
        fxCtx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
        fxCtx.fill();
        fxCtx.restore();
      }

      // 2e) 蒲公英绒毛（沿旋度风场轻盈漂浮）
      for (let i = 0; i < seedPool.items.length; i++) {
        const s = seedPool.items[i];
        if (!s.alive) continue;
        s.life += dt;
        if (s.life >= s.maxLife || s.u > 1.1 || s.u < -0.1 || s.v < -0.1 || s.v > 1.1) {
          s.alive = false;
          continue;
        }
        const cf = curlField(s.u, s.v, elapsed);
        const curWindX = (wind.baseX + wind.gustX) * 0.072 + cf.x * 0.022;
        const curWindY = (wind.baseY + wind.gustY) * 0.042 + cf.y * 0.016;
        s.vx += (curWindX - s.vx) * Math.min(1, dt * 1.45);
        s.vy += (curWindY - 0.014 - s.vy) * Math.min(1, dt * 1.25);
        s.u += s.vx * dt;
        s.v += s.vy * dt;
        s.rot += (cf.x * 0.65 + Math.sin(elapsed * 1.7 + s.phase) * 0.25) * dt;

        const fadeIn = Math.min(1, s.life / 0.35);
        const fadeOut = Math.min(1, (s.maxLife - s.life) / 1.1);
        drawDandelionSeed(fxCtx, s.u * cssW, s.v * cssH, s.scale * (cssW / 540), s.rot, fadeIn * fadeOut * 0.93);
      }

      // 2f) 萤光流金微粒（划风尾迹 & 暮灯暖点）
      for (let i = 0; i < sparkPool.items.length; i++) {
        const sp = sparkPool.items[i];
        if (!sp.alive) continue;
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sp.alive = false;
          continue;
        }
        const cf = curlField(sp.u, sp.v, elapsed);
        sp.u += (sp.vx + cf.x * 0.012 + wind.gustX * 0.02) * dt;
        sp.v += (sp.vy + cf.y * 0.01) * dt;
        const env = Math.sin((sp.life / sp.maxLife) * Math.PI);
        fxCtx.save();
        fxCtx.globalAlpha = env * (0.48 + duskBlend * 0.38);
        fxCtx.fillStyle = sp.color;
        fxCtx.beginPath();
        fxCtx.arc(sp.u * cssW, sp.v * cssH, sp.r, 0, Math.PI * 2);
        fxCtx.fill();
        fxCtx.restore();
      }

      // 2g) 开笼放飞的素白飞燕
      for (let i = 0; i < birdPool.items.length; i++) {
        const b = birdPool.items[i];
        if (!b.alive) continue;
        b.life += dt;
        if (b.life < 0) continue;
        if (b.life >= b.maxLife || b.u > 1.12 || b.v < -0.12) {
          b.alive = false;
          continue;
        }
        b.vx += wind.gustX * 0.04 * dt;
        b.u += b.vx * dt;
        b.v += (b.vy + Math.sin(elapsed * 3.1 + b.phase) * 0.02) * dt;
        const fadeIn = Math.min(1, b.life / 0.28);
        const fadeOut = Math.min(1, (b.maxLife - b.life) / 0.9);
        const heading = Math.atan2(b.vy, b.vx) * 0.38;
        drawBird(fxCtx, b.u * cssW, b.v * cssH, b.scale * (cssW / 520), b.life * b.flapSpeed + b.phase, heading, fadeIn * fadeOut * 0.95);
      }

      // 2h) 轻触波纹
      for (let i = 0; i < ripplePool.items.length; i++) {
        const rp = ripplePool.items[i];
        if (!rp.alive) continue;
        rp.life += dt;
        if (rp.life >= rp.maxLife) {
          rp.alive = false;
          continue;
        }
        const tFrac = rp.life / rp.maxLife;
        const ease = 1 - Math.pow(1 - tFrac, 3);
        const radius = (rp.r + (rp.maxR - rp.r) * ease) * cssW;
        fxCtx.save();
        fxCtx.globalAlpha = (1 - tFrac) * 0.55;
        fxCtx.strokeStyle = rp.color;
        fxCtx.lineWidth = 1.6;
        fxCtx.beginPath();
        fxCtx.arc(rp.u * cssW, rp.v * cssH, radius, 0, Math.PI * 2);
        fxCtx.stroke();
        fxCtx.restore();
      }

      // 3) 桌面端顶部策展遥测（每 450ms 低开销刷新一次）
      fpsFrames++;
      fpsAcc += dt;
      if (fpsAcc >= 0.45) {
        const fps = Math.round(fpsFrames / fpsAcc);
        if (gpuTelemetry && glVersion > 0) {
          gpuTelemetry.textContent = `GPU · WEBGL${glVersion} · ${fps}FPS`;
        }
        if (windTelemetry) {
          const speedMag = Math.hypot(wind.baseX + wind.gustX, wind.baseY + wind.gustY);
          windTelemetry.textContent = `WIND · ${speedMag.toFixed(2)}`;
        }
        fpsFrames = 0;
        fpsAcc = 0;
      }
    } else if (glVersion > 0 && gl) {
      // 暂停动态：保持静态高清画质（仍响应晨岚/暮灯氛围平滑切换）
      if (glLoc.uRes) gl.uniform2f(glLoc.uRes, glCanvas.width, glCanvas.height);
      gl.uniform1f(glLoc.uTime, elapsed);
      gl.uniform1f(glLoc.uWind, 0.0);
      if (glLoc.uDusk) gl.uniform1f(glLoc.uDusk, duskBlend);
      gl.uniform2f(glLoc.uGust, 0, 0);
      gl.uniform2f(glLoc.uPtr, 0.5, 0.5);
      gl.uniform1f(glLoc.uPtrPower, 0.0);
      if (glLoc.uTilt) gl.uniform2f(glLoc.uTilt, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  /* ========================================================================
     8. 加载原画并启动
     ======================================================================== */
  if (prefersReducedMotion) {
    motionLabel.textContent = '继续动态';
    document.body.dataset.motion = 'paused';
  }

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(resizeCanvases);
    ro.observe(posterFrame);
  }
  window.addEventListener('resize', resizeCanvases);

  posterImg = new Image();
  posterImg.onload = () => {
    imgReady = true;
    // 先初始化 WebGL2 上下文，再同步像素尺寸，避免提前触发 2D 降级锁定 canvas 上下文
    initWebGL(posterImg);
    resizeCanvases();
    for (let i = 0; i < 8; i++) {
      spawnSeed(0.53 + Math.random() * 0.16, 0.54 - Math.random() * 0.12, false);
    }
    spawnPetal(0.34, 0.24, false);
    spawnPetal(0.42, 0.30, false);
    requestAnimationFrame(renderFrame);
  };
  posterImg.src = 'assets/poster_freedom.jpg';
})();
