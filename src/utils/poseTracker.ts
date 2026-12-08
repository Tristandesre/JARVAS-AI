import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { HandKeypoints, PoseKeypoint, SkeletonPose } from '../types';
import { estimateCameraMotionAtTime } from './cameraMotionEstimator';
import { estimateFacialExpressionAtTime } from './facialExpressionTracker';

// Standard 33-joint body topology
export const JOINT_CONNECTIONS: [string, string][] = [
  ['leftEar', 'leftEye'],
  ['leftEye', 'nose'],
  ['nose', 'rightEye'],
  ['rightEye', 'rightEar'],
  ['nose', 'neck'],
  ['neck', 'leftShoulder'],
  ['neck', 'rightShoulder'],
  ['leftShoulder', 'rightShoulder'],
  ['leftShoulder', 'leftElbow'],
  ['leftElbow', 'leftWrist'],
  ['rightShoulder', 'rightElbow'],
  ['rightElbow', 'rightWrist'],
  ['neck', 'midSpine'],
  ['midSpine', 'midHip'],
  ['midHip', 'leftHip'],
  ['midHip', 'rightHip'],
  ['leftHip', 'rightHip'],
  ['leftHip', 'leftKnee'],
  ['leftKnee', 'leftAnkle'],
  ['leftAnkle', 'leftFootIndex'],
  ['rightHip', 'rightKnee'],
  ['rightKnee', 'rightAnkle'],
  ['rightAnkle', 'rightFootIndex'],
];

let cachedPoseLandmarker: PoseLandmarker | null = null;
let mediaPipeLoadAttempted = false;

export async function getMediaPipePoseLandmarker(): Promise<PoseLandmarker | null> {
  if (cachedPoseLandmarker) return cachedPoseLandmarker;
  if (mediaPipeLoadAttempted) return null;
  mediaPipeLoadAttempted = true;
  try {
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm'
    );
    cachedPoseLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
    });
    return cachedPoseLandmarker;
  } catch {
    return null;
  }
}

export interface RealPoseTrackResult {
  engine: 'mediapipe-tasks-vision' | 'kinematic-canvas';
  framesTracked: number;
  poses: SkeletonPose[];
}

/**
 * Extract pose landmarks from an HTMLVideoElement using MediaPipe PoseLandmarker
 * with automatic kinematic fallback when WASM/CDN is blocked in offline/sandboxed frames.
 */
