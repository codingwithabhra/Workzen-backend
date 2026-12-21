
const express = require("express");
const mongoose = require("mongoose");

const Employee = require("../models/employee.models");
const Department = require("../models/department.models");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();


// Allow only Admin and HR users to manage employee records
const authorizeAdminHR = (req, res, next) => {
    if (!["admin", "hr"].includes(req.user.role)) {
        return res.status(403).json({
            success: false,
            message: "You are not authorized to perform this action",
        });
    }

    next();
};


// Validate employee ID
const validateEmployeeId = (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid employee ID",
        });
    }

    next();
};


// Validate department ID and check whether department exists
const validateDepartment = async (departmentId) => {
    if (!mongoose.Types.ObjectId.isValid(departmentId)) {
        return false;
    }

    const department = await Department.findById(departmentId);

    return Boolean(department);
};


// --------------------------------------------------
// CREATE NEW EMPLOYEE
// POST /api/employees
// --------------------------------------------------

router.post("/", authMiddleware, authorizeAdminHR, async (req, res) => {
    try {
        const {
            firstName,
            lastName,
            email,
            department,
            jobTitle,
            salary,
            joinDate,
            status,
        } = req.body;


        // Check required fields
        if (
            !firstName ||
            !lastName ||
            !email ||
            !department ||
            !jobTitle ||
            salary === undefined ||
            salary === null ||
            !joinDate
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required employee details",
            });
        }


        // Validate field types
        if (
            typeof firstName !== "string" ||
            typeof lastName !== "string" ||
            typeof email !== "string" ||
            typeof jobTitle !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid employee details",
            });
        }


        // Normalize email
        const normalizedEmail = email.trim().toLowerCase();


        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address",
            });
        }


        // Validate salary
        const employeeSalary = Number(salary);

        if (!Number.isFinite(employeeSalary) || employeeSalary < 0) {
            return res.status(400).json({
                success: false,
                message: "Salary must be a valid non-negative number",
            });
        }


        // Validate joining date
        const employeeJoinDate = new Date(joinDate);

        if (Number.isNaN(employeeJoinDate.getTime())) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid joining date",
            });
        }


        // Validate status
        const allowedStatuses = ["Active", "Inactive", "On Leave"];

        if (status && !allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid employee status",
            });
        }


        // Check whether department exists
        const departmentExists = await validateDepartment(department);

        if (!departmentExists) {
            return res.status(404).json({
                success: false,
                message: "Department not found",
            });
        }


        // Check duplicate employee email
        const existingEmployee = await Employee.findOne({
            email: normalizedEmail,
        });

        if (existingEmployee) {
            return res.status(409).json({
                success: false,
                message: "An employee with this email already exists",
            });
        }


        // Create employee
        const newEmployee = await Employee.create({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: normalizedEmail,
            department,
            jobTitle: jobTitle.trim(),
            salary: employeeSalary,
            joinDate: employeeJoinDate,
            status: status || "Active",
            createdBy: req.user.id,
        });


        // Return employee details
        const employee = await Employee.findById(newEmployee._id)
            .populate("department", "name")
            .populate("createdBy", "username email");


        return res.status(201).json({
            success: true,
            message: "Employee created successfully",
            employee,
        });

    } catch (error) {
        console.error("Create employee error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "An employee with this email already exists",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Server error while creating employee",
        });
    }
});


// --------------------------------------------------
// GET ALL EMPLOYEES
// GET /api/employees
// --------------------------------------------------

router.get("/", authMiddleware, async (req, res) => {
    try {
        const { search, department, status } = req.query;

        const filter = {};


        // Search by employee name, email, or job title
        if (search && search.trim()) {
            const searchRegex = new RegExp(
                search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );

            filter.$or = [
                { firstName: searchRegex },
                { lastName: searchRegex },
                { email: searchRegex },
                { jobTitle: searchRegex },
            ];
        }


        // Filter by department
        if (department) {
            if (!mongoose.Types.ObjectId.isValid(department)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid department ID",
                });
            }

            filter.department = department;
        }


        // Filter by employment status
        if (status) {
            const allowedStatuses = ["Active", "Inactive", "On Leave"];

            if (!allowedStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid employee status",
                });
            }

            filter.status = status;
        }


        // Fetch employees
        const employees = await Employee.find(filter)
            .populate("department", "name")
            .populate("createdBy", "username email")
            .sort({ createdAt: -1 });


        return res.status(200).json({
            success: true,
            totalEmployees: employees.length,
            employees,
        });

    } catch (error) {
        console.error("Get employees error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching employees",
        });
    }
});


// --------------------------------------------------
// GET SINGLE EMPLOYEE
// GET /api/employees/:id
// --------------------------------------------------

