import React, { useState, useEffect } from "react";
import "../styles/AuthPage.css";

import {
  Mail,
  Lock,
  User,
  AtSign,
  Eye,
  EyeOff,
  ArrowRight,
  Shield,
  Layers,
  AlertCircle,
  Check,
  X,
  Code2,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

import { authApi, setSessionToken } from "../lib/api";

const AVATAR_PALETTE = [
  { name: "Purple", hex: "#8B5CF6" },
  { name: "Indigo", hex: "#6366F1" },
  { name: "Emerald", hex: "#10B981" },
  { name: "Amber", hex: "#F59E0B" },
  { name: "Rose", hex: "#F43F5E" },
  { name: "Cyan", hex: "#06B6D4" },
  { name: "Orange", hex: "#F97316" },
  { name: "Pink", hex: "#EC4899" },
];

export function AuthPage({
  onAuthSuccess,
  initialMode = "signup",
  onBackToWorkspace,
}) {
  const [isLogin, setIsLogin] = useState(initialMode === "login");
  const [showPassword, setShowPassword] = useState(false);

  // Standard form fields
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Username validation
  const [usernameStatus, setUsernameStatus] = useState("idle");
  const [usernameError, setUsernameError] = useState("");

  // General UI states
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleOAuthError, setGoogleOAuthError] = useState("");

  // Google Client ID
  const googleClientId =
    import.meta.env.VITE_GOOGLE_CLIENT_ID ||
    "631001548957-8k3885cpsdne9l9n756d1b245pvjgh5h.apps.googleusercontent.com";

  // Google onboarding
  const [googleStep, setGoogleStep] = useState("closed");
  const [pendingGoogleUser, setPendingGoogleUser] = useState(null);

  const [onboardingUsername, setOnboardingUsername] = useState("");
  const [onboardingStatus, setOnboardingStatus] = useState("idle");
  const [onboardingError, setOnboardingError] = useState("");
  const [onboardingRole, setOnboardingRole] = useState(
    "Full Stack Developer"
  );
  const [onboardingTech, setOnboardingTech] = useState(
    "Python / Node.js"
  );
  const [onboardingAvatar, setOnboardingAvatar] = useState("#8B5CF6");

  useEffect(() => {
    setIsLogin(initialMode === "login");
  }, [initialMode]);

  // --------------------------------------------------
  // USERNAME VALIDATION (BACKEND API)
  // --------------------------------------------------

  const validateUsername = async (value) => {
    const clean = value.trim().toLowerCase().replace(/^@/, "");

    if (!clean) {
      setUsernameStatus("idle");
      setUsernameError("");
      return false;
    }

    const regex = /^[a-z0-9_]{3,20}$/;

    if (!regex.test(clean)) {
      setUsernameStatus("invalid");
      setUsernameError(
        "3-20 characters, lowercase letters, numbers and underscores only."
      );
      return false;
    }

    try {
      const res = await authApi.checkUsername(clean);
      if (res.available) {
        setUsernameStatus("available");
        setUsernameError("");
        return true;
      }
      setUsernameStatus("taken");
      setUsernameError(
        res.reason || "This username is already taken. Please choose another."
      );
      return false;
    } catch {
      setUsernameStatus("available");
      setUsernameError("");
      return true;
    }
  };

  const validateOnboardingUsername = async (value, emailOverride = null) => {
    const clean = value.trim().toLowerCase().replace(/^@/, "");

    if (!clean) {
      setOnboardingStatus("idle");
      setOnboardingError("");
      return false;
    }

    const regex = /^[a-z0-9_]{3,20}$/;

    if (!regex.test(clean)) {
      setOnboardingStatus("invalid");
      setOnboardingError(
        "3-20 characters, lowercase letters, numbers and underscores only."
      );
      return false;
    }

    try {
      const res = await authApi.checkUsername(
        clean,
        emailOverride || pendingGoogleUser?.email || ""
      );
      if (res.available) {
        setOnboardingStatus("available");
        setOnboardingError("");
        return true;
      }
      setOnboardingStatus("taken");
      setOnboardingError(res.reason || "Username is taken. Try another.");
      return false;
    } catch {
      setOnboardingStatus("available");
      setOnboardingError("");
      return true;
    }
  };

  const handleNameChange = (value) => {
    setName(value);

    const previousSuggestion = name
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_");

    if (!username || username === previousSuggestion) {
      const suggested = value
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "_")
        .slice(0, 15);

      setUsername(suggested);

      if (suggested.length >= 3) {
        validateUsername(suggested);
      } else {
        setUsernameStatus("idle");
        setUsernameError("");
      }
    }
  };

  // --------------------------------------------------
  // GOOGLE SIGN-IN
  // --------------------------------------------------

  const handleGoogleProfileSuccess = async ({
    name: googleName,
    email: googleEmail,
    avatarUrl,
    accessToken,
  }) => {
    setGoogleLoading(true);
    setGoogleOAuthError("");
    try {
      const data = await authApi.googleAuth({
        name: googleName,
        email: googleEmail,
        avatarUrl,
        accessToken,
      });

      if (!data.needsOnboarding && data.token && data.user) {
        setSessionToken(data.token);
        setGoogleStep("closed");
        onAuthSuccess(data.user, data.token);
        return;
      }

      const profile = data.profile || {
        name: googleName,
        email: googleEmail,
        avatarUrl,
      };
      const baseUsername = (profile.email || googleEmail || "user")
        .split("@")[0]
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "_")
        .slice(0, 15);
      const safeBase =
        baseUsername.length >= 3 ? baseUsername : `${baseUsername}_dev`.slice(0, 15);

      setPendingGoogleUser({
        name: profile.name || safeBase,
        email: profile.email,
        avatarUrl: profile.avatarUrl || "",
        googleSub: profile.googleSub || null,
        authProvider: "google",
        avatarColor: "#0097a7",
      });
      setOnboardingUsername(safeBase);
      setOnboardingError("");
      validateOnboardingUsername(safeBase, profile.email);
      setGoogleStep("onboarding");
    } catch (err) {
      setGoogleOAuthError(err.message || "Google authentication failed.");
    } finally {
      setGoogleLoading(false);
    }
  };

  const ensureGoogleGsiLoaded = () =>
    new Promise((resolve) => {
      if (window.google?.accounts?.oauth2) {
        resolve(true);
        return;
      }

      const existing = document.querySelector(
        'script[src="https://accounts.google.com/gsi/client"]'
      );
      if (!existing) {
        const script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }

      const startedAt = Date.now();
      const timer = setInterval(() => {
        if (window.google?.accounts?.oauth2) {
          clearInterval(timer);
          resolve(true);
        } else if (Date.now() - startedAt > 3500) {
          clearInterval(timer);
          resolve(false);
        }
      }, 100);
    });

  // Google OAuth popup using Google Identity Services.
  // This flow does not manually construct a redirect_uri.
  const handleOpenGoogleAuth = async () => {
    setGoogleOAuthError("");

    if (!googleClientId) {
      setGoogleOAuthError(
        "Google Client ID is missing. Check your frontend environment variables."
      );
      return;
    }

    const ready = await ensureGoogleGsiLoaded();
    if (!ready || !window.google?.accounts?.oauth2) {
      setGoogleOAuthError(
        "Google Sign-In could not load. Check your internet connection or ad-blocker and try again."
      );
      return;
    }

    try {
      const tokenClient =
        window.google.accounts.oauth2.initTokenClient({
          client_id: googleClientId,
          scope: "openid email profile",

          callback: async (tokenResponse) => {
            if (tokenResponse?.error) {
              setGoogleOAuthError(
                tokenResponse.error_description ||
                  tokenResponse.error ||
                  "Google authentication failed."
              );
              setGoogleLoading(false);
              return;
            }

            if (!tokenResponse?.access_token) {
              setGoogleOAuthError(
                "Google did not return an access token."
              );
              setGoogleLoading(false);
              return;
            }

            setGoogleLoading(true);

            try {
              const response = await fetch(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                {
                  headers: {
                    Authorization: `Bearer ${tokenResponse.access_token}`,
                  },
                }
              );

              if (!response.ok) {
                throw new Error(
                  "Could not retrieve Google account information."
                );
              }

              const info = await response.json();

              if (!info?.email || !info.email_verified) {
                throw new Error(
                  "Google account email could not be verified."
                );
              }

              await handleGoogleProfileSuccess({
                name:
                  info.name ||
                  info.given_name ||
                  "Google User",
                email: info.email,
                avatarUrl: info.picture || "",
                accessToken: tokenResponse.access_token,
              });

              setGoogleOAuthError("");
            } catch (err) {
              console.error("Google profile error:", err);

              setGoogleOAuthError(
                err.message ||
                  "Failed to retrieve Google profile information."
              );
            } finally {
              setGoogleLoading(false);
            }
          },
        });

      // Opens Google's real account-selection popup.
      tokenClient.requestAccessToken({
        prompt: "select_account",
      });
    } catch (err) {
      console.error("Google OAuth initialization failed:", err);

      setGoogleOAuthError(
        "Unable to start Google Sign-In. Please refresh and try again."
      );
    }
  };

  // --------------------------------------------------
  // EMAIL/PASSWORD SIGN-IN AND SIGN-UP
  // --------------------------------------------------

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const cleanEmail = email.trim().toLowerCase();

    if (!isLogin) {
      if (!name.trim()) {
        setError("Please enter your full name.");
        return;
      }

      const unameValid = await validateUsername(username);
      if (!unameValid) {
        setError("Please choose a valid and unique username.");
        return;
      }

      if (!cleanEmail || !password) {
        setError("Please enter your email and password.");
        return;
      }

      if (password.length < 6) {
        setError("Password must be at least 6 characters long.");
        return;
      }
    } else if (!email.trim() || !password) {
      setError("Please enter your email/username and password.");
      return;
    }

    setIsLoading(true);
    try {
      const data = isLogin
        ? await authApi.login(email.trim(), password)
        : await authApi.signup({
            name: name.trim(),
            username: username.trim().toLowerCase(),
            email: cleanEmail,
            password,
            role: "Full Stack Developer",
          });

      setSessionToken(data.token);
      onAuthSuccess(data.user, data.token);
    } catch (err) {
      setError(err.message || "Authentication failed. Please check your credentials.");
    } finally {
      setIsLoading(false);
    }
  };

  // --------------------------------------------------
  // GOOGLE ONBOARDING
  // --------------------------------------------------

  const handleCompleteGoogleOnboarding = async (e) => {
    e.preventDefault();
    setOnboardingError("");

    const valid = await validateOnboardingUsername(onboardingUsername);
    if (!valid) {
      setOnboardingError("Please provide a valid, unique username.");
      return;
    }

    setGoogleLoading(true);
    try {
      const data = await authApi.googleOnboarding({
        name: pendingGoogleUser.name,
        email: pendingGoogleUser.email,
        avatarUrl: pendingGoogleUser.avatarUrl,
        googleSub: pendingGoogleUser.googleSub,
        username: onboardingUsername.trim().toLowerCase(),
        role: onboardingRole,
        techStack: onboardingTech,
        avatarColor: onboardingAvatar,
      });

      setSessionToken(data.token);
      setGoogleStep("closed");
      onAuthSuccess(data.user, data.token);
    } catch (err) {
      setOnboardingError(err.message || "Could not complete Google onboarding.");
    } finally {
      setGoogleLoading(false);
    }
  };

  // --------------------------------------------------
  // MAIN UI
  // --------------------------------------------------

  return (
    <div className="auth-page">
      <div className="auth-background-grid" />
      <div className="auth-background-glow" />

      <div className="auth-shell">
        {/* BRAND HEADER */}
        <div className="auth-brand-header">
          <div className="auth-brand-lockup">
            <div className="auth-logo">
              <Layers className="h-6 w-6 text-white" />
            </div>

            <span className="auth-brand-name">DevSync</span>
            <span className="auth-brand-engine">ENGINE</span>
          </div>

          <div className="auth-brand-copy">
            <span className="auth-eyebrow">
              THE COLLABORATIVE CLOUD IDE
            </span>

            <h1>
              Build together.
              <br />
              <span>Code smarter.</span>
            </h1>

            <p>
              One unified workspace where developers can code,
              collaborate and coordinate their work in real time.
            </p>

            <div className="auth-feature-list">
              <div>
                <CheckCircle2 />
                <span>Real-time collaboration</span>
              </div>

              <div>
                <CheckCircle2 />
                <span>Instant synchronization</span>
              </div>

              <div>
                <CheckCircle2 />
                <span>Shared development workspace</span>
              </div>
            </div>

            {/* WORKSPACE PREVIEW */}
            <div className="auth-workspace-preview" aria-hidden="true">
              <div className="auth-preview-topbar">
                <div className="auth-preview-dots">
                  <i />
                  <i />
                  <i />
                </div>

                <span>
                  <Code2 size={13} /> DevSync Workspace
                </span>

                <span className="auth-preview-live">
                  <i /> LIVE
                </span>
              </div>

              <div className="auth-preview-body">
                <div className="auth-preview-sidebar">
                  <b>EXPLORER</b>
                  <span className="active">
                    <Code2 size={12} /> App.jsx
                  </span>
                  <span>
                    <Code2 size={12} /> Dashboard.jsx
                  </span>
                  <span>
                    <Code2 size={12} /> styles.css
                  </span>
                  <span>
                    <Code2 size={12} /> terminal
                  </span>
                </div>

                <div className="auth-preview-editor">
                  <div className="auth-preview-file">
                    <Code2 size={12} /> App.jsx
                  </div>

                  <div className="auth-code-line">
                    <em>01</em>
                    <span>
                      <b>import</b> React <b>from</b>{" "}
                      <strong>"react"</strong>;
                    </span>
                  </div>

                  <div className="auth-code-line">
                    <em>02</em>
                    <span />
                  </div>

                  <div className="auth-code-line">
                    <em>03</em>
                    <span>
                      <b>function</b> <strong>DevSync</strong>() {"{"}
                    </span>
                  </div>

                  <div className="auth-code-line">
                    <em>04</em>
                    <span>  <b>return</b> (</span>
                  </div>

                  <div className="auth-code-line">
                    <em>05</em>
                    <span>    <strong>Build together</strong></span>
                  </div>

                  <div className="auth-code-line">
                    <em>06</em>
                    <span>  );</span>
                  </div>

                  <div className="auth-code-line">
                    <em>07</em>
                    <span>{"}"}</span>
                  </div>

                  <div className="auth-cursor-tag">
                    <span /> Trisha
                  </div>
                </div>
              </div>

              <div className="auth-preview-sync">
                <CheckCircle2 size={15} />

                <span>
                  <b>Changes synchronized</b>
                  <small>Workspace is up to date</small>
                </span>

                <Check size={16} />
              </div>

              <div className="auth-preview-team">
                <span className="auth-team-icon">
                  <Layers size={15} />
                </span>

                <span>
                  <b>Team connected</b>
                  <small>Working together</small>
                </span>

                <i>T</i>
                <i>M</i>
                <i>S</i>
              </div>
            </div>
          </div>
        </div>

        {/* AUTHENTICATION CARD */}
        <div className="auth-card">
          {/* SIGN IN / SIGN UP TABS */}
          <div className="grid grid-cols-2 p-1 bg-[#0F172A] rounded-xl border border-[#334155] mb-5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setIsLogin(false);
                setError("");
              }}
              className={`py-2 rounded-lg transition-all cursor-pointer ${
                !isLogin
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Sign Up
            </button>

            <button
              type="button"
              onClick={() => {
                setIsLogin(true);
                setError("");
              }}
              className={`py-2 rounded-lg transition-all cursor-pointer ${
                isLogin
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Sign In
            </button>
          </div>

          {/* GOOGLE SIGN-IN BUTTON */}
          <button
            type="button"
            disabled={googleLoading || isLoading}
            onClick={handleOpenGoogleAuth}
            className="w-full flex items-center justify-center space-x-3 py-2.5 px-4 rounded-xl bg-[#0F172A] border border-[#334155] hover:border-slate-500 hover:bg-[#141e33] transition-all text-xs font-medium text-slate-200 cursor-pointer shadow-sm group disabled:opacity-50"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>

            <span>
              {googleLoading
                ? "Connecting to Google..."
                : "Continue with Google"}
            </span>
          </button>

          {googleOAuthError && (
            <div className="mt-3 p-3 rounded-lg bg-rose-950/60 border border-rose-500/50 flex items-center space-x-2 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{googleOAuthError}</span>
            </div>
          )}

          {/* DIVIDER */}
          <div className="relative my-4 flex items-center justify-center">
            <div className="w-full border-t border-[#334155]" />

            <span className="absolute bg-[#1E293B] px-3 text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
              Or with credentials
            </span>
          </div>

          {/* FORM ERROR */}
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-950/60 border border-rose-500/50 flex items-center space-x-2 text-xs text-rose-200 animate-in slide-in-from-top-1">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* EMAIL/PASSWORD FORM */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* FULL NAME */}
            {!isLogin && (
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Full Name
                </label>

                <div className="relative">
                  <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />

                  <input
                    type="text"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Your Full Name"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0F172A] border border-[#334155] focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs text-white placeholder-slate-500 outline-none transition-all"
                  />
                </div>
              </div>
            )}

            {/* USERNAME */}
            {!isLogin && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-medium text-slate-300">
                    Unique Username
                  </label>

                  {usernameStatus === "available" && (
                    <span className="text-[10px] text-emerald-400 flex items-center space-x-1">
                      <Check className="h-3 w-3" />
                      <span>Available</span>
                    </span>
                  )}

                  {usernameStatus === "taken" && (
                    <span className="text-[10px] text-rose-400 flex items-center space-x-1">
                      <X className="h-3 w-3" />
                      <span>Taken</span>
                    </span>
                  )}
                </div>

                <div className="relative">
                  <AtSign className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />

                  <input
                    type="text"
                    value={username}
                    onChange={(e) => {
                      const clean = e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9_]/g, "");

                      setUsername(clean);
                      validateUsername(clean);
                    }}
                    placeholder="choose_unique_handle"
                    className={`w-full pl-9 pr-3 py-2 rounded-xl bg-[#0F172A] border text-xs text-white placeholder-slate-500 outline-none transition-all font-mono ${
                      usernameStatus === "available"
                        ? "border-emerald-500/70 focus:border-emerald-500"
                        : usernameStatus === "taken" ||
                          usernameStatus === "invalid"
                        ? "border-rose-500/70 focus:border-rose-500"
                        : "border-[#334155] focus:border-indigo-500"
                    }`}
                  />
                </div>

                {usernameError && (
                  <p className="text-[10px] text-rose-400 mt-1">
                    {usernameError}
                  </p>
                )}
              </div>
            )}

            {/* EMAIL */}
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">
                {isLogin ? "Email or @Username" : "Developer Email"}
              </label>

              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />

                <input
                  type={isLogin ? "text" : "email"}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    isLogin
                      ? "Enter your email or @username"
                      : "you@company.com"
                  }
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0F172A] border border-[#334155] focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs text-white placeholder-slate-500 outline-none transition-all"
                />
              </div>
            </div>

            {/* PASSWORD */}
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">
                Password
              </label>

              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />

                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2 rounded-xl bg-[#0F172A] border border-[#334155] focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs text-white placeholder-slate-500 outline-none transition-all font-mono"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* SUBMIT */}
            <button
              type="submit"
              disabled={isLoading || googleLoading}
              className="w-full mt-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white font-semibold text-xs transition-all shadow-lg shadow-indigo-600/30 flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <span className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />

                  <span>
                    {isLogin
                      ? "Authenticating..."
                      : "Creating Account..."}
                  </span>
                </>
              ) : (
                <>
                  <span>
                    {isLogin
                      ? "Sign In & Open Dashboard"
                      : "Create Account & Open Dashboard"}
                  </span>

                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* SECURITY FOOTER */}
        <div className="mt-5 text-center text-[11px] text-slate-500 flex items-center justify-center space-x-1.5">
          <Shield className="h-3.5 w-3.5 text-emerald-400" />

          <span>
            Independent developer account control • Symbol concurrency engine
          </span>
        </div>
      </div>

      {/* GOOGLE ONBOARDING MODAL */}
      {googleStep === "onboarding" && pendingGoogleUser && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#1E293B] border border-[#475569] rounded-3xl p-6 md:p-8 w-full max-w-md shadow-2xl animate-in zoom-in-95">
            {/* HEADER */}
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-emerald-500 text-white shadow-xl shadow-indigo-500/20 mb-3">
                <Sparkles className="h-6 w-6 text-amber-300" />
              </div>

              <h2 className="text-xl font-bold text-white">
                Complete Your Developer Setup
              </h2>

              <p className="text-xs text-slate-400 mt-1">
                Your Google identity is verified. Customize your
                developer handle and role before entering the dashboard.
              </p>
            </div>

            {/* GOOGLE ACCOUNT DETAILS */}
            <div className="p-3 rounded-2xl bg-[#0F172A] border border-[#334155] flex items-center space-x-3 mb-5">
              <div
                className="h-10 w-10 rounded-full flex items-center justify-center font-bold text-white text-base shadow-inner shrink-0"
                style={{ backgroundColor: onboardingAvatar }}
              >
                {pendingGoogleUser.name?.[0] || "G"}
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-white truncate flex items-center space-x-1.5">
                  <span>{pendingGoogleUser.name}</span>

                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">
                    Google Verified
                  </span>
                </div>

                <div className="text-[11px] text-slate-400 truncate">
                  {pendingGoogleUser.email}
                </div>
              </div>
            </div>

            {/* ONBOARDING FORM */}
            <form
              onSubmit={handleCompleteGoogleOnboarding}
              className="space-y-4"
            >
              {/* USERNAME */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-300">
                    Choose Unique Username
                  </label>

                  {onboardingStatus === "available" && (
                    <span className="text-[10px] text-emerald-400 flex items-center space-x-1">
                      <Check className="h-3 w-3" />
                      <span>Available</span>
                    </span>
                  )}

                  {onboardingStatus === "taken" && (
                    <span className="text-[10px] text-rose-400 flex items-center space-x-1">
                      <X className="h-3 w-3" />
                      <span>Taken</span>
                    </span>
                  )}
                </div>

                <div className="relative">
                  <AtSign className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />

                  <input
                    type="text"
                    value={onboardingUsername}
                    onChange={(e) => {
                      const clean = e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9_]/g, "");

                      setOnboardingUsername(clean);
                      validateOnboardingUsername(clean);
                    }}
                    placeholder="your_handle"
                    className={`w-full pl-9 pr-3 py-2 rounded-xl bg-[#0F172A] border text-xs text-white placeholder-slate-500 outline-none font-mono ${
                      onboardingStatus === "available"
                        ? "border-emerald-500/70 focus:border-emerald-500"
                        : onboardingStatus === "taken" ||
                          onboardingStatus === "invalid"
                        ? "border-rose-500/70 focus:border-rose-500"
                        : "border-[#334155] focus:border-indigo-500"
                    }`}
                    required
                  />
                </div>

                {onboardingError && (
                  <p className="text-[10px] text-rose-400 mt-1">
                    {onboardingError}
                  </p>
                )}
              </div>

              {/* ROLE */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Developer Role
                </label>

                <div className="relative">
                  <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />

                  <select
                    value={onboardingRole}
                    onChange={(e) => setOnboardingRole(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0F172A] border border-[#334155] focus:border-indigo-500 text-xs text-white outline-none cursor-pointer"
                  >
                    <option value="Full Stack Developer">
                      Full Stack Developer
                    </option>
                    <option value="Frontend Developer">
                      Frontend Developer
                    </option>
                    <option value="Backend Developer">
                      Backend Developer
                    </option>
                    <option value="Software Engineer">
                      Software Engineer
                    </option>
                    <option value="Lead Platform Engineer">
                      Lead Platform Engineer
                    </option>
                  </select>
                </div>
              </div>

              {/* TECH STACK */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Primary Tech Stack
                </label>

                <div className="relative">
                  <Code2 className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />

                  <select
                    value={onboardingTech}
                    onChange={(e) => setOnboardingTech(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0F172A] border border-[#334155] focus:border-indigo-500 text-xs text-white outline-none cursor-pointer"
                  >
                    <option value="Python / Node.js">
                      Python / Node.js
                    </option>
                    <option value="TypeScript / React">
                      TypeScript / React
                    </option>
                    <option value="Go / gRPC">Go / gRPC</option>
                    <option value="Rust / Systems">
                      Rust / Systems
                    </option>
                  </select>
                </div>
              </div>

              {/* AVATAR COLOR */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">
                  Avatar Theme Color
                </label>

                <div className="flex items-center space-x-2">
                  {AVATAR_PALETTE.map((color) => (
                    <button
                      key={color.hex}
                      type="button"
                      onClick={() => setOnboardingAvatar(color.hex)}
                      className={`h-7 w-7 rounded-xl transition-all cursor-pointer flex items-center justify-center ${
                        onboardingAvatar === color.hex
                          ? "ring-2 ring-white scale-110 shadow-lg"
                          : "opacity-80 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: color.hex }}
                      title={color.name}
                    >
                      {onboardingAvatar === color.hex && (
                        <Check className="h-3.5 w-3.5 text-white" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* COMPLETE SETUP */}
              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white font-semibold text-xs transition-all shadow-lg shadow-indigo-600/30 flex items-center justify-center space-x-2 cursor-pointer"
                >
                  <span>Complete Setup & Enter Dashboard</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AuthPage;