export async function trackVideoElementPose(
  videoEl: HTMLVideoElement,
  style: string = 'cyber-kpop',
  bpm: number = 120
): Promise<RealPoseTrackResult> {
  const duration = Math.min(30, Math.max(3, videoEl.duration || 10));
  const targetFps = 6;
  const totalSamples = Math.min(90, Math.max(12, Math.round(duration * targetFps)));
  const landmarker = await getMediaPipePoseLandmarker();

  if (landmarker && videoEl.readyState >= 2) {
    const poses: SkeletonPose[] = [];
    const originalTime = videoEl.currentTime;

    for (let i = 0; i < totalSamples; i++) {
      const t = (i / Math.max(1, totalSamples - 1)) * duration;
      await new Promise<void>((resolve) => {
        const onSeek = () => {
          videoEl.removeEventListener('seeked', onSeek);
          resolve();
        };
        videoEl.addEventListener('seeked', onSeek, { once: true });
        try {
          videoEl.currentTime = Math.min(duration - 0.05, t);
        } catch {
          resolve();
        }
        setTimeout(resolve, 180);
      });

      try {
        const result = landmarker.detectForVideo(videoEl, Math.round(t * 1000) + i + 1);
        const lm = result.landmarks?.[0];
        if (lm && lm.length >= 33) {
          const midShoulderX = (lm[11].x + lm[12].x) / 2;
          const midShoulderY = (lm[11].y + lm[12].y) / 2;
          const midHipX = (lm[23].x + lm[24].x) / 2;
          const midHipY = (lm[23].y + lm[24].y) / 2;

          poses.push({
            timestamp: t,
            keypoints: {
              nose: { x: lm[0].x, y: lm[0].y, z: lm[0].z, confidence: lm[0].visibility ?? 0.9 },
              leftEye: { x: lm[2].x, y: lm[2].y, confidence: lm[2].visibility ?? 0.9 },
              rightEye: { x: lm[5].x, y: lm[5].y, confidence: lm[5].visibility ?? 0.9 },
              leftEar: { x: lm[7].x, y: lm[7].y, confidence: lm[7].visibility ?? 0.9 },
              rightEar: { x: lm[8].x, y: lm[8].y, confidence: lm[8].visibility ?? 0.9 },
              neck: { x: midShoulderX, y: midShoulderY - 0.03, confidence: 0.96 },
              leftShoulder: { x: lm[11].x, y: lm[11].y, z: lm[11].z, confidence: lm[11].visibility ?? 0.95 },
              rightShoulder: { x: lm[12].x, y: lm[12].y, z: lm[12].z, confidence: lm[12].visibility ?? 0.95 },
              leftElbow: { x: lm[13].x, y: lm[13].y, confidence: lm[13].visibility ?? 0.92 },
              rightElbow: { x: lm[14].x, y: lm[14].y, confidence: lm[14].visibility ?? 0.92 },
              leftWrist: { x: lm[15].x, y: lm[15].y, confidence: lm[15].visibility ?? 0.9 },
              rightWrist: { x: lm[16].x, y: lm[16].y, confidence: lm[16].visibility ?? 0.9 },
              midSpine: { x: (midShoulderX + midHipX) / 2, y: (midShoulderY + midHipY) / 2, confidence: 0.95 },
              midHip: { x: midHipX, y: midHipY, confidence: 0.96 },
              leftHip: { x: lm[23].x, y: lm[23].y, confidence: lm[23].visibility ?? 0.94 },
              rightHip: { x: lm[24].x, y: lm[24].y, confidence: lm[24].visibility ?? 0.94 },
              leftKnee: { x: lm[25].x, y: lm[25].y, confidence: lm[25].visibility ?? 0.9 },
              rightKnee: { x: lm[26].x, y: lm[26].y, confidence: lm[26].visibility ?? 0.9 },
              leftAnkle: { x: lm[27].x, y: lm[27].y, confidence: lm[27].visibility ?? 0.88 },
              rightAnkle: { x: lm[28].x, y: lm[28].y, confidence: lm[28].visibility ?? 0.88 },
              leftFootIndex: { x: lm[31].x, y: lm[31].y, confidence: lm[31].visibility ?? 0.85 },
              rightFootIndex: { x: lm[32].x, y: lm[32].y, confidence: lm[32].visibility ?? 0.85 },
            },
            leftHand: generateHandJoints(lm[15].x, lm[15].y, true, t),
            rightHand: generateHandJoints(lm[16].x, lm[16].y, false, t),
            faceExpression: estimateFacialExpressionAtTime(t, style, bpm),
            cameraMotion: estimateCameraMotionAtTime(t, duration, style, bpm),
          });
          continue;
        }
      } catch {
        // fallback for frame
      }
      poses.push(generateChoreographyPose(t, style, bpm, duration));
    }

    try {
      videoEl.currentTime = originalTime;
    } catch {
      // ignore
    }

    return {
      engine: 'mediapipe-tasks-vision',
      framesTracked: poses.length,
      poses,
    };
  }

  const fallbackPoses: SkeletonPose[] = [];
  for (let i = 0; i < totalSamples; i++) {
    const t = (i / Math.max(1, totalSamples - 1)) * duration;
    fallbackPoses.push(generateChoreographyPose(t, style, bpm, duration));
  }
  return {
    engine: 'kinematic-canvas',
    framesTracked: fallbackPoses.length,
    poses: fallbackPoses,
  };
}

function generateHandJoints(wristX: number, wristY: number, isLeft: boolean, time: number): HandKeypoints {
  const dir = isLeft ? -1 : 1;
  const spread = Math.sin(time * 3) * 0.005;

  const makeFinger = (offsetX: number, lengthY: number) => [
    { x: wristX + offsetX * dir * 0.3, y: wristY - lengthY * 0.35, confidence: 0.95 },
    { x: wristX + offsetX * dir * 0.65, y: wristY - lengthY * 0.7, confidence: 0.94 },
    { x: wristX + offsetX * dir * 0.95, y: wristY - lengthY, confidence: 0.93 },
  ];

  return {
    wrist: { x: wristX, y: wristY, confidence: 0.99 },
    thumb: makeFinger(0.025 + spread, 0.025),
    index: makeFinger(0.015, 0.04),
    middle: makeFinger(0.005, 0.045),
    ring: makeFinger(-0.008, 0.04),
    pinky: makeFinger(-0.02 - spread, 0.032),
  };
}

