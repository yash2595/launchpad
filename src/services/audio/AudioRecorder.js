class AudioRecorder {
  constructor() {
    this.stream = null;
    this.mediaRecorder = null;
    this.chunks = [];
  }

  async requestPermission() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("getUserMedia is not supported in this browser");
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.stream = stream;
      return stream;
    } catch (err) {
      // Normalize error message for denied permissions
      const message = err && err.name === 'NotAllowedError'
        ? 'Microphone permission denied'
        : err && err.message
        ? err.message
        : 'Unable to acquire microphone permission';
      throw new Error(message);
    }
  }

  startRecording(stream) {
    if (!stream) {
      throw new Error('A MediaStream must be provided to start recording');
    }

    if (typeof MediaRecorder === 'undefined') {
      throw new Error('MediaRecorder is not supported in this browser');
    }

    this.chunks = [];
    this.stream = stream;

    try {
      const options = {};
      // Create MediaRecorder; let browser pick best mimeType if unspecified
      this.mediaRecorder = new MediaRecorder(stream, options);

      this.mediaRecorder.addEventListener('dataavailable', (evt) => {
        if (evt.data && evt.data.size > 0) this.chunks.push(evt.data);
      });

      this.mediaRecorder.start();
      return this.mediaRecorder;
    } catch (err) {
      throw new Error('Failed to start MediaRecorder: ' + (err && err.message));
    }
  }

  stopRecording() {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        // Ensure tracks are stopped if a stream exists
        if (this.stream) {
          this.stream.getTracks().forEach((t) => t.stop());
        }
        return reject(new Error('No active MediaRecorder to stop'));
      }

      const onStop = () => {
        try {
          const blob = new Blob(this.chunks, { type: 'audio/webm' });

          // Stop all media tracks
          if (this.stream) {
            this.stream.getTracks().forEach((t) => t.stop());
          }

          // Cleanup
          this.mediaRecorder.removeEventListener('stop', onStop);
          this.mediaRecorder = null;
          this.stream = null;
          this.chunks = [];

          resolve(blob);
        } catch (err) {
          reject(err);
        }
      };

      this.mediaRecorder.addEventListener('stop', onStop);

      try {
        if (this.mediaRecorder.state !== 'inactive') this.mediaRecorder.stop();
      } catch (err) {
        this.mediaRecorder.removeEventListener('stop', onStop);
        reject(err);
      }
    });
  }
}

export default AudioRecorder;
