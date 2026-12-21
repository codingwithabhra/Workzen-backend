
const express = require("express");
const app = express();

require("dotenv").config();

const cors = require("cors");

// ---------------------------------------- MIDDLEWARE ----------------------------------------

app.use(express.json());

const corsOption = {
    origin: [
        "http://localhost:5173",
    ],
    credentials: true,
    optionsSuccessStatus: 200,
};

app.use(cors(corsOption));


// ---------------------------------------- START SERVER ----------------------------------------

const startServer = async () => {
    try {

        // ---------------------------------------- DATABASE ----------------------------------------

        const { initialisedatabase } = require("./db/db.connect");

        await initialisedatabase();


        // ---------------------------------------- USER ROUTES ----------------------------------------

        const userRoutes = require("./routes/userRoutes");

        app.use("/users", userRoutes);


        // ---------------------------------------- EMPLOYEE ROUTES ----------------------------------------

        const employeeRoutes = require("./routes/employeeRoutes");

        app.use("/employees", employeeRoutes);


        // ---------------------------------------- DEPARTMENT ROUTES ----------------------------------------

        const departmentRoutes = require("./routes/departmentRoutes");

        app.use("/departments", departmentRoutes);


        // ---------------------------------------- TEST ROUTE ----------------------------------------

        app.get("/", (req, res) => {
            res.status(200).json({
                success: true,
                message: "WorkZen Backend is Running 🚀",
            });
        });


        // ---------------------------------------- SERVER ----------------------------------------

        const PORT = process.env.PORT || 3000;

        app.listen(PORT, () => {
            console.log(`WorkZen server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
};


startServer();