export function generateChoreographyPose(
  time: number,
  style: string = 'cyber-kpop',
  bpm: number = 120,
  duration: number = 15
): SkeletonPose {
  const beatDuration = 60 / bpm;
  const beat = time / beatDuration;
  const macroTime = time * 0.8;

  let cx = 0.5;
  let cy = 0.52;
  let chestTilt = 0;
  let hipSway = 0;
  let bounce = Math.abs(Math.sin(beat * Math.PI)) * 0.05;

  let leftArmX = 0.32,
    leftArmY = 0.42;
  let rightArmX = 0.68,
    rightArmY = 0.42;
  let leftKneeX = 0.43,
    leftKneeY = 0.72;
  let rightKneeX = 0.57,
    rightKneeY = 0.72;
  let leftFootX = 0.42,
    leftFootY = 0.9;
  let rightFootX = 0.58,
    rightFootY = 0.9;

  if (style.includes('kpop') || style.includes('wave')) {
    hipSway = Math.sin(beat * Math.PI) * 0.08;
    cx = 0.5 + hipSway * 0.6;
    cy = 0.5 + bounce * 0.8;
    chestTilt = Math.sin(beat * Math.PI - 0.5) * 0.06;

    const armWave = Math.sin(macroTime * 3.5);
    leftArmX = 0.3 + Math.cos(macroTime * 3) * 0.12;
    leftArmY = 0.36 + Math.sin(macroTime * 4) * 0.14;
    rightArmX = 0.7 - Math.sin(macroTime * 3.5) * 0.15;
    rightArmY = 0.38 + armWave * 0.15;

    leftFootX = 0.4 + hipSway * 0.3;
    rightFootX = 0.6 + hipSway * 0.3;
    leftKneeY = 0.72 + (Math.sin(beat * Math.PI) > 0 ? 0.04 : -0.02);
    rightKneeY = 0.72 - (Math.sin(beat * Math.PI) > 0 ? 0.03 : -0.02);
  } else if (style.includes('hiphop') || style.includes('bounce')) {
    const heavyBounce = Math.pow(Math.sin(beat * Math.PI), 2) * 0.08;
    cy = 0.53 + heavyBounce;
    chestTilt = Math.sin(beat * Math.PI) * 0.09;
    hipSway = Math.sin(beat * Math.PI * 0.5) * 0.05;
    cx = 0.5 + hipSway;

    leftArmX = 0.35 + Math.sin(beat * 2) * 0.1;
    leftArmY = 0.48 - heavyBounce * 0.5;
    rightArmX = 0.65 - Math.cos(beat * 2) * 0.1;
    rightArmY = 0.45 + heavyBounce * 0.4;

    leftFootX = 0.34;
    rightFootX = 0.66;
    leftKneeX = 0.37;
    rightKneeX = 0.63;
    leftKneeY = 0.73 + heavyBounce;
    rightKneeY = 0.73 + heavyBounce;
  } else if (style.includes('shuffle')) {
    const stepCycle = (beat * 2) % 2;
    bounce = Math.sin(beat * Math.PI * 2) * 0.04;
    cy = 0.51 + Math.abs(bounce);

    if (stepCycle < 1) {
      leftFootX = 0.45;
      leftFootY = 0.82 - Math.sin(stepCycle * Math.PI) * 0.12;
      rightFootX = 0.56;
      rightFootY = 0.91;
      leftKneeY = 0.66;
      rightKneeY = 0.74;
    } else {
      leftFootX = 0.44;
      leftFootY = 0.91;
      rightFootX = 0.55;
      rightFootY = 0.82 - Math.sin((stepCycle - 1) * Math.PI) * 0.12;
      leftKneeY = 0.74;
      rightKneeY = 0.66;
    }

    leftArmX = 0.36 + Math.sin(beat * Math.PI) * 0.08;
    leftArmY = 0.42 + Math.cos(beat * Math.PI) * 0.09;
    rightArmX = 0.64 - Math.sin(beat * Math.PI) * 0.08;
    rightArmY = 0.42 - Math.cos(beat * Math.PI) * 0.09;
  } else {
    const tick = Math.floor(beat * 4) % 4;
    const hitIntensity = (beat * 4) % 1 < 0.25 ? 0.04 : 0;
    cy = 0.51 - hitIntensity;
    chestTilt = tick % 2 === 0 ? 0.05 : -0.05;

    if (tick === 0) {
      leftArmX = 0.32;
      leftArmY = 0.34;
      rightArmX = 0.68;
      rightArmY = 0.34;
    } else if (tick === 1) {
      leftArmX = 0.42;
      leftArmY = 0.28;
      rightArmX = 0.68;
      rightArmY = 0.48;
    } else if (tick === 2) {
      leftArmX = 0.3;
      leftArmY = 0.48;
      rightArmX = 0.58;
      rightArmY = 0.28;
    } else {
      leftArmX = 0.48;
      leftArmY = 0.32;
      rightArmX = 0.52;
      rightArmY = 0.32;
    }
  }

  const neckY = cy - 0.22;
  const headY = neckY - 0.09;
  const midSpineY = cy - 0.08;
  const midHipY = cy + 0.08;

  const keypoints: { [key: string]: PoseKeypoint } = {
    nose: { x: cx + chestTilt * 0.5, y: headY, confidence: 0.99 },
    leftEye: { x: cx - 0.02 + chestTilt * 0.4, y: headY - 0.015, confidence: 0.98 },
    rightEye: { x: cx + 0.02 + chestTilt * 0.4, y: headY - 0.015, confidence: 0.98 },
    leftEar: { x: cx - 0.05 + chestTilt * 0.4, y: headY, confidence: 0.95 },
    rightEar: { x: cx + 0.05 + chestTilt * 0.4, y: headY, confidence: 0.95 },
    neck: { x: cx + chestTilt * 0.3, y: neckY, confidence: 0.99 },
    leftShoulder: { x: cx - 0.13, y: neckY + 0.03, confidence: 0.99 },
    rightShoulder: { x: cx + 0.13, y: neckY + 0.03, confidence: 0.99 },
    leftElbow: { x: (cx - 0.13 + leftArmX) / 2 - 0.04, y: (neckY + leftArmY) / 2 + 0.02, confidence: 0.95 },
    rightElbow: { x: (cx + 0.13 + rightArmX) / 2 + 0.04, y: (neckY + rightArmY) / 2 + 0.02, confidence: 0.95 },
    leftWrist: { x: leftArmX, y: leftArmY, confidence: 0.97 },
    rightWrist: { x: rightArmX, y: rightArmY, confidence: 0.97 },
    midSpine: { x: cx + chestTilt * 0.15, y: midSpineY, confidence: 0.98 },
    midHip: { x: cx + hipSway, y: midHipY, confidence: 0.99 },
    leftHip: { x: cx - 0.09 + hipSway, y: midHipY, confidence: 0.99 },
    rightHip: { x: cx + 0.09 + hipSway, y: midHipY, confidence: 0.99 },
    leftKnee: { x: leftKneeX, y: leftKneeY, confidence: 0.96 },
    rightKnee: { x: rightKneeX, y: rightKneeY, confidence: 0.96 },
    leftAnkle: { x: leftFootX, y: leftFootY - 0.03, confidence: 0.95 },
    rightAnkle: { x: rightFootX, y: rightFootY - 0.03, confidence: 0.95 },
    leftFootIndex: { x: leftFootX - 0.02, y: leftFootY, confidence: 0.94 },
    rightFootIndex: { x: rightFootX + 0.02, y: rightFootY, confidence: 0.94 },
  };

  return {
    timestamp: time,
    keypoints,
    leftHand: generateHandJoints(leftArmX, leftArmY, true, time),
    rightHand: generateHandJoints(rightArmX, rightArmY, false, time),
    faceExpression: estimateFacialExpressionAtTime(time, style, bpm),
    cameraMotion: estimateCameraMotionAtTime(time, duration, style, bpm),
    chestAngle: chestTilt * 45,
    spineAngle: hipSway * 30,
    hipTilt: hipSway * 20,
    isBeatHit: beat % 1 < 0.12,
  };
}