router.get("/:id", authMiddleware, validateEmployeeId, async (req, res) => {
    try {
        const employee = await Employee.findById(req.params.id)
            .populate("department", "name")
            .populate("createdBy", "username email");


        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Employee not found",
            });
        }


        return res.status(200).json({
            success: true,
            employee,
        });

    } catch (error) {
        console.error("Get employee error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching employee",
        });
    }
});


// --------------------------------------------------
// UPDATE EMPLOYEE
// PUT /api/employees/:id
// --------------------------------------------------

router.put("/:id", authMiddleware, authorizeAdminHR, validateEmployeeId, async (req, res) => {
    try {
        const {
            firstName,
            lastName,
            email,
            department,
            jobTitle,
            salary,
            joinDate,
            status,
        } = req.body;


        // Check whether employee exists
        const existingEmployee = await Employee.findById(req.params.id);

        if (!existingEmployee) {
            return res.status(404).json({
                success: false,
                message: "Employee not found",
            });
        }


        // Build update object using only allowed fields
        const updates = {};


        if (firstName !== undefined) {
            if (typeof firstName !== "string" || firstName.trim().length < 2 || firstName.trim().length > 50) {
                return res.status(400).json({
                    success: false,
                    message: "First name must contain 2 to 50 characters",
                });
            }

            updates.firstName = firstName.trim();
        }


        if (lastName !== undefined) {
            if (typeof lastName !== "string" || lastName.trim().length < 1 || lastName.trim().length > 50) {
                return res.status(400).json({
                    success: false,
                    message: "Last name must contain 1 to 50 characters",
                });
            }

            updates.lastName = lastName.trim();
        }


        if (email !== undefined) {
            if (typeof email !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Invalid email address",
                });
            }

            const normalizedEmail = email.trim().toLowerCase();
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            if (!emailRegex.test(normalizedEmail)) {
                return res.status(400).json({
                    success: false,
                    message: "Please enter a valid email address",
                });
            }

            const duplicateEmail = await Employee.findOne({
                email: normalizedEmail,
                _id: { $ne: req.params.id },
            });

            if (duplicateEmail) {
                return res.status(409).json({
                    success: false,
                    message: "This email is already assigned to another employee",
                });
            }

            updates.email = normalizedEmail;
        }


        if (department !== undefined) {
            const departmentExists = await validateDepartment(department);

            if (!departmentExists) {
                return res.status(404).json({
                    success: false,
                    message: "Department not found",
                });
            }

            updates.department = department;
        }


        if (jobTitle !== undefined) {
            if (typeof jobTitle !== "string" || jobTitle.trim().length < 2 || jobTitle.trim().length > 80) {
                return res.status(400).json({
                    success: false,
                    message: "Job title must contain 2 to 80 characters",
                });
            }

            updates.jobTitle = jobTitle.trim();
        }


        if (salary !== undefined) {
            const employeeSalary = Number(salary);

            if (!Number.isFinite(employeeSalary) || employeeSalary < 0) {
                return res.status(400).json({
                    success: false,
                    message: "Salary must be a valid non-negative number",
                });
            }

            updates.salary = employeeSalary;
        }


        if (joinDate !== undefined) {
            const employeeJoinDate = new Date(joinDate);

            if (Number.isNaN(employeeJoinDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid joining date",
                });
            }

            updates.joinDate = employeeJoinDate;
        }


        if (status !== undefined) {
            const allowedStatuses = ["Active", "Inactive", "On Leave"];

            if (!allowedStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid employee status",
                });
            }

            updates.status = status;
        }


        // Update employee
        const updatedEmployee = await Employee.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            {
                new: true,
                runValidators: true,
            }
        )
            .populate("department", "name")
            .populate("createdBy", "username email");


        return res.status(200).json({
            success: true,
            message: "Employee updated successfully",
            employee: updatedEmployee,
        });

    } catch (error) {
        console.error("Update employee error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "An employee with this email already exists",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Server error while updating employee",
        });
    }
}
);


// --------------------------------------------------
// DELETE EMPLOYEE
// DELETE /api/employees/:id
// --------------------------------------------------

router.delete("/:id", authMiddleware, authorizeAdminHR, validateEmployeeId, async (req, res) => {
    try {
        const deletedEmployee = await Employee.findByIdAndDelete(
            req.params.id
        );


        if (!deletedEmployee) {
            return res.status(404).json({
                success: false,
                message: "Employee not found",
            });
        }


        return res.status(200).json({
            success: true,
            message: "Employee deleted successfully",
        });

    } catch (error) {
        console.error("Delete employee error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while deleting employee",
        });
    }
}
);


module.exports = router;
