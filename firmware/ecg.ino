#include <Arduino.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>

// --- Pinout ---
const int LO_PLUS  = 3;
const int LO_MINUS = 4;
const int ECG_PIN  = 2;

// --- Sampling & Timing ---
const float fs = 50.0;
const unsigned long samplingPeriod = 1000000UL / fs;
unsigned long lastSampleTime = 0;
const float dt = 1.0 / fs;

// --- Band-Pass Filter Parameters ---
const float low_cutoff  = 40.0;
const float high_cutoff = 0.5;
float alphaLPF, alphaHPF;
float yLPF_prev = 0, yHPF_prev = 0;
float xHPF_prev = 0;

// --- Notch Filter (50Hz Mains Hum) Parameters ---
const float f0 = 50.0;
const float Q  = 30.0;
float notch_b0, notch_b1, notch_b2;
float notch_a1, notch_a2;
float notch_x1 = 0, notch_x2 = 0, notch_y1 = 0, notch_y2 = 0;


// ----------------- BLE settings -----------------
#define SERVICE_UUID             "6E400001-B5A3-F393-E0A9-E50E24DCCA9E"
#define CHARACTERISTIC_UUID_ECG  "6E400003-B5A3-F393-E0A9-E50E24DCCA9E"
#define CHARACTERISTIC_UUID_BPM  "6E400004-B5A3-F393-E0A9-E50E24DCCA9E"

const int BATCH_SIZE = 1;

BLECharacteristic *ecgCharacteristic = nullptr;
BLECharacteristic *bpmCharacteristic = nullptr;
bool deviceConnected = false;


const unsigned long MIN_PEAK_INTERVAL_US = 800000UL; 
const unsigned long MAX_PEAK_INTERVAL_US = 1500000UL; 


const float THRESH_MULTIPLIER = 0.65f;   
const float EMA_ALPHA = 0.08f;            


const int RR_HISTORY = 6;
float rrHistory[RR_HISTORY];
int rrIndex = 0;
int rrCount = 0;
unsigned long lastPeakMicros = 0;
float lastSentBpm = 0;

float emaSignal = 0.0f;
bool emaInitialized = false;

const int PEAK_WINDOW = 3;
int sampleBuf[PEAK_WINDOW] = {0};
unsigned long timeBuf[PEAK_WINDOW] = {0};
int bufferIndex = 0;
int bufferFillCount = 0;

unsigned long totalPeaksDetected = 0;
unsigned long lastDebugPrint = 0;
unsigned long rejectedPeaksRefractory = 0;
unsigned long rejectedPeaksThreshold = 0;

void sendBpmNotification(float bpm) {
  if (!bpmCharacteristic || !deviceConnected) return;
  
  uint16_t bpmInt = (uint16_t)round(constrain(bpm, 30, 180));
  uint8_t payload[2];
  payload[0] = bpmInt & 0xFF;
  payload[1] = (bpmInt >> 8) & 0xFF;
  
  bpmCharacteristic->setValue(payload, 2);
  bpmCharacteristic->notify();
  
  Serial.printf("[BPM]  %.1f BPM (avg of %d beats)\n", bpm, rrCount);
}

class MyServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer* pServer) override { 
    deviceConnected = true; 
    Serial.println("[BLE] Connected");
    if (lastSentBpm > 0) sendBpmNotification(lastSentBpm);
  }
  void onDisconnect(BLEServer* pServer) override { 
    deviceConnected = false; 
    pServer->getAdvertising()->start(); 
    Serial.println("[BLE] Disconnected");
  }
};

void bleInit() {
  BLEDevice::init("ECG-C3");
  BLEServer *pServer = BLEDevice::createServer();
  pServer->setCallbacks(new MyServerCallbacks());
  BLEService *pService = pServer->createService(SERVICE_UUID);

  ecgCharacteristic = pService->createCharacteristic(
    CHARACTERISTIC_UUID_ECG, BLECharacteristic::PROPERTY_NOTIFY
  );
  ecgCharacteristic->addDescriptor(new BLE2902());

  bpmCharacteristic = pService->createCharacteristic(
    CHARACTERISTIC_UUID_BPM, BLECharacteristic::PROPERTY_NOTIFY
  );
  bpmCharacteristic->addDescriptor(new BLE2902());

  pService->start();
  BLEAdvertising *pAdvertising = pServer->getAdvertising();
  pAdvertising->addServiceUUID(SERVICE_UUID);
  pAdvertising->setScanResponse(true);
  pAdvertising->setMinPreferred(0x06);
  pAdvertising->setMinPreferred(0x12);
  pServer->getAdvertising()->start();
  Serial.println("[BLE] Advertising");
}

void recordPeakAndComputeBpm(unsigned long peakMicros, int amplitude) {
  totalPeaksDetected++;
  
  if (lastPeakMicros == 0) {
    lastPeakMicros = peakMicros;
    Serial.printf("[PEAK #%lu] First: amp=%d\n", totalPeaksDetected, amplitude);
    return;
  }

  unsigned long intervalUs = peakMicros - lastPeakMicros;
  float intervalS = intervalUs / 1000000.0f;
  
 
  if (intervalS < 0.6f || intervalS > 1.5f) {
    Serial.printf("[PEAK #%lu] Bad: %.3fs = %.0f BPM\n", 
                  totalPeaksDetected, intervalS, 60.0f / intervalS);
    lastPeakMicros = peakMicros;
    return;
  }

  lastPeakMicros = peakMicros;

  rrHistory[rrIndex] = intervalS;
  rrIndex = (rrIndex + 1) % RR_HISTORY;
  if (rrCount < RR_HISTORY) rrCount++;

  float sum = 0;
  for (int i = 0; i < rrCount; i++) sum += rrHistory[i];
  float meanRR = sum / rrCount;

  float bpm = 60.0f / meanRR;
  bpm = constrain(bpm, 40.0f, 100.0f);

  if (fabs(bpm - lastSentBpm) >= 2.0f || lastSentBpm == 0) {
    sendBpmNotification(bpm);
    lastSentBpm = bpm;
  }
  
  Serial.printf("[PEAK #%lu] amp=%d, RR=%lums, BPM=%.1f\n", 
                totalPeaksDetected, amplitude, intervalUs / 1000, bpm);
}

