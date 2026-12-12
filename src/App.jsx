import React, { useState, useEffect, useRef } from 'react';
import { translations } from './translations';

const UI_TEXT = {
  "en-IN": {
    overview: "Overview & Monitoring",
    historical: "Historical Readings",
    trends: "Risk & Anomaly Analysis",
    vision: "Visual Verification",
    spatial: "Village Map & Clusters",
    whatsapp: "Alerts & Notifications",
    voice: "Voice Assistant",
  },
  "hi-IN": {
    overview: "अवलोकन एवं निगरानी",
    historical: "ऐतिहासिक रीडिंग",
    trends: "जोखिम और विसंगति विश्लेषण",
    vision: "दृश्य सत्यापन",
    spatial: "गाँव मानचित्र एवं क्लस्टर",
    whatsapp: "अलर्ट एवं सूचनाएँ",
    voice: "वॉइस सहायक",
  },
  "mr-IN": {
    overview: "आढावा आणि देखरेख",
    historical: "ऐतिहासिक नोंदी",
    trends: "धोका आणि विसंगती विश्लेषण",
    vision: "दृश्य पडताळणी",
    spatial: "गाव नकाशा आणि क्लस्टर",
    whatsapp: "सतर्कता आणि सूचना",
    voice: "व्हॉइस सहाय्यक",
  },
};

const API_BASE = import.meta.env.VITE_API_BASE ?? (import.meta.env.DEV ? "http://localhost:8000" : "");

const INITIAL_VILLAGES = [
  {
    id: "VIL-001",
    name: "Village A - Borewell 1 (Live Node)",
    location: "Khed Sub-district",
    coords: { lat: 18.8522, lng: 73.9105 },
    population: 2450,
    waterSource: "Deep Borewell (120m)",
    tds: 312.00,
    ph: null,
    turbidity: 2.450,
    tdsUnit: "ppm",
    tdsStatus: "UNCALIBRATED",
    turbidityUnit: "V (uncalibrated optical reading)",
    turbidityStatus: "UNCALIBRATED_OPTICAL",
    phSource: "Manual (not paired with sensors) • Drinking water mean",
    dataSource: "Live ESP32 + MongoDB",
    status: "Insufficient data – Unverified",
    anomalyType: "Awaiting Calibrated NTU",
    anomalyScore: null,
    daysToUnsafe: "Unavailable (Uncalibrated)",
    shap: [],
    history: [],
    forecast: [],
    lastUpdated: "Waiting for backend..."
  },
  {
    id: "VIL-002",
    name: "Village B - Hand Pump 2 (Synthetic Demo)",
    location: "Shirur Sub-district",
    coords: { lat: 18.8256, lng: 74.1534 },
    population: 1820,
    waterSource: "Shallow Aquifer Hand Pump",
    tds: 1280,
    ph: 9.2,
    turbidity: 14.2,
    tdsUnit: "ppm",
    tdsStatus: "SYNTHETIC_DEMO",
    turbidityUnit: "NTU",
    turbidityStatus: "SYNTHETIC_DEMO",
    phSource: "Synthetic Demo Value",
    dataSource: "Synthetic Demo",
    status: "UNSAFE",
    anomalyType: "Sudden Spike",
    anomalyScore: 0.91,
    daysToUnsafe: "0 Days (Immediate Risk)",
    shap: [
      { param: "TDS", pct: 54, impact: "1280 ppm (Exceeds 500 mg/L)", direction: "negative" },
      { param: "Turbidity", pct: 32, impact: "14.2 NTU (Exceeds 1 NTU)", direction: "negative" },
      { param: "pH", pct: 14, impact: "9.2 pH (Outside 6.5-8.5)", direction: "negative" }
    ],
    history: [
      { day: "T-6", tds: 410 }, { day: "T-5", tds: 430 }, { day: "T-4", tds: 520 },
      { day: "T-3", tds: 780 }, { day: "T-2", tds: 990 }, { day: "T-1", tds: 1150 }, { day: "T-0", tds: 1280 }
    ],
    forecast: [
      { day: "+1", tds: 1350 }, { day: "+2", tds: 1410 }, { day: "+3", tds: 1480 }
    ],
    lastUpdated: "Synthetic Demo"
  },
  {
    id: "VIL-003",
    name: "Village C - Well 3 (Synthetic Demo)",
    location: "Haveli Sub-district",
    coords: { lat: 18.5204, lng: 73.8567 },
    population: 3100,
    waterSource: "Open Community Dug Well",
    tds: 680,
    ph: 8.2,
    turbidity: 6.2,
    tdsUnit: "ppm",
    tdsStatus: "SYNTHETIC_DEMO",
    turbidityUnit: "NTU",
    turbidityStatus: "SYNTHETIC_DEMO",
    phSource: "Synthetic Demo Value",
    dataSource: "Synthetic Demo",
    status: "CAUTION",
    anomalyType: "Gradual Drift",
    anomalyScore: 0.65,
    daysToUnsafe: "3.5 Days (Simulated)",
    shap: [
      { param: "TDS", pct: 48, impact: "680 ppm (Moderate)", direction: "negative" },
      { param: "Turbidity", pct: 36, impact: "6.2 NTU (Moderate)", direction: "negative" },
      { param: "pH", pct: 16, impact: "8.2 pH (Within 6.5-8.5)", direction: "positive" }
    ],
    history: [
      { day: "T-6", tds: 510 }, { day: "T-5", tds: 540 }, { day: "T-4", tds: 570 },
      { day: "T-3", tds: 600 }, { day: "T-2", tds: 630 }, { day: "T-1", tds: 660 }, { day: "T-0", tds: 680 }
    ],
    forecast: [
      { day: "+1", tds: 740 }, { day: "+2", tds: 810 }, { day: "+3", tds: 920 }
    ],
    lastUpdated: "Synthetic Demo"
  },
  {
    id: "VIL-004",
    name: "Village D - River Intake 1 (Synthetic Demo)",
    location: "Mulshi Sub-district",
    coords: { lat: 18.5029, lng: 73.5132 },
    population: 1450,
    waterSource: "Mula River Surface Intake",
    tds: 1140,
    ph: 5.4,
    turbidity: 18.5,
    tdsUnit: "ppm",
    tdsStatus: "SYNTHETIC_DEMO",
    turbidityUnit: "NTU",
    turbidityStatus: "SYNTHETIC_DEMO",
    phSource: "Synthetic Demo Value",
    dataSource: "Synthetic Demo",
    status: "UNSAFE",
    anomalyType: "Sudden Spike",
    anomalyScore: 0.94,
    daysToUnsafe: "0 Days (Immediate Risk)",
    shap: [
      { param: "Turbidity", pct: 46, impact: "18.5 NTU (Exceeds limit)", direction: "negative" },
      { param: "pH", pct: 34, impact: "5.4 pH (Acidic)", direction: "negative" },
      { param: "TDS", pct: 20, impact: "1140 ppm (Exceeds limit)", direction: "negative" }
    ],
    history: [
      { day: "T-6", tds: 380 }, { day: "T-5", tds: 390 }, { day: "T-4", tds: 420 },
      { day: "T-3", tds: 650 }, { day: "T-2", tds: 890 }, { day: "T-1", tds: 1020 }, { day: "T-0", tds: 1140 }
    ],
    forecast: [
      { day: "+1", tds: 1200 }, { day: "+2", tds: 1260 }, { day: "+3", tds: 1310 }
    ],
    lastUpdated: "Synthetic Demo"
  },
  {
    id: "VIL-005",
    name: "Village E - School Tank (Synthetic Demo)",
    location: "Junnar Sub-district",
    coords: { lat: 19.2064, lng: 73.8761 },
    population: 920,
    waterSource: "Rooftop Rainwater + RO Filter",
    tds: 220,
    ph: 7.1,
    turbidity: 0.8,
    tdsUnit: "ppm",
    tdsStatus: "SYNTHETIC_DEMO",
    turbidityUnit: "NTU",
    turbidityStatus: "SYNTHETIC_DEMO",
    phSource: "Synthetic Demo Value",
    dataSource: "Synthetic Demo",
    status: "SAFE",
    anomalyType: "Normal Baseline",
    anomalyScore: 0.02,
    daysToUnsafe: "14+ Days (Stable)",
    shap: [
      { param: "TDS", pct: 40, impact: "220 ppm (Normal)", direction: "positive" },
      { param: "pH", pct: 35, impact: "7.1 pH (Optimal)", direction: "positive" },
      { param: "Turbidity", pct: 25, impact: "0.8 NTU (Clear)", direction: "positive" }
    ],
    history: [
      { day: "T-6", tds: 215 }, { day: "T-5", tds: 218 }, { day: "T-4", tds: 220 },
      { day: "T-3", tds: 219 }, { day: "T-2", tds: 222 }, { day: "T-1", tds: 221 }, { day: "T-0", tds: 220 }
    ],
    forecast: [
      { day: "+1", tds: 221 }, { day: "+2", tds: 222 }, { day: "+3", tds: 223 }
    ],
    lastUpdated: "Synthetic Demo"
  },
  ...[
    ["VIL-006", "Baramati - Canal Intake", "Baramati Sub-district", 18.1514, 74.5772, 4100, "Canal", 480, 7.6, 2.4, "SAFE", "Normal Baseline", 0.05],
    ["VIL-007", "Indapur - Borewell 4", "Indapur Sub-district", 18.1136, 75.0252, 1950, "Borewell", 890, 8.3, 4.8, "CAUTION", "Gradual Drift", 0.58],
    ["VIL-008", "Daund - River Pump", "Daund Sub-district", 18.4650, 74.5790, 2700, "Bhima River", 1320, 9.0, 12.1, "UNSAFE", "Sudden Spike", 0.89],
    ["VIL-009", "Purandar - Dug Well", "Purandar Sub-district", 18.2820, 74.0270, 1600, "Dug Well", 390, 7.3, 1.5, "SAFE", "Normal Baseline", 0.03],
    ["VIL-010", "Bhor - Tank Supply", "Bhor Sub-district", 18.1490, 73.8430, 1180, "Overhead Tank", 295, 7.1, 1.1, "SAFE", "Normal Baseline", 0.02],
    ["VIL-011", "Velhe - Spring Source", "Velhe Sub-district", 18.2990, 73.6350, 840, "Hill Spring", 185, 6.9, 0.9, "SAFE", "Normal Baseline", 0.01],
    ["VIL-012", "Maval - Hand Pump 5", "Maval Sub-district", 18.7580, 73.5410, 2100, "Hand Pump", 720, 8.1, 5.9, "CAUTION", "Gradual Drift", 0.61],
    ["VIL-013", "Ambegaon - Well 2", "Ambegaon Sub-district", 19.0410, 73.8350, 1750, "Community Well", 440, 7.4, 2.0, "SAFE", "Normal Baseline", 0.04],
    ["VIL-014", "Saswad - Borewell 2", "Purandar Sub-district", 18.3440, 74.0310, 2300, "Borewell", 1190, 8.8, 9.4, "UNSAFE", "Sudden Spike", 0.86],
    ["VIL-015", "Talegaon - Lake Intake", "Maval Sub-district", 18.7370, 73.6750, 3400, "Lake Intake", 560, 7.9, 4.1, "CAUTION", "Slow Drift", 0.44],
    ["VIL-016", "Chakan - Industrial Edge", "Khed Sub-district", 18.7606, 73.8636, 4800, "Borewell", 1450, 9.3, 15.6, "UNSAFE", "Sudden Spike", 0.93],
    ["VIL-017", "Lonavala - Filter Plant", "Maval Sub-district", 18.7557, 73.4091, 2900, "Filtered Supply", 210, 7.0, 0.7, "SAFE", "Normal Baseline", 0.02],
    ["VIL-018", "Jejuri - Temple Well", "Purandar Sub-district", 18.2738, 74.1605, 1900, "Open Well", 640, 8.0, 3.8, "CAUTION", "Gradual Drift", 0.52],
    ["VIL-019", "Narayangaon - Pump 3", "Junnar Sub-district", 19.1200, 73.9720, 2600, "Hand Pump", 355, 7.2, 1.4, "SAFE", "Normal Baseline", 0.03],
    ["VIL-020", "Manchar - Borewell 6", "Ambegaon Sub-district", 19.0040, 73.9430, 3150, "Borewell", 1080, 5.7, 11.2, "UNSAFE", "Sudden Spike", 0.88]
  ].map(([id, name, location, lat, lng, population, waterSource, tds, ph, turbidity, status, anomalyType, anomalyScore]) => ({
    id, name: `${name} (Synthetic Demo)`, location, coords: { lat, lng }, population, waterSource,
    tds, ph, turbidity, tdsUnit: "ppm", tdsStatus: "SYNTHETIC_DEMO", turbidityUnit: "NTU",
    turbidityStatus: "SYNTHETIC_DEMO", phSource: "Synthetic Demo Value", dataSource: "Synthetic Demo",
    status, anomalyType, anomalyScore,
    daysToUnsafe: status === "UNSAFE" ? "0 Days (Simulated)" : status === "CAUTION" ? "4.0 Days (Simulated)" : "14+ Days (Stable)",
    shap: [
      { param: "TDS", pct: 45, impact: `${tds} ppm`, direction: tds > 500 ? "negative" : "positive" },
      { param: "Turbidity", pct: 35, impact: `${turbidity} NTU`, direction: turbidity > 5 ? "negative" : "positive" },
      { param: "pH", pct: 20, impact: `${ph} pH`, direction: (ph < 6.5 || ph > 8.5) ? "negative" : "positive" }
    ],
    history: [{ day: "T-2", tds: Math.max(100, tds - 40) }, { day: "T-1", tds: Math.max(100, tds - 20) }, { day: "T-0", tds }],
    forecast: [{ day: "+1", tds: tds + 15 }, { day: "+2", tds: tds + 30 }, { day: "+3", tds: tds + 45 }],
    lastUpdated: "Synthetic Demo"
  }))
];

