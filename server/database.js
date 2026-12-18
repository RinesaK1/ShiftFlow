require("dotenv").config();
const mongoose = require("mongoose");

// Linku i MongoDB Atlas merret nga skedari .env (nuk shkon ne GitHub)
const MONGODB_URI = process.env.MONGODB_URI;

// Shton fushen "id" (pervec "_id") dhe heq fushat sekrete nga pergjigjet JSON
function addId(schema, hidden = []) {
    schema.set("toJSON", {
        virtuals: true,
        versionKey: false,
        transform: (doc, ret) => {
            ret.id = ret._id.toString();
            delete ret._id;
            for (const field of hidden) delete ret[field];
            return ret;
        }
    });
}

// Perdoruesit (punetoret dhe menaxheri)
const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password_hash: { type: String, required: true },
    password_salt: { type: String, required: true },
    role: { type: String, enum: ["employee", "manager"], default: "employee" },
    hourly_rate: { type: Number, default: 6 },
    wallet_address: { type: String, default: null },
    session_token: { type: String, default: null, index: true },
    created_at: { type: String }
});
addId(userSchema, ["password_hash", "password_salt", "session_token"]);

// Clock In / Clock Out
const attendanceSchema = new mongoose.Schema({
    employee_id: { type: String, index: true },
    employee_name: { type: String },
    clock_in: { type: String, required: true },
    clock_out: { type: String, default: null }
});
addId(attendanceSchema);

// Kerkesat per nderrim turni (Shift Exchange)
const shiftRequestSchema = new mongoose.Schema({
    employee_id: { type: String, index: true },
    employee_name: { type: String, required: true },
    shift_date: { type: String, required: true },
    current_shift: { type: String, required: true },
    requested_shift: { type: String, required: true },
    note: { type: String, default: "" },
    status: { type: String, default: "Pending" },
    reviewed_by: { type: String, default: null },
    reviewed_at: { type: String, default: null },
    tx_hash: { type: String, default: null }, // hash-i i transaksionit ne Polygon Amoy
    created_at: { type: String }
});
addId(shiftRequestSchema);

// Turnet e hequra (Drop Shift)
const dropRequestSchema = new mongoose.Schema({
    employee_id: { type: String, index: true },
    employee_name: { type: String, required: true },
    shift_date: { type: String, required: true },
    current_shift: { type: String, required: true },
    claimed_by_id: { type: String, default: null },   // kolegu qe e mori turnin
    claimed_by_name: { type: String, default: null },
    claimed_at: { type: String, default: null },
    created_at: { type: String }
});
addId(dropRequestSchema);

// Kerkesat per pushim (Time Off)
const timeOffSchema = new mongoose.Schema({
    employee_id: { type: String, index: true },
    employee_name: { type: String, required: true },
    type: { type: String, enum: ["Vacation", "Sick leave", "Personal"], required: true },
    start_date: { type: String, required: true },
    end_date: { type: String, required: true },
    days: { type: Number, required: true },
    reason: { type: String, default: "" },
    status: { type: String, default: "Pending" },
    reviewed_by: { type: String, default: null },
    reviewed_at: { type: String, default: null },
    created_at: { type: String }
});
addId(timeOffSchema);

const User = mongoose.model("User", userSchema);
const Attendance = mongoose.model("Attendance", attendanceSchema);
const ShiftRequest = mongoose.model("ShiftRequest", shiftRequestSchema);
const DropRequest = mongoose.model("DropRequest", dropRequestSchema);
const TimeOff = mongoose.model("TimeOff", timeOffSchema);

async function connectDB(uri = MONGODB_URI) {
    if (!uri) {
        throw new Error("Mungon MONGODB_URI ne skedarin server/.env");
    }
    await mongoose.connect(uri);
    console.log("ShiftFlow database (MongoDB) connected successfully!");
}

module.exports = { connectDB, User, Attendance, ShiftRequest, DropRequest, TimeOff };
