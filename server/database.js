const Database = require("better-sqlite3");
const path = require("path");

// Databaza ruhet ne skedarin shiftflow.db brenda folderit server
const db = new Database(path.join(__dirname, "shiftflow.db"));

// Tabela per Clock In / Clock Out
db.exec(`
    CREATE TABLE IF NOT EXISTS attendance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        clock_in TEXT NOT NULL,
        clock_out TEXT
    )
`);

// Tabela per kerkesat e nderrimit te turnit (Shift Exchange)
db.exec(`
    CREATE TABLE IF NOT EXISTS shift_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_name TEXT NOT NULL,
        shift_date TEXT NOT NULL,
        current_shift TEXT NOT NULL,
        requested_shift TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Pending',
        created_at TEXT
    )
`);

// Tabela per turnet e hequra (Drop Shift)
db.exec(`
    CREATE TABLE IF NOT EXISTS drop_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_name TEXT NOT NULL,
        shift_date TEXT NOT NULL,
        current_shift TEXT NOT NULL,
        created_at TEXT
    )
`);

console.log("ShiftFlow database connected successfully!");

module.exports = db;