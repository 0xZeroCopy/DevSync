const mongoose = require("mongoose");

const symbolSchema = new mongoose.Schema(
  {
    symbolPath: { type: String, required: true },
    name: { type: String, required: true },
    kind: { type: String, default: "function" },
    startLine: { type: Number, default: 1 },
    endLine: { type: Number, default: 1 },
    startOffset: { type: Number, default: 0 },
    endOffset: { type: Number, default: 0 },
    description: { type: String, default: "" },
    callers: { type: [String], default: [] },
    callees: { type: [String], default: [] },
  },
  { _id: false }
);

const fileSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    filePath: {
      type: String,
      required: true,
      trim: true,
    },
    language: {
      type: String,
      default: "javascript",
      trim: true,
    },
    runCommand: {
      type: String,
      default: "",
    },
    code: {
      type: String,
      default: "",
    },
    symbols: {
      type: [symbolSchema],
      default: [],
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

fileSchema.index({ projectId: 1, filePath: 1 }, { unique: true });

module.exports = mongoose.models.File || mongoose.model("File", fileSchema);
