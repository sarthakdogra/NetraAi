from ultralytics import YOLO
import easyocr
import torch
import cv2

print("Loading YOLO model...")
yolo_model = YOLO("yolov8m.pt")
print("YOLO loaded")

device = "cuda" if torch.cuda.is_available() else "cpu"
print("Loading EasyOCR...")
ocr_reader = easyocr.Reader(["en"], gpu=(device == "cuda"))
print("EasyOCR loaded")

BRANDED_OBJECTS = [
    "laptop", "cell phone", "bottle", "tv", "book", "shoe",
    "backpack", "credit card", "car", "person", "handbag",
    "cup", "keyboard", "mouse",
]

def detect_objects(frame) -> list[str]:
    try:
        results = yolo_model(frame, verbose=False)
        found = []
        for r in results:
            for box in r.boxes:
                cls_id = int(box.cls[0])
                cls_name = yolo_model.names[cls_id]
                conf = float(box.conf[0])
                if conf < 0.4:
                    continue
                x1, y1, x2, y2 = [int(c) for c in box.xyxy[0]]
                h, w = frame.shape[:2]
                x1, y1 = max(0, x1), max(0, y1)
                x2, y2 = min(w, x2), min(h, y2)
                if x2 <= x1 or y2 <= y1:
                    continue
                sub = frame[y1:y2, x1:x2]
                label = cls_name
                if cls_name in BRANDED_OBJECTS and sub.size > 0:
                    try:
                        texts = ocr_reader.readtext(sub, detail=0)
                        brand = " ".join(texts).strip()
                        if len(brand) > 2:
                            label = f"{brand} {cls_name}"
                    except Exception:
                        pass
                found.append(label)
        return list(dict.fromkeys(found))[:12]
    except Exception as e:
        return [f"Detection error: {e}"]

def get_bounding_boxes(frame) -> list[dict]:
    # Returns bounding boxes to draw on the UI overlay
    try:
        results = yolo_model(frame, verbose=False)
        boxes_out = []
        for r in results:
            for box in r.boxes:
                cls_id = int(box.cls[0])
                cls_name = yolo_model.names[cls_id]
                conf = float(box.conf[0])
                if conf < 0.4:
                    continue
                x1, y1, x2, y2 = [int(c) for c in box.xyxy[0]]
                boxes_out.append({
                    "label": cls_name,
                    "confidence": conf,
                    "box": [x1, y1, x2, y2]
                })
        return boxes_out
    except Exception as e:
        return []
