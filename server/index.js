const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const mongoose = require("mongoose");
const { connectDB, User, Attendance, ShiftRequest, DropRequest, TimeOff } = require("./database");

const app = express();
const PORT = process.env.PORT || 3000;

// Ditet e pushimit vjetor qe i takojne cdo punetori
const ANNUAL_TIME_OFF_DAYS = 20;

app.use(cors());
app.use(express.json());

/* ---------- Funksione ndihmese ---------- */

function now() {
    return new Date().toISOString();
}

function isValidId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

// Fjalekalimi ruhet si hash (scrypt + salt), asnjehere si tekst
function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
    const hash = crypto.scryptSync(password, salt, 64).toString("hex");
    return { hash, salt };
}

function passwordMatches(password, user) {
    const { hash } = hashPassword(password, user.password_salt);
    return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(user.password_hash, "hex"));
}

function newToken() {
    return crypto.randomBytes(32).toString("hex");
}

// Numeron ditet e punes (e hene - e premte) ndermjet dy datave
function countWorkingDays(start, end) {
    let days = 0;
    const current = new Date(start + "T00:00:00Z");
    const last = new Date(end + "T00:00:00Z");
    while (current <= last) {
        const day = current.getUTCDay();
        if (day !== 0 && day !== 6) days++;
        current.setUTCDate(current.getUTCDate() + 1);
    }
    return days;
}

// Mbeshtjell rrugen qe gabimet te kthehen si 500 pa e rrezuar serverin
const handle = (fn) => async (req, res) => {
    try {
        await fn(req, res);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error!" });
    }
};

/* ---------- Autentikimi ---------- */

// Kontrollon token-in "Authorization: Bearer <token>"
async function requireAuth(req, res, next) {
    try {
        const header = req.headers.authorization || "";
        const token = header.startsWith("Bearer ") ? header.slice(7) : null;
        if (!token) return res.status(401).json({ message: "Please sign in." });

        const user = await User.findOne({ session_token: token });
        if (!user) return res.status(401).json({ message: "Your session has expired. Please sign in again." });

        req.user = user;
        next();
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error!" });
    }
}

function requireManager(req, res, next) {
    if (req.user.role !== "manager") {
        return res.status(403).json({ message: "Only a manager can do this." });
    }
    next();
}

app.get("/", (req, res) => {
    res.send("ShiftFlow Backend is running!");
});

app.get("/api/status", (req, res) => {
    res.json({ message: "Connection with ShiftFlow successful!", status: "connected" });
});

// Regjistrimi. Llogaria e pare e krijuar behet menaxher.
app.post("/api/auth/signup", handle(async (req, res) => {
    const name = (req.body.name || "").trim();
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";

    if (!name || !email || !password) {
        return res.status(400).json({ message: "Please fill in all fields." });
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
        return res.status(400).json({ message: "Please enter a valid email address." });
    }
    if (password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters." });
    }
    if (await User.exists({ email })) {
        return res.status(409).json({ message: "An account with this email already exists." });
    }

    const isFirstUser = (await User.countDocuments()) === 0;
    const { hash, salt } = hashPassword(password);
    const token = newToken();

    const user = await User.create({
        name,
        email,
        password_hash: hash,
        password_salt: salt,
        role: isFirstUser ? "manager" : "employee",
        session_token: token,
        created_at: now()
    });

    res.status(201).json({ token, user });
}));

app.post("/api/auth/login", handle(async (req, res) => {
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";

    const user = await User.findOne({ email });
    if (!user || !passwordMatches(password, user)) {
        return res.status(401).json({ message: "Incorrect email or password." });
    }

    user.session_token = newToken();
    await user.save();
    res.json({ token: user.session_token, user });
}));

app.post("/api/auth/logout", requireAuth, handle(async (req, res) => {
    req.user.session_token = null;
    await req.user.save();
    res.json({ message: "Signed out." });
}));

app.get("/api/auth/me", requireAuth, (req, res) => {
    res.json({ user: req.user });
});

// Ruajtja e adreses se MetaMask ne profil
app.patch("/api/auth/wallet", requireAuth, handle(async (req, res) => {
    const { wallet_address } = req.body;
    if (wallet_address !== null && !/^0x[a-fA-F0-9]{40}$/.test(wallet_address || "")) {
        return res.status(400).json({ message: "Invalid wallet address." });
    }
    req.user.wallet_address = wallet_address;
    await req.user.save();
    res.json({ user: req.user });
}));

// Te gjitha rruget me poshte kerkojne hyrje
app.use("/api", requireAuth);

/* ---------- Attendance ---------- */

