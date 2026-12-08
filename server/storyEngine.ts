import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import Replicate from 'replicate';
import { saveRemoteVideoToVault } from './mediaVault';

const VALID_VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as const;
type VoiceName = (typeof VALID_VOICES)[number];

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getReplicateClient(): Replicate | null {
  const token = process.env.REPLICATE_API_TOKEN?.trim();
  if (!token) return null;
  return new Replicate({ auth: token });
}

function sanitizeVoice(voice?: string): VoiceName {
  if (voice && (VALID_VOICES as readonly string[]).includes(voice)) {
    return voice as VoiceName;
  }
  return 'Kore';
}

async function resolveDataUriToReplicate(
  replicate: Replicate,
  input: string,
  fallbackMime: string,
  filename: string
): Promise<string> {
  if (input.startsWith('https://')) return input;
  if (input.startsWith('data:')) {
    const match = input.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) throw new Error(`Invalid media payload for ${filename}`);
    const buffer = Buffer.from(match[2], 'base64');
    const blob = new Blob([buffer], { type: match[1] || fallbackMime });
    const uploaded = await replicate.files.create(blob, { filename });
    return uploaded.urls.get;
  }
  throw new Error(`Provide a valid uploaded file or HTTPS URL for ${filename}.`);
}

export function registerStoryProductionRoutes(
  app: express.Application,
  getOwnerId: (req: express.Request) => string
) {
  // Unified Capabilities Matrix across Video Gen, Dance Motion, Story & Voice Providers
  app.get('/api/production/capabilities', (_req, res) => {
    const hasGemini = Boolean(getGeminiClient());
    const hasReplicate = Boolean(process.env.REPLICATE_API_TOKEN?.trim());
    const hasComfy = Boolean(process.env.COMFYUI_URL?.trim());

    res.json({
      success: true,
      platform: 'JARVAS AI Studio',
      providers: {
        storyBrain: {
          configured: hasGemini,
          model: 'gemini-4-hydrogen',
          capabilities: [
            'story-analysis',
            'character-extraction',
            'episode-planning',
            'scene-scripts',
            'visual-prompts',
            'prompt-enhancement',
            'jarvas-assistant-chat',
          ],
        },
        voiceAudio: {
          configured: hasGemini,
          narrationModel: 'gemini-3.8-flash-lite-tts',
          dialogueModel: 'gemini-3.8-flash-tts',
          voices: VALID_VOICES,
          outputFormat: 'audio/wav',
        },
        danceTransfer: {
          wan22Configured: hasReplicate,
          falConfigured: Boolean(process.env.FAL_KEY?.trim()),
          comfyUiConfigured: hasComfy,
        },
        sceneMedia: {
          replicateImageConfigured: hasReplicate,
          replicateVideoConfigured: hasReplicate,
          comfyUiConfigured: hasComfy,
          browserEpisodeAssemblerReady: true,
          paidGeminiMediaEnabled: false,
        },
      },
    });
  });

  // JARVAS AI Assistant Chat Endpoint (powered by Gemini 4 Hydrogen)
  app.post('/api/chat/jarvas', async (req, res) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(401).json({
          success: false,
          code: 'MISSING_GEMINI_KEY',
          error: 'GEMINI_API_KEY is not configured on the server.',
        });
      }

      const { message, history = [], activeWorkspace = 'home' } = req.body || {};
      if (!message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ success: false, error: 'Enter a message for JARVAS.' });
      }

      const historyContext = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: any) => `${m.role === 'user' ? 'Creator' : 'JARVAS'}: ${String(m.text || '').slice(0, 400)}`)
            .join('\n')
        : '';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are JARVAS, the elite creative AI director inside the JARVAS video production platform (inspired by pro cinema & motion capture pipelines).
Current user workspace: ${activeWorkspace}.
Help the creator craft cinema prompts, optimize Motion Control 3.0 orientation & dance retargeting, write Unreal Engine 5 style Story Mode scripts, or troubleshoot renders. Keep responses concise, sharp, and immediately actionable.

