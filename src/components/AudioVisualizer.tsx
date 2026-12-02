import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../services/audioEngine';

interface AudioVisualizerProps {
  mode?: 'bars' | 'waveform' | 'minimal';
  height?: number;
  className?: string;
  isPlaying?: boolean;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  mode = 'bars',
  height = 56,
  className = '',
  isPlaying = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedBarsRef = useRef<number[]>([]);
  const peakBarsRef = useRef<number[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number | null = null;
    let resizeRafId: number | null = null;
    let isDisposed = false;
    let lastTime = performance.now();

    const stopLoop = () => {
      if (animId !== null) {
        cancelAnimationFrame(animId);
        animId = null;
      }
    };

    const isDocumentHidden = () =>
      typeof document !== 'undefined' && document.hidden;

    const updateWidth = () => {
      if (mode === 'minimal') {
        if (canvas.width !== 24) canvas.width = 24;
      } else if (canvas.parentElement) {
        const parentW = Math.floor(canvas.parentElement.clientWidth);
        if (parentW > 0 && Math.abs(canvas.width - parentW) >= 2) {
          canvas.width = parentW;
        }
      }
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const width = canvas.width || 280;
      const h = canvas.height || height;
      ctx.clearRect(0, 0, width, h);

      const visualizerData = isPlaying ? audioEngine.getVisualizerData() : null;

      if (mode === 'bars') {
        // High-precision studio audio spectrum analyzer with logarithmic frequency scaling
        const barCount = Math.max(18, Math.min(48, Math.floor(width / 8.5)));
        const barWidth = Math.max(2.5, (width / barCount) * 0.7);
        const gap = (width - barCount * barWidth) / Math.max(1, barCount - 1);

        if (smoothedBarsRef.current.length !== barCount) {
          smoothedBarsRef.current = new Array(barCount).fill(0);
          peakBarsRef.current = new Array(barCount).fill(0);
        }

        const smoothed = smoothedBarsRef.current;
        const peaks = peakBarsRef.current;
        const frequencyData = visualizerData?.frequencyData;

        const decayRate = Math.pow(0.18, dt * 6.5);
        const peakDropSpeed = 160 * dt;

        for (let i = 0; i < barCount; i++) {
          let rawValue = 0;
          if (isPlaying && frequencyData && frequencyData.length > 0) {
            const minFreqBin = 1;
            const maxFreqBin = Math.max(minFreqBin + 2, Math.floor(frequencyData.length * 0.85));
            const logFactor = Math.pow(maxFreqBin / minFreqBin, i / (barCount - 1));
            const dataIndex = Math.min(
              frequencyData.length - 1,
              Math.max(0, Math.round(minFreqBin * logFactor))
            );
            rawValue = frequencyData[dataIndex] || 0;
          }

          if (!isPlaying) {
            smoothed[i] = 0;
            peaks[i] = 0;
          } else {
            if (rawValue > smoothed[i]) {
              smoothed[i] = rawValue;
            } else {
              smoothed[i] = Math.max(0, smoothed[i] * decayRate);
            }

            if (smoothed[i] >= peaks[i]) {
              peaks[i] = smoothed[i];
            } else {
              peaks[i] = Math.max(0, peaks[i] - peakDropSpeed);
            }
          }

          const barHeight = Math.max(2, (smoothed[i] / 255) * (h * 0.85));
          const x = i * (barWidth + gap);
          const y = h - barHeight;

          const intensity = Math.min(1, smoothed[i] / 210);
          if (intensity > 0.82) {
            ctx.fillStyle = '#f97316';
          } else if (intensity > 0.48) {
            ctx.fillStyle = '#fb923c';
          } else {
            ctx.fillStyle = '#ea580c';
          }

          ctx.fillRect(x, y, barWidth, barHeight);

          if (peaks[i] > 6) {
            const peakY = Math.max(0, h - (peaks[i] / 255) * (h * 0.85) - 2.5);
            ctx.fillStyle = intensity > 0.85 ? '#fed7aa' : '#f97316';
            ctx.fillRect(x, peakY, barWidth, 1.5);
          }
        }
      } else if (mode === 'waveform') {
        const waveformData = visualizerData?.waveformData;
        const sampleCount = waveformData && waveformData.length > 1 ? waveformData.length : 64;

        ctx.beginPath();
        const sliceWidth = width / (sampleCount - 1);
        let x = 0;

        for (let i = 0; i < sampleCount; i++) {
          const v = isPlaying && waveformData ? waveformData[i] / 128.0 : 1.0;
          const y = (v * h) / 2;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
          x += sliceWidth;
        }

        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1.75;
        ctx.shadowColor = 'rgba(249, 115, 22, 0.45)';
        ctx.shadowBlur = 4;
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else if (mode === 'minimal') {
        const bars = 4;
        const bw = 2.5;
        const bg = 2;
        const totalW = bars * bw + (bars - 1) * bg;
        const startX = (width - totalW) / 2;
        const frequencyData = visualizerData?.frequencyData;

        for (let i = 0; i < bars; i++) {
          const v = isPlaying && frequencyData ? (frequencyData[i * 6] || 0) / 255 : 0.15;
          const bh = Math.max(3, v * h * 0.9);
          const x = startX + i * (bw + bg);
          const y = h - bh;

          ctx.fillStyle = '#f97316';
          ctx.fillRect(x, y, bw, bh);
        }
      }
    };

    const tick = () => {
      if (isDisposed || !isPlaying || isDocumentHidden()) {
        animId = null;
        return;
      }
      drawFrame(performance.now());
      if (!isDisposed && isPlaying && !isDocumentHidden()) {
        animId = requestAnimationFrame(tick);
      } else {
        animId = null;
      }
    };

    const startLoop = () => {
      if (isDisposed || !isPlaying || isDocumentHidden()) {
        return;
      }
      if (animId !== null) return;
      lastTime = performance.now();
      animId = requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (isDocumentHidden()) {
        stopLoop();
      } else if (isPlaying) {
        lastTime = performance.now();
        drawFrame(lastTime);
        startLoop();
      } else {
        smoothedBarsRef.current.fill(0);
        peakBarsRef.current.fill(0);
        drawFrame(performance.now());
      }
    };

    updateWidth();

    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries || !entries.length) return;
      if (resizeRafId !== null) {
        cancelAnimationFrame(resizeRafId);
      }
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = null;
        if (isDisposed) return;
        updateWidth();
        if (!isPlaying && !isDocumentHidden()) {
          drawFrame(performance.now());
        }
      });
    });

    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    if (!isPlaying) {
      smoothedBarsRef.current.fill(0);
      peakBarsRef.current.fill(0);
      if (!isDocumentHidden()) {
        drawFrame(performance.now());
      }
    } else if (!isDocumentHidden()) {
      drawFrame(performance.now());
      startLoop();
    }

    return () => {
      isDisposed = true;
      stopLoop();
      if (resizeRafId !== null) {
        cancelAnimationFrame(resizeRafId);
        resizeRafId = null;
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      resizeObserver.disconnect();
    };
  }, [mode, isPlaying, height]);

  return (
    <canvas
      ref={canvasRef}
      width={mode === 'minimal' ? 24 : 320}
      height={height}
      className={`block ${className}`}
    />
  );
};