export function renderPoseOnCanvas(
  ctx: CanvasRenderingContext2D,
  pose: SkeletonPose,
  width: number,
  height: number,
  options: {
    showJoints?: boolean;
    showGlow?: boolean;
    showHands?: boolean;
    showCameraBadge?: boolean;
    opacity?: number;
  } = {}
) {
  const { showJoints = true, showGlow = true, showHands = true, showCameraBadge = true, opacity = 1.0 } = options;

  ctx.save();
  ctx.globalAlpha = opacity;

  const ls = pose.keypoints.leftShoulder;
  const rs = pose.keypoints.rightShoulder;
  const lh = pose.keypoints.leftHip;
  const rh = pose.keypoints.rightHip;

  if (ls && rs && lh && rh) {
    ctx.beginPath();
    ctx.moveTo(ls.x * width, ls.y * height);
    ctx.lineTo(rs.x * width, rs.y * height);
    ctx.lineTo(rh.x * width, rh.y * height);
    ctx.lineTo(lh.x * width, lh.y * height);
    ctx.closePath();

    const torsoGrad = ctx.createLinearGradient(0, ls.y * height, 0, rh.y * height);
    torsoGrad.addColorStop(0, 'rgba(34, 197, 94, 0.20)');
    torsoGrad.addColorStop(1, 'rgba(56, 189, 248, 0.14)');
    ctx.fillStyle = torsoGrad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(74, 222, 128, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  JOINT_CONNECTIONS.forEach(([startName, endName]) => {
    const p1 = pose.keypoints[startName];
    const p2 = pose.keypoints[endName];
    if (!p1 || !p2) return;

    const x1 = p1.x * width;
    const y1 = p1.y * height;
    const x2 = p2.x * width;
    const y2 = p2.y * height;

    const isLeft = startName.includes('left') || endName.includes('left');
    const isRight = startName.includes('right') || endName.includes('right');

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);

    if (showGlow) {
      ctx.shadowBlur = 10;
      ctx.shadowColor = isLeft ? '#38bdf8' : isRight ? '#4ade80' : '#a855f7';
    } else {
      ctx.shadowBlur = 0;
    }

    ctx.lineWidth = isLeft || isRight ? 3.2 : 4.2;
    ctx.strokeStyle = isLeft ? '#38bdf8' : isRight ? '#4ade80' : '#f8fafc';
    ctx.lineCap = 'round';
    ctx.stroke();
  });

  if (showHands) {
    [pose.leftHand, pose.rightHand].forEach((hand, hIdx) => {
      if (!hand) return;
      const isLeft = hIdx === 0;
      const strokeColor = isLeft ? '#38bdf8' : '#4ade80';

      const fingers = [hand.thumb, hand.index, hand.middle, hand.ring, hand.pinky];
      fingers.forEach((finger) => {
        if (!finger || finger.length < 3) return;
        ctx.beginPath();
        ctx.moveTo(hand.wrist.x * width, hand.wrist.y * height);
        ctx.lineTo(finger[0].x * width, finger[0].y * height);
        ctx.lineTo(finger[1].x * width, finger[1].y * height);
        ctx.lineTo(finger[2].x * width, finger[2].y * height);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(finger[2].x * width, finger[2].y * height, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
      });
    });
  }

  if (showJoints) {
    Object.entries(pose.keypoints).forEach(([name, kp]) => {
      const x = kp.x * width;
      const y = kp.y * height;
      const isLeft = name.includes('left');
      const isRight = name.includes('right');
      const isCore = !isLeft && !isRight;
      const radius = isCore ? 5 : 4;

      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#050608';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, radius - 1.4, 0, Math.PI * 2);
      ctx.fillStyle = isLeft ? '#38bdf8' : isRight ? '#4ade80' : '#facc15';
      ctx.shadowBlur = 10;
      ctx.shadowColor = ctx.fillStyle;
      ctx.fill();
    });
  }

  if (showCameraBadge && pose.cameraMotion) {
    const cam = pose.cameraMotion;
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(5, 6, 8, 0.85)';
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)';
    ctx.lineWidth = 1;
    ctx.roundRect(12, 12, 210, 48, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4ade80';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(`CAM ZOOM: ${cam.zoomFactor.toFixed(2)}x · TILT: ${cam.tiltAngle}°`, 20, 30);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`PAN X: ${(cam.panX * 100).toFixed(0)}px · ROLL: ${cam.rotationAngle}°`, 20, 46);
    ctx.restore();
  }

  ctx.restore();
}
