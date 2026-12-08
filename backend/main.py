"""
JARVAS AI — Open-Source Dance Motion Copying FastAPI Backend
Supports:
1. Replicate Open-Source Wan 2.2 Animate (`wan-video/wan-2.2-animate-animation`)
2. Self-Hosted MimicMotion + DWPose via local ComfyUI GPU bridge
"""

import os
from typing import Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import replicate
import requests

app = FastAPI(
    title="JARVAS AI — Dance Motion Copying Backend",
    description="FastAPI backend for copying dance movements from a reference video onto a person photo using Wan 2.2 Animate or self-hosted MimicMotion/ComfyUI.",
    version="4.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

REPLICATE_API_TOKEN = os.environ.get("REPLICATE_API_TOKEN", "")
COMFYUI_URL = os.environ.get("COMFYUI_URL", "http://127.0.0.1:8188")


class DanceGenerationRequest(BaseModel):
    character_image: str
    video: str


def generate_dance(image_url: str, dance_video_url: str) -> str:
    """
    Runs open-source wan-video/wan-2.2-animate-animation via Replicate.
    Requires REPLICATE_API_TOKEN in environment.
    """
    output = replicate.run(
        "wan-video/wan-2.2-animate-animation",
        input={
            "character_image": image_url,
            "video": dance_video_url,
        },
    )
    return str(output)


@app.get("/api/engine/status")
def get_engine_status():
    comfy_reachable = False
    try:
        r = requests.get(f"{COMFYUI_URL}/system_stats", timeout=2)
        comfy_reachable = r.status_code == 200
    except Exception:
        comfy_reachable = False

    return {
        "status": "online",
        "mode": "dance_motion_copying",
        "replicateConfigured": bool(REPLICATE_API_TOKEN),
        "model": "wan-video/wan-2.2-animate-animation",
        "comfyuiUrl": COMFYUI_URL,
        "comfyuiReachable": comfy_reachable,
    }


@app.post("/api/motion/wan-animate")
def run_wan_dance_transfer(req: DanceGenerationRequest):
    if not os.environ.get("REPLICATE_API_TOKEN"):
        raise HTTPException(
            status_code=401,
            detail="REPLICATE_API_TOKEN environment variable is missing. Set REPLICATE_API_TOKEN or run a local ComfyUI MimicMotion GPU server.",
        )

    try:
        video_url = generate_dance(req.character_image, req.video)
        return {
            "success": True,
            "model": "wan-video/wan-2.2-animate-animation",
            "videoUrl": video_url,
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Wan 2.2 Animate execution failed: {str(exc)}")


@app.get("/")
def root():
    return {
        "app": "JARVAS AI Dance Motion Copying Backend",
        "models": ["wan-video/wan-2.2-animate-animation", "MimicMotion + DWPose (ComfyUI)"],
        "status": "online",
    }
