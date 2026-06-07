## Local End-to-End (Expo Go + Backend Lokal)

Tujuan mode ini: semua fitur jalan lokal dulu (profil biodata + upload/camera + proses backend).

### 1) Jalankan backend

```bash
cd backend
conda activate ocr-project
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### 2) Pastikan HP dan laptop/PC satu Wi-Fi

- Expo Go di HP harus satu jaringan dengan mesin yang menjalankan backend.
- Service API sudah auto-detect host Expo dev server di `services/nutri-api.ts`.

### 3) Jalankan Expo app

```bash
cd ..
npm install
npx expo start
```

Scan QR dari Expo Go.

### 4) Uji koneksi backend dari app

Alur yang harus dites:

1. Isi data profil (gender, umur, TB, BB, aktivitas).
2. Scan Nutrition saja atau Nutrition+Ingredients.
3. Pilih gambar dari galeri/kamera.
4. Masuk Review -> Processing -> Result.
5. Pastikan status backend muncul `ok: true` di halaman hasil.

### 5) Jika tidak terhubung

Checklist cepat:

1. Backend benar-benar jalan di port 8000.
2. Firewall OS mengizinkan koneksi ke port 8000 di LAN.
3. HP dan backend satu subnet Wi-Fi.
4. Coba akses health endpoint dari browser HP:
   `http://<IP-LAPTOP-ANDA>:8000/api/v1/health`

Jika endpoint ini bisa dibuka di HP, app biasanya otomatis bisa terhubung juga.

### 6) Jika backend jalan di WSL2 (Windows)

WSL2 memakai NAT internal sehingga HP tidak bisa langsung akses IP `172.x.x.x` WSL.
Gunakan helper script berikut dari **PowerShell Run as Administrator**:

```powershell
cd S:\Skripsi\NutriVision\scripts\windows
./setup-wsl-portproxy.ps1
```

Atau via `.bat`:

```bat
S:\Skripsi\NutriVision\scripts\windows\run-setup-wsl-portproxy.bat
```

Script akan:

1. Ambil IP WSL terbaru.
2. Update `netsh interface portproxy` untuk port `8000`.
3. Tambah firewall rule inbound Windows.
4. Cetak IP host Windows yang bisa dipakai dari HP.

## 7) Mode Ngrok untuk akses dari mana saja

Kalau kamu masih development dan ingin HP bisa akses app dari luar rumah, pakai ngrok untuk backend.

1. Jalankan backend di PC.
2. Jalankan `ngrok http 8000`.
3. Set `EXPO_PUBLIC_API_BASE_URL` ke URL ngrok:
   `https://thrower-rigor-gab.ngrok-free.dev/api/v1`
4. Jalankan Expo dengan tunnel agar HP bisa buka bundle dari luar jaringan lokal.

Skrip yang sudah saya siapkan:

1. Linux/macOS: [scripts/start-dev-ngrok.sh](scripts/start-dev-ngrok.sh)
2. Windows double-click: [scripts/windows/start-dev-ngrok.bat](scripts/windows/start-dev-ngrok.bat)

Catatan:

1. Jika URL ngrok berubah, update `app.json` atau variabel `EXPO_PUBLIC_API_BASE_URL`.
2. Kalau Expo Go masih minta URL lama, restart Metro bundler setelah ubah config.

# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
