require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

const app = express();

app.set("trust proxy", true); // correct client IP behind Vercel
app.use(express.json());
app.use(
  cors({
    origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(",").map((s) => s.trim()) : true,
  })
);

// Make sure MongoDB is connected before every request
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    res.status(500).json({ message: "Database connection failed: " + err.message });
  }
});

app.get("/", (req, res) => res.json({ status: "ok", message: "MERN auth API is running" }));
app.use("/api/auth", require("./routes/auth"));

// Local development only (Vercel uses the exported app)
if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
}

module.exports = app;