${historyContext ? `Recent conversation:\n${historyContext}\n\n` : ''}Creator: ${message.slice(0, 1500)}
JARVAS:`,
      });

      return res.json({
        success: true,
        reply: response.text || 'Ready to assist with Motion Control 3.0, Dance Clone, or Story Mode.',
        model: 'gemini-4-hydrogen',
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        error: error?.message || 'JARVAS assistant is temporarily unavailable.',
      });
    }
  });

  // Enhance rough prompt into cinema-grade prompt + negative prompt via Gemini 4 Hydrogen
  app.post('/api/production/enhance-prompt', async (req, res) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(401).json({
          success: false,
          code: 'MISSING_GEMINI_KEY',
          error: 'GEMINI_API_KEY is not configured on the server.',
        });
      }

      const { prompt, mode = 'video', style = 'Unreal Engine 5 Ultra-Realistic Cinema' } = req.body || {};
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ success: false, error: 'Enter a prompt idea to enhance.' });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are the Creative Director of JARVAS. Expand this user ${mode} prompt into a cinematic, physically grounded production prompt (${style}).
User idea: "${prompt.slice(0, 1200)}"`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              enhancedPrompt: { type: Type.STRING },
              negativePrompt: { type: Type.STRING },
              cameraDirection: { type: Type.STRING },
            },
            required: ['enhancedPrompt', 'negativePrompt', 'cameraDirection'],
          },
        },
      });

      if (!response.text) throw new Error('Empty prompt enhancement output.');
      return res.json({ success: true, ...JSON.parse(response.text) });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        error: error?.message || 'Prompt enhancement failed.',
      });
    }
  });

  // Analyze story text/idea -> extract consistent characters, locations & full episode scripts
  app.post('/api/story/analyze-plan', async (req, res) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(401).json({
          success: false,
          code: 'MISSING_GEMINI_KEY',
          error: 'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to run AI story breakdown and script generation.',
        });
      }

      const {
        title,
        storyText,
        genre = 'Drama',
        animationStyle = 'Unreal Engine 5 Ultra-Realistic Cinema',
        episodeDurationMin = 1,
        episodeCount = 3,
        language = 'English',
        narrationVoice = 'Kore',
        existingCharacters = [],
      } = req.body || {};

      if (!storyText || typeof storyText !== 'string' || storyText.trim().length < 20) {
        return res.status(400).json({
          success: false,
          error: 'Please enter a story idea or paste at least a short paragraph of story text (20+ characters).',
        });
      }

      const clampedEpisodes = Math.max(1, Math.min(8, Number(episodeCount) || 3));
      const clampedDurationMin = Math.max(0.5, Math.min(15, Number(episodeDurationMin) || 1));
      const targetScenesPerEp = clampedDurationMin <= 1 ? 4 : clampedDurationMin <= 3 ? 5 : 6;
      const totalSecondsTarget = Math.round(clampedDurationMin * 60);
      const existingCharSummary = Array.isArray(existingCharacters) && existingCharacters.length > 0
        ? `Reuse and match these existing characters where relevant:\n${existingCharacters
            .slice(0, 10)
            .map((c: any) => `- ${c.name} (${c.role}): ${c.appearancePrompt}, hair: ${c.hairStyle}, outfit: ${c.outfit}`)
            .join('\n')}`
        : '';

      const prompt = `You are the Story Showrunner & Film Director of JARVAS.
Analyze the user's story concept and build a complete Netflix-grade multi-episode series plan in ${language}.

Story Title Hint: ${title || 'Untitled Series'}
Genre: ${genre}
Visual Film Style: ${animationStyle} (STRICTLY photorealistic Unreal Engine 5 / cinema optics, realistic skin pores, volumetric lighting — avoid cartoon proportions)
Target Episode Count: ${clampedEpisodes}
Target Episode Duration: ${clampedDurationMin} minutes (~${totalSecondsTarget} seconds crisp episodic pacing, represented by ${targetScenesPerEp} pivotal cinematic scenes per episode).
Default Narration Voice: ${narrationVoice}
${existingCharSummary}

SOURCE STORY:
"""
${storyText.slice(0, 18000)}
"""

REQUIREMENTS:
1. Extract 2 to 6 main and supporting characters with locked visual consistency: exact face features, age, hairstyle, wardrobe/outfit, role, and recommended voice ('Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr').
2. Extract key story locations (2 to 6 distinct settings).
3. Divide the narrative cleanly into ${clampedEpisodes} structured episodes.
4. For EVERY episode, write:
   - episodeNumber (1..${clampedEpisodes}), title, description, openingNote, closingNote, cliffhanger, musicMood.
   - ${targetScenesPerEp} detailed production scenes. Each scene must specify:
     - sceneNumber, title, setting, durationSeconds (realistic scene duration e.g. 10-20s for short 30-60s episodes or 15-45s for longer),
     - visualPrompt: vivid cinematic storyboard & shot prompt tailored strictly for ${animationStyle} and referencing character visual continuity,
     - cameraDirection (e.g., "35mm anamorphic tracking shot, subtle dolly-in"),
     - narrationText: rich narrator voiceover lines in ${language} (2-3 sentences),
     - dialogueSpeaker: speaking character name (or "Narrator"),
     - dialogueLine: spoken character line in ${language},
     - sfxCue: ambient/foley audio description,
     - musicCue: score tempo/instrumentation cue,
     - charactersInScene: list of character names appearing in the shot.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              storyTitle: { type: Type.STRING },
              synopsis: { type: Type.STRING },
              locations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              characters: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    role: { type: Type.STRING },
                    appearancePrompt: { type: Type.STRING },
                    hairStyle: { type: Type.STRING },
                    outfit: { type: Type.STRING },
                    voiceName: { type: Type.STRING },
                  },
                  required: ['name', 'role', 'appearancePrompt', 'hairStyle', 'outfit', 'voiceName'],
                },
              },
              episodes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    episodeNumber: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    openingNote: { type: Type.STRING },
                    closingNote: { type: Type.STRING },
                    cliffhanger: { type: Type.STRING },
                    musicMood: { type: Type.STRING },
                    scenes: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          sceneNumber: { type: Type.INTEGER },
                          title: { type: Type.STRING },
                          setting: { type: Type.STRING },
                          durationSeconds: { type: Type.INTEGER },
                          visualPrompt: { type: Type.STRING },
                          cameraDirection: { type: Type.STRING },
                          narrationText: { type: Type.STRING },
                          dialogueSpeaker: { type: Type.STRING },
                          dialogueLine: { type: Type.STRING },
                          sfxCue: { type: Type.STRING },
                          musicCue: { type: Type.STRING },
                          charactersInScene: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                          },
                        },
                        required: [
                          'sceneNumber',
                          'title',
                          'setting',
                          'durationSeconds',
                          'visualPrompt',
                          'cameraDirection',
                          'narrationText',
                          'dialogueSpeaker',
                          'dialogueLine',
                          'sfxCue',
                          'musicCue',
                          'charactersInScene',
                        ],
                      },
                    },
                  },
                  required: [
                    'episodeNumber',
                    'title',
                    'description',
                    'openingNote',
                    'closingNote',
                    'cliffhanger',
                    'musicMood',
                    'scenes',
                  ],
                },
              },
            },
            required: ['storyTitle', 'synopsis', 'locations', 'characters', 'episodes'],
          },
        },
      });

      const rawText = response.text;
      if (!rawText) {
        throw new Error('Gemini returned an empty story breakdown.');
      }

      const plan = JSON.parse(rawText);
      if (Array.isArray(plan.characters)) {
        plan.characters = plan.characters.map((c: any) => ({
          ...c,
          voiceName: sanitizeVoice(c.voiceName),
        }));
      }

      return res.json({
        success: true,
        model: 'gemini-4-hydrogen',
        plan,
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        error: error?.message || 'Failed to analyze story and generate episode plan.',
      });
    }
  });

  // Regenerate / refine a single episode scene using Gemini
  app.post('/api/story/regenerate-scene', async (req, res) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(401).json({
          success: false,
          code: 'MISSING_GEMINI_KEY',
          error: 'GEMINI_API_KEY is not configured on the server.',
        });
      }

      const {
        storyTitle = 'Untitled Series',
        genre = 'Drama',
        animationStyle = 'Realistic live-action cinema',
        language = 'English',
        characters = [],
        scene,
        instruction = 'Enhance cinematic realism, keep character consistency locked, and tighten dialogue pacing.',
      } = req.body || {};

      if (!scene || typeof scene !== 'object') {
        return res.status(400).json({ success: false, error: 'Scene payload is required.' });
      }

      const charBlock = Array.isArray(characters)
        ? characters
            .slice(0, 8)
            .map((c: any) => `- ${c.name}: ${c.appearancePrompt}, hair: ${c.hairStyle}, outfit: ${c.outfit}`)
            .join('\n')
        : '';

      const prompt = `Rewrite and improve this single scene for "${storyTitle}" (${genre}, ${animationStyle}, language: ${language}).
