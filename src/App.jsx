import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { auth, db, storage } from "./firebase";
import { haptic } from "./haptic";
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from "firebase/auth";
import { doc, setDoc, getDoc, onSnapshot, collection, addDoc, updateDoc, deleteDoc, getDocs } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";

/* ──────────── CONSTANTS ──────────── */
const CATEGORIES = [
  { id: "memories", label: "Memories", icon: "✦", color: "#E8A87C", desc: "Moments we treasure" },
  { id: "plans", label: "Future Plans", icon: "◈", color: "#D4A5C9", desc: "Dreams we're building" },
  { id: "trips", label: "Trips", icon: "▲", color: "#85B8CB", desc: "Adventures together" },
  { id: "goals", label: "Goals", icon: "◉", color: "#C1CD97", desc: "What we're chasing" },
  { id: "bucket", label: "Bucket List", icon: "★", color: "#E0C97F", desc: "Before we're old & grey" },
  { id: "notes", label: "Love Notes", icon: "♡", color: "#E089A0", desc: "Little words, big feelings" },
];

const MOODS = ["🥰","😂","🥹","✨","🔥","🌙","☀️","🎉","💪","🌊","🍷","🎵","🏔️","🌸","💫","🫶","❤️","💕","😍","🤩","😊","🥳","🌈","🦋","🍀","🌻","☕","🌺","💜","🖤","🤍","🎭","🎪","🏕️","🚀","⛵","🎀"];

const THEMES = {
  terracotta: { bg:"#1c1614", surface:"#252019", surface2:"#2f2820", text:"#ebe5dc", dim:"#9c9185", accent:"#c17f5a", border:"#3d352d" },
  sage: { bg:"#161c18", surface:"#1e2621", surface2:"#28312b", text:"#dfe8e1", dim:"#7d9787", accent:"#7ea884", border:"#354038" },
  dusk: { bg:"#17141f", surface:"#211d2b", surface2:"#2b2636", text:"#e8e4f0", dim:"#8f8a9e", accent:"#a78bfa", border:"#383345" },
  ember: { bg:"#1c1510", surface:"#251d16", surface2:"#2f261d", text:"#f5ebe0", dim:"#a88b70", accent:"#e07c4a", border:"#3d3228" },
  merlot: { bg:"#1a1418", surface:"#251d22", surface2:"#2f252b", text:"#ebe0e4", dim:"#9a8490", accent:"#b85c7a", border:"#3d2f36" },
  moss: { bg:"#131916", surface:"#1b2520", surface2:"#24312a", text:"#dce6e0", dim:"#6f8a7a", accent:"#5d9b7a", border:"#2f3d36" },
  mauve: { bg:"#1a161b", surface:"#241f26", surface2:"#2e2830", text:"#ede9ef", dim:"#978d9f", accent:"#c9a0dc", border:"#3c3542" },
  olive: { bg:"#181a14", surface:"#22251c", surface2:"#2c3024", text:"#e6e8dd", dim:"#8a8f7a", accent:"#9ba872", border:"#383c30" },
  /* Fun themes */
  rose: { bg:"#1a1214", surface:"#251a1d", surface2:"#302226", text:"#f5e6e8", dim:"#a88a90", accent:"#e89aa8", border:"#3d2a30" },
  sunset: { bg:"#1c1410", surface:"#261c16", surface2:"#32261d", text:"#f8ebe2", dim:"#b08f70", accent:"#f5a962", border:"#3d3228" },
  lavender: { bg:"#16141a", surface:"#1f1c26", surface2:"#2a2632", text:"#ebe6f2", dim:"#8f8a9e", accent:"#b8a8e0", border:"#353240" },
  ocean: { bg:"#0d1418", surface:"#141f26", surface2:"#1c2a33", text:"#dce8ed", dim:"#6b8a94", accent:"#4db8d0", border:"#263840" },
  honey: { bg:"#1a1610", surface:"#252016", surface2:"#322c1e", text:"#f5ecd8", dim:"#a89670", accent:"#e8b85c", border:"#3d3528" },
  blossom: { bg:"#1a1418", surface:"#251e22", surface2:"#32282c", text:"#f2e8ea", dim:"#a08a90", accent:"#e8a0b8", border:"#3d3036" },
  aurora: { bg:"#0d1218", surface:"#141c26", surface2:"#1c2633", text:"#dce4f0", dim:"#6b7a94", accent:"#6ed4b8", border:"#243040" },
  berry: { bg:"#161218", surface:"#201a26", surface2:"#2b2233", text:"#ede6f2", dim:"#908a9e", accent:"#c070d8", border:"#383040" },
  forest: { bg:"#0f1612", surface:"#16201b", surface2:"#1f2c25", text:"#dce8e0", dim:"#6b8a78", accent:"#5cb878", border:"#2a3d32" },
  wine: { bg:"#1a1014", surface:"#251a20", surface2:"#32262c", text:"#f0e6e8", dim:"#a08088", accent:"#c85870", border:"#3d2830" },
  peach: { bg:"#1c1612", surface:"#262018", surface2:"#322c22", text:"#f5ece4", dim:"#a8907c", accent:"#e89868", border:"#3d3428" },
  /* Dark minimal */
  obsidian: { bg:"#070708", surface:"#0e0e10", surface2:"#161618", text:"#e8e8ea", dim:"#6b6b70", accent:"#a78bfa", border:"#1f1f23" },
  midnight: { bg:"#090c14", surface:"#0f1420", surface2:"#161d2b", text:"#e4e8f2", dim:"#6b7a94", accent:"#60a5fa", border:"#1e2a3d" },
  charcoal: { bg:"#0a0a0b", surface:"#121214", surface2:"#1a1a1d", text:"#e8e8eb", dim:"#6d6d73", accent:"#94a3b8", border:"#252528" },
  navy: { bg:"#0a0e1a", surface:"#111827", surface2:"#1a2342", text:"#e2e8f0", dim:"#64748b", accent:"#3b82f6", border:"#1e293b" },
  ink: { bg:"#050506", surface:"#0c0c0e", surface2:"#141416", text:"#e4e4e7", dim:"#71717a", accent:"#a1a1aa", border:"#1f1f22" },
};
const LIGHT_PALETTE = { bg:"#f8f6f4", surface:"#f0ebe6", surface2:"#e8e2db", text:"#1a1614", dim:"#6b6259", border:"#d4ccc4" };

const CUSTOM_THEME_DEFAULTS = { bg:"#0f1012", surface:"#181a1e", surface2:"#22252a", text:"#e4e6eb", dim:"#7c8290", accent:"#c9a87c", border:"#2e3239" };
const CUSTOM_COLOR_LABELS = { bg:"Background", surface:"Surface", surface2:"Surface 2", text:"Text", dim:"Muted text", accent:"Accent", border:"Border" };

const EMPTY_CONFIG = {
  memories: { msg: "No memories saved yet — start capturing your story", icon: "📸", action: "Add memory" },
  plans: { msg: "The future is a blank page — start writing it together", icon: "✨", action: "Add plan" },
  trips: { msg: "Your next adventure awaits — add your first trip", icon: "✈️", action: "Add trip" },
  goals: { msg: "Set your first goal and chase it side by side", icon: "🎯", action: "Add goal" },
  bucket: { msg: "Dream big — add your first bucket list item", icon: "★", action: "Add to list" },
  notes: { msg: "Leave a little love note for each other", icon: "💌", action: "Add note" },
};

const MILESTONES = [
  { days: 100, label: "100 Days" }, { days: 200, label: "200 Days" },
  { days: 365, label: "1 Year" }, { days: 500, label: "500 Days" },
  { days: 730, label: "2 Years" }, { days: 1000, label: "1000 Days" },
  { days: 1095, label: "3 Years" }, { days: 1825, label: "5 Years" },
  { days: 3650, label: "10 Years" },
];

const COUNTDOWN_ICONS = ["🎉","✈️","💍","🎂","🏖️","🎄","🌹","🎓","🏠","🎵","🍽️","⭐"];
const REACTION_EMOJIS = ["❤️","😊","🥰","😭","🔥","👏"];

const BADGES = [
  { id: "first_memory", label: "First Memory", icon: "✦", check: (e) => Object.values(e).filter(x => x.category === "memories").length >= 1 },
  { id: "first_trip", label: "First Trip", icon: "✈️", check: (e) => Object.values(e).filter(x => x.category === "trips").length >= 1 },
  { id: "ten_love_notes", label: "10 Love Notes", icon: "♡", check: (e) => Object.values(e).filter(x => x.category === "notes").length >= 10 },
  { id: "five_trips", label: "5 Trips", icon: "▲", check: (e) => Object.values(e).filter(x => x.category === "trips").length >= 5 },
  { id: "first_goal_done", label: "First Goal Done", icon: "◉", check: (e) => Object.values(e).some(x => (x.category === "goals" || x.category === "bucket") && x.completed) },
  { id: "five_goals", label: "5 Goals Done", icon: "🎯", check: (e) => Object.values(e).filter(x => (x.category === "goals" || x.category === "bucket") && x.completed).length >= 5 },
  { id: "twenty_memories", label: "20 Memories", icon: "📸", check: (e) => Object.values(e).filter(x => x.category === "memories").length >= 20 },
  { id: "first_plan", label: "First Plan", icon: "◈", check: (e) => Object.values(e).filter(x => x.category === "plans").length >= 1 },
  { id: "first_bucket", label: "First Bucket Item", icon: "★", check: (e) => Object.values(e).filter(x => x.category === "bucket").length >= 1 },
];

const fmtDate = (d) => { if(!d) return ""; try { return new Date(d).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}); } catch { return d; } };
const getSpotifyPlaylistId = (url) => { if (!url) return null; const m = String(url).match(/spotify\.com\/playlist\/([a-zA-Z0-9]+)/); return m ? m[1] : null; };
const isVideoUrl = (url) => /\.(mp4|mov|webm|ogg|m4v)(\?|$)/i.test((url || "").split("?")[0] || "");
const isAudioUrl = (url) => /\.(mp3|m4a|ogg|wav|webm)(\?|$)/i.test((url || "").split("?")[0] || "");


/* ──────────── LOGIN SCREEN ──────────── */
function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") {
        setError("Invalid email or password");
      } else if (err.code === "auth/too-many-requests") {
        setError("Too many attempts — try again in a minute");
      } else {
        setError("Something went wrong — try again");
      }
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <style>{globalStyles}{`:root{--bg:#1c1614;--surface:#252019;--surface2:#2f2820;--text:#ebe5dc;--text-dim:#9c9185;--accent:#c17f5a;--border:#3d352d;}`}</style>
      <div className="login-card">
        <div className="login-heart">♥</div>
        <h1 className="login-title">Our <span>Story</span></h1>
        <p className="login-sub">Sign in to your shared space</p>
        <form onSubmit={handleLogin}>
          <div className="login-field">
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>
          <div className="login-field">
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          {error && <div className="login-error">{error}</div>}
          <button className="login-btn" type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}

