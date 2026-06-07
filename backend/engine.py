import sys
import json
import asyncio
import logging
from fastapi import FastAPI, WebSocket, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
import uvicorn
import shutil
import os
import tempfile
import math
import uuid

# Configure Logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("VoiceMasterAI")

app = FastAPI()

# Restrict CORS Origins
ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Concurrency Limiter
ai_semaphore = asyncio.Semaphore(1)

EXPORTS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "exports")
os.makedirs(EXPORTS_DIR, exist_ok=True)

from pipeline.extract import extract_audio
from pipeline.enhance import apply_noise_reduction
from pipeline.separate import separate_vocals
from pipeline.loudness import normalize_loudness

@app.get("/")
def read_root():
    return {"status": "VoiceMaster AI Engine is running"}

@app.get("/api/download")
def download_file(filename: str):
    # Path Traversal Prevention
    safe_filename = os.path.basename(filename)
    file_path = os.path.join(EXPORTS_DIR, safe_filename)
    
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found")
        
    return FileResponse(file_path, filename=safe_filename)

def process_pipeline_sync(
    file_path: str, 
    base_name: str, 
    temp_dir: str, 
    processing_mode: str, 
    target_loudness: int, 
    boost_db: float, 
    export_format: str
) -> str:
    """Synchronous pipeline logic to be run in a separate thread."""
    # Step 1: Extract to intermediate WAV
    extracted_wav = os.path.join(temp_dir, f"{base_name}_extracted.wav")
    logger.info(f"Extracting to {extracted_wav}...")
    extract_audio(file_path, extracted_wav, format="wav", bitrate="192k")
    
    current_audio = extracted_wav
    
    # Step 2: Processing Mode
    if processing_mode == "vocal_isolation":
        logger.info(f"Running Demucs vocal isolation on {current_audio}...")
        out_dir = os.path.join(temp_dir, "demucs_out")
        separate_vocals(current_audio, out_dir)
        current_audio = os.path.join(out_dir, "htdemucs", f"{base_name}_extracted", "vocals.wav")
        if not os.path.exists(current_audio):
            raise FileNotFoundError(f"Demucs output not found at {current_audio}")
    else:
        logger.info(f"Running DeepFilterNet enhancement on {current_audio}...")
        enhanced_wav = os.path.join(temp_dir, f"{base_name}_enhanced.wav")
        apply_noise_reduction(current_audio, enhanced_wav)
        current_audio = enhanced_wav
        
    # Step 3: Loudness Normalization & Volume Boost
    logger.info(f"Applying Loudness Normalization and Boost to {current_audio}...")
    normalized_wav = os.path.join(temp_dir, f"{base_name}_normalized.wav")
    normalize_loudness(current_audio, normalized_wav, target_lufs=target_loudness, boost_db=boost_db)
    current_audio = normalized_wav
    
    # Step 4: Final Export to EXPORTS_DIR
    final_filename = f"{base_name}_VoiceMaster.{export_format}"
    final_output = os.path.join(EXPORTS_DIR, final_filename)
    
    logger.info(f"Exporting final file to {final_output}...")
    if export_format == "wav":
        shutil.copy2(current_audio, final_output)
    else:
        bitrate_str = "320k" if export_format == "mp3" else "1000k"
        extract_audio(current_audio, final_output, format=export_format, bitrate=bitrate_str)
        
    return final_filename

@app.post("/api/process")
async def process_audio(
    file: UploadFile = File(...),
    target_loudness: int = Form(-14),
    export_format: str = Form("mp3"),
    volume_boost_percent: int = Form(100),
    processing_mode: str = Form("noise_reduction")
):
    boost_db = 20 * math.log10(max(1, volume_boost_percent) / 100.0)
    
    logger.info(f"Processing uploaded file: {file.filename}")
    logger.info(f"Settings -> Mode: {processing_mode}, Target: {target_loudness} LUFS, Export: {export_format}, Boost: {volume_boost_percent}% ({boost_db:.2f} dB)")
    
    # Use a unique temp directory for this request
    req_id = str(uuid.uuid4())[:8]
    temp_dir = os.path.join(tempfile.gettempdir(), f"voicemaster_{req_id}")
    os.makedirs(temp_dir, exist_ok=True)
    
    try:
        base_name = os.path.splitext(file.filename)[0]
        upload_path = os.path.join(temp_dir, f"uploaded_{file.filename}")
        
        with open(upload_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        # Run ML processing concurrently safe
        async with ai_semaphore:
            final_filename = await asyncio.to_thread(
                process_pipeline_sync,
                upload_path,
                base_name,
                temp_dir,
                processing_mode,
                target_loudness,
                boost_db,
                export_format
            )
            
        return {
            "status": "success", 
            "filename": final_filename,
            "message": "Processing completed successfully"
        }
        
    except Exception as e:
        import traceback
        logger.error(f"Pipeline error: {traceback.format_exc()}")
        return {"status": "error", "message": str(e)}
    finally:
        # Cleanup ALL temporary files for this request
        if os.path.exists(temp_dir):
            shutil.rmtree(temp_dir, ignore_errors=True)
            logger.info(f"Cleaned up temporary directory {temp_dir}")

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_text()
            await websocket.send_text(f"Message text was: {data}")
    except Exception as e:
        logger.error(f"WebSocket error: {e}")

if __name__ == "__main__":
    logger.info("Starting VoiceMaster AI Backend on port 8000")
    uvicorn.run(app, host="127.0.0.1", port=8000)
