import { WaveformSynthesizer, type WaveformType } from './synthesizer';
import { WaveformRenderer } from './waveform-renderer';

export class SynthesizerUI {
  private synthesizer: WaveformSynthesizer;
  private renderer: WaveformRenderer | null = null;
  private container: HTMLElement;

  constructor(container: HTMLElement) {
    this.synthesizer = new WaveformSynthesizer();
    this.container = container;
    this.createUI();
  }

  private createUI(): void {
    this.container.innerHTML = `
      <div class="synthesizer">
        <div class="header">
          <h1>Professional Waveform Synthesizer</h1>
          <div class="status-bar">
            <span class="status-indicator" id="status">Stopped</span>
          </div>
        </div>
        
        <div class="waveform-display">
          <canvas id="waveform-canvas" width="800" height="300"></canvas>
          <div class="display-controls">
            <div class="display-mode">
              <label>Display:</label>
              <select id="display-mode">
                <option value="waveform">Waveform</option>
                <option value="spectrum">Spectrum</option>
              </select>
            </div>
            <div class="grid-toggle">
              <label>
                <input type="checkbox" id="grid-toggle" checked>
                Grid
              </label>
            </div>
          </div>
        </div>

        <div class="controls-panel">
          <div class="control-section">
            <h3>Oscillator</h3>
            <div class="control-grid">
              <div class="control-group">
                <label for="waveform">Waveform:</label>
                <select id="waveform" class="pro-select">
                  <option value="sine">Sine</option>
                  <option value="square">Square</option>
                  <option value="sawtooth">Sawtooth</option>
                  <option value="triangle">Triangle</option>
                </select>
              </div>

              <div class="control-group">
                <label for="frequency">Frequency: <span id="freq-value">440</span> Hz</label>
                <input type="range" id="frequency" class="pro-slider" min="80" max="2000" value="440" step="1">
              </div>

              <div class="control-group">
                <label for="volume">Volume: <span id="vol-value">30</span>%</label>
                <input type="range" id="volume" class="pro-slider" min="0" max="100" value="30" step="1">
              </div>
            </div>
          </div>

          <div class="control-section">
            <h3>Transport</h3>
            <div class="transport-controls">
              <button id="play-btn" class="transport-btn play-btn">
                <span class="btn-icon">▶</span>
                Play
              </button>
              <button id="stop-btn" class="transport-btn stop-btn">
                <span class="btn-icon">⏹</span>
                Stop
              </button>
            </div>
          </div>
        </div>

        <div class="preset-section">
          <h3>Quick Notes</h3>
          <div class="note-grid">
            <button class="note-btn" data-freq="261.63">C4<span>261.63</span></button>
            <button class="note-btn" data-freq="293.66">D4<span>293.66</span></button>
            <button class="note-btn" data-freq="329.63">E4<span>329.63</span></button>
            <button class="note-btn" data-freq="349.23">F4<span>349.23</span></button>
            <button class="note-btn" data-freq="392.00">G4<span>392.00</span></button>
            <button class="note-btn" data-freq="440.00">A4<span>440.00</span></button>
            <button class="note-btn" data-freq="493.88">B4<span>493.88</span></button>
          </div>
        </div>
      </div>
    `;

    this.initializeRenderer();
    this.attachEventListeners();
    this.startRenderLoop();
  }

  private initializeRenderer(): void {
    const canvas = this.container.querySelector('#waveform-canvas') as HTMLCanvasElement;
    if (canvas) {
      try {
        this.renderer = new WaveformRenderer(canvas);
        this.renderer.startAnimation();
      } catch (error) {
        console.error('Failed to initialize WebGL renderer:', error);
        this.showFallbackDisplay(canvas);
      }
    }
  }

  private showFallbackDisplay(canvas: HTMLCanvasElement): void {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = '20px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('WebGL2 not supported', canvas.width / 2, canvas.height / 2);
    }
  }

  private attachEventListeners(): void {
    const waveformSelect = this.container.querySelector('#waveform') as HTMLSelectElement;
    const frequencySlider = this.container.querySelector('#frequency') as HTMLInputElement;
    const volumeSlider = this.container.querySelector('#volume') as HTMLInputElement;
    const playButton = this.container.querySelector('#play-btn') as HTMLButtonElement;
    const stopButton = this.container.querySelector('#stop-btn') as HTMLButtonElement;
    const freqValue = this.container.querySelector('#freq-value') as HTMLSpanElement;
    const volValue = this.container.querySelector('#vol-value') as HTMLSpanElement;
    const noteButtons = this.container.querySelectorAll('.note-btn') as NodeListOf<HTMLButtonElement>;
    const statusIndicator = this.container.querySelector('#status') as HTMLSpanElement;

    // Play button
    playButton.addEventListener('click', async () => {
      try {
        const frequency = parseFloat(frequencySlider.value);
        const waveform = waveformSelect.value as WaveformType;
        const volume = parseFloat(volumeSlider.value) / 100;
        
        await this.synthesizer.start(frequency, waveform, volume);
        playButton.disabled = true;
        stopButton.disabled = false;
        statusIndicator.textContent = 'Playing';
        statusIndicator.className = 'status-indicator playing';
      } catch (error) {
        console.error('Failed to start synthesizer:', error);
      }
    });

    // Stop button
    stopButton.addEventListener('click', () => {
      this.synthesizer.stop();
      playButton.disabled = false;
      stopButton.disabled = true;
      statusIndicator.textContent = 'Stopped';
      statusIndicator.className = 'status-indicator';
    });

    // Parameter controls
    frequencySlider.addEventListener('input', () => {
      const frequency = parseFloat(frequencySlider.value);
      freqValue.textContent = frequency.toString();
      this.synthesizer.updateFrequency(frequency);
      this.updateRenderer();
    });

    volumeSlider.addEventListener('input', () => {
      const volume = parseFloat(volumeSlider.value);
      volValue.textContent = volume.toString();
      this.synthesizer.updateVolume(volume / 100);
      this.updateRenderer();
    });

    waveformSelect.addEventListener('change', () => {
      const waveform = waveformSelect.value as WaveformType;
      this.synthesizer.updateWaveform(waveform);
      this.updateRenderer();
    });

    // Note buttons
    noteButtons.forEach(button => {
      button.addEventListener('click', () => {
        const frequency = parseFloat(button.dataset.freq || '440');
        frequencySlider.value = frequency.toString();
        freqValue.textContent = frequency.toString();
        this.synthesizer.updateFrequency(frequency);
        this.updateRenderer();
      });
    });

    // Initial button states
    stopButton.disabled = true;

    // Handle window resize
    window.addEventListener('resize', () => {
      this.handleResize();
    });
  }

  private updateRenderer(): void {
    if (this.renderer) {
      const frequency = parseFloat((this.container.querySelector('#frequency') as HTMLInputElement).value);
      const volume = parseFloat((this.container.querySelector('#volume') as HTMLInputElement).value) / 100;
      const waveform = (this.container.querySelector('#waveform') as HTMLSelectElement).value;
      
      this.renderer.updateParameters(frequency, volume, waveform);
    }
  }

  private startRenderLoop(): void {
    // Update renderer parameters continuously
    setInterval(() => {
      this.updateRenderer();
    }, 16); // ~60fps
  }

  private handleResize(): void {
    const canvas = this.container.querySelector('#waveform-canvas') as HTMLCanvasElement;
    if (canvas && this.renderer) {
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (rect) {
        this.renderer.resize(rect.width, 300);
      }
    }
  }
}