const mongoose = require("mongoose");

const intentLogSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      default: null,
      index: true,
    },
    lockId: {
      type: String,
      default: "",
    },
    eventType: {
      type: String,
      enum: [
        "LOCK_ACQUIRED",
        "LOCK_DENIED",
        "LOCK_RENEWED",
        "LOCK_RELEASED",
        "LOCK_EXPIRED",
        "HANDOVER_REQUEST",
        "HANDOVER_ACCEPTED",
        "HANDOVER_DECLINED",
      ],
      required: true,
      index: true,
    },
    userId: {
      type: String,
      required: true,
    },
    userName: {
      type: String,
      default: "",
    },
    filePath: {
      type: String,
      default: "",
    },
    symbolPath: {
      type: String,
      required: true,
      index: true,
    },
    intent: {
      type: String,
      default: "",
    },
    note: {
      type: String,
      default: "",
    },
    reason: {
      type: String,
      default: "",
    },
    startOffset: {
      type: Number,
      default: 0,
    },
    endOffset: {
      type: Number,
      default: 0,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

intentLogSchema.index({ projectId: 1, createdAt: -1 });

module.exports = mongoose.models.IntentLog || mongoose.model("IntentLog", intentLogSchema);
