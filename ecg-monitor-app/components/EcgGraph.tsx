import React, { useEffect, useRef, useState } from 'react';
import { View, LayoutChangeEvent } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';

type Props = {
  newDataPoint: number;
  height?: number;
  points?: number;
};

export default function ECGSkiaGraph({
  newDataPoint,
  height = 225,
  points = 450,
}: Props) {
  const bufferRef = useRef<number[]>(Array(points).fill(0));

  const [ecgPath, setEcgPath] = useState(() => Skia.Path.Make());
  const [minorGridPath, setMinorGridPath] = useState(() => Skia.Path.Make());
  const [majorGridPath, setMajorGridPath] = useState(() => Skia.Path.Make());

  const [width, setWidth] = useState<number>(350);

  useEffect(() => {
    const smallGrid = 5;
    const largeGrid = 25;

    const minor = Skia.Path.Make();
    const major = Skia.Path.Make();

    for (let x = 0; x <= width; x += smallGrid) {
      if (x % largeGrid === 0) {
        major.moveTo(x, 0);
        major.lineTo(x, height);
      } else {
        minor.moveTo(x, 0);
        minor.lineTo(x, height);
      }
    }

    for (let y = 0; y <= height; y += smallGrid) {
      if (y % largeGrid === 0) {
        major.moveTo(0, y);
        major.lineTo(width, y);
      } else {
        minor.moveTo(0, y);
        minor.lineTo(width, y);
      }
    }

    setMinorGridPath(minor);
    setMajorGridPath(major);
  }, [width, height]);

  useEffect(() => {
    if (typeof newDataPoint !== 'number') return;
    const buf = bufferRef.current;
    buf.push(newDataPoint);
    if (buf.length > points) buf.shift();
  }, [newDataPoint, points]);

  useEffect(() => {
    const interval = setInterval(() => {
      const buf = bufferRef.current;
      if (!buf.length) return;

      const p = Skia.Path.Make();

      // fixed spacing - important to prevent shrinking
      // const step = width / Math.max(1, points - 1);
      // const midY = height / 2;
      // const amplitude = height * 0.35; // scale to view height

      // // Start at leftmost x (oldest sample). Buffer always length == points (padded with zeros initially)
      // p.moveTo(0, midY - buf[0] * amplitude);
      // for (let i = 1; i < buf.length; i++) {
      //   p.lineTo(i * step, midY - buf[i] * amplitude);
      // }

      const step = width / Math.max(1, points - 1);
      const midY = height / 2;

      let maxAbs = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = Number(buf[i]) || 0;
        if (!isFinite(v)) continue;
        const av = Math.abs(v);
        if (av > maxAbs) maxAbs = av;
      }
      maxAbs = Math.max(maxAbs, 1);
      const amplitude = height * 0.35;
      const scale = amplitude / maxAbs;

      const first = Number(buf[0]) || 0;
      p.moveTo(0, midY - Math.max(-1e6, Math.min(1e6, first)) * scale);
      for (let i = 1; i < buf.length; i++) {
        const v = Number(buf[i]) || 0;
        const y = midY - Math.max(-1e6, Math.min(1e6, v)) * scale;
        p.lineTo(i * step, y);
      }

      setEcgPath(p);
    }, 20);

    return () => clearInterval(interval);
  }, [width, height, points]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w && w !== width) setWidth(w);
  };

  return (
    <View
      onLayout={onLayout}
      style={{
        height,
        borderRadius: 5,
        backgroundColor: '#fff',
        overflow: 'hidden',
      }}
    >
      <Canvas style={{ flex: 1 }}>
        <Path
          path={minorGridPath}
          color='#EBEDF0'
          strokeWidth={1.125}
          style='stroke'
        />
        <Path
          path={majorGridPath}
          color='#CFD1D4'
          strokeWidth={2.1}
          style='stroke'
        />
        <Path
          path={ecgPath}
          color='#FC0000'
          strokeWidth={2.2}
          style='stroke'
          strokeJoin='round'
          strokeCap='round'
        />
      </Canvas>
    </View>
  );
}
