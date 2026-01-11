import serial, time

PORT = "COM6"          
BAUD = 115200
SAMPLES = 500           

ser = serial.Serial(PORT, BAUD, timeout=1)
time.sleep(2)
print("Collecting ECG data...")

values = []
while len(values) < SAMPLES:
    line = ser.readline().decode(errors='ignore').strip()
    if not line or line == "!": 
        continue
    try:
        val = int(line)
        values.append(val)
    except ValueError:
        continue

ser.close()
print(f"✅ Collected {len(values)} samples")


with open("ecg_sample.txt", "w") as f:
    for v in values:
        f.write(f"{v}\n")

print("📁 Saved as ecg_sample.txt")