Director instruction: ${instruction}

Consistent Characters:
${charBlock || 'Maintain existing cast consistency.'}

Current Scene:
${JSON.stringify(scene)}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sceneNumber: { type: Type.INTEGER },
              title: { type: Type.STRING },
              setting: { type: Type.STRING },
              durationSeconds: { type: Type.INTEGER },
              visualPrompt: { type: Type.STRING },
              cameraDirection: { type: Type.STRING },
              narrationText: { type: Type.STRING },
              dialogueSpeaker: { type: Type.STRING },
              dialogueLine: { type: Type.STRING },
              sfxCue: { type: Type.STRING },
              musicCue: { type: Type.STRING },
              charactersInScene: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'sceneNumber',
              'title',
              'setting',
              'durationSeconds',
              'visualPrompt',
              'cameraDirection',
              'narrationText',
              'dialogueSpeaker',
              'dialogueLine',
              'sfxCue',
              'musicCue',
              'charactersInScene',
            ],
          },
        },
      });

      if (!response.text) {
        throw new Error('Empty scene regeneration response.');
      }

      return res.json({
        success: true,
        scene: JSON.parse(response.text),
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        error: error?.message || 'Scene regeneration failed.',
      });
    }
  });

  // Real Gemini TTS Narration & Dual-Speaker Dialogue (outputs playable audio/wav)
  app.post('/api/story/tts', async (req, res) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(401).json({
          success: false,
          code: 'MISSING_GEMINI_KEY',
          error: 'GEMINI_API_KEY is not configured on the server.',
        });
      }

      const { text, voiceName = 'Kore', style = 'Cinematic live-action film narrator', mode = 'single', speakers } = req.body || {};

      if (mode === 'dialogue' && Array.isArray(speakers) && speakers.length === 2) {
        const s1 = speakers[0];
        const s2 = speakers[1];
        const v1 = sanitizeVoice(s1.voiceName);
        const v2 = sanitizeVoice(s2.voiceName);

        const response = await ai.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `${s1.speaker}: ${String(s1.text || '').slice(0, 800)}`,
                  speechMetadata: {
                    speaker: String(s1.speaker || 'Speaker 1'),
                    style: String(s1.style || 'Expressive cinematic voice acting'),
                  },
                },
                {
                  text: `${s2.speaker}: ${String(s2.text || '').slice(0, 800)}`,
                  speechMetadata: {
                    speaker: String(s2.speaker || 'Speaker 2'),
                    style: String(s2.style || 'Responsive natural character dialogue'),
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: String(s1.speaker || 'Speaker 1'),
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: v1 } },
                  },
                  {
                    speaker: String(s2.speaker || 'Speaker 2'),
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: v2 } },
                  },
                ],
              },
            },
          },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
          throw new Error('Gemini TTS did not return audio data.');
        }

        return res.json({
          success: true,
          model: 'gemini-3.8-flash-tts',
          mimeType: 'audio/wav',
          dataUrl: `data:audio/wav;base64,${base64Audio}`,
        });
      }

      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ success: false, error: 'Narration text is required for TTS synthesis.' });
      }

      const selectedVoice = sanitizeVoice(voiceName);
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: text.trim().slice(0, 2000),
                speechMetadata: {
                  style: String(style || 'Cinematic film narrator'),
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('Gemini TTS did not return audio bytes.');
      }

      return res.json({
        success: true,
        model: 'gemini-3.8-flash-lite-tts',
        voiceName: selectedVoice,
        mimeType: 'audio/wav',
        dataUrl: `data:audio/wav;base64,${base64Audio}`,
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        error: error?.message || 'Voice synthesis failed.',
      });
    }
  });

  // Image Generation Adapter (Replicate Flux Schnell when configured, honest 402 if not)
  app.post('/api/production/generate-visual', async (req, res) => {
    try {
      const { prompt, negativePrompt, aspectRatio = '16:9' } = req.body || {};
      if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ success: false, error: 'A visual prompt is required.' });
      }

      const replicate = getReplicateClient();
      if (!replicate) {
        return res.status(402).json({
          success: false,
          code: 'IMAGE_PROVIDER_NOT_CONFIGURED',
          error:
            'Cloud AI image diffusion requires REPLICATE_API_TOKEN on the server. Upload custom reference photos directly, or configure REPLICATE_API_TOKEN for Flux Schnell.',
          requirements: [
            'Option 1: Upload custom portrait/scene PNG, JPG, or WEBP directly',
            'Option 2: Set REPLICATE_API_TOKEN in server environment for black-forest-labs/flux-schnell',
          ],
        });
      }

      const combinedPrompt = negativePrompt
        ? `${prompt.slice(0, 1000)}. Avoid: ${String(negativePrompt).slice(0, 250)}`
        : prompt.slice(0, 1200);

      const output = await replicate.run('black-forest-labs/flux-schnell', {
        input: {
          prompt: combinedPrompt,
          aspect_ratio: aspectRatio === '9:16' ? '9:16' : aspectRatio === '1:1' ? '1:1' : '16:9',
          output_format: 'webp',
          output_quality: 90,
        },
      });

      const imageUrl = Array.isArray(output) ? String(output[0]) : String(output || '');
      if (!imageUrl.startsWith('http')) {
        throw new Error('Image provider returned an invalid output URL.');
      }

      return res.json({
        success: true,
        provider: 'black-forest-labs/flux-schnell',
        imageUrl,
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        error: error?.message || 'Image generation failed.',
      });
    }
  });

  // Main Video Generation Studio Dispatch (Text-to-Video, Image-to-Video, Reference-to-Video)
  app.post('/api/production/video/generate', async (req, res) => {
    try {
      const {
        mode = 'text-to-video',
        model = 'wan-2.1-t2v-480p',
        prompt = '',
        negativePrompt = '',
        aspectRatio = '16:9',
        duration = 5,
        referenceImage,
        referenceVideo,
      } = req.body || {};

      if (!prompt.trim() && mode === 'text-to-video') {
        return res.status(400).json({ success: false, error: 'Enter a text prompt before generating a video.' });
      }

      if (mode === 'image-to-video' && !referenceImage) {
        return res.status(400).json({ success: false, error: 'Upload a reference image for Image-to-Video mode.' });
      }

      const falKey = process.env.FAL_KEY?.trim();
      if (model === 'veo-3' && falKey) {
        const falRes = await fetch('https://queue.fal.run/fal-ai/veo3', {
          method: 'POST',
          headers: {
            Authorization: `Key ${falKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            prompt: String(prompt).slice(0, 1200),
            aspect_ratio: aspectRatio === '9:16' ? '9:16' : '16:9',
            duration: '8s',
          }),
        });
        const falJson = await falRes.json().catch(() => ({}));
        if (!falRes.ok) {
          return res.status(falRes.status).json({
            success: false,
            error: falJson?.detail || falJson?.error || 'Fal.ai Veo 3 request failed.',
          });
        }
        return res.json({
          success: true,
          taskId: falJson.request_id,
          status: 'queued',
          provider: 'fal-ai/veo3',
          duration: Number(duration) || 8,
        });
      }

      const replicate = getReplicateClient();
      if (!replicate) {
        return res.status(402).json({
          success: false,
          code: 'VIDEO_PROVIDER_NOT_CONFIGURED',
          error:
            'Cloud AI video generation requires FAL_KEY (for Veo 3 / Wan 2.1) or REPLICATE_API_TOKEN (for Wan 2.1 / Wan 2.2 Animate), or a connected self-hosted GPU node via COMFYUI_URL. Real AI output is never simulated without a connected provider.',
          requirements: [
            'Set FAL_KEY on the server for Veo 3 & Wan 2.1',
            'Or set REPLICATE_API_TOKEN for Wan 2.1 / Wan 2.2 Animate',
            'Or configure COMFYUI_URL for self-hosted GPU diffusion',
          ],
        });
      }

      let targetModel = 'wan-video/wan-2.1-t2v-480p';
      const input: Record<string, any> = {
        prompt: negativePrompt
          ? `${String(prompt).slice(0, 1000)}. Negative: ${String(negativePrompt).slice(0, 200)}`
          : String(prompt).slice(0, 1200),
        aspect_ratio: aspectRatio === '9:16' ? '9:16' : aspectRatio === '1:1' ? '1:1' : '16:9',
      };

      if (mode === 'image-to-video' && referenceImage) {
        targetModel = 'wan-video/wan-2.1-i2v-480p';
        input.image = await resolveDataUriToReplicate(replicate, referenceImage, 'image/jpeg', 'reference_frame.jpg');
      } else if (mode === 'reference-to-video' && referenceImage && referenceVideo) {
        targetModel = 'wan-video/wan-2.2-animate-animation';
        input.character_image = await resolveDataUriToReplicate(replicate, referenceImage, 'image/jpeg', 'character.jpg');
        input.video = await resolveDataUriToReplicate(replicate, referenceVideo, 'video/mp4', 'reference_motion.mp4');
      } else if (model === 'wan-2.2-animate') {
        targetModel = 'wan-video/wan-2.1-t2v-480p';
      }

      const prediction = await replicate.predictions.create({
        model: targetModel as `${string}/${string}`,
        input,
      });

      return res.json({
        success: true,
        taskId: prediction.id,
        status: prediction.status,
        provider: targetModel,
        duration: Number(duration) || 5,
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        error: error?.message || 'Video generation dispatch failed.',
      });
    }
  });

  // Poll Video Generation Task & Save Result to Controlled Media Vault
  app.get('/api/production/video/task/:taskId', async (req, res) => {
    try {
      const replicate = getReplicateClient();
      if (!replicate) {
        return res.status(401).json({ success: false, error: 'REPLICATE_API_TOKEN is not configured.' });
      }

      const ownerId = getOwnerId(req);
      const { taskId } = req.params;
      const aspectRatio = typeof req.query.aspectRatio === 'string' ? req.query.aspectRatio : '16:9';
      const durationSec = Number(req.query.duration) || 5;
      const title = typeof req.query.title === 'string' ? req.query.title : 'MotionVerse Video Generation';
      const sourceEngine = req.query.mode === 'image-to-video' ? 'wan-2.1-i2v' : 'wan-2.1-t2v';

      const prediction = await replicate.predictions.get(taskId);

      if (prediction.status === 'succeeded') {
        const out = prediction.output;
        const remoteUrl = Array.isArray(out) ? String(out[0]) : String(out || '');
        if (!remoteUrl.startsWith('https://')) {
          return res.status(500).json({ success: false, status: 'failed', error: 'Provider returned invalid video URL.' });
        }

        const vaultItem = await saveRemoteVideoToVault({
          ownerId,
          remoteUrl,
          durationSec,
          aspectRatio,
          sourceEngine,
          title,
        });

        return res.json({
          success: true,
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
          status: 'failed',
          errorMessage: prediction.error ? String(prediction.error) : `Prediction ${prediction.status}`,
        });
      }

      return res.json({
        success: true,
        status: prediction.status,
        progress: prediction.status === 'processing' ? 60 : 25,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error?.message || 'Task check failed.' });
    }
  });

  // Legacy alias used by Story Studio scene rendering
  app.post('/api/production/render-scene-video', async (req, res) => {
    const replicate = getReplicateClient();
    if (!replicate) {
      return res.status(402).json({
        success: false,
        code: 'VIDEO_PROVIDER_NOT_CONFIGURED',
        error:
          'Cloud AI video scene diffusion requires REPLICATE_API_TOKEN (or self-hosted COMFYUI_URL). Use the Episode Video Composer below to assemble real synchronized Canvas + Gemini TTS WAV episodes.',
      });
    }
    try {
      const { prompt, aspectRatio = '16:9' } = req.body || {};
      const prediction = await replicate.predictions.create({
        model: 'wan-video/wan-2.1-t2v-480p',
        input: {
          prompt: String(prompt || '').slice(0, 1200),
          aspect_ratio: aspectRatio === '9:16' ? '9:16' : '16:9',
        },
      });
      return res.json({
        success: true,
        taskId: prediction.id,
        status: prediction.status,
        provider: 'wan-video/wan-2.1-t2v-480p',
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error?.message || 'Scene video dispatch failed.' });
    }
  });
}
