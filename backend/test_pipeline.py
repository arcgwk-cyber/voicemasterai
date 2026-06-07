import numpy as np
import soundfile as sf
import os
import sys

# Ensure pipeline modules can be imported
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pipeline.extract import extract_audio
from pipeline.enhance import apply_noise_reduction

def create_noisy_audio(filename):
    print("Generating noisy audio file...")
    sample_rate = 44100
    duration = 2.0 # seconds
    t = np.linspace(0, duration, int(sample_rate * duration), False)
    # Generate a 440Hz sine wave (signal)
    signal = np.sin(440 * 2 * np.pi * t)
    # Generate white noise
    noise = np.random.normal(0, 0.5, signal.shape)
    # Combine signal and noise
    audio = signal + noise
    
    # Save as WAV
    sf.write(filename, audio, sample_rate)
    print(f"Created {filename}")

def test_pipeline():
    input_wav = "test_noisy.wav"
    extracted_wav = "test_extracted.wav"
    enhanced_audio = "test_enhanced.wav"
    
    try:
        # Step 0: Create test file
        create_noisy_audio(input_wav)
        
        # Step 1: Extract/Convert
        print(f"Testing extraction (convert {input_wav} to {extracted_wav})...")
        extract_audio(input_wav, extracted_wav, format="wav", bitrate="192k")
        if os.path.exists(extracted_wav):
            print(f"SUCCESS: Extraction completed. File saved at {extracted_wav}")
        else:
            print("ERROR: Extraction failed, file not found.")
            return

        # Step 2: Enhance
        print(f"Testing DeepFilterNet enhancement on {extracted_wav}...")
        try:
            apply_noise_reduction(extracted_wav, enhanced_audio)
            if os.path.exists(enhanced_audio):
                print(f"SUCCESS: Enhancement completed. File saved at {enhanced_audio}")
            else:
                print("ERROR: Enhancement failed, file not found.")
        except FileNotFoundError:
            print("ERROR: deepFilter command not found. Is DeepFilterNet installed correctly in the venv?")
            
    except Exception as e:
        print(f"Pipeline Test Error: {str(e)}")

if __name__ == "__main__":
    test_pipeline()
