# ShiftFlow

ShiftFlow është një platformë për menaxhimin e punëtorëve, orareve dhe shkëmbimit të turneve, e lidhur me blockchain.

## Funksionalitetet

- **Llogaritë:** regjistrim dhe hyrje përmes serverit; fjalëkalimet ruhen të enkriptuara (scrypt), sesioni me token
- **Rolet:** llogaria e parë që krijohet bëhet **Manager**, të tjerat **Employee**
- **Dashboard:** orët e kësaj jave, turni i radhës, ditët e pushimit që kanë mbetur, kërkesat në pritje dhe aktiviteti i fundit
- **My Schedule:** orari i javës aktuale
  - **Drop Shift:** turni u ofrohet kolegëve (me Undo derisa dikush ta marrë)
  - **Open shifts:** kolegët e marrin turnin e ofruar me një klik
  - **Shift Exchange:** kërkesë për orar tjetër me shënim; menaxheri e aprovon ose e refuzon
- **Attendance:** Clock In / Clock Out me kohëmatës të gjallë dhe historikun e seancave
- **Time Off:** kërkesa për pushim (Vacation / Sick leave / Personal), 20 ditë në vit, fundjavat nuk numërohen; menaxheri aprovon/refuzon
- **My Payslip:** paga bruto e llogaritur nga orët e regjistruara, sipas muajit, me printim/PDF
- **Notifications:** njoftime për aprovime, refuzime, turne të marra dhe kërkesa të reja
- **My Profile:** të dhënat e llogarisë dhe lidhja e portofolit MetaMask (adresa + balanca POL)
- **Blockchain:** çdo shkëmbim turni i aprovuar regjistrohet në Polygon Amoy dhe linku i transaksionit ruhet te kërkesa

## Teknologjitë

| Pjesa | Teknologjia |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express |
| Databaza | MongoDB (MongoDB Atlas, Mongoose) |
| Blockchain | Solidity, ethers.js, MetaMask |
| Rrjeti | Polygon Amoy (testnet, chain id 80002) |

## Smart contract

- Kontrata: `contracts/ShiftLog.sol`
- Adresa në Polygon Amoy: `0xE4A69160b96cE90271f160FbFd2df881af1eaA93`
- Shiko në explorer: https://amoy.polygonscan.com/address/0xE4A69160b96cE90271f160FbFd2df881af1eaA93

Kur një kërkesë për shkëmbim turni aprovohet, frontend-i thërret funksionin `recordExchange` të kontratës përmes ethers.js dhe ABI-së (`src/blockchain.js`). Transaksioni nënshkruhet me MetaMask.

## Struktura e projektit

```
ShiftFlow/
├── contracts/        # Smart contract-i (Solidity)
├── server/           # Backend-i (Express + MongoDB)
│   ├── index.js      # Rrugët e API-së (auth, attendance, shifts, time off)
│   └── database.js   # Lidhja me MongoDB dhe modelet
├── src/              # Frontend-i (React)
│   ├── App.jsx       # Struktura, menyja dhe të dhënat
│   ├── pages/        # Faqet: Dashboard, Schedule, Attendance, TimeOff, Payslip, ...
│   ├── components/   # Komponentë të përbashkët (ikona, badge, toast, dialog)
│   ├── api.js        # Thirrjet drejt backend-it
│   ├── utils.js      # Datat, orët, formatimi
│   └── blockchain.js # Lidhja me blockchain (ethers.js)
└── vite.config.js
```

## Si niset projekti

### 1. Backend-i
```bash
cd server
npm install
```
Krijo skedarin `server/.env` me linkun e MongoDB Atlas:
```
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/shiftflow
```

(Shembulli gjendet edhe te `server/.env.example`.) Pastaj nise serverin:

```bash
npm start
```

Backend-i punon në `http://localhost:3000`.

### 2. Frontend-i
Në një terminal tjetër, nga folderi kryesor:

```bash
npm install
npm run dev
```

Hape linkun që shfaq Vite (zakonisht `http://localhost:5173`).

### 3. MetaMask dhe Polygon Amoy
1. Instalo MetaMask në shfletues.
2. Kur aprovon kërkesën e parë, aplikacioni e kalon MetaMask-un në Polygon Amoy; nëse rrjeti mungon, e shton vetë.
3. Për tarifat e transaksionit duhet pak POL testnet (falas), p.sh. nga https://faucet.polygon.technology

## Si funksionon regjistrimi në blockchain

1. Punëtori zgjedh një turn te **My Schedule** dhe klikon **Shift Exchange**.
2. Kërkesa ruhet në MongoDB me statusin `Pending`.
3. Kur klikohet **Approve**, thirret `recordExchange(shiftId, fromUser, toUser)` në kontratë. Emrat ruhen si hash `bytes32` (jo si tekst i lexueshëm).
4. Pas konfirmimit, hash-i i transaksionit ruhet në databazë (`tx_hash`) dhe shfaqet linku **Shiko transaksionin** për Polygonscan, edhe pas rifreskimit të faqes.

## Rrugët kryesore të API-së

| Metoda | Rruga | Përshkrimi |
|---|---|---|
| POST | `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout` | Llogaria dhe sesioni |
| GET | `/api/auth/me` | Përdoruesi i kyçur |
| PATCH | `/api/auth/wallet` | Ruajtja e adresës MetaMask |
| GET/POST | `/api/attendance`, `/api/attendance/clock-in`, `/api/attendance/clock-out` | Prezenca |
| GET/POST | `/api/shifts/exchange` | Kërkesat për ndërrim turni |
| PATCH | `/api/shifts/exchange/:id` | Aprovim (me `tx_hash`) / refuzim — vetëm Manager |
| GET/POST/DELETE | `/api/shifts/drop`, `/api/shifts/drop/:id` | Ofrimi dhe anulimi i turnit |
| POST | `/api/shifts/drop/:id/claim` | Marrja e turnit nga një koleg |
| GET/POST/PATCH/DELETE | `/api/time-off`, `/api/time-off/:id` | Pushimet |

Të gjitha rrugët (përveç auth dhe `/api/status`) kërkojnë header-in `Authorization: Bearer <token>`.
