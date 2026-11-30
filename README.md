# ShiftFlow

ShiftFlow është një platformë për menaxhimin e punëtorëve, orareve dhe shkëmbimit të turneve, e lidhur me blockchain.

## Funksionalitetet

- Regjistrim dhe hyrje (Sign Up / Sign In)
- Dashboard me përmbledhjen e punës
- Orari javor i turneve (My Schedule)
- Drop Shift: heqja e një turni dhe ofrimi kolegëve, me opsion Undo
- Shift Exchange: kërkesa për ndërrim turni me Approve / Reject
- Attendance: Clock In / Clock Out
- Çdo shkëmbim turni i aprovuar regjistrohet në blockchain (Polygon Amoy)

## Teknologjitë

| Pjesa | Teknologjia |
|---|---|
| Frontend | React, Tailwind CSS, Vite |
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
│   ├── index.js      # Rrugët e API-së
│   └── database.js   # Lidhja me MongoDB dhe modelet
├── src/              # Frontend-i (React)
│   ├── App.jsx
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