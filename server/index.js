const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const { connectDB, Attendance, ShiftRequest, DropRequest } = require("./database");

const app = express();
const PORT = 3000;

// Lejon komunikimin me frontend-in React
app.use(cors());

// Lejon pranimin e të dhënave JSON
app.use(express.json());

// Kontrollon nese id eshte ne formatin e MongoDB
function isValidId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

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

// Clock In - ruajtja në databazë
app.post("/api/attendance/clock-in", async (req, res) => {
    try {
        const activeRecord = await Attendance.findOne({ clock_out: null }).sort({ _id: -1 });

        if (activeRecord) {
            return res.status(400).json({ message: "You already have an active Clock In!" });
        }

        const record = await Attendance.create({ clock_in: new Date().toISOString() });

        res.json({ message: "Clock In saved successfully!", record });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error!" });
    }
});

// Clock Out - ruajtja në databazë
app.post("/api/attendance/clock-out", async (req, res) => {
    try {
        const record = await Attendance.findOne({ clock_out: null }).sort({ _id: -1 });

        if (!record) {
            return res.status(400).json({ message: "No active Clock In record!" });
        }

        record.clock_out = new Date().toISOString();
        await record.save();

        res.json({ message: "Clock Out saved successfully!", record });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error!" });
    }
});

// Krijimi i kërkesës për ndërrimin e orarit
app.post("/api/shifts/exchange", async (req, res) => {
    try {
        const { employee_name, shift_date, current_shift, requested_shift } = req.body;

        if (!employee_name || !shift_date || !current_shift || !requested_shift) {
            return res.status(400).json({ message: "Please fill in all fields!" });
        }

        const request = await ShiftRequest.create({
            employee_name,
            shift_date,
            current_shift,
            requested_shift,
            created_at: new Date().toISOString()
        });

        res.json({ message: "Shift exchange request saved successfully!", request });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error!" });
    }
});

// Shfaqja e të gjitha kërkesave për ndërrim orari
app.get("/api/shifts/exchange", async (req, res) => {
    try {
        const requests = await ShiftRequest.find().sort({ _id: -1 });
        res.json(requests);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error!" });
    }
});

// Aprovimi ose refuzimi i kërkesës për ndërrim orari
app.patch("/api/shifts/exchange/:id", async (req, res) => {
    try {
        const { status } = req.body;
        const { id } = req.params;

        if (!["Approved", "Rejected"].includes(status)) {
            return res.status(400).json({ message: "Invalid status!" });
        }

        if (!isValidId(id)) {
            return res.status(404).json({ message: "Request not found!" });
        }

        const request = await ShiftRequest.findByIdAndUpdate(id, { status }, { new: true });

        if (!request) {
            return res.status(404).json({ message: "Request not found!" });
        }

        res.json({ message: "Request status updated successfully!", request });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error!" });
    }
});

// Krijimi i kërkesës për Drop Shift
app.post("/api/shifts/drop", async (req, res) => {
    try {
        const { employee_name, shift_date, current_shift } = req.body;

        if (!employee_name || !shift_date || !current_shift) {
            return res.status(400).json({ message: "Please fill in all fields!" });
        }

        const request = await DropRequest.create({
            employee_name,
            shift_date,
            current_shift,
            created_at: new Date().toISOString()
        });

        res.json({ message: "Drop shift request created successfully!", request });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error!" });
    }
});

// Shfaqja e kërkesave për Drop Shift
app.get("/api/shifts/drop", async (req, res) => {
    try {
        const requests = await DropRequest.find().sort({ _id: -1 });
        res.json(requests);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error!" });
    }
});

// Anulimi i Drop Shift (Undo)
app.delete("/api/shifts/drop/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(404).json({ message: "Drop request not found!" });
        }

        const deleted = await DropRequest.findByIdAndDelete(id);

        if (!deleted) {
            return res.status(404).json({ message: "Drop request not found!" });
        }

        res.json({ message: "Drop shift request cancelled!" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error!" });
    }
});

// Nisja e serverit: fillimisht lidhet me MongoDB, pastaj nis
connectDB()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`ShiftFlow server is running on http://localhost:${PORT}`);
        });
    })
    .catch((error) => {
        console.error("Nuk u lidh me MongoDB:", error.message);
        process.exit(1);
    });