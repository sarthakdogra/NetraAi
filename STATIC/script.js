class NetraAI {
    constructor() {
        this.lastResult = '';
        this.autoSpeak = true;
        this.isDetecting = false;
        this.init();
    }

    init() {
        this.bindEvents();
        this.startCameraFeed();
        this.setupAccessibility();
        this.speak("Netra AI Currency Detection ready. Use tab to navigate, enter to activate buttons.");
    }

    bindEvents() {
        document.getElementById('detectBtn').addEventListener('click', () => this.detectCurrency());
        document.getElementById('calibrateBtn').addEventListener('click', () => this.calibrate());
        document.getElementById('helpBtn').addEventListener('click', () => this.showHelp());
        document.getElementById('speakBtn').addEventListener('click', () => this.speakResult());
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey) {
                switch(e.key) {
                    case 'd': e.preventDefault(); this.detectCurrency(); break;
                    case 'c': e.preventDefault(); this.calibrate(); break;
                    case 'h': e.preventDefault(); this.showHelp(); break;
                    case 's': e.preventDefault(); this.speakResult(); break;
                }
            }
        });

        // Accessibility options
        document.getElementById('highContrast').addEventListener('change', (e) => {
            document.body.classList.toggle('high-contrast', e.target.checked);
        });
        
        document.getElementById('largeText').addEventListener('change', (e) => {
            document.body.classList.toggle('large-text', e.target.checked);
        });
        
        document.getElementById('autoSpeak').addEventListener('change', (e) => {
            this.autoSpeak = e.target.checked;
        });
    }

    async startCameraFeed() {
        try {
            const updateFeed = async () => {
                const response = await fetch('/camera/frame');
                const data = await response.json();
                document.getElementById('cameraFeed').src = data.image;
                
                // Update connection status
                this.updateStatus('Camera Active', 'success');
            };
            
            updateFeed();
            setInterval(updateFeed, 100); // 10 FPS
            
        } catch (error) {
            console.error('Camera error:', error);
            this.updateStatus('Camera Error', 'error');
        }
    }

    async detectCurrency() {
        if (this.isDetecting) return;
        
        this.isDetecting = true;
        const detectBtn = document.getElementById('detectBtn');
        const resultDisplay = document.getElementById('resultDisplay');
        
        // UI feedback
        detectBtn.classList.add('loading');
        detectBtn.disabled = true;
        resultDisplay.textContent = 'Detecting...';
        this.speak('Detecting currency, please hold note steady');
        
        try {
            const response = await fetch('/detect', { method: 'POST' });
            const data = await response.json();
            
            if (data.success) {
                const message = `Detected ₹${data.denomination}`;
                resultDisplay.textContent = message;
                this.lastResult = message;
                
                // Update confidence bar
                const confidenceFill = document.querySelector('.confidence-fill');
                confidenceFill.style.width = `${data.confidence}%`;
                
                // Color code confidence
                if (data.confidence > 70) {
                    confidenceFill.style.background = 'var(--success-color)';
                } else if (data.confidence > 40) {
                    confidenceFill.style.background = 'var(--warning-color)';
                } else {
                    confidenceFill.style.background = 'var(--danger-color)';
                }
                
                if (this.autoSpeak) {
                    this.speak(`${message} with ${Math.round(data.confidence)} percent confidence`);
                }
                
                this.updateStatus('Detection Complete', 'success');
                
            } else {
                resultDisplay.textContent = 'Could not detect currency';
                this.lastResult = 'Detection failed';
                
                if (this.autoSpeak) {
                    this.speak('Could not detect currency clearly. Please adjust lighting or position.');
                }
                
                this.updateStatus('Detection Failed', 'warning');
            }
            
        } catch (error) {
            console.error('Detection error:', error);
            resultDisplay.textContent = 'Detection Error';
            this.updateStatus('System Error', 'error');
            
            if (this.autoSpeak) {
                this.speak('Detection error occurred');
            }
        } finally {
            this.isDetecting = false;
            detectBtn.classList.remove('loading');
            detectBtn.disabled = false;
        }
    }

    async calibrate() {
        const calibrateBtn = document.getElementById('calibrateBtn');
        const resultDisplay = document.getElementById('resultDisplay');
        
        calibrateBtn.classList.add('loading');
        calibrateBtn.disabled = true;
        resultDisplay.textContent = 'Calibrating...';
        
        this.speak('Calibration mode. Hold one note in the center of camera.');
        
        try {
            const response = await fetch('/calibrate', { method: 'POST' });
            const data = await response.json();
            
            if (data.success) {
                resultDisplay.textContent = 'Calibration Complete';
                this.lastResult = `Calibration successful. HSV values: ${data.hsv.h}, ${data.hsv.s}, ${data.hsv.v}`;
                
                if (this.autoSpeak) {
                    this.speak('Calibration complete. Check console for HSV values.');
                }
                
                this.updateStatus('Calibration Done', 'success');
                
            } else {
                resultDisplay.textContent = 'Calibration Failed';
                this.updateStatus('Calibration Error', 'error');
            }
            
        } catch (error) {
            console.error('Calibration error:', error);
            resultDisplay.textContent = 'Calibration Error';
            this.updateStatus('System Error', 'error');
        } finally {
            calibrateBtn.classList.remove('loading');
            calibrateBtn.disabled = false;
        }
    }

    showHelp() {
        const helpText = `
            Netra AI Currency Detection Help:
            
            Controls:
            - Detect Currency: Ctrl+D or click button
            - Calibrate: Ctrl+C or click button  
            - Help: Ctrl+H or click button
            - Speak Result: Ctrl+S or click button
            
            Usage:
            1. Position currency note in camera view
            2. Ensure number band is visible and well-lit
            3. Click Detect Currency or press Ctrl+D
            4. Listen for audio result
            
            Accessibility:
            - Full keyboard navigation with Tab
            - Screen reader compatible
            - High contrast mode available
            - All results spoken aloud
            
            For best results, use good lighting and hold note steady.
        `;
        
        document.getElementById('resultDisplay').textContent = 'Help displayed - see console';
        console.log(helpText);
        this.speak("Help information displayed. Check browser console for full instructions. Use Control plus D to detect, Control plus C to calibrate.");
        this.updateStatus('Help Shown', 'info');
    }

    async speak(text) {
        try {
            await fetch('/speak', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text })
            });
        } catch (error) {
            console.error('TTS error:', error);
        }
    }
    let mediaRecorder, audioChunks = [];
