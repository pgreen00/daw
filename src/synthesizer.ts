export type WaveformType = 'sine' | 'square' | 'sawtooth' | 'triangle';

export class WaveformSynthesizer {
  private audioContext: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private isPlaying = false;
  
  // Analysis data
  private frequencyData: Uint8Array = new Uint8Array(0);
  private timeData: Uint8Array = new Uint8Array(0);

  constructor() {
    this.initAudioContext();
  }

  private initAudioContext(): void {
    try {
      this.audioContext = new AudioContext();
      this.setupAnalyser();
    } catch (error) {
      console.error('Web Audio API is not supported in this browser:', error);
    }
  }

  private setupAnalyser(): void {
    if (!this.audioContext) return;
    
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.8;
    
    this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount);
    this.timeData = new Uint8Array(this.analyser.frequencyBinCount);
  }

  async start(frequency: number = 440, waveform: WaveformType = 'sine', volume: number = 0.3): Promise<void> {
    if (!this.audioContext || !this.analyser) {
      throw new Error('AudioContext not initialized');
    }

    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    if (this.isPlaying) {
      this.stop();
    }

    // Create oscillator and gain nodes
    this.oscillator = this.audioContext.createOscillator();
    this.gainNode = this.audioContext.createGain();

    // Configure oscillator
    this.oscillator.type = waveform;
    this.oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);

    // Configure gain (volume)
    this.gainNode.gain.setValueAtTime(volume, this.audioContext.currentTime);

    // Connect nodes: oscillator -> gain -> analyser -> destination
    this.oscillator.connect(this.gainNode);
    this.gainNode.connect(this.analyser);
    this.analyser.connect(this.audioContext.destination);

    // Start the oscillator
    this.oscillator.start();
    this.isPlaying = true;

    // Handle oscillator end
    this.oscillator.onended = () => {
      this.isPlaying = false;
    };
  }

  stop(): void {
    if (this.oscillator && this.isPlaying) {
      this.oscillator.stop();
      this.oscillator.disconnect();
      this.gainNode?.disconnect();
      this.oscillator = null;
      this.gainNode = null;
      this.isPlaying = false;
    }
  }

  updateFrequency(frequency: number): void {
    if (this.oscillator && this.audioContext) {
      this.oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
    }
  }

  updateVolume(volume: number): void {
    if (this.gainNode && this.audioContext) {
      this.gainNode.gain.setValueAtTime(volume, this.audioContext.currentTime);
    }
  }

  updateWaveform(waveform: WaveformType): void {
    if (this.oscillator) {
      this.oscillator.type = waveform;
    }
  }

  getAnalysisData(): { frequencyData: Uint8Array; timeData: Uint8Array } {
    if (this.analyser) {
      this.analyser.getByteFrequencyData(this.frequencyData as any);
      this.analyser.getByteTimeDomainData(this.timeData as any);
    }
    
    return {
      frequencyData: this.frequencyData,
      timeData: this.timeData
    };
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }
}