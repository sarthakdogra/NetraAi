import pyttsx3
import threading

class TTSHelper:
    def __init__(self):
        self.engine = pyttsx3.init()
        # Optional: configure voice properties here
        # self.engine.setProperty('rate', 150)
        self.lock = threading.Lock()

    def speak(self, text: str):
        # We run speak in a separate thread so it doesn't block the backend async loops
        def _speak():
            with self.lock:
                # Re-initialize engine within thread if needed, or use a persistent engine if safe.
                # pyttsx3 can sometimes have issues running in different threads. 
                # A safer approach for threading with pyttsx3 is creating an engine per thread.
                engine = pyttsx3.init()
                engine.say(text)
                engine.runAndWait()

        t = threading.Thread(target=_speak, daemon=True)
        t.start()

tts = TTSHelper()

def speak_text(text: str):
    tts.speak(text)
