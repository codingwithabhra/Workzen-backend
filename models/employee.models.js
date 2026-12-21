
const mongoose = require("mongoose");

const employeeSchema = new mongoose.Schema(
    {
        // Employee First Name
        firstName: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 50,
        },

        // Employee Last Name
        lastName: {
            type: String,
            required: true,
            trim: true,
            minlength: 1,
            maxlength: 50,
        },

        // Employee Email
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            match: [
                /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                "Please enter a valid email address",
            ],
        },

        // Employee Department
        department: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Department",
            required: true,
        },

        // Employee Designation / Job Role
        jobTitle: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 80,
        },

        // Employee Salary
        salary: {
            type: Number,
            required: true,
            min: 0,
        },

        // Employee Joining Date
        joinDate: {
            type: Date,
            required: true,
        },

        // Employee Employment Status
        status: {
            type: String,
            enum: {
                values: ["Active", "Inactive", "On Leave"],
            },
            default: "Active",
        },

        // User who created this employee record
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },

    {
        timestamps: true,
    }
);


// Create Employee model
const Employee = mongoose.model("Employee", employeeSchema);

module.exports = Employee;