app.get("/api/attendance", handle(async (req, res) => {
    const records = await Attendance.find({ employee_id: req.user.id }).sort({ _id: -1 }).limit(200);
    res.json(records);
}));

app.post("/api/attendance/clock-in", handle(async (req, res) => {
    const active = await Attendance.findOne({ employee_id: req.user.id, clock_out: null });
    if (active) {
        return res.status(400).json({ message: "You are already clocked in." });
    }

    const record = await Attendance.create({
        employee_id: req.user.id,
        employee_name: req.user.name,
        clock_in: now()
    });
    res.json({ message: "Clocked in.", record });
}));

app.post("/api/attendance/clock-out", handle(async (req, res) => {
    const record = await Attendance.findOne({ employee_id: req.user.id, clock_out: null }).sort({ _id: -1 });
    if (!record) {
        return res.status(400).json({ message: "You are not clocked in." });
    }

    record.clock_out = now();
    await record.save();
    res.json({ message: "Clocked out.", record });
}));

/* ---------- Shift Exchange ---------- */

app.post("/api/shifts/exchange", handle(async (req, res) => {
    const { shift_date, current_shift, requested_shift, note } = req.body;

    if (!shift_date || !current_shift || !requested_shift) {
        return res.status(400).json({ message: "Please fill in all fields." });
    }
    if (current_shift === requested_shift) {
        return res.status(400).json({ message: "Choose a different shift than your current one." });
    }

    const duplicate = await ShiftRequest.exists({
        employee_id: req.user.id, shift_date, status: "Pending"
    });
    if (duplicate) {
        return res.status(409).json({ message: "You already have a pending request for this shift." });
    }

    const request = await ShiftRequest.create({
        employee_id: req.user.id,
        employee_name: req.user.name,
        shift_date,
        current_shift,
        requested_shift,
        note: (note || "").slice(0, 300),
        created_at: now()
    });
    res.status(201).json({ message: "Shift exchange request created.", request });
}));

// Menaxheri i sheh te gjitha kerkesat, punetori vetem te vetat
app.get("/api/shifts/exchange", handle(async (req, res) => {
    const filter = req.user.role === "manager" ? {} : { employee_id: req.user.id };
    const requests = await ShiftRequest.find(filter).sort({ _id: -1 });
    res.json(requests);
}));

app.patch("/api/shifts/exchange/:id", requireManager, handle(async (req, res) => {
    const { status, tx_hash } = req.body;
    const { id } = req.params;

    if (!["Approved", "Rejected"].includes(status)) {
        return res.status(400).json({ message: "Invalid status!" });
    }
    if (status === "Approved" && !/^0x[a-fA-F0-9]{64}$/.test(tx_hash || "")) {
        return res.status(400).json({ message: "Approval must be recorded on the blockchain first." });
    }
    if (!isValidId(id)) {
        return res.status(404).json({ message: "Request not found!" });
    }

    const request = await ShiftRequest.findById(id);
    if (!request) return res.status(404).json({ message: "Request not found!" });
    if (request.status !== "Pending") {
        return res.status(400).json({ message: "This request has already been reviewed." });
    }

    request.status = status;
    request.reviewed_by = req.user.name;
    request.reviewed_at = now();
    if (status === "Approved") request.tx_hash = tx_hash;
    await request.save();

    res.json({ message: `Request ${status.toLowerCase()}.`, request });
}));

/* ---------- Drop Shift ---------- */

app.post("/api/shifts/drop", handle(async (req, res) => {
    const { shift_date, current_shift } = req.body;

    if (!shift_date || !current_shift) {
        return res.status(400).json({ message: "Please fill in all fields." });
    }

    const duplicate = await DropRequest.exists({ employee_id: req.user.id, shift_date });
    if (duplicate) {
        return res.status(409).json({ message: "This shift has already been dropped." });
    }

    const request = await DropRequest.create({
        employee_id: req.user.id,
        employee_name: req.user.name,
        shift_date,
        current_shift,
        created_at: now()
    });
    res.status(201).json({ message: "Your shift has been offered to coworkers.", request });
}));

// Te gjithe i shohin turnet e ofruara, qe dikush t'i marre
app.get("/api/shifts/drop", handle(async (req, res) => {
    const requests = await DropRequest.find().sort({ _id: -1 });
    res.json(requests);
}));

