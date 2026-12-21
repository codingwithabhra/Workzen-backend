
const express = require("express");
const mongoose = require("mongoose");

const Department = require("../models/department.models");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();


// --------------------------------------------------
// AUTHORIZE ADMIN AND HR USERS
// --------------------------------------------------

const authorizeAdminHR = (req, res, next) => {
    if (!["admin", "hr"].includes(req.user.role)) {
        return res.status(403).json({
            success: false,
            message: "You are not authorized to perform this action",
        });
    }

    next();
};


// --------------------------------------------------
// VALIDATE DEPARTMENT ID
// --------------------------------------------------

const validateDepartmentId = (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid department ID",
        });
    }

    next();
};


// --------------------------------------------------
// CREATE NEW DEPARTMENT
// POST /api/departments
// --------------------------------------------------

router.post("/", authMiddleware, authorizeAdminHR, async (req, res) => {
    try {
        const { name, description } = req.body;


        // Check required field
        if (!name || typeof name !== "string") {
            return res.status(400).json({
                success: false,
                message: "Department name is required",
            });
        }


        // Trim department name
        const departmentName = name.trim();


        // Validate department name length
        if (departmentName.length < 2 || departmentName.length > 60) {
            return res.status(400).json({
                success: false,
                message: "Department name must contain 2 to 60 characters",
            });
        }


        // Validate description
        if (
            description !== undefined &&
            typeof description !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Description must be a string",
            });
        }


        // Check duplicate department name (case-insensitive)
        const existingDepartment = await Department.findOne({
            name: {
                $regex: `^${departmentName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
                $options: "i",
            },
        });

        if (existingDepartment) {
            return res.status(409).json({
                success: false,
                message: "Department already exists",
            });
        }


        // Create department
        const newDepartment = await Department.create({
            name: departmentName,
            description: description ? description.trim() : "",
            createdBy: req.user.id,
        });


        return res.status(201).json({
            success: true,
            message: "Department created successfully",
            department: newDepartment,
        });

    } catch (error) {
        console.error("Create department error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Department already exists",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Server error while creating department",
        });
    }
});


// --------------------------------------------------
// GET ALL DEPARTMENTS
// GET /api/departments
// --------------------------------------------------

router.get("/", authMiddleware, async (req, res) => {
    try {
        const { search, isActive } = req.query;

        const filter = {};


        // Search department by name or description
        if (search && search.trim()) {
            const searchRegex = new RegExp(
                search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );

            filter.$or = [
                { name: searchRegex },
                { description: searchRegex },
            ];
        }


        // Filter by active/inactive status
        if (isActive !== undefined) {
            if (!["true", "false"].includes(isActive)) {
                return res.status(400).json({
                    success: false,
                    message: "isActive must be true or false",
                });
            }

            filter.isActive = isActive === "true";
        }


        // Fetch departments
        const departments = await Department.find(filter)
            .populate("createdBy", "username email")
            .sort({ createdAt: -1 });


        return res.status(200).json({
            success: true,
            totalDepartments: departments.length,
            departments,
        });

    } catch (error) {
        console.error("Get departments error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching departments",
        });
    }
});


// --------------------------------------------------
// GET SINGLE DEPARTMENT
// GET /api/departments/:id
// --------------------------------------------------

router.get("/:id", authMiddleware, validateDepartmentId, async (req, res) => {
    try {
        const department = await Department.findById(req.params.id)
            .populate("createdBy", "username email");


        if (!department) {
            return res.status(404).json({
                success: false,
                message: "Department not found",
            });
        }


        return res.status(200).json({
            success: true,
            department,
        });

    } catch (error) {
        console.error("Get department error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching department",
        });
    }
}
);


// --------------------------------------------------
// UPDATE DEPARTMENT
// PUT /api/departments/:id
// --------------------------------------------------

router.put("/:id", authMiddleware, authorizeAdminHR, validateDepartmentId, async (req, res) => {
    try {
        const { name, description, isActive } = req.body;


        // Check whether department exists
        const existingDepartment = await Department.findById(
            req.params.id
        );

        if (!existingDepartment) {
            return res.status(404).json({
                success: false,
                message: "Department not found",
            });
        }


        // Build update object
        const updates = {};


        // Update department name
        if (name !== undefined) {
            if (typeof name !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Department name must be a string",
                });
            }

            const departmentName = name.trim();

            if (
                departmentName.length < 2 ||
                departmentName.length > 60
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Department name must contain 2 to 60 characters",
                });
            }


            // Check duplicate name excluding current department
            const duplicateDepartment = await Department.findOne({
                name: {
                    $regex: `^${departmentName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
                    $options: "i",
                },
                _id: { $ne: req.params.id },
            });

            if (duplicateDepartment) {
                return res.status(409).json({
                    success: false,
                    message: "Another department with this name already exists",
                });
            }

            updates.name = departmentName;
        }


        // Update description
        if (description !== undefined) {
            if (typeof description !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Description must be a string",
                });
            }

            updates.description = description.trim();
        }


        // Update active status
        if (isActive !== undefined) {
            if (typeof isActive !== "boolean") {
                return res.status(400).json({
                    success: false,
                    message: "isActive must be a boolean value",
                });
            }

            updates.isActive = isActive;
        }


        // Update department
        const updatedDepartment = await Department.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            {
                new: true,
                runValidators: true,
            }
        ).populate("createdBy", "username email");


        return res.status(200).json({
            success: true,
            message: "Department updated successfully",
            department: updatedDepartment,
        });

    } catch (error) {
        console.error("Update department error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Department already exists",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Server error while updating department",
        });
    }
}
);


// --------------------------------------------------
// DELETE DEPARTMENT
// DELETE /api/departments/:id
// --------------------------------------------------

router.delete("/:id", authMiddleware, authorizeAdminHR, validateDepartmentId, async (req, res) => {
    try {
        // Check whether department exists
        const deletedDepartment = await Department.findByIdAndDelete(
            req.params.id
        );


        if (!deletedDepartment) {
            return res.status(404).json({
                success: false,
                message: "Department not found",
            });
        }


        return res.status(200).json({
            success: true,
            message: "Department deleted successfully",
        });

    } catch (error) {
        console.error("Delete department error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while deleting department",
        });
    }
}
);


module.exports = router;
