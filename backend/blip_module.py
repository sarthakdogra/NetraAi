import torch
import cv2
from PIL import Image
from transformers import BlipProcessor, BlipForConditionalGeneration

print("Loading BLIP model...")
device = "cuda" if torch.cuda.is_available() else "cpu"
blip_processor = BlipProcessor.from_pretrained("Salesforce/blip-image-captioning-base")
blip_model = BlipForConditionalGeneration.from_pretrained(
    "Salesforce/blip-image-captioning-base"
).to(device)
print(f"BLIP loaded on {device}")

def describe_scene(frame) -> str:
    try:
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        pil = Image.fromarray(rgb)
        inputs = blip_processor(pil, return_tensors="pt").to(device)
        # Using beam search for higher quality captions
        out = blip_model.generate(
            **inputs, 
            max_length=80, 
            num_beams=3, 
            repetition_penalty=1.2
        )
        return blip_processor.decode(out[0], skip_special_tokens=True)
    except Exception as e:
        return f"Description error: {e}"
