import { useEffect, useRef, useState } from 'react';
import RNFS from 'react-native-fs';

interface UploadResult {
  status: number;
  labelName: string | null;
  confidence: number | null;
  rawResponse?: any;
}

export function useEcgUploader(apiUrl: string) {
  const bufferRef = useRef<number[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [lastLabel, setLastLabel] = useState<string | null>(null);
  const [lastConfidence, setLastConfidence] = useState<number | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const UPLOAD_INTERVAL_MS = 30 * 1000;
  const SAMPLE_COUNT = 500;

  const addSample = (raw: number) => {
    bufferRef.current.push(raw);
    if (bufferRef.current.length > SAMPLE_COUNT * 2) {
      bufferRef.current.splice(0, bufferRef.current.length - SAMPLE_COUNT * 2);
    }
  };

  const uploadTxtFile = async (): Promise<UploadResult | null> => {
    if (bufferRef.current.length < SAMPLE_COUNT) {
      console.log(
        '[Uploader] Not enough samples yet for upload:',
        bufferRef.current.length
      );
      return null;
    }

    const samples = bufferRef.current.slice(-SAMPLE_COUNT);
    const txtContent = samples.join('\n');
    const path = `${RNFS.CachesDirectoryPath}/ecg_${Date.now()}.txt`;

    try {
      await RNFS.writeFile(path, txtContent, 'utf8');
      const form = new FormData();
      form.append('file', {
        uri: 'file://' + path,
        type: 'text/plain',
        name: 'ecg_data.txt',
      } as any);

      setIsUploading(true);
      console.log('[Uploader] uploading file to', apiUrl, 'path', path);
      const res = await fetch(apiUrl, {
        method: 'POST',
        body: form,
      });

      let json: any = null;
      try {
        json = await res.json();
      } catch (parseErr) {
        console.warn('[Uploader] failed to parse JSON response', parseErr);
      }

      if (!res.ok) {
        console.warn(
          '[Uploader] upload returned non-OK status',
          res.status,
          json
        );
      }

      const labelName = json?.aggregate?.label_name ?? null;
      const confidence = json?.aggregate?.majority_confidence_mean ?? null;

      setLastLabel(labelName);
      setLastConfidence(confidence !== undefined ? confidence : null);
      setLastUpdated(new Date());

      console.log(
        `[Uploader] Uploaded ECG file -> label=${labelName} confidence=${confidence}`
      );

      return {
        status: res.status,
        labelName,
        confidence,
        rawResponse: json,
      };
    } catch (err) {
      console.warn('[Uploader] Upload failed:', err);
      setLastLabel(null);
      setLastConfidence(null);
      setLastUpdated(new Date());
      return null;
    } finally {
      setIsUploading(false);
      RNFS.unlink(path).catch(() => {});
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      uploadTxtFile();
    }, UPLOAD_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  const getBufferLength = () => bufferRef.current.length;

  return {
    addSample,
    uploadTxtFile,
    isUploading,
    lastLabel,
    lastConfidence,
    lastUpdated,
    getBufferLength,
  };
}
