import express from 'express';
import fs from 'fs';
import path from 'path';
import Replicate from 'replicate';
import { saveRemoteVideoToVault } from './mediaVault';

const ASSETS_IMAGES_DIR = path.resolve(process.cwd(), 'src', 'assets', 'images');

function getReplicateClient(): Replicate | null {
  const token = process.env.REPLICATE_API_TOKEN?.trim();
  if (!token) return null;
  return new Replicate({ auth: token });
}

function getValidatedComfyUrl(): string | null {
  const raw = process.env.COMFYUI_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.hostname === '169.254.169.254') return null;
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

async function resolveInputToReplicateUri(
  replicate: Replicate,
  input: string,
  fallbackMime: string,
  fallbackFilename: string
): Promise<string> {
  if (input.startsWith('https://')) {
    return input;
  }

  // Handle data URI (from user gallery/camera upload)
  if (input.startsWith('data:')) {
    const match = input.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      throw new Error(`Invalid data URI provided for ${fallbackFilename}`);
    }
    const mimeType = match[1] || fallbackMime;
    const buffer = Buffer.from(match[2], 'base64');
    const blob = new Blob([buffer], { type: mimeType });
    const uploaded = await replicate.files.create(blob, { filename: fallbackFilename });
    return uploaded.urls.get;
  }

  // Handle built-in sample asset paths under /src/assets/images/
  if (input.startsWith('/src/assets/images/')) {
    const baseName = path.basename(input);
    const resolved = path.resolve(ASSETS_IMAGES_DIR, baseName);
    if (!resolved.startsWith(ASSETS_IMAGES_DIR + path.sep) || !fs.existsSync(resolved)) {
      throw new Error('Sample character image not found on disk');
    }
    const buffer = await fs.promises.readFile(resolved);
    const ext = path.extname(baseName).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    const blob = new Blob([buffer], { type: mimeType });
    const uploaded = await replicate.files.create(blob, { filename: baseName });
    return uploaded.urls.get;
  }

  throw new Error(`Unsupported media input format for ${fallbackFilename}. Please upload a valid file or HTTPS URL.`);
}

export function buildComfyMimicMotionWorkflow(aspectRatio = '9:16') {
  const isVertical = aspectRatio === '9:16';
  const isSquare = aspectRatio === '1:1';
  const width = isVertical ? 576 : isSquare ? 768 : 1024;
  const height = isVertical ? 1024 : isSquare ? 768 : 576;

  return {
    _meta: {
      name: 'JARVAS AI - Open-Source Dance Motion Copying (MimicMotion + DWPose + Wan 2.2)',
      description: 'Transfers full-body choreography, hand joints, and facial expressions from a reference dance video onto a target full-body photo.',
      requirements: [
        'ComfyUI (latest)',
        'ComfyUI-MimicMotionWrapper or ComfyUI-WanVideoWrapper',
        'comfyui_controlnet_aux (DWPose Estimator)',
        'ComfyUI-VideoHelperSuite (VHS_VideoCombine)',
        'NVIDIA GPU with >= 12GB VRAM (24GB recommended for 1080p)',
      ],
    },
    '1': {
      class_type: 'LoadImage',
      inputs: { image: 'character_photo.png' },
    },
    '2': {
      class_type: 'VHS_LoadVideo',
      inputs: {
        video: 'reference_dance.mp4',
        force_rate: 24,
        frame_load_cap: 360,
        skip_first_frames: 0,
        select_every_nth: 1,
      },
    },
    '3': {
      class_type: 'DWPreprocessor',
      inputs: {
        detect_hand: 'enable',
        detect_body: 'enable',
        detect_face: 'enable',
        resolution: isVertical ? 576 : 768,
        image: ['2', 0],
      },
    },
    '4': {
      class_type: 'DownloadAndLoadMimicMotionModel',
      inputs: {
        model: 'MimicMotion_1-1.safetensors',
        precision: 'fp16',
      },
    },
    '5': {
      class_type: 'MimicMotionSampler',
      inputs: {
        mimic_pipeline: ['4', 0],
        ref_image: ['1', 0],
        pose_images: ['3', 0],
        steps: 25,
        cfg_min: 2.0,
        cfg_max: 2.0,
        seed: 42,
        fps: 24,
        noise_aug_strength: 0.0,
        context_size: 16,
        context_overlap: 6,
        target_width: width,
        target_height: height,
      },
    },
    '6': {
      class_type: 'VHS_VideoCombine',
      inputs: {
        images: ['5', 0],
        frame_rate: 24,
        loop_count: 0,
        filename_prefix: 'JARVAS_Dance_Transfer',
        format: 'video/h264-mp4',
        pix_fmt: 'yuv420p',
        crf: 18,
        save_output: true,
        audio: ['2', 2],
      },
    },
  };
}