document.getElementById('micBtn').addEventListener('click', async function () {
    // Speak, then start recording
    await fetch('/speak', {method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({text:"Listening. Speak your command."})});
    
    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];
        mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
        mediaRecorder.onstop = () => {
            const audioBlob = new Blob(audioChunks);
            const formData = new FormData();
            formData.append("audio", audioBlob, "audio.wav");
            fetch('/speech', {method: "POST", body: formData })
                .then(r=>r.json()).then(data=>{
                    if(data && data.text){
                        processVoskCommand(data.text);
                    }
                });
        };
        mediaRecorder.start();
        setTimeout(() => mediaRecorder.stop(), 4000); // 4 seconds
    });
});

// Example simple mapping logic (put this in script.js too)
function processVoskCommand(text){
    text = text.toLowerCase();
    if(text.includes('detect')) detectCurrency();
    else if(text.includes('calibrate')) calibrate();
    else if(text.includes('describe')) describeScene();
    else if(text.includes('help')) showHelp();
    else if(text.includes('exit')) window.close();
    else fetch('/speak', {method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({text:"Please say: detect currency, calibrate, or describe scene."})});
}


    speakResult() {
        if (this.lastResult) {
            this.speak(this.lastResult);
        } else {
            this.speak('No result to speak');
        }
    }

    updateStatus(message, type) {
        const statusText = document.getElementById('statusText');
        const indicator = document.querySelector('.indicator-dot');
        
        statusText.textContent = message;
        
        // Update indicator color
        const colors = {
            success: 'var(--success-color)',
            warning: 'var(--warning-color)',
            error: 'var(--danger-color)',
            info: 'var(--primary-color)'
        };
        
        indicator.style.background = colors[type] || colors.info;
    }

    setupAccessibility() {
        // Add ARIA labels and roles
        const buttons = document.querySelectorAll('.btn');
        buttons.forEach(btn => {
            btn.setAttribute('role', 'button');
            btn.setAttribute('tabindex', '0');
        });
        
        // Add focus management
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Tab') {
                // Ensure focus is visible
                setTimeout(() => {
                    const focused = document.activeElement;
                    if (focused && focused.classList.contains('btn')) {
                        focused.style.outline = '3px solid var(--primary-color)';
                    }
                }, 10);
            }
        });
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new NetraAI();
});
