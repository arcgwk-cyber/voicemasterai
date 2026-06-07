import os
import ffmpeg

def apply_noise_reduction(input_path: str, output_path: str):
    """
    Applies noise reduction using FFmpeg's built-in filters (afftdn)
    to prevent system lockups caused by DeepFilterNet.
    """
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Input file not found: {input_path}")
        
    try:
        # Using afftdn (Audio FFT DeNoise) which is lightweight and won't freeze the system.
        # nf=-25 reduces noise floor by 25dB.
        stream = ffmpeg.input(input_path)
        stream = ffmpeg.output(stream, output_path, af="afftdn=nf=-25", ar=48000)
        ffmpeg.run(stream, overwrite_output=True, quiet=True)
        
        return output_path
    except ffmpeg.Error as e:
        print(f"FFmpeg noise reduction error: {e.stderr.decode() if e.stderr else str(e)}")
        raise