float highPassFilter(float x) {
  float y = alphaHPF * (yHPF_prev + x - xHPF_prev);
  yHPF_prev = y;
  xHPF_prev = x;
  return y;
}

float lowPassFilter(float x) {
  yLPF_prev = alphaLPF * yLPF_prev + (1 - alphaLPF) * x;
  return yLPF_prev;
}

float notchFilter(float x) {
  float y = notch_b0 * x + notch_b1 * notch_x1 + notch_b2 * notch_x2
                       - notch_a1 * notch_y1 - notch_a2 * notch_y2;
  notch_x2 = notch_x1; notch_x1 = x;
  notch_y2 = notch_y1; notch_y1 = y;
  return y;
}

int16_t notifyBuf[BATCH_SIZE];
int batchIndex = 0;

void setup() {
  Serial.begin(115200);
  delay(500);

  pinMode(LO_PLUS, INPUT);
  pinMode(LO_MINUS, INPUT);
  analogReadResolution(12);

  alphaLPF = exp(-2 * PI * low_cutoff * dt);
  alphaHPF = exp(-2 * PI * high_cutoff * dt);

  float w0 = 2 * PI * f0 / fs;
  float alpha = sin(w0) / (2 * Q);
  float cosw0 = cos(w0);
  float a0_inv = 1.0 / (1.0 + alpha);

  notch_b0 = 1 * a0_inv;
  notch_b1 = (-2 * cosw0) * a0_inv;
  notch_b2 = 1 * a0_inv;
  notch_a1 = (-2 * cosw0) * a0_inv;
  notch_a2 = (1 - alpha) * a0_inv;

  Serial.println("\n==============================");
  Serial.println("ECG - Balanced Detection");
  Serial.println("==============================");
  Serial.printf("Refractory: 600ms (max 100 BPM)\n");
  Serial.printf("Threshold: 55%% of signal\n");
  Serial.println("==============================\n");

  float initialValue = (float)analogRead(ECG_PIN);
  yHPF_prev = 0;
  xHPF_prev = initialValue;
  yLPF_prev = initialValue;

  bleInit();
  Serial.println("[READY]\n");
}

void loop() {
  unsigned long nowUs = micros();
  
  if (nowUs - lastSampleTime >= samplingPeriod) {
    lastSampleTime = nowUs;

    float x = (float)analogRead(ECG_PIN);
    float y1 = highPassFilter(x);
    float y2 = lowPassFilter(y1);
    float y3 = notchFilter(y2);

    int sampleInt = (int)round(y3 - 2048.0f);
    float absValue = (float)abs(sampleInt);


    if (!emaInitialized) {
      emaSignal = absValue;
      emaInitialized = true;
    } else {
      emaSignal = EMA_ALPHA * absValue + (1.0f - EMA_ALPHA) * emaSignal;
    }
    
    float threshold = emaSignal * THRESH_MULTIPLIER;
    threshold = constrain(threshold, 250.0f, 1800.0f);

 
    sampleBuf[bufferIndex] = sampleInt;
    timeBuf[bufferIndex] = nowUs;
    bufferIndex = (bufferIndex + 1) % PEAK_WINDOW;
    if (bufferFillCount < PEAK_WINDOW) bufferFillCount++;

    if (bufferFillCount >= PEAK_WINDOW) {
      int centerSample = sampleBuf[1];
      int centerAbs = abs(centerSample);
      
      bool isPeak = (centerAbs > abs(sampleBuf[0])) && 
                    (centerAbs > abs(sampleBuf[2]));

      if (isPeak && centerAbs > threshold) {
        unsigned long timeSince = (lastPeakMicros == 0) ? 999999999UL : (nowUs - lastPeakMicros);
        
        if (timeSince > MIN_PEAK_INTERVAL_US) {
          recordPeakAndComputeBpm(timeBuf[1], centerSample);
        } else {
          rejectedPeaksRefractory++;
        }
      } else if (isPeak) {
        rejectedPeaksThreshold++;
      }
    }

    if (nowUs - lastDebugPrint >= 3000000UL) {
      lastDebugPrint = nowUs;
      Serial.printf("[DEBUG] signal=%.0f, thresh=%.0f, peaks=%lu, rej(refr=%lu, thr=%lu), BPM=%.1f\n",
                    emaSignal, threshold, totalPeaksDetected, 
                    rejectedPeaksRefractory, rejectedPeaksThreshold, lastSentBpm);
    }

    int16_t sample = (int16_t)constrain(sampleInt, -32768, 32767);
    notifyBuf[batchIndex++] = sample;

    if (batchIndex >= BATCH_SIZE) {
      if (deviceConnected && ecgCharacteristic != nullptr) {
        uint8_t payload[BATCH_SIZE * 2];
        for (int i = 0; i < BATCH_SIZE; i++) {
          int16_t v = notifyBuf[i];
          payload[2*i] = v & 0xFF;
          payload[2*i + 1] = (v >> 8) & 0xFF;
        }
        ecgCharacteristic->setValue(payload, BATCH_SIZE * 2);
        ecgCharacteristic->notify();
      }
      batchIndex = 0;
    }
  }
}