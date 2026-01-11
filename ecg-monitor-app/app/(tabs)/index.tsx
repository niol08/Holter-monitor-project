import React, { useState, useEffect, useRef } from 'react';
import {
  Text,
  View,
  StyleSheet,
  Image,
  ScrollView,
  Platform,
  TouchableOpacity,
  Modal,
  FlatList,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import ECGSkiaGraph from '@/components/EcgGraph';
import { useEcgBle } from '@/hooks/useEcgBle';
import { useEcgUploader } from '@/hooks/useEcgUploader';
import Animated from 'react-native-reanimated';

export default function Index() {
  const hours = new Date().getHours();
  let greeting = 'Good Morning';
  if (hours >= 12 && hours < 17) {
    greeting = 'Good Afternoon';
  } else if (hours >= 17 || hours < 5) {
    greeting = 'Good Evening';
  }
  const [sample, setSample] = useState(0);
  const [scannerVisible, setScannerVisible] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const sampleQueueRef = useRef<number[]>([]);
  const { addSample, isUploading, lastLabel, lastConfidence, lastUpdated } =
    useEcgUploader('https://niol08-ecg-backend.hf.space/predict-ecg/?file');
  const {
    startScan,
    device,
    isScanning,
    disconnect,
    connectById,
    discovered,
    bpm,
  } = useEcgBle((centered, raw) => {
    sampleQueueRef.current.push(raw);
  });
  useEffect(() => {
    const SAMPLE_INTERVAL_MS = 10;
    const VISUAL_SCALE = 200;
    const NORMALIZE_DIV = 2048;
    const id = setInterval(() => {
      const q = sampleQueueRef.current;
      if (q.length === 0) return;
      const take = Math.min(q.length, 12);
      const chunk: number[] = [];
      for (let i = 0; i < take; i++) {
        chunk.push(q.shift()!);
      }
      let idx = 0;
      const step = () => {
        if (idx >= chunk.length) return;
        const raw = chunk[idx++];
        const normalized = raw / NORMALIZE_DIV;
        const visual = raw / VISUAL_SCALE;
        setSample(visual);
        addSample(raw);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, SAMPLE_INTERVAL_MS);
    return () => clearInterval(id);
  }, [addSample]);
  const frameImage = device
    ? require('@/assets/images/frame-connected.png')
    : isScanning
    ? require('@/assets/images/Frame.png')
    : require('@/assets/images/Frame.png');
  const handlePress = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      if (device) {
        await disconnect();
      } else {
        await startScan();
      }
    } catch (err) {
      console.warn('[BLE] button handler error', err);
    } finally {
      setIsBusy(false);
    }
  };
  const hrColor =
    bpm != null && (bpm < 60 || bpm > 100) ? '#D32000' : '#24D141';
  const hrColorParent =
    bpm != null && (bpm < 60 || bpm > 100) ? '#F5CBC4' : '#C2F5CB';
  return (
    <LinearGradient
      colors={['#E2FCE6', '#F6FEF7', '#FAFAFA', '#F7F7F7']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.container}
    >
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <View style={styles.nav}>
          <View>
            <Text style={styles.font18}>{greeting}</Text>
            <Text style={styles.font14}>How are you doing today?</Text>
          </View>
          <View style={styles.icons}>
            <TouchableOpacity activeOpacity={0.85} onPress={handlePress}>
              <View style={styles.frame}>
                <Animated.Image
                  source={frameImage}
                  style={[styles.connectImage, isScanning && { opacity: 0.5 }]}
                />
              </View>
            </TouchableOpacity>
            <Image
              source={require('@/assets/images/user.png')}
              height={34}
              width={34}
            />
          </View>
        </View>
        <ScrollView style={styles.sub} showsVerticalScrollIndicator={false}>
          <View style={styles.heartRateContainer}>
            <View style={styles.heartRateChild1}>
              <Image
                source={require('@/assets/images/heart-icon.png')}
                height={16}
                width={16}
              />
              <Text>Heart Rate</Text>
            </View>
            <View
              style={[styles.heartRateChild2, { borderColor: hrColorParent }]}
            >
              <Text style={[styles.number, { color: hrColor }]}>
                {bpm != null ? Math.round(bpm) : '--'}
              </Text>
              <Text style={styles.bpm}>bpm</Text>
            </View>
            <View style={styles.heartRateChild3}>
              <View style={styles.malignant}></View>
              <Text style={styles.malignantText}>{'< 60'}</Text>
              <View style={styles.benign}></View>
              <Text style={styles.benignText}>{'60 - 100'}</Text>
              <View style={styles.malignant}></View>
              <Text style={styles.malignantText}>{'> 100'}</Text>
            </View>
          </View>
          <View style={styles.heartRhythmContainer}>
            <Image
              source={require('@/assets/images/rhythm.png')}
              height={16}
              width={16}
            />
            <View>
              <Text style={styles.heartRhythmType}>
                {lastLabel ? lastLabel : 'Unknown'}
              </Text>
              <Text style={styles.heartRhythmText}>Heart Rhythm</Text>
            </View>
          </View>
          <View style={{ flex: 1, justifyContent: 'center', marginBottom: 14 }}>
            <ECGSkiaGraph newDataPoint={sample} />
          </View>
          <View style={styles.heartRateContainer}>
            <View style={styles.heartRateChild1}>
              <Image
                source={require('@/assets/images/mood.png')}
                height={16}
                width={16}
              />
              <Text>Mood Tracking</Text>
            </View>
            <View style={styles.heartRateChild4}>
              <Image
                source={require('@/assets/images/excited.png')}
                height={45}
                width={45}
              />
            </View>
            <View style={styles.heartRateChild5}>
              <Text style={styles.preMood}>You are currently</Text>
              <Text style={styles.mood}>{`"Excited"`}</Text>
            </View>
          </View>
        </ScrollView>
        <TouchableOpacity style={styles.alarm}>
          <Image
            source={require('@/assets/images/alarm.png')}
            height={24}
            width={24}
          />
        </TouchableOpacity>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
    paddingHorizontal: Platform.OS === 'ios' ? 16 : 10,
    paddingTop: Platform.OS === 'ios' ? 10 : 0,
  },
  sub: {
    flexGrow: 1,
    flex: 1,
  },
  connectImage: {
    width: 20,
    height: 20,
  },
  nav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  font18: {
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 22,
    color: '#030303',
    letterSpacing: -0.2,
  },
  font14: {
    fontSize: 14,
    color: '#A3ADA4',
    letterSpacing: -0.2,
    lineHeight: 22,
    fontWeight: '500',
  },
  frame: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#D0F9D8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  icons: {
    display: 'flex',
    flexDirection: 'row',
  },
  heartRateContainer: {
    backgroundColor: '#FFFFFF',
    height: 180,
    borderWidth: 0.5,
    borderColor: '#EDEDED',
    borderRadius: 16,
    marginBottom: 14,
  },
  heartRateChild1: {
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
    marginLeft: 12,
    marginTop: 12,
    marginBottom: 14,
  },
  heartRateChild2: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 93,
    height: 93,
    borderRadius: 46.5,
    borderWidth: 9,
    marginLeft: 'auto',
    marginRight: 'auto',
    borderColor: '#C2F5CB',
    paddingTop: 5,
  },
  number: {
    color: '#24D141',
    fontWeight: '500',
    // lineHeight: 22,
    fontSize: 28,
    letterSpacing: -0.2,
  },
  bpm: {
    fontWeight: '500',
    // lineHeight: 22,
    fontSize: 12,
    letterSpacing: -0.2,
    color: '#CDCDCD',
    // marginTop: 4,
  },
  heartRateChild3: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  malignant: {
    backgroundColor: '#D32000',
    height: 11,
    width: 11,
    borderRadius: 3,
  },
  malignantText: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 22,
    letterSpacing: -0.2,
    color: '#989898',
  },
  benign: {
    backgroundColor: '#24D141',
    height: 11,
    width: 11,
    borderRadius: 3,
    marginLeft: 8,
  },
  benignText: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 22,
    letterSpacing: -0.2,
    color: '#989898',
    marginRight: 8,
  },
  heartRhythmContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderColor: '#EDEDED',
    borderWidth: 0.5,
    flexDirection: 'row',
    padding: 14,
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
  },
  heartRhythmType: {
    fontWeight: 600,
    lineHeight: 22,
    letterSpacing: -0.2,
    fontSize: 13,
    color: '#333',
    textTransform: 'capitalize',
  },
  heartRhythmText: {
    fontWeight: 400,
    lineHeight: 22,
    letterSpacing: -0.2,
    fontSize: 13,
    color: '#989898',
  },
  heartRateChild4: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 93,
    height: 93,
    marginLeft: 'auto',
    marginRight: 'auto',
    paddingTop: 5,
  },
  preMood: {
    color: '#989898',
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 22,
    letterSpacing: -0.2,
  },
  mood: {
    color: '#24D141',
    fontSize: 12,
    fontWeight: '600',
    // lineHeight: 22,
    letterSpacing: -0.2,
    textTransform: 'uppercase',
  },
  heartRateChild5: {
    marginTop: 8,
    flexDirection: 'row',
    gap: 3,
    justifyContent: 'center',
    // alignItems: 'center',
  },
  alarm: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FC0000',
    justifyContent: 'center',
    alignItems: 'center',
    bottom: Platform.OS === 'ios' ? 34 : 40,
    right: 20,
  },
});
