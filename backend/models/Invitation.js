const mongoose = require("mongoose");

const invitationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["invite", "join_request"],
      required: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    projectName: {
      type: String,
      required: true,
    },
    projectDescription: {
      type: String,
      default: "",
    },
    fromUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    fromUserName: {
      type: String,
      required: true,
    },
    fromUsername: {
      type: String,
      required: true,
      lowercase: true,
    },
    fromUserAvatar: {
      type: String,
      default: "#8B5CF6",
    },
    toUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    toUsername: {
      type: String,
      lowercase: true,
      trim: true,
      default: "",
    },
    toEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: "",
    },
    role: {
      type: String,
      enum: ["Editor", "Viewer"],
      default: "Editor",
    },
    note: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined"],
      default: "pending",
      index: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Invitation || mongoose.model("Invitation", invitationSchema);
