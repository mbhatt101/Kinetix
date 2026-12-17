# KinetixMobile — Geolocation Attendance & HR Management System

A three-tier attendance and HR system built with:
- **`api/`**: Node.js + Express + TypeScript + Prisma (SQLite for local dev, **MS SQL Server** ready for production hosting)
- **`web/`**: Vite + React + TypeScript + Tailwind CSS HR & Admin Portal
- **`mobile/`**: React Native (Expo + TypeScript) mobile app with GPS & geofence verification

---

## 1. Local Development Setup

### Backend API (`api/`)
```powershell
cd d:\KinetixMobile\api
npm install
npx prisma generate --schema=prisma/schema.sqlserver.prisma
npx prisma db push --schema=prisma/schema.sqlserver.prisma
npm run prisma:seed
npm run dev
```
The API listens on `http://localhost:4000`.

### Seeded Demo Accounts (Password: `Password123!`)
- **Admin**: `admin@kinetix.local`
- **Manager**: `manager@kinetix.local`
- **Employee**: `emp1@kinetix.local`

### Vite React HR Portal (`web/`)
```powershell
cd d:\KinetixMobile\web
npm install
npm run dev
```
Open `http://localhost:5173`.

### Expo Mobile App (`mobile/`)
```powershell
cd d:\KinetixMobile\mobile
npm install
npx expo start
```
Set `EXPO_PUBLIC_API_URL` in `mobile/.env` to your machine's LAN IP (e.g., `http://192.168.1.25:4000`) when testing on a physical phone via Expo Go.

---

## 2. Hosting the API with MS SQL Server

1. Provision an MS SQL Server database and set `DATABASE_URL` in `api/.env`:
   ```env
   DATABASE_URL="sqlserver://your-sql-host:1433;database=Kinetix;user=sa;password=YourStrongPassword!;encrypt=true;trustServerCertificate=true"
   ```
2. Generate the Prisma client and push the MS SQL schema:
   ```powershell
   cd d:\KinetixMobile\api
   npx prisma generate --schema=prisma/schema.sqlserver.prisma
   npx prisma db push --schema=prisma/schema.sqlserver.prisma
   npm run prisma:seed
   ```
3. Build and start the production server:
   ```powershell
   npm run build
   npm start
   ```

---

## 3. Production Hosting with IIS Reverse Proxy & NSSM

### A. Build & Run API as an NSSM Service
1. Build the API (`api/dist/index.js` listens on `PORT`, default `4000`):
   ```powershell
   cd d:\Kinetix\api
   npm install
   npx prisma generate
   npm run build
   ```
2. Ensure `api/.env` contains production values (`PORT=4000`, strong `JWT_SECRET`, production `DATABASE_URL`).
3. Register the API service using NSSM (run PowerShell as Administrator):
   ```powershell
   nssm install KinetixAPI "C:\Program Files\nodejs\node.exe"
   nssm set KinetixAPI AppDirectory "d:\Kinetix\api"
   nssm set KinetixAPI AppParameters "dist\index.js"
   nssm set KinetixAPI AppStdout "d:\Kinetix\api\logs\out.log"
   nssm set KinetixAPI AppStderr "d:\Kinetix\api\logs\err.log"
   nssm start KinetixAPI
   ```

### B. Build & Run Web Portal as an NSSM Service
`web/src/api/client.ts` defaults `API_BASE` to `""` (same-origin `/api/...`), so no `VITE_API_URL` is needed when IIS proxies both the web app and `/api/*` under the same HTTPS domain.

1. Build the web app:
   ```powershell
   cd d:\Kinetix\web
   npm install
   npm run build
   ```
2. Install a static file server (e.g. `npm install -g serve`) and register it with NSSM:
   ```powershell
   nssm install KinetixWeb "C:\Users\<USER>\AppData\Roaming\npm\serve.cmd"
   nssm set KinetixWeb AppDirectory "d:\Kinetix\web"
   nssm set KinetixWeb AppParameters "-s dist -l 5173"
   nssm start KinetixWeb
   ```
   *(Alternative: serve `d:\Kinetix\web\dist` directly as a static IIS site with an SPA fallback rewrite to `index.html`.)*

### C. IIS Reverse Proxy (`web.config`)
1. Install **URL Rewrite** and **Application Request Routing (ARR)** in IIS, and enable **Server Proxy Settings -> Enable proxy** in ARR.
2. Bind your IIS site to **HTTPS** (required by browser Geolocation APIs and mobile release builds).
3. Place this `web.config` in your IIS site root to route `/api/*` to `127.0.0.1:4000` and all other requests to `127.0.0.1:5173`:
   ```xml
   <?xml version="1.0" encoding="UTF-8"?>
   <configuration>
     <system.webServer>
       <rewrite>
         <rules>
           <rule name="ReverseProxyAPI" stopProcessing="true">
             <match url="^api/(.*)" />
             <action type="Rewrite" url="http://127.0.0.1:4000/api/{R:1}" />
           </rule>
           <rule name="ReverseProxyWeb" stopProcessing="true">
             <match url="(.*)" />
             <action type="Rewrite" url="http://127.0.0.1:5173/{R:1}" />
           </rule>
         </rules>
       </rewrite>
     </system.webServer>
   </configuration>
   ```