function formatIST(isoStr) {
  if (!isoStr) return "Unavailable";
  const raw = (isoStr.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(isoStr)) ? isoStr : `${isoStr}Z`;
  return new Date(raw).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }) + " IST";
}

function statusPillClass(status) {
  if (status === "SAFE" || status === "Resolved") return "status-pill-normal";
  if (status === "CAUTION" || status === "Pending" || status === "Acknowledged") return "status-pill-caution";
  if (status === "UNSAFE" || status === "Escalated") return "status-pill-critical";
  return "status-pill-neutral";
}

export default function App() {
  const [authToken, setAuthToken] = useState(() => localStorage.getItem("jaldrishti_token") || "");
  const [authUser, setAuthUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [isSignupMode, setIsSignupMode] = useState(false);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [demoAccounts, setDemoAccounts] = useState([]);

  useEffect(() => {
    fetch(`${API_BASE}/api/auth/demo-accounts`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.enabled && Array.isArray(d.accounts)) setDemoAccounts(d.accounts);
      })
      .catch(() => {});
  }, []);

  const handleDemoLogin = async (roleKey) => {
    setLoginError("");
    try {
      const res = await fetch(`${API_BASE}/api/auth/demo-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: roleKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.detail || "Demo login failed");
        return;
      }
      setAuthToken(data.access_token);
      setAuthUser(data.user);
      setUserRole(data.user.role);
      setIsAuthenticated(true);
    } catch {
      setLoginError("Backend unreachable. Start FastAPI server to authenticate.");
    }
  };

  const [villages, setVillages] = useState(INITIAL_VILLAGES);
  const [selectedVillageId, setSelectedVillageId] = useState("VIL-001");
  const [currentTab, setCurrentTab] = useState("overview");
  const [appMode, setAppMode] = useState("physical"); // "physical" | "simulation"
  const [currentLang, setCurrentLang] = useState("en");

  const [backendOnline, setBackendOnline] = useState(false);
  const [apiWarning, setApiWarning] = useState(null);
  const [sensorStale, setSensorStale] = useState(true);
  const [villageSearch, setVillageSearch] = useState("");
  const [villagePage, setVillagePage] = useState(1);
  const [historicalReadings, setHistoricalReadings] = useState([]);
  const [manualPhList, setManualPhList] = useState([]);
  const [phFilter, setPhFilter] = useState("ALL");
  const [newPhForm, setNewPhForm] = useState({ sample_id: "", sample_type: "Drinking water", ph_value: "", location: "Bench Test (Pune Lab)" });
  const [partialScreening, setPartialScreening] = useState(null);
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [federatedClusters, setFederatedClusters] = useState([]);
  const [toastMessage, setToastMessage] = useState(null);

  const [isDispatchingAlert, setIsDispatchingAlert] = useState(false);
  const [demoEscalation60s, setDemoEscalation60s] = useState(true);
  const [selectedAlertCode, setSelectedAlertCode] = useState("");
  const [showAddVillage, setShowAddVillage] = useState(false);
  const [newVillageForm, setNewVillageForm] = useState({ name: "", location: "", water_source: "Borewell", lat: "", lng: "", population: "" });
  const [actionForm, setActionForm] = useState({ corrective_action: "", inspection_remarks: "", evidence_note: "", gps_coords: "" });
  const [supervisorRemarks, setSupervisorRemarks] = useState("");
  const [verificationFile, setVerificationFile] = useState(null);
  const [verificationImagePreview, setVerificationImagePreview] = useState(null);
  const [verificationResult, setVerificationResult] = useState(null);
  const [isAnalyzingVisual, setIsAnalyzingVisual] = useState(false);

  const [voiceLang, setVoiceLang] = useState("en-IN");
  const [voiceTranscript, setVoiceTranscript] = useState("Press 'Start Voice Query' and speak.");
  const [voiceResponse, setVoiceResponse] = useState("Ready.");
  const [isListening, setIsListening] = useState(false);

  const chartCanvasRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const t = (key) => (translations[currentLang] && translations[currentLang][key]) || key;
  const selectedVillage = villages.find(v => v.id === selectedVillageId) || villages[0];

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Restore session from JWT token on mount
  useEffect(() => {
    if (!authToken) return;
    fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${authToken}` }
    })
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(u => {
        setAuthUser(u);
        setUserRole(u.role);
      })
      .catch(() => {
        localStorage.removeItem("jaldrishti_token");
        setAuthToken("");
        setAuthUser(null);
        setUserRole(null);
      });
  }, [authToken]);

  const handleLogout = async () => {
    if (authToken) {
      try {
        await fetch(`${API_BASE}/api/auth/logout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${authToken}` }
        });
      } catch {}
    }
    localStorage.removeItem("jaldrishti_token");
    setAuthToken("");
    setAuthUser(null);
    setUserRole(null);
  };

  // Poll backend health, latest reading, historical readings, alerts, and federated simulation
  useEffect(() => {
    const fetchAll = async () => {
      try {
        const hRes = await fetch(`${API_BASE}/api/health`);
        setBackendOnline(hRes.ok);
        if (hRes.ok) setApiWarning(null);
      } catch {
        setBackendOnline(false);
        setApiWarning("Backend unreachable — displaying last cached readings.");
      }

      try {
        const latestRes = await fetch(`${API_BASE}/api/readings/latest`);
        if (latestRes.ok) {
          const data = await latestRes.json();
          const istTime = formatIST(data.timestamp);
          const rawTs = (data.timestamp && (data.timestamp.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(data.timestamp))) ? data.timestamp : `${data.timestamp}Z`;
          const ageSec = data.timestamp ? (Date.now() - new Date(rawTs).getTime()) / 1000 : 9999;
          setSensorStale(ageSec > 30);
          const tUnit = data.turbidity_unit === "NTU" ? "NTU" : "V (uncalibrated optical reading)";
          setVillages(prev => prev.map(v => {
            if (v.id !== "VIL-001") return v;
            return {
              ...v,
              tds: data.tds ?? v.tds,
              turbidity: data.turbidity ?? v.turbidity,
              tdsUnit: data.tds_unit || "ppm",
              tdsStatus: data.tds_status || "LIVE",
              turbidityUnit: tUnit,
              turbidityStatus: data.turbidity_status || "UNCALIBRATED_OPTICAL",
              lastUpdated: istTime
            };
          }));

          // Run deterministic partial screening for VIL-001
          try {
            const scrRes = await fetch(`${API_BASE}/api/screening/partial`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                village_id: "VIL-001",
                tds: data.tds,
                tds_status: data.tds_status,
                ph: null,
                ph_is_verified: false,
                turbidity: data.turbidity,
                turbidity_unit: data.turbidity_unit,
                turbidity_status: data.turbidity_status
              })
            });
            if (scrRes.ok) {
              const scrData = await scrRes.json();
              setPartialScreening(scrData);
              const mappedStatus = scrData.screening_status === "Exceeds reference limits"
                ? "Preliminary: Outside Reference Limits"
                : scrData.screening_status === "Caution"
                ? "Preliminary: Within Reference Limits"
                : scrData.screening_status === "Within reference limits"
                ? "Preliminary: Within Reference Limits"
                : "Insufficient Valid Measurements";
              setVillages(prev => prev.map(v => v.id === "VIL-001" ? { ...v, status: mappedStatus } : v));
            }
          } catch {}
        }
      } catch {}

      try {
        const phRes = await fetch(`${API_BASE}/api/manual-ph/`);
        if (phRes.ok) setManualPhList(await phRes.json());
      } catch {}

      try {
        const vRes = await fetch(`${API_BASE}/api/villages/`);
        if (vRes.ok) {
          const dbVillages = await vRes.json();
          if (dbVillages.length > 0) {
            setVillages(prev => {
              const existingIds = new Set(prev.map(v => v.id));
                  const mapped = dbVillages
                .filter(dv => !existingIds.has(dv.id))
                .map(dv => ({
                  ...dv,
                  tds: null, ph: null, turbidity: null, tdsUnit: "ppm", tdsStatus: "AWAITING_SENSOR",
                  turbidityUnit: "V (uncalibrated optical reading)", turbidityStatus: "AWAITING_SENSOR",
                  phSource: "Manual (not paired with sensors)", dataSource: "PHYSICAL (Registered)",
                  status: "Awaiting Sensor Connection", anomalyType: "Awaiting Readings", anomalyScore: null,
                  daysToUnsafe: "Awaiting Data", shap: [], history: [], forecast: [], lastUpdated: "Awaiting Sensor Connection"
                }));
              return mapped.length > 0 ? [...prev, ...mapped] : prev;
            });
          }
        }
      } catch {}

      try {
        const histRes = await fetch(`${API_BASE}/api/readings/?limit=20`);
        if (histRes.ok) {
          const histData = await histRes.json();
          setHistoricalReadings(histData || []);
        }
      } catch {}

      try {
        if (authToken) {
          const alertRes = await fetch(`${API_BASE}/api/alerts/status`, {
            headers: { Authorization: `Bearer ${authToken}` }
          });
          if (alertRes.status === 401) {
            handleLogout();
          } else if (alertRes.ok) {
            setRecentAlerts(await alertRes.json());
          }
        }
      } catch {}

      try {
        const fedRes = await fetch(`${API_BASE}/api/federated/run`);
        if (fedRes.ok) {
          const fedData = await fedRes.json();
          setFederatedClusters(fedData.clusters || []);
        }
      } catch {}
    };

    fetchAll();
    const timer = setInterval(fetchAll, 5000);
    return () => clearInterval(timer);
  }, []);

  // Chart.js for historical + forecast trends (or Preliminary Live Trend in physical mode)
  useEffect(() => {
    if (currentTab !== "trends" || !chartCanvasRef.current || typeof Chart === "undefined") return;
    const ctx = chartCanvasRef.current;

    if (appMode === "physical") {
      const validLive = [...historicalReadings]
        .filter(r => r.tds !== undefined && r.tds !== null && !["ZERO_FLOOR_OR_IN_AIR", "OUT_OF_RANGE"].includes(r.tds_status))
        .reverse();
      if (validLive.length === 0) return;
      const labels = validLive.map(r => formatIST(r.timestamp).slice(12, 20));
      const tdsData = validLive.map(r => Number(r.tds));
      if (chartInstanceRef.current) chartInstanceRef.current.destroy();
      chartInstanceRef.current = new Chart(ctx, {
        type: "line",
        data: {
          labels,
          datasets: [{
            label: "Recent Live TDS (ppm)",
            data: tdsData,
            borderColor: "#17365D",
            borderWidth: 2,
            fill: false,
            tension: 0.2
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { y: { title: { display: true, text: "TDS (ppm)" } } }
        }
      });
      return () => { if (chartInstanceRef.current) chartInstanceRef.current.destroy(); };
    }

    const historyDays = selectedVillage.history.map(h => h.day);
    const forecastDays = selectedVillage.forecast.map(f => f.day);
    const labels = [...historyDays, ...forecastDays];
    const tdsHistory = selectedVillage.history.map(h => h.tds);
    const tdsForecast = selectedVillage.forecast.map(f => f.tds);

    if (labels.length === 0) return;

    if (chartInstanceRef.current) chartInstanceRef.current.destroy();
    chartInstanceRef.current = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Historical TDS (ppm)",
            data: [...tdsHistory, ...Array(forecastDays.length).fill(null)],
            borderColor: "#17365D",
            borderWidth: 2,
            fill: false,
            tension: 0.2
          },
          {
            label: "Simulated Forecast (ppm)",
            data: [...Array(Math.max(0, tdsHistory.length - 1)).fill(null), tdsHistory[tdsHistory.length - 1], ...tdsForecast],
            borderColor: "#2563A6",
            borderWidth: 2,
            borderDash: [5, 5],
            fill: false,
            tension: 0.2
          },
          {
            label: "BIS Acceptable (500 mg/L)",
            data: Array(labels.length).fill(500),
            borderColor: "#287A48",
            borderWidth: 1,
            borderDash: [3, 3],
            pointRadius: 0,
            fill: false
          },
          {
            label: "BIS Conditional Permissible (2000 mg/L)",
            data: Array(labels.length).fill(2000),
            borderColor: "#B42318",
            borderWidth: 1,
            borderDash: [3, 3],
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { title: { display: true, text: "TDS (ppm)" } }
        }
      }
    });
    return () => {
      if (chartInstanceRef.current) chartInstanceRef.current.destroy();
    };
  }, [currentTab, selectedVillage, appMode, historicalReadings]);

  // Leaflet map for Village Monitoring with colored status markers & red cluster corridor
  useEffect(() => {
    if (currentTab !== "spatial" || !mapContainerRef.current || typeof L === "undefined") return;
    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current).setView([18.75, 73.85], 9);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: "OpenStreetMap"
      }).addTo(map);
      const unsafeCoords = [];
      villages.forEach(v => {
        const color = v.status === "SAFE" ? "#287A48" : v.status === "CAUTION" ? "#B7791F" : v.status === "UNSAFE" ? "#B42318" : "#64748B";
        if (v.status === "UNSAFE") unsafeCoords.push([v.coords.lat, v.coords.lng]);
        L.circleMarker([v.coords.lat, v.coords.lng], {
          radius: 9,
          fillColor: color,
          color: "#FFFFFF",
          weight: 2,
          opacity: 1,
          fillOpacity: 0.9
        })
          .addTo(map)
          .bindPopup(`<b>${v.name}</b><br/>Status: <b>${v.status}</b><br/>TDS: ${v.tds} ${v.tdsUnit}`);
      });
      if (unsafeCoords.length >= 2) {
        L.polyline(unsafeCoords, { color: "#B42318", weight: 3, dashArray: "6, 6" })
          .addTo(map)
          .bindTooltip("Red Contamination Cluster Corridor", { permanent: true });
      }
      mapInstanceRef.current = map;
    } else {
      setTimeout(() => {
        if (mapInstanceRef.current) mapInstanceRef.current.invalidateSize();
      }, 150);
    }
  }, [currentTab, villages]);

  const [demoWhatsAppConfig, setDemoWhatsAppConfig] = useState({ enabled: false, village_id: "VIL-002" });
  const [adminUserForm, setAdminUserForm] = useState({ username: "", password: "", role: "officer", assigned_villages: "VIL-001" });
  const [adminUserMsg, setAdminUserMsg] = useState("");

  const fetchAlertsStatus = async () => {
    if (!authToken) return;
    try {
      const res = await fetch(`${API_BASE}/api/alerts/status`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const d = await res.json();
        const list = Array.isArray(d) ? d : (Array.isArray(d?.alerts) ? d.alerts : []);
        setRecentAlerts(list);
      }
    } catch {}
  };

  useEffect(() => {
    if (!authToken) return;
    fetchAlertsStatus();
    const id = setInterval(fetchAlertsStatus, 10000);
    return () => clearInterval(id);
  }, [authToken]);

  useEffect(() => {
    if (!authToken) return;
    fetch(`${API_BASE}/api/alerts/demo-config`, {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.enabled === "boolean") setDemoWhatsAppConfig(d);
      })
      .catch(() => {});
  }, [authToken]);

  const handleTriggerDemoWhatsApp = async () => {
    if (!authToken) return;
    setIsDispatchingAlert(true);
    try {
      const res = await fetch(`${API_BASE}/api/alerts/demo-whatsapp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          village: selectedVillage.dataSource === "SIMULATED" ? selectedVillage.id : demoWhatsAppConfig.village_id,
          demo_deadline_seconds: 60,
        }),
      });
      if (res.ok) {
        await fetchAlertsStatus();
      }
    } finally {
      setIsDispatchingAlert(false);
    }
  };

  const handleSendWhatsAppAlert = async () => {
    setIsDispatchingAlert(true);
    try {
      const qs = demoEscalation60s ? "?demo_deadline_seconds=60" : "";
      const res = await fetch(`${API_BASE}/api/alerts/dispatch${qs}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          village: selectedVillage.name,
          turbidity: selectedVillage.turbidity,
          tds: selectedVillage.tds,
          ph: selectedVillage.ph || 7.0,
          status: selectedVillage.status
        })
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Dispatch failed");
      }
      const d = await res.json();
      setSelectedAlertCode(d.alert_code);
      triggerToast(`Alert ${d.alert_code} dispatched (${d.delivery_mode}).`);
    } catch (e) {
      triggerToast(`Alert dispatch failed: ${e.message}`);
    } finally {
      setIsDispatchingAlert(false);
    }
  };

  const handleAnalyzeImage = async () => {
    if (!verificationFile) return;
    setIsAnalyzingVisual(true);
    const formData = new FormData();
    formData.append("file", verificationFile);
    try {
      const res = await fetch(`${API_BASE}/api/vision/analyze`, { method: "POST", body: formData });
      if (!res.ok) throw new Error("Vision analysis failed");
      setVerificationResult(await res.json());
    } catch (e) {
      triggerToast(e.message);
    } finally {
      setIsAnalyzingVisual(false);
    }
  };

  const latestManualPhForSelected = manualPhList.find(
    (p) => p.node_id === selectedVillage.id || p.location === selectedVillage.id
  ) || null;

  const startVoiceQuery = () => {
    if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
      setVoiceResponse("Web Speech API is not supported in this browser.");
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = voiceLang;
    rec.onstart = () => setIsListening(true);
    rec.onend = () => setIsListening(false);
    rec.onresult = (e) => {
      const text = e.results[0][0].transcript;
      setVoiceTranscript(text);
      const phDisplay = selectedVillage.dataSource === "SIMULATED"
        ? selectedVillage.ph
        : (latestManualPhForSelected ? Number(latestManualPhForSelected.ph_value).toFixed(2) : "Not measured");
      const ans = `${selectedVillage.name}: TDS is ${selectedVillage.tds} ${selectedVillage.tdsUnit}, manual pH is ${phDisplay}, status is ${selectedVillage.status}.`;
      setVoiceResponse(ans);
      if ("speechSynthesis" in window) {
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(ans));
      }
    };
    rec.start();
  };

  if (!userRole) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-4">
        <div className="w-full max-w-md portal-card p-6 space-y-5">
          <div className="border-b border-[#DCE2E8] pb-4 flex items-center gap-3">
            <svg className="w-9 h-9 text-[#17365D]" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
            </svg>
            <div>
              <h1 className="text-base font-bold text-[#202B38]">JalDrishti Portal</h1>
              <p className="text-xs text-[#64748B]">Rural Water Quality Monitoring System</p>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!loginUsername.trim() || !loginPassword.trim()) {
                setLoginError("Please enter both Officer/User ID and Password.");
                return;
              }
              setLoginError("");
              try {
                if (isSignupMode) {
                  const sRes = await fetch(`${API_BASE}/api/auth/signup`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ username: loginUsername.trim(), password: loginPassword })
                  });
                  const sData = await sRes.json();
                  if (!sRes.ok) { setLoginError(sData.detail || "Signup failed"); return; }
                }
                const lRes = await fetch(`${API_BASE}/api/auth/login`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ username: loginUsername.trim(), password: loginPassword })
                });
                const lData = await lRes.json();
                if (!lRes.ok) { setLoginError(lData.detail || "Invalid credentials"); return; }
                localStorage.setItem("jaldrishti_token", lData.access_token);
                setAuthToken(lData.access_token);
                setAuthUser(lData.user);
                setUserRole(lData.user.role);
              } catch {
                setLoginError("Backend unreachable. Start FastAPI server to authenticate.");
              }
            }}
            className="space-y-3"
          >
            {loginError && (
              <div className="p-2 rounded bg-[#FEF2F2] border border-[#FECACA] text-[#B42318] text-xs font-semibold">
                {loginError}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-[#202B38] mb-1">Officer / User ID</label>
              <input
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="e.g. officer@jaldrishti.in"
                className="w-full px-3 py-2 text-xs bg-white border border-[#DCE2E8] rounded focus:outline-none focus:border-[#2563A6]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202B38] mb-1">Password</label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3 py-2 text-xs bg-white border border-[#DCE2E8] rounded focus:outline-none focus:border-[#2563A6]"
              />
            </div>
            <button type="submit" className="w-full py-2 rounded bg-[#17365D] hover:bg-[#2563A6] text-white text-xs font-semibold">
              {isSignupMode ? "Create Citizen Account" : "Sign In"}
            </button>
          </form>

          {!isSignupMode && demoAccounts.length > 0 && (
            <div className="border-t border-[#DCE2E8] pt-3 space-y-2">
              <div className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wide text-center">
                Demo Login (JWT Authenticated)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => handleDemoLogin(acc.role)}
                    className="py-1.5 px-2 rounded border border-[#DCE2E8] bg-[#F8FAFC] hover:bg-[#EEF2F6] text-[#17365D] text-xs font-semibold cursor-pointer"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-[#DCE2E8] pt-3 text-center">
            <button
              type="button"
              onClick={() => { setIsSignupMode(!isSignupMode); setLoginError(""); }}
              className="text-xs font-semibold text-[#2563A6] underline"
            >
              {isSignupMode ? "Already have an account? Sign In" : "New user? Register Citizen Account"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#202B38] pb-10">
      <header className="bg-[#17365D] text-white border-b border-[#0F2642]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <svg className="w-8 h-8 text-white" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
            </svg>
            <div>
              <h1 className="text-lg font-bold tracking-tight">JalDrishti</h1>
              <p className="text-xs text-slate-300">Rural Water Quality Monitoring System</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex rounded border border-blue-400/40 overflow-hidden font-semibold">
              <button
                onClick={() => { setAppMode("physical"); setSelectedVillageId("VIL-001"); }}
                className={`px-2.5 py-1 ${appMode === "physical" ? "bg-white text-[#17365D]" : "bg-[#122B4A] text-slate-200"}`}
              >
                Physical Monitoring
              </button>
              <button
                onClick={() => { setAppMode("simulation"); setSelectedVillageId("VIL-002"); }}
                className={`px-2.5 py-1 ${appMode === "simulation" ? "bg-white text-[#17365D]" : "bg-[#122B4A] text-slate-200"}`}
              >
                AI Simulation
              </button>
            </div>
            <span className={`px-2.5 py-1 rounded font-semibold ${backendOnline ? "bg-[#287A48] text-white" : "bg-[#B42318] text-white"}`}>
              {backendOnline ? "API Connected" : "API Offline"}
            </span>

            <select
              value={currentLang}
              onChange={(e) => {
                const v = e.target.value;
                setCurrentLang(v);
                setVoiceLang(v === "hi" ? "hi-IN" : v === "mr" ? "mr-IN" : "en-IN");
              }}
              className="bg-[#2563A6] text-white px-2.5 py-1 rounded border border-blue-400/40 font-semibold"
            >
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="mr">Marathi</option>
            </select>

            <button
              onClick={handleLogout}
              className="px-3 py-1 rounded bg-white text-[#17365D] font-semibold hover:bg-slate-100"
            >
              {userRole === "admin" ? "Administrator" : userRole === "supervisor" ? "Supervisor" : userRole === "officer" ? "Village Officer" : "Citizen"} | Logout
            </button>
          </div>
        </div>

        <nav className="bg-[#122B4A] border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-6 overflow-x-auto text-xs">
            {[
              ["overview", (UI_TEXT[voiceLang] || UI_TEXT["en-IN"]).overview],
              ["historical", (UI_TEXT[voiceLang] || UI_TEXT["en-IN"]).historical],
              ["trends", (UI_TEXT[voiceLang] || UI_TEXT["en-IN"]).trends],
              ["vision", (UI_TEXT[voiceLang] || UI_TEXT["en-IN"]).vision],
              ["spatial", (UI_TEXT[voiceLang] || UI_TEXT["en-IN"]).spatial],
              ["whatsapp", (UI_TEXT[voiceLang] || UI_TEXT["en-IN"]).whatsapp],
              ["voice", (UI_TEXT[voiceLang] || UI_TEXT["en-IN"]).voice]
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => setCurrentTab(id)}
                className={`portal-tab py-3 whitespace-nowrap ${currentTab === id ? "active" : ""}`}
              >
                {label}
              </button>
            ))}
          </div>
        </nav>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        {apiWarning && (
          <div className="p-2.5 rounded border border-[#FDE68A] bg-[#FFFBEB] text-[#B7791F] text-xs font-semibold">
            {apiWarning}
          </div>
        )}
        {currentTab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 portal-card p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#DCE2E8] pb-2">
                <h2 className="text-base font-bold text-[#17365D]">
                  Monitoring Locations ({villages.filter(v => appMode === "physical" ? (v.id === "VIL-001" || v.dataSource === "Registered Village (MongoDB)") : v.id !== "VIL-001").length})
                </h2>
                {userRole !== "citizen" && (
                  <button
                    onClick={() => setShowAddVillage(!showAddVillage)}
                    className="px-2.5 py-1 rounded bg-[#17365D] text-white text-xs font-semibold"
                  >
                    {showAddVillage ? "Close" : "+ Add Village"}
                  </button>
                )}
              </div>
              {showAddVillage && userRole !== "citizen" && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await fetch(`${API_BASE}/api/villages/`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
                      body: JSON.stringify({
                        name: newVillageForm.name,
                        location: newVillageForm.location,
                        water_source: newVillageForm.water_source,
                        lat: parseFloat(newVillageForm.lat),
                        lng: parseFloat(newVillageForm.lng),
                        population: parseInt(newVillageForm.population, 10) || 1000
                      })
                    });
                    const d = await res.json();
                    if (!res.ok) { triggerToast(d.detail || "Failed to add village"); return; }
                    setVillages(prev => [...prev, {
                      ...d, tds: null, ph: null, turbidity: null, tdsUnit: "ppm", tdsStatus: "AWAITING_DATA",
                      turbidityUnit: "V (uncalibrated optical reading)", turbidityStatus: "AWAITING_DATA",
                      phSource: "Manual handheld pH meter (not paired with sensors)", dataSource: "Registered Village (MongoDB)",
                      status: "Awaiting Sensor Connection", anomalyType: "Awaiting Sensor Connection", anomalyScore: null,
                      daysToUnsafe: "Awaiting Data", shap: [], history: [], forecast: [], lastUpdated: "Awaiting Sensor Connection"
                    }]);
                    setNewVillageForm({ name: "", location: "", water_source: "Borewell", lat: "", lng: "", population: "" });
                    setShowAddVillage(false);
                    triggerToast(`Village ${d.name} (${d.id}) saved. Node ID: ${d.node_id} — configure ESP32 with node_id="${d.node_id}" to stream readings.`);
                  }}
                  className="p-3 rounded border border-[#DCE2E8] bg-[#F8FAFC] space-y-2 text-xs"
                >
                  <input type="text" required placeholder="Village Name (e.g. Village F - Well)" value={newVillageForm.name} onChange={(e) => setNewVillageForm({ ...newVillageForm, name: e.target.value })} className="w-full p-1.5 border border-[#DCE2E8] rounded bg-white" />
                  <input type="text" required placeholder="Sub-district / Location" value={newVillageForm.location} onChange={(e) => setNewVillageForm({ ...newVillageForm, location: e.target.value })} className="w-full p-1.5 border border-[#DCE2E8] rounded bg-white" />
                  <input type="text" required placeholder="Water Source" value={newVillageForm.water_source} onChange={(e) => setNewVillageForm({ ...newVillageForm, water_source: e.target.value })} className="w-full p-1.5 border border-[#DCE2E8] rounded bg-white" />
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[10px] font-semibold text-[#64748B] mb-0.5">Latitude</label>
                      <input type="number" step="0.0001" required placeholder="e.g. 18.65" value={newVillageForm.lat} onChange={(e) => setNewVillageForm({ ...newVillageForm, lat: e.target.value })} className="w-full p-1.5 border border-[#DCE2E8] rounded bg-white" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-[#64748B] mb-0.5">Longitude</label>
                      <input type="number" step="0.0001" required placeholder="e.g. 73.85" value={newVillageForm.lng} onChange={(e) => setNewVillageForm({ ...newVillageForm, lng: e.target.value })} className="w-full p-1.5 border border-[#DCE2E8] rounded bg-white" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-[#64748B] mb-0.5">Population</label>
                      <input type="number" required placeholder="e.g. 1200" value={newVillageForm.population} onChange={(e) => setNewVillageForm({ ...newVillageForm, population: e.target.value })} className="w-full p-1.5 border border-[#DCE2E8] rounded bg-white" />
                    </div>
                  </div>
                  <button type="submit" className="w-full py-1.5 rounded bg-[#287A48] text-white font-semibold">Save Village</button>
                </form>
              )}
              <div className="space-y-2">
                <input
                  type="text"
                  placeholder="Search village or sub-district..."
                  value={villageSearch}
                  onChange={(e) => { setVillageSearch(e.target.value); setVillagePage(1); }}
                  className="w-full p-2 text-xs border border-[#DCE2E8] rounded bg-[#F8FAFC]"
                />
              </div>
              <div className="space-y-2.5">
                {(() => {
                  const filtered = villages.filter(v => {
                    const modeMatch = appMode === "physical" ? (v.id === "VIL-001" || v.dataSource === "PHYSICAL (Registered)") : (v.dataSource === "Synthetic Demo");
                    const q = villageSearch.trim().toLowerCase();
                    const qMatch = !q || v.name.toLowerCase().includes(q) || v.location.toLowerCase().includes(q);
                    return modeMatch && qMatch;
                  });
                  const pageSize = 6;
                  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
                  const paged = filtered.slice((villagePage - 1) * pageSize, villagePage * pageSize);
                  return (
                    <>
                      {paged.map(v => {
                        const dotColor = v.status === "SAFE" ? "bg-[#287A48]" : v.status === "CAUTION" ? "bg-[#B7791F]" : v.status === "UNSAFE" ? "bg-[#B42318]" : "bg-[#64748B]";
                        return (
                          <button
                            key={v.id}
                            onClick={() => setSelectedVillageId(v.id)}
                            className={`w-full text-left p-3.5 rounded border text-sm transition cursor-pointer ${
                              v.id === selectedVillageId
                                ? "border-[#17365D] bg-[#EFF6FF] shadow-sm"
                                : "border-[#DCE2E8] bg-white hover:bg-[#F8FAFC] hover:border-[#2563A6]"
                            }`}
                          >
                            <div className="flex items-center justify-between font-bold text-[#202B38]">
                              <span className="flex items-center gap-2">
                                <span className={`w-2.5 h-2.5 rounded-full ${dotColor}`}></span>
                                {v.name}
                              </span>
                              <span className={`px-2.5 py-0.5 rounded text-xs font-semibold ${statusPillClass(v.status)}`}>
                                {v.status}
                              </span>
                            </div>
                            <div className="text-xs text-[#64748B] mt-1.5 flex justify-between">
                              <span>{v.location}</span>
                              <span className="font-medium">{v.dataSource}</span>
                            </div>
                          </button>
                        );
                      })}
                      {totalPages > 1 && (
                        <div className="flex items-center justify-between pt-2 text-xs text-[#64748B]">
                          <button disabled={villagePage <= 1} onClick={() => setVillagePage(p => p - 1)} className="px-2 py-1 border border-[#DCE2E8] rounded disabled:opacity-40">Prev</button>
                          <span>Page {villagePage} / {totalPages} ({filtered.length} nodes)</span>
                          <button disabled={villagePage >= totalPages} onClick={() => setVillagePage(p => p + 1)} className="px-2 py-1 border border-[#DCE2E8] rounded disabled:opacity-40">Next</button>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="lg:col-span-8 space-y-5">
              <div className="portal-card p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2E8] pb-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#17365D]">{selectedVillage.name}</h2>
                    <p className="text-sm text-[#64748B]">
                      {selectedVillage.location} | Source: {selectedVillage.waterSource}
                      {(userRole === "admin" || userRole === "officer") && ` | ID: ${selectedVillage.id} | Node: ${selectedVillage.node_id || selectedVillage.id}`}
                      {" | "}
                      {selectedVillage.id === "VIL-001"
                        ? (sensorStale ? `Sensor Offline / Last Recorded: ${selectedVillage.lastUpdated}` : `Live: ${selectedVillage.lastUpdated}`)
                        : `Updated: ${selectedVillage.lastUpdated}`}
                    </p>
                  </div>
                  <span className={`px-3.5 py-1.5 rounded text-sm font-bold ${statusPillClass(selectedVillage.status)}`}>
                    Status: {selectedVillage.status}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded border border-[#DCE2E8] bg-[#F8FAFC] space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-[#64748B] uppercase">TDS (Solids)</span>
                      {selectedVillage.tds === null ? (
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#F1F5F9] text-[#64748B]">Not measured</span>
                      ) : (
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${selectedVillage.tds > 1000 ? "status-pill-critical" : selectedVillage.tds > 500 ? "status-pill-caution" : "status-pill-normal"}`}>
                          {selectedVillage.tds > 1000 ? "Unsafe" : selectedVillage.tds > 500 ? "Caution" : "Safe"}
                        </span>
                      )}
                    </div>
                    <div className="text-3xl font-bold text-[#202B38]">
                      {selectedVillage.tds !== null ? Number(selectedVillage.tds).toFixed(2) : "N/A"} <span className="text-sm font-normal text-[#64748B]">{selectedVillage.tds !== null ? selectedVillage.tdsUnit : ""}</span>
                    </div>
                    {selectedVillage.tds !== null && (
                      <div className="w-full h-2.5 bg-[#E2E8F0] rounded overflow-hidden">
                      <div
                        className={`h-full ${selectedVillage.tds > 1000 ? "bg-[#B42318]" : selectedVillage.tds > 500 ? "bg-[#B7791F]" : "bg-[#287A48]"}`}
                        style={{ width: `${Math.min(100, (selectedVillage.tds / 1500) * 100)}%` }}
                      />
                    </div>
                    )}
                    <div className="text-xs text-[#64748B]">Status: {selectedVillage.tdsStatus} | Limit: 500 mg/L</div>
                  </div>

                  <div className="p-4 rounded border border-[#DCE2E8] bg-[#F8FAFC] space-y-2">
                    {(() => {
                      const displayPh = selectedVillage.dataSource === "SIMULATED"
                        ? selectedVillage.ph
                        : (latestManualPhForSelected ? Number(latestManualPhForSelected.ph_value) : null);
                      return (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#64748B] uppercase">pH (Manual)</span>
                            {displayPh !== null ? (
                              <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${(displayPh < 6.5 || displayPh > 8.5) ? "status-pill-critical" : "status-pill-normal"}`}>
                                {(displayPh < 6.5 || displayPh > 8.5) ? "Outside 6.5–8.5" : "Within 6.5–8.5"}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#F1F5F9] text-[#64748B]">Not measured</span>
                            )}
                          </div>
                          <div className="text-3xl font-bold text-[#202B38]">
                            {displayPh !== null ? Number(displayPh).toFixed(2) : "Not measured"} <span className="text-sm font-normal text-[#64748B]">{displayPh !== null ? "pH" : ""}</span>
                          </div>
                          {displayPh !== null && (
                            <div className="w-full h-2.5 bg-[#E2E8F0] rounded overflow-hidden">
                              <div
                                className={`h-full ${(displayPh < 6.5 || displayPh > 8.5) ? "bg-[#B42318]" : "bg-[#287A48]"}`}
                                style={{ width: `${Math.min(100, (displayPh / 14) * 100)}%` }}
                              />
                            </div>
                          )}
                          <div className="text-xs text-[#64748B]">
                            {selectedVillage.dataSource === "SIMULATED"
                              ? selectedVillage.phSource
                              : (latestManualPhForSelected
                                ? `Manual pH (${latestManualPhForSelected.sample_type}) · ${latestManualPhForSelected.timestamp_ist || "Recorded"}`
                                : "Manual handheld pH meter (not paired with sensors)")}
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  <div className="p-4 rounded border border-[#DCE2E8] bg-[#F8FAFC] space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-[#64748B] uppercase">Turbidity / Optical</span>
                      {selectedVillage.turbidity === null ? (
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#F1F5F9] text-[#64748B]">Not measured</span>
                      ) : (
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${selectedVillage.turbidityUnit === "V_uncalibrated" ? "status-pill-neutral" : selectedVillage.turbidity > 5 ? "status-pill-critical" : "status-pill-normal"}`}>
                          {selectedVillage.turbidityUnit === "V_uncalibrated" ? "Uncalibrated" : selectedVillage.turbidity > 5 ? "High" : "Clear"}
                        </span>
                      )}
                    </div>
                    <div className="text-3xl font-bold text-[#202B38]">
                      {selectedVillage.turbidity === null ? "N/A" : (selectedVillage.turbidityUnit !== "NTU" ? Number(selectedVillage.turbidity).toFixed(3) : Number(selectedVillage.turbidity).toFixed(2))} <span className="text-sm font-normal text-[#64748B]">{selectedVillage.turbidity !== null ? selectedVillage.turbidityUnit : ""}</span>
                    </div>
                    {selectedVillage.turbidityUnit === "NTU" && (
                      <div className="w-full h-2.5 bg-[#E2E8F0] rounded overflow-hidden">
                        <div
                          className={`h-full ${selectedVillage.turbidity > 5 ? "bg-[#B42318]" : "bg-[#287A48]"}`}
                          style={{ width: `${Math.min(100, (selectedVillage.turbidity / 20) * 100)}%` }}
                        />
                      </div>
                    )}
                    <div className="text-xs text-[#64748B]">
                      {selectedVillage.turbidityUnit !== "NTU"
                        ? "Note: Optical channel is uncalibrated; values may vary."
                        : "BIS IS 10500 Limit: 1 NTU"}
                    </div>
                  </div>
                </div>
              </div>

              <div className="portal-card p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#17365D] border-b border-[#DCE2E8] pb-2">
                  {selectedVillage.dataSource === "SIMULATED" ? "SHAP Feature Attribution" : "Preliminary Parameter Assessment"}
                </h3>
                {selectedVillage.shap.length === 0 ? (
                  (selectedVillage.tds === null && selectedVillage.turbidity === null) ? (
                    <div className="text-xs text-[#64748B]">Awaiting sensor connection — no measured parameters to assess.</div>
                  ) : (
                  <div className="space-y-2.5">
                    {(() => {
                      const tdsPct = Math.min(100, Math.round((Number(selectedVillage.tds || 0) / 500) * 100));
                      return (
                        <>
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-semibold text-[#202B38]">TDS</span>
                              <span className="text-[#64748B]">{Number(selectedVillage.tds).toFixed(2)} ppm ({tdsPct}% of 500 mg/L limit)</span>
                            </div>
                            <div className="w-full h-2 bg-[#E2E8F0] rounded overflow-hidden">
                              <div className="h-full bg-[#2563A6]" style={{ width: `${tdsPct}%` }} />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-semibold text-[#202B38]">pH (Manual)</span>
                              <span className="text-[#64748B]">Recorded separately in Manual pH Observations</span>
                            </div>
                            <div className="w-full h-2 bg-[#E2E8F0] rounded overflow-hidden">
                              <div className="h-full bg-[#287A48]" style={{ width: "50%" }} />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-semibold text-[#202B38]">Turbidity (Optical)</span>
                              <span className="text-[#64748B]">{Number(selectedVillage.turbidity).toFixed(3)} V (uncalibrated)</span>
                            </div>
                            <div className="w-full h-2 bg-[#E2E8F0] rounded overflow-hidden">
                              <div className="h-full bg-[#64748B]" style={{ width: `${Math.min(100, (Number(selectedVillage.turbidity || 0) / 5) * 100)}%` }} />
                            </div>
                          </div>
                          <p className="text-[11px] text-[#64748B] pt-1">
                            Note: Optical turbidity channel is uncalibrated; values may vary.
                          </p>
                        </>
                      );
                    })()}
                  </div>
                  )
                ) : (
                  <div className="space-y-2.5">
                    {selectedVillage.shap.map((s, i) => (
                      <div key={i} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-[#202B38]">{s.param}</span>
                          <span className="text-[#64748B]">{s.impact} ({s.pct}%)</span>
                        </div>
                        <div className="w-full h-2 bg-[#E2E8F0] rounded overflow-hidden">
                          <div
                            className="h-full bg-[#2563A6]"
                            style={{ width: `${s.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {currentTab === "historical" && (
          <div className="space-y-6">
          <div className="portal-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2E8] pb-3">
              <div>
                <h2 className="text-sm font-bold text-[#17365D]">MongoDB Historical Sensor Readings</h2>
                <p className="text-xs text-[#64748B]">Direct records from `/api/readings/` displayed in IST (UTC+05:30)</p>
              </div>
              <a
                href={`${API_BASE}/api/readings/export?limit=1000`}
                className="px-3 py-1.5 rounded bg-[#17365D] text-white text-xs font-semibold hover:bg-[#2563A6]"
              >
                Export CSV (UTC + IST)
              </a>
            </div>

            {historicalReadings.length === 0 ? (
              <p className="text-xs text-[#64748B]">No MongoDB readings loaded. Ensure backend and MongoDB are running.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#DCE2E8] bg-[#F5F7FA] text-[#202B38]">
                      <th className="p-2">Timestamp (IST)</th>
                      <th className="p-2">TDS</th>
                      <th className="p-2">TDS Status</th>
                      <th className="p-2">Turbidity / Optical</th>
                      <th className="p-2">Turbidity Status</th>
                      <th className="p-2">pH (Manual)</th>
                      <th className="p-2">Firmware</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historicalReadings.map((r, idx) => (
                      <tr key={r.id || idx} className="border-b border-[#DCE2E8]">
                        <td className="p-2 font-mono">{formatIST(r.timestamp)}</td>
                        <td className="p-2">{r.tds} {r.tds_unit || "ppm"}</td>
                        <td className="p-2">{r.tds_status || "LEGACY"}</td>
                        <td className="p-2">{r.turbidity} {r.turbidity_unit || "NTU"}</td>
                        <td className="p-2">{r.turbidity_status || "LEGACY"}</td>
                        <td className="p-2">{r.ph}</td>
                        <td className="p-2">{r.firmware_version || "legacy"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="portal-card p-5 space-y-4 mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2E8] pb-3">
              <div>
                <h2 className="text-sm font-bold text-[#17365D]">Manual pH Observations (Handheld Digital pH Meter)</h2>
                <p className="text-xs text-[#64748B]">Reference-buffer calibration: not performed | Stored in MongoDB `manual_ph_readings`</p>
              </div>
              <select
                value={phFilter}
                onChange={(e) => setPhFilter(e.target.value)}
                className="text-xs border border-[#DCE2E8] rounded px-2.5 py-1 bg-white font-semibold"
              >
                <option value="ALL">All Samples</option>
                <option value="Drinking water">Drinking water</option>
                <option value="Tap water">Tap water</option>
                <option value="Salt water">Salt water</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE2E8] bg-[#F5F7FA]">
                    <th className="p-2">Sample ID</th>
                    <th className="p-2">Sample Type</th>
                    <th className="p-2">Trial</th>
                    <th className="p-2">pH Value</th>
                    <th className="p-2">Location</th>
                    <th className="p-2">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {manualPhList.filter(p => phFilter === "ALL" || p.sample_type === phFilter).map((p, idx) => (
                    <tr key={p.id || idx} className="border-b border-[#DCE2E8]">
                      <td className="p-2 font-mono">{p.sample_id}</td>
                      <td className="p-2 font-semibold">{p.sample_type}</td>
                      <td className="p-2">{p.trial}</td>
                      <td className="p-2 font-bold">{Number(p.ph_value).toFixed(2)}</td>
                      <td className="p-2">{p.location}</td>
                      <td className="p-2 text-[#64748B]">{p.notes || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newPhForm.sample_id || !newPhForm.ph_value) return;
                const res = await fetch(`${API_BASE}/api/manual-ph/`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
                  body: JSON.stringify({ ...newPhForm, ph_value: parseFloat(newPhForm.ph_value), trial: 1 })
                });
                if (res.ok) {
                  const created = await res.json();
                  setManualPhList(prev => [created, ...prev]);
                  setNewPhForm({ ...newPhForm, sample_id: "", ph_value: "" });
                  triggerToast("Manual pH observation saved to MongoDB.");
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2 border-t border-[#DCE2E8]"
            >
              <input type="text" placeholder="Sample ID" value={newPhForm.sample_id} onChange={(e) => setNewPhForm({ ...newPhForm, sample_id: e.target.value })} className="px-2.5 py-1.5 text-xs border border-[#DCE2E8] rounded" />
              <select value={newPhForm.sample_type} onChange={(e) => setNewPhForm({ ...newPhForm, sample_type: e.target.value })} className="px-2.5 py-1.5 text-xs border border-[#DCE2E8] rounded">
                <option value="Drinking water">Drinking water</option>
                <option value="Tap water">Tap water</option>
                <option value="Salt water">Salt water</option>
              </select>
              <input type="number" step="0.01" placeholder="pH (e.g. 7.45)" value={newPhForm.ph_value} onChange={(e) => setNewPhForm({ ...newPhForm, ph_value: e.target.value })} className="px-2.5 py-1.5 text-xs border border-[#DCE2E8] rounded" />
              <input type="text" placeholder="Location" value={newPhForm.location} onChange={(e) => setNewPhForm({ ...newPhForm, location: e.target.value })} className="px-2.5 py-1.5 text-xs border border-[#DCE2E8] rounded" />
              <button type="submit" className="px-3 py-1.5 bg-[#17365D] text-white text-xs font-semibold rounded">Record pH</button>
            </form>
          </div>
          </div>
        )}

        {currentTab === "trends" && (
          appMode === "physical" ? (() => {
            const validLive = [...historicalReadings]
              .filter(r => r.tds !== undefined && r.tds !== null && !["ZERO_FLOOR_OR_IN_AIR", "OUT_OF_RANGE"].includes(r.tds_status))
              .reverse();
            const calibratedCount = validLive.filter(r => r.tds_status === "CALIBRATED").length;
            const spanHours = validLive.length >= 2
              ? (new Date(validLive[validLive.length - 1].timestamp).getTime() - new Date(validLive[0].timestamp).getTime()) / 3600000
              : 0;
            const latest = validLive.length > 0 ? Number(validLive[validLive.length - 1].tds) : null;
            const prev = validLive.length > 1 ? Number(validLive[validLive.length - 2].tds) : null;
            const delta = (latest !== null && prev !== null) ? (latest - prev) : null;
            const ma3 = validLive.length >= 3
              ? (validLive.slice(-3).reduce((s, r) => s + Number(r.tds), 0) / 3)
              : null;
            const trendLabel = delta === null ? "Insufficient Data" : Math.abs(delta) < 5 ? "Stable" : delta > 0 ? "Rising" : "Falling";

            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 portal-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between border-b border-[#DCE2E8] pb-2">
                    <h2 className="text-sm font-bold text-[#17365D]">
                      Preliminary Live Trend ({selectedVillage.name})
                    </h2>
                    <span className="text-xs font-semibold text-[#64748B]">
                      Calibrated: {calibratedCount}/14 | Span: {spanHours.toFixed(1)}/24.0 h needed for full forecast
                    </span>
                  </div>
                  {validLive.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No valid live TDS readings available yet.</p>
                  ) : (
                    <div className="h-72">
                      <canvas ref={chartCanvasRef}></canvas>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-4 portal-card p-5 space-y-3">
                  <h2 className="text-sm font-bold text-[#17365D] border-b border-[#DCE2E8] pb-2">
                    Preliminary Live Assessment
                  </h2>
                  <div className="text-xs space-y-2">
                    <div><span className="font-semibold">Latest TDS:</span> {latest !== null ? `${latest.toFixed(2)} ppm` : "N/A"}</div>
                    <div><span className="font-semibold">Previous TDS:</span> {prev !== null ? `${prev.toFixed(2)} ppm` : "N/A"}</div>
                    <div><span className="font-semibold">Delta:</span> {delta !== null ? `${delta >= 0 ? "+" : ""}${delta.toFixed(2)} ppm` : "N/A"}</div>
                    <div><span className="font-semibold">3-Reading Moving Avg:</span> {ma3 !== null ? `${ma3.toFixed(2)} ppm` : "N/A"}</div>
                    <div><span className="font-semibold">Short-Term Trend:</span> {trendLabel}</div>
                    <div className="pt-2 border-t border-[#DCE2E8]">
                      <span className="font-semibold">Manual pH:</span> {(selectedVillage.dataSource === "SIMULATED" ? selectedVillage.ph : (latestManualPhForSelected ? Number(latestManualPhForSelected.ph_value) : null)) !== null ? `${Number(selectedVillage.dataSource === "SIMULATED" ? selectedVillage.ph : latestManualPhForSelected.ph_value).toFixed(2)} pH` : "Not measured"} (Manually recorded)
                    </div>
                    <div>
                      <span className="font-semibold">Turbidity:</span> {Number(selectedVillage.turbidity).toFixed(3)} V (Observational optical voltage only; not used for prediction)
                    </div>
                  </div>
                </div>
              </div>
            );
          })() : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 portal-card p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#17365D] border-b border-[#DCE2E8] pb-2">
                Trend &amp; Simulated Forecast ({selectedVillage.name})
              </h2>
              {selectedVillage.history.length === 0 ? (
                <p className="text-xs text-[#64748B]">Forecasting is unavailable for {selectedVillage.name} until 14 calibrated readings are collected.</p>
              ) : (
                <div className="h-72">
                  <canvas ref={chartCanvasRef}></canvas>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 portal-card p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#17365D] border-b border-[#DCE2E8] pb-2">
                Anomaly Detection Status
              </h2>
              <div className="text-xs space-y-2">
                <div><span className="font-semibold">Classification:</span> {selectedVillage.anomalyType}</div>
                <div><span className="font-semibold">Reconstruction Error / Score:</span> {selectedVillage.anomalyScore !== null ? selectedVillage.anomalyScore : "N/A"}</div>
                <div><span className="font-semibold">Forecast Horizon:</span> 24h / 7d (Timestamp-Aware OLS)</div>
                <div><span className="font-semibold">Est. Crossing (500 mg/L):</span> {selectedVillage.daysToUnsafe}</div>
                <div><span className="font-semibold">Provenance:</span> {selectedVillage.dataSource}</div>
                <div><span className="font-semibold">Last Updated:</span> {selectedVillage.lastUpdated}</div>
                {selectedVillage.tdsStatus === "UNCALIBRATED" && (
                  <div className="p-2 rounded bg-[#FFFBEB] border border-[#FDE68A] text-[#B7791F]">
                    Provisional: Uncalibrated TDS estimate; requires physical calibration.
                  </div>
                )}
              </div>
            </div>
          </div>
          )
        )}

        {currentTab === "vision" && (
          <div className="space-y-6">
          <div className="portal-card p-5 max-w-2xl space-y-4">
            <h2 className="text-sm font-bold text-[#17365D] border-b border-[#DCE2E8] pb-2">
              Visual Water Sample Verification (OpenCV HSV Heuristic)
            </h2>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files[0];
                if (f) {
                  setVerificationFile(f);
                  setVerificationImagePreview(URL.createObjectURL(f));
                  setVerificationResult(null);
                }
              }}
              className="text-xs"
            />
            {verificationImagePreview && (
              <img src={verificationImagePreview} alt="Sample" className="w-full max-h-56 object-cover rounded border border-[#DCE2E8]" />
            )}
            <button
              onClick={handleAnalyzeImage}
              disabled={!verificationFile || isAnalyzingVisual}
              className="px-4 py-2 rounded bg-[#17365D] text-white text-xs font-semibold disabled:opacity-50"
            >
              {isAnalyzingVisual ? "Analyzing..." : "Analyze Image"}
            </button>
            {verificationResult && (
              <div className="p-3 rounded border border-[#DCE2E8] bg-[#F8FAFC] text-xs space-y-1">
                <div><b>Visual Class:</b> {verificationResult.visual_class}</div>
                <div><b>Confidence:</b> {verificationResult.confidence}%</div>
                <div><b>Description:</b> {verificationResult.description}</div>
              </div>
            )}
          </div>
          <div className="portal-card p-5 space-y-4 mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2E8] pb-3">
              <div>
                <h2 className="text-sm font-bold text-[#17365D]">Manual pH Observations (Handheld Digital pH Meter)</h2>
                <p className="text-xs text-[#64748B]">Reference-buffer calibration: not performed | Stored in MongoDB `manual_ph_readings`</p>
              </div>
              <select
                value={phFilter}
                onChange={(e) => setPhFilter(e.target.value)}
                className="text-xs border border-[#DCE2E8] rounded px-2.5 py-1 bg-white font-semibold"
              >
                <option value="ALL">All Samples</option>
                <option value="Drinking water">Drinking water</option>
                <option value="Tap water">Tap water</option>
                <option value="Salt water">Salt water</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE2E8] bg-[#F5F7FA]">
                    <th className="p-2">Sample ID</th>
                    <th className="p-2">Sample Type</th>
                    <th className="p-2">Trial</th>
                    <th className="p-2">pH Value</th>
                    <th className="p-2">Location</th>
                    <th className="p-2">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {manualPhList.filter(p => phFilter === "ALL" || p.sample_type === phFilter).map((p, idx) => (
                    <tr key={p.id || idx} className="border-b border-[#DCE2E8]">
                      <td className="p-2 font-mono">{p.sample_id}</td>
                      <td className="p-2 font-semibold">{p.sample_type}</td>
                      <td className="p-2">{p.trial}</td>
                      <td className="p-2 font-bold">{Number(p.ph_value).toFixed(2)}</td>
                      <td className="p-2">{p.location}</td>
                      <td className="p-2 text-[#64748B]">{p.notes || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newPhForm.sample_id || !newPhForm.ph_value) return;
                const res = await fetch(`${API_BASE}/api/manual-ph/`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
                  body: JSON.stringify({ ...newPhForm, ph_value: parseFloat(newPhForm.ph_value), trial: 1 })
                });
                if (res.ok) {
                  const created = await res.json();
                  setManualPhList(prev => [created, ...prev]);
                  setNewPhForm({ ...newPhForm, sample_id: "", ph_value: "" });
                  triggerToast("Manual pH observation saved to MongoDB.");
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2 border-t border-[#DCE2E8]"
            >
              <input type="text" placeholder="Sample ID" value={newPhForm.sample_id} onChange={(e) => setNewPhForm({ ...newPhForm, sample_id: e.target.value })} className="px-2.5 py-1.5 text-xs border border-[#DCE2E8] rounded" />
              <select value={newPhForm.sample_type} onChange={(e) => setNewPhForm({ ...newPhForm, sample_type: e.target.value })} className="px-2.5 py-1.5 text-xs border border-[#DCE2E8] rounded">
                <option value="Drinking water">Drinking water</option>
                <option value="Tap water">Tap water</option>
                <option value="Salt water">Salt water</option>
              </select>
              <input type="number" step="0.01" placeholder="pH (e.g. 7.45)" value={newPhForm.ph_value} onChange={(e) => setNewPhForm({ ...newPhForm, ph_value: e.target.value })} className="px-2.5 py-1.5 text-xs border border-[#DCE2E8] rounded" />
              <input type="text" placeholder="Location" value={newPhForm.location} onChange={(e) => setNewPhForm({ ...newPhForm, location: e.target.value })} className="px-2.5 py-1.5 text-xs border border-[#DCE2E8] rounded" />
              <button type="submit" className="px-3 py-1.5 bg-[#17365D] text-white text-xs font-semibold rounded">Record pH</button>
            </form>
          </div>
          </div>
        )}

        {currentTab === "spatial" && (
          <div className="portal-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between border-b border-[#DCE2E8] pb-2">
              <h2 className="text-sm font-bold text-[#17365D]">Village Monitoring Map &amp; Federated Clusters (Simulated)</h2>
              <span className="text-xs font-semibold text-[#64748B]">
                Simulated FedAvg Clusters: {federatedClusters.length}
              </span>
            </div>
            <div ref={mapContainerRef} className="h-96 w-full rounded border border-[#DCE2E8]"></div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE2E8] bg-[#F5F7FA]">
                    <th className="p-2">Node</th>
                    <th className="p-2">Location (Pune District)</th>
                    <th className="p-2">Coordinates</th>
                    <th className="p-2">Provenance</th>
                    <th className="p-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {villages.map(v => (
                    <tr key={v.id} className="border-b border-[#DCE2E8]">
                      <td className="p-2 font-semibold">{v.name}</td>
                      <td className="p-2">{v.location}</td>
                      <td className="p-2 font-mono">{v.coords.lat}, {v.coords.lng}</td>
                      <td className="p-2">{v.dataSource}</td>
                      <td className="p-2">{v.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {currentTab === "whatsapp" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {userRole === "admin" && (
                <div className="lg:col-span-5 portal-card p-5 space-y-4">
                  <div className="border-b border-[#DCE2E8] pb-3">
                    <h2 className="text-base font-bold text-[#17365D]">Alert Dispatch &amp; Demo Mode</h2>
                    <p className="text-xs text-[#64748B]">Role-enforced notification to assigned Village Water Officer</p>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#202B38]">
                    <input type="checkbox" checked={demoEscalation60s} onChange={(e) => setDemoEscalation60s(e.target.checked)} />
                    Demo Presentation Mode (60s Escalation Deadline)
                  </label>
                  <div className="p-3 rounded border border-[#DCE2E8] bg-[#F8FAFC] text-xs space-y-1">
                    <div><b>Node:</b> {selectedVillage.name}</div>
                    <div><b>Status:</b> {selectedVillage.status}</div>
                    <div><b>Reply Command:</b> ACK JD-XXX</div>
                  </div>
                  <button
                    onClick={handleSendWhatsAppAlert}
                    disabled={isDispatchingAlert}
                    className="w-full py-2.5 rounded bg-[#17365D] hover:bg-[#2563A6] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {isDispatchingAlert ? "Sending..." : `Dispatch Alert for ${selectedVillage.id}`}
                  </button>
                  {userRole === "admin" && demoWhatsAppConfig.enabled && (
                    <button
                      onClick={handleTriggerDemoWhatsApp}
                      disabled={isDispatchingAlert}
                      className="w-full py-2 rounded border border-[#17365D] text-[#17365D] hover:bg-[#F5F7FA] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {isDispatchingAlert ? "Sending..." : `Send WhatsApp Demo Alert (${selectedVillage.dataSource === "SIMULATED" ? selectedVillage.id : demoWhatsAppConfig.village_id})`}
                    </button>
                  )}
                  <div className="border-t border-[#DCE2E8] pt-3 space-y-2">
                    <div className="text-xs font-bold text-[#17365D]">Admin: Create / Assign User Role</div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Username"
                        value={adminUserForm.username}
                        onChange={(e) => setAdminUserForm({ ...adminUserForm, username: e.target.value })}
                        className="px-2 py-1.5 rounded border border-[#DCE2E8] text-xs"
                      />
                      <input
                        type="password"
                        placeholder="Password (new user)"
                        value={adminUserForm.password}
                        onChange={(e) => setAdminUserForm({ ...adminUserForm, password: e.target.value })}
                        className="px-2 py-1.5 rounded border border-[#DCE2E8] text-xs"
                      />
                      <select
                        value={adminUserForm.role}
                        onChange={(e) => setAdminUserForm({ ...adminUserForm, role: e.target.value })}
                        className="px-2 py-1.5 rounded border border-[#DCE2E8] text-xs bg-white"
                      >
                        <option value="citizen">Citizen</option>
                        <option value="officer">Village Water Officer</option>
                        <option value="supervisor">Supervisor</option>
                        <option value="admin">Administrator</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Villages (e.g. VIL-001,VIL-002)"
                        value={adminUserForm.assigned_villages}
                        onChange={(e) => setAdminUserForm({ ...adminUserForm, assigned_villages: e.target.value })}
                        className="px-2 py-1.5 rounded border border-[#DCE2E8] text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        setAdminUserMsg("");
                        const uname = adminUserForm.username.trim();
                        if (!uname) { setAdminUserMsg("Username required."); return; }
                        if (adminUserForm.password) {
                          const sRes = await fetch(`${API_BASE}/api/auth/signup`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ username: uname, password: adminUserForm.password }),
                          });
                          if (!sRes.ok && sRes.status !== 409) {
                            const sErr = await sRes.json().catch(() => ({}));
                            setAdminUserMsg(sErr.detail || "Signup failed (password min 6+ chars).");
                            return;
                          }
                        }
                        const villagesList = adminUserForm.assigned_villages.split(",").map((s) => s.trim()).filter(Boolean);
                        const res = await fetch(`${API_BASE}/api/auth/users/${encodeURIComponent(uname)}/role`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
                          body: JSON.stringify({ role: adminUserForm.role, assigned_villages: villagesList }),
                        });
                        const data = await res.json();
                        setAdminUserMsg(res.ok ? `Saved ${uname} as ${adminUserForm.role}.` : (data.detail || "Failed."));
                      }}
                      className="w-full py-1.5 rounded bg-[#2563A6] hover:bg-[#17365D] text-white text-xs font-semibold cursor-pointer"
                    >
                      Create / Assign Role
                    </button>
                    {adminUserMsg && <div className="text-[11px] text-[#17365D] font-semibold">{adminUserMsg}</div>}
                  </div>
                </div>
              )}

              <div className={`${userRole === "admin" ? "lg:col-span-7" : "lg:col-span-12"} portal-card p-5 space-y-4`}>
                <div className="border-b border-[#DCE2E8] pb-3">
                  <h2 className="text-base font-bold text-[#17365D]">Alert Lifecycle &amp; Escalation Log</h2>
                  <p className="text-xs text-[#64748B]">Pending → Acknowledged → In Progress → Pending Verification → Resolved (or Escalated)</p>
                </div>
                {recentAlerts.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No alerts recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#DCE2E8] bg-[#F5F7FA]">
                          <th className="p-2">Code</th>
                          <th className="p-2">Source</th>
                          <th className="p-2">Officer</th>
                          <th className="p-2">Delivery</th>
                          <th className="p-2">Status</th>
                          <th className="p-2">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentAlerts.map((a, idx) => (
                          <tr key={a.id || idx} className="border-b border-[#DCE2E8]">
                            <td className="p-2 font-mono font-bold">{a.alert_code || a.id}</td>
                            <td className="p-2">{a.alert_source || "MANUAL"}</td>
                            <td className="p-2">{a.assigned_officer || a.village}</td>
                            <td className="p-2">{a.delivery_status || a.delivery_mode || "twilio"}</td>
                            <td className="p-2">
                              <span className={`px-2 py-0.5 rounded font-semibold ${statusPillClass(a.status)}`}>{a.status}</span>
                              {a.is_overdue_unresolved && (
                                <span className="ml-1 px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#B42318] border border-[#FECACA] text-[10px] font-bold">
                                  Overdue
                                </span>
                              )}
                            </td>
                            <td className="p-2 flex items-center gap-2">
                              {userRole !== "citizen" && a.status === "Pending" && a.alert_code && (
                                <button
                                  onClick={async () => {
                                    const res = await fetch(`${API_BASE}/api/alerts/${a.alert_code}/acknowledge`, {
                                      method: "POST",
                                      headers: { Authorization: `Bearer ${authToken}` }
                                    });
                                    const d = await res.json();
                                    triggerToast(res.ok ? `${a.alert_code} Acknowledged.` : (d.detail || "Acknowledge failed"));
                                  }}
                                  className="px-2 py-0.5 rounded bg-[#17365D] text-white text-[11px] font-semibold"
                                >
                                  Acknowledge
                                </button>
                              )}
                              <button onClick={() => setSelectedAlertCode(a.alert_code || a.id)} className="text-[#2563A6] font-semibold underline">
                                Inspect
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {selectedAlertCode && (() => {
              const activeAlert = recentAlerts.find(a => (a.alert_code || a.id) === selectedAlertCode);
              if (!activeAlert) return null;
              const canAct = userRole !== "citizen";
              const canVerify = userRole === "supervisor" || userRole === "admin";
              return (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {canAct && (
                    <div className={`${canVerify ? "lg:col-span-6" : "lg:col-span-6"} portal-card p-5 space-y-3`}>
                    <h3 className="text-sm font-bold text-[#17365D] border-b border-[#DCE2E8] pb-2">
                      Officer Corrective Action Report ({activeAlert.alert_code})
                    </h3>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const res = await fetch(`${API_BASE}/api/alerts/${activeAlert.alert_code}/action`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
                          body: JSON.stringify(actionForm)
                        });
                        const d = await res.json();
                        if (!res.ok) { triggerToast(d.detail || "Action failed"); return; }
                        triggerToast(`Action submitted for ${activeAlert.alert_code} (Pending Verification).`);
                      }}
                      className="space-y-2.5 text-xs"
                    >
                      <input type="text" required placeholder="Corrective action taken" value={actionForm.corrective_action} onChange={(e) => setActionForm({ ...actionForm, corrective_action: e.target.value })} className="w-full p-2 border border-[#DCE2E8] rounded" />
                      <input type="text" required placeholder="Inspection remarks" value={actionForm.inspection_remarks} onChange={(e) => setActionForm({ ...actionForm, inspection_remarks: e.target.value })} className="w-full p-2 border border-[#DCE2E8] rounded" />
                      <input type="text" placeholder="Supporting photo / test report reference (optional)" value={actionForm.evidence_note} onChange={(e) => setActionForm({ ...actionForm, evidence_note: e.target.value })} className="w-full p-2 border border-[#DCE2E8] rounded" />
                      <div className="flex gap-2">
                        <input type="text" placeholder="Optional GPS coordinates" value={actionForm.gps_coords} onChange={(e) => setActionForm({ ...actionForm, gps_coords: e.target.value })} className="flex-1 p-2 border border-[#DCE2E8] rounded" />
                        <button type="button" onClick={() => navigator.geolocation?.getCurrentPosition(p => setActionForm({ ...actionForm, gps_coords: `${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}` }))} className="px-3 py-2 border border-[#DCE2E8] rounded bg-[#F5F7FA] font-semibold">
                          Use GPS
                        </button>
                      </div>
                      <button type="submit" className="w-full py-2 rounded bg-[#17365D] text-white font-semibold">
                        Submit for Verification
                      </button>
                    </form>
                  </div>
                  )}

                  <div className={`${canAct ? "lg:col-span-6" : "lg:col-span-12"} portal-card p-5 space-y-3`}>
                    <h3 className="text-sm font-bold text-[#17365D] border-b border-[#DCE2E8] pb-2">
                      {canVerify ? `Supervisor Verification & Timeline (${activeAlert.alert_code})` : `Alert Timeline (${activeAlert.alert_code})`}
                    </h3>
                    {canVerify && (
                      <div className="flex gap-2">
                        <input type="text" placeholder="Supervisor remarks" value={supervisorRemarks} onChange={(e) => setSupervisorRemarks(e.target.value)} className="flex-1 p-2 text-xs border border-[#DCE2E8] rounded" />
                        <button
                          onClick={async () => {
                            const res = await fetch(`${API_BASE}/api/alerts/${activeAlert.alert_code}/verify`, {
                              method: "POST",
                              headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
                              body: JSON.stringify({ approve: true, supervisor_remarks: supervisorRemarks })
                            });
                            const d = await res.json();
                            triggerToast(res.ok ? `${activeAlert.alert_code} Resolved.` : d.detail);
                          }}
                          className="px-3 py-2 rounded bg-[#287A48] text-white text-xs font-semibold"
                        >
                          Approve Resolution
                        </button>
                        <button
                          onClick={async () => {
                            const res = await fetch(`${API_BASE}/api/alerts/${activeAlert.alert_code}/verify`, {
                              method: "POST",
                              headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
                              body: JSON.stringify({ approve: false, supervisor_remarks: supervisorRemarks })
                            });
                            const d = await res.json();
                            triggerToast(res.ok ? `${activeAlert.alert_code} returned to In Progress.` : d.detail);
                          }}
                          className="px-3 py-2 rounded bg-[#B7791F] text-white text-xs font-semibold"
                        >
                          Request Further Action
                        </button>
                      </div>
                    )}
                    <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs border-t border-[#DCE2E8] pt-2">
                      {(activeAlert.timeline || []).map((ev, i) => (
                        <div key={i} className="p-2 rounded bg-[#F8FAFC] border border-[#DCE2E8]">
                          <b>{ev.event}</b> — {ev.actor} <span className="text-[#64748B] font-mono">({formatIST(ev.timestamp)})</span>
                          <div className="text-[#64748B]">{ev.details}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {currentTab === "voice" && (
          <div className="portal-card p-5 max-w-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#DCE2E8] pb-2">
              <h2 className="text-sm font-bold text-[#17365D]">Voice Query Assistant (Web Speech API)</h2>
              <select value={voiceLang} onChange={(e) => setVoiceLang(e.target.value)} className="text-xs border border-[#DCE2E8] rounded px-2 py-1">
                <option value="en-IN">English</option>
                <option value="hi-IN">Hindi</option>
                <option value="mr-IN">Marathi</option>
              </select>
            </div>
            <div className="p-3 rounded border border-[#DCE2E8] bg-[#F8FAFC] text-xs space-y-2">
              <div><b>Input:</b> {voiceTranscript}</div>
              <div><b>Response:</b> {voiceResponse}</div>
            </div>
            <button
              onClick={startVoiceQuery}
              disabled={isListening}
              className="px-4 py-2 rounded bg-[#17365D] text-white text-xs font-semibold"
            >
              {isListening ? "Listening..." : "Start Voice Query"}
            </button>
          </div>
        )}
      </main>

      {toastMessage && (
        <div className="fixed bottom-4 right-4 bg-[#17365D] text-white px-4 py-2 rounded shadow text-xs font-semibold">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
