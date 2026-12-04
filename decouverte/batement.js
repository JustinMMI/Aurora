let pixelRatio, sizeOnScreen, segmentWidth;
let waveformData, displayOffset = 0, lastDrawTime, playStartedAt;

const canvas = document.getElementById("canvas"),
	c = canvas.getContext("2d"),
	ac = new AudioContext(),
	gainNode = new GainNode(ac, {
		gain: 0.5
	}),
	analyser = new AnalyserNode(ac, {
		smoothingTimeConstant: 1,
		fftSize: 2048
	}),
	dataArray = new Uint8Array(analyser.frequencyBinCount);

const resizeCanvas = () => {
	pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
	sizeOnScreen = canvas.getBoundingClientRect();
	if (!sizeOnScreen.width || !sizeOnScreen.height) return;
	canvas.width = Math.round(sizeOnScreen.width * pixelRatio);
	canvas.height = Math.round(sizeOnScreen.height * pixelRatio);
	c.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
	c.fillStyle = "#02091e";
	c.fillRect(0, 0, sizeOnScreen.width, sizeOnScreen.height);
	c.strokeStyle = "#86fff6";
	c.beginPath();
	c.moveTo(0, sizeOnScreen.height / 2);
	c.lineTo(sizeOnScreen.width, sizeOnScreen.height / 2);
	c.stroke();
};

resizeCanvas();
window.addEventListener("resize", resizeCanvas);
new ResizeObserver(resizeCanvas).observe(canvas);

const resumeAudio = () => {
	ac.resume().then(() => {
		waveformData = null;
	}).catch((error) => {
		console.error( error);
	});
};

canvas.addEventListener("click", resumeAudio);
window.addEventListener("pointerdown", resumeAudio, { once: true });
window.addEventListener("keydown", resumeAudio, { once: true });

const createSeamlessWaveform = (samples) => {
	const blendLength = 32;
	const waveform = new Uint8Array(samples.length - blendLength);
	const unblendedLength = samples.length - blendLength * 2;
	for (let i = 0; i < unblendedLength; i += 1) {
		waveform[i] = samples[i + blendLength];
	}
	for (let i = 0; i < blendLength; i += 1) {
		const blend = (i + 1) / (blendLength + 1);
		const tail = samples[samples.length - blendLength + i];
		const head = samples[i];
		waveform[unblendedLength + i] = Math.round(tail * (1 - blend) + head * blend);
	}
	return waveform;
};

const smoothPulse = (phase, start, attackDuration, releaseDuration) => {
	const elapsed = phase - start;
	if (elapsed < 0 || elapsed > attackDuration + releaseDuration) return 0;
	if (elapsed < attackDuration) {
		const progress = elapsed / attackDuration;
		return progress * progress * (3 - 2 * progress);
	}
	const progress = (elapsed - attackDuration) / releaseDuration;
	return 1 - progress * progress * (3 - 2 * progress);
};

const startOscillator = () => {
	const oscillator = new OscillatorNode(ac, {
		type: "sine",
		frequency: 100
	});
	oscillator.connect(gainNode);
	gainNode.connect(analyser);
	analyser.connect(ac.destination);
	oscillator.start();
	waveformData = null;
	displayOffset = 0;
	lastDrawTime = performance.now();
	playStartedAt = lastDrawTime;
	resumeAudio();
	requestAnimationFrame(draw);
};

const draw = () => {
	const now = performance.now();
	const elapsed = (now - lastDrawTime) / 1000;
	lastDrawTime = now;
	if (!waveformData) {
		if (ac.state === "running") {
			analyser.getByteTimeDomainData(dataArray);
		} else {
			const frequency = 100;
			const gain = 0.5;
			for (let i = 0; i < dataArray.length; i += 1) {
				const phase = (i * frequency * Math.PI * 2) / ac.sampleRate;
				const sample = Math.sin(phase);
				dataArray[i] = Math.round(128 + sample * gain * 127);
			}
		}
		waveformData = createSeamlessWaveform(dataArray);
	}
	const timeSinceStart = (now - playStartedAt) / 1000;
	const beatPhase = timeSinceStart % 4.7;
	const primaryBeat = smoothPulse(beatPhase, 0.08, 0.15, 0.35);
	const secondaryBeat = 1.65 * smoothPulse(beatPhase, 0.1, 0.22, 0.58);
	const heartbeatAmplitude = 0.12 + 0.88 * Math.max(primaryBeat, secondaryBeat);
	window.dispatchEvent(new CustomEvent("nova:light-pulse", {
		detail: { amplitude: heartbeatAmplitude, phase: beatPhase }
	}));
	const displaySpeed = 4;
	displayOffset = (displayOffset + (displaySpeed / 100) * ac.sampleRate * elapsed) % waveformData.length;
	segmentWidth = (canvas.width / pixelRatio) / analyser.frequencyBinCount;
	c.fillStyle = "rgba(2, 9, 30, 0.22)";
	c.fillRect(0, 0, canvas.width / pixelRatio, canvas.height / pixelRatio);
	c.strokeStyle = "#86fff6";
	c.beginPath();
	for (let i = 1; i < analyser.frequencyBinCount; i += 1) {
		let x = i * segmentWidth;
		let samplePosition = (i * waveformData.length / analyser.frequencyBinCount + displayOffset) % waveformData.length;
		let sampleIndex = Math.floor(samplePosition);
		let nextSampleIndex = (sampleIndex + 1) % waveformData.length;
		let sampleFraction = samplePosition - sampleIndex;
		let sample = waveformData[sampleIndex] * (1 - sampleFraction) + waveformData[nextSampleIndex] * sampleFraction;
		let v = (128 + (sample - 128) * heartbeatAmplitude) / 128.0;
		let y = (v * canvas.height / pixelRatio) / 2;
		if (i === 1) c.moveTo(x, y);
		else c.lineTo(x, y);
	}
	c.stroke();
	requestAnimationFrame(draw);
};

startOscillator();
