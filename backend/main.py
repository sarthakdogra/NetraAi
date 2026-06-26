import cv2
import threading
import time
import asyncio
import json
import base64
import numpy as np
from datetime import datetime
from collections import deque

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import HTMLResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
import uvicorn

from backend.detect import detect_objects, get_bounding_boxes
from backend.blip_module import describe_scene
from backend.models import AnalysisResult
from backend.vosk_listener import VoskListener

app = FastAPI(title="Netra AI API")

# Serve frontend static files
app.mount("/static", StaticFiles(directory="frontend"), name="static")

camera = cv2.VideoCapture(0)
if not camera.isOpened():
    camera = cv2.VideoCapture(1)
camera.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
camera.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)

last_frame = None
frame_lock = threading.Lock()
camera_active = True
analysis_history = deque(maxlen=20)
connected_clients: list[WebSocket] = []
clients_lock = asyncio.Lock()

AUTO_INTERVAL = 5   # Fallback scan interval

def frame_to_b64(frame) -> str:
    _, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 70])
    return base64.b64encode(buf).decode("utf-8")

def compute_mse(imageA, imageB):
    grayA = cv2.cvtColor(imageA, cv2.COLOR_BGR2GRAY)
    grayB = cv2.cvtColor(imageB, cv2.COLOR_BGR2GRAY)
    err = np.sum((grayA.astype("float") - grayB.astype("float")) ** 2)
    err /= float(grayA.shape[0] * grayA.shape[1])
    return err

def full_analysis(frame, is_scene_change=False) -> dict:
    desc = describe_scene(frame)
    objs = detect_objects(frame)
    boxes = get_bounding_boxes(frame)
    
    # Speak out the description if it's a scene change (handled by frontend now)
    pass

    return {
        "timestamp": datetime.now().strftime("%H:%M:%S"),
        "description": desc,
        "objects": objs,
        "boxes": boxes,
        "image_b64": frame_to_b64(frame),
        "is_scene_change": is_scene_change
    }

def camera_loop():
    global last_frame, camera_active
    while camera_active:
        ret, frame = camera.read()
        if ret:
            with frame_lock:
                last_frame = frame.copy()
        time.sleep(0.03)

async def broadcast(payload: dict):
    msg = json.dumps(payload)
    async with clients_lock:
        dead = []
        for ws in connected_clients:
            try:
                await ws.send_text(msg)
            except Exception:
                dead.append(ws)
        for ws in dead:
            connected_clients.remove(ws)

async def auto_analysis_loop():
    await asyncio.sleep(3)   # warmup
    last_analyzed_frame = None
    time_since_last_scan = 0

    while camera_active:
        with frame_lock:
            frame = last_frame.copy() if last_frame is not None else None

        if frame is not None:
            is_scene_change = False
            trigger_scan = False

            if last_analyzed_frame is not None:
                mse = compute_mse(frame, last_analyzed_frame)
                if mse > 800: # Threshold for scene change
                    is_scene_change = True
                    trigger_scan = True
            else:
                trigger_scan = True # First scan
            
            if time_since_last_scan >= AUTO_INTERVAL:
                trigger_scan = True

            if trigger_scan:
                loop = asyncio.get_event_loop()
                result = await loop.run_in_executor(None, full_analysis, frame, is_scene_change)
                analysis_history.appendleft(result)
                await broadcast({"type": "analysis", "data": result})
                print(f"[{result['timestamp']}] Analysis sent. Scene Change: {is_scene_change}")
                last_analyzed_frame = frame
                time_since_last_scan = 0
            else:
                time_since_last_scan += 0.5
        
        await asyncio.sleep(0.5)

def on_vosk_text(text):
    print(f"[Vosk Recognized]: {text}")
    # In the future, parse intents. E.g., if "describe" in text, trigger manual scan.

@app.on_event("startup")
async def startup():
    t = threading.Thread(target=camera_loop, daemon=True)
    t.start()
    asyncio.create_task(auto_analysis_loop())
    
    vosk_listener = VoskListener(callback=on_vosk_text)
    vosk_listener.start()
    app.state.vosk_listener = vosk_listener

    print("Netra AI backend started ✓")

@app.on_event("shutdown")
async def shutdown():
    global camera_active
    camera_active = False
    camera.release()
    if hasattr(app.state, 'vosk_listener'):
        app.state.vosk_listener.stop()

@app.get("/", response_class=HTMLResponse)
async def root():
    with open("frontend/index.html", "r") as f:
        return f.read()

@app.get("/history")
async def history():
    return list(analysis_history)

def generate_frames():
    global last_frame
    while camera_active:
        with frame_lock:
            frame = last_frame.copy() if last_frame is not None else None
        if frame is not None:
            ret, buffer = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 70])
            frame_bytes = buffer.tobytes()
            yield (b'--frame\r\n'
                   b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')
        time.sleep(0.05)

@app.get("/video_feed")
async def video_feed():
    return StreamingResponse(generate_frames(), media_type="multipart/x-mixed-replace; boundary=frame")

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    async with clients_lock:
        connected_clients.append(websocket)
    
    if analysis_history:
        await websocket.send_text(json.dumps({
            "type": "history",
            "data": list(analysis_history),
        }))

    try:
        while True:
            raw = await websocket.receive_text()
            msg = json.loads(raw)
            if msg.get("action") == "analyze":
                with frame_lock:
                    frame = last_frame.copy() if last_frame is not None else None
                if frame is not None:
                    loop = asyncio.get_event_loop()
                    result = await loop.run_in_executor(None, full_analysis, frame, False)
                    analysis_history.appendleft(result)
                    await websocket.send_text(json.dumps({"type": "analysis", "data": result}))
    except WebSocketDisconnect:
        async with clients_lock:
            if websocket in connected_clients:
                connected_clients.remove(websocket)

if __name__ == "__main__":
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8080, reload=False)
