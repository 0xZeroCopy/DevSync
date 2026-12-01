const mongoose = require("mongoose");

const PROJECT_ROLES = ["Owner", "Editor", "Viewer"];

const collaboratorSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    username: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: "",
    },
    role: {
      type: String,
      enum: PROJECT_ROLES,
      default: "Editor",
    },
    avatarColor: {
      type: String,
      default: "#8B5CF6",
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: "No description provided.",
      trim: true,
    },
    language: {
      type: String,
      default: "Python / Node.js",
      trim: true,
    },
    visibility: {
      type: String,
      enum: ["private", "public"],
      default: "private",
    },
    defaultBranch: {
      type: String,
      default: "main",
      trim: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    ownerName: {
      type: String,
      required: true,
      trim: true,
    },
    ownerUsername: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    collaborators: {
      type: [collaboratorSchema],
      default: [],
    },
    stars: {
      type: Number,
      default: 1,
    },
  },
  { timestamps: true }
);

projectSchema.index({ "collaborators.userId": 1 });
projectSchema.index({ visibility: 1, updatedAt: -1 });

module.exports = mongoose.models.Project || mongoose.model("Project", projectSchema);
module.exports.PROJECT_ROLES = PROJECT_ROLES;
