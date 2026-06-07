import ffmpeg
import os

def extract_audio(input_path: str, output_path: str, format="mp3", bitrate="320k"):
    """
    Extracts audio from a video file or converts an audio file to the target format.
    """
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Input file not found: {input_path}")
        
    try:
        stream = ffmpeg.input(input_path)
        stream = ffmpeg.output(stream, output_path, format=format, audio_bitrate=bitrate)
        ffmpeg.run(stream, overwrite_output=True, quiet=True)
        return output_path
    except ffmpeg.Error as e:
        print(f"FFmpeg extraction error: {e.stderr.decode() if e.stderr else str(e)}")
        raise
