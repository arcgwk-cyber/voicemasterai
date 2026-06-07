import os
import subprocess

def separate_vocals(input_path: str, output_dir: str):
    """
    Separates vocals and instrumentals using Demucs.
    """
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Input file not found: {input_path}")
        
    os.makedirs(output_dir, exist_ok=True)
    
    try:
        # Limit PyTorch and OpenBLAS/MKL threads to prevent system lockups (100% CPU usage freeze)
        env = os.environ.copy()
        env["OMP_NUM_THREADS"] = "1"
        env["MKL_NUM_THREADS"] = "1"
        env["OPENBLAS_NUM_THREADS"] = "1"
        env["TORCH_NUM_THREADS"] = "1"
        env["NUMEXPR_NUM_THREADS"] = "1"
        env["RAYON_NUM_THREADS"] = "1"
        env["TRACT_NUM_THREADS"] = "1"
        
        # Invoke demucs via subprocess
        # Format can be mp3, flac, wav. We'll use mp3 to save space if needed.
        # --segment 2 reduces memory usage dramatically so it can run comfortably on 4GB RAM.
        cmd = ["demucs", "--out", output_dir, "--mp3", "-j", "1", "--segment", "2", input_path]
        
        # In a real desktop app, we'd stream stdout to parse progress.
        subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env)
        
        # Demucs creates a folder for the model, then the track name
        model_name = "htdemucs"
        base_name = os.path.splitext(os.path.basename(input_path))[0]
        
        vocals_path = os.path.join(output_dir, model_name, base_name, "vocals.mp3")
        instrumental_path = os.path.join(output_dir, model_name, base_name, "no_vocals.mp3")
        
        return {
            "vocals": vocals_path if os.path.exists(vocals_path) else None,
            "instrumental": instrumental_path if os.path.exists(instrumental_path) else None
        }
    except subprocess.CalledProcessError as e:
        print(f"Demucs error: {e.stderr.decode()}")
        raise
