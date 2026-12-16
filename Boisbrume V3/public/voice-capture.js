// Audio runs on the browser's audio thread. Signalling and permissions stay on
// the main thread. Each frame is 40 ms of mono audio at 16 kHz.
class BoisbrumeCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frame = new Float32Array(640);
    this.count = 0;
    this.phase = 0;
    this.last = 0;
    this.enabled = false;
    this.port.onmessage = ({data}) => {
      if (data?.enabled !== undefined) {
        this.enabled = !!data.enabled;
        if (!this.enabled) this.count = 0;
      }
    };
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel?.length) return true;
    for (let i = 0; i < channel.length; i++) {
      const sample = channel[i];
      this.phase += 16000 / sampleRate;
      if (this.phase >= 1) {
        this.phase -= 1;
        if (this.enabled) {
          this.frame[this.count++] = this.last + (sample - this.last) * (1 - this.phase);
          if (this.count === 640) {
            const ready = this.frame;
            this.frame = new Float32Array(640);
            this.count = 0;
            this.port.postMessage(ready, [ready.buffer]);
          }
        }
      }
      this.last = sample;
    }
    return true;
  }
}
class BoisbrumePlayback extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = [];
    this.cursor = 0;
    this.started = false;
    this.waited = 0;
    this.port.onmessage = ({data}) => {
      if (data === 'clear') {
        this.queue = [];
        this.cursor = 0;
        this.started = false;
        this.waited = 0;
      } else if (data instanceof Float32Array) {
        // Drop stale frames after a network pause. Delay stays below 280 ms.
        if (this.queue.length >= 7) this.queue.shift();
        this.queue.push(data);
      }
    };
  }
  process(_, outputs) {
    const out = outputs[0]?.[0];
    if (!out) return true;
    if (!this.started && this.queue.length) {
      this.waited += out.length;
      // Flush a final single frame even if nobody speaks again.
      if (this.queue.length >= 2 || this.waited >= sampleRate * .06) {
        this.started = true;
        this.waited = 0;
      }
    }
    for (let i = 0; i < out.length; i++) {
      if (!this.started) { out[i] = 0; continue; }
      const frame = this.queue[0];
      if (!frame) { out[i] = 0; this.started = false; continue; }
      out[i] = frame[this.cursor++] || 0;
      if (this.cursor >= frame.length) {
        this.queue.shift();
        this.cursor = 0;
      }
    }
    return true;
  }
}
registerProcessor('boisbrume-capture', BoisbrumeCapture);
registerProcessor('boisbrume-playback', BoisbrumePlayback);
