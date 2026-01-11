import { useEffect, useRef, useState } from 'react';
import { BleManager, Device } from 'react-native-ble-plx';
import { Buffer } from 'buffer';
import { Platform, PermissionsAndroid } from 'react-native';

const SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const CHARACTERISTIC_UUID_ECG = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
const CHARACTERISTIC_UUID_BPM = '6e400004-b5a3-f393-e0a9-e50e24dcca9e';

type OnSampleFn = (centered: number, raw: number) => void;
type OnBpmFn = (bpm: number) => void;

export function useEcgBle(onSample: OnSampleFn, onBpm?: OnBpmFn) {
  const managerRef = useRef(new BleManager());
  const [device, setDevice] = useState<Device | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [discovered, setDiscovered] = useState<Device[]>([]);
  const [bpm, setBpm] = useState<number | null>(null);

  useEffect(() => {
    const mgr = managerRef.current;
    const sub = mgr.onStateChange((state) => {
      console.log('[BLE] State changed to:', state);
      if (state === 'PoweredOn') {
        console.log('[BLE] powered on and ready');
      }
    }, true);
    return () => {
      sub.remove();
      mgr.destroy();
    };
  }, []);

  async function requestAndroidPermissions() {
    if (Platform.OS !== 'android') return true;
    const apiLevel = Number(Platform.Version) || 0;
    const perms: any[] = [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];

    if (apiLevel >= 31) {
      perms.push(
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE
      );
    } else {
      perms.push(PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION);
    }

    const result = await PermissionsAndroid.requestMultiple(perms);
    const ok = Object.values(result).every(
      (v) => v === PermissionsAndroid.RESULTS.GRANTED
    );

    if (!ok) {
      console.warn('[BLE] required permissions not granted', result);
    } else {
      console.log('[BLE] permissions granted');
    }

    return ok;
  }

  const startScan = async () => {
    await requestAndroidPermissions();
    const mgr = managerRef.current;
    setIsScanning(true);
    setDiscovered([]);
    console.log('[BLE] starting scan...');
    mgr.startDeviceScan(null, null, (error, scannedDevice) => {
      if (error) {
        console.warn('scan error', error);
        setIsScanning(false);
        return;
      }
      if (!scannedDevice) return;

      console.log('[BLE] found device', scannedDevice.name, scannedDevice.id);

      setDiscovered((prev) => {
        if (prev.find((d) => d.id === scannedDevice.id)) return prev;
        return [...prev, scannedDevice];
      });

      if (
        (scannedDevice.name && scannedDevice.name.includes('ECG-C3')) ||
        (scannedDevice.serviceUUIDs &&
          scannedDevice.serviceUUIDs
            .map((s) => s.toLowerCase())
            .includes(SERVICE_UUID))
      ) {
        mgr.stopDeviceScan();
        connectToDevice(scannedDevice);
        setIsScanning(false);
      }
    });
  };

  const connectToDevice = async (d: Device) => {
    try {
      console.log('[BLE] connecting to', d.id, d.name);
      const connected = await d.connect({ requestMTU: 256 });
      console.log('[BLE] connected, discovering services...');
      await connected.discoverAllServicesAndCharacteristics();
      console.log('[BLE] services discovered');
      setDevice(connected);
      await subscribeToCharacteristics(connected);
    } catch (e) {
      console.error('[BLE] connect error:', e);
    }
  };

  const subscribeToCharacteristics = async (d: Device) => {
    console.log('[BLE] Starting characteristic subscriptions...');

    try {
      console.log('[BLE] Subscribing to BPM characteristic...');
      d.monitorCharacteristicForService(
        SERVICE_UUID,
        CHARACTERISTIC_UUID_BPM,
        (error, char) => {
          if (error) {
            console.error('[BLE] BPM monitor error:', error.message);
            return;
          }
          if (!char?.value) {
            console.warn('[BLE] BPM notification with no value');
            return;
          }
          try {
            const b = Buffer.from(char.value, 'base64');
            console.log(
              '[BLE] BPM packet received, length:',
              b.length,
              'bytes:',
              Array.from(b)
            );

            if (b.length >= 2) {
              const bpmRaw = b.readUInt16LE(0);
              console.log('[BLE] BPM UPDATE:', bpmRaw);
              setBpm(bpmRaw);
              if (onBpm) {
                onBpm(bpmRaw);
              }
            } else {
              console.warn('[BLE] BPM payload too short:', b.length);
            }
          } catch (err) {
            console.error('[BLE] parsing BPM packet failed:', err);
          }
        }
      );
      console.log('[BLE] BPM characteristic subscription set up');
    } catch (err) {
      console.error('[BLE] subscribe BPM failed:', err);
    }

    try {
      console.log('[BLE] Subscribing to ECG characteristic...');
      d.monitorCharacteristicForService(
        SERVICE_UUID,
        CHARACTERISTIC_UUID_ECG,
        (error, char) => {
          if (error) {
            console.warn('[BLE] ECG monitor error', error);
            return;
          }
          if (!char?.value) return;
          try {
            const b = Buffer.from(char.value, 'base64');
            for (let i = 0; i + 1 < b.length; i += 2) {
              const rawSample = b.readInt16LE(i);
              const centeredSample = rawSample / 2048;
              onSample(centeredSample, rawSample);
            }
          } catch (err) {
            console.warn('[BLE] parsing ECG packet failed', err);
          }
        }
      );
      console.log('[BLE]  ECG characteristic subscription set up');
    } catch (err) {
      console.error('[BLE]  subscribe ECG failed:', err);
    }
  };

  const disconnect = async () => {
    if (!device) {
      console.log('[BLE] no device to disconnect');
      return;
    }

    try {
      console.log('[BLE] disconnecting from', device.name || device.id);
      await device.cancelConnection();
    } catch (e) {
      console.warn('[BLE] disconnect error', e);
    } finally {
      setDevice(null);
      setBpm(null);
    }
  };

  const connectById = async (id: string) => {
    if (!managerRef.current) return;
    try {
      const candidate = discovered.find((d) => d.id === id);
      const d = candidate
        ? candidate
        : await managerRef.current.connectToDevice(id);
      const connected = await d.connect();
      await connected.discoverAllServicesAndCharacteristics();
      setDevice(connected);
      await subscribeToCharacteristics(connected);
    } catch (e) {
      console.warn('connectById error', e);
    }
  };

  return {
    startScan,
    disconnect,
    device,
    connectById,
    isScanning,
    discovered,
    bpm,
  };
}
