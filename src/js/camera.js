const CameraModule = {
  video: null,
  canvas: null,
  ctx: null,
  stream: null,
  isRunning: false,
  animationId: null,

  async init(videoElement, canvasElement) {
    this.video = videoElement;
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      this.video.srcObject = this.stream;
      
      return new Promise((resolve) => {
        this.video.onloadedmetadata = () => {
          this.canvas.width = this.video.videoWidth;
          this.canvas.height = this.video.videoHeight;
          resolve();
        };
      });
    } catch (error) {
      console.error('Camera access failed:', error);
      throw new Error('Unable to access camera. Please grant camera permission.');
    }
  },

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.video.play();
    this.processFrame();
  },

  stop() {
    this.isRunning = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  },

  async processFrame() {
    if (!this.isRunning) return;

    await FaceMeshModule.processFrame(this.video);

    if (FaceMeshModule.hasFaceDetected()) {
      FaceMeshModule.drawLandmarks(this.canvas, FaceMeshModule.getCurrentLandmarks());
    } else {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    this.animationId = requestAnimationFrame(() => this.processFrame());
  },

  capture() {
    if (!this.isRunning || !FaceMeshModule.hasFaceDetected()) {
      return null;
    }

    const captureCanvas = document.createElement('canvas');
    captureCanvas.width = this.video.videoWidth;
    captureCanvas.height = this.video.videoHeight;
    const captureCtx = captureCanvas.getContext('2d');

    captureCtx.translate(captureCanvas.width, 0);
    captureCtx.scale(-1, 1);
    captureCtx.drawImage(this.video, 0, 0);

    const imageData = captureCanvas.toDataURL('image/jpeg', 0.8);
    const landmarks = FaceMeshModule.getCurrentLandmarks();

    return {
      imageData,
      landmarks: JSON.parse(JSON.stringify(landmarks))
    };
  },

  getVideoElement() {
    return this.video;
  }
};
