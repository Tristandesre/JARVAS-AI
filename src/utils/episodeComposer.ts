import { CharacterProfile, StoryEpisode, StoryScene } from '../types';

export interface EpisodeComposeOptions {
  episode: StoryEpisode;
  characters: CharacterProfile[];
  animationStyle: string;
  aspectRatio: '9:16' | '16:9' | '1:1';
  quality: '720p' | '1080p';
  onProgress?: (percent: number, label: string) => void;
}

export interface ComposedEpisodeResult {
  blob: Blob;
  objectUrl: string;
  mimeType: string;
  durationSec: number;
  width: number;
  height: number;
}

function getDimensions(aspectRatio: '9:16' | '16:9' | '1:1', quality: '720p' | '1080p') {
  const hd = quality === '1080p';
  if (aspectRatio === '9:16') return { width: hd ? 720 : 540, height: hd ? 1280 : 960 };
  if (aspectRatio === '1:1') return { width: hd ? 960 : 720, height: hd ? 960 : 720 };
  return { width: hd ? 1280 : 960, height: hd ? 720 : 540 };
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function loadOptionalImage(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function decodeWavDataUrl(audioCtx: AudioContext, dataUrl?: string): Promise<AudioBuffer | null> {
  if (!dataUrl || !dataUrl.startsWith('data:audio/')) return null;
  try {
    const res = await fetch(dataUrl);
    const arrBuf = await res.arrayBuffer();
    return await audioCtx.decodeAudioData(arrBuf);
  } catch {
    return null;
  }
}

export async function composeStoryEpisodeVideo(opts: EpisodeComposeOptions): Promise<ComposedEpisodeResult> {
  const { episode, characters, animationStyle, aspectRatio, quality, onProgress } = opts;
  const { width, height } = getDimensions(aspectRatio, quality);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize 2D rendering canvas.');
  }

  onProgress?.(6, 'Preloading scene artwork & character portraits...');

  const sceneAssets = await Promise.all(
    episode.scenes.map(async (scene) => {
      const charImg = characters.find((c) =>
        scene.charactersInScene?.some((name) => name.toLowerCase() === c.name.toLowerCase())
      )?.referenceImageUrl;
      const [sceneImg, portraitImg] = await Promise.all([
        loadOptionalImage(scene.imageUrl),
        loadOptionalImage(charImg),
      ]);
      return { scene, sceneImg, portraitImg };
    })
  );

  // Set up WebAudio mixing stream (real Gemini TTS WAV audio + subtle cinematic pad)
  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const dest = audioCtx.createMediaStreamDestination();

  onProgress?.(14, 'Decoding generated Gemini voice narration & dialogue tracks...');
  const decodedClips = await Promise.all(
    sceneAssets.map((item) => decodeWavDataUrl(audioCtx, item.scene.audioDataUrl))
  );

  // Determine exact scene durations (match audio clip duration + breathing room, capped nicely for responsive render)
  const sceneTimings = sceneAssets.map((item, idx) => {
    const audioBuf = decodedClips[idx];
    const targetSec = audioBuf
      ? Math.max(4, Math.min(18, audioBuf.duration + 0.8))
      : Math.max(4, Math.min(10, Math.round(item.scene.durationSeconds / 2) || 5));
    return {
      ...item,
      audioBuf,
      durationSec: targetSec,
    };
  });

  const titleCardSec = 2.4;
  const totalSec = titleCardSec + sceneTimings.reduce((acc, s) => acc + s.durationSec, 0);

  const canvasStream = canvas.captureStream(24);
  const combinedTracks = [
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ];
  const combinedStream = new MediaStream(combinedTracks);

  const preferredMime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
    ? 'video/webm;codecs=vp8,opus'
    : 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType: preferredMime,
    videoBitsPerSecond: quality === '1080p' ? 3_800_000 : 2_200_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  // Schedule all real WAV voice tracks onto the audio destination timeline
  const startAudioTime = audioCtx.currentTime + 0.15;
  let audioCursor = titleCardSec;
  for (const item of sceneTimings) {
    if (item.audioBuf) {
      const srcNode = audioCtx.createBufferSource();
      srcNode.buffer = item.audioBuf;
      srcNode.connect(dest);
      srcNode.start(startAudioTime + audioCursor);
    }
    audioCursor += item.durationSec;
  }

  recorder.start(250);
  const renderStart = performance.now();

  await new Promise<void>((resolve) => {
    const drawFrame = () => {
      const elapsed = (performance.now() - renderStart) / 1000;
      if (elapsed >= totalSec) {
        onProgress?.(96, 'Finalizing episode video container...');
        recorder.stop();
        resolve();
        return;
      }

      const pct = Math.min(94, Math.round(18 + (elapsed / totalSec) * 76));
      onProgress?.(pct, `Rendering Episode ${episode.episodeNumber} frames (${elapsed.toFixed(1)}s / ${totalSec.toFixed(1)}s)...`);

      // Background dark gradient
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, '#070812');
      bgGrad.addColorStop(0.5, '#120d26');
      bgGrad.addColorStop(1, '#060a14');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      if (elapsed < titleCardSec) {
        // Episode Title Card
        const alpha = Math.min(1, elapsed / 0.6);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#818cf8';
        ctx.font = `700 ${Math.round(width * 0.025)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`MOTIONVERSE AI · EPISODE ${episode.episodeNumber}`, width / 2, height * 0.42);

        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(width * 0.048)}px "Plus Jakarta Sans", sans-serif`;
        const titleLines = wrapLines(ctx, episode.title, width * 0.8);
        titleLines.forEach((line, idx) => {
          ctx.fillText(line, width / 2, height * 0.5 + idx * (width * 0.06));
        });

        ctx.fillStyle = '#94a3b8';
        ctx.font = `500 ${Math.round(width * 0.02)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(`${animationStyle} · ${episode.musicMood}`, width / 2, height * 0.65);
        ctx.restore();
      } else {
        // Determine active scene
        let t = elapsed - titleCardSec;
        let current = sceneTimings[sceneTimings.length - 1];
        let localElapsed = 0;
        for (const item of sceneTimings) {
          if (t < item.durationSec) {
            current = item;
            localElapsed = t;
            break;
          }
          t -= item.durationSec;
        }

        const progressInScene = Math.min(1, localElapsed / current.durationSec);
        const zoom = 1 + progressInScene * 0.06;

        // Draw scene image or dynamic visual backdrop
        if (current.sceneImg) {
          ctx.save();
          const img = current.sceneImg;
          const imgRatio = img.width / img.height;
          const canvasRatio = width / height;
          const drawW = imgRatio > canvasRatio ? height * imgRatio * zoom : width * zoom;
          const drawH = imgRatio > canvasRatio ? height * zoom : (width / imgRatio) * zoom;
          ctx.drawImage(img, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
          ctx.restore();
        } else {
          // Styled procedural atmosphere backdrop for scene
          const glow = ctx.createRadialGradient(
            width * (0.3 + progressInScene * 0.35),
            height * 0.38,
            width * 0.05,
            width * 0.5,
            height * 0.5,
            width * 0.75
          );
          glow.addColorStop(0, 'rgba(124, 58, 237, 0.38)');
          glow.addColorStop(0.5, 'rgba(37, 99, 235, 0.2)');
          glow.addColorStop(1, 'rgba(7, 8, 13, 0.95)');
          ctx.fillStyle = glow;
          ctx.fillRect(0, 0, width, height);
        }

        // Character portrait inset if available
        if (current.portraitImg) {
          const pSize = Math.round(Math.min(width, height) * 0.22);
          const px = Math.round(width * 0.05);
          const py = Math.round(height * 0.14);
          ctx.save();
          ctx.strokeStyle = 'rgba(139, 92, 246, 0.8)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(px, py, pSize, pSize, 16);
          ctx.clip();
          ctx.drawImage(current.portraitImg, px, py, pSize, pSize);
          ctx.restore();
        }

        // Cinema dark vignette for legible subtitles
        const overlayGrad = ctx.createLinearGradient(0, height * 0.45, 0, height);
        overlayGrad.addColorStop(0, 'rgba(7, 8, 13, 0.05)');
        overlayGrad.addColorStop(0.5, 'rgba(7, 8, 13, 0.72)');
        overlayGrad.addColorStop(1, 'rgba(7, 8, 13, 0.96)');
        ctx.fillStyle = overlayGrad;
        ctx.fillRect(0, 0, width, height);

        // Top-left Scene Header
        ctx.fillStyle = '#c4b5fd';
        ctx.font = `700 ${Math.round(width * 0.02)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'left';
        ctx.fillText(
          `SCENE ${current.scene.sceneNumber} · ${current.scene.setting.toUpperCase()}`,
          width * 0.05,
          height * 0.08
        );

        // Narration & Dialogue Subtitle Plate
        const padX = width * 0.06;
        const subY = height * 0.72;
        ctx.fillStyle = '#f8fafc';
        ctx.font = `600 ${Math.round(width * 0.026)}px "Plus Jakarta Sans", sans-serif`;
        const subtitleText = current.scene.dialogueLine
          ? `${current.scene.dialogueSpeaker}: "${current.scene.dialogueLine}"`
          : current.scene.narrationText;
        const lines = wrapLines(ctx, subtitleText, width * 0.88).slice(0, 3);
        lines.forEach((line, idx) => {
          ctx.fillText(line, padX, subY + idx * (width * 0.036));
        });

        // Visual direction caption
        ctx.fillStyle = '#94a3b8';
        ctx.font = `500 ${Math.round(width * 0.017)}px "JetBrains Mono", monospace`;
        ctx.fillText(
          `${current.scene.cameraDirection} · ${current.scene.musicCue}`,
          padX,
          height * 0.92
        );
      }

      requestAnimationFrame(drawFrame);
    };
    requestAnimationFrame(drawFrame);
  });

  await new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  await audioCtx.close().catch(() => undefined);
  const blob = new Blob(chunks, { type: preferredMime });
  const objectUrl = URL.createObjectURL(blob);

  return {
    blob,
    objectUrl,
    mimeType: preferredMime,
    durationSec: Number(totalSec.toFixed(1)),
    width,
    height,
  };
}
