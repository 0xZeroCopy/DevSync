const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Session = require("../models/Session");
const Project = require("../models/Project");
const { authenticate, createSession } = require("../middleware/auth");

const router = express.Router();
const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;

function decodeJwtPayload(token) {
  const parts = String(token || "").split(".");
  if (parts.length < 2) return null;
  const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
  const json = Buffer.from(base64, "base64").toString("utf8");
  return JSON.parse(json);
}

router.get("/check-username", async (req, res, next) => {
  try {
    const clean = String(req.query.username || "")
      .trim()
      .toLowerCase()
      .replace(/^@/, "");
    const excludeEmail = String(req.query.excludeEmail || "").trim().toLowerCase();

    if (!USERNAME_REGEX.test(clean)) {
      return res.json({
        valid: false,
        available: false,
        reason: "3-20 chars, lowercase letters, numbers & underscores only.",
      });
    }

    const existing = await User.findOne({ username: clean });
    const takenByOther =
      Boolean(existing) && (!excludeEmail || existing.email !== excludeEmail);

    return res.json({
      valid: true,
      available: !takenByOther,
      reason: takenByOther ? "This username is already taken." : "",
    });
  } catch (err) {
    next(err);
  }
});

router.post("/signup", async (req, res, next) => {
  try {
    const {
      name,
      username,
      email,
      password,
      role = "Full Stack Developer",
      techStack = "Python / Node.js",
      avatarColor = "#8B5CF6",
    } = req.body || {};

    const cleanName = String(name || "").trim();
    const cleanUsername = String(username || "")
      .trim()
      .toLowerCase()
      .replace(/^@/, "");
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (!cleanName) {
      return res.status(400).json({ error: "INVALID_INPUT", message: "Full name is required." });
    }
    if (!USERNAME_REGEX.test(cleanUsername)) {
      return res.status(400).json({
        error: "INVALID_USERNAME",
        message: "Username must be 3-20 lowercase letters, numbers, or underscores.",
      });
    }
    if (!cleanEmail || !cleanEmail.includes("@")) {
      return res.status(400).json({ error: "INVALID_EMAIL", message: "Valid email is required." });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({
        error: "WEAK_PASSWORD",
        message: "Password must be at least 6 characters long.",
      });
    }

    const existingUsername = await User.findOne({ username: cleanUsername });
    if (existingUsername) {
      return res.status(409).json({
        error: "USERNAME_TAKEN",
        message: "This username is already taken. Please choose another.",
      });
    }

    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
      return res.status(409).json({
        error: "EMAIL_EXISTS",
        message: "An account with this email already exists. Please Sign In.",
      });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await User.create({
      name: cleanName,
      username: cleanUsername,
      email: cleanEmail,
      passwordHash,
      role,
      techStack,
      avatarColor,
      authProvider: "email",
    });

    const { token, expiresAt } = await createSession(user._id, req.headers["user-agent"]);
    return res.status(201).json({
      token,
      expiresAt,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const identifier = String(req.body?.identifier || req.body?.email || "")
      .trim()
      .toLowerCase()
      .replace(/^@/, "");
    const password = String(req.body?.password || "");

    if (!identifier || !password) {
      return res.status(400).json({
        error: "MISSING_CREDENTIALS",
        message: "Please enter your email/username and password.",
      });
    }

    const user = await User.findOne({
      $or: [{ email: identifier }, { username: identifier }],
    });

    if (!user) {
      return res.status(401).json({
        error: "INVALID_CREDENTIALS",
        message: "No account found matching this email or username.",
      });
    }

    if (!user.passwordHash) {
      return res.status(401).json({
        error: "GOOGLE_ACCOUNT",
        message: "This account uses Google Sign-In. Please continue with Google.",
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({
        error: "INVALID_CREDENTIALS",
        message: "Incorrect password. Please try again.",
      });
    }

    const { token, expiresAt } = await createSession(user._id, req.headers["user-agent"]);
    return res.json({
      token,
      expiresAt,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/google", async (req, res, next) => {
  try {
    const { credential, accessToken, email, name, avatarUrl } = req.body || {};
    let profile = null;

    if (credential) {
      try {
        const resp = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
        );
        if (resp.ok) {
          const info = await resp.json();
          profile = {
            email: info.email,
            name: info.name || info.given_name,
            avatarUrl: info.picture || "",
            googleSub: info.sub || null,
          };
        }
      } catch {
        const decoded = decodeJwtPayload(credential);
        if (decoded?.email) {
          profile = {
            email: decoded.email,
            name: decoded.name || decoded.given_name,
            avatarUrl: decoded.picture || "",
            googleSub: decoded.sub || null,
          };
        }
      }
    } else if (accessToken) {
      const resp = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!resp.ok) {
        return res.status(401).json({
          error: "GOOGLE_TOKEN_INVALID",
          message: "Failed to verify Google access token.",
        });
      }
      const info = await resp.json();
      profile = {
        email: info.email,
        name: info.name || info.given_name,
        avatarUrl: info.picture || "",
        googleSub: info.sub || null,
      };
    } else if (email) {
      profile = {
        email: String(email).trim().toLowerCase(),
        name: String(name || email.split("@")[0]).trim(),
        avatarUrl: avatarUrl || "",
        googleSub: null,
      };
    }

    if (!profile || !profile.email) {
      return res.status(400).json({
        error: "INVALID_GOOGLE_PROFILE",
        message: "Could not extract Google email profile.",
      });
    }

    const cleanEmail = profile.email.trim().toLowerCase();
    const existing = await User.findOne({ email: cleanEmail });

    if (existing) {
      const { token, expiresAt } = await createSession(existing._id, req.headers["user-agent"]);
      return res.json({
        needsOnboarding: false,
        token,
        expiresAt,
        user: existing.toSafeJSON(),
      });
    }

    return res.json({
      needsOnboarding: true,
      profile: {
        name: profile.name || cleanEmail.split("@")[0],
        email: cleanEmail,
        avatarUrl: profile.avatarUrl || "",
        googleSub: profile.googleSub || null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post("/google/onboarding", async (req, res, next) => {
  try {
    const {
      name,
      email,
      username,
      role = "Full Stack Developer",
      techStack = "Python / Node.js",
      avatarColor = "#8B5CF6",
      avatarUrl = "",
      googleSub = null,
    } = req.body || {};

    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanUsername = String(username || "")
      .trim()
      .toLowerCase()
      .replace(/^@/, "");

    if (!cleanEmail || !cleanEmail.includes("@")) {
      return res.status(400).json({ error: "INVALID_EMAIL", message: "Valid Google email is required." });
    }
    if (!USERNAME_REGEX.test(cleanUsername)) {
      return res.status(400).json({
        error: "INVALID_USERNAME",
        message: "Username must be 3-20 lowercase letters, numbers, or underscores.",
      });
    }

    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
      const { token, expiresAt } = await createSession(
        existingEmail._id,
        req.headers["user-agent"]
      );
      return res.json({ token, expiresAt, user: existingEmail.toSafeJSON() });
    }

    const existingUsername = await User.findOne({ username: cleanUsername });
    if (existingUsername) {
      return res.status(409).json({
        error: "USERNAME_TAKEN",
        message: "Username is already taken. Please choose another.",
      });
    }

    const user = await User.create({
      name: String(name || cleanUsername).trim(),
      username: cleanUsername,
      email: cleanEmail,
      role,
      techStack,
      avatarColor,
      avatarUrl,
      authProvider: "google",
      googleSub,
    });

    const { token, expiresAt } = await createSession(user._id, req.headers["user-agent"]);
    return res.status(201).json({
      token,
      expiresAt,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/me", authenticate, async (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
});

router.patch("/me", authenticate, async (req, res, next) => {
  try {
    const { name, username, email, role, techStack, avatarColor } = req.body || {};
    const user = req.user;

    if (username !== undefined) {
      const cleanUsername = String(username).trim().toLowerCase().replace(/^@/, "");
      if (!USERNAME_REGEX.test(cleanUsername)) {
        return res.status(400).json({
          error: "INVALID_USERNAME",
          message: "Username must be 3-20 lowercase letters, numbers, or underscores.",
        });
      }
      const conflict = await User.findOne({ username: cleanUsername, _id: { $ne: user._id } });
      if (conflict) {
        return res.status(409).json({ error: "USERNAME_TAKEN", message: "Username already taken." });
      }
      user.username = cleanUsername;
    }

    if (email !== undefined) {
      const cleanEmail = String(email).trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes("@")) {
        return res.status(400).json({ error: "INVALID_EMAIL", message: "Valid email required." });
      }
      const conflict = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } });
      if (conflict) {
        return res.status(409).json({ error: "EMAIL_EXISTS", message: "Email already in use." });
      }
      user.email = cleanEmail;
    }

    if (name !== undefined && String(name).trim()) {
      user.name = String(name).trim();
    }
    if (role !== undefined && String(role).trim()) {
      user.role = String(role).trim();
    }
    if (techStack !== undefined) {
      user.techStack = String(techStack).trim();
    }
    if (avatarColor !== undefined) {
      user.avatarColor = String(avatarColor).trim();
    }

    await user.save();

    // Sync denormalized profile metadata across owned/collaborating projects
    await Project.updateMany(
      { ownerId: user._id },
      { $set: { ownerName: user.name, ownerUsername: user.username } }
    );
    await Project.updateMany(
      { "collaborators.userId": user._id },
      {
        $set: {
          "collaborators.$[elem].name": user.name,
          "collaborators.$[elem].username": user.username,
          "collaborators.$[elem].email": user.email,
          "collaborators.$[elem].avatarColor": user.avatarColor,
        },
      },
      { arrayFilters: [{ "elem.userId": user._id }] }
    );

    res.json({ user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.post("/logout", authenticate, async (req, res, next) => {
  try {
    await Session.deleteOne({ tokenHash: req.sessionTokenHash });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
