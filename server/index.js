
const express = require("express");
const cors = require("cors");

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

app.post("/api/attendance/clock-in", (req, res) => {
    const record = {
        id: Date.now(),
        clockIn: new Date().toISOString(),
        clockOut: null
    };

    attendanceRecords.push(record);

    res.json({
        message: "Clock In saved successfully!",
        record
    });
});

app.post("/api/attendance/clock-out", (req, res) => {
    const record = attendanceRecords[attendanceRecords.length - 1];

    if (!record || record.clockOut) {
        return res.status(400).json({
            message: "No active Clock In record!"
        });
    }

    record.clockOut = new Date().toISOString();

    res.json({
        message: "Clock Out saved successfully!",
        record
    });
});


// Nisja e serverit
app.listen(PORT, () => {
    console.log(`ShiftFlow server is running on http://localhost:${PORT}`);
});
