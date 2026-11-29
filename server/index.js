const express = require("express");
const cors = require("cors");
const db = require("./database");

// Sigurohemi qe tabela drop_requests ekziston
db.exec(`
    CREATE TABLE IF NOT EXISTS drop_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_name TEXT NOT NULL,
        shift_date TEXT NOT NULL,
        current_shift TEXT NOT NULL,
        created_at TEXT
    )
`);

const app = express();
const PORT = 3000;

// Lejon komunikimin me frontend-in React
app.use(cors());

// Lejon pranimin e të dhënave JSON
app.use(express.json());

// Testimi i backend-it
app.get("/", (req, res) => {
    res.send("ShiftFlow Backend is running!");
});

// API për komunikim me frontend-in
app.get("/api/status", (req, res) => {
    res.json({
        message: "Connection with ShiftFlow successful!",
        status: "connected"
    });
});

let attendanceRecords = [];


// Clock In - ruajtja në databazë
app.post("/api/attendance/clock-in", (req, res) => {
    const activeRecord = db.prepare(`
        SELECT * FROM attendance
        WHERE clock_out IS NULL
        ORDER BY id DESC
        LIMIT 1
    `).get();

    if (activeRecord) {
        return res.status(400).json({
            message: "You already have an active Clock In!"
        });
    }

    const clockIn = new Date().toISOString();

    const result = db.prepare(`
        INSERT INTO attendance (clock_in)
        VALUES (?)
    `).run(clockIn);

    const record = db.prepare(`
        SELECT * FROM attendance WHERE id = ?
    `).get(result.lastInsertRowid);

    res.json({
        message: "Clock In saved successfully!",
        record
    });
});


// Clock Out - ruajtja në databazë
app.post("/api/attendance/clock-out", (req, res) => {
    const record = db.prepare(`
        SELECT * FROM attendance
        WHERE clock_out IS NULL
        ORDER BY id DESC
        LIMIT 1
    `).get();

    if (!record) {
        return res.status(400).json({
            message: "No active Clock In record!"
        });
    }

    const clockOut = new Date().toISOString();

    db.prepare(`
        UPDATE attendance
        SET clock_out = ?
        WHERE id = ?
    `).run(clockOut, record.id);

    const updatedRecord = db.prepare(`
        SELECT * FROM attendance WHERE id = ?
    `).get(record.id);

    res.json({
        message: "Clock Out saved successfully!",
        record: updatedRecord
    });
});
// Krijimi i kërkesës për ndërrimin e orarit
app.post("/api/shifts/exchange", (req, res) => {
    const {
        employee_name,
        shift_date,
        current_shift,
        requested_shift
    } = req.body;

    if (!employee_name || !shift_date || !current_shift || !requested_shift) {
        return res.status(400).json({
            message: "Please fill in all fields!"
        });
    }

    const createdAt = new Date().toISOString();

    const result = db.prepare(`
        INSERT INTO shift_requests (
            employee_name,
            shift_date,
            current_shift,
            requested_shift,
            created_at
        )
        VALUES (?, ?, ?, ?, ?)
    `).run(
        employee_name,
        shift_date,
        current_shift,
        requested_shift,
        createdAt
    );

    const request = db.prepare(`
        SELECT * FROM shift_requests WHERE id = ?
    `).get(result.lastInsertRowid);

    res.json({
        message: "Shift exchange request saved successfully!",
        request
    });
});


// Shfaqja e të gjitha kërkesave për ndërrim orari
app.get("/api/shifts/exchange", (req, res) => {
    const requests = db.prepare(`
        SELECT * FROM shift_requests
        ORDER BY id DESC
    `).all();

    res.json(requests);
});
// Aprovimi ose refuzimi i kërkesës për ndërrim orari
app.patch("/api/shifts/exchange/:id", (req, res) => {
    const { status } = req.body;
    const id = Number(req.params.id);

    if (!["Approved", "Rejected"].includes(status)) {
        return res.status(400).json({
            message: "Invalid status!"
        });
    }

    const result = db.prepare(`
        UPDATE shift_requests
        SET status = ?
        WHERE id = ?
    `).run(status, id);

    if (result.changes === 0) {
        return res.status(404).json({
            message: "Request not found!"
        });
    }

    const request = db.prepare(`
        SELECT * FROM shift_requests WHERE id = ?
    `).get(id);

    res.json({
        message: "Request status updated successfully!",
        request
    });
});
// Krijimi i kërkesës për Drop Shift
app.post("/api/shifts/drop", (req, res) => {
    const { employee_name, shift_date, current_shift } = req.body;

    if (!employee_name || !shift_date || !current_shift) {
        return res.status(400).json({
            message: "Please fill in all fields!"
        });
    }

    const createdAt = new Date().toISOString();

    const result = db.prepare(`
        INSERT INTO drop_requests (
            employee_name,
            shift_date,
            current_shift,
            created_at
        )
        VALUES (?, ?, ?, ?)
    `).run(employee_name, shift_date, current_shift, createdAt);

    const request = db.prepare(`
        SELECT * FROM drop_requests WHERE id = ?
    `).get(result.lastInsertRowid);

    res.json({
        message: "Drop shift request created successfully!",
        request
    });
});


// Shfaqja e kërkesave për Drop Shift
app.get("/api/shifts/drop", (req, res) => {
    const requests = db.prepare(`
        SELECT * FROM drop_requests
        ORDER BY id DESC
    `).all();

    res.json(requests);
});

// Anulimi i Drop Shift (Undo)
app.delete("/api/shifts/drop/:id", (req, res) => {
    const id = Number(req.params.id);

    const result = db.prepare(`
        DELETE FROM drop_requests WHERE id = ?
    `).run(id);

    if (result.changes === 0) {
        return res.status(404).json({
            message: "Drop request not found!"
        });
    }

    res.json({
        message: "Drop shift request cancelled!"
    });
});

// Nisja e serverit
app.listen(PORT, () => {
    console.log(`ShiftFlow server is running on http://localhost:${PORT}`);
});