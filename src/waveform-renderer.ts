export class WaveformRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private vertexBuffer: WebGLBuffer;
  private indexBuffer: WebGLBuffer;
  private animationId: number | null = null;
  private width: number;
  private height: number;
  
  // Uniforms
  private uResolution: WebGLUniformLocation | null = null;
  private uTime: WebGLUniformLocation | null = null;
  private uAmplitude: WebGLUniformLocation | null = null;
  private uFrequency: WebGLUniformLocation | null = null;
  private uWaveform: WebGLUniformLocation | null = null;
  private uGridOpacity: WebGLUniformLocation | null = null;

  private startTime: number = Date.now();
  private currentFrequency: number = 440;
  private currentAmplitude: number = 0.3;
  private currentWaveform: number = 0; // 0=sine, 1=square, 2=sawtooth, 3=triangle

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.width = canvas.width;
    this.height = canvas.height;

    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      premultipliedAlpha: false
    });
    
    if (!gl) {
      throw new Error('WebGL2 not supported');
    }
    
    this.gl = gl;
    this.program = this.createShaderProgram();
    this.vertexBuffer = this.createVertexBuffer();
    this.indexBuffer = this.createIndexBuffer();
    this.setupUniforms();
    this.setupGL();
  }

  private createShaderProgram(): WebGLProgram {
    const vertexShaderSource = `#version 300 es
      in vec2 a_position;
      out vec2 v_uv;
      
      void main() {
        v_uv = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `;

    const fragmentShaderSource = `#version 300 es
      precision highp float;
      
      uniform vec2 u_resolution;
      uniform float u_time;
      uniform float u_amplitude;
      uniform float u_frequency;
      uniform int u_waveform;
      uniform float u_gridOpacity;
      
      in vec2 v_uv;
      out vec4 fragColor;
      
      // Professional color palette
      const vec3 bg_color = vec3(0.08, 0.08, 0.12);
      const vec3 grid_color = vec3(0.2, 0.2, 0.3);
      const vec3 waveform_color = vec3(0.3, 0.8, 1.0);
      const vec3 glow_color = vec3(0.1, 0.4, 0.8);
      
      float generateWaveform(float x, float freq, int waveType) {
        float phase = x * freq * 2.0 * 3.14159265359 + u_time * 0.001;
        
        if (waveType == 0) {
          // Sine wave
          return sin(phase);
        } else if (waveType == 1) {
          // Square wave
          return sign(sin(phase));
        } else if (waveType == 2) {
          // Sawtooth wave
          return 2.0 * fract(phase / (2.0 * 3.14159265359)) - 1.0;
        } else {
          // Triangle wave
          float t = fract(phase / (2.0 * 3.14159265359));
          return 2.0 * abs(2.0 * t - 1.0) - 1.0;
        }
      }
      
      float drawGrid(vec2 uv) {
        vec2 grid = abs(fract(uv * 10.0) - 0.5);
        float line = smoothstep(0.0, 0.02, min(grid.x, grid.y));
        
        // Major grid lines
        vec2 majorGrid = abs(fract(uv * 2.0) - 0.5);
        float majorLine = smoothstep(0.0, 0.01, min(majorGrid.x, majorGrid.y));
        
        return mix(0.5, 1.0, majorLine) * (1.0 - line);
      }
      
      float drawWaveform(vec2 uv) {
        float x = uv.x * 4.0 - 2.0; // -2 to 2 range for better frequency display
        float wave = generateWaveform(x, u_frequency * 0.01, u_waveform) * u_amplitude;
        
        // Convert to screen space
        float screenY = wave * 0.4 + 0.5;
        float dist = abs(uv.y - screenY);
        
        // Main waveform line
        float line = 1.0 - smoothstep(0.0, 0.008, dist);
        
        // Glow effect
        float glow = 1.0 - smoothstep(0.0, 0.05, dist);
        glow *= 0.3;
        
        return line + glow;
      }
      
      float drawFrequencyMarkers(vec2 uv) {
        float markers = 0.0;
        
        // Vertical frequency markers
        for (int i = 0; i < 9; i++) {
          float x = float(i) / 8.0;
          float dist = abs(uv.x - x);
          markers += (1.0 - smoothstep(0.0, 0.002, dist)) * 0.5;
        }
        
        // Center line
        float centerDist = abs(uv.y - 0.5);
        markers += (1.0 - smoothstep(0.0, 0.001, centerDist)) * 0.8;
        
        return markers;
      }
      
      void main() {
        vec2 uv = v_uv;
        vec3 color = bg_color;
        
        // Grid
        float grid = drawGrid(uv);
        color = mix(color, grid_color, grid * u_gridOpacity);
        
        // Frequency markers
        float markers = drawFrequencyMarkers(uv);
        color = mix(color, grid_color * 1.5, markers);
        
        // Waveform
        float waveform = drawWaveform(uv);
        color = mix(color, waveform_color, waveform);
        
        // Add subtle vignette
        float vignette = 1.0 - length(uv - 0.5) * 0.8;
        color *= vignette;
        
        // Add subtle scanline effect
        float scanlines = sin(uv.y * u_resolution.y * 0.5) * 0.02 + 0.98;
        color *= scanlines;
        
        fragColor = vec4(color, 1.0);
      }
    `;

    const vertexShader = this.compileShader(this.gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = this.compileShader(this.gl.FRAGMENT_SHADER, fragmentShaderSource);
    
    const program = this.gl.createProgram();
    if (!program) throw new Error('Failed to create shader program');
    
    this.gl.attachShader(program, vertexShader);
    this.gl.attachShader(program, fragmentShader);
    this.gl.linkProgram(program);
    
    if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
      throw new Error('Failed to link shader program: ' + this.gl.getProgramInfoLog(program));
    }
    
    return program;
  }

  private compileShader(type: number, source: string): WebGLShader {
    const shader = this.gl.createShader(type);
    if (!shader) throw new Error('Failed to create shader');
    
    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);
    
    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      const error = this.gl.getShaderInfoLog(shader);
      this.gl.deleteShader(shader);
      throw new Error('Shader compilation error: ' + error);
    }
    
    return shader;
  }

  private createVertexBuffer(): WebGLBuffer {
    const vertices = new Float32Array([
      -1, -1,  // bottom left
       1, -1,  // bottom right
       1,  1,  // top right
      -1,  1   // top left
    ]);
    
    const buffer = this.gl.createBuffer();
    if (!buffer) throw new Error('Failed to create vertex buffer');
    
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, vertices, this.gl.STATIC_DRAW);
    
    return buffer;
  }

  private createIndexBuffer(): WebGLBuffer {
    const indices = new Uint16Array([0, 1, 2, 0, 2, 3]);
    
    const buffer = this.gl.createBuffer();
    if (!buffer) throw new Error('Failed to create index buffer');
    
    this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, buffer);
    this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, indices, this.gl.STATIC_DRAW);
    
    return buffer;
  }

  private setupUniforms(): void {
    this.uResolution = this.gl.getUniformLocation(this.program, 'u_resolution');
    this.uTime = this.gl.getUniformLocation(this.program, 'u_time');
    this.uAmplitude = this.gl.getUniformLocation(this.program, 'u_amplitude');
    this.uFrequency = this.gl.getUniformLocation(this.program, 'u_frequency');
    this.uWaveform = this.gl.getUniformLocation(this.program, 'u_waveform');
    this.uGridOpacity = this.gl.getUniformLocation(this.program, 'u_gridOpacity');
  }

  private setupGL(): void {
    this.gl.viewport(0, 0, this.width, this.height);
    this.gl.useProgram(this.program);
    
    // Setup vertex attributes
    const positionLocation = this.gl.getAttribLocation(this.program, 'a_position');
    this.gl.enableVertexAttribArray(positionLocation);
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vertexBuffer);
    this.gl.vertexAttribPointer(positionLocation, 2, this.gl.FLOAT, false, 0, 0);
    this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
  }

  updateParameters(frequency: number, amplitude: number, waveformType: string): void {
    this.currentFrequency = frequency;
    this.currentAmplitude = amplitude;
    
    const waveformMap: { [key: string]: number } = {
      'sine': 0,
      'square': 1,
      'sawtooth': 2,
      'triangle': 3
    };
    
    this.currentWaveform = waveformMap[waveformType] || 0;
  }

  render(): void {
    const currentTime = Date.now() - this.startTime;
    
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
    
    // Update uniforms
    if (this.uResolution) this.gl.uniform2f(this.uResolution, this.width, this.height);
    if (this.uTime) this.gl.uniform1f(this.uTime, currentTime);
    if (this.uAmplitude) this.gl.uniform1f(this.uAmplitude, this.currentAmplitude);
    if (this.uFrequency) this.gl.uniform1f(this.uFrequency, this.currentFrequency);
    if (this.uWaveform) this.gl.uniform1i(this.uWaveform, this.currentWaveform);
    if (this.uGridOpacity) this.gl.uniform1f(this.uGridOpacity, 0.3);
    
    // Draw
    this.gl.drawElements(this.gl.TRIANGLES, 6, this.gl.UNSIGNED_SHORT, 0);
  }

  startAnimation(): void {
    if (this.animationId) return;
    
    const animate = () => {
      this.render();
      this.animationId = requestAnimationFrame(animate);
    };
    
    animate();
  }

  stopAnimation(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.canvas.width = width;
    this.canvas.height = height;
    this.gl.viewport(0, 0, width, height);
  }

  destroy(): void {
    this.stopAnimation();
    this.gl.deleteProgram(this.program);
    this.gl.deleteBuffer(this.vertexBuffer);
    this.gl.deleteBuffer(this.indexBuffer);
  }
}