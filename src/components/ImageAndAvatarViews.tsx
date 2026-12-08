import React, { useState, useRef } from 'react';
import {
  Image as ImageIcon,
  Wand2,
  Sparkles,
  Upload,
  Download,
  UserCheck,
  Volume2,
  Film,
  Send,
  AlertCircle,
  CheckCircle2,
  Cpu,
} from 'lucide-react';
import { LocalAssetItem, VaultMediaItem, VoiceOption } from '../types';
import { apiFetch, fileToDataUrl } from '../utils/apiClient';
import { STUDIO_CHARACTERS } from '../data/choreographyCatalog';

interface ImageGenerationViewProps {
  localAssets: LocalAssetItem[];
  onAddAsset: (asset: Omit<LocalAssetItem, 'id' | 'createdAt'>) => void;
  onAddNotification: (title: string, detail: string, category?: 'render' | 'publish' | 'system') => void;
}

export const ImageGenerationView: React.FC<ImageGenerationViewProps> = ({
  localAssets,
  onAddAsset,
  onAddNotification,
}) => {
  const [prompt, setPrompt] = useState(
    'Editorial 35mm portrait of a dancer standing on a wet studio stage under soft rim lighting, sharp eyes, realistic fabric folds'
  );
  const [negativePrompt, setNegativePrompt] = useState('cartoon, illustration, plastic skin, blurry');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
  const [generatedImages, setGeneratedImages] = useState<Array<{ url: string; prompt: string; createdAt: string }>>([]);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [providerMsg, setProviderMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const refUploadRef = useRef<HTMLInputElement>(null);

  const handleEnhance = async () => {
    if (!prompt.trim() || isEnhancing) return;
    setIsEnhancing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/production/enhance-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, mode: 'image', style: 'Photorealistic 35mm cinema still' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Prompt enhancement failed.');
      setPrompt(data.enhancedPrompt || prompt);
      if (data.negativePrompt) setNegativePrompt(data.negativePrompt);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Prompt enhancer failed.');
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleGenerateImage = async () => {
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);
    setErrorMsg(null);
    setProviderMsg(null);
    try {
      const res = await fetch('/api/production/generate-visual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, negativePrompt, aspectRatio }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (res.status === 402 || data.code === 'IMAGE_PROVIDER_NOT_CONFIGURED') {
          setProviderMsg(data.error);
        } else {
          setErrorMsg(data.error || 'Image generation failed.');
        }
        return;
      }
      setGeneratedImages((prev) => [{ url: data.imageUrl, prompt, createdAt: new Date().toISOString() }, ...prev]);
      onAddAsset({
        kind: 'image',
        name: prompt.slice(0, 36) || 'Generated Cinema Still',
        folder: 'Generated Assets',
        source: 'generated',
        url: data.imageUrl,
      });
      onAddNotification('Image Generated', 'Flux Schnell render saved to My Assets.', 'render');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Image generation error.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUploadImage = async (file?: File) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    onAddAsset({
      kind: 'image',
      name: file.name,
      folder: 'Reference Files',
      source: 'uploaded',
      url: dataUrl,
    });
  };

  const imageAssets = localAssets.filter((a) => a.kind === 'image');

  return (
    <div className="space-y-6 animate-fadeIn">
      <section className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-[11px] font-mono text-cyan-300 uppercase tracking-wider">
            Flux Schnell Still Engine · MotionVerse AI
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            Photorealistic Frame &amp; Character Concept Studio
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Generate reference frames for Image-to-Video or upload custom photography directly into My Assets.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={refUploadRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => handleUploadImage(e.target.files?.[0])}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => refUploadRef.current?.click()}
            className="px-4 py-2 text-xs font-semibold text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 rounded-xl flex items-center gap-1.5 min-h-[40px]"
          >
            <Upload className="w-3.5 h-3.5 text-cyan-400" />
            <span>Upload Reference Photo</span>
          </button>
        </div>
      </section>

      {providerMsg && (
        <div className="p-4 rounded-2xl bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-3">
          <Cpu className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <div className="flex-1">{providerMsg}</div>
          <button type="button" onClick={() => setProviderMsg(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <section className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-semibold text-slate-300">Visual Frame Prompt</label>
          <button
            type="button"
            onClick={handleEnhance}
            disabled={isEnhancing}
            className="px-3 py-1.5 text-xs font-semibold text-cyan-200 bg-cyan-950/40 border border-cyan-500/35 rounded-lg flex items-center gap-1.5"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>{isEnhancing ? 'Enhancing...' : 'Enhance Prompt'}</span>
          </button>
        </div>

        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="w-full px-4 py-3 text-sm bg-[#07090f] border border-white/10 rounded-xl text-white focus:outline-none focus:border-indigo-500"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="text-[11px] font-mono text-slate-400 block mb-1">Negative Prompt</label>
            <input
              type="text"
              value={negativePrompt}
              onChange={(e) => setNegativePrompt(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#07090f] border border-white/10 rounded-xl text-slate-300"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as any)}
              className="px-3 py-2.5 text-xs font-mono bg-[#07090f] border border-white/10 rounded-xl text-white min-h-[42px]"
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
            </select>

            <button
              type="button"
              onClick={handleGenerateImage}
              disabled={isGenerating}
              className="flex-1 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-cyan-500 rounded-xl flex items-center justify-center gap-1.5 min-h-[42px] whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isGenerating ? 'Generating...' : 'Generate Image'}</span>
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-bold text-white">
          Studio Stills &amp; Uploaded Images ({generatedImages.length + imageAssets.length})
        </h3>
        {generatedImages.length === 0 && imageAssets.length === 0 ? (
          <div className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-8 text-center text-xs text-slate-400">
            Generated Flux renders or uploaded reference images will appear here.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {generatedImages.map((img, i) => (
              <div key={`gen_${i}`} className="rounded-2xl bg-[#0d1018] border border-white/[0.08] overflow-hidden">
                <div className="aspect-video bg-black">
                  <img src={img.url} alt={img.prompt} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                </div>
                <div className="p-3 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-300 truncate">{img.prompt}</span>
                  <a
                    href={img.url}
                    download={`motionverse_frame_${i}.webp`}
                    className="px-2.5 py-1 bg-white/10 rounded-lg text-white shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
            {imageAssets.map((asset) => (
              <div key={asset.id} className="rounded-2xl bg-[#0d1018] border border-white/[0.08] overflow-hidden">
                <div className="aspect-video bg-black">
                  <img src={asset.url} alt={asset.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                </div>
                <div className="p-3 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-200 font-medium truncate">{asset.name}</span>
                  <span className="text-[10px] font-mono text-slate-400 uppercase">{asset.source}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

interface AIAvatarViewProps {
  onRefreshVault: () => Promise<void> | void;
  onOpenPublishModal: (item: VaultMediaItem) => void;
  onAddNotification: (title: string, detail: string, category?: 'render' | 'publish' | 'system') => void;
}

const VOICES: VoiceOption[] = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];

export const AIAvatarView: React.FC<AIAvatarViewProps> = ({
  onRefreshVault,
  onOpenPublishModal,
  onAddNotification,
}) => {
  const [portraitSrc, setPortraitSrc] = useState<string>(STUDIO_CHARACTERS[0].imagePath);
  const [avatarName, setAvatarName] = useState('Sarah · Studio Presenter');
  const [scriptText, setScriptText] = useState(
    'Welcome to MotionVerse AI. Upload any still portrait and voice track to produce synchronized presenter clips with cinema-grade lighting.'
  );
  const [voiceName, setVoiceName] = useState<VoiceOption>('Kore');
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '16:9' | '1:1'>('9:16');

  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [composedResult, setComposedResult] = useState<{ url: string; vaultItem?: VaultMediaItem } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const portraitInputRef = useRef<HTMLInputElement>(null);

  const handleSynthesizeVoice = async () => {
    if (!scriptText.trim() || isSynthesizing) return;
    setIsSynthesizing(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await fetch('/api/story/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: scriptText,
          voiceName,
          style: 'Natural film presenter voice',
          mode: 'single',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Voice synthesis failed.');
      setAudioDataUrl(data.dataUrl);
      setNoticeMsg(`Real WAV voice audio synthesized with ${voiceName}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to generate voice audio.');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleExportAvatarVideo = async () => {
    if (isExporting || !audioDataUrl) return;
    setIsExporting(true);
    setErrorMsg(null);

    try {
      const width = aspectRatio === '9:16' ? 720 : aspectRatio === '1:1' ? 720 : 1280;
      const height = aspectRatio === '9:16' ? 1280 : aspectRatio === '1:1' ? 720 : 720;

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable.');

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Failed to load presenter image.'));
        el.src = portraitSrc;
      });

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioCtx();
      const dest = audioCtx.createMediaStreamDestination();

      const resp = await fetch(audioDataUrl);
      const arrBuf = await resp.arrayBuffer();
      const decoded = await audioCtx.decodeAudioData(arrBuf);
      const durationSec = Math.max(3, Math.ceil(decoded.duration));

      const source = audioCtx.createBufferSource();
      source.buffer = decoded;
      source.connect(dest);

      const canvasStream = canvas.captureStream(24);
      const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ]);

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';
      const recorder = new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 3_500_000 });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });

      recorder.start(250);
      source.start();

      const startMs = performance.now();
      const totalMs = durationSec * 1000;

      await new Promise<void>((resolve) => {
        const tick = () => {
          const elapsed = performance.now() - startMs;
          const t = elapsed / 1000;
          const zoom = 1 + 0.04 * (elapsed / totalMs);

          ctx.fillStyle = '#06070a';
          ctx.fillRect(0, 0, width, height);

          const scale = Math.max(width / img.width, height / img.height) * zoom;
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);

          // Subtle lower-third cinema caption bar
          ctx.fillStyle = 'rgba(6, 7, 10, 0.72)';
          ctx.fillRect(0, height - 110, width, 110);
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 16px monospace';
          ctx.fillText(avatarName.toUpperCase(), 32, height - 72);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '15px sans-serif';
          ctx.fillText(scriptText.slice(0, 74) + (scriptText.length > 74 ? '...' : ''), 32, height - 42);

          // Live subtle voice waveform pulse bar
          const barW = Math.min(width - 64, Math.abs(Math.sin(t * 7)) * (width * 0.45) + 40);
          ctx.fillStyle = 'rgba(139, 92, 246, 0.75)';
          ctx.fillRect(32, height - 22, barW, 3);

          if (elapsed < totalMs) {
            requestAnimationFrame(tick);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(tick);
      });

      recorder.stop();
      source.stop();
      const blob = await donePromise;
      await audioCtx.close();

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to encode WebM blob.'));
        reader.readAsDataURL(blob);
      });

      const saveRes = await apiFetch('/api/media/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoDataUrl: dataUrl,
          durationSec,
          aspectRatio,
          sourceEngine: 'avatar-composer',
          title: `AI Avatar · ${avatarName}`,
        }),
      });
      const saveJson = await saveRes.json();
      const vaultItem: VaultMediaItem | undefined = saveJson?.item;

      setComposedResult({ url: URL.createObjectURL(blob), vaultItem });
      setNoticeMsg(`Composed ${durationSec}s AI Avatar video and saved to vault.`);
      onAddNotification('AI Avatar Video Ready', `${avatarName} (${durationSec}s) saved to vault.`, 'render');
      await onRefreshVault();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to export avatar video.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <section className="rounded-2xl bg-[#0d1018] border border-white/[0.08] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-[11px] font-mono text-cyan-300 uppercase tracking-wider">
            AI Avatar Studio · Portrait + Gemini TTS Presenter Composer
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            Create Voiced Presenter &amp; Character Avatar Videos
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Select or upload a presenter photo, synthesize real WAV speech audio, and export a synced video ready for social publishing.
          </p>
        </div>
      </section>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400" />
            <span>{errorMsg}</span>
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {noticeMsg && (
        <div className="p-4 rounded-xl bg-emerald-950/35 border border-emerald-500/35 text-xs text-emerald-200 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{noticeMsg}</span>
          </span>
          <button type="button" onClick={() => setNoticeMsg(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl bg-[#0d1018] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-cyan-400" />
              <span>Avatar Portrait</span>
            </span>
            <button
              type="button"
              onClick={() => portraitInputRef.current?.click()}
              className="text-xs font-semibold text-indigo-300 hover:text-indigo-200"
            >
              Upload Custom
            </button>
            <input
              ref={portraitInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setPortraitSrc(await fileToDataUrl(f));
              }}
              className="hidden"
            />
          </div>

          <div className="aspect-[4/3] rounded-xl bg-black border border-white/10 overflow-hidden">
            <img src={portraitSrc} alt={avatarName} className="w-full h-full object-contain" />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto">
            {STUDIO_CHARACTERS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setPortraitSrc(ch.imagePath);
                  setAvatarName(`${ch.name} · ${ch.tag}`);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] border whitespace-nowrap ${
                  portraitSrc === ch.imagePath
                    ? 'bg-indigo-600/30 border-indigo-400 text-white font-semibold'
                    : 'bg-[#07090f] border-white/10 text-slate-400'
                }`}
              >
                {ch.name}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-[#0d1018] border border-white/[0.08] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">Presenter Label</label>
              <input
                type="text"
                value={avatarName}
                onChange={(e) => setAvatarName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#07090f] border border-white/10 rounded-xl text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">Voice Actor</label>
              <select
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value as VoiceOption)}
                className="w-full px-3 py-2 text-xs bg-[#07090f] border border-white/10 rounded-xl text-white"
              >
                {VOICES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">Output Format</label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as any)}
                className="w-full px-3 py-2 text-xs font-mono bg-[#07090f] border border-white/10 rounded-xl text-white"
              >
                <option value="9:16">9:16 Vertical</option>
                <option value="16:9">16:9 Widescreen</option>
                <option value="1:1">1:1 Square</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1.5">Avatar Dialogue Script</label>
            <textarea
              rows={4}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#07090f] border border-white/10 rounded-xl text-white leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSynthesizeVoice}
              disabled={isSynthesizing}
              className="px-4 py-2.5 text-xs font-bold text-cyan-200 bg-cyan-950/50 hover:bg-cyan-900/60 border border-cyan-500/40 rounded-xl flex items-center gap-1.5 min-h-[42px]"
            >
              <Volume2 className="w-4 h-4" />
              <span>{isSynthesizing ? 'Synthesizing WAV...' : '1. Synthesize Voice Audio'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportAvatarVideo}
              disabled={isExporting || !audioDataUrl}
              className="px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-indigo-600 rounded-xl flex items-center gap-1.5 min-h-[42px] disabled:opacity-50"
            >
              <Film className="w-4 h-4" />
              <span>{isExporting ? 'Composing Video...' : '2. Compose Avatar Video'}</span>
            </button>
          </div>

          {audioDataUrl && <audio controls src={audioDataUrl} className="w-full h-10" />}
        </div>
      </div>

      {composedResult && (
        <div className="rounded-2xl bg-[#0d1018] border border-emerald-500/40 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-white">Avatar Video Ready — {avatarName}</div>
            <div className="flex items-center gap-2">
              <a
                href={composedResult.vaultItem ? `${composedResult.vaultItem.localUrl}?download=1` : composedResult.url}
                download={`avatar_${Date.now()}.webm`}
                className="px-3.5 py-2 text-xs font-bold text-white bg-white/10 rounded-xl flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
              {composedResult.vaultItem && (
                <button
                  type="button"
                  onClick={() => onOpenPublishModal(composedResult.vaultItem!)}
                  className="px-3.5 py-2 text-xs font-bold text-white bg-indigo-600 rounded-xl flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Publish</span>
                </button>
              )}
            </div>
          </div>
          <video src={composedResult.url} controls playsInline className="w-full max-h-[420px] rounded-xl bg-black" />
        </div>
      )}
    </div>
  );
};