export function registerMotionEngineRoutes(
  app: express.Application,
  getOwnerId: (req: express.Request) => string
) {
  // Engine status for Wan 2.2 Animate + Fal.ai Wan 2.1 + Open-Source Self-Hosted (MimicMotion / ComfyUI)
  app.get('/api/motion/status', async (_req, res) => {
    const hasReplicate = Boolean(process.env.REPLICATE_API_TOKEN?.trim());
    const hasFal = Boolean(process.env.FAL_KEY?.trim());
    const comfyUrl = getValidatedComfyUrl();
    let comfyOnline = false;
    let comfyHardware: any = null;

    if (comfyUrl) {
      try {
        const resp = await fetch(`${comfyUrl}/system_stats`, { signal: AbortSignal.timeout(2000) });
        if (resp.ok) {
          comfyOnline = true;
          comfyHardware = await resp.json().catch(() => null);
        }
      } catch {
        comfyOnline = false;
      }
    }

    res.json({
      purpose: 'JARVAS Motion Control 3.0 (Photo + Dance Reference Video -> Motion Video)',
      engines: {
        wan22: {
          id: 'wan-2.2-animate',
          model: 'wan-video/wan-2.2-animate-animation',
          configured: hasReplicate,
          missingRequirements: hasReplicate
            ? []
            : ['Set REPLICATE_API_TOKEN in server environment to run wan-video/wan-2.2-animate-animation.'],
        },
        falWan: {
          id: 'fal-wan-motion',
          model: 'fal-ai/wan/v2.1/1.3b/image-to-video',
          configured: hasFal,
          missingRequirements: hasFal
            ? []
            : ['Set FAL_KEY in server environment to run Wan 2.1 / Veo motion synthesis via Fal.ai.'],
        },
        mimicMotionSelfHosted: {
          id: 'mimicmotion-comfyui',
          configured: Boolean(comfyUrl),
          online: comfyOnline,
          hardware: comfyHardware,
          missingRequirements: comfyOnline
            ? []
            : [
                'NVIDIA CUDA GPU (>= 12GB VRAM; 24GB recommended for 1080p)',
                'Self-hosted ComfyUI or Python FastAPI GPU server (backend/main.py)',
                'Open-source models: MimicMotion / Wan 2.2 Animate + DWPose ONNX weights',
                'Set COMFYUI_URL in server environment (or connect LAN FastAPI in settings)',
              ],
        },
      },
    });
  });

  // Download open-source ComfyUI MimicMotion + Wan 2.2 workflow JSON
  app.get('/api/motion/comfyui-workflow', (req, res) => {
    const aspectRatio = typeof req.query.aspectRatio === 'string' ? req.query.aspectRatio : '9:16';
    const workflow = buildComfyMimicMotionWorkflow(aspectRatio);
    res.setHeader('Content-Disposition', `attachment; filename="JARVAS_MimicMotion_Workflow_${aspectRatio.replace(':', 'x')}.json"`);
    res.json(workflow);
  });

  // Submit real Wan 2.2 Animate dance motion copying job via Replicate
  app.post('/api/motion/wan/generate', async (req, res) => {
    try {
      const replicate = getReplicateClient();
      if (!replicate) {
        return res.status(401).json({
          success: false,
          code: 'MISSING_REPLICATE_TOKEN',
          error: 'REPLICATE_API_TOKEN is not configured on the server. Add REPLICATE_API_TOKEN to your backend environment to run wan-video/wan-2.2-animate-animation.',
          requirements: [
            'Server environment variable REPLICATE_API_TOKEN',
            'Target person photo (full-body JPG/PNG/WEBP)',
            'Reference dance video (MP4/MOV up to 30s)',
          ],
        });
      }

      const { characterImage, referenceVideo, resolution, aspectRatio, duration, danceSpeed, backgroundMode } = req.body || {};

      if (!characterImage || typeof characterImage !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'A target person photo (character_image) is required for dance motion copying.',
        });
      }

      if (!referenceVideo || typeof referenceVideo !== 'string' || (!referenceVideo.startsWith('data:video/') && !referenceVideo.startsWith('https://'))) {
        return res.status(400).json({
          success: false,
          code: 'MISSING_REFERENCE_VIDEO',
          error: 'Please upload an actual MP4/MOV reference dance video file (not a preset placeholder) to transfer movements with Wan 2.2 Animate.',
        });
      }

      const [imageUrl, videoUrl] = await Promise.all([
        resolveInputToReplicateUri(replicate, characterImage, 'image/jpeg', 'character_image.jpg'),
        resolveInputToReplicateUri(replicate, referenceVideo, 'video/mp4', 'dance_reference.mp4'),
      ]);

      const prediction = await replicate.predictions.create({
        model: 'wan-video/wan-2.2-animate-animation',
        input: {
          character_image: imageUrl,
          video: videoUrl,
          resolution: resolution === '1080p' ? '1080p' : '720p',
          aspect_ratio: aspectRatio || '9:16',
        },
      });

      res.json({
        success: true,
        taskId: prediction.id,
        status: prediction.status,
        model: 'wan-video/wan-2.2-animate-animation',
        duration: Math.min(Number(duration) || 15, 30),
        danceSpeed: Number(danceSpeed) || 1,
        backgroundMode: backgroundMode || 'preserve_subject',
      });
    } catch (error: any) {
      const status = error?.status || 500;
      res.status(status >= 400 && status < 600 ? status : 500).json({
        success: false,
        error: error?.message || 'Failed to start Wan 2.2 Animate dance motion transfer.',
      });
    }
  });

  // Poll real Wan 2.2 Animate task and persist completed video into controlled vault
  app.get('/api/motion/wan/task/:taskId', async (req, res) => {
    try {
      const replicate = getReplicateClient();
      if (!replicate) {
        return res.status(401).json({ success: false, error: 'REPLICATE_API_TOKEN is not configured on the server.' });
      }

      const ownerId = getOwnerId(req);
      const { taskId } = req.params;
      const aspectRatio = typeof req.query.aspectRatio === 'string' ? req.query.aspectRatio : '9:16';
      const durationSec = Number(req.query.duration) || 15;
      const title = typeof req.query.title === 'string' ? req.query.title : 'Wan 2.2 Dance Transfer';

      const prediction = await replicate.predictions.get(taskId);

      if (prediction.status === 'succeeded') {
        const output = prediction.output;
        const outputUrl = Array.isArray(output) ? String(output[0]) : String(output || '');
        if (!outputUrl || !outputUrl.startsWith('https://')) {
          return res.status(500).json({
            success: false,
            status: 'failed',
            error: 'Wan 2.2 Animate completed but did not return a valid video URL.',
          });
        }

        // Persist immediately in our controlled server vault so we never depend on expiring Replicate URLs
        const vaultItem = await saveRemoteVideoToVault({
          ownerId,
          remoteUrl: outputUrl,
          durationSec,
          aspectRatio,
          sourceEngine: 'wan-2.2-animate',
          title,
        });

        return res.json({
          success: true,
          taskId,
          status: 'succeed',
          progress: 100,
          mediaId: vaultItem.id,
          videoUrl: `/api/media/file/${encodeURIComponent(vaultItem.id)}`,
          vaultItem,
        });
      }

      if (prediction.status === 'failed' || prediction.status === 'canceled') {
        return res.json({
          success: true,
          taskId,
          status: 'failed',
          progress: 0,
          errorMessage: prediction.error ? String(prediction.error) : `Wan 2.2 task ${prediction.status}`,
        });
      }

      const logs = typeof prediction.logs === 'string' ? prediction.logs : '';
      const pctMatch = logs.match(/(\d{1,3})%/g);
      const parsedPct = pctMatch ? Math.min(95, parseInt(pctMatch[pctMatch.length - 1], 10)) : null;

      return res.json({
        success: true,
        taskId,
        status: prediction.status,
        progress: parsedPct ?? (prediction.status === 'processing' ? 55 : 20),
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error?.message || 'Failed to check Wan 2.2 Animate task status.',
      });
    }
  });

  // Self-Hosted MimicMotion / ComfyUI submission (never simulated)
  app.post('/api/motion/selfhosted/generate', async (req, res) => {
    const comfyUrl = getValidatedComfyUrl();
    if (!comfyUrl) {
      return res.status(503).json({
        success: false,
        code: 'GPU_OR_COMFYUI_MISSING',
        error:
          'No self-hosted GPU / ComfyUI server is configured on this backend. Do not simulate video generation—connect your own NVIDIA CUDA GPU running ComfyUI (MimicMotion / Wan 2.2) or Python FastAPI (backend/main.py).',
        requirements: [
          'NVIDIA CUDA GPU with >= 12GB VRAM (RTX 3060 12GB / 4090 / A100)',
          'ComfyUI with ComfyUI-MimicMotionWrapper + DWPose + VideoHelperSuite',
          'Set COMFYUI_URL in server .env (e.g., https://your-gpu-tunnel or local LAN server)',
        ],
      });
    }

    try {
      const { aspectRatio } = req.body || {};
      const workflow = buildComfyMimicMotionWorkflow(aspectRatio || '9:16');
      const response = await fetch(`${comfyUrl}/prompt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: workflow }),
      });

      if (!response.ok) {
        const errText = await response.text();
        return res.status(response.status).json({
          success: false,
          error: `ComfyUI server error: ${errText}`,
        });
      }

      const data = await response.json();
      return res.json({
        success: true,
        taskId: data.prompt_id,
        status: 'submitted',
        comfyUrl,
      });
    } catch (error: any) {
      return res.status(503).json({
        success: false,
        code: 'COMFYUI_UNREACHABLE',
        error: `Could not reach ComfyUI GPU node (${error.message}). Verify your GPU machine and ComfyUI server are running.`,
      });
    }
  });

  // Fal.ai Wan 2.1 / Veo Motion Adapter (checks FAL_KEY honestly)
  app.post('/api/motion/fal/generate', async (req, res) => {
    const falKey = process.env.FAL_KEY?.trim();
    if (!falKey) {
      return res.status(402).json({
        success: false,
        code: 'MISSING_FAL_KEY',
        error: 'FAL_KEY is not configured on the server. Add FAL_KEY to run Fal.ai Wan 2.1 / Veo 3 motion generation, or configure REPLICATE_API_TOKEN for Wan 2.2 Animate.',
        requirements: [
          'Server environment variable FAL_KEY',
          'Or REPLICATE_API_TOKEN for wan-video/wan-2.2-animate-animation',
          'MediaPipe Pose landmark extraction runs locally in your browser right now',
        ],
      });
    }

    try {
      const { characterImage, prompt, aspectRatio = '9:16', duration = 5 } = req.body || {};
      const ownerId = getOwnerId(req);
      const endpoint = characterImage
        ? 'https://queue.fal.run/fal-ai/wan-i2v'
        : 'https://queue.fal.run/fal-ai/wan-t2v';

      const falRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Key ${falKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: String(prompt || 'Smooth realistic human dance motion, cinema studio lighting').slice(0, 1200),
          ...(characterImage ? { image_url: characterImage } : {}),
          aspect_ratio: aspectRatio === '9:16' ? '9:16' : aspectRatio === '1:1' ? '1:1' : '16:9',
        }),
      });

      const falJson = await falRes.json().catch(() => ({}));
      if (!falRes.ok) {
        return res.status(falRes.status).json({
          success: false,
          error: falJson?.detail || falJson?.error || 'Fal.ai queue request failed.',
        });
      }

      if (falJson?.video?.url) {
        const vaultItem = await saveRemoteVideoToVault({
          ownerId,
          remoteUrl: falJson.video.url,
          durationSec: Number(duration) || 5,
          aspectRatio,
          sourceEngine: 'wan-2.1-i2v',
          title: 'JARVAS Fal.ai Motion Render',
        });
        return res.json({
          success: true,
          status: 'succeed',
          mediaId: vaultItem.id,
          videoUrl: `/api/media/file/${encodeURIComponent(vaultItem.id)}`,
        });
      }

      return res.json({
        success: true,
        status: 'queued',
        requestId: falJson.request_id,
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        error: error?.message || 'Fal.ai motion generation failed.',
      });
    }
  });
}
