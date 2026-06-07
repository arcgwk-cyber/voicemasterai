import soundfile as sf
import pyloudnorm as pyln
from pydub import AudioSegment
import numpy as np

def normalize_loudness(input_path: str, output_path: str, target_lufs: float = -14.0, boost_db: float = 0.0):
    """
    Normalizes the audio loudness to the target LUFS, and applies an optional dB boost.
    """
    # pyloudnorm works with float arrays
    data, rate = sf.read(input_path)
    
    # measure the loudness first
    meter = pyln.Meter(rate) # create BS.1770 meter
    loudness = meter.integrated_loudness(data)
    
    # loudness normalize audio to target LUFS
    loudness_normalized_audio = pyln.normalize.loudness(data, loudness, target_lufs)
    
    # Apply volume boost
    if boost_db != 0.0:
        multiplier = 10 ** (boost_db / 20.0)
        loudness_normalized_audio *= multiplier
        
    # Clip to prevent integer wrapping and severe audio distortion
    loudness_normalized_audio = np.clip(loudness_normalized_audio, -1.0, 1.0)
        
    # Save using soundfile
    sf.write(output_path, loudness_normalized_audio, rate)
    
    return output_path

def apply_boost(input_path: str, output_path: str, boost_db: float):
    """
    Applies a simple volume boost using pydub
    """
    audio = AudioSegment.from_file(input_path)
    boosted = audio + boost_db
    
    # Export
    ext = output_path.split('.')[-1]
    boosted.export(output_path, format=ext)
    
    return output_path
