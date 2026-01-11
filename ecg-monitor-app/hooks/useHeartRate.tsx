import { useRef, useState } from 'react';

export function useHeartRate(sampleRate = 50) {
  const [bpm, setBpm] = useState<number | null>(null);

  const bufferRef = useRef<number[]>([]);
  const lastPeakTimeRef = useRef<number | null>(null);
  const rrIntervalsRef = useRef<number[]>([]);

  const MAX_HISTORY_SECONDS = 4;
  const MIN_PEAK_INTERVAL = 0.25;
  const MAX_PEAK_INTERVAL = 2.0;
  const RR_SMOOTH_COUNT = 6;
  const THRESHOLD_FACTOR = 0.7;
  const MIN_THRESHOLD = 0.02;
  const DEBUG = false;

  function addEcgSample(sample: number) {
    const now = performance.now() / 1000;
    const buffer = bufferRef.current;
    buffer.push(sample);
    const maxLen = Math.ceil(sampleRate * MAX_HISTORY_SECONDS);
    if (buffer.length > maxLen) buffer.splice(0, buffer.length - maxLen);

    const len = buffer.length;
    if (len < 3) return;

    const prev2 = buffer[len - 3];
    const prev = buffer[len - 2];
    const curr = buffer[len - 1];

    const avgAmp =
      buffer.reduce((a, b) => a + Math.abs(b), 0) / Math.max(1, buffer.length);
    const threshold = Math.max(MIN_THRESHOLD, avgAmp * THRESHOLD_FACTOR);

    const isLocalMax = prev > prev2 && prev > curr;

    if (isLocalMax && prev > threshold) {
      if (DEBUG)
        console.log('[HR] peak', prev.toFixed(3), 'thr', threshold.toFixed(3));
      const lastPeak = lastPeakTimeRef.current;
      const interval = lastPeak ? now - lastPeak : null;

      if (
        interval &&
        interval > MIN_PEAK_INTERVAL &&
        interval < MAX_PEAK_INTERVAL
      ) {
        rrIntervalsRef.current.push(interval);
        if (rrIntervalsRef.current.length > RR_SMOOTH_COUNT)
          rrIntervalsRef.current.shift();

        const meanRR =
          rrIntervalsRef.current.reduce((a, b) => a + b, 0) /
          rrIntervalsRef.current.length;
        const bpmCalc = 60 / meanRR;
        if (bpmCalc > 30 && bpmCalc < 220) {
          setBpm(bpmCalc);
          if (DEBUG) console.log('[HR] bpm', Math.round(bpmCalc));
        }
      }
      lastPeakTimeRef.current = now;
    }
  }

  return { bpm, addEcgSample };
}
