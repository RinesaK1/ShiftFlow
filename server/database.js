require("dotenv").config();
const mongoose = require("mongoose");

// Linku i MongoDB Atlas merret nga skedari .env (nuk shkon ne GitHub)
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
    console.error("Mungon MONGODB_URI ne skedarin server/.env");
    process.exit(1);
}

// Shton fushen "id" (pervec "_id") qe frontend-i te punoje si me pare
function addId(schema) {
    schema.set("toJSON", {
        virtuals: true,
        versionKey: false,
        transform: (doc, ret) => {
            ret.id = ret._id.toString();
            delete ret._id;
            return ret;
        }
    });
}

// Clock In / Clock Out
const attendanceSchema = new mongoose.Schema({
    clock_in: { type: String, required: true },
    clock_out: { type: String, default: null }
});
addId(attendanceSchema);

// Kerkesat per nderrim turni (Shift Exchange)
const shiftRequestSchema = new mongoose.Schema({
    employee_name: { type: String, required: true },
    shift_date: { type: String, required: true },
    current_shift: { type: String, required: true },
    requested_shift: { type: String, required: true },
    status: { type: String, default: "Pending" },
    created_at: { type: String }
});
addId(shiftRequestSchema);

// Turnet e hequra (Drop Shift)
const dropRequestSchema = new mongoose.Schema({
    employee_name: { type: String, required: true },
    shift_date: { type: String, required: true },
    current_shift: { type: String, required: true },
    created_at: { type: String }
});
addId(dropRequestSchema);

const Attendance = mongoose.model("Attendance", attendanceSchema);
const ShiftRequest = mongoose.model("ShiftRequest", shiftRequestSchema);
const DropRequest = mongoose.model("DropRequest", dropRequestSchema);

async function connectDB() {
    await mongoose.connect(MONGODB_URI);
    console.log("ShiftFlow database (MongoDB) connected successfully!");
}

module.exports = { connectDB, Attendance, ShiftRequest, DropRequest };