/* ──────────── MAIN APP ──────────── */
function OurStory({ user }) {
  const [activeTab, setActiveTab] = useState("memories");
  const [entries, setEntries] = useState({});
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [names, setNames] = useState({ p1: "", p2: "" });
  const [avatars, setAvatars] = useState({ p1: "", p2: "" });
  const [startDate, setStartDate] = useState("");
  const [theme, setTheme] = useState("obsidian");
  const [customTheme, setCustomTheme] = useState({ ...CUSTOM_THEME_DEFAULTS });
  const [colorScheme, setColorScheme] = useState("dark");
  const [customCategories, setCustomCategories] = useState([]);
  const [showInvite, setShowInvite] = useState(false);
  const [editingCustomId, setEditingCustomId] = useState(null);
  const [editingCustomLabel, setEditingCustomLabel] = useState("");
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState("home");
  const [expandedCard, setExpandedCard] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [sortBy, setSortBy] = useState("newest");
  const [filterStatus, setFilterStatus] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [saveToast, setSaveToast] = useState(false);
  const [randomMemory, setRandomMemory] = useState(null);
  const [showMilestones, setShowMilestones] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmDeleteCountdown, setConfirmDeleteCountdown] = useState(null);
  const [longPressMenu, setLongPressMenu] = useState(null);
  const [pullRefresh, setPullRefresh] = useState(false);
  const [formData, setFormData] = useState({ title:"", description:"", date:"", status:"planned", mood:"", photos:[], pinned:false, progress:0, location:"", weather:"", voiceNotes:[] });
  const fileInputRef = useRef(null);
  const avatarInputP1Ref = useRef(null);
  const avatarInputP2Ref = useRef(null);
  const [lightboxImg, setLightboxImg] = useState(null);
  const toastTimer = useRef(null);
  const [countdowns, setCountdowns] = useState([]);
  const [showCountdowns, setShowCountdowns] = useState(false);
  const [countdownForm, setCountdownForm] = useState(null);
  const [now, setNow] = useState(Date.now());
  const tickRef = useRef(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [undoEntry, setUndoEntry] = useState(null);
  const undoTimer = useRef(null);
  const featuredTouchStart = useRef(0);
  const pullStartY = useRef(0);
  const pullLastY = useRef(0);
  const longPressTimer = useRef(null);
  const longPressJustFired = useRef(false);
  const [detailEntry, setDetailEntry] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [reminders, setReminders] = useState({ loveNote: true, planDate: true, anniversary: true });
  const [earnedBadges, setEarnedBadges] = useState([]);
  const [newBadge, setNewBadge] = useState(null);
  const [pokeToast, setPokeToast] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [recordingAudio, setRecordingAudio] = useState(false);
  const [appJustLoaded, setAppJustLoaded] = useState(true);
  const [celebrationType, setCelebrationType] = useState(null);
  const [defaultView, setDefaultView] = useState("home");
  const [coupleEmoji, setCoupleEmoji] = useState("♥");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [presence, setPresence] = useState({});
  const [avatarOwners, setAvatarOwners] = useState({});
  const [spotifyPlaylistUrl, setSpotifyPlaylistUrl] = useState("");
  const [scrollToSpotify, setScrollToSpotify] = useState(false);
  const spotifyFieldRef = useRef(null);
  const [pulseColor, setPulseColor] = useState("#a78bfa");
  const [, setPresenceTick] = useState(0);
  const [errorToast, setErrorToast] = useState(null);
  const appliedDefaultView = useRef(false);
  const errorToastRef = useRef(null);
  const memoriesShuffledRef = useRef(null);
  const prevViewModeRef = useRef(null);

  const baseT = theme === "custom" ? customTheme : (THEMES[theme] || THEMES.obsidian);
  const isLight = colorScheme === "light" || (colorScheme === "system" && typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: light)")?.matches);
  const t = isLight ? { ...LIGHT_PALETTE, accent: baseT.accent } : baseT;
  const cssVars = `:root{--bg:${t.bg};--surface:${t.surface};--surface2:${t.surface2};--text:${t.text};--text-dim:${t.dim};--accent:${t.accent};--border:${t.border};}`;

  /* ── Firebase real-time listeners ── */
  useEffect(() => {
    // Listen to shared settings (couple-level)
    const unsubSettings = onSnapshot(doc(db, "appData", "shared"), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setNames(d.names || { p1: "", p2: "" });
        setAvatars(d.avatars || { p1: "", p2: "" });
        setCoupleEmoji(d.coupleEmoji || "♥");
        setPresence(d.presence || {});
        setAvatarOwners(d.avatarOwners || {});
        setStartDate(d.startDate || "");
        setCountdowns(d.countdowns || []);
        setCustomCategories(d.customCategories || []);
        setSpotifyPlaylistUrl(d.spotifyPlaylistUrl || "");
        setReminders({ loveNote: true, planDate: true, anniversary: true, ...d.reminders });
        setEarnedBadges(d.earnedBadges || []);
        if (d.pokeFrom && d.pokeFrom !== user.uid) {
          setPokeToast(true);
          haptic();
          setTimeout(() => setPokeToast(false), 3500);
          setDoc(doc(db, "appData", "shared"), { pokeFrom: null, pokeAt: null }, { merge: true }).catch(() => {});
        }
        if (d.onboarded) setShowOnboarding(false);
        else setShowOnboarding(true);
      } else {
        setShowOnboarding(true);
      }
    });

    // Listen to this user's theme prefs (per-user)
    const unsubPrefs = onSnapshot(doc(db, "appData", `userPrefs_${user.uid}`), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setTheme(d.theme === "warm" ? "terracotta" : (d.theme || "obsidian"));
        setCustomTheme({ ...CUSTOM_THEME_DEFAULTS, ...(d.customTheme || (d.customAccent ? { accent: d.customAccent } : {})) });
        setColorScheme(d.colorScheme || "dark");
        setPulseColor(d.pulseColor || "#a78bfa");
        if (["home","timeline","cards"].includes(d.defaultView)) setDefaultView(d.defaultView);
      } else {
        // Migration: copy legacy theme from shared to user prefs
        getDoc(doc(db, "appData", "shared")).then((sharedSnap) => {
          if (sharedSnap.exists()) {
            const d = sharedSnap.data();
            if (d.theme || d.customTheme) {
              const th = d.theme === "warm" ? "terracotta" : (d.theme || "obsidian");
              const ct = { ...CUSTOM_THEME_DEFAULTS, ...(d.customTheme || {}) };
              setTheme(th);
              setCustomTheme(ct);
              setDoc(doc(db, "appData", `userPrefs_${user.uid}`), { theme: th, customTheme: ct });
            }
          }
        });
      }
    });

    // Listen to entries collection
    const unsubEntries = onSnapshot(collection(db, "entries"), (snap) => {
      const ent = {};
      snap.forEach((d) => { ent[d.id] = { id: d.id, ...d.data() }; });
      setEntries(ent);
      setLoading(false);
    });

    return () => { unsubSettings(); unsubPrefs(); unsubEntries(); };
  }, [user.uid]);

  // Scroll to Spotify field when opening Settings from home "Add playlist" button
  useEffect(() => {
    if (showSettings && scrollToSpotify && spotifyFieldRef.current) {
      spotifyFieldRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      setScrollToSpotify(false);
    }
  }, [showSettings, scrollToSpotify]);

  // Live tick for countdowns and home page date/time
  useEffect(() => {
    const needsTick = viewMode === "home" || (showCountdowns && countdowns.length > 0);
    if (needsTick) {
      tickRef.current = setInterval(() => setNow(Date.now()), 1000);
    } else if (tickRef.current) { clearInterval(tickRef.current); }
    return () => { if (tickRef.current) clearInterval(tickRef.current); };
  }, [viewMode, showCountdowns, countdowns.length]);

  // Featured memories: stable list (5 most recent), only recompute when entries change
  const featuredMemories = useMemo(() => {
    const all = Object.values(entries).sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
    return all.slice(0, 5);
  }, [entries]);
  const currentFeatured = featuredMemories[Math.min(featuredIndex, Math.max(0, featuredMemories.length - 1))] || featuredMemories[0];

  // Reset featured index when list changes (e.g. new entry added) so we don't point past the end
  useEffect(() => {
    if (featuredIndex >= featuredMemories.length && featuredMemories.length > 0) setFeaturedIndex(featuredMemories.length - 1);
  }, [featuredMemories.length, featuredIndex]);


  // Mark love note as read when viewing
  useEffect(() => {
    if (detailEntry?.category === "notes" && !detailEntry?.readAt) markLoveNoteRead(detailEntry.id);
  }, [detailEntry?.id]);

  // PWA install prompt
  useEffect(() => {
    const handler = (e) => { e.preventDefault(); setInstallPrompt(e); setShowInstallBanner(true); };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // App open animation + apply default view on first load
  useEffect(() => {
    if (!loading) {
      const t = setTimeout(() => setAppJustLoaded(false), 100);
      return () => clearTimeout(t);
    }
  }, [loading]);

  useEffect(() => {
    if (!loading && !appliedDefaultView.current && defaultView) {
      appliedDefaultView.current = true;
      setViewMode(defaultView);
    }
  }, [loading, defaultView]);

  // Anniversary reminders (throttle: once per day)
  useEffect(() => {
    if (!startDate || !reminders.anniversary || typeof window === "undefined" || !("Notification" in window) || Notification.permission !== "granted") return;
    try {
      const today = new Date().toDateString();
      if (localStorage.getItem("anniversaryNotifyDate") === today) return;
      const sd = new Date(startDate);
      const now = new Date();
      const thisYearAnniv = new Date(now.getFullYear(), sd.getMonth(), sd.getDate());
      let daysUntil = Math.ceil((thisYearAnniv - now) / 864e5);
      if (daysUntil < 0) {
        const nextYear = new Date(now.getFullYear() + 1, sd.getMonth(), sd.getDate());
        daysUntil = Math.ceil((nextYear - now) / 864e5);
      }
      if (daysUntil <= 7 && daysUntil >= 0) {
        new Notification("Our Story", { body: daysUntil === 0 ? "Happy anniversary! 🎉" : `Anniversary in ${daysUntil} day${daysUntil === 1 ? "" : "s"} 💕` });
        localStorage.setItem("anniversaryNotifyDate", today);
      }
    } catch (_) {}
  }, [startDate, reminders.anniversary]);

  // Online/offline
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => { window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline); };
  }, []);

  // Presence heartbeat when on home — syncs for "who's online" pulse
  useEffect(() => {
    if (viewMode !== "home" || !user?.uid || !isOnline) return;
    const updatePresence = () => {
      updateDoc(doc(db, "appData", "shared"), {
        [`presence.${user.uid}`]: { lastSeen: Date.now(), color: pulseColor }
      }).catch(() => {});
    };
    updatePresence();
    const id = setInterval(updatePresence, 45000);
    return () => clearInterval(id);
  }, [viewMode, user?.uid, isOnline, pulseColor]);

  // Re-check online status every 30s when on home (for pulse fade when partner leaves)
  useEffect(() => {
    if (viewMode !== "home") return;
    const id = setInterval(() => setPresenceTick(n => n + 1), 30000);
    return () => clearInterval(id);
  }, [viewMode]);

  // Escape / Back to close overlays
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key !== "Escape") return;
      if (errorToast) setErrorToast(null);
      else if (newBadge) setNewBadge(null);
      else if (longPressMenu) setLongPressMenu(null);
      else if (detailEntry) setDetailEntry(null);
      else if (confirmDelete) setConfirmDelete(null);
      else if (confirmDeleteCountdown) setConfirmDeleteCountdown(null);
      else if (lightboxImg) setLightboxImg(null);
      else if (countdownForm) setCountdownForm(null);
      else if (randomMemory) setRandomMemory(null);
      else if (showForm) resetForm();
      else if (showSettings) setShowSettings(false);
      else if (showCountdowns) setShowCountdowns(false);
      else if (showMilestones) setShowMilestones(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [errorToast, newBadge, longPressMenu, detailEntry, confirmDelete, confirmDeleteCountdown, lightboxImg, countdownForm, randomMemory, showForm, showSettings, showCountdowns, showMilestones]);

  // Lock body scroll when overlays are open
  useEffect(() => {
    const anyOverlay = showForm || showOnboarding || randomMemory || confirmDelete || confirmDeleteCountdown || countdownForm || lightboxImg || detailEntry || longPressMenu || newBadge;
    document.body.style.overflow = anyOverlay ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [showForm, showOnboarding, randomMemory, confirmDelete, confirmDeleteCountdown, countdownForm, lightboxImg, detailEntry, longPressMenu, newBadge]);

  const flashSave = useCallback((type) => {
    haptic();
    setCelebrationType(type || "save");
    setSaveToast(true);
    if(toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => { setSaveToast(false); setCelebrationType(null); }, type === "goal" ? 1400 : 800);
  }, []);

  const flashError = useCallback((msg) => {
    setErrorToast(msg || "Something went wrong");
    if(errorToastRef.current) clearTimeout(errorToastRef.current);
    errorToastRef.current = setTimeout(() => { setErrorToast(null); errorToastRef.current = null; }, 4000);
  }, []);

  const checkBadges = useCallback(async (ent) => {
    const newlyEarned = BADGES.filter(b => !earnedBadges.includes(b.id) && b.check(ent));
    if (newlyEarned.length === 0) return;
    const next = [...earnedBadges, ...newlyEarned.map(b => b.id)];
    setEarnedBadges(next);
    setNewBadge(newlyEarned[0]);
    try {
      await setDoc(doc(db, "appData", "shared"), { earnedBadges: next }, { merge: true });
    } catch (e) { console.error(e); }
  }, [earnedBadges]);

  const handlePoke = useCallback(async () => {
    haptic();
    try {
      await setDoc(doc(db, "appData", "shared"), { pokeFrom: user?.uid, pokeAt: Date.now() }, { merge: true });
      flashSave();
    } catch (e) { console.error(e); flashError("Could not send"); }
  }, [user?.uid, flashSave, flashError]);

  /* ── Firebase write helpers ── */
  const saveSettings = async (nm, sd, cd, ob = true, av = avatars, cc = customCategories, rem = reminders, spotify = spotifyPlaylistUrl) => {
    try {
      await setDoc(doc(db, "appData", "shared"), { names: nm || {}, startDate: sd || "", countdowns: cd || [], onboarded: ob, avatars: av || {}, customCategories: cc || [], reminders: rem || {}, spotifyPlaylistUrl: spotify || "" }, { merge: true });
      flashSave();
    } catch (e) { console.error("Settings save failed:", e); flashError("Could not save settings"); }
  };

  const saveUserTheme = async (th, ct, cs, dv, pc) => {
    try {
      const updates = {};
      if (th != null) updates.theme = th;
      if (ct != null) updates.customTheme = ct;
      if (cs != null) updates.colorScheme = cs;
      if (dv != null) updates.defaultView = dv;
      if (pc != null) updates.pulseColor = pc;
      if (Object.keys(updates).length === 0) return;
      await setDoc(doc(db, "appData", `userPrefs_${user.uid}`), updates, { merge: true });
      flashSave();
    } catch (e) { console.error("Theme save failed:", e); }
  };

  const handleDefaultViewChange = (val) => {
    setDefaultView(val);
    saveUserTheme(null, null, null, val);
  };

  const saveCustomCategories = async (cc) => {
    setCustomCategories(cc);
    try {
      await setDoc(doc(db, "appData", "shared"), { customCategories: cc }, { merge: true });
      flashSave();
    } catch (e) { console.error("Custom categories save failed:", e); }
  };

  const handleNameChange = (key, val) => { const u = { ...names, [key]: val }; setNames(u); saveSettings(u, startDate, countdowns); };
  const handleAvatarChange = (key, url) => { const a = { ...avatars, [key]: url }; setAvatars(a); saveSettings(names, startDate, countdowns, true, a); };
  const handleCoupleEmojiChange = async (emoji) => { setCoupleEmoji(emoji); setShowEmojiPicker(false); try { await setDoc(doc(db, "appData", "shared"), { coupleEmoji: emoji }, { merge: true }); flashSave(); } catch (e) { console.error("Emoji save failed:", e); flashError("Could not save emoji"); } };

  const handleAvatarUpload = async (e, key) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    if (file.size > 2 * 1024 * 1024) { flashError("Image must be under 2MB"); e.target.value = ""; return; }
    setUploading(true);
    try {
      const url = await uploadMedia(file, "avatars");
      handleAvatarChange(key, url);
      const next = { ...avatarOwners, [key]: user.uid };
      setAvatarOwners(next);
      await setDoc(doc(db, "appData", "shared"), { avatarOwners: next }, { merge: true });
      flashSave();
    } catch (err) { console.error("Avatar upload failed:", err); flashError("Upload failed"); }
    setUploading(false);
    e.target.value = "";
  };
  const handleStartDateChange = (val) => { setStartDate(val); saveSettings(names, val, countdowns); };
  const handleThemeChange = (th) => { setTheme(th); saveUserTheme(th, null, null); };
  const handleColorSchemeChange = (cs) => { setColorScheme(cs); saveUserTheme(theme, null, cs); };
  const handleCustomColorChange = (key, hex) => {
    const next = { ...customTheme, [key]: hex };
    setCustomTheme(next);
    saveUserTheme("custom", next);
  };

  /* ── Photo/Video upload to Firebase Storage ── */
  const uploadMedia = async (file, folderOverride) => {
    const isVideo = file.type.startsWith("video/");
    const folder = folderOverride || (isVideo ? "videos" : "photos");
    const filename = `${folder}/${Date.now()}_${file.name}`;
    const storageRef = ref(storage, filename);
    await uploadBytes(storageRef, file);
    return getDownloadURL(storageRef);
  };

  const handlePhotos = async (e) => {
    const files = Array.from(e?.target?.files || []);
    if (!files.length) return;
    setUploading(true);
    for (const file of files) {
      const isVideo = file.type.startsWith("video/");
      const limit = isVideo ? 100 * 1024 * 1024 : 10 * 1024 * 1024; // 100MB video, 10MB image
      if (file.size > limit) { flashError(isVideo ? "Video must be under 100MB" : "Image must be under 10MB"); continue; }
      try {
        const url = await uploadMedia(file);
        setFormData((prev) => ({ ...prev, photos: [...(prev.photos || []), url] }));
      } catch (err) {
        console.error("Upload failed:", err);
        flashError("Upload failed");
      }
    }
    setUploading(false);
    e.target.value = "";
  };

  const removePhoto = (idx) => setFormData((prev) => ({ ...prev, photos: (prev.photos || []).filter((_, i) => i !== idx) }));
  const removeVoiceNote = (idx) => setFormData((prev) => ({ ...prev, voiceNotes: (prev.voiceNotes || []).filter((_, i) => i !== idx) }));

  // Fetch location & weather when form opens (optional context)
  const fetchLocationWeather = useCallback(async () => {
    if (!navigator.geolocation) return;
    try {
      const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 }));
      const { latitude, longitude } = pos.coords;
      const geoRes = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`);
      const geo = await geoRes.json();
      const city = geo?.address?.city || geo?.address?.town || geo?.address?.village || geo?.address?.county || "";
      const state = geo?.address?.state || "";
      const locStr = [city, state].filter(Boolean).join(", ") || "Current location";
      const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code`);
      const w = await weatherRes.json();
      const temp = w?.current?.temperature_2m;
      const code = w?.current?.weather_code || 0;
      const wmo = { 0: "Clear", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Foggy", 48: "Foggy", 61: "Light rain", 63: "Rain", 80: "Showers", 95: "Thunderstorm", 96: "Thunderstorm" };
      const cond = wmo[code] || "Clear";
      const weatherStr = temp != null ? `${cond}, ${Math.round(temp)}°` : cond;
      setFormData(prev => ({ ...prev, location: locStr, weather: weatherStr }));
    } catch (e) { /* user denied or fetch failed */ }
  }, []);

  const mediaRecorderRef = useRef(null);
  const voiceSupported = typeof MediaRecorder !== "undefined" && (MediaRecorder.isTypeSupported?.("audio/webm") || MediaRecorder.isTypeSupported?.("audio/mp4"));
  const startVoiceRecord = useCallback(async () => {
    if (!voiceSupported) { flashError("Voice notes not supported in this browser"); return; }
    if (!navigator.mediaDevices?.getUserMedia) { flashError("Microphone access not available"); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported?.("audio/webm") ? "audio/webm" : MediaRecorder.isTypeSupported?.("audio/mp4") ? "audio/mp4" : "";
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
      const chunks = [];
      recorder.ondataavailable = (e) => e.data?.size && chunks.push(e.data);
      recorder.onerror = () => { stream.getTracks().forEach(t => t.stop()); setRecordingAudio(false); flashError("Recording failed"); };
      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        if (chunks.length === 0) { setRecordingAudio(false); return; }
        const type = recorder.mimeType || "audio/webm";
        const ext = type.includes("mp4") ? "m4a" : "webm";
        const blob = new Blob(chunks, { type });
        setUploading(true);
        try {
          const file = new File([blob], `voice.${ext}`, { type });
          const url = await uploadMedia(file, "audio");
          setFormData(prev => ({ ...prev, voiceNotes: [...(prev.voiceNotes || []), url] }));
        } catch (err) { flashError("Upload failed"); }
        setUploading(false);
        setRecordingAudio(false);
      };
      recorder.start();
      mediaRecorderRef.current = { recorder, stream };
      setRecordingAudio(true);
    } catch (e) {
      const msg = e?.name === "NotAllowedError" || e?.name === "PermissionDeniedError" ? "Microphone permission denied" : "Could not access microphone";
      flashError(msg);
    }
  }, [voiceSupported, flashError]);
  const stopVoiceRecord = useCallback(() => {
    if (mediaRecorderRef.current?.recorder?.state === "recording") {
      mediaRecorderRef.current.recorder.stop();
      setRecordingAudio(false);
    }
  }, []);

  /* ── Entry CRUD ── */
  const handleAdd = async () => {
    if (!formData.title.trim()) return;
    const entryData = {
      ...formData,
      category: activeTab,
      completed: editingId ? (entries[editingId]?.completed || false) : false,
      createdAt: editingId ? (entries[editingId]?.createdAt || new Date().toISOString()) : new Date().toISOString(),
    };
    try {
      let nextEntries = entries;
      if (editingId) {
        await updateDoc(doc(db, "entries", editingId), entryData);
        nextEntries = { ...entries, [editingId]: { id: editingId, ...entryData } };
      } else {
        const ref = await addDoc(collection(db, "entries"), entryData);
        nextEntries = { ...entries, [ref.id]: { id: ref.id, ...entryData } };
      }
      haptic();
      flashSave(editingId ? "save" : "add");
      checkBadges(nextEntries);
    } catch (err) { console.error("Save entry failed:", err); flashError("Could not save. Check your connection."); return; }
    resetForm();
  };

  const resetForm = () => { setFormData({ title:"", description:"", date:"", status:"planned", mood:"", photos:[], pinned:false, progress:0, location:"", weather:"", voiceNotes:[] }); setShowForm(false); setEditingId(null); };

  const handleEdit = (entry) => {
    setFormData({ title: entry.title, description: entry.description || "", date: entry.date || "", status: entry.status || "planned", mood: entry.mood || "", photos: entry.photos || [], pinned: entry.pinned || false, progress: entry.progress || 0, location: entry.location || "", weather: entry.weather || "", voiceNotes: entry.voiceNotes || [] });
    setEditingId(entry.id);
    setActiveTab(entry.category);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    const entry = entries[id];
    haptic();
    try { await deleteDoc(doc(db, "entries", id)); } catch (e) { console.error(e); flashError("Could not delete"); return; }
    setExpandedCard(null); setConfirmDelete(null);
    setUndoEntry(entry);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndoEntry(null), 5000);
  };

  const handleUndo = async () => {
    if (!undoEntry) return;
    haptic();
    try { await setDoc(doc(db, "entries", undoEntry.id), { ...undoEntry, id: undefined }); } catch (e) { console.error(e); flashError("Could not undo"); return; }
    setUndoEntry(null);
    if (undoTimer.current) clearTimeout(undoTimer.current);
  };

  const toggleComplete = async (id) => {
    const wasCompleted = entries[id]?.completed;
    const isGoal = entries[id]?.category === "goals" || entries[id]?.category === "bucket";
    try {
      await updateDoc(doc(db, "entries", id), { completed: !wasCompleted });
      if (!wasCompleted && isGoal) flashSave("goal");
      else flashSave();
      if (!wasCompleted && isGoal) {
        const next = { ...entries, [id]: { ...entries[id], completed: true } };
        checkBadges(next);
      }
    } catch (e) { console.error(e); flashError("Could not update"); }
  };

  const togglePin = async (id) => {
    try { await updateDoc(doc(db, "entries", id), { pinned: !entries[id].pinned }); flashSave(); } catch (e) { console.error(e); flashError("Could not update"); }
  };

  const markLoveNoteRead = async (id) => {
    if (!entries[id] || entries[id].category !== "notes" || entries[id].readAt) return;
    try { await updateDoc(doc(db, "entries", id), { readAt: new Date().toISOString() }); } catch (e) { console.error(e); flashError("Could not update"); }
  };

  const toggleReaction = async (entryId, emoji) => {
    const entry = entries[entryId];
    const reactions = { ...(entry.reactions || {}) };
    const current = reactions[user.uid];
    if (current === emoji) delete reactions[user.uid];
    else reactions[user.uid] = emoji;
    try { await updateDoc(doc(db, "entries", entryId), { reactions }); haptic(); } catch (e) { console.error(e); flashError("Could not update"); }
  };

  const updateProgress = async (id, val) => {
    try { await updateDoc(doc(db, "entries", id), { progress: val }); } catch (e) { console.error(e); flashError("Could not update"); }
  };

  const handleManualSave = () => saveSettings(names, startDate, countdowns);

  /* Random memory */
  const pickRandom = () => {
    const all = Object.values(entries);
    if (!all.length) return;
    setRandomMemory(all[Math.floor(Math.random() * all.length)]);
  };

  /* Export */
  const handleExport = () => {
    const coupleLabel = names.p1 || names.p2 ? `${names.p1}${names.p2 ? ` & ${names.p2}` : ""}` : "Us";
    const catSections = CATEGORIES.map(cat => {
      const items = Object.values(entries).filter(e => e.category === cat.id);
      if (!items.length) return "";
      return `<div class="section"><h2 style="color:${cat.color}">${cat.icon} ${cat.label}</h2>${items.map(e =>
        `<div class="entry"><strong>${e.mood ? e.mood + " " : ""}${e.title}</strong>${e.date ? `<span class="date">${fmtDate(e.date)}</span>` : ""}<br/>${e.description ? `<p>${e.description}</p>` : ""}${e.completed ? '<span class="badge done">Completed ✓</span>' : ""}${e.status === "in-progress" ? '<span class="badge prog">In Progress</span>' : ""}</div>`
      ).join("")}</div>`;
    }).filter(Boolean).join("");
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Our Story — ${coupleLabel}</title><style>@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;500&family=Nunito:wght@300;400;600&display=swap');*{margin:0;padding:0;box-sizing:border-box;}body{font-family:'Nunito',sans-serif;background:#1a1714;color:#e8ddd0;padding:40px 24px;max-width:680px;margin:0 auto;}h1{font-family:'Cormorant Garamond',serif;font-weight:300;font-size:2.2rem;text-align:center;margin-bottom:6px;}h1 span{color:#E8A87C;font-style:italic;}.subtitle{text-align:center;font-size:0.78rem;color:#9a8e80;letter-spacing:0.12em;text-transform:uppercase;margin-bottom:36px;}.section{margin-bottom:32px;}h2{font-family:'Cormorant Garamond',serif;font-weight:400;font-size:1.3rem;margin-bottom:14px;padding-bottom:8px;border-bottom:1px solid #3a332c;}.entry{background:#231f1b;border:1px solid #3a332c;border-radius:10px;padding:14px 16px;margin-bottom:8px;}.entry strong{font-size:0.95rem;}.entry .date{float:right;font-size:0.72rem;color:#9a8e80;}.entry p{font-size:0.84rem;color:#9a8e80;margin-top:6px;line-height:1.5;}.badge{display:inline-block;font-size:0.68rem;padding:2px 9px;border-radius:100px;margin-top:8px;}.badge.done{background:rgba(193,205,151,0.12);color:#C1CD97;}.badge.prog{background:rgba(133,184,203,0.12);color:#85B8CB;}</style></head><body><h1>Our <span>Story</span></h1><div class="subtitle">${coupleLabel}${startDate ? ` · Together since ${fmtDate(startDate)}` : ""}</div>${catSections}</body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "our-story.html"; a.click();
    URL.revokeObjectURL(url);
  };

  /* Export to calendar (ICS) */
  const escapeIcs = (s) => (String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n") || " ");
  const toIcsDate = (d) => { try { const x = new Date(d); return x.toISOString().slice(0,10).replace(/-/g,""); } catch { return null; } };
  const handleExportCalendar = () => {
    const coupleLabel = (names.p1 || names.p2) ? `${names.p1 || ""}${names.p2 ? " & " + names.p2 : ""}` : "Us";
    const events = [];
    countdowns.forEach(c => {
      const dt = toIcsDate(c.date);
      if (dt) events.push({ dt, summary: `${c.icon || "🎉"} ${escapeIcs(c.title)}`, desc: `Countdown · Our Story` });
    });
    Object.values(entries).forEach(e => {
      const dt = toIcsDate(e.date || e.createdAt);
      if (!dt) return;
      const cat = [...CATEGORIES, ...customCategories].find(c => c.id === e.category);
      const label = cat?.label || e.category;
      const summary = `${e.mood ? e.mood + " " : ""}${escapeIcs(e.title)}`;
      const desc = `${label}${e.description ? " — " + escapeIcs(e.description) : ""}`;
      events.push({ dt, summary, desc });
    });
    const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Our Story//EN",
      "CALSCALE:GREGORIAN",
      ...events.map((ev, i) => [
        "BEGIN:VEVENT",
        `UID:ourstory-${i}-${Date.now()}@ourstory`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${ev.dt}`,
        `SUMMARY:${ev.summary}`,
        ev.desc ? `DESCRIPTION:${ev.desc}` : null,
        "END:VEVENT"
      ].filter(Boolean).join("\r\n")),
      "END:VCALENDAR"
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "our-story.ics"; a.click();
    URL.revokeObjectURL(url);
    haptic();
  };

  /* Countdowns */
  const getTimeRemaining = (targetDate) => {
    if (!targetDate || typeof targetDate !== "string") return { passed: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
    const t = new Date(targetDate + "T23:59:59").getTime();
    if (isNaN(t)) return { passed: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
    const diff = t - now;
    if (diff <= 0) return { passed: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
    return {
      passed: false,
      days: Math.floor(diff / 864e5),
      hours: Math.floor((diff % 864e5) / 36e5),
      minutes: Math.floor((diff % 36e5) / 6e4),
      seconds: Math.floor((diff % 6e4) / 1000),
    };
  };

  const handleSaveCountdown = () => {
    if (!countdownForm?.title?.trim() || !countdownForm?.date) return;
    let updated;
    if (countdownForm.id) {
      updated = countdowns.map(c => c.id === countdownForm.id ? { ...c, title: countdownForm.title, date: countdownForm.date, icon: countdownForm.icon || "🎉" } : c);
    } else {
      updated = [...countdowns, { id: Date.now().toString(), title: countdownForm.title, date: countdownForm.date, icon: countdownForm.icon || "🎉" }];
    }
    setCountdowns(updated);
    saveSettings(names, startDate, updated);
    setCountdownForm(null);
  };

  const handleDeleteCountdown = (id) => {
    const updated = countdowns.filter(c => c.id !== id);
    setCountdowns(updated);
    saveSettings(names, startDate, updated);
    setConfirmDeleteCountdown(null);
  };

  const finishOnboarding = () => {
    setShowOnboarding(false);
    saveSettings(names, startDate, countdowns, true);
  };

  const ALL_CATEGORIES = [...CATEGORIES, ...customCategories];
  const getCategory = (id) => ALL_CATEGORIES.find(c => c.id === id) || { id, label: id, icon: "•", color: "#888", desc: "" };

  /* Filtering/sorting */
  const sortEntries = (arr) => {
    let sorted = [...arr];
    if (sortBy === "newest") sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else if (sortBy === "oldest") sorted.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    else if (sortBy === "alpha") sorted.sort((a, b) => a.title.localeCompare(b.title));
    else if (sortBy === "date") sorted.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    else if (sortBy === "category") sorted.sort((a, b) => (getCategory(a.category).label || "").localeCompare(getCategory(b.category).label || "") || new Date(b.createdAt) - new Date(a.createdAt));
    sorted.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    return sorted;
  };

  const filtered = sortEntries(
    Object.values(entries)
      .filter(e => activeTab === "all" || e.category === activeTab)
      .filter(e => filterStatus === "all" || (filterStatus === "done" && e.completed) || (filterStatus === "active" && !e.completed))
      .filter(e => !searchQuery || e.title.toLowerCase().includes(searchQuery.toLowerCase()) || (e.description || "").toLowerCase().includes(searchQuery.toLowerCase()))
      .filter(e => {
        const d = e.date || e.createdAt;
        if (!d) return !dateFrom && !dateTo;
        const t = new Date(d).getTime();
        if (dateFrom && t < new Date(dateFrom).getTime()) return false;
        if (dateTo && t > new Date(dateTo + "T23:59:59").getTime()) return false;
        return true;
      })
  );

  const allFiltered = Object.values(entries)
    .filter(e => !searchQuery || e.title.toLowerCase().includes(searchQuery.toLowerCase()) || (e.description || "").toLowerCase().includes(searchQuery.toLowerCase()))
    .filter(e => {
      const d = e.date || e.createdAt;
      if (!d) return !dateFrom && !dateTo;
      const t = new Date(d).getTime();
      if (dateFrom && t < new Date(dateFrom).getTime()) return false;
      if (dateTo && t > new Date(dateTo + "T23:59:59").getTime()) return false;
      return true;
    })
    .sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));

  const counts = ALL_CATEGORIES.reduce((acc, c) => { acc[c.id] = Object.values(entries).filter(e => e.category === c.id).length; return acc; }, { countsAll: Object.keys(entries).length });
  const currentCat = activeTab === "all" ? { id: "all", label: "All", icon: "◎", color: "var(--accent)", desc: "Everything" } : getCategory(activeTab);
  const unreadLoveNotes = Object.values(entries).filter(e => e.category === "notes" && !e.readAt).length;
  const daysTogether = startDate ? Math.floor((new Date() - new Date(startDate)) / 864e5) : null;
  const nextMilestone = daysTogether !== null ? MILESTONES.find(m => m.days > daysTogether) : null;
  const completedGoals = Object.values(entries).filter(e => (e.category === "goals" || e.category === "bucket") && e.completed).length;
  const totalGoals = Object.values(entries).filter(e => e.category === "goals" || e.category === "bucket").length;

  if (loading) return (
    <div className="app" style={{ background: t.bg }}>
      <style>{globalStyles}{cssVars}</style>
      <div className="header" style={{ paddingBottom: 16 }}>
        <div className="skeleton skeleton-bar" style={{ width: 120, height: 24, margin: "0 auto 8px", borderRadius: 8 }} />
        <div className="skeleton skeleton-bar short" style={{ width: 180, height: 14, margin: "0 auto", borderRadius: 6 }} />
      </div>
      <div className="content">
        <div className="skeleton-loading">
          <div className="skeleton-section">
            <div className="skeleton skeleton-bar" style={{ width: 140, height: 16, marginBottom: 12, borderRadius: 6 }} />
            <div className="skeleton-countdown">
              <div className="skeleton skeleton-bar" style={{ width: 60, height: 28, borderRadius: 8 }} />
              <div className="skeleton skeleton-bar short" style={{ width: "70%", marginTop: 8 }} />
            </div>
          </div>
          {[1, 2, 3].map(i => (
            <div key={i} className="skeleton-card">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="skeleton skeleton-bar medium" />
                <div className="skeleton skeleton-bar short" />
                <div className="skeleton skeleton-bar" style={{ width: "40%", height: 10, marginTop: 12 }} />
              </div>
              <div className="skeleton skeleton-thumb" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const handlePullStart = (e) => { if (e.touches?.length && (typeof window !== "undefined" && (window.scrollY ?? document.documentElement.scrollTop) < 10)) { pullStartY.current = e.touches[0].clientY; pullLastY.current = e.touches[0].clientY; } };
  const handlePullMove = (e) => { if (e.touches?.length) pullLastY.current = e.touches[0].clientY; };
  const handlePullEnd = () => {
    const dy = pullStartY.current ? (pullStartY.current - pullLastY.current) : 0;
    if (dy > 80 && (typeof window !== "undefined" && (window.scrollY ?? 0) < 20)) {
      setPullRefresh(true);
      haptic();
      setTimeout(() => setPullRefresh(false), 1000);
    }
    pullStartY.current = 0;
  };

  return (
    <div className={`app ${appJustLoaded ? "app-enter" : ""}`} onTouchStart={handlePullStart} onTouchMove={handlePullMove} onTouchEnd={handlePullEnd}>
      <style>{globalStyles}{cssVars}</style>
      {pullRefresh && <div className="pull-refresh-indicator">Refreshing...</div>}

      {/* Save Toast */}
      <div className={`save-toast save-toast-${celebrationType || "save"} ${saveToast ? "show" : ""}`}>
        {celebrationType === "add" ? <span className="toast-icon">✦</span> : celebrationType === "goal" ? <span className="toast-icon">✓</span> : <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>}
        {celebrationType === "add" ? "Added!" : celebrationType === "goal" ? "Goal completed! 🎉" : "Saved"}
      </div>

      {/* Error Toast */}
      {errorToast && (
        <div className="error-toast show">
          <span className="error-toast-icon">!</span>
          <span>{errorToast}</span>
        </div>
      )}

      {/* Poke Toast */}
      {pokeToast && (
        <div className="poke-toast show">
          <span className="poke-toast-icon">💕</span>
          <span>Your partner is thinking of you!</span>
        </div>
      )}

      {/* Emoji picker for couple emoji */}
      {showEmojiPicker && (
        <div className="form-overlay" onClick={() => setShowEmojiPicker(false)} role="dialog" aria-modal="true" aria-labelledby="emoji-picker-title">
          <div className="emoji-picker-popover" onClick={e => e.stopPropagation()}>
            <p className="emoji-picker-title" id="emoji-picker-title">Pick an emoji for you both</p>
            <div className="emoji-picker-grid">
              {["♥", "❤️", "💕", "💗", "💖", "💘", "🥰", "😍", "💜", "💙", "💚", "✨", "🌹", "🦋", "💫", "♡"].map(em => (
                <button key={em} type="button" className={`emoji-picker-btn ${coupleEmoji === em ? "active" : ""}`} onClick={() => handleCoupleEmojiChange(em)}>{em}</button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Badge modal */}
      {newBadge && (
        <div className="form-overlay badge-overlay" onClick={() => setNewBadge(null)}>
          <div className="badge-modal" onClick={e => e.stopPropagation()}>
            <div className="badge-modal-icon">{newBadge.icon}</div>
            <h3>You earned a badge!</h3>
            <p className="badge-modal-label">{newBadge.label}</p>
            <button className="btn-save" onClick={() => setNewBadge(null)}>Nice!</button>
          </div>
        </div>
      )}

      {/* Undo Toast */}
      <div className={`undo-toast ${undoEntry ? "show" : ""}`}>
        <span>Entry deleted</span>
        <button className="undo-btn" onClick={handleUndo}>Undo</button>
      </div>

      {/* Offline indicator */}
      {!isOnline && (
        <div className="offline-banner">You're offline — changes will sync when you're back online</div>
      )}

      {/* PWA Install banner */}
      {showInstallBanner && installPrompt && (
        <div className="install-banner">
          <span>Add Our Story to your home screen</span>
          <div className="install-banner-actions">
            <button className="btn-save" onClick={async () => { await installPrompt.prompt(); const { outcome } = await installPrompt.userChoice; if (outcome === "accepted") setShowInstallBanner(false); }}>Install</button>
            <button className="btn-cancel" onClick={() => setShowInstallBanner(false)}>Not now</button>
          </div>
        </div>
      )}

      {/* Onboarding */}
      {showOnboarding && (
        <div className="onboarding-overlay">
          <div className="onboarding-card">
            {onboardingStep === 0 && (
              <div className="ob-step">
                <div className="ob-icon">♥</div>
                <h2 className="ob-title">Welcome to Our <span>Story</span></h2>
                <p className="ob-desc">A private space for you and your partner to save memories, plan adventures, and keep track of all the little things that make your story yours.</p>
                <button className="btn-save ob-next" onClick={() => setOnboardingStep(1)}>Get Started</button>
              </div>
            )}
            {onboardingStep === 1 && (
              <div className="ob-step">
                <div className="ob-icon-row">
                  {CATEGORIES.map(c => <span key={c.id} className="ob-cat-icon" style={{ color: c.color }}>{c.icon}</span>)}
                </div>
                <h2 className="ob-title">Six ways to tell your story</h2>
                <p className="ob-desc">Capture <strong>Memories</strong>, dream up <strong>Future Plans</strong>, log <strong>Trips</strong>, set <strong>Goals</strong>, build a <strong>Bucket List</strong>, and leave <strong>Love Notes</strong> for each other.</p>
                <div className="ob-nav">
                  <button className="btn-cancel" onClick={() => setOnboardingStep(0)}>Back</button>
                  <button className="btn-save ob-next" onClick={() => setOnboardingStep(2)}>Next</button>
                </div>
              </div>
            )}
            {onboardingStep === 2 && (
              <div className="ob-step">
                <div className="ob-icon">⏳</div>
                <h2 className="ob-title">Track your journey</h2>
                <p className="ob-desc">Set your anniversary date in <strong>Settings</strong> to see how many days you've been together, unlock milestones, and count down to special events.</p>
                <div className="ob-nav">
                  <button className="btn-cancel" onClick={() => setOnboardingStep(1)}>Back</button>
                  <button className="btn-save ob-next" onClick={finishOnboarding}>Let's Go ✦</button>
                </div>
              </div>
            )}
            <div className="ob-dots">
              {[0, 1, 2].map(i => <div key={i} className={`ob-dot ${onboardingStep === i ? "active" : ""}`} />)}
            </div>
          </div>
        </div>
      )}

      {/* Header — SafeAreaView, dark bg, back | title | heart share alarm */}
      <header className="header-bar">
        <div className="header-left">
          {(viewMode !== "home" || showSettings || showCountdowns || showMilestones) ? (
            <button type="button" className="header-back" onClick={() => { if (showSettings || showCountdowns || showMilestones) { setShowSettings(false); setShowCountdowns(false); setShowMilestones(false); } else if (viewMode === "browse") { setViewMode("home"); setShowForm(false); setDetailEntry(null); } else if (viewMode === "cards" || viewMode === "timeline") { setViewMode("browse"); setShowForm(false); setDetailEntry(null); } else { setViewMode("home"); setShowForm(false); setDetailEntry(null); } }} aria-label="Back">
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
            </button>
          ) : <span className="header-spacer" />}
        </div>
        <h1 className="header-title">Our <span>Story</span></h1>
        <div className="header-icons">
          <button type="button" className="header-icon" onClick={handlePoke} title="Thinking of you" aria-label="Send thinking of you">
            <span className="header-icon-heart">♥</span>
          </button>
          <button type="button" className="header-icon" onClick={async () => { try { if (navigator.share) { await navigator.share({ title: "Our Story", text: "Join our shared story", url: window.location.origin }); haptic(); flashSave(); } else { await navigator.clipboard?.writeText(window.location.origin); haptic(); flashSave(); } } catch (e) { flashError("Could not share"); } }} title="Share" aria-label="Share app">
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
          </button>
          <button type="button" className="header-icon" onClick={() => setShowCountdowns(!showCountdowns)} title="Countdowns" aria-label="Countdowns" style={showCountdowns ? { color: "var(--accent)" } : {}}>
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M5 3L2 6"/><path d="M22 6l-3-3"/></svg>
          </button>
        </div>
      </header>
      <div className="header-spacer-block" aria-hidden="true" />

      {/* Bottom navigation — clear labels */}
      <nav className="bottom-nav" aria-label="Main navigation">
        <button type="button" className={`bottom-nav-btn ${(viewMode === "home" && !showSettings && !showCountdowns && !showMilestones) ? "active" : ""}`} onClick={() => { haptic(); setShowSettings(false); setShowCountdowns(false); setShowMilestones(false); setViewMode("home"); setShowForm(false); setDetailEntry(null); }} aria-label="Home">
          <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          <span>Home</span>
        </button>
        <button type="button" className={`bottom-nav-btn ${(viewMode === "browse" || viewMode === "cards" || viewMode === "timeline") && !showSettings && !showCountdowns && !showMilestones ? "active" : ""}`} onClick={() => { haptic(); setShowSettings(false); setShowCountdowns(false); setShowMilestones(false); setViewMode("browse"); setShowForm(false); setDetailEntry(null); }} aria-label="Browse">
          <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
          <span>Browse</span>
        </button>
        <button type="button" className={`bottom-nav-btn ${showSettings ? "active" : ""}`} onClick={() => { haptic(); setShowSettings(!showSettings); }} aria-label="Settings">
          <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 1v4m0 14v4M4.22 4.22l2.83 2.83m9.9 9.9 2.83 2.83M1 12h4m14 0h4M4.22 19.78l2.83-2.83m9.9-9.9 2.83-2.83"/></svg>
          <span>Settings</span>
        </button>
      </nav>

      {/* Settings Panel */}
      {showSettings && (
        <div className="settings-panel">
          <div className="settings-inner">
            <h4 className="settings-title">Settings</h4>
            <button type="button" className="love-note-box" onClick={() => { haptic(); setShowSettings(false); setActiveTab("notes"); setViewMode("cards"); setShowForm(true); }}>
              <span className="love-note-box-icon">♡</span>
              <span className="love-note-box-label">Write love note</span>
            </button>
            <div className="settings-section">
              <div className="settings-section-title">Your relationship</div>
            <div className="form-field">
              <label>Anniversary / Start Date</label>
              <input type="date" value={startDate} onChange={e => handleStartDateChange(e.target.value)} />
            </div>
            <div className="form-field">
              <label>Reminders</label>
              <div className="reminder-toggles">
                <label className="reminder-toggle">
                  <input type="checkbox" checked={!!reminders.anniversary} onChange={e => { const r = { ...reminders, anniversary: e.target.checked }; setReminders(r); saveSettings(names, startDate, countdowns, true, avatars, customCategories, r); }} />
                  Anniversary reminders
                </label>
              </div>
              {typeof window !== "undefined" && "Notification" in window && (
                <button type="button" className="invite-btn" style={{ marginTop: 8 }} onClick={async () => {
                  const perm = await Notification.requestPermission();
                  if (perm === "granted") flashSave();
                }}>
                  {Notification.permission === "granted" ? "✓ Notifications enabled" : "Enable push notifications"}
                </button>
              )}
            </div>
            </div>
            <div className="settings-section">
              <div className="settings-section-title">View</div>
            <div className="form-field">
              <label>Default view <span className="theme-hint">(when opening app)</span></label>
              <div className="color-scheme-row">
                {[
                  { id: "home", label: "Home" },
                  { id: "timeline", label: "Timeline" },
                  { id: "cards", label: "Cards" },
                ].map(opt => (
                  <button key={opt.id} type="button" className={`scheme-btn ${(defaultView || "home") === opt.id ? "active" : ""}`} onClick={() => handleDefaultViewChange(opt.id)}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="form-field">
              <label>Appearance</label>
              <div className="color-scheme-row">
                {(["dark", "light", "system"]).map(cs => (
                  <button key={cs} type="button" className={`scheme-btn ${colorScheme === cs ? "active" : ""}`} onClick={() => handleColorSchemeChange(cs)}>
                    {cs === "dark" ? "🌙 Dark" : cs === "light" ? "☀️ Light" : "💻 System"}
                  </button>
                ))}
              </div>
            </div>
            <div className="form-field">
              <label>Profile pulse color <span className="theme-hint">(when you're online)</span></label>
              <div className="pulse-color-row">
                {["#a78bfa","#60a5fa","#34d399","#f472b6","#fb923c"].map(hex => (
                  <button key={hex} type="button" className={`pulse-color-swatch ${pulseColor === hex ? "active" : ""}`} style={{ background: hex }} onClick={() => { setPulseColor(hex); saveUserTheme(null, null, null, null, hex); }} title={hex} aria-label={`Pulse color ${hex}`} aria-pressed={pulseColor === hex} />
                ))}
                <input type="color" value={pulseColor} onChange={e => { const v = e.target.value; setPulseColor(v); saveUserTheme(null, null, null, null, v); }} className="pulse-color-input" title="Custom" aria-label="Custom pulse color" />
              </div>
            </div>
            </div>
            <div className="settings-section">
              <div className="settings-section-title">Theme</div>
            <div className="form-field">
              <label>Your theme <span className="theme-hint">(only you see this)</span></label>
              <div className="theme-row">
                {Object.keys(THEMES).map(tk => (
                  <div key={tk} className="theme-option">
                    <button className={`theme-swatch ${theme === tk ? "active" : ""}`} onClick={() => handleThemeChange(tk)} style={{ background: THEMES[tk].accent }} title={tk} />
                    <span className="theme-name">{tk}</span>
                  </div>
                ))}
                <div className="theme-option">
                  <button className={`theme-swatch theme-swatch-custom ${theme === "custom" ? "active" : ""}`} onClick={() => handleThemeChange("custom")} style={{ background: customTheme.accent }} title="Custom">
                    <span className="theme-custom-icon">✦</span>
                  </button>
                  <span className="theme-name">custom</span>
                </div>
              </div>
              {theme === "custom" && (
                <div className="custom-theme-picker">
                  {Object.entries(CUSTOM_COLOR_LABELS).map(([key, label]) => (
                    <div key={key} className="custom-color-row">
                      <label className="custom-color-label">{label}</label>
                      <input type="color" value={customTheme[key] || CUSTOM_THEME_DEFAULTS[key]} onChange={e => handleCustomColorChange(key, e.target.value)} className="custom-color-input" />
                      <span className="custom-color-hex">{customTheme[key] || CUSTOM_THEME_DEFAULTS[key]}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            </div>
            <div className="settings-section">
              <div className="settings-section-title">Share & data</div>
            <div className="form-field">
              <label>Invite partner</label>
              <button type="button" className="invite-btn" onClick={() => setShowInvite(!showInvite)}>Invite your partner</button>
              {showInvite && (
                <div className="invite-panel">
                  <p>Share this app link with your partner so they can sign in and see your shared space:</p>
                  <div className="invite-copy-row">
                    <input readOnly value={typeof window !== "undefined" ? window.location.origin : ""} className="invite-input" />
                    <button type="button" className="btn-save" onClick={async () => { try { await navigator.clipboard?.writeText(window.location.origin); haptic(); flashSave(); } catch (e) { flashError("Could not copy"); } }}>Copy</button>
                  </div>
                  {navigator.share && (
                    <button type="button" className="invite-share-btn" onClick={async () => { try { await navigator.share({ title: "Our Story", text: "Join our shared story", url: window.location.origin }); haptic(); flashSave(); } catch (e) { if (e.name !== "AbortError") flashError("Could not share"); } }}>Share</button>
                  )}
                  <p className="invite-hint">They need to create an account or sign in with the same Firebase project.</p>
                </div>
              )}
            </div>
            <div className="form-field">
              <label>Custom categories</label>
              <div className="custom-cats-list">
                {customCategories.map(cc => (
                  <div key={cc.id} className="custom-cat-row">
                    <span className="custom-cat-preview" style={{ background: cc.color || "#888" }}>{cc.icon || "•"}</span>
                    {editingCustomId === cc.id ? (
                      <input value={editingCustomLabel} onChange={e => setEditingCustomLabel(e.target.value)} onBlur={() => { if (editingCustomLabel.trim()) saveCustomCategories(customCategories.map(c => c.id === cc.id ? { ...c, label: editingCustomLabel.trim() } : c)); setEditingCustomId(null); }} onKeyDown={e => { if (e.key === "Enter") { if (editingCustomLabel.trim()) saveCustomCategories(customCategories.map(c => c.id === cc.id ? { ...c, label: editingCustomLabel.trim() } : c)); setEditingCustomId(null); } }} className="custom-cat-edit" autoFocus />
                    ) : (
                      <span onClick={() => { setEditingCustomId(cc.id); setEditingCustomLabel(cc.label); }} style={{ flex: 1, cursor: "pointer" }}>{cc.label}</span>
                    )}
                    <button type="button" className="micro-btn" onClick={() => saveCustomCategories(customCategories.filter(c => c.id !== cc.id))} aria-label={`Remove ${cc.label}`}>Remove</button>
                  </div>
                ))}
                <button type="button" className="add-cat-btn" onClick={() => { const id = "custom_" + Date.now(); saveCustomCategories([...customCategories, { id, label: "New category", icon: "•", color: "#E8A87C", desc: "" }]); }} aria-label="Add custom category">+ Add category</button>
              </div>
            </div>
            <div className="form-field" ref={spotifyFieldRef}>
              <label>Shared Spotify playlist</label>
              <input type="url" placeholder="https://open.spotify.com/playlist/..." value={spotifyPlaylistUrl} onChange={e => setSpotifyPlaylistUrl(e.target.value)} onBlur={() => saveSettings(names, startDate, countdowns, true, avatars, customCategories, reminders, spotifyPlaylistUrl)} />
              <p className="invite-hint">Paste a Spotify playlist link — it will appear on your home screen.</p>
            </div>
            </div>
            <div className="settings-section">
              <div className="settings-section-title">Export</div>
            <div className="settings-btns">
              <button className="export-btn" onClick={handleExportCalendar} title="Download .ics for Google/Apple/Outlook" aria-label="Export to calendar">
                <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                Export to Calendar
              </button>
              <button className="export-btn" onClick={handleExport} aria-label="Export all data">
                <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>
                Export All
              </button>
              <button className="save-manual-btn" onClick={handleManualSave} aria-label="Save now">
                <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/></svg>
                Save Now
              </button>
            </div>
            </div>
            <div className="login-info">Signed in as {user.email}</div>
            <button className="btn-signout" onClick={() => signOut(auth)}>Sign out</button>
            <button className="btn-close-settings" onClick={() => setShowSettings(false)}>Close</button>
          </div>
        </div>
      )}

      {/* Milestones */}
      {showMilestones && daysTogether !== null && (
        <div className="milestones-panel">
          <div className="milestones-inner">
            <h4 className="settings-title">Milestones</h4>
            <p className="ms-days-summary">{daysTogether.toLocaleString()} days together</p>
            <div className="ms-list">
              {MILESTONES.map(m => {
                const reached = daysTogether >= m.days;
                return (
                  <div key={m.days} className={`ms-item ${reached ? "reached" : ""}`}>
                    <div className="ms-dot" style={reached ? { background: "var(--accent)" } : {}} />
                    <span className="ms-label">{m.label}</span>
                    {reached ? <span className="ms-check">✓</span> : <span className="ms-away">{m.days - daysTogether}d away</span>}
                  </div>
                );
              })}
            </div>
            <button className="btn-close-settings" onClick={() => setShowMilestones(false)}>Close</button>
          </div>
        </div>
      )}

      {/* Countdowns Panel */}
      {showCountdowns && (
        <div className="countdowns-panel">
          <div className="countdowns-inner">
            <div className="cd-header">
              <h4 className="settings-title">Countdowns</h4>
              <div className="cd-header-actions">
                <button type="button" className="love-note-btn love-note-btn-sm" onClick={() => { haptic(); setShowCountdowns(false); setActiveTab("notes"); setViewMode("cards"); setShowForm(true); }}>♡ Love note</button>
                <button className="cd-add-btn" onClick={() => setCountdownForm({ title: "", date: "", icon: "🎉" })} aria-label="Add countdown">+ Add</button>
              </div>
            </div>
            {countdowns.length === 0 && !countdownForm && (
              <div className="cd-empty empty">
                <div className="empty-icon">⏳</div>
                <p>No countdowns yet — add your first event to start the clock</p>
                <button className="empty-action" onClick={() => setCountdownForm({ title: "", date: "", icon: "🎉" })} style={{ background: "var(--accent)" }}>
                  + Add countdown
                </button>
              </div>
            )}
            {countdowns
              .slice()
              .sort((a, b) => new Date(a.date) - new Date(b.date))
              .map(cd => {
                const tr = getTimeRemaining(cd.date);
                return (
                  <div key={cd.id} className={`cd-card ${tr.passed ? "cd-passed" : ""}`}>
                    <div className="cd-card-top">
                      <div className="cd-icon">{cd.icon}</div>
                      <div className="cd-info">
                        <div className="cd-title">{cd.title}</div>
                        <div className="cd-date">{fmtDate(cd.date)}</div>
                      </div>
                      <div className="cd-actions-mini">
                        <button className="action-btn edit" onClick={() => setCountdownForm({ ...cd })} title="Edit" aria-label={`Edit ${cd.title}`}>✎</button>
                        <button className="action-btn del" onClick={() => setConfirmDeleteCountdown(cd.id)} title="Delete" aria-label={`Delete ${cd.title}`}>✕</button>
                      </div>
                    </div>
                    {tr.passed ? (
                      <div className="cd-passed-label">🎊 This day has arrived!</div>
                    ) : (
                      <div className="cd-timer">
                        <div className="cd-unit"><span className="cd-num">{tr.days}</span><span className="cd-label">days</span></div>
                        <div className="cd-sep">:</div>
                        <div className="cd-unit"><span className="cd-num">{String(tr.hours).padStart(2, "0")}</span><span className="cd-label">hrs</span></div>
                        <div className="cd-sep">:</div>
                        <div className="cd-unit"><span className="cd-num">{String(tr.minutes).padStart(2, "0")}</span><span className="cd-label">min</span></div>
                        <div className="cd-sep">:</div>
                        <div className="cd-unit"><span className="cd-num">{String(tr.seconds).padStart(2, "0")}</span><span className="cd-label">sec</span></div>
                      </div>
                    )}
                  </div>
                );
              })}
            <button className="btn-close-settings" onClick={() => setShowCountdowns(false)}>Close</button>
          </div>
        </div>
      )}

      {/* Countdown Form */}
      {countdownForm && (
        <div className="form-overlay" onClick={() => setCountdownForm(null)}>
          <div className="form-card" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <h3>{countdownForm.id ? "Edit" : "New"} Countdown</h3>
            <div className="form-field">
              <label>Event Name</label>
              <input placeholder="e.g. Our Anniversary, Paris Trip..." value={countdownForm.title || ""} onChange={e => setCountdownForm({ ...countdownForm, title: e.target.value })} autoFocus />
            </div>
            <div className="form-field">
              <label>Date</label>
              <input type="date" value={countdownForm.date || ""} onChange={e => setCountdownForm({ ...countdownForm, date: e.target.value })} />
            </div>
            <div className="form-field">
              <label>Icon</label>
              <div className="mood-picker">
                {COUNTDOWN_ICONS.map(ic => (
                  <button key={ic} className={`mood-btn ${countdownForm.icon === ic ? "active" : ""}`} onClick={() => setCountdownForm({ ...countdownForm, icon: ic })}>{ic}</button>
                ))}
              </div>
            </div>
            <div className="form-actions">
              <button className="btn-cancel" onClick={() => setCountdownForm(null)}>Cancel</button>
              <button className="btn-save" onClick={handleSaveCountdown}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Random Memory */}
      {randomMemory && (
        <div className="form-overlay" onClick={() => setRandomMemory(null)}>
          <div className="random-card" onClick={e => e.stopPropagation()}>
            <div className="random-label">✦ A moment from your story</div>
            <div className="card-title" style={{ fontSize: "1.3rem", marginBottom: 8 }}>{randomMemory.mood && <span style={{ marginRight: 6 }}>{randomMemory.mood}</span>}{randomMemory.title}</div>
            {randomMemory.description && <div className="card-desc" style={{ marginBottom: 10 }}>{randomMemory.description}</div>}
            {randomMemory.photos?.length > 0 && (
              <div className="photo-grid media-grid" style={{ marginBottom: 12 }}>
                {randomMemory.photos.map((p, i) => isVideoUrl(p) ? (
                  <video key={i} src={p} className="photo-thumb-lg media-thumb" muted loop playsInline onClick={() => setLightboxImg(p)} />
                ) : (
                  <img key={i} src={p} alt="" className="photo-thumb-lg" onClick={() => setLightboxImg(p)} />
                ))}
              </div>
            )}
            <div className="card-meta" style={{ marginBottom: 14 }}>
              {randomMemory.date && <span className="tag">{fmtDate(randomMemory.date)}</span>}
              <span className="tag">{getCategory(randomMemory.category).label}</span>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn-cancel" style={{ flex: 1 }} onClick={() => setRandomMemory(null)}>Close</button>
              <button className="btn-save" style={{ flex: 1 }} onClick={() => { setRandomMemory(null); pickRandom(); }}>Another ✦</button>
            </div>
          </div>
        </div>
      )}

      {/* Home / Welcome Screen - hidden when Settings/Countdowns/Milestones open */}
      {!showSettings && !showCountdowns && !showMilestones && (viewMode === "home" ? (
        <div className="home-welcome">
          {/* Stats row — two equal cards */}
          {daysTogether !== null && daysTogether >= 0 && (
            <div className="stats-row">
              <div className="stat-card-sm" onClick={() => setShowMilestones(true)} style={{ cursor: "pointer" }}>
                <span className="stat-card-accent stat-card-heart">♥</span>
                <span className="stat-card-value">{daysTogether.toLocaleString()}</span>
                <span className="stat-card-label">days together</span>
              </div>
              <div className="stat-card-sm" onClick={() => nextMilestone ? setShowMilestones(true) : setShowSettings(true)} style={{ cursor: "pointer" }}>
                <span className="stat-card-accent stat-card-sparkle">✨</span>
                <span className="stat-card-value">{nextMilestone ? (nextMilestone.days - daysTogether).toLocaleString() : "—"}</span>
                <span className="stat-card-label">{nextMilestone ? `days until ${nextMilestone.label}` : "Set anniversary"}</span>
              </div>
            </div>
          )}

          {/* Greeting card — centered, timestamp in footer */}
          <div className="home-hero">
            <div className="home-hero-content">
              <input type="file" ref={avatarInputP1Ref} accept="image/*" style={{ display: "none" }} onChange={e => handleAvatarUpload(e, "p1")} />
              <input type="file" ref={avatarInputP2Ref} accept="image/*" style={{ display: "none" }} onChange={e => handleAvatarUpload(e, "p2")} />
              <div className="home-avatars-row">
                {(() => {
                  const ONLINE_THRESHOLD = 60000;
                  const p1Uid = avatarOwners.p1;
                  const p2Uid = avatarOwners.p2;
                  const p1Online = p1Uid && presence[p1Uid] && (Date.now() - (presence[p1Uid].lastSeen || 0)) < ONLINE_THRESHOLD;
                  const p2Online = p2Uid && presence[p2Uid] && (Date.now() - (presence[p2Uid].lastSeen || 0)) < ONLINE_THRESHOLD;
                  const p1Color = (p1Online && presence[p1Uid]?.color) || "#a78bfa";
                  const p2Color = (p2Online && presence[p2Uid]?.color) || "#a78bfa";
                  return (
                    <>
                      <button type="button" className={`home-avatar-btn ${p1Online ? "home-avatar-pulse" : ""}`} onClick={() => { haptic(); avatarInputP1Ref.current?.click(); }} disabled={uploading} style={p1Online ? { ["--pulse-color"]: p1Color } : {}}>{avatars.p1 ? <img src={avatars.p1} alt="" /> : <span>+</span>}</button>
                      <button type="button" className="home-avatars-heart" onClick={() => { haptic(); setShowEmojiPicker(true); }} title="Change emoji (shared for both)" aria-label="Change shared emoji">{coupleEmoji}</button>
                      <button type="button" className={`home-avatar-btn ${p2Online ? "home-avatar-pulse" : ""}`} onClick={() => { haptic(); avatarInputP2Ref.current?.click(); }} disabled={uploading} style={p2Online ? { ["--pulse-color"]: p2Color } : {}}>{avatars.p2 ? <img src={avatars.p2} alt="" /> : <span>+</span>}</button>
                    </>
                  );
                })()}
              </div>
              <h2 className="home-title">
                {names.p1 || names.p2 ? (() => {
                  const h = new Date(now).getHours();
                  const timeGreeting = h >= 5 && h < 12 ? "Good morning" : h >= 12 && h < 18 ? "Good afternoon" : "Good evening";
                  return `${timeGreeting}, ${[names.p1, names.p2].filter(Boolean).join(" & ")}`;
                })() : "Welcome back"}
              </h2>
              <span className="home-hero-heart">♥</span>
              {nextMilestone && daysTogether !== null && (
                <p className="home-days">{nextMilestone.days - daysTogether} days until {nextMilestone.label}</p>
              )}
              {(() => {
                const planCount = Object.values(entries).filter(e => e.category === "plans").length;
                const showPlanReminder = reminders.planDate && planCount < 3;
                if (!showPlanReminder) return null;
                return (
                  <button type="button" className="reminder-pill" onClick={() => { haptic(); setViewMode("cards"); setActiveTab("plans"); setShowForm(true); }}>✨ Plan a date</button>
                );
              })()}
            </div>
            <div className="home-hero-footer">
              {new Date(now).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · {new Date(now).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
            </div>
          </div>

          {/* Memories section — shuffle once on entry, scrollable, click opens event */}
          {(() => {
            const allPhotosWithEntry = Object.values(entries)
              .filter(e => e.photos?.length)
              .flatMap(e => (e.photos || []).map(url => ({ url, entry: e })));
            if (viewMode === "home") {
              if (prevViewModeRef.current !== "home" && allPhotosWithEntry.length > 0) {
                memoriesShuffledRef.current = [...allPhotosWithEntry].sort(() => Math.random() - 0.5);
              }
              prevViewModeRef.current = "home";
            } else {
              prevViewModeRef.current = viewMode;
            }
            const shuffled = memoriesShuffledRef.current || allPhotosWithEntry;
            return (
              <div className="memories-section">
                <h3 className="memories-header">Our Memories</h3>
                <div className="memories-strip" onClick={() => { if (shuffled.length > 0) { haptic(); setViewMode("timeline"); } }}>
                  {shuffled.length > 0 ? shuffled.map((item, i) => (
                    <div key={`${item.entry.id}-${i}`} className="memories-thumb" onClick={(ev) => { ev.stopPropagation(); haptic(); setDetailEntry(item.entry); }}>
                      {isVideoUrl(item.url) ? (
                        <video src={item.url} muted loop playsInline className="memories-thumb-media" />
                      ) : (
                        <img src={item.url} alt="" className="memories-thumb-media" />
                      )}
                    </div>
                  )) : (
                    <div className="memories-empty">Add memories to see them here</div>
                  )}
                </div>
              </div>
            );
          })()}

          {viewMode === "home" && (
            <div className="spotify-section">
              <h3 className="memories-header">Our playlist</h3>
              {getSpotifyPlaylistId(spotifyPlaylistUrl) ? (
                <div className="spotify-embed-wrap">
                  <iframe
                    src={`https://open.spotify.com/embed/playlist/${getSpotifyPlaylistId(spotifyPlaylistUrl)}?theme=${isLight ? 1 : 0}&utm_source=generator`}
                    width="100%"
                    height="352"
                    frameBorder="0"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    allowFullScreen
                    title="Our playlist"
                  />
                </div>
              ) : (
                <button type="button" className="spotify-add-btn" onClick={() => { haptic(); setScrollToSpotify(true); setShowSettings(true); }}>
                  <span className="spotify-add-icon">♪</span>
                  <span>Add shared Spotify playlist in Settings</span>
                  <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>
                </button>
              )}
            </div>
          )}

          {(() => {
            const upcomingCountdowns = countdowns.filter(c => !getTimeRemaining(c.date).passed);
            const nextCd = [...upcomingCountdowns].sort((a,b) => new Date(a.date) - new Date(b.date))[0];
            const tr = nextCd && getTimeRemaining(nextCd.date);
            const showCountdown = nextCd && tr && !tr.passed;
            const showMilestone = nextMilestone && daysTogether !== null && !showCountdown;
            if (!showCountdown && !showMilestone) return null;
            return (
              <div className="home-next">
                {showCountdown ? (
                  <div className="home-next-card" onClick={() => { haptic(); setShowCountdowns(true); }}>
                    <span className="home-next-icon">{nextCd.icon}</span>
                    <div>
                      <div className="home-next-title">{nextCd.title}</div>
                      <div className="home-next-sub">{tr.days}d · {fmtDate(nextCd.date)}</div>
                    </div>
                  </div>
                ) : showMilestone ? (
                  <div className="home-next-card" onClick={() => { haptic(); setShowMilestones(true); }}>
                    <span className="home-next-icon">🎯</span>
                    <div>
                      <div className="home-next-title">Next: {nextMilestone.label}</div>
                      <div className="home-next-sub">{daysTogether.toLocaleString()} days · {nextMilestone.days - daysTogether} to go</div>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })()}

          {currentFeatured && (
            <div className="home-featured home-featured-swipeable" onClick={() => setDetailEntry(currentFeatured)} onTouchStart={e => featuredTouchStart.current = e.touches[0].clientX} onTouchEnd={e => { const dx = (e.changedTouches?.[0]?.clientX ?? 0) - (featuredTouchStart.current ?? 0); if (dx > 100 && featuredIndex > 0) { setFeaturedIndex(f => f - 1); haptic(); } else if (dx < -100 && featuredIndex < featuredMemories.length - 1) { setFeaturedIndex(f => f + 1); haptic(); } }}>
              <div className="home-featured-label">✦ A moment from your story {featuredMemories.length > 1 && <span className="featured-dots">{featuredMemories.map((_, i) => <span key={i} className={i === featuredIndex ? "active" : ""} />)}</span>}</div>
              <div className="home-featured-content">
                <div className="home-featured-title">{currentFeatured.mood && <span>{currentFeatured.mood} </span>}{currentFeatured.title}</div>
                <div className="home-featured-desc">{currentFeatured.description || "\u00A0"}</div>
              </div>
              <div className="home-featured-meta">
                {currentFeatured.date && <span className="tag">{fmtDate(currentFeatured.date)}</span>}
                <span className="tag">{getCategory(currentFeatured.category).label}</span>
              </div>
              {featuredMemories.length > 1 && (
                <div className="featured-swipe-hint">
                  <button type="button" className="featured-nav" onClick={e => { e.stopPropagation(); if (featuredIndex > 0) { setFeaturedIndex(f => f - 1); haptic(); } }} disabled={featuredIndex === 0}>‹</button>
                  <button type="button" className="featured-nav" onClick={e => { e.stopPropagation(); if (featuredIndex < featuredMemories.length - 1) { setFeaturedIndex(f => f + 1); haptic(); } }} disabled={featuredIndex === featuredMemories.length - 1}>›</button>
                </div>
              )}
            </div>
          )}

          <div className="home-shortcuts">
            <button className="home-shortcut home-shortcut-love" onClick={() => { haptic(); setViewMode("cards"); setActiveTab("notes"); setShowForm(true); }}>
              <span className="home-shortcut-icon">♡</span>
              <span>Write love note</span>
            </button>
            <button className="home-shortcut" onClick={() => { haptic(); setViewMode("cards"); setActiveTab("memories"); setShowForm(true); }}>
              <span className="home-shortcut-icon">+</span>
              <span>Add memory</span>
            </button>
            <button className="home-shortcut" onClick={() => { haptic(); pickRandom(); }}>
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M18 4l3 3-3 3"/><path d="M2 12h6l4.5-8H21"/><path d="M18 14l3 3-3 3"/><path d="M2 12h6l4.5 8H21"/></svg>
              <span>Random</span>
            </button>
            <button className="home-shortcut" onClick={() => { haptic(); setViewMode("timeline"); }}>
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M12 2v20"/><circle cx="12" cy="6" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="18" r="2"/><path d="M14 6h6M4 12h6M14 18h6"/></svg>
              <span>Timeline</span>
            </button>
            <button className="home-shortcut" onClick={() => { haptic(); setShowCountdowns(true); }}>
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/></svg>
              <span>Countdowns</span>
            </button>
            <button className="home-shortcut" onClick={() => { haptic(); setShowSettings(true); }}>
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 1v4m0 14v4M4.22 4.22l2.83 2.83m9.9 9.9 2.83 2.83M1 12h4m14 0h4M4.22 19.78l2.83-2.83m9.9-9.9 2.83-2.83"/></svg>
              <span>Settings</span>
            </button>
          </div>

          <div className="home-categories">
            {ALL_CATEGORIES.map(c => (
              <div key={c.id} className="home-cat-card" onClick={() => { haptic(); setActiveTab(c.id); setViewMode("cards"); }} style={{ borderColor: `${c.color}40` }}>
                <span className="home-cat-icon" style={{ color: c.color }}>{c.icon}</span>
                <span className="home-cat-label">{c.label}</span>
                <span className="home-cat-count">{counts[c.id] || 0}</span>
              </div>
            ))}
          </div>
        </div>
      ) : viewMode === "browse" ? (
        <div className="browse-screen">
          <div className="browse-header">
            <h2 className="browse-title">Browse</h2>
            <p className="browse-sub">Pick a category to view or add to</p>
          </div>
          <div className="browse-grid">
            {ALL_CATEGORIES.map(c => {
              const catEntries = Object.values(entries).filter(e => e.category === c.id).sort((a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date));
              const previewPhotos = catEntries.flatMap(e => (e.photos || []).slice(0, 2)).slice(0, 4);
              return (
                <div key={c.id} className="browse-card" onClick={() => { haptic(); setActiveTab(c.id); setViewMode("cards"); setDetailEntry(null); }}>
                  <div className="browse-card-preview" style={{ borderColor: `${c.color}50` }}>
                    {previewPhotos.length > 0 ? (
                      <div className="browse-card-photos">
                        {previewPhotos.slice(0, 4).map((url, i) => (
                          <div key={i} className="browse-preview-thumb">
                            {isVideoUrl(url) ? (
                              <video src={url} muted loop playsInline className="browse-preview-media" />
                            ) : (
                              <img src={url} alt="" className="browse-preview-media" />
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="browse-card-placeholder" style={{ color: c.color }}>
                        <span className="browse-card-icon">{c.icon}</span>
                      </div>
                    )}
                  </div>
                  <div className="browse-card-info">
                    <span className="browse-card-label" style={{ color: c.color }}>{c.icon} {c.label}</span>
                    <span className="browse-card-count">{counts[c.id] || 0} items</span>
                  </div>
                  <button type="button" className="browse-add-btn" onClick={e => { e.stopPropagation(); haptic(); setActiveTab(c.id); setViewMode("cards"); setShowForm(true); }} style={{ background: c.color }} title={`Add to ${c.label}`}>
                    +
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
      {/* Stats - hidden in cards view; tabs show counts */}
      {viewMode !== "cards" && <div className="stats">
        {CATEGORIES.slice(0, 4).map(c => (
          <div className="stat-card" key={c.id} onClick={() => { setActiveTab(c.id); setViewMode("cards"); }} style={{ cursor: "pointer" }}>
            <div className="stat-num" style={{ color: c.color }}>{counts[c.id] || 0}</div>
            <div className="stat-label">{c.label}</div>
          </div>
        ))}
      </div>}

      {/* Goal Progress Summary - compact when in cards view */}
      {totalGoals > 0 && (viewMode !== "cards" || activeTab === "goals" || activeTab === "bucket") && (
        <div className="progress-summary">
          <div className="progress-text">{completedGoals}/{totalGoals} goals & bucket list items completed</div>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${(completedGoals / totalGoals) * 100}%` }} /></div>
        </div>
      )}

      {/* Timeline View */}
      {viewMode === "timeline" ? (
        <div className="content">
          <div className="section-head">
            <div className="left"><h2>Timeline</h2><p>All your moments in order</p></div>
            <div className="section-head-actions">
              <button className="love-note-btn" onClick={() => { haptic(); setActiveTab("notes"); setShowForm(true); }}>♡ Love note</button>
              <button className="add-btn" onClick={() => { setViewMode("cards"); setShowForm(true); }}>+</button>
            </div>
          </div>
          <div className="filter-bar" style={{ marginBottom: 16 }}>
            <div className="inline-search">
              <svg className="inline-search-icon" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
              <input className="inline-search-input" placeholder="Filter timeline..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
              {searchQuery && <button className="inline-search-clear" onClick={() => setSearchQuery("")}>✕</button>}
            </div>
          </div>
          {allFiltered.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">{searchQuery ? "🔍" : "📅"}</div>
              <p>{searchQuery ? "No results found — try different search" : "Nothing on the timeline yet — add memories to see your story unfold"}</p>
              {!searchQuery && (
                <button className="empty-action" onClick={() => { setViewMode("cards"); setShowForm(true); }} style={{ background: "var(--accent)" }}>+ Add memory</button>
              )}
            </div>
          ) : (
            <div className="timeline">
              {allFiltered.map((entry, i) => {
                const cat = getCategory(entry.category);
                return (
                  <div className="tl-item" key={entry.id} style={{ animationDelay: `${i * 0.05}s` }}>
                    <div className="tl-line">
                      <div className="tl-dot" style={{ background: cat.color }} />
                      {i < allFiltered.length - 1 && <div className="tl-connector" />}
                    </div>
                    <div className="tl-card" onClick={() => setExpandedCard(expandedCard === entry.id ? null : entry.id)}>
                      <div className="tl-top-row">
                        <div className="tl-date">{fmtDate(entry.date) || fmtDate(entry.createdAt)}</div>
                        <div className="tl-cat" style={{ color: cat.color }}>{cat.icon} {cat.label}</div>
                      </div>
                      <div className="card-title">{entry.mood && <span style={{ marginRight: 6 }}>{entry.mood}</span>}{entry.title}</div>
                      {expandedCard === entry.id && (
                        <div className="tl-expanded">
                          {entry.description && <div className="card-desc">{entry.description}</div>}
                          {entry.photos?.length > 0 && (
                            <div className="photo-grid-sm media-grid">{entry.photos.map((p, pi) => isVideoUrl(p) ? (
                              <video key={pi} src={p} className="photo-thumb media-thumb" muted loop playsInline onClick={e => { e.stopPropagation(); setLightboxImg(p); }} />
                            ) : (
                              <img key={pi} src={p} alt="" className="photo-thumb" onClick={e => { e.stopPropagation(); setLightboxImg(p); }} />
                            ))}</div>
                          )}
                          <div className="tl-actions">
                            <button className="micro-btn" onClick={e => { e.stopPropagation(); handleEdit(entry); }}>Edit</button>
                            <button className="micro-btn red" onClick={e => { e.stopPropagation(); setConfirmDelete(entry.id); }}>Delete</button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Tabs */}
          <div className="tabs-wrapper">
            <div className="tabs tabs-categories">
              <button className={`tab ${activeTab === "all" ? "active" : ""}`} onClick={() => { setViewMode("cards"); setActiveTab("all"); }} style={activeTab === "all" ? { borderColor: "var(--accent)", background: "color-mix(in srgb, var(--accent) 15%, transparent)" } : {}}>
                <span className="icon">◎</span>
                <span className="tab-label">All</span>
                {(counts.countsAll || 0) > 0 && <span className="count">{counts.countsAll}</span>}
              </button>
              {ALL_CATEGORIES.map(c => (
                <button key={c.id} className={`tab ${activeTab === c.id ? "active" : ""} tab-notes-badge`} onClick={() => { setViewMode("cards"); setActiveTab(c.id); }} style={activeTab === c.id ? { borderColor: c.color, background: `${c.color}11` } : {}}>
                <span className="icon">{c.icon}</span>
                <span className="tab-label">{c.label}</span>
                {(counts[c.id] || 0) > 0 && <span className="count">{counts[c.id]}</span>}
                {c.id === "notes" && unreadLoveNotes > 0 && <span className="unread-badge" title="Unread love notes">{unreadLoveNotes}</span>}
              </button>
            ))}
            </div>
            <button className={`tab tab-timeline ${viewMode === "timeline" ? "active" : ""}`} onClick={() => setViewMode(viewMode === "timeline" ? "cards" : "timeline")} title="Timeline" style={viewMode === "timeline" ? { borderColor: "var(--accent)", background: "color-mix(in srgb, var(--accent) 15%, transparent)" } : {}}>
              <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M12 2v20"/><circle cx="12" cy="6" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="18" r="2"/><path d="M14 6h6M4 12h6M14 18h6"/></svg>
              <span className="tab-label">Timeline</span>
            </button>
          </div>

          {/* Content */}
          <div className="content">
            <div className="section-head">
              <div className="left">
                <h2 style={{ color: currentCat.color }}>{currentCat.icon} {currentCat.label}</h2>
                <p>{activeTab === "all" ? "Search across all entries" : currentCat.desc}</p>
              </div>
              <div className="section-head-actions">
                <button className="love-note-btn" onClick={() => { haptic(); setActiveTab("notes"); setShowForm(true); }}>♡ Love note</button>
                {activeTab !== "all" && <button className="add-btn" style={{ background: currentCat.color }} onClick={() => setShowForm(true)}>+</button>}
              </div>
            </div>

            {/* Sort, Filter & Search */}
            {(activeTab === "all" && Object.keys(entries).length > 0) || Object.values(entries).some(e => e.category === activeTab) ? (
              <div className="filter-bar">
                <div className="inline-search">
                  <svg className="inline-search-icon" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
                  <input className="inline-search-input" placeholder={activeTab === "all" ? "Search everything..." : "Filter..."} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                  {searchQuery && <button className="inline-search-clear" onClick={() => setSearchQuery("")}>✕</button>}
                </div>
                <select className="filter-select" value={sortBy} onChange={e => setSortBy(e.target.value)}>
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                  <option value="alpha">A → Z</option>
                  <option value="date">By Date</option>
                  <option value="category">By Category</option>
                </select>
                <select className="filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                  <option value="all">All</option>
                  <option value="active">Active</option>
                  <option value="done">Completed</option>
                </select>
              </div>
            ) : null}

            {filtered.length === 0 ? (
              <div className="empty">
                <div className="empty-icon">{searchQuery ? "🔍" : (EMPTY_CONFIG[activeTab]?.icon ?? currentCat.icon)}</div>
                <p>{searchQuery ? "No results found — try different search" : (EMPTY_CONFIG[activeTab]?.msg ?? (activeTab === "all" ? "Search across all your memories, plans, and notes" : "Nothing here yet"))}</p>
                {!searchQuery && activeTab !== "all" && (
                  <button className="empty-action" onClick={() => setShowForm(true)} style={{ background: currentCat.color }}>
                    + {EMPTY_CONFIG[activeTab]?.action || "Add"}
                  </button>
                )}
              </div>
            ) : (
              <div className="cards">
                {filtered.map((entry, i) => {
                  const entryCat = getCategory(entry.category);
                  return (
                  <div key={entry.id} className={`card card-animate ${entry.completed ? "completed" : ""} ${entry.pinned ? "pinned" : ""}`} style={{ animationDelay: `${i * 0.04}s`, cursor: "pointer" }} onClick={() => { if (longPressJustFired.current) { longPressJustFired.current = false; return; } setDetailEntry(entry); }} onTouchStart={() => { longPressTimer.current = setTimeout(() => { haptic(); longPressJustFired.current = true; setLongPressMenu(entry); }, 500); }} onTouchEnd={() => clearTimeout(longPressTimer.current)} onTouchCancel={() => clearTimeout(longPressTimer.current)}>
                    <div className="card-accent" style={{ background: entryCat.color }} />
                    {entry.pinned && <div className="pin-badge">📌</div>}
                    <div className="card-top">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="card-title">{entry.mood && <span style={{ marginRight: 6 }}>{entry.mood}</span>}{entry.title}</div>
                        {entry.description && <div className="card-desc">{entry.description}</div>}
                        {entry.photos?.length > 0 && (
                          <div className="photo-hint">
                            <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
                            {entry.photos.length} photo{entry.photos.length > 1 ? "s" : ""} / video{entry.photos.length > 1 ? "s" : ""}
                          </div>
                        )}
                        {(entry.category === "goals" || entry.category === "bucket") && !entry.completed && (
                          <div className="entry-progress" onClick={e => e.stopPropagation()}>
                            <div className="entry-progress-track">
                              <div className="entry-progress-fill" style={{ width: `${entry.progress || 0}%`, background: entryCat.color }} />
                            </div>
                            <input type="range" min="0" max="100" value={entry.progress || 0} onChange={e => updateProgress(entry.id, parseInt(e.target.value))} className="progress-slider" />
                            <span className="progress-pct">{entry.progress || 0}%</span>
                          </div>
                        )}
                        <div className="card-meta">
                          {activeTab === "all" && <span className="tag" style={{ background: `${entryCat.color}22`, color: entryCat.color }}>{entryCat.icon} {entryCat.label}</span>}
                          {entry.date && <span className="tag">{fmtDate(entry.date)}</span>}
                          {entry.status && entry.status !== "none" && (
                            <span className="tag" style={{
                              background: entry.status === "done" ? "rgba(193,205,151,0.12)" : entry.status === "in-progress" ? "rgba(133,184,203,0.12)" : `${entryCat.color}0d`,
                              color: entry.status === "done" ? "#C1CD97" : entry.status === "in-progress" ? "#85B8CB" : "var(--text-dim)"
                            }}>
                              {entry.status === "in-progress" ? "In Progress" : entry.status === "done" ? "Done" : entry.status === "planned" ? "Planned" : entry.status}
                            </span>
                          )}
                          {entry.completed && <span className="tag" style={{ background: "rgba(193,205,151,0.12)", color: "#C1CD97" }}>Completed ✓</span>}
                        </div>
                      </div>
                      <div className="card-actions" onClick={e => e.stopPropagation()}>
                        <button className="action-btn pin" onClick={() => togglePin(entry.id)} title="Pin">{entry.pinned ? "📌" : "📍"}</button>
                        <button className="action-btn edit" onClick={() => handleEdit(entry)} title="Edit">✎</button>
                        <button className="action-btn done" onClick={() => toggleComplete(entry.id)} title={entry.completed ? "Undo" : "Complete"}>{entry.completed ? "↩" : "✓"}</button>
                        <button className="action-btn del" onClick={() => setConfirmDelete(entry.id)} title="Delete">✕</button>
                      </div>
                    </div>
                  </div>
                );})}
              </div>
            )}
          </div>
        </>
      )}
    </>
  ))}

      {/* Entry Detail View */}
      {detailEntry && (() => {
        const de = entries[detailEntry.id] ?? detailEntry;
        const cat = getCategory(de.category);
        return (
        <div className="form-overlay" onClick={() => setDetailEntry(null)}>
          <div className="detail-card" onClick={e => e.stopPropagation()}>
            <button className="detail-close" onClick={() => setDetailEntry(null)} title="Close (Esc)" aria-label="Close">✕</button>
            {(() => {
              return (
                <>
                  <div className="detail-cat" style={{ color: cat?.color }}>{cat?.icon} {cat?.label}</div>
                  <h2 className="detail-title">{de.mood && <span style={{ marginRight: 8 }}>{de.mood}</span>}{de.title}</h2>
                  {de.description && <p className="detail-desc">{de.description}</p>}
                  {de.photos?.length > 0 && (
                    <div className="detail-photos">
                      {de.photos.map((p, pi) => isVideoUrl(p) ? (
                        <video key={pi} src={p} className="detail-photo detail-video" controls playsInline loop onClick={e => e.stopPropagation()} />
                      ) : (
                        <img key={pi} src={p} alt="" className="detail-photo" onClick={() => setLightboxImg(p)} />
                      ))}
                    </div>
                  )}
                  {(de.location || de.weather) && (
                    <div className="detail-context">
                      {de.weather && <span className="context-tag">☀️ {de.weather}</span>}
                      {de.location && <span className="context-tag">📍 {de.location}</span>}
                    </div>
                  )}
                  {de.voiceNotes?.length > 0 && (
                    <div className="detail-voice-notes">
                      {de.voiceNotes.map((url, i) => (
                        <audio key={i} src={url} controls className="detail-audio" />
                      ))}
                    </div>
                  )}
                  <div className="detail-meta">
                    {de.date && <span className="tag">{fmtDate(de.date)}</span>}
                    {de.status && de.status !== "none" && (
                      <span className="tag" style={{
                        background: de.status === "done" ? "rgba(193,205,151,0.12)" : de.status === "in-progress" ? "rgba(133,184,203,0.12)" : "color-mix(in srgb,var(--accent) 7%,transparent)",
                        color: de.status === "done" ? "#C1CD97" : de.status === "in-progress" ? "#85B8CB" : "var(--text-dim)"
                      }}>
                        {de.status === "in-progress" ? "In Progress" : de.status === "done" ? "Done" : de.status === "planned" ? "Planned" : de.status}
                      </span>
                    )}
                    {de.completed && <span className="tag" style={{ background: "rgba(193,205,151,0.12)", color: "#C1CD97" }}>Completed ✓</span>}
                  </div>
                  {(de.category === "goals" || de.category === "bucket") && !de.completed && (de.progress || 0) > 0 && (
                    <div className="detail-progress">
                      <div className="entry-progress-track" style={{ flex: 1 }}>
                        <div className="entry-progress-fill" style={{ width: `${de.progress}%`, background: cat?.color }} />
                      </div>
                      <span className="progress-pct">{de.progress}%</span>
                    </div>
                  )}
                  {de.createdAt && <div className="detail-created">Added {fmtDate(de.createdAt)}</div>}
                  <div className="detail-reactions">
                    {REACTION_EMOJIS.map(emoji => (
                      <button key={emoji} type="button" className={`reaction-btn ${(de.reactions || {})[user.uid] === emoji ? "active" : ""}`} onClick={e => { e.stopPropagation(); toggleReaction(de.id, emoji); }}>{emoji}</button>
                    ))}
                    {Object.values(de.reactions || {}).filter(Boolean).length > 0 && (
                      <span className="reaction-summary">{Object.values(de.reactions || {}).filter(Boolean).join(" ")}</span>
                    )}
                  </div>
                  <div className="detail-actions">
                    <button className="micro-btn" onClick={() => { handleEdit(de); setDetailEntry(null); }}>✎ Edit</button>
                    <button className="micro-btn" onClick={() => { toggleComplete(de.id); setDetailEntry({ ...de, completed: !de.completed }); }}>{de.completed ? "↩ Undo" : "✓ Complete"}</button>
                    <button className="micro-btn" onClick={() => { togglePin(de.id); setDetailEntry({ ...de, pinned: !de.pinned }); }}>{de.pinned ? "📌 Unpin" : "📍 Pin"}</button>
                    <button className="micro-btn red" onClick={() => { setConfirmDelete(de.id); setDetailEntry(null); }}>✕ Delete</button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
        );
      })()}

      {/* Confirm Delete */}
      {confirmDelete && (
        <div className="form-overlay" onClick={() => setConfirmDelete(null)}>
          <div className="confirm-card" onClick={e => e.stopPropagation()}>
            <p style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "1.15rem", marginBottom: 16, textAlign: "center" }}>Remove this entry?</p>
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn-cancel" style={{ flex: 1 }} onClick={() => setConfirmDelete(null)}>Keep</button>
              <button className="btn-save" style={{ flex: 1, background: "#e07c7c" }} onClick={() => handleDelete(confirmDelete)}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {longPressMenu && (
        <div className="form-overlay long-press-menu-overlay" onClick={() => setLongPressMenu(null)}>
          <div className="long-press-menu" onClick={e => e.stopPropagation()}>
            <button className="long-press-btn" onClick={() => { handleEdit(longPressMenu); setLongPressMenu(null); }}>✎ Edit</button>
            <button className="long-press-btn" onClick={() => { togglePin(longPressMenu.id); setLongPressMenu(null); }}>{longPressMenu.pinned ? "📍 Unpin" : "📍 Pin"}</button>
            <button className="long-press-btn" onClick={() => { toggleComplete(longPressMenu.id); setLongPressMenu(null); }}>{longPressMenu.completed ? "↩ Undo" : "✓ Complete"}</button>
            <button className="long-press-btn long-press-btn-del" onClick={() => { setConfirmDelete(longPressMenu.id); setLongPressMenu(null); }}>✕ Delete</button>
          </div>
        </div>
      )}

      {confirmDeleteCountdown && (
        <div className="form-overlay" onClick={() => setConfirmDeleteCountdown(null)}>
          <div className="confirm-card" onClick={e => e.stopPropagation()}>
            <p style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "1.15rem", marginBottom: 16, textAlign: "center" }}>Remove this countdown?</p>
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn-cancel" style={{ flex: 1 }} onClick={() => setConfirmDeleteCountdown(null)}>Keep</button>
              <button className="btn-save" style={{ flex: 1, background: "#e07c7c" }} onClick={() => handleDeleteCountdown(confirmDeleteCountdown)}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Form */}
      {showForm && (
        <div className="form-overlay" onClick={e => e.target === e.currentTarget && resetForm()} role="dialog" aria-label="Add or edit">
          <div className="form-card">
            <button type="button" className="back-btn-overlay" onClick={resetForm} aria-label="Back">← Back</button>
            <h3>{editingId ? "Edit" : "Add to"} {currentCat.label}</h3>
            <div className="form-field">
              <label>Title</label>
              <input placeholder={activeTab === "memories" ? "e.g. Our first road trip" : activeTab === "trips" ? "e.g. Paris in Spring" : activeTab === "goals" ? "e.g. Learn to cook together" : activeTab === "notes" ? "e.g. I love you because..." : activeTab === "bucket" ? "e.g. See the Northern Lights" : "e.g. Move in together"} value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} autoFocus />
            </div>
            <div className="form-field">
              <label>{activeTab === "notes" ? "Your note" : "Description"}</label>
              <textarea placeholder={activeTab === "notes" ? "Write from the heart..." : "Tell the story, add details..."} value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} />
            </div>
            <div className="form-field form-field-inline">
              <button type="button" className="micro-btn" onClick={fetchLocationWeather}>📍 Add location & weather</button>
              {(formData.location || formData.weather) && (
                <span className="context-pill">{formData.weather && <span>{formData.weather}</span>}{formData.location && <span>{formData.location}</span>}</span>
              )}
            </div>
            {(activeTab === "trips" || activeTab === "memories") && (
              <div className="form-field">
                <label>Location</label>
                <input placeholder="e.g. Phoenix, AZ or Paris, France" value={formData.location} onChange={e => setFormData({ ...formData, location: e.target.value })} />
              </div>
            )}
            <div className="form-field">
              <label>Voice notes</label>
              <div className="voice-notes-row">
                <button type="button" className="voice-record-btn" onClick={recordingAudio ? stopVoiceRecord : startVoiceRecord} disabled={uploading || !voiceSupported} title={!voiceSupported ? "Voice notes not supported" : undefined}>
                  {recordingAudio ? "⏹ Stop" : "🎤 Record"}
                </button>
                {formData.voiceNotes?.map((url, i) => (
                  <div key={i} className="voice-note-preview">
                    <audio src={url} controls style={{ height: 32, maxWidth: 180 }} />
                    <button type="button" className="voice-remove" onClick={() => removeVoiceNote(i)}>✕</button>
                  </div>
                ))}
              </div>
            </div>
            <div className="form-row">
              <div className="form-field" style={{ flex: 1 }}>
                <label>Date</label>
                <input type="date" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} />
              </div>
              <div className="form-field" style={{ flex: 1 }}>
                <label>Status</label>
                <select value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value })}>
                  <option value="planned">Planned</option>
                  <option value="in-progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </div>
            </div>

            {/* Mood */}
            <div className="form-field">
              <label>Mood / Vibe</label>
              <div className="mood-picker">
                {MOODS.map(m => {
                  const selected = (formData.mood || "").split(" ").filter(Boolean);
                  const isActive = selected.includes(m);
                  const handleMoodClick = () => {
                    if (isActive) {
                      setFormData({ ...formData, mood: selected.filter(x => x !== m).join(" ") });
                    } else if (selected.length < 2) {
                      setFormData({ ...formData, mood: [...selected, m].join(" ") });
                    } else {
                      setFormData({ ...formData, mood: [selected[1], m].join(" ") });
                    }
                  };
                  return <button key={m} type="button" className={`mood-btn ${isActive ? "active" : ""}`} onClick={handleMoodClick}>{m}</button>;
                })}
              </div>
            </div>

            {/* Photos */}
            <div className="form-field">
              <label>Photos &amp; Videos</label>
              <div className="photo-upload-area">
                {formData.photos.length > 0 && (
                  <div className="photo-preview-row">
                    {formData.photos.map((p, i) => (
                      <div key={i} className="photo-preview">
                        {isVideoUrl(p) ? <video src={p} muted playsInline /> : <img src={p} alt="" />}
                        <button className="photo-remove" onClick={() => removePhoto(i)}>✕</button>
                      </div>
                    ))}
                  </div>
                )}
                <button className="upload-btn" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                  {uploading ? (
                    <>Uploading...</>
                  ) : (
                    <>
                      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
                      Add Photos &amp; Videos
                    </>
                  )}
                </button>
                <input ref={fileInputRef} type="file" accept="image/*,video/*" multiple onChange={handlePhotos} style={{ display: "none" }} />
              </div>
            </div>

            {/* Progress for goals */}
            {(activeTab === "goals" || activeTab === "bucket") && (
              <div className="form-field">
                <label>Progress — {formData.progress}%</label>
                <input type="range" min="0" max="100" value={formData.progress} onChange={e => setFormData({ ...formData, progress: parseInt(e.target.value) })} className="progress-slider full" />
              </div>
            )}

            <div className="form-actions">
              <button className="btn-cancel" onClick={resetForm}>Cancel</button>
              <button className="btn-save" style={{ background: currentCat.color }} onClick={handleAdd}>{editingId ? "Update" : "Save"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightboxImg && (
        <div className="lightbox" onClick={() => setLightboxImg(null)}>
          {isVideoUrl(lightboxImg) ? (
            <video src={lightboxImg} controls autoPlay playsInline muted loop onClick={e => e.stopPropagation()} />
          ) : (
            <img src={lightboxImg} alt="" onClick={e => e.stopPropagation()} />
          )}
          <button className="lightbox-close" onClick={() => setLightboxImg(null)}>✕</button>
        </div>
      )}
    </div>
  );
}

/* ──────────── ROOT APP WRAPPER ──────────── */
export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setChecking(false);
    });
    return unsub;
  }, []);

  if (checking) return (
    <div className="app" style={{ background: "#1c1614" }}>
      <style>{globalStyles}{`:root{--bg:#1c1614;--surface:#252019;--surface2:#2f2820;--text:#ebe5dc;--text-dim:#9c9185;--accent:#c17f5a;--border:#3d352d;}`}</style>
      <div className="header" style={{ paddingBottom: 16 }}>
        <div className="skeleton skeleton-bar" style={{ width: 120, height: 24, margin: "0 auto 8px", borderRadius: 8 }} />
        <div className="skeleton skeleton-bar short" style={{ width: 180, height: 14, margin: "0 auto", borderRadius: 6 }} />
      </div>
      <div className="content">
        <div className="skeleton-loading">
          {[1, 2, 3].map(i => (
            <div key={i} className="skeleton-card">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="skeleton skeleton-bar medium" />
                <div className="skeleton skeleton-bar short" />
                <div className="skeleton skeleton-bar" style={{ width: "40%", height: 10, marginTop: 12 }} />
              </div>
              <div className="skeleton skeleton-thumb" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return user ? <OurStory user={user} /> : <LoginScreen />;
}

/* ──────────── STYLES ──────────── */
const globalStyles = `
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=Nunito:wght@300;400;500;600&display=swap');
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
html{min-height:100%;background:var(--bg);-webkit-text-size-adjust:100%;scroll-behavior:smooth;overflow-y:auto;-webkit-overflow-scrolling:touch;}
body{min-height:100%;font-family:'Nunito',sans-serif;background:var(--bg);color:var(--text);overscroll-behavior:none;-webkit-font-smoothing:antialiased;overflow-y:auto;-webkit-overflow-scrolling:touch;}
*,html,body{scrollbar-width:none !important;-ms-overflow-style:none !important;}
*::-webkit-scrollbar,html::-webkit-scrollbar,body::-webkit-scrollbar{display:none !important;width:0 !important;height:0 !important;background:transparent !important;}
#root{min-height:100%;background:var(--bg,#0F0F1A);}
html,body{background:var(--bg,#0F0F1A) !important;}
.app{min-height:100vh;min-height:100dvh;background:var(--bg,#0F0F1A);display:flex;flex-direction:column;padding-bottom:env(safe-area-inset-bottom,0);position:relative;}
.app::before{content:'';position:fixed;inset:0;pointer-events:none;z-index:0;background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 4%,var(--bg,#0F0F1A)) 0%,var(--bg,#0F0F1A) 35%,var(--bg,#0F0F1A) 100%);}

/* Login */
.login-page{min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:var(--bg);padding:20px;}
.login-card{background:var(--surface);border:1px solid var(--border);border-radius:20px;padding:40px 28px 32px;width:100%;max-width:380px;text-align:center;}
.login-heart{font-size:2.2rem;margin-bottom:14px;color:var(--accent);animation:heartbeat 2s ease-in-out infinite;}
.login-title{font-family:'Cormorant Garamond',serif;font-weight:300;font-size:2rem;letter-spacing:0.04em;margin-bottom:6px;}
.login-title span{color:var(--accent);font-style:italic;}
.login-sub{font-size:0.8rem;color:var(--text-dim);margin-bottom:28px;letter-spacing:0.06em;}
.login-field{margin-bottom:14px;}
.login-field input{width:100%;padding:13px 16px;background:var(--bg);border:1px solid var(--border);border-radius:11px;color:var(--text);font-family:'Nunito',sans-serif;font-size:max(0.92rem,16px);outline:none;transition:border-color 0.2s;}
.login-field input:focus{border-color:var(--accent);}
.login-field input::placeholder{color:var(--text-dim);opacity:0.5;}
.login-error{color:#e07c7c;font-size:0.8rem;margin-bottom:12px;text-align:center;}
.login-btn{width:100%;padding:14px;background:var(--accent);color:var(--bg);border:none;border-radius:11px;font-family:'Nunito',sans-serif;font-size:0.95rem;font-weight:600;cursor:pointer;transition:all 0.2s;letter-spacing:0.03em;margin-top:4px;}
.login-btn:hover{filter:brightness(1.1);}
.login-btn:active{transform:scale(0.98);}
.login-btn:disabled{opacity:0.6;cursor:not-allowed;}
.login-info{text-align:center;font-size:0.72rem;color:var(--text-dim);margin:12px 0 4px;letter-spacing:0.03em;}

/* Save Toast */
.save-toast{
  position:fixed;top:max(16px,env(safe-area-inset-top,16px));left:50%;transform:translateX(-50%) translateY(-50px);
  background:var(--surface2);border:1px solid var(--border);color:var(--accent);
  padding:8px 18px;border-radius:100px;font-size:0.78rem;font-weight:600;z-index:300;
  display:flex;align-items:center;gap:6px;opacity:0;transition:all 0.35s cubic-bezier(.4,0,.2,1);
  pointer-events:none;letter-spacing:0.04em;
}
.save-toast.show{opacity:1;transform:translateX(-50%) translateY(0);}
.save-toast-add .toast-icon,.save-toast-goal .toast-icon{animation:toastPop 0.4s ease;}
.save-toast-goal .toast-icon{font-size:1rem;}
.error-toast{position:fixed;top:max(16px,env(safe-area-inset-top));left:50%;transform:translateX(-50%) translateY(-60px);z-index:350;display:flex;align-items:center;gap:8px;padding:12px 20px;background:color-mix(in srgb,#e07c7c 15%,var(--surface));border:1px solid color-mix(in srgb,#e07c7c 50%,var(--border));border-radius:12px;font-size:0.84rem;font-weight:500;color:#e07c7c;opacity:0;transition:all 0.3s ease;}
.error-toast.show{opacity:1;transform:translateX(-50%) translateY(0);}
.error-toast-icon{font-size:1rem;font-weight:700;}
@keyframes toastPop{0%{transform:scale(0);opacity:0;}50%{transform:scale(1.3);}100%{transform:scale(1);opacity:1;}}
.app-enter .header,.app-enter .home-welcome,.app-enter .browse-screen,.app-enter .content{animation:appEnterFade 0.5s ease backwards;}
.app-enter .home-welcome,.app-enter .browse-screen{animation-delay:0.08s;}
.app-enter .content{animation-delay:0.12s;}
@keyframes appEnterFade{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:translateY(0);}}
.poke-toast{position:fixed;top:max(16px,env(safe-area-inset-top));left:50%;transform:translateX(-50%) translateY(-60px);z-index:350;display:flex;align-items:center;gap:10px;padding:14px 24px;background:linear-gradient(135deg,color-mix(in srgb,#E089A0 15%,var(--surface)),var(--surface));border:1px solid color-mix(in srgb,#E089A0 40%,var(--border));border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,0.2);font-size:0.9rem;font-weight:500;animation:pokeToastIn 0.4s ease;}
.poke-toast.show{transform:translateX(-50%) translateY(0);}
.poke-toast-icon{font-size:1.3rem;}
@keyframes pokeToastIn{from{opacity:0;transform:translateX(-50%) translateY(-20px);}to{opacity:1;transform:translateX(-50%) translateY(0);}}
.badge-overlay{display:flex;align-items:center;justify-content:center;}
.badge-modal{background:var(--surface);border:1px solid var(--border);border-radius:20px;padding:32px 28px;text-align:center;max-width:320px;width:90%;animation:slideUp 0.4s ease;}
.badge-modal-icon{font-size:3.5rem;margin-bottom:16px;animation:toastPop 0.5s ease 0.2s backwards;}
.badge-modal h3{font-family:'Cormorant Garamond',serif;font-size:1.2rem;margin-bottom:8px;}
.badge-modal-label{font-size:1rem;color:var(--accent);font-weight:600;margin-bottom:20px;display:block;}
.pull-refresh-indicator{position:fixed;top:max(16px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:200;padding:8px 16px;background:var(--surface);border:1px solid var(--border);border-radius:100px;font-size:0.8rem;color:var(--accent);animation:fadeIn 0.2s;}
.tab{animation:tabFade 0.2s ease;}
@keyframes tabFade{from{opacity:0.6;}to{opacity:1;}}
.card-animate{animation:cardSlide 0.3s ease backwards;}
@keyframes cardSlide{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:translateY(0);}}
.form-overlay{animation:fadeIn 0.15s;}
.long-press-menu-overlay{display:flex;align-items:center;justify-content:center;}
.long-press-menu{background:color-mix(in srgb,var(--surface) 94%,transparent);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid color-mix(in srgb,var(--border) 70%,var(--accent));border-radius:14px;padding:8px;display:flex;flex-direction:column;gap:4px;min-width:160px;box-shadow:0 8px 32px color-mix(in srgb,var(--accent) 10%,rgba(0,0,0,0.28));}
.long-press-btn{width:100%;padding:12px 16px;background:none;border:none;border-radius:8px;color:var(--text);font-size:0.9rem;text-align:left;cursor:pointer;transition:background 0.15s;touch-action:manipulation;min-height:44px;display:flex;align-items:center;}
.long-press-btn:hover{background:var(--surface2);}
.long-press-btn-del{color:#e07c7c;}

/* Loader */
.loader{text-align:center;color:var(--text-dim);}
.loader-heart{font-size:2rem;animation:heartbeat 1.2s ease-in-out infinite;margin-bottom:10px;color:var(--accent);}
.loader p{font-family:'Cormorant Garamond',serif;font-size:1.05rem;font-style:italic;font-weight:300;}

/* Skeleton loaders */
@keyframes skeleton-pulse{0%,100%{opacity:0.4;}50%{opacity:0.8;}}
.skeleton{background:linear-gradient(90deg,var(--surface2) 25%,var(--border) 50%,var(--surface2) 75%);background-size:200% 100%;animation:skeleton-pulse 1.5s ease-in-out infinite;border-radius:6px;}
.skeleton-card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:16px;display:flex;gap:12px;}
.skeleton-card .skeleton-bar{height:14px;margin-bottom:8px;}
.skeleton-card .skeleton-bar.short{width:60%;}
.skeleton-card .skeleton-bar.medium{width:85%;}
.skeleton-card .skeleton-thumb{width:48px;height:48px;border-radius:6px;flex-shrink:0;}
.skeleton-loading{padding:20px;display:flex;flex-direction:column;gap:12px;}
.skeleton-section{margin-bottom:8px;}
.skeleton-countdown{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:14px 16px;}
.skeleton-card .skeleton{animation:skeleton-shimmer 1.8s ease-in-out infinite;}
@keyframes skeleton-shimmer{0%,100%{opacity:0.35;}50%{opacity:0.7;}}

/* Header bar — SafeAreaView, dark bg */
.header-bar{position:fixed;top:0;left:0;right:0;z-index:90;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:12px 16px;padding-top:max(12px,env(safe-area-inset-top));background:var(--bg,#0F0F1A);border-bottom:1px solid color-mix(in srgb,var(--border) 60%,transparent);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);}
.header-spacer-block{flex-shrink:0;height:calc(52px + env(safe-area-inset-top,0));min-height:calc(52px + env(safe-area-inset-top,0));}
.header-left{display:flex;justify-content:flex-start;min-width:44px;}
.header-spacer{width:44px;height:44px;display:block;}
.header-back{background:none;border:none;color:var(--text);padding:10px;margin:-10px;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:manipulation;}
.header-back:hover,.header-back:active{opacity:0.8;}
.header-title{font-family:'Cormorant Garamond',serif;font-weight:300;font-size:1.5rem;letter-spacing:-0.01em;color:var(--text);margin:0;justify-self:center;}
.header-title span{color:var(--accent);font-style:italic;}
.header-icons{display:flex;align-items:center;justify-content:flex-end;gap:4px;min-width:44px;}
.header-icon{background:none;border:none;color:var(--text-dim);padding:10px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:color 0.2s;touch-action:manipulation;}
.header-icon:hover,.header-icon:active{color:var(--text);}
.header-icon-heart{font-size:1rem;}
.icon-btn{
  background:var(--surface);border:1px solid var(--border);color:var(--text-dim);
  min-width:44px;min-height:44px;width:44px;height:44px;border-radius:10px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.2s;touch-action:manipulation;
}
.icon-btn:hover,.icon-btn:active{color:var(--text);border-color:var(--text-dim);}
.icon-btn:active{transform:scale(0.93);background:var(--surface2);}
.header h1{font-family:'Cormorant Garamond',serif;font-weight:300;font-size:2.4rem;letter-spacing:-0.01em;color:var(--text);position:relative;}
.header h1 span{color:var(--accent);font-style:italic;}
.header .subtitle{font-size:0.74rem;color:var(--text-dim);margin-top:4px;letter-spacing:0.15em;text-transform:uppercase;font-weight:300;}
.names-bar,.name-avatar-wrap,.name-avatar,.name-avatar-placeholder{display:none;}
@keyframes heartbeat{0%,100%{transform:scale(1);}50%{transform:scale(1.25);}}
.name-input{background:transparent;border:none;border-bottom:1px dashed var(--border);color:var(--text);font-family:'Cormorant Garamond',serif;font-size:max(1.08rem,16px);font-style:italic;text-align:center;width:110px;padding:6px 0;outline:none;transition:border-color 0.3s;box-sizing:border-box;}
.name-input:focus{border-color:var(--accent);}
.name-input::placeholder{color:var(--text-dim);opacity:0.5;}
.day-counter{display:none;}

/* Bottom navigation — floating pill style */
.bottom-nav{position:fixed;bottom:calc(12px + env(safe-area-inset-bottom,0));left:50%;transform:translateX(-50%);z-index:80;display:flex;align-items:center;justify-content:center;gap:0;padding:10px 20px;background:rgba(31,31,46,0.85);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border-radius:32px;box-shadow:0 8px 32px rgba(0,0,0,0.4),0 0 0 1px rgba(255,255,255,0.06),0 0 24px rgba(192,132,252,0.08);}
.bottom-nav-btn{display:flex;align-items:center;justify-content:center;padding:12px 24px;background:none;border:none;border-radius:20px;color:rgba(255,255,255,0.5);cursor:pointer;transition:all 0.25s ease;touch-action:manipulation;}
.bottom-nav-btn span{display:none;}
.bottom-nav-btn svg{width:28px;height:28px;}
.bottom-nav-btn:hover{color:rgba(255,255,255,0.9);}
.bottom-nav-btn.active{color:#C084FC;box-shadow:0 0 16px rgba(192,132,252,0.35);}
.bottom-nav-btn.active svg{stroke:#C084FC;}

/* Stats row — 16px top gap, equal-width cards centered */
.stats-row{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:16px;padding-top:16px;max-width:100%;}
.stat-card-sm{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:16px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;min-height:80px;}
.stat-card-accent{font-size:0.9rem;opacity:0.9;}
.stat-card-heart{color:var(--accent);}
.stat-card-sparkle{color:var(--accent);}
.stat-card-value{font-family:'Cormorant Garamond',serif;font-size:1.4rem;font-weight:600;color:var(--text);}
.stat-card-label{font-size:0.68rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.1em;}

/* Home Welcome */
.home-welcome{padding:0 16px calc(100px + env(safe-area-inset-bottom,0));display:flex;flex-direction:column;gap:24px;position:relative;overflow-x:hidden;}
.home-reminder-banner{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:8px;}
.reminder-pill{padding:8px 16px;background:color-mix(in srgb,var(--accent) 12%,transparent);border:1px solid color-mix(in srgb,var(--accent) 30%,transparent);border-radius:100px;color:var(--accent);font-size:0.82rem;cursor:pointer;transition:all 0.2s;touch-action:manipulation;}
.reminder-pill:hover{background:color-mix(in srgb,var(--accent) 18%,transparent);}
.offline-banner{position:fixed;top:0;left:0;right:0;z-index:250;background:#e07c4a;color:white;text-align:center;padding:10px 16px;font-size:0.82rem;font-weight:500;}
.install-banner{position:fixed;bottom:calc(80px + env(safe-area-inset-bottom,0));left:16px;right:16px;z-index:100;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:16px;display:flex;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 8px 32px rgba(0,0,0,0.2);}
.install-banner span{font-size:0.88rem;color:var(--text);}
.install-banner-actions{display:flex;gap:8px;}
.reminder-toggles{display:flex;flex-direction:column;gap:8px;margin-top:6px;}
.reminder-toggle{display:flex;align-items:center;gap:8px;font-size:0.88rem;cursor:pointer;}
.reminder-toggle input{width:18px;height:18px;accent-color:var(--accent);}
.form-field-inline{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
.context-pill{font-size:0.76rem;color:var(--text-dim);display:flex;gap:8px;flex-wrap:wrap;}
.context-pill span{background:var(--surface2);padding:4px 10px;border-radius:6px;}
.voice-notes-row{display:flex;flex-direction:column;gap:8px;}
.voice-record-btn{padding:10px 16px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:0.86rem;cursor:pointer;width:fit-content;transition:all 0.15s;}
.voice-record-btn:hover:not(:disabled){border-color:var(--accent);color:var(--accent);}
.voice-record-btn:disabled{opacity:0.6;cursor:not-allowed;}
.voice-note-preview{display:flex;align-items:center;gap:8px;}
.voice-note-preview audio{flex:1;min-width:0;}
.voice-remove{width:28px;height:28px;border-radius:50%;border:1px solid var(--border);background:var(--bg);color:var(--text-dim);font-size:0.75rem;cursor:pointer;flex-shrink:0;}
.detail-context{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0;}
.context-tag{font-size:0.78rem;color:var(--text-dim);background:var(--surface2);padding:4px 10px;border-radius:6px;}
.detail-voice-notes{display:flex;flex-direction:column;gap:8px;margin:8px 0;}
.detail-audio{height:36px;max-width:100%;}
.home-welcome::before{content:'';position:absolute;top:0;left:0;right:0;bottom:0;background-image:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--accent) 4%,transparent) 1px,transparent 0);background-size:24px 24px;pointer-events:none;opacity:0.6;}
.home-welcome::after{content:'';position:absolute;top:0;left:50%;transform:translateX(-50%);width:80%;max-width:400px;height:1px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--accent) 20%,transparent) 25%,color-mix(in srgb,var(--accent) 35%,transparent) 50%,color-mix(in srgb,var(--accent) 20%,transparent) 75%,transparent);pointer-events:none;opacity:0.85;}
@keyframes float-orb{0%,100%{transform:translate(0,0) scale(1);opacity:0.8;}33%{transform:translate(4px,-6px) scale(1.02);opacity:0.9;}66%{transform:translate(-3px,4px) scale(0.98);opacity:0.85;}}
@keyframes float-orb-mid{0%,100%{transform:translateY(-50%) translate(0,0);opacity:0.8;}50%{transform:translateY(-50%) translate(5px,-4px);opacity:0.9;}}
@keyframes accent-pulse{0%,100%{opacity:1;filter:brightness(1);}50%{opacity:0.95;filter:brightness(1.15);}}
@keyframes shimmer{0%{background-position:-200% 0;}100%{background-position:200% 0;}}
.home-decor{position:absolute;border-radius:50%;pointer-events:none;opacity:0.8;animation:float-orb 12s ease-in-out infinite;}
.home-decor-tl{top:-50px;left:-50px;width:140px;height:140px;background:radial-gradient(circle,color-mix(in srgb,var(--accent) 6%,transparent) 0%,transparent 70%);animation-delay:0s;}
.home-decor-tr{top:-50px;right:-50px;width:140px;height:140px;background:radial-gradient(circle,color-mix(in srgb,var(--accent) 6%,transparent) 0%,transparent 70%);animation-delay:-2s;}
.home-decor-bl{bottom:100px;left:-60px;width:120px;height:120px;background:radial-gradient(circle,color-mix(in srgb,var(--accent) 5%,transparent) 0%,transparent 70%);animation-delay:-4s;}
.home-decor-br{bottom:100px;right:-60px;width:120px;height:120px;background:radial-gradient(circle,color-mix(in srgb,var(--accent) 5%,transparent) 0%,transparent 70%);animation-delay:-6s;}
.home-decor-mid-l{top:50%;left:-30px;width:80px;height:80px;background:radial-gradient(circle,color-mix(in srgb,var(--accent) 4%,transparent) 0%,transparent 70%);animation:float-orb-mid 14s ease-in-out infinite -1s;}
.home-decor-mid-r{top:50%;right:-30px;width:80px;height:80px;background:radial-gradient(circle,color-mix(in srgb,var(--accent) 4%,transparent) 0%,transparent 70%);animation:float-orb-mid 14s ease-in-out infinite -5s;}
.home-decor-ornament{top:0;left:50%;transform:translateX(-50%);width:60px;height:12px;border-radius:6px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--accent) 12%,transparent),transparent);opacity:0.6;animation:accent-pulse 3s ease-in-out infinite;}
.home-hero{position:relative;z-index:1;padding:32px 28px;border-radius:24px;margin:0 auto;width:100%;max-width:400px;background:linear-gradient(155deg,color-mix(in srgb,var(--accent) 18%,transparent) 0%,color-mix(in srgb,#E089A0 8%,transparent) 25%,color-mix(in srgb,var(--accent) 6%,transparent) 55%,transparent 100%);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid color-mix(in srgb,var(--accent) 22%,transparent);box-shadow:0 8px 32px color-mix(in srgb,var(--accent) 15%,rgba(0,0,0,0.25)),inset 0 1px 0 color-mix(in srgb,var(--accent) 12%,transparent);text-align:center;overflow:hidden;}
.home-hero::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--accent) 25%,transparent),transparent);opacity:0.6;pointer-events:none;}
.home-hero-content{display:flex;flex-direction:column;align-items:center;gap:10px;}
.home-avatars-row{display:flex;align-items:center;justify-content:center;gap:28px;margin-bottom:4px;width:100%;}
.home-avatars-heart{background:none;border:none;color:var(--accent);font-size:1.4rem;animation:heartbeat 2s ease-in-out infinite;flex-shrink:0;cursor:pointer;padding:4px;opacity:0.9;transition:opacity 0.2s;touch-action:manipulation;}
.home-avatars-heart:hover{opacity:1;}
.emoji-picker-popover{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:20px;max-width:280px;animation:slideUp 0.3s ease;}
.emoji-picker-title{font-size:0.88rem;color:var(--text-dim);margin:0 0 14px;text-align:center;}
.emoji-picker-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;}
.emoji-picker-btn{background:var(--bg);border:1px solid var(--border);border-radius:10px;font-size:1.3rem;padding:8px;cursor:pointer;transition:all 0.15s;touch-action:manipulation;}
.emoji-picker-btn:hover,.emoji-picker-btn.active{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 15%,transparent);}
.home-avatar-btn{width:88px;height:88px;min-width:88px;min-height:88px;border-radius:50%;overflow:hidden;flex-shrink:0;border:3px solid color-mix(in srgb,var(--accent) 45%,var(--border));background:var(--surface);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;font-size:1.5rem;color:var(--text-dim);touch-action:manipulation;box-shadow:0 4px 20px color-mix(in srgb,var(--accent) 25%,rgba(0,0,0,0.2));transition:transform 0.2s,border-color 0.2s,box-shadow 0.2s;}
.home-avatar-btn.home-avatar-pulse{animation:avatar-pulse 2s ease-in-out infinite;--pulse-color:#a78bfa;}
@keyframes avatar-pulse{0%,100%{border-color:var(--pulse-color);box-shadow:0 0 16px 3px color-mix(in srgb,var(--pulse-color) 30%,transparent);}50%{border-color:var(--pulse-color);box-shadow:0 0 28px 8px color-mix(in srgb,var(--pulse-color) 60%,transparent);}}
.home-avatar-btn:hover{border-color:var(--accent);box-shadow:0 6px 24px color-mix(in srgb,var(--accent) 35%,rgba(0,0,0,0.2));transform:scale(1.02);}
.home-avatar-btn img{width:100%;height:100%;object-fit:cover;}
.home-title{font-family:'Cormorant Garamond',serif;font-weight:300;font-size:1.85rem;letter-spacing:-0.02em;margin:0;color:var(--text);line-height:1.3;padding:0 8px;}
.home-hero-heart{color:var(--accent);font-size:0.9rem;animation:heartbeat 2s ease-in-out infinite;}
.home-days{font-size:0.9rem;color:var(--accent);font-weight:600;letter-spacing:0.02em;margin:0;}
.home-hero-footer{font-size:0.7rem;color:var(--text-dim);opacity:0.8;margin-top:16px;padding-top:12px;border-top:1px solid color-mix(in srgb,var(--accent) 15%,transparent);}
.home-meta,.home-photo-strip,.home-strip-thumb,.home-strip-media{display:none;}
/* Memories section */
.memories-section{margin-top:8px;margin-bottom:8px;display:flex;flex-direction:column;align-items:center;width:100%;}
.memories-header{font-size:0.72rem;font-weight:600;text-transform:uppercase;letter-spacing:0.14em;color:var(--text-dim);margin:0 0 16px;padding:0;width:100%;text-align:center;}
.memories-strip{display:flex;gap:12px;overflow-x:auto;-webkit-overflow-scrolling:touch;padding:0 4px 8px;cursor:pointer;justify-content:flex-start;width:100%;}
.memories-strip::-webkit-scrollbar{display:none;}
.memories-thumb{width:80px;height:80px;min-width:80px;min-height:80px;border-radius:12px;overflow:hidden;flex-shrink:0;border:1px solid var(--border);box-shadow:0 4px 12px rgba(0,0,0,0.15);cursor:pointer;transition:transform 0.2s,box-shadow 0.2s;}
.memories-thumb:hover{transform:scale(1.04);box-shadow:0 6px 16px color-mix(in srgb,var(--accent) 15%,rgba(0,0,0,0.2));}
.memories-thumb-media{width:100%;height:100%;object-fit:cover;}
.memories-empty{min-width:200px;padding:24px 16px;text-align:center;font-size:0.8rem;color:var(--text-dim);}
/* Spotify section */
.spotify-section{margin-top:16px;margin-bottom:8px;width:100%;}
.spotify-embed-wrap{border-radius:12px;overflow:hidden;border:1px solid var(--border);background:var(--surface);box-shadow:0 4px 16px rgba(0,0,0,0.12);}
.spotify-add-btn{display:flex;align-items:center;gap:10px;width:100%;padding:16px 18px;background:var(--surface);border:1px dashed var(--border);border-radius:12px;color:var(--text-dim);font-size:0.9rem;cursor:pointer;transition:all 0.2s;font-family:'Nunito',sans-serif;}
.spotify-add-btn:hover{border-color:var(--accent);color:var(--accent);}
.spotify-add-icon{font-size:1.2rem;}

.home-next{display:flex;justify-content:center;position:relative;z-index:1;margin-top:16px;}
.home-next-card{display:flex;align-items:center;gap:12px;background:linear-gradient(135deg,color-mix(in srgb,var(--surface) 95%,transparent),color-mix(in srgb,var(--accent) 6%,var(--surface)));backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid color-mix(in srgb,var(--border) 60%,var(--accent));border-radius:20px;padding:14px 18px;cursor:pointer;transition:all 0.3s cubic-bezier(0.4,0,0.2,1);width:100%;max-width:320px;touch-action:manipulation;box-shadow:0 4px 20px color-mix(in srgb,var(--accent) 8%,rgba(0,0,0,0.12));}
.home-next-card:hover{border-color:color-mix(in srgb,var(--accent) 40%,transparent);transform:translateY(-3px);box-shadow:0 10px 32px color-mix(in srgb,var(--accent) 15%,rgba(0,0,0,0.18));}
.home-next-card:active{transform:translateY(-1px) scale(0.98);background:color-mix(in srgb,var(--accent) 5%,var(--surface));}
.home-next-icon{font-size:1.5rem;}
.home-next-title{font-family:'Cormorant Garamond',serif;font-size:1.1rem;font-weight:400;}
.home-next-sub{font-size:0.72rem;color:var(--text-dim);margin-top:2px;}
.home-featured{background:linear-gradient(135deg,color-mix(in srgb,var(--surface) 95%,transparent),color-mix(in srgb,var(--accent) 6%,var(--surface)));backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);position:relative;z-index:1;border:1px solid color-mix(in srgb,var(--border) 60%,var(--accent));border-radius:20px;padding:18px 20px 56px;cursor:pointer;transition:border-color 0.3s,box-shadow 0.3s,transform 0.3s;touch-action:manipulation;overflow:hidden;box-shadow:0 4px 24px color-mix(in srgb,var(--accent) 10%,rgba(0,0,0,0.15));min-height:140px;}
.home-featured::before{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--accent) 6%,transparent),transparent);background-size:200% 100%;animation:shimmer 3s ease-in-out 1;pointer-events:none;}
.home-featured:hover{border-color:color-mix(in srgb,var(--accent) 35%,transparent);transform:translateY(-3px);box-shadow:0 12px 36px color-mix(in srgb,var(--accent) 15%,rgba(0,0,0,0.2));}
.home-featured:active{transform:translateY(-1px) scale(0.98);background:color-mix(in srgb,var(--accent) 6%,var(--surface));}
.home-featured-label{font-size:0.68rem;color:var(--accent);letter-spacing:0.12em;text-transform:uppercase;margin-bottom:10px;font-weight:600;}
.home-featured-content{min-height:72px;display:flex;flex-direction:column;justify-content:flex-start;}
.home-featured-title{font-family:'Cormorant Garamond',serif;font-size:1.2rem;font-weight:400;margin-bottom:8px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
.home-featured-desc{font-size:0.85rem;color:var(--text-dim);line-height:1.5;margin-bottom:12px;min-height:2.55em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
.home-featured-meta{display:flex;gap:6px;flex-wrap:wrap;}
.home-shortcuts{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;position:relative;z-index:1;}
.home-shortcut-love{border-color:rgba(224,137,160,0.5);color:#E089A0;}
.home-shortcut-love:hover{border-color:#E089A0;background:rgba(224,137,160,0.08);}
.section-head-actions{display:flex;align-items:center;gap:8px;}
.love-note-btn{padding:8px 14px;background:rgba(224,137,160,0.12);border:1px solid rgba(224,137,160,0.4);border-radius:100px;color:#E089A0;font-size:0.82rem;font-weight:500;cursor:pointer;transition:all 0.2s;touch-action:manipulation;}
.love-note-btn:hover{background:rgba(224,137,160,0.18);}
.love-note-btn-sm{font-size:0.76rem;padding:6px 12px;}
.cd-header-actions{display:flex;align-items:center;gap:8px;}
.love-note-box{width:100%;display:flex;align-items:center;gap:12px;padding:14px 16px;background:rgba(224,137,160,0.08);border:1px solid rgba(224,137,160,0.3);border-radius:12px;color:#E089A0;font-size:0.9rem;font-weight:500;cursor:pointer;transition:all 0.2s;margin-bottom:16px;touch-action:manipulation;text-align:left;}
.love-note-box:hover{background:rgba(224,137,160,0.12);}
.love-note-box-icon{font-size:1.2rem;}
.home-shortcut{display:flex;align-items:center;gap:8px;padding:12px 20px;background:color-mix(in srgb,var(--surface) 95%,var(--bg));border:1px solid color-mix(in srgb,var(--border) 70%,var(--accent));border-radius:100px;color:var(--text);font-family:'Nunito',sans-serif;font-size:0.85rem;font-weight:500;cursor:pointer;transition:all 0.25s cubic-bezier(0.4,0,0.2,1);touch-action:manipulation;box-shadow:0 2px 12px color-mix(in srgb,var(--accent) 6%,rgba(0,0,0,0.1));}
.home-shortcut:hover{border-color:var(--accent);color:var(--accent);transform:translateY(-2px);box-shadow:0 4px 16px rgba(0,0,0,0.08);background:color-mix(in srgb,var(--accent) 6%,var(--surface));}
.home-shortcut:active{transform:scale(0.95);background:color-mix(in srgb,var(--accent) 10%,var(--surface));}
.home-shortcut-icon{font-size:1.2rem;font-weight:300;}
.home-categories{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;position:relative;z-index:1;}
.home-cat-card{display:flex;flex-direction:row;align-items:center;gap:10px;padding:12px 18px;background:color-mix(in srgb,var(--surface) 95%,transparent);backdrop-filter:blur(8px);border:2px solid;border-radius:100px;cursor:pointer;transition:all 0.3s cubic-bezier(0.4,0,0.2,1);touch-action:manipulation;box-shadow:0 2px 12px color-mix(in srgb,var(--accent) 6%,rgba(0,0,0,0.08));}
.home-cat-card:hover{transform:translateY(-2px);box-shadow:0 6px 20px rgba(0,0,0,0.1);background:color-mix(in srgb,var(--accent) 5%,var(--surface));}
.home-cat-card:active{transform:scale(0.96);background:color-mix(in srgb,var(--accent) 8%,var(--surface));}
.home-cat-icon{font-size:1.4rem;}
.home-cat-label{font-size:0.68rem;color:var(--text);font-weight:600;text-transform:uppercase;letter-spacing:0.08em;text-align:center;}
.home-cat-count{font-size:0.9rem;font-weight:600;color:var(--text-dim);}

/* Browse screen */
.browse-screen{padding:0 16px calc(100px + env(safe-area-inset-bottom,0));position:relative;z-index:1;}
.browse-header{text-align:center;margin-bottom:24px;}
.browse-title{font-family:'Cormorant Garamond',serif;font-weight:400;font-size:1.5rem;margin:0 0 4px;color:var(--text);}
.browse-sub{font-size:0.8rem;color:var(--text-dim);margin:0;}
.browse-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:16px;}
.browse-card{position:relative;background:var(--surface);border:1px solid var(--border);border-radius:16px;overflow:hidden;cursor:pointer;transition:all 0.25s;box-shadow:0 2px 12px rgba(0,0,0,0.1);touch-action:manipulation;}
.browse-card:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(0,0,0,0.15);}
.browse-card:active{transform:scale(0.98);}
.browse-card-preview{aspect-ratio:1;overflow:hidden;border-bottom:1px solid var(--border);}
.browse-card-photos{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:2px;width:100%;height:100%;}
.browse-preview-thumb{width:100%;height:100%;min-height:0;overflow:hidden;}
.browse-preview-media{width:100%;height:100%;object-fit:cover;}
.browse-card-placeholder{width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--accent) 6%,var(--surface));}
.browse-card-icon{font-size:2.5rem;opacity:0.6;}
.browse-card-info{padding:12px 44px 12px 12px;display:flex;flex-direction:column;gap:2px;}
.browse-card-label{font-family:'Cormorant Garamond',serif;font-size:1rem;font-weight:500;}
.browse-card-count{font-size:0.72rem;color:var(--text-dim);}
.browse-add-btn{position:absolute;bottom:12px;right:12px;width:36px;height:36px;border-radius:50%;border:none;color:white;font-size:1.3rem;font-weight:300;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,0.2);touch-action:manipulation;line-height:1;}
.browse-add-btn:hover{transform:scale(1.08);}
.browse-add-btn:active{transform:scale(0.95);}

/* Stats */
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:0 16px 16px;}
.stat-card{background:color-mix(in srgb,var(--surface) 97%,var(--bg));border:1px solid color-mix(in srgb,var(--border) 70%,var(--accent));border-radius:12px;padding:14px 10px;text-align:center;transition:all 0.25s;touch-action:manipulation;box-shadow:0 2px 10px color-mix(in srgb,var(--accent) 6%,rgba(0,0,0,0.1));}
.stat-card:hover{border-color:color-mix(in srgb,var(--accent) 30%,transparent);transform:translateY(-2px);box-shadow:0 6px 24px color-mix(in srgb,var(--accent) 10%,rgba(0,0,0,0.15));}
.stat-card .stat-num{font-family:'Cormorant Garamond',serif;font-size:1.5rem;font-weight:500;line-height:1;}
.stat-card .stat-label{font-size:0.6rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.12em;margin-top:4px;font-weight:500;}

/* Progress summary */
.progress-summary{padding:0 16px 10px;}
.progress-text{font-size:0.72rem;color:var(--text-dim);margin-bottom:6px;text-align:center;letter-spacing:0.04em;}
.progress-track{height:4px;background:var(--surface);border-radius:2px;overflow:hidden;}
.progress-fill{height:100%;background:var(--accent);border-radius:2px;transition:width 0.5s ease;}

/* Tabs */
.tabs-wrapper{display:flex;align-items:center;gap:8px;padding:0 16px 12px;padding-bottom:14px;position:sticky;top:calc(52px + env(safe-area-inset-top,0));z-index:85;background:var(--bg);margin:0 -16px;padding-left:16px;padding-right:16px;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);overflow-x:auto;-webkit-overflow-scrolling:touch;}
.tabs{display:flex;gap:6px;flex:1;min-width:0;justify-content:flex-start;overflow-x:auto;-webkit-overflow-scrolling:touch;flex-wrap:nowrap;padding:2px 0;}
.tabs-categories{flex-wrap:nowrap;}
.tab-timeline{flex-shrink:0;margin-left:4px;}
.tab{display:flex;align-items:center;gap:5px;padding:9px 14px;background:var(--surface);border:1px solid var(--border);border-radius:100px;font-size:0.78rem;font-family:'Nunito',sans-serif;font-weight:500;color:var(--text-dim);cursor:pointer;transition:all 0.2s;white-space:nowrap;touch-action:manipulation;}
.tab:hover,.tab:active{border-color:var(--text-dim);color:var(--text);}
.tab.active{color:var(--text);font-weight:600;}
.tab .icon{font-size:0.85rem;}
.tab .count{background:color-mix(in srgb,var(--accent) 12%,transparent);color:var(--accent);font-size:0.65rem;padding:1px 7px;border-radius:100px;font-weight:600;}

/* Content */
.content{position:relative;z-index:1;padding:0 16px;padding-top:4px;padding-bottom:calc(100px + env(safe-area-inset-bottom,0));}
.section-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;position:relative;padding-bottom:8px;}
.section-head::after{content:'';position:absolute;bottom:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--accent) 18%,var(--border)),color-mix(in srgb,var(--accent) 22%,var(--border)),color-mix(in srgb,var(--accent) 18%,var(--border)),transparent);opacity:0.9;}
.section-head .left h2{font-family:'Cormorant Garamond',serif;font-weight:400;font-size:1.15rem;letter-spacing:0.02em;}
.section-head .left p{font-size:0.7rem;color:var(--text-dim);margin-top:1px;font-weight:300;letter-spacing:0.03em;}
.add-btn{min-width:44px;min-height:44px;width:44px;height:44px;border-radius:50%;background:var(--accent);color:var(--bg);border:none;font-size:1.4rem;font-weight:300;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.2s;box-shadow:0 4px 14px color-mix(in srgb,var(--accent) 30%,transparent);touch-action:manipulation;}
.add-btn:hover{transform:scale(1.05);box-shadow:0 6px 20px color-mix(in srgb,var(--accent) 40%,transparent);}
.add-btn:active{transform:scale(0.95);}

/* Filter bar */
.filter-bar{display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:nowrap;}
.inline-search{position:relative;flex:1;min-width:100px;}
.inline-search-icon{position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--text-dim);pointer-events:none;}
.inline-search-input{width:100%;padding:8px 28px 8px 30px;background:var(--surface);border:1px solid var(--border);border-radius:8px;color:var(--text);font-family:'Nunito',sans-serif;font-size:max(0.78rem,16px);outline:none;transition:border-color 0.2s;}
.inline-search-input:focus{border-color:var(--accent);}
.inline-search-input::placeholder{color:var(--text-dim);opacity:0.5;}
.inline-search-clear{position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:none;color:var(--text-dim);cursor:pointer;font-size:0.7rem;padding:4px;touch-action:manipulation;}
.filter-select{padding:8px 10px;background:var(--surface);border:1px solid var(--border);border-radius:8px;color:var(--text);font-family:'Nunito',sans-serif;font-size:max(0.74rem,16px);outline:none;cursor:pointer;}
.filter-date-range{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
.filter-date{min-width:0;max-width:140px;}
.filter-date-sep{font-size:0.7rem;color:var(--text-dim);}

/* Cards */
.cards{display:flex;flex-direction:column;gap:6px;}
.card{background:color-mix(in srgb,var(--surface) 97%,var(--bg));border:1px solid color-mix(in srgb,var(--border) 70%,var(--accent));border-radius:14px;padding:16px 16px;position:relative;overflow:hidden;transition:all 0.25s;animation:cardIn 0.4s ease backwards;box-shadow:0 2px 12px color-mix(in srgb,var(--accent) 8%,rgba(0,0,0,0.15));-webkit-user-select:none;user-select:none;touch-action:manipulation;}
@keyframes cardIn{from{opacity:0;transform:translateY(12px);}}
.card:hover{border-color:color-mix(in srgb,var(--accent) 30%,transparent);transform:translateY(-2px);box-shadow:0 8px 28px color-mix(in srgb,var(--accent) 12%,rgba(0,0,0,0.18));}
.card.completed{opacity:0.6;}
.card.pinned{border-color:color-mix(in srgb,var(--accent) 25%,transparent);box-shadow:0 2px 14px color-mix(in srgb,var(--accent) 10%,rgba(0,0,0,0.15));}
.card-accent{position:absolute;top:0;left:0;width:4px;height:100%;border-radius:4px 0 0 4px;}
.pin-badge{position:absolute;top:8px;right:8px;font-size:0.7rem;}
.card-top{display:flex;gap:10px;padding-left:8px;}
.card-title{font-family:'Cormorant Garamond',serif;font-size:1.08rem;font-weight:500;line-height:1.4;margin-bottom:4px;}
.card-desc{font-size:0.78rem;color:var(--text-dim);line-height:1.55;margin-bottom:8px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-weight:300;}
.photo-hint{display:flex;align-items:center;gap:5px;font-size:0.72rem;color:var(--text-dim);margin-bottom:8px;opacity:0.7;}
.card-meta{display:flex;gap:6px;flex-wrap:wrap;align-items:center;}
.tag{font-size:0.66rem;padding:4px 10px;background:color-mix(in srgb,var(--accent) 12%,transparent);color:color-mix(in srgb,var(--text) 90%,var(--text-dim));border-radius:100px;font-weight:500;letter-spacing:0.03em;}
.card-actions{display:flex;flex-direction:column;gap:2px;opacity:0;transition:opacity 0.2s;flex-shrink:0;}
.card:hover .card-actions{opacity:1;}
.action-btn{background:none;border:none;cursor:pointer;padding:10px;font-size:0.78rem;border-radius:8px;transition:all 0.15s;color:color-mix(in srgb,var(--text) 85%,var(--text-dim));touch-action:manipulation;min-width:44px;min-height:44px;display:flex;align-items:center;justify-content:center;}
.action-btn:hover{background:var(--surface2);color:var(--text);}
.action-btn.del:hover{color:#e07c7c;}

/* Entry progress */
.entry-progress{display:flex;align-items:center;gap:8px;margin:6px 0 8px;}
.entry-progress-track{height:4px;background:var(--bg);border-radius:2px;flex:1;overflow:hidden;}
.entry-progress-fill{height:100%;border-radius:2px;transition:width 0.3s ease;}
.progress-slider{width:60px;-webkit-appearance:none;appearance:none;height:4px;background:var(--border);border-radius:2px;outline:none;cursor:pointer;}
.progress-slider::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:var(--accent);cursor:pointer;}
.progress-slider.full{width:100%;}
.progress-pct{font-size:0.68rem;color:var(--text-dim);font-weight:600;min-width:30px;text-align:right;}

/* Timeline */
.timeline{position:relative;padding-left:0;}
.tl-item{display:flex;gap:14px;animation:cardIn 0.4s ease backwards;}
.tl-line{display:flex;flex-direction:column;align-items:center;width:12px;flex-shrink:0;padding-top:18px;}
.tl-dot{width:10px;height:10px;border-radius:50%;flex-shrink:0;}
.tl-connector{width:2px;flex:1;background:var(--border);margin-top:4px;}
.tl-card{flex:1;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:14px 16px;margin-bottom:10px;cursor:pointer;transition:all 0.25s;}
.tl-card:hover{border-color:color-mix(in srgb,var(--accent) 20%,transparent);transform:translateY(-1px);box-shadow:0 6px 18px rgba(0,0,0,0.12);}
.tl-top-row{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;}
.tl-date{font-size:0.68rem;color:var(--text-dim);letter-spacing:0.04em;}
.tl-cat{font-size:0.68rem;font-weight:500;}
.tl-expanded{margin-top:10px;animation:fadeIn 0.2s;}
@keyframes fadeIn{from{opacity:0;}}
.tl-actions{display:flex;gap:6px;margin-top:10px;}
.micro-btn{padding:6px 14px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;color:var(--text);font-family:'Nunito',sans-serif;font-size:0.74rem;font-weight:500;cursor:pointer;transition:all 0.15s;touch-action:manipulation;}
.micro-btn:hover{border-color:var(--accent);color:var(--accent);}
.micro-btn.red:hover{border-color:#e07c7c;color:#e07c7c;}

/* Photo grid */
.photo-grid-sm{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0;}
.photo-thumb,.media-thumb{width:48px;height:48px;border-radius:6px;object-fit:cover;cursor:pointer;transition:transform 0.15s;}
.photo-thumb:hover{transform:scale(1.08);}
.photo-grid{display:flex;gap:8px;flex-wrap:wrap;}
.photo-thumb-lg{width:72px;height:72px;border-radius:8px;object-fit:cover;cursor:pointer;transition:transform 0.15s;}
.photo-thumb-lg:hover{transform:scale(1.05);}

/* Detail View */
.detail-card{background:color-mix(in srgb,var(--surface) 92%,transparent);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid color-mix(in srgb,var(--border) 70%,var(--accent));border-radius:18px;padding:28px 22px calc(28px + env(safe-area-inset-bottom,0px));width:92%;max-width:480px;max-height:85vh;overflow-y:auto;position:relative;animation:slideUp 0.3s ease;margin:auto;box-shadow:0 8px 40px color-mix(in srgb,var(--accent) 10%,rgba(0,0,0,0.25));}
@keyframes slideUp{from{opacity:0;transform:translateY(24px);}}
.detail-close{position:absolute;top:14px;right:14px;background:var(--surface2);border:1px solid var(--border);color:color-mix(in srgb,var(--text) 85%,var(--text-dim));min-width:44px;min-height:44px;width:44px;height:44px;border-radius:50%;font-size:0.9rem;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.15s;touch-action:manipulation;}
.detail-close:hover{color:var(--text);border-color:var(--text-dim);}
.detail-cat{font-size:0.72rem;font-weight:600;text-transform:uppercase;letter-spacing:0.12em;margin-bottom:12px;}
.detail-title{font-family:'Cormorant Garamond',serif;font-weight:400;font-size:1.6rem;line-height:1.3;margin-bottom:14px;padding-right:30px;}
.detail-desc{font-size:0.88rem;color:var(--text-dim);line-height:1.65;margin-bottom:16px;font-weight:300;white-space:pre-wrap;}
.detail-photos{display:flex;flex-direction:column;gap:10px;margin-bottom:16px;}
.detail-photo{width:100%;max-height:300px;object-fit:cover;border-radius:10px;cursor:pointer;transition:opacity 0.2s;}
.detail-video{background:#000;cursor:default;}
.detail-photo:hover{opacity:0.9;}
.detail-meta{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;}
.detail-progress{display:flex;align-items:center;gap:10px;margin-bottom:12px;}
.detail-created{font-size:0.68rem;color:var(--text-dim);opacity:0.6;margin-bottom:16px;letter-spacing:0.03em;}
.detail-actions{display:flex;gap:8px;flex-wrap:wrap;}
.detail-actions .micro-btn{flex-shrink:0;}

/* Settings */
.settings-panel,.milestones-panel{display:flex;justify-content:center;padding:0 20px 14px;animation:fadeIn 0.2s;}
.settings-inner,.milestones-inner,.countdowns-inner{background:color-mix(in srgb,var(--surface) 92%,transparent);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid color-mix(in srgb,var(--border) 70%,var(--accent));border-radius:14px;padding:18px 20px;width:100%;max-width:460px;min-width:0;max-height:min(75vh,600px);overflow-y:auto;overflow-x:hidden;box-sizing:border-box;box-shadow:0 4px 24px color-mix(in srgb,var(--accent) 8%,rgba(0,0,0,0.15));-webkit-overflow-scrolling:touch;position:relative;}
.settings-inner::after{content:'↓ Scroll for more';position:sticky;bottom:0;left:0;right:0;display:block;margin:16px -20px 0;padding:12px 20px 8px;text-align:center;font-size:0.7rem;color:var(--text-dim);opacity:0.8;background:linear-gradient(transparent,color-mix(in srgb,var(--surface) 95%,transparent) 20%);pointer-events:none;letter-spacing:0.04em;}
.settings-inner .form-field input[type="date"]{width:100%;max-width:100%;min-width:0;box-sizing:border-box;}
.settings-title{font-family:'Cormorant Garamond',serif;font-weight:400;font-size:1.1rem;margin-bottom:14px;}
.settings-section{margin-top:20px;padding-top:16px;border-top:1px solid color-mix(in srgb,var(--border) 60%,transparent);}
.settings-section:first-of-type{margin-top:0;padding-top:0;border-top:none;}
.settings-section-title{font-size:0.68rem;font-weight:600;text-transform:uppercase;letter-spacing:0.14em;color:var(--text-dim);margin-bottom:12px;}
.theme-row{display:flex;gap:6px;flex-wrap:wrap;}
.theme-option{display:flex;flex-direction:column;align-items:center;gap:4px;}
.theme-swatch{width:30px;height:30px;border-radius:50%;border:2px solid transparent;cursor:pointer;transition:all 0.2s;touch-action:manipulation;position:relative;}
.theme-swatch.active{border-color:var(--text);transform:scale(1.15);box-shadow:0 0 12px color-mix(in srgb,var(--accent) 40%,transparent);}
.theme-swatch:hover{transform:scale(1.1);}
.theme-swatch-custom{display:flex;align-items:center;justify-content:center;}
.theme-custom-icon{font-size:0.65rem;color:rgba(255,255,255,0.9);text-shadow:0 0 2px rgba(0,0,0,0.4);}
.theme-name{font-size:0.54rem;color:var(--text-dim);text-transform:capitalize;letter-spacing:0.04em;}
.theme-hint{font-size:0.68rem;font-weight:400;opacity:0.7;}
.color-scheme-row{display:flex;gap:8px;margin-top:6px;}
.pulse-color-row{display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap;}
.pulse-color-swatch{width:32px;height:32px;border-radius:50%;border:2px solid var(--border);cursor:pointer;transition:transform 0.2s;}
.pulse-color-swatch:hover,.pulse-color-swatch.active{transform:scale(1.1);border-color:var(--text);box-shadow:0 0 0 2px var(--surface);}
.pulse-color-input{width:32px;height:32px;border-radius:50%;border:2px solid var(--border);cursor:pointer;padding:0;background:transparent;}
.scheme-btn{padding:8px 14px;background:var(--bg);border:1px solid var(--border);border-radius:8px;color:var(--text-dim);font-family:'Nunito',sans-serif;font-size:0.78rem;cursor:pointer;transition:all 0.15s;touch-action:manipulation;}
.scheme-btn.active,.scheme-btn:hover{border-color:var(--accent);color:var(--accent);background:color-mix(in srgb,var(--accent) 8%,transparent);}
.invite-btn{padding:10px 16px;background:var(--surface2);border:1px solid var(--border);border-radius:9px;color:var(--text);font-family:'Nunito',sans-serif;font-size:0.84rem;cursor:pointer;width:100%;transition:all 0.15s;touch-action:manipulation;}
.invite-btn:hover{border-color:var(--accent);color:var(--accent);}
.invite-panel{margin-top:10px;padding:14px;background:var(--bg);border-radius:10px;border:1px solid var(--border);}
.invite-panel p{font-size:0.8rem;color:var(--text-dim);margin:0 0 10px;line-height:1.5;}
.invite-copy-row{display:flex;gap:8px;margin-bottom:8px;}
.invite-input{flex:1;padding:8px 12px;background:var(--surface);border:1px solid var(--border);border-radius:8px;font-size:0.8rem;color:var(--text);}
.invite-share-btn{margin-top:6px;padding:8px 14px;background:color-mix(in srgb,var(--accent) 15%,transparent);border:1px solid var(--accent);color:var(--accent);border-radius:8px;font-size:0.8rem;cursor:pointer;width:100%;}
.invite-hint{font-size:0.72rem !important;opacity:0.85;}
.custom-cats-list{display:flex;flex-direction:column;gap:8px;margin-top:8px;}
.custom-cat-row{display:flex;align-items:center;gap:10px;padding:8px 10px;background:var(--bg);border-radius:8px;font-size:0.84rem;}
.custom-cat-preview{width:28px;height:28px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:0.9rem;flex-shrink:0;}
.add-cat-btn{padding:8px 12px;background:var(--bg);border:1px dashed var(--border);border-radius:8px;color:var(--text-dim);font-size:0.8rem;cursor:pointer;text-align:left;transition:all 0.15s;}
.add-cat-btn:hover{border-color:var(--accent);color:var(--accent);}
.custom-cat-edit{flex:1;padding:4px 8px;font-size:0.84rem;background:var(--surface);border:1px solid var(--accent);border-radius:6px;color:var(--text);min-width:0;}
.detail-reactions{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:12px 0 0;padding-top:12px;border-top:1px solid var(--border);}
.reaction-btn{padding:6px 10px;border:1px solid var(--border);background:var(--bg);border-radius:8px;font-size:1rem;cursor:pointer;transition:all 0.15s;touch-action:manipulation;}
.reaction-btn:hover,.reaction-btn.active{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 10%,transparent);}
.reaction-summary{margin-left:4px;font-size:0.9rem;opacity:0.9;}
.featured-dots{display:inline-flex;gap:4px;margin-left:8px;vertical-align:middle;}
.featured-dots span{width:5px;height:5px;border-radius:50%;background:var(--border);transition:all 0.2s;}
.featured-dots span.active{background:var(--accent);width:12px;border-radius:3px;}
.featured-swipe-hint{position:absolute;bottom:18px;left:0;right:0;display:flex;justify-content:center;gap:12px;pointer-events:none;}
.featured-swipe-hint .featured-nav{pointer-events:auto;}
.featured-nav{width:44px;height:44px;min-width:44px;min-height:44px;border-radius:50%;border:1px solid var(--border);background:var(--surface2);color:var(--text);font-size:1.2rem;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:border-color 0.15s,color 0.15s;touch-action:manipulation;flex-shrink:0;position:relative;z-index:2;}
.featured-nav:hover:not(:disabled){border-color:var(--accent);color:var(--accent);}
.featured-nav:disabled{opacity:0.4;cursor:not-allowed;}
.tab{position:relative;}
.unread-badge{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 5px;background:#e07c7c;color:white;font-size:0.65rem;font-weight:600;border-radius:9px;display:flex;align-items:center;justify-content:center;}
.custom-theme-picker{display:flex;flex-direction:column;gap:10px;margin-top:14px;padding:14px 0 0;border-top:1px solid var(--border);}
.custom-color-row{display:flex;align-items:center;gap:12px;}
.custom-color-label{font-size:0.72rem;color:var(--text-dim);min-width:85px;}
.custom-color-input{width:40px;height:28px;padding:2px;border:1px solid var(--border);border-radius:6px;background:var(--bg);cursor:pointer;-webkit-appearance:none;appearance:none;}
.custom-color-input::-webkit-color-swatch-wrapper{padding:2px;}
.custom-color-input::-webkit-color-swatch{border:none;border-radius:4px;}
.custom-color-hex{font-family:monospace;font-size:0.74rem;color:var(--text-dim);}
.settings-btns{display:flex;gap:8px;margin-top:14px;margin-bottom:10px;}
.export-btn,.save-manual-btn{display:flex;align-items:center;gap:6px;padding:8px 14px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;color:var(--text);font-family:'Nunito',sans-serif;font-size:0.76rem;font-weight:500;cursor:pointer;transition:all 0.15s;touch-action:manipulation;}
.export-btn:hover,.save-manual-btn:hover{border-color:var(--accent);color:var(--accent);}
.btn-signout{width:100%;padding:10px;background:color-mix(in srgb,#e07c7c 12%,var(--bg));border:1px solid color-mix(in srgb,#e07c7c 40%,var(--border));border-radius:8px;color:#e07c7c;font-family:'Nunito',sans-serif;font-size:0.8rem;font-weight:500;cursor:pointer;transition:all 0.15s;margin-top:8px;touch-action:manipulation;}
.btn-signout:hover{border-color:#e07c7c;background:color-mix(in srgb,#e07c7c 18%,var(--bg));}
.btn-close-settings{width:100%;padding:10px;background:var(--bg);border:1px solid var(--border);border-radius:8px;color:var(--text-dim);font-family:'Nunito',sans-serif;font-size:0.8rem;cursor:pointer;transition:all 0.15s;margin-top:8px;touch-action:manipulation;}
.btn-close-settings:hover{border-color:var(--text-dim);color:var(--text);}

/* Milestones */
.ms-days-summary{font-size:0.9rem;color:var(--accent);font-weight:500;margin:-4px 0 14px;letter-spacing:0.02em;}
.ms-list{display:flex;flex-direction:column;gap:4px;}
.ms-item{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:8px;font-size:0.82rem;transition:background 0.15s;}
.ms-item.reached{background:color-mix(in srgb,var(--accent) 6%,transparent);}
.ms-dot{width:8px;height:8px;border-radius:50%;background:var(--border);flex-shrink:0;transition:background 0.3s;}
.ms-label{flex:1;font-weight:400;letter-spacing:0.02em;}
.ms-check{color:var(--accent);font-size:0.8rem;font-weight:600;}
.ms-away{font-size:0.7rem;color:var(--text-dim);font-weight:300;}

/* Form Overlay */
.form-overlay{position:fixed;inset:0;background:color-mix(in srgb,var(--accent) 6%,rgba(0,0,0,0.52));backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);z-index:100;display:flex;align-items:center;justify-content:center;padding:20px;animation:fadeIn 0.15s;overflow-y:auto;}
.back-btn-overlay{position:absolute;top:14px;left:14px;background:none;border:none;color:var(--accent);font-size:0.88rem;cursor:pointer;padding:8px 0;min-height:44px;display:flex;align-items:center;touch-action:manipulation;}
.form-card{position:relative;background:color-mix(in srgb,var(--surface) 92%,transparent);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid color-mix(in srgb,var(--border) 70%,var(--accent));border-radius:18px;padding:26px 22px calc(26px + env(safe-area-inset-bottom,0px));width:100%;max-width:460px;max-height:85vh;overflow-y:auto;animation:slideUp 0.3s ease;margin:auto;box-shadow:0 8px 40px color-mix(in srgb,var(--accent) 10%,rgba(0,0,0,0.25));}
.form-card h3{font-family:'Cormorant Garamond',serif;font-weight:400;font-size:1.3rem;margin-bottom:18px;letter-spacing:0.02em;}
.form-field{margin-bottom:14px;min-width:0;}
.form-field label{display:block;font-size:0.72rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.1em;margin-bottom:6px;font-weight:500;}
.form-field input,.form-field textarea,.form-field select{width:100%;max-width:100%;min-width:0;padding:10px 14px;background:var(--bg);border:1px solid var(--border);border-radius:9px;color:var(--text);font-family:'Nunito',sans-serif;font-size:max(0.88rem,16px);outline:none;transition:border-color 0.2s;resize:vertical;box-sizing:border-box;}
.form-field input:focus,.form-field textarea:focus,.form-field select:focus{border-color:var(--accent);}
.form-field input::placeholder,.form-field textarea::placeholder{color:var(--text-dim);opacity:0.4;}
.form-field textarea{min-height:80px;}
.form-row{display:flex;gap:10px;}
.form-actions{display:flex;gap:10px;margin-top:6px;}
.btn-cancel{flex:1;padding:11px;background:var(--bg);border:1px solid var(--border);border-radius:10px;color:var(--text-dim);font-family:'Nunito',sans-serif;font-size:0.88rem;font-weight:500;cursor:pointer;transition:all 0.15s;touch-action:manipulation;}
.btn-cancel:hover{border-color:var(--text-dim);color:var(--text);}
.btn-save{flex:1;padding:11px;background:var(--accent);color:var(--bg);border:none;border-radius:10px;font-family:'Nunito',sans-serif;font-size:0.88rem;font-weight:600;cursor:pointer;transition:all 0.15s;touch-action:manipulation;}
.btn-save:hover{filter:brightness(1.1);}
.btn-save:active{transform:scale(0.98);}

/* Mood picker */
.mood-picker{display:flex;flex-wrap:wrap;gap:5px;}
.mood-btn{width:36px;height:36px;border-radius:8px;border:1px solid var(--border);background:var(--bg);font-size:1rem;cursor:pointer;transition:all 0.15s;display:flex;align-items:center;justify-content:center;touch-action:manipulation;}
.mood-btn:hover{border-color:var(--text-dim);transform:scale(1.1);}
.mood-btn.active{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 12%,transparent);transform:scale(1.1);}

/* Photo upload */
.photo-upload-area{display:flex;flex-direction:column;gap:10px;}
.photo-preview-row{display:flex;gap:8px;flex-wrap:wrap;}
.photo-preview{position:relative;width:64px;height:64px;border-radius:8px;overflow:hidden;}
.photo-preview img,.photo-preview video{width:100%;height:100%;object-fit:cover;}
.photo-remove{position:absolute;top:2px;right:2px;background:rgba(0,0,0,0.6);border:none;color:white;width:20px;height:20px;border-radius:50%;font-size:0.6rem;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:manipulation;}
.upload-btn{display:flex;align-items:center;justify-content:center;gap:6px;padding:10px 16px;background:var(--bg);border:1px dashed var(--border);border-radius:9px;color:var(--text-dim);font-family:'Nunito',sans-serif;font-size:0.82rem;font-weight:500;cursor:pointer;transition:all 0.15s;touch-action:manipulation;}
.upload-btn:hover,.upload-btn:active{border-color:var(--accent);color:var(--accent);}
.upload-btn:disabled{opacity:0.5;cursor:not-allowed;}

/* Random Card */
.random-card{background:color-mix(in srgb,var(--surface) 92%,transparent);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid color-mix(in srgb,var(--border) 70%,var(--accent));border-radius:16px;padding:24px 22px;width:90%;max-width:440px;animation:slideUp 0.3s ease;margin:auto;box-shadow:0 8px 32px color-mix(in srgb,var(--accent) 8%,rgba(0,0,0,0.22));}
.random-label{font-size:0.72rem;color:var(--accent);letter-spacing:0.12em;text-transform:uppercase;margin-bottom:12px;font-weight:500;}

/* Confirm */
.confirm-card{background:color-mix(in srgb,var(--surface) 92%,transparent);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid color-mix(in srgb,var(--border) 70%,var(--accent));border-radius:14px;padding:22px 20px;width:85%;max-width:340px;animation:slideUp 0.2s ease;margin:auto;box-shadow:0 6px 28px color-mix(in srgb,var(--accent) 8%,rgba(0,0,0,0.2));}

/* Lightbox */
.lightbox{position:fixed;inset:0;background:rgba(0,0,0,0.92);z-index:200;display:flex;align-items:center;justify-content:center;cursor:pointer;animation:fadeIn 0.15s;padding:env(safe-area-inset-top,16px) 16px env(safe-area-inset-bottom,16px);}
.lightbox img,.lightbox video{max-width:90vw;max-height:80vh;border-radius:10px;object-fit:contain;}
.lightbox-close{position:absolute;top:max(18px,env(safe-area-inset-top,18px));right:18px;background:rgba(255,255,255,0.15);border:none;color:white;width:44px;height:44px;border-radius:50%;font-size:1.1rem;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:manipulation;}

/* Empty */
.empty{text-align:center;padding:46px 20px;color:var(--text-dim);display:flex;flex-direction:column;align-items:center;gap:16px;}
.empty .empty-icon{font-size:2.5rem;margin-bottom:0;opacity:0.6;}
.empty p{font-family:'Cormorant Garamond',serif;font-size:1rem;font-style:italic;font-weight:300;margin:0;}
.empty-action{padding:12px 24px;border:none;border-radius:12px;color:var(--bg);font-family:'Nunito',sans-serif;font-size:0.9rem;font-weight:600;cursor:pointer;transition:all 0.2s;touch-action:manipulation;box-shadow:0 4px 14px rgba(0,0,0,0.15);}
.empty-action:hover{transform:translateY(-2px);box-shadow:0 6px 20px rgba(0,0,0,0.2);}
.empty-action:active{transform:scale(0.98);}

/* Countdowns */
.countdowns-panel{display:flex;justify-content:center;padding:0 20px 14px;animation:fadeIn 0.2s;}
.cd-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;}
.cd-add-btn{background:color-mix(in srgb,var(--accent) 10%,transparent);border:1px solid color-mix(in srgb,var(--accent) 20%,transparent);color:var(--accent);padding:8px 16px;border-radius:100px;font-size:0.78rem;font-family:'Nunito',sans-serif;font-weight:600;cursor:pointer;transition:all 0.2s;letter-spacing:0.02em;touch-action:manipulation;}
.cd-add-btn:hover,.cd-add-btn:active{background:color-mix(in srgb,var(--accent) 18%,transparent);}
.cd-add-btn:active{transform:scale(0.96);}
.cd-empty{text-align:center;padding:24px 16px;display:flex;flex-direction:column;align-items:center;gap:12px;}
.cd-card{background:color-mix(in srgb,var(--surface) 96%,var(--bg));border:1px solid color-mix(in srgb,var(--border) 75%,var(--accent));border-radius:12px;padding:14px 16px;margin-bottom:10px;transition:all 0.25s;animation:cardIn 0.4s ease backwards;box-shadow:0 2px 10px color-mix(in srgb,var(--accent) 6%,rgba(0,0,0,0.12));}
.cd-card:hover{border-color:color-mix(in srgb,var(--accent) 30%,transparent);transform:translateY(-2px);box-shadow:0 8px 24px color-mix(in srgb,var(--accent) 12%,rgba(0,0,0,0.18));}
.cd-card.cd-passed{opacity:0.6;border-style:dashed;}
.cd-card-top{display:flex;align-items:center;gap:12px;margin-bottom:10px;}
.cd-icon{font-size:1.5rem;width:42px;height:42px;border-radius:11px;background:color-mix(in srgb,var(--accent) 8%,transparent);display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.cd-info{flex:1;min-width:0;}
.cd-title{font-family:'Cormorant Garamond',serif;font-size:1.05rem;font-weight:500;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cd-date{font-size:0.7rem;color:var(--text-dim);margin-top:1px;letter-spacing:0.04em;}
.cd-actions-mini{display:flex;gap:2px;opacity:0;transition:opacity 0.2s;}
.cd-card:hover .cd-actions-mini{opacity:1;}
.cd-timer{display:flex;align-items:center;justify-content:center;gap:4px;padding:8px 0 2px;}
.cd-unit{display:flex;flex-direction:column;align-items:center;min-width:44px;}
.cd-num{font-family:'Cormorant Garamond',serif;font-size:1.55rem;font-weight:500;color:var(--accent);line-height:1;letter-spacing:-0.02em;}
.cd-label{font-size:0.58rem;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.12em;margin-top:3px;font-weight:500;}
.cd-sep{font-family:'Cormorant Garamond',serif;font-size:1.2rem;color:var(--border);margin-top:-10px;font-weight:300;}
.cd-passed-label{text-align:center;font-size:0.82rem;color:var(--accent);font-weight:500;padding:6px 0 2px;letter-spacing:0.02em;}

/* Undo Toast */
.undo-toast{
  position:fixed;bottom:calc(24px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%) translateY(60px);
  background:var(--surface2);border:1px solid var(--border);color:var(--text);
  padding:12px 16px 12px 18px;border-radius:13px;font-size:0.84rem;font-weight:500;z-index:300;
  display:flex;align-items:center;gap:14px;opacity:0;transition:all 0.35s cubic-bezier(.4,0,.2,1);
  pointer-events:none;box-shadow:0 8px 30px rgba(0,0,0,0.3);
}
.undo-toast.show{opacity:1;transform:translateX(-50%) translateY(0);pointer-events:auto;}
.undo-btn{background:var(--accent);color:var(--bg);border:none;padding:8px 16px;border-radius:8px;font-family:'Nunito',sans-serif;font-size:0.82rem;font-weight:600;cursor:pointer;transition:all 0.15s;letter-spacing:0.02em;touch-action:manipulation;}
.undo-btn:hover,.undo-btn:active{filter:brightness(1.15);}
.undo-btn:active{transform:scale(0.96);}

/* Onboarding */
.onboarding-overlay{position:fixed;inset:0;background:rgba(0,0,0,0.75);backdrop-filter:blur(12px);z-index:500;display:flex;align-items:center;justify-content:center;padding:20px;animation:fadeIn 0.4s;}
.onboarding-card{background:var(--surface);border:1px solid var(--border);border-radius:20px;padding:36px 28px 28px;width:100%;max-width:400px;animation:slideUp 0.5s cubic-bezier(.4,0,.2,1);}
.ob-step{text-align:center;animation:fadeIn 0.3s;}
.ob-icon{font-size:2.4rem;margin-bottom:16px;animation:heartbeat 2s ease-in-out infinite;}
.ob-icon-row{display:flex;justify-content:center;gap:12px;margin-bottom:16px;font-size:1.3rem;}
.ob-cat-icon{animation:fadeIn 0.4s ease backwards;}
.ob-cat-icon:nth-child(1){animation-delay:0.05s;}.ob-cat-icon:nth-child(2){animation-delay:0.1s;}.ob-cat-icon:nth-child(3){animation-delay:0.15s;}.ob-cat-icon:nth-child(4){animation-delay:0.2s;}.ob-cat-icon:nth-child(5){animation-delay:0.25s;}.ob-cat-icon:nth-child(6){animation-delay:0.3s;}
.ob-title{font-family:'Cormorant Garamond',serif;font-weight:300;font-size:1.6rem;margin-bottom:12px;letter-spacing:0.02em;}
.ob-title span{color:var(--accent);font-style:italic;}
.ob-desc{font-size:0.84rem;color:var(--text-dim);line-height:1.6;margin-bottom:24px;font-weight:300;}
.ob-desc strong{color:var(--text);font-weight:500;}
.ob-next{width:100%;padding:12px;border-radius:11px;font-size:0.9rem;}
.ob-nav{display:flex;gap:10px;}
.ob-nav .btn-cancel,.ob-nav .btn-save{flex:1;}
.ob-dots{display:flex;justify-content:center;gap:8px;margin-top:20px;}
.ob-dot{width:6px;height:6px;border-radius:50%;background:var(--border);transition:all 0.3s;}
.ob-dot.active{background:var(--accent);width:18px;border-radius:3px;}

@media(max-width:520px){
  .home-welcome{padding:0 16px calc(60px + env(safe-area-inset-bottom,0));gap:16px;}
  .home-hero{padding:24px 16px 20px;}
  .home-strip-thumb{width:52px;height:52px;}
  .home-title{font-size:1.65rem;}
  .home-days{font-size:0.88rem;}
  .home-meta{font-size:0.72rem;}
  .tabs-wrapper{padding:0 16px 16px;}
  .tabs{gap:6px;}
  .header{padding:max(60px,calc(env(safe-area-inset-top,0px) + 60px)) 16px 20px;}
  .header-actions-left{top:max(14px,env(safe-area-inset-top,14px));left:10px;}
  .header-actions{top:max(14px,env(safe-area-inset-top,14px));right:10px;}
  .header h1{font-size:2rem;}
  .icon-btn{width:36px;height:36px;border-radius:9px;}
  .header-actions-left{gap:4px;}
  .header-actions{gap:4px;}
  .stats{grid-template-columns:repeat(2,1fr);padding:0 16px 12px;}
  .tabs{justify-content:center;overflow-x:auto;flex-wrap:nowrap;padding:0 16px 16px;gap:6px;}
  .tab{padding:8px 12px;font-size:0.76rem;}
  .tab-label{display:none;}
  .content{padding:0 16px 100px;}
  .form-card{padding:22px 16px calc(26px + env(safe-area-inset-bottom,0px));}
  .card{padding:14px 14px;}
  .card-actions{opacity:1;flex-direction:row;}
  .card:hover{transform:none;box-shadow:0 1px 3px rgba(0,0,0,0.08);}
  .card:active{background:var(--surface2);}
  .stat-card:hover{transform:none;box-shadow:none;}
  .stat-card:active{background:var(--surface2);}
  .tl-card:hover{transform:none;box-shadow:none;}
  .tl-card:active{background:var(--surface2);}
  .photo-thumb-lg{width:60px;height:60px;}
  .filter-bar{flex-wrap:wrap;padding:0;}
  .inline-search{max-width:100%;min-width:0;order:-1;flex-basis:100%;}
  .cd-actions-mini{opacity:1;}
  .cd-num{font-size:1.3rem;}
  .cd-unit{min-width:36px;}
  .onboarding-card{padding:28px 20px 22px;}
  .ob-title{font-size:1.35rem;}
  .settings-panel,.milestones-panel,.countdowns-panel{padding:0 16px 14px;}
  .settings-inner .form-field{min-width:0;}
  .settings-inner .form-field input[type="date"]{width:100%;max-width:100%;}
  .random-card{width:92%;padding:22px 18px;}
  .confirm-card{width:90%;padding:20px 18px;}
  .form-row{flex-direction:column;gap:0;}
  .detail-card{padding:24px 18px calc(26px + env(safe-area-inset-bottom,0px));}
  .detail-title{font-size:1.4rem;}
  .detail-photo{max-height:250px;}
  .detail-actions{gap:6px;}
  .detail-actions .micro-btn{flex:1;min-width:calc(50% - 4px);text-align:center;justify-content:center;}
}

@media(max-width:380px){
  .header{padding-top:max(64px,calc(env(safe-area-inset-top,0px) + 64px));}
  .header h1{font-size:1.7rem;}
  .stats{gap:5px;}
  .stat-card .stat-num{font-size:1.2rem;}
  .stat-card .stat-label{font-size:0.54rem;}
  .name-input{width:90px;}
  .name-avatar{width:40px;height:40px;}
  .cd-timer{gap:2px;}
  .cd-unit{min-width:30px;}
  .cd-num{font-size:1.15rem;}
}
`;
