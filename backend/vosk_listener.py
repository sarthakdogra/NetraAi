import json
import threading
import queue
from vosk import Model, KaldiRecognizer
import pyaudio

# Use the existing model in models folder if available, 
# otherwise one will need to be downloaded.
MODEL_PATH = "models/vosk-model-small-en-us-0.15"

class VoskListener:
    def __init__(self, callback=None):
        self.callback = callback
        self.running = False
        self.thread = None
        self.q = queue.Queue()
        try:
            self.model = Model(MODEL_PATH)
            self.recognizer = KaldiRecognizer(self.model, 16000)
            self.audio = pyaudio.PyAudio()
            self.stream = None
            self.initialized = True
            print("Vosk listener initialized successfully.")
        except Exception as e:
            print(f"Error initializing Vosk: {e}")
            self.initialized = False

    def audio_callback(self, in_data, frame_count, time_info, status):
        self.q.put(in_data)
        return (None, pyaudio.paContinue)

    def listen_loop(self):
        self.stream = self.audio.open(
            format=pyaudio.paInt16,
            channels=1,
            rate=16000,
            input=True,
            frames_per_buffer=8000,
            stream_callback=self.audio_callback
        )
        self.stream.start_stream()

        while self.running:
            try:
                data = self.q.get(timeout=0.5)
                if self.recognizer.AcceptWaveform(data):
                    result = json.loads(self.recognizer.Result())
                    text = result.get("text", "")
                    if text and self.callback:
                        self.callback(text)
            except queue.Empty:
                pass
            except Exception as e:
                print(f"Vosk error: {e}")

        if self.stream:
            self.stream.stop_stream()
            self.stream.close()

    def start(self):
        if not self.initialized:
            return
        self.running = True
        self.thread = threading.Thread(target=self.listen_loop, daemon=True)
        self.thread.start()

    def stop(self):
        self.running = False
        if self.thread:
            self.thread.join()
        if hasattr(self, 'audio') and self.audio:
            self.audio.terminate()
