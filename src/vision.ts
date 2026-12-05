import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { attack, type AttackRequest } from './events';
import { ArmGestures, type Landmark } from './gestures';
import { armColors } from './motion';
import type { AttackDirection } from './motion';
import { HorizontalCalibration } from './calibration';

// Keep in sync with package.json: WASM and JS must use the same release.
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export function setupCamera() {
  const video = document.querySelector<HTMLVideoElement>('#camera')!;
  const toggle = document.querySelector<HTMLButtonElement>('#camera-toggle')!;
  const select = document.querySelector<HTMLSelectElement>('#camera-select')!;
  const status = document.querySelector<HTMLElement>('#camera-status')!;
  const placeholder = document.querySelector<HTMLElement>('#camera-placeholder')!;
  const light = document.querySelector<HTMLElement>('#gesture-light')!;
  const sensitivity = document.querySelector<HTMLInputElement>('#sensitivity')!;
  const overlay = document.querySelector<HTMLCanvasElement>('#pose-overlay')!;
  const meter = document.querySelector<HTMLMeterElement>('#motion-meter')!;
  const gestureCount = document.querySelector<HTMLElement>('#gesture-count')!;
  const gestures = new ArmGestures();
  const mode = document.querySelector<HTMLSelectElement>('#gesture-mode')!;
  const rhythm = document.querySelector<HTMLSelectElement>('#gesture-rhythm')!;
  const calibrate = document.querySelector<HTMLButtonElement>('#calibrate')!;
  const summary = document.querySelector<HTMLElement>('#calibration-summary')!;
  const banner = document.querySelector<HTMLElement>('#calibration-banner')!;
  const cue = document.querySelector<HTMLElement>('#calibration-cue')!;
  const progress = document.querySelector<HTMLProgressElement>('#calibration-progress')!;
  const cancel = document.querySelector<HTMLButtonElement>('#calibration-cancel')!;
  const actionStatus = document.querySelector<HTMLElement>('#last-action')!;
  const diagnostic = document.querySelector<HTMLElement>('#gesture-diagnostic')!;
  const gameFeedback = document.querySelector<HTMLElement>('#attack-feedback')!;
  const testAttack = document.querySelector<HTMLButtonElement>('#test-attack')!;
  let calibration: HorizontalCalibration | undefined;
  let calibratedAxis: AttackDirection = { x: 1, y: 0 };
  let exampleAfter = 0;
  let feedback = '';
  let bannerTimeout: number | undefined;
  let stream: MediaStream | undefined;
  let detector: PoseLandmarker | undefined;
  let running = false;
  let frame = 0;
  let lastTime = -1;
  let lastProcess = 0;
  let lastAttack = -Infinity;
  let count = 0;
  let inferenceMs = 0;
  let analysisInterval = 0;

  function sendAttack(motion: AttackRequest) {
    const response = attack(motion);
    gameFeedback.textContent = response?.accepted ? '✓ Le jeu a reçu et déclenché l’attaque.'
      : response?.reason === 'finished' ? 'Partie terminée : clique sur Rejouer.'
      : response?.reason === 'cooldown' ? 'Geste reçu, mais le jeu attend la fin de l’attaque précédente.'
      : 'Le jeu ne répond pas encore : recharge la page.';
    if (response?.accepted) {
      light.classList.add('active');
      window.setTimeout(() => light.classList.remove('active'), 450);
    }
  }

  function applySettings() {
    gestures.configure({
      mode: mode.value === 'free' ? 'free' : 'horizontal',
      rhythm: rhythm.value === 'careful' ? 'careful' : 'rapid',
      singleArm: false,
      axis: calibratedAxis, aspectRatio: (video.videoWidth || 640) / (video.videoHeight || 480),
    });
  }

  function cancelCalibration() {
    calibration = undefined;
    window.clearTimeout(bannerTimeout);
    banner.hidden = true;
    calibrate.textContent = '◎ Calibrer mes gestes';
    mode.disabled = false;
    rhythm.disabled = false;
    applySettings();
  }

  calibrate.addEventListener('click', () => {
    window.clearTimeout(bannerTimeout);
    calibration = new HorizontalCalibration();
    exampleAfter = 0; feedback = ''; progress.value = 0;
    mode.disabled = true; rhythm.disabled = true;
    banner.hidden = false; cancel.hidden = false;
    calibrate.textContent = '◎ Recommencer le calibrage';
    gestures.configure({ mode: 'horizontal', rhythm: 'careful', singleArm: true, axis: { x: 1, y: 0 } });
    cue.textContent = 'Coup 1 / 6 : DROITE →\nMain près du torse, puis coup vers la flèche.';
  });
  cancel.addEventListener('click', cancelCalibration);
  testAttack.addEventListener('click', () => {
    cancelCalibration();
    sendAttack({ x: 1, y: 0, arm: 'right' });
  });
  mode.addEventListener('change', () => applySettings());
  rhythm.addEventListener('change', () => applySettings());
  select.addEventListener('change', () => {
    calibratedAxis = { x: 1, y: 0 };
    summary.textContent = 'Caméra changée : refaire le calibrage.';
    cancelCalibration();
  });

  function updateCalibration(result: ReturnType<ArmGestures['update']>, now: number) {
    if (!calibration) return;
    if (result.triggered && now >= exampleAfter) {
      const accepted = calibration.add(result.rawDirection);
      progress.value = calibration.completed;
      exampleAfter = now + 1400;
      feedback = accepted ? '✓ Bien reçu ! Reviens doucement au repos.' : 'Pas ce sens-là ! Reviens au repos, puis suis la flèche.';
      if (calibration.done) {
        const axis = calibration.axis;
        if (axis) {
          calibratedAxis = axis;
          summary.textContent = '✓ Axe gauche/droite calibré · tes directions et ton rythme sont conservés.';
          cue.textContent = '✓ Calibrage terminé !\nEssaie maintenant dans le jeu.';
        } else {
          cue.textContent = 'Gestes trop différents entre eux.\nRecommence le calibrage avec des coups réguliers.';
        }
        calibration = undefined; mode.disabled = false; rhythm.disabled = false;
        calibrate.textContent = '◎ Refaire le calibrage';
        cancel.hidden = true;
        applySettings();
        bannerTimeout = window.setTimeout(() => { banner.hidden = true; }, 4000);
        return;
      }
    }
    const side = calibration.expected === 1 ? 'DROITE →' : 'GAUCHE ←';
    cue.textContent = !result.visibleArms ? 'Montre tes épaules et au moins une main.'
      : now < exampleAfter ? feedback
      : !result.ready ? `Petite pause…\nNouveau coup dans ${Math.ceil(result.waitMs / 100) / 10} s maximum.`
      : `Coup ${calibration.completed + 1} / 6 : ${side}\nMain près du torse, puis coup vers la flèche.`;
  }

  function drawPose(pose?: Landmark[]) {
    overlay.width = video.videoWidth || 640;
    overlay.height = video.videoHeight || 480;
    const ctx = overlay.getContext('2d')!;
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    if (!pose) return;
    ctx.lineWidth = 5;
    const visible = (i: number) => pose[i] && (pose[i].visibility ?? 0) >= 0.4;
    for (const [a, b] of [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16]]) {
      if (!visible(a) || !visible(b)) continue;
      ctx.strokeStyle = a === 11 && b === 12 ? '#b7ff99' : `#${armColors[a % 2 ? 'left' : 'right'].toString(16)}`;
      ctx.beginPath(); ctx.moveTo(pose[a].x * overlay.width, pose[a].y * overlay.height);
      ctx.lineTo(pose[b].x * overlay.width, pose[b].y * overlay.height); ctx.stroke();
    }
    for (const i of [11, 12, 13, 14, 15, 16]) {
      if (!visible(i)) continue;
      ctx.fillStyle = `#${armColors[i % 2 ? 'left' : 'right'].toString(16)}`;
      ctx.beginPath(); ctx.arc(pose[i].x * overlay.width, pose[i].y * overlay.height, 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
    for (const [i, label] of [[15, 'G'], [16, 'D']] as const) {
      if (!visible(i)) continue;
      const x = pose[i].x * overlay.width;
      const y = pose[i].y * overlay.height - 18;
      // The canvas itself is mirrored by CSS: unmirror labels locally.
      ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1);
      ctx.fillText(label, 0, 0); ctx.restore();
    }
  }

  function stop() {
    running = false;
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
    video.srcObject = null;
    detector?.close(); detector = undefined;
    gestures.reset(); lastTime = -1; lastProcess = 0; lastAttack = -Infinity;
    cancelCalibration(); calibrate.disabled = true;
    drawPose(); meter.value = 0;
    diagnostic.textContent = 'Caméra arrêtée.';
    placeholder.hidden = false;
    light.classList.remove('active');
    toggle.textContent = 'Activer la webcam';
    select.disabled = false;
  }

  async function populateCameras() {
    const selected = stream?.getVideoTracks()[0]?.getSettings().deviceId ?? select.value;
    const devices = await navigator.mediaDevices.enumerateDevices();
    select.replaceChildren(new Option('Caméra par défaut', ''));
    for (const device of devices.filter(device => device.kind === 'videoinput')) {
      select.add(new Option(device.label || `Caméra ${select.length}`, device.deviceId));
    }
    select.value = selected;
  }

  function process(now: number) {
    if (!running || !detector) return;
    try {
      if (!document.hidden && video.readyState >= 2 && video.currentTime !== lastTime && now - lastProcess >= 65) {
        lastTime = video.currentTime;
        analysisInterval = lastProcess ? now - lastProcess : 0;
        lastProcess = now;
        const startInference = performance.now();
        const pose = detector.detectForVideo(video, now).landmarks[0];
        inferenceMs = performance.now() - startInference;
        drawPose(pose);
        const result = gestures.update(pose, now, Number(sensitivity.value));
        meter.value = result.strength;
        const reasons: Record<typeof result.reason, string> = {
          'no-person': 'personne détectée', 'shoulders-hidden': 'épaules insuffisamment visibles',
          'hands-hidden': 'aucune main assez visible', cooldown: 'pause entre deux coups',
          rest: 'réarmement automatique en cours', baseline: 'mesure du point de départ',
          ambiguous: 'deux bras bougent autant', vertical: 'geste trop vertical',
          'not-extending': 'retour vers le corps / pas d’extension : ignoré',
          'too-small': 'mouvement trop petit', 'too-slow': 'mouvement trop lent', triggered: 'geste accepté',
        };
        diagnostic.textContent = `${result.visibleArms} bras suivi(s) · amplitude ${Math.round(result.distanceScore * 100)} % · vitesse ${Math.round(result.speedScore * 100)} %\n${analysisInterval ? (1000 / analysisInterval).toFixed(1) : '—'} analyses/s · calcul ${Math.round(inferenceMs)} ms\n${calibration ? 'Calibrage actif : aucun coup envoyé au jeu' : reasons[result.reason]}`;
        if (calibration) {
          updateCalibration(result, now);
          status.textContent = 'Calibrage en cours : suis les consignes, puis reviens au repos.';
        } else if (result.triggered) {
          lastAttack = now; sendAttack(result.attacks); count += result.attacks.length;
          gestureCount.textContent = `${count} coup${count > 1 ? 's' : ''} · ${result.attacks.length === 2 ? 'les deux bras !' : result.arm === 'right' ? 'bras droit' : 'bras gauche'}`;
        }
        if (!calibration) status.textContent = now - lastAttack < 900 ? '✦ Geste reconnu ! Le héros frappe dans le même sens.'
          : !pose ? 'Personne détectée : place-toi face à la caméra, avec un peu de recul.'
          : !result.visibleArms ? 'Je te vois ! Montre tes épaules et au moins une main.'
          : result.ambiguous ? 'Les deux bras bougent ensemble : essaie un seul bras pour choisir le coup.'
          : !result.ready ? rhythm.value === 'rapid' ? '⚡ Continue ! Les coups peuvent s’enchaîner.'
            : 'Petite pause entre deux coups ; le prochain sera bientôt prêt.'
          : result.verticalIgnored && mode.value === 'horizontal' ? 'Geste trop vertical : essaie un coup latéral gauche ou droite.'
          : result.extensionIgnored ? 'Retour ignoré : repars du torse et éloigne la main pour frapper.'
          : mode.value === 'free' ? '✓ Prêt ! Frappe à gauche, à droite, en haut ou en bas.'
            : '✓ Prêt ! Donne un coup latéral dans le vide.';
        if (calibration) actionStatus.textContent = '◎ Calibrage en cours';
        else if (now - lastAttack >= 900) actionStatus.textContent = !result.visibleArms
          ? '✋ Montre au moins un bras'
          : !result.ready ? rhythm.value === 'rapid' ? '⚡ Enchaîne les coups !' : '✋ Petite pause…'
          : '✦ Prêt pour le prochain coup !';
      }
      frame = requestAnimationFrame(process);
    } catch (error) {
      console.error('Détection interrompue', error);
      stop();
      status.textContent = 'La détection a été interrompue. Réactivez la caméra, ou utilisez F pour la magie.';
    }
  }

  toggle.addEventListener('click', async () => {
    if (running) { stop(); status.textContent = 'Caméra arrêtée. La touche F reste disponible.'; return; }
    toggle.disabled = true; select.disabled = true;
    status.textContent = 'Autorisez la webcam ; chargement du modèle de gestes…';
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('La webcam nécessite localhost ou HTTPS.');
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 640 }, height: { ideal: 480 }, ...(select.value ? { deviceId: { exact: select.value } } : {}) },
      });
      video.srcObject = stream;
      await video.play();
      await populateCameras();
      const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
      const createDetector = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: 'VIDEO' as const, numPoses: 1,
        minPoseDetectionConfidence: 0.4, minPosePresenceConfidence: 0.4, minTrackingConfidence: 0.4,
      });
      try { detector = await createDetector('GPU'); }
      catch (error) {
        console.warn('Accélération GPU indisponible, utilisation du CPU.', error);
        detector = await createDetector('CPU');
      }
      placeholder.hidden = true;
      running = true;
      calibrate.disabled = false;
      applySettings();
      toggle.textContent = 'Arrêter la webcam';
      frame = requestAnimationFrame(process);
    } catch (error) {
      stop();
      const denied = error instanceof DOMException && error.name === 'NotAllowedError';
      status.textContent = denied ? 'Accès refusé. Autorisez la caméra dans Chrome puis réessayez. Le clavier fonctionne toujours.' : `Caméra indisponible : ${error instanceof Error ? error.message : 'erreur inconnue'}. Le clavier fonctionne toujours.`;
      console.error(error);
    } finally { toggle.disabled = false; }
  });
  // Switching cameras is explicit: stop, select the other camera, then start.
  window.addEventListener('pagehide', stop);
  if (navigator.mediaDevices) void populateCameras().catch(() => {});
}