// Nje koleg e merr turnin e ofruar
app.post("/api/shifts/drop/:id/claim", handle(async (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(404).json({ message: "Shift not found!" });

    const request = await DropRequest.findById(id);
    if (!request) return res.status(404).json({ message: "Shift not found!" });
    if (request.employee_id === req.user.id) {
        return res.status(400).json({ message: "You cannot take your own shift." });
    }
    if (request.claimed_by_id) {
        return res.status(409).json({ message: "Someone has already taken this shift." });
    }

    request.claimed_by_id = req.user.id;
    request.claimed_by_name = req.user.name;
    request.claimed_at = now();
    await request.save();
    res.json({ message: "The shift has been added to your schedule.", request });
}));

// Undo - vetem pronari, dhe vetem nese askush s'e ka marre ende
app.delete("/api/shifts/drop/:id", handle(async (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(404).json({ message: "Drop request not found!" });

    const request = await DropRequest.findById(id);
    if (!request) return res.status(404).json({ message: "Drop request not found!" });
    if (request.employee_id !== req.user.id) {
        return res.status(403).json({ message: "You can only undo your own shifts." });
    }
    if (request.claimed_by_id) {
        return res.status(400).json({ message: "A coworker has already taken this shift." });
    }

    await request.deleteOne();
    res.json({ message: "The shift is back in your schedule." });
}));

/* ---------- Time Off ---------- */

app.get("/api/time-off", handle(async (req, res) => {
    const filter = req.user.role === "manager" ? {} : { employee_id: req.user.id };
    const requests = await TimeOff.find(filter).sort({ _id: -1 });

    const year = String(new Date().getFullYear());
    const used = await TimeOff.aggregate([
        { $match: { employee_id: req.user.id, status: "Approved", start_date: { $regex: "^" + year } } },
        { $group: { _id: null, total: { $sum: "$days" } } }
    ]);
    const usedDays = used.length ? used[0].total : 0;

    res.json({
        requests,
        allowance: ANNUAL_TIME_OFF_DAYS,
        used: usedDays,
        remaining: Math.max(ANNUAL_TIME_OFF_DAYS - usedDays, 0)
    });
}));

app.post("/api/time-off", handle(async (req, res) => {
    const { type, start_date, end_date, reason } = req.body;
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (!type || !start_date || !end_date) {
        return res.status(400).json({ message: "Please fill in all fields." });
    }
    if (!datePattern.test(start_date) || !datePattern.test(end_date) || end_date < start_date) {
        return res.status(400).json({ message: "The end date must be on or after the start date." });
    }
    if (start_date < new Date().toISOString().slice(0, 10)) {
        return res.status(400).json({ message: "Time off cannot start in the past." });
    }

    const days = countWorkingDays(start_date, end_date);
    if (days === 0) {
        return res.status(400).json({ message: "The selected dates contain no working days." });
    }

    const overlap = await TimeOff.exists({
        employee_id: req.user.id,
        status: { $ne: "Rejected" },
        start_date: { $lte: end_date },
        end_date: { $gte: start_date }
    });
    if (overlap) {
        return res.status(409).json({ message: "You already have a request for these dates." });
    }

    const request = await TimeOff.create({
        employee_id: req.user.id,
        employee_name: req.user.name,
        type,
        start_date,
        end_date,
        days,
        reason: (reason || "").slice(0, 300),
        created_at: now()
    });
    res.status(201).json({ message: "Your time off request has been submitted.", request });
}));

app.patch("/api/time-off/:id", requireManager, handle(async (req, res) => {
    const { status } = req.body;
    const { id } = req.params;

    if (!["Approved", "Rejected"].includes(status)) {
        return res.status(400).json({ message: "Invalid status!" });
    }
    if (!isValidId(id)) return res.status(404).json({ message: "Request not found!" });

    const request = await TimeOff.findById(id);
    if (!request) return res.status(404).json({ message: "Request not found!" });
    if (request.status !== "Pending") {
        return res.status(400).json({ message: "This request has already been reviewed." });
    }

    request.status = status;
    request.reviewed_by = req.user.name;
    request.reviewed_at = now();
    await request.save();
    res.json({ message: `Time off ${status.toLowerCase()}.`, request });
}));

// Punetori e anulon kerkesen e vet qe ende nuk eshte shqyrtuar
app.delete("/api/time-off/:id", handle(async (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(404).json({ message: "Request not found!" });

    const request = await TimeOff.findById(id);
    if (!request || request.employee_id !== req.user.id) {
        return res.status(404).json({ message: "Request not found!" });
    }
    if (request.status !== "Pending") {
        return res.status(400).json({ message: "Only pending requests can be cancelled." });
    }

    await request.deleteOne();
    res.json({ message: "Time off request cancelled." });
}));

/* ---------- Nisja e serverit ---------- */

if (require.main === module) {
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
}

module.exports = app;
