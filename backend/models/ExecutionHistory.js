const mongoose = require("mongoose");

const testResultSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    passed: { type: Boolean, default: true },
    durationMs: { type: Number, default: 0 },
  },
  { _id: false }
);

const executionHistorySchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "File",
      default: null,
    },
    filePath: {
      type: String,
      required: true,
    },
    language: {
      type: String,
      default: "javascript",
    },
    command: {
      type: String,
      default: "",
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    userName: {
      type: String,
      default: "",
    },
    username: {
      type: String,
      default: "",
    },
    stdout: {
      type: [String],
      default: [],
    },
    stderr: {
      type: [String],
      default: [],
    },
    testResults: {
      type: [testResultSchema],
      default: [],
    },
    exitCode: {
      type: Number,
      default: 0,
    },
    durationMs: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

executionHistorySchema.index({ projectId: 1, createdAt: -1 });

module.exports =
  mongoose.models.ExecutionHistory ||
  mongoose.model("ExecutionHistory", executionHistorySchema);
