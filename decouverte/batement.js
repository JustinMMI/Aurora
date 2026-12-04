const canvas = document.getElementById("canvas");
const context = canvas?.getContext("2d");

if (canvas && context) {
  const cycleDuration = 4.7;
  const sampleCount = 1024;
  const waveform = new Uint8Array(sampleCount);
  let dataArray = new Uint8Array(sampleCount);

  let pixelRatio = 1;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let displayOffset = 0;
  let lastFrameTime = performance.now();
  let animationTime = 0;
  let displaySpeed = 1;
  let paused = false;
  let markerPosition = null;
  let markerPinned = false;
  let muted = true;
  const pauseButton = document.getElementById("signal-toggle");
  const muteButton = document.getElementById("signal-mute");
  const clearMarkerButton = document.getElementById("signal-marker-clear");
  const speedButtons = [...document.querySelectorAll("[data-signal-speed]")];
  let audioContext = null;
  let analyser = null;
  let oscillator = null;
  let audioGain = null;

  for (let index = 0; index < sampleCount; index += 1) {
    waveform[index] = Math.round(128 + Math.sin((index / sampleCount) * Math.PI * 8) * 63);
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;

    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvasWidth = bounds.width;
    canvasHeight = bounds.height;
    canvas.width = Math.round(canvasWidth * pixelRatio);
    canvas.height = Math.round(canvasHeight * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.fillStyle = "#02091e";
    context.fillRect(0, 0, canvasWidth, canvasHeight);
  }

  function smoothPulse(phase, start, attackDuration, releaseDuration) {
    const elapsed = phase - start;
    if (elapsed < 0 || elapsed > attackDuration + releaseDuration) return 0;

    if (elapsed < attackDuration) {
      const progress = elapsed / attackDuration;
      return progress * progress * (3 - 2 * progress);
    }

    const progress = (elapsed - attackDuration) / releaseDuration;
    return 1 - progress * progress * (3 - 2 * progress);
  }

  function unlockAudio() {
    if (audioContext) {
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
      return;
    }

    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return;

    try {
      audioContext = new AudioContextConstructor();
      analyser = audioContext.createAnalyser();
      analyser.fftSize = sampleCount * 2;
      analyser.smoothingTimeConstant = 1;
      dataArray = new Uint8Array(analyser.frequencyBinCount);

      audioGain = audioContext.createGain();
      audioGain.gain.value = muted ? 0 : 0.5;
      oscillator = audioContext.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = 100;
      oscillator.connect(audioGain);
      audioGain.connect(analyser);
      analyser.connect(audioContext.destination);
      oscillator.start();
      audioContext.resume().catch(() => {});
    } catch (error) {
      audioContext = null;
      analyser = null;
      oscillator = null;
      audioGain = null;
      console.warn("Audio facultatif indisponible; l’oscilloscope visuel reste actif.", error);
    }
  }

  function drawFrame(now) {
    requestAnimationFrame(drawFrame);

    if (!canvasWidth || !canvasHeight) {
      resizeCanvas();
      if (!canvasWidth || !canvasHeight) return;
    }

    const elapsed = Math.min((now - lastFrameTime) / 1000, 0.1);
    lastFrameTime = now;

    if (audioContext?.state === "running" && analyser) {
      analyser.getByteTimeDomainData(dataArray);
      waveform.set(dataArray.subarray(0, sampleCount));
    }

    if (!paused) animationTime += elapsed;
    const beatPhase = animationTime % cycleDuration;
    const primaryBeat = smoothPulse(beatPhase, 0.08, 0.15, 0.35);
    const secondaryBeat = 1.65 * smoothPulse(beatPhase, 0.1, 0.22, 0.58);
    const pulse = Math.max(primaryBeat, secondaryBeat);
    const heartbeatAmplitude = 0.12 + 0.88 * pulse;

    if (!paused) {
      window.dispatchEvent(new CustomEvent("nova:light-pulse", {
        detail: { amplitude: heartbeatAmplitude, phase: beatPhase },
      }));
      displayOffset = (displayOffset + elapsed * sampleCount * 0.16 * displaySpeed) % sampleCount;
    }

    context.fillStyle = "rgba(2, 9, 30, 0.22)";
    context.fillRect(0, 0, canvasWidth, canvasHeight);
    context.strokeStyle = "#86fff6";
    context.lineWidth = 1.5;
    context.beginPath();

    const segmentWidth = canvasWidth / sampleCount;
    for (let index = 0; index < sampleCount; index += 1) {
      const samplePosition = (index + displayOffset) % sampleCount;
      const sampleIndex = Math.floor(samplePosition);
      const nextSampleIndex = (sampleIndex + 1) % sampleCount;
      const fraction = samplePosition - sampleIndex;
      const sample = waveform[sampleIndex] * (1 - fraction) + waveform[nextSampleIndex] * fraction;
      const normalized = (128 + (sample - 128) * heartbeatAmplitude) / 128;
      const y = (normalized * canvasHeight) / 2;
      const x = index * segmentWidth;

      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }

    context.stroke();

    if (markerPosition !== null) {
      const markerX = markerPosition * canvasWidth;
      context.strokeStyle = "rgba(255, 239, 197, .55)";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(markerX, 0);
      context.lineTo(markerX, canvasHeight);
      context.stroke();
    }
  }

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  if ("ResizeObserver" in window) new ResizeObserver(resizeCanvas).observe(canvas);
  window.addEventListener("pointerdown", unlockAudio, { once: true });
  window.addEventListener("keydown", unlockAudio, { once: true });
  canvas.addEventListener("click", unlockAudio);
  canvas.addEventListener("pointermove", (event) => {
    if (markerPinned) return;
    const bounds = canvas.getBoundingClientRect();
    markerPosition = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
  });
  canvas.addEventListener("pointerleave", () => {
    if (!markerPinned) markerPosition = null;
  });
  canvas.addEventListener("click", (event) => {
    const bounds = canvas.getBoundingClientRect();
    markerPosition = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    markerPinned = true;
    clearMarkerButton.disabled = false;
  });

  clearMarkerButton?.addEventListener("click", () => {
    markerPinned = false;
    markerPosition = null;
    clearMarkerButton.disabled = true;
  });

  pauseButton?.addEventListener("click", () => {
    paused = !paused;
    pauseButton.textContent = paused ? "Reprendre" : "Pause";
    pauseButton.setAttribute("aria-pressed", String(paused));
    lastFrameTime = performance.now();
  });

  muteButton?.addEventListener("click", () => {
    muted = !muted;
    muteButton.textContent = muted ? "Son : muet" : "Son : actif";
    muteButton.setAttribute("aria-pressed", String(muted));
    muteButton.classList.toggle("is-active", muted);

    if (!muted) unlockAudio();
    if (audioGain && audioContext) {
      audioGain.gain.setTargetAtTime(
        muted ? 0 : 0.5,
        audioContext.currentTime,
        0.025,
      );
    }
  });

  speedButtons.forEach((button) => {
    button.addEventListener("click", () => {
      displaySpeed = Number(button.dataset.signalSpeed) || 1;
      speedButtons.forEach((speedButton) => {
        const selected = speedButton === button;
        speedButton.classList.toggle("is-active", selected);
        speedButton.setAttribute("aria-pressed", String(selected));
      });
    });
  });

  requestAnimationFrame(drawFrame);
}
