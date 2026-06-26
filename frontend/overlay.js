window.drawBoxes = function(boxes) {
    const canvas = document.getElementById('overlay-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const img = document.getElementById('camera-img');
    
    // We assume the camera feed is 640x480 as set in backend
    const CAM_W = 640;
    const CAM_H = 480;

    // Wait for image to load or just use its client dimensions
    // We need to match the canvas size to the image layout size
    canvas.width = img.clientWidth;
    canvas.height = img.clientHeight;

    // Calculate scale and offset because object-fit is 'contain'
    const scale = Math.min(canvas.width / CAM_W, canvas.height / CAM_H);
    const renderW = CAM_W * scale;
    const renderH = CAM_H * scale;
    const offsetX = (canvas.width - renderW) / 2;
    const offsetY = (canvas.height - renderH) / 2;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.lineWidth = 2;
    ctx.strokeStyle = '#00d4ff';
    ctx.font = '14px "Space Mono", monospace';

    boxes.forEach(b => {
        const [x1, y1, x2, y2] = b.box;
        
        // Scale coordinates to the displayed image
        const sx1 = offsetX + (x1 * scale);
        const sy1 = offsetY + (y1 * scale);
        const sx2 = offsetX + (x2 * scale);
        const sy2 = offsetY + (y2 * scale);
        const w = sx2 - sx1;
        const h = sy2 - sy1;

        ctx.strokeRect(sx1, sy1, w, h);

        // Draw label
        const label = `${b.label} ${Math.round(b.confidence * 100)}%`;
        ctx.fillStyle = 'rgba(0, 212, 255, 0.8)';
        ctx.fillRect(sx1, sy1 > 20 ? sy1 - 20 : sy1, ctx.measureText(label).width + 8, 20);
        ctx.fillStyle = '#050a0e';
        ctx.fillText(label, sx1 + 4, sy1 > 20 ? sy1 - 5 : sy1 + 15);
    });
};