---

## 4. Installable Mobile Apps (Without Play Store / App Store)

Before building, configure:
1. `mobile/.env` with your public **HTTPS** IIS URL (Android 9+ and iOS ATS block plain `http://` in release builds):
   ```env
   EXPO_PUBLIC_API_URL=https://kinetix.yourdomain.com
   ```
2. `mobile/app.json` with unique `android.package` and `ios.bundleIdentifier` values (for example, `com.company.kinetix`).

### Android (Direct `.apk` Sideloading)
- **EAS Build (works on Windows)**:
  Configure a `preview` profile in `mobile/eas.json` with `"android": { "buildType": "apk" }` and run:
  ```powershell
  cd d:\Kinetix\mobile
  npx eas-cli build --platform android --profile preview
  ```
  Download the generated `.apk` and distribute it to employees (they enable **Install unknown apps** on Android).
- **Local Build (requires Android SDK)**:
  ```powershell
  cd d:\Kinetix\mobile
  npx expo prebuild --platform android
  cd android
  .\gradlew assembleRelease
  ```

### iOS (Direct `.ipa` Distribution)
- **Internal / Ad Hoc Distribution (Apple Developer account, $99/year)**:
  Register each employee iPhone's UDID in the Apple Developer portal (up to 100 devices per device type per year), set `"ios": { "distribution": "internal" }` in `mobile/eas.json`, and run:
  ```powershell
  cd d:\Kinetix\mobile
  npx eas-cli build --platform ios --profile preview
  ```
  EAS provides an install link/QR code that employees open in Safari to install directly.
- **Apple Developer Enterprise Program ($299/year)**:
  Supports in-house distribution for 100+ devices without UDID registration (requires Apple approval).

---

## 5. Smartwatch BLE Beacon Auto Attendance (Noise ColorFit Pro 2)

Kinetix supports using a **Noise ColorFit Pro 2** smartwatch as a passive Bluetooth Low Energy (BLE) beacon for hands-free attendance, while keeping both watch and phone battery usage minimal.

> **Note:** BLE scanning requires an **Expo Development Build** or standalone `.apk`/`.ipa` build (not Expo Go). Beacon mode operates over **Bluetooth** (no background location permission required); **Manual (Geofence)** mode uses foreground location only when the app is in use.

### 1. One-Time Setup
1. **Turn On Your Smartwatch & Phone Bluetooth**:
   - Ensure your **Noise ColorFit Pro 2** is powered on and within 1–2 meters of your phone.
   - Ensure **Bluetooth** is enabled on your phone.
   - *(Tip)* If your watch is actively connected to the **NoiseFit** app and does not appear during scanning, temporarily disconnect it in NoiseFit so it broadcasts its BLE advertisement openly.
2. **Open Kinetix Mobile & Sign In**:
   - Log in to the Kinetix mobile app.
3. **Scan & Verify Your Watch**:
   - Open the **Settings** tab → **Attendance Automation**.
   - Tap **Scan & Verify Noise Watch** and grant Bluetooth permission when prompted.
   - Select your **Noise ColorFit Pro 2** from the discovered list. The phone calls `POST /api/beacons/verify` to store and verify the watch identifier in the database.
4. **Enable Auto Smartwatch Beacon Mode**:
   - In **Settings → Attendance Automation**, toggle **Auto Smartwatch Beacon** ON.

### 2. Daily Usage (Hands-Free)
1. **Wear Your Watch (Turned On)**:
   - Keep your Noise ColorFit Pro 2 powered on and your phone's Bluetooth enabled.
2. **First Signal of the Day (Automatic Clock-In)**:
   - When your phone detects your verified watch over BLE, it calls `POST /api/attendance/beacon-register`.
   - The **first** call of the day registers your **Clock-In** (`WATCH_BEACON`).
3. **Subsequent Signals (Automatic Clock-Out)**:
   - While in range, the phone throttles updates to at most once every **10 minutes** using low-power BLE scanning (`ScanMode.LowPower`) to preserve battery.
   - Each update refreshes your latest timestamp; the **last** call of the day acts as your **Clock-Out** (`WATCH_BEACON`) and computes `totalMinutes`.
4. **Switching Back to Manual Geofence Mode**:
   - Open **Settings → Attendance Automation** anytime and toggle **Auto Smartwatch Beacon** OFF to return to **Manual (Geofence)** clock-in/clock-out.

