const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[a-z0-9_]{3,20}$/,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      default: null,
    },
    role: {
      type: String,
      default: "Full Stack Developer",
      trim: true,
    },
    techStack: {
      type: String,
      default: "Python / Node.js",
      trim: true,
    },
    avatarColor: {
      type: String,
      default: "#8B5CF6",
    },
    avatarUrl: {
      type: String,
      default: "",
    },
    authProvider: {
      type: String,
      enum: ["email", "google"],
      default: "email",
    },
    googleSub: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    username: this.username,
    email: this.email,
    role: this.role,
    techStack: this.techStack,
    avatarColor: this.avatarColor,
    avatarUrl: this.avatarUrl,
    authProvider: this.authProvider,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.models.User || mongoose.model("User", userSchema);
