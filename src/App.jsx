import React, { useState, useEffect, useRef } from 'react';
import { translations } from './translations';

// --- Initial Mock Dataset ---
const INITIAL_VILLAGES = [
  {
    id: "VIL-001",
    name: "Village A – Borewell 1",
    location: "Khed Sub-district",
    coords: { lat: 18.8522, lng: 73.9105 },
    population: 2450,
    waterSource: "Deep Borewell (120m)",
    tds: 340,       // ppm
    ph: 7.2,        // pH
    turbidity: 1.6, // NTU
    temp: 24.5,     // °C
    ec: 520,        // µS/cm
    status: "SAFE",
    confidence: 98.2,
    anomalyType: "Normal Baseline",
    anomalyScore: 0.04,
    daysToUnsafe: "14+ Days (Stable)",
    shap: [
      { param: "TDS", pct: 45, impact: "Normal (340 ppm < 500 limit)", direction: "positive" },
      { param: "pH Level", pct: 30, impact: "Optimal (7.2 pH)", direction: "positive" },
      { param: "Turbidity", pct: 25, impact: "Clear (1.6 NTU)", direction: "positive" }
    ],
    history: [
      { day: "09 Sep", tds: 325, ph: 7.1, turbidity: 1.4 },
      { day: "10 Sep", tds: 330, ph: 7.2, turbidity: 1.5 },
      { day: "11 Sep", tds: 328, ph: 7.1, turbidity: 1.4 },
      { day: "12 Sep", tds: 335, ph: 7.2, turbidity: 1.6 },
      { day: "13 Sep", tds: 332, ph: 7.3, turbidity: 1.5 },
      { day: "14 Sep", tds: 338, ph: 7.2, turbidity: 1.6 },
      { day: "15 Sep", tds: 340, ph: 7.2, turbidity: 1.6 }
    ],
    forecast: [
      { day: "16 Sep (F)", tds: 342, ph: 7.2, turbidity: 1.7 },
      { day: "17 Sep (F)", tds: 345, ph: 7.3, turbidity: 1.7 },
      { day: "18 Sep (F)", tds: 348, ph: 7.3, turbidity: 1.8 }
    ],
    lastUpdated: "Just now"
  },
  {
    id: "VIL-002",
    name: "Village B – Hand Pump 2",
    location: "Shirur Sub-district",
    coords: { lat: 18.8256, lng: 74.1534 },
    population: 1820,
    waterSource: "Shallow Aquifer Hand Pump",
    tds: 1280,       // ppm (Unsafe > 1000)
    ph: 9.2,        // pH (Unsafe > 8.5)
    turbidity: 14.2, // NTU (Unsafe > 10)
    temp: 26.8,     // °C
    ec: 1940,       // µS/cm
    status: "UNSAFE",
    confidence: 97.6,
    anomalyType: "Sudden Spike Detected",
    anomalyScore: 0.91,
    daysToUnsafe: "0 Days (Immediate Risk)",
    shap: [
      { param: "TDS (Total Dissolved Solids)", pct: 54, impact: "Critical Exceedance (+780 ppm over safe limit)", direction: "negative" },
      { param: "Turbidity", pct: 32, impact: "High Silt (+9.2 NTU over WHO threshold)", direction: "negative" },
      { param: "pH Level", pct: 14, impact: "Alkaline Spike (9.2 pH)", direction: "negative" }
    ],
    history: [
      { day: "09 Sep", tds: 410, ph: 7.4, turbidity: 2.1 },
      { day: "10 Sep", tds: 430, ph: 7.5, turbidity: 2.4 },
      { day: "11 Sep", tds: 520, ph: 7.8, turbidity: 3.5 },
      { day: "12 Sep", tds: 780, ph: 8.3, turbidity: 6.8 },
      { day: "13 Sep", tds: 990, ph: 8.8, turbidity: 10.4 },
      { day: "14 Sep", tds: 1150, ph: 9.0, turbidity: 12.8 },
      { day: "15 Sep", tds: 1280, ph: 9.2, turbidity: 14.2 }
    ],
    forecast: [
      { day: "16 Sep (F)", tds: 1350, ph: 9.3, turbidity: 15.1 },
      { day: "17 Sep (F)", tds: 1410, ph: 9.4, turbidity: 16.0 },
      { day: "18 Sep (F)", tds: 1480, ph: 9.5, turbidity: 17.2 }
    ],
    lastUpdated: "1 min ago"
  },
  {
    id: "VIL-003",
    name: "Village C – Well 3",
    location: "Haveli Sub-district",
    coords: { lat: 18.5204, lng: 73.8567 },
    population: 3100,
    waterSource: "Open Community Dug Well",
    tds: 680,       // ppm (Caution 500-1000)
    ph: 8.2,        // pH (Borderline)
    turbidity: 6.2, // NTU (Caution 5-10)
    temp: 25.1,     // °C
    ec: 1050,       // µS/cm
    status: "CAUTION",
    confidence: 94.1,
    anomalyType: "Gradual Drift Detected",
    anomalyScore: 0.65,
    daysToUnsafe: "3.5 Days (Projected)",
    shap: [
      { param: "TDS", pct: 48, impact: "Moderate Elevation (+180 ppm above optimal)", direction: "negative" },
      { param: "Turbidity", pct: 36, impact: "Slight Sedimentation (6.2 NTU)", direction: "negative" },
      { param: "pH Level", pct: 16, impact: "Slight Alkaline (8.2 pH)", direction: "positive" }
    ],
    history: [
      { day: "09 Sep", tds: 510, ph: 7.6, turbidity: 3.8 },
      { day: "10 Sep", tds: 540, ph: 7.7, turbidity: 4.2 },
      { day: "11 Sep", tds: 570, ph: 7.8, turbidity: 4.7 },
      { day: "12 Sep", tds: 600, ph: 7.9, turbidity: 5.1 },
      { day: "13 Sep", tds: 630, ph: 8.0, turbidity: 5.5 },
      { day: "14 Sep", tds: 660, ph: 8.1, turbidity: 5.9 },
      { day: "15 Sep", tds: 680, ph: 8.2, turbidity: 6.2 }
    ],
    forecast: [
      { day: "16 Sep (F)", tds: 740, ph: 8.3, turbidity: 6.8 },
      { day: "17 Sep (F)", tds: 810, ph: 8.4, turbidity: 7.5 },
      { day: "18 Sep (F)", tds: 920, ph: 8.6, turbidity: 8.4 }
    ],
    lastUpdated: "3 mins ago"
  },
  {
    id: "VIL-004",
    name: "Village D – River Intake 1",
    location: "Mulshi Sub-district",
    coords: { lat: 18.5029, lng: 73.5132 },
    population: 1450,
    waterSource: "Mula River Surface Intake",
    tds: 1140,       // ppm (Unsafe > 1000)
    ph: 5.4,        // pH (Unsafe Acidic < 6.0)
    turbidity: 18.5, // NTU (Unsafe > 10)
    temp: 23.9,     // °C
    ec: 1720,       // µS/cm
    status: "UNSAFE",
    confidence: 98.8,
    anomalyType: "Sudden Spike Detected",
    anomalyScore: 0.94,
    daysToUnsafe: "0 Days (Immediate Risk)",
    shap: [
      { param: "Turbidity", pct: 46, impact: "Extreme Silt/Turbidity (+13.5 NTU above limit)", direction: "negative" },
      { param: "pH Level", pct: 34, impact: "Acidic Contamination (5.4 pH < 6.5 minimum)", direction: "negative" },
      { param: "TDS", pct: 20, impact: "Elevated Dissolved Solutes (1140 ppm)", direction: "negative" }
    ],
    history: [
      { day: "09 Sep", tds: 380, ph: 7.2, turbidity: 2.5 },
      { day: "10 Sep", tds: 390, ph: 7.1, turbidity: 2.8 },
      { day: "11 Sep", tds: 420, ph: 7.0, turbidity: 3.2 },
      { day: "12 Sep", tds: 650, ph: 6.4, turbidity: 8.1 },
      { day: "13 Sep", tds: 890, ph: 5.9, turbidity: 12.4 },
      { day: "14 Sep", tds: 1020, ph: 5.6, turbidity: 15.9 },
      { day: "15 Sep", tds: 1140, ph: 5.4, turbidity: 18.5 }
    ],
    forecast: [
      { day: "16 Sep (F)", tds: 1200, ph: 5.3, turbidity: 19.8 },
      { day: "17 Sep (F)", tds: 1260, ph: 5.2, turbidity: 21.0 },
      { day: "18 Sep (F)", tds: 1310, ph: 5.1, turbidity: 22.5 }
    ],
    lastUpdated: "2 mins ago"
  },
  {
    id: "VIL-005",
    name: "Village E – School Tank",
    location: "Junnar Sub-district",
    coords: { lat: 19.2064, lng: 73.8761 },
    population: 920,
    waterSource: "Rooftop Rainwater + RO Filter",
    tds: 220,       // ppm
    ph: 7.1,        // pH
    turbidity: 0.8, // NTU
    temp: 22.8,     // °C
    ec: 340,        // µS/cm
    status: "SAFE",
    confidence: 99.1,
    anomalyType: "Normal Baseline",
    anomalyScore: 0.02,
    daysToUnsafe: "14+ Days (Optimal)",
    shap: [
      { param: "TDS", pct: 40, impact: "Pristine Low TDS (220 ppm)", direction: "positive" },
      { param: "pH Level", pct: 35, impact: "Perfect Neutral (7.1 pH)", direction: "positive" },
      { param: "Turbidity", pct: 25, impact: "Crystal Clear (0.8 NTU)", direction: "positive" }
    ],
    history: [
      { day: "09 Sep", tds: 215, ph: 7.0, turbidity: 0.7 },
      { day: "10 Sep", tds: 218, ph: 7.1, turbidity: 0.8 },
      { day: "11 Sep", tds: 220, ph: 7.1, turbidity: 0.8 },
      { day: "12 Sep", tds: 219, ph: 7.0, turbidity: 0.7 },
      { day: "13 Sep", tds: 222, ph: 7.1, turbidity: 0.8 },
      { day: "14 Sep", tds: 221, ph: 7.1, turbidity: 0.9 },
      { day: "15 Sep", tds: 220, ph: 7.1, turbidity: 0.8 }
    ],
    forecast: [
      { day: "16 Sep (F)", tds: 221, ph: 7.1, turbidity: 0.8 },
      { day: "17 Sep (F)", tds: 222, ph: 7.1, turbidity: 0.8 },
      { day: "18 Sep (F)", tds: 223, ph: 7.1, turbidity: 0.9 }
    ],
    lastUpdated: "5 mins ago"
  }
];

// --- Initial WhatsApp Messages ---
const INITIAL_WHATSAPP = {
  en: [
    {
      sender: "Jal-Drishti AI Automated Alert",
      time: "10:42 AM",
      text: "⚠️ UNSAFE WATER DETECTED at Village B (Shirur Hand Pump 2)!\n• TDS: 1280 ppm (Limit: 500 ppm)\n• pH: 9.2 (Alkaline Spike)\n• Turbidity: 14.2 NTU\n\nRecommendation: Please seal hand pump & supply emergency water tanker immediately.",
      status: "read"
    },
    {
      sender: "District Health Officer Dr. Deshmukh",
      time: "10:45 AM",
      text: "Acknowledged. Field ASHA worker Smt. Sunita Patil dispatched to Shirur with water testing kit & bleaching powder.",
      status: "read"
    },
    {
      sender: "Jal-Drishti AI Automated Alert",
      time: "11:15 AM",
      text: "🚨 SPATIAL CONTAMINATION CLUSTER WARNING!\nMultiple nearby villages (Village B & Village D) report correlated contamination. Possible upstream discharge in Mula river aquifer.",
      status: "read"
    }
  ],
  mr: [
    {
      sender: "जल-दृष्टी AI स्वयंचलित इशारा",
      time: "१०:४२ AM",
      text: "⚠️ गाव B (शिरूर हातपंप २) येथे दूषित पाणी आढळले आहे!\n• TDS: १२८० ppm (मर्यादा: ५०० ppm)\n• pH: ९.२ (अल्कधर्मी वाढ)\n• गढूळपणा: १४.२ NTU\n\nशिफारस: कृपया हातपंप तत्काळ बंद करा आणि पिण्याच्या पाण्याचा टँकर पाठवा.",
      status: "read"
    },
    {
      sender: "जिल्हा आरोग्य अधिकारी डॉ. देशमुख",
      time: "१०:४५ AM",
      text: "माहिती मिळाली. आशा सेविका श्रीमती सुनिता पाटील यांना जल चाचणी संचासह शिरूर येथे रवाना केले आहे.",
      status: "read"
    },
    {
      sender: "जल-दृष्टी AI स्वयंचलित इशारा",
      time: "११:१५ AM",
      text: "🚨 सामूहिक दूषितीकरण (Cluster) इशारा!\nजवळपासच्या २ गावांमध्ये (गाव B आणि गाव D) एकाच वेळी पाणी दूषित झाल्याचे आढळले आहे. मुळा नदीच्या पात्रात रासायनिक प्रदूषण असण्याची शक्यता.",
      status: "read"
    }
  ],
  hi: [
    {
      sender: "जल-दृष्टि AI स्वचालित चेतावनी",
      time: "10:42 AM",
      text: "⚠️ गाँव B (शिरूर हैंडपंप 2) में अस्वच्छ जल का पता चला है!\n• TDS: 1280 ppm (सीमा: 500 ppm)\n• pH: 9.2 (क्षारीय वृद्धि)\n• मैलापन: 14.2 NTU\n\nअनुशंसा: कृपया हैंडपंप को तुरंत बंद करें और आपातकालीन पानी टैंकर भेजें।",
      status: "read"
    },
    {
      sender: "जिला स्वास्थ्य अधिकारी डॉ. देशमुख",
      time: "10:45 AM",
      text: "सूचना प्राप्त हुई। आशा कार्यकर्ता श्रीमती सुनीता पाटिल को जल परीक्षण किट के साथ मौके पर भेजा गया है।",
      status: "read"
    },
    {
      sender: "जल-दृष्टि AI स्वचालित चेतावनी",
      time: "11:15 AM",
      text: "🚨 सामूहिक प्रदूषण (Cluster) चेतावनी!\nनिकटवर्ती 2 गाँवों (गाँव B और गाँव D) में एक साथ जल दूषित पाया गया है। नदी बेसिन में ऊपरी रासायनिक रिसाव की प्रबल संभावना।",
      status: "read"
    }
  ]
};

export default function App() {
  const [villages, setVillages] = useState(INITIAL_VILLAGES);
  const [selectedVillageId, setSelectedVillageId] = useState("VIL-002");
  const [currentTab, setCurrentTab] = useState("overview");
  const [currentLang, setCurrentLang] = useState("en");

  const t = (key) => translations[currentLang][key] || key;

  const formatName = (name) => {
    if (!name) return name;
    if (currentLang === 'hi') return name.replace('Village', 'गाँव');
    if (currentLang === 'mr') return name.replace('Village', 'गाव');
    return name;
  };

  const [telemetryActive, setTelemetryActive] = useState(true);
  const [currentScenario, setCurrentScenario] = useState("industrial");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [whatsappLogs, setWhatsappLogs] = useState(INITIAL_WHATSAPP);
  const [toastMessage, setToastMessage] = useState(null);

  const [voiceTranscript, setVoiceTranscript] = useState("Press the microphone and speak your query...");
  const [voiceResponse, setVoiceResponse] = useState("Ready for voice input.");
  const [isVoiceProcessing, setIsVoiceProcessing] = useState(false);
  const [voiceLang, setVoiceLang] = useState("en-IN");
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState(null);
  const [isDispatchingAlert, setIsDispatchingAlert] = useState(false);
  const [verificationImagePreview, setVerificationImagePreview] = useState(null);
  const [verificationFile, setVerificationFile] = useState(null);
  const [verificationResult, setVerificationResult] = useState(null);
  const [isAnalyzingVisual, setIsAnalyzingVisual] = useState(false);
  const [isRequestingVerification, setIsRequestingVerification] = useState(false);

  // Live Backend Alert Tracking & Federated Clustering State
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [isFederatedClusterActive, setIsFederatedClusterActive] = useState(false);
  const [federatedClusters, setFederatedClusters] = useState([]);

  const chartCanvasRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const selectedVillage = villages.find(v => v.id === selectedVillageId) || villages[0];

  const totalCount = villages.length;
  const safeCount = villages.filter(v => v.status === "SAFE").length;
  const cautionCount = villages.filter(v => v.status === "CAUTION").length;
  const unsafeCount = villages.filter(v => v.status === "UNSAFE").length;
  const isClusterActive = isFederatedClusterActive || unsafeCount >= 2;

  // Poll backend for Federated Learning clusters and live Alert tracking
  useEffect(() => {
    const fetchFederatedAndAlerts = async () => {
      try {
        const fedRes = await fetch("http://localhost:8000/api/federated/run");
        if (fedRes.ok) {
          const fedData = await fedRes.json();
          setFederatedClusters(fedData.clusters || []);
          if (fedData.clusters && fedData.clusters.some(c => c.length >= 2)) {
            setIsFederatedClusterActive(true);
          }
        }
      } catch (e) {
        // Fallback silently if offline
      }

      try {
        const alertRes = await fetch("http://localhost:8000/api/alerts/status");
        if (alertRes.ok) {
          const alertData = await alertRes.json();
          setRecentAlerts(alertData || []);
        }
      } catch (e) {
        // Fallback silently if offline
      }
    };

    fetchFederatedAndAlerts();
    const alertPoll = setInterval(fetchFederatedAndAlerts, 6000);
    return () => clearInterval(alertPoll);
  }, []);

  useEffect(() => {
    if (!telemetryActive) return;

    const interval = setInterval(async () => {
      let liveTurbidity = null;
      let liveTurbidityUnit = null;
      let liveTurbidityStatus = null;
      let liveTdsStatus = null;
      let liveTimestampIst = null;
      try {
        const res = await fetch("http://localhost:8000/api/readings/latest");
        if (res.ok) {
          const data = await res.json();
          liveTurbidity = data.turbidity;
          liveTurbidityUnit = data.turbidity_unit || null;
          liveTurbidityStatus = data.turbidity_status || null;
          liveTdsStatus = data.tds_status || null;
          if (data.timestamp) {
            const rawTs = (data.timestamp.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(data.timestamp))
              ? data.timestamp
              : `${data.timestamp}Z`;
            liveTimestampIst = new Date(rawTs).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
              hour12: false,
            }) + " IST";
          }
        }
      } catch (err) {
        // Silently ignore if backend is down
      }

      setVillages(prev => prev.map(v => {
        const tdsJitter = (Math.random() - 0.5) * 6;
        const newTds = Math.max(100, Math.round(v.tds + tdsJitter));
        const phJitter = (Math.random() - 0.5) * 0.05;
        const newPh = Math.max(4.0, Math.min(11.0, parseFloat((v.ph + phJitter).toFixed(1))));
        let newTurbidity = (liveTurbidity !== null && v.id === "VIL-001") 
          ? parseFloat(liveTurbidity.toFixed(2)) 
          : v.turbidity;

        return { 
          ...v, 
          tds: newTds, 
          ph: newPh, 
          turbidity: newTurbidity,
          turbidityUnit: (v.id === "VIL-001" && liveTurbidityUnit) ? liveTurbidityUnit : (v.turbidityUnit || "NTU"),
          turbidityStatus: (v.id === "VIL-001" && liveTurbidityStatus) ? liveTurbidityStatus : v.turbidityStatus,
          tdsStatus: (v.id === "VIL-001" && liveTdsStatus) ? liveTdsStatus : v.tdsStatus,
          lastUpdated: (liveTimestampIst && v.id === "VIL-001") ? liveTimestampIst : "Just now"
        };
      }));

      // Async fetch /api/analyze for selected village (skip if turbidity is uncalibrated optical voltage)
      try {
        const curV = villages.find(v => v.id === selectedVillageId) || villages[0];
        if (curV.turbidityUnit !== "V_uncalibrated") {
          const anRes = await fetch("http://localhost:8000/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tds: curV.tds, ph: curV.ph, turbidity: curV.turbidity })
        });
        if (anRes.ok) {
          const anData = await anRes.json();
          setVillages(all => all.map(v => {
            if (v.id !== curV.id) return v;
            const updatedShap = [
              { param: "TDS", pct: anData.shap.tds, impact: `${curV.tds} ppm (${anData.shap.tds}% weight)`, direction: curV.tds > 500 ? "negative" : "positive" },
              { param: "Turbidity", pct: anData.shap.turbidity, impact: `${curV.turbidity} NTU (${anData.shap.turbidity}% weight)`, direction: curV.turbidity > 5 ? "negative" : "positive" },
              { param: "pH Level", pct: anData.shap.ph, impact: `${curV.ph} pH (${anData.shap.ph}% weight)`, direction: (curV.ph < 6.5 || curV.ph > 8.5) ? "negative" : "positive" }
            ].sort((a, b) => b.pct - a.pct);

            return {
              ...v,
              status: anData.status || v.status,
              shap: updatedShap
            };
          }));
          }
        }
      } catch (err) {}

      // Async fetch /api/anomaly for selected village (skip if turbidity is uncalibrated optical voltage)
      try {
        const curV = villages.find(v => v.id === selectedVillageId) || villages[0];
        if (curV.turbidityUnit !== "V_uncalibrated") {
          const anomRes = await fetch("http://localhost:8000/api/analyze/anomaly", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tds: curV.tds, ph: curV.ph, turbidity: curV.turbidity, village_id: curV.id })
        });
        if (anomRes.ok) {
          const anomData = await anomRes.json();
          setVillages(all => all.map(v => {
            if (v.id !== curV.id) return v;
            let typeLabel = "Normal Baseline";
            if (anomData.type === "sudden") typeLabel = "Sudden Spike Detected";
            else if (anomData.type === "gradual") typeLabel = "Gradual Drift Detected";
            else if (anomData.type === "novel") typeLabel = "Novel Anomaly (Reconstruction Loss)";

            const normScore = Math.min(1.0, parseFloat((anomData.reconstruction_error / 2.0).toFixed(2)));
            return {
              ...v,
              anomalyType: typeLabel,
              anomalyScore: normScore
            };
          }));
          }
        }
      } catch (err) {}

      // Async fetch /api/forecast for selected village
      try {
        const curV = villages.find(v => v.id === selectedVillageId) || villages[0];
        const fcRes = await fetch(`http://localhost:8000/api/analyze/forecast/${curV.id}`);
        if (fcRes.ok) {
          const fcData = await fcRes.json();
          setVillages(all => all.map(v => {
            if (v.id !== curV.id) return v;
            const updatedForecast = (fcData.trend || []).map((val, idx) => ({
              day: `+${idx + 1}d (AI Forecast)`,
              tds: val,
              ph: v.ph,
              turbidity: v.turbidity
            }));
            const daysLabel = fcData.days_to_unsafe === null
              ? "14+ Days (Stable)"
              : (fcData.days_to_unsafe === 0 ? "0 Days (Immediate Risk)" : `${fcData.days_to_unsafe} Days (Projected)`);

            return {
              ...v,
              forecast: updatedForecast.length > 0 ? updatedForecast : v.forecast,
              daysToUnsafe: daysLabel
            };
          }));
        }
      } catch (err) {}

    }, 4000);

    return () => clearInterval(interval);
  }, [telemetryActive, selectedVillageId, villages]);

  useEffect(() => {
    if (currentTab !== 'trends' || !chartCanvasRef.current || typeof Chart === 'undefined') return;

    const ctx = chartCanvasRef.current;
    const historyDays = selectedVillage.history.map(h => h.day);
    const forecastDays = selectedVillage.forecast.map(f => f.day);
    const labels = [...historyDays, ...forecastDays];

    const tdsHistory = selectedVillage.history.map(h => h.tds);
    const tdsForecast = selectedVillage.forecast.map(f => f.tds);

    const historyData = [...tdsHistory, ...Array(forecastDays.length).fill(null)];
    const forecastData = [...Array(tdsHistory.length - 1).fill(null), tdsHistory[tdsHistory.length - 1], ...tdsForecast];

    let lineColor = "#059669";
    if (selectedVillage.status === "CAUTION") lineColor = "#d97706";
    if (selectedVillage.status === "UNSAFE") lineColor = "#dc2626";

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    chartInstanceRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Historical TDS (ppm)',
            data: historyData,
            borderColor: lineColor,
            backgroundColor: lineColor + '15',
            borderWidth: 3,
            fill: true,
            tension: 0.35,
            pointBackgroundColor: lineColor,
            pointRadius: 4
          },
          {
            label: '5-Day AI Forecast (ppm)',
            data: forecastData,
            borderColor: '#0284c7',
            borderWidth: 3,
            borderDash: [6, 6],
            fill: false,
            tension: 0.35,
            pointBackgroundColor: '#0284c7',
            pointRadius: 4
          },
          {
            label: 'WHO Permissible Limit (1000 ppm)',
            data: Array(labels.length).fill(1000),
            borderColor: '#dc262688',
            borderWidth: 1.5,
            borderDash: [3, 3],
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: {
              color: '#334155',
              font: { family: 'Plus Jakarta Sans', size: 12, weight: '600' }
            }
          },
          tooltip: {
            backgroundColor: '#0f172a',
            titleColor: '#ffffff',
            bodyColor: '#38bdf8',
            borderColor: '#e2e8f0',
            borderWidth: 1
          }
        },
        scales: {
          x: {
            grid: { color: '#e2e8f0' },
            ticks: { color: '#64748b', font: { size: 11 } }
          },
          y: {
            grid: { color: '#e2e8f0' },
            ticks: { color: '#64748b', font: { size: 11 } },
            title: { display: true, text: 'TDS Concentration (ppm)', color: '#475569', font: { size: 11, weight: '600' } }
          }
        }
      }
    });

    return () => {
      if (chartInstanceRef.current) chartInstanceRef.current.destroy();
    };
  }, [currentTab, selectedVillageId, selectedVillage]);

  useEffect(() => {
    if (currentTab !== 'spatial' || !mapContainerRef.current || typeof L === 'undefined') return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current).setView([18.75, 73.85], 9);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '© OpenStreetMap contributors | Jal-Drishti AI GIS'
      }).addTo(map);

      villages.forEach(v => {
        let pinClass = "safe";
        if (v.status === "CAUTION") pinClass = "caution";
        if (v.status === "UNSAFE") pinClass = "unsafe";

        const customIcon = L.divIcon({
          className: 'custom-leaflet-marker',
          html: `<div class="map-marker-pin ${pinClass}">${v.id.split('-')[1]}</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13]
        });

        const marker = L.marker([v.coords.lat, v.coords.lng], { icon: customIcon }).addTo(map);

        const popupHtml = `
          <div class="p-1 font-sans text-xs">
            <div class="font-extrabold text-sm text-slate-900">${formatName(v.name)}</div>
            <div class="text-slate-500 mb-1">📍 ${v.location}</div>
            <div class="flex items-center gap-2 mb-2">
              <span class="px-2 py-0.5 rounded font-bold text-[10px] ${v.status === 'SAFE' ? 'bg-emerald-100 text-emerald-800' : (v.status === 'CAUTION' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800')}">${v.status}</span>
              <span class="font-mono text-cyan-800 font-bold">TDS: ${v.tds} ppm</span>
            </div>
            <button id="btn-select-${v.id}" class="w-full py-1.5 rounded bg-slate-900 text-white font-bold text-[10px]">
              Inspect Sensor Telemetry →
            </button>
          </div>
        `;

        marker.bindPopup(popupHtml);

        marker.on('popupopen', () => {
          const btn = document.getElementById(`btn-select-${v.id}`);
          if (btn) {
            btn.onclick = () => {
              setSelectedVillageId(v.id);
              setCurrentTab("overview");
            };
          }
        });
      });

      if (isClusterActive) {
        const latlngs = [
          [villages[1].coords.lat, villages[1].coords.lng],
          [villages[3].coords.lat, villages[3].coords.lng]
        ];
        const polyline = L.polyline(latlngs, { color: '#dc2626', weight: 4, dashArray: '6, 8' }).addTo(map);
        polyline.bindTooltip("🚨 Contamination Corridor (Shared River Basin)", { permanent: true, className: "bg-rose-600 text-white font-bold text-[10px] px-2 py-0.5 rounded shadow-md" });
      }

      mapInstanceRef.current = map;
    } else {
      mapInstanceRef.current.invalidateSize();
    }
  }, [currentTab, villages, isClusterActive]);

  const handleScenarioChange = (scenarioKey) => {
    setCurrentScenario(scenarioKey);
    if (scenarioKey === "normal") {
      setVillages(prev => prev.map((v, i) => {
        if (i === 1) return { ...v, status: "SAFE", tds: 420, ph: 7.4, turbidity: 2.1 };
        if (i === 3) return { ...v, status: "CAUTION", tds: 610, ph: 7.8, turbidity: 5.2 };
        return { ...v, status: "SAFE" };
      }));
    } else if (scenarioKey === "industrial") {
      setVillages(JSON.parse(JSON.stringify(INITIAL_VILLAGES)));
    } else if (scenarioKey === "monsoon") {
      setVillages(prev => prev.map(v => {
        const t = Math.min(30, v.turbidity + 12);
        return { ...v, turbidity: t, status: t > 10 ? "UNSAFE" : (t > 5 ? "CAUTION" : "SAFE") };
      }));
    }
    triggerToast(`Scenario Switched: ${scenarioKey.toUpperCase()}`);
  };

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleSendWhatsAppAlert = async () => {
    setIsDispatchingAlert(true);
    triggerToast(`⏳ Sending WhatsApp Alert...`);

    try {
      const response = await fetch("http://localhost:8000/api/alerts/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          village: selectedVillage.name,
          turbidity: selectedVillage.turbidity,
          tds: selectedVillage.tds,
          ph: selectedVillage.ph,
          status: selectedVillage.status
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || "Backend returned an error");
      }

      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const alertText = `⚠️ DEMO LIVE ALERT: Water safety threshold breach detected at ${selectedVillage.name}! Current TDS: ${selectedVillage.tds} ppm. Status: ${selectedVillage.status}. Immediate field action required.`;

      setWhatsappLogs(prev => ({
        ...prev,
        en: [...prev.en, { sender: "Jal-Drishti AI Dispatcher", time: now, text: alertText, status: "read" }],
        mr: [...prev.mr, { sender: "जल-दृष्टी AI Dispatcher", time: now, text: `⚠️ थेट इशारा: ${formatName(selectedVillage.name)} येथे जल गुणवत्तेत बिघाड! TDS: ${selectedVillage.tds} ppm.`, status: "read" }],
        hi: [...prev.hi, { sender: "जल-दृष्टि AI Dispatcher", time: now, text: `⚠️ लाइव चेतावनी: ${formatName(selectedVillage.name)} में जल गुणवत्ता का उल्लंघन! TDS: ${selectedVillage.tds} ppm.`, status: "read" }]
      }));

      // Immediately refresh alert tracking status
      try {
        const alertRes = await fetch("http://localhost:8000/api/alerts/status");
        if (alertRes.ok) {
          const alertData = await alertRes.json();
          setRecentAlerts(alertData || []);
        }
      } catch (e) {}

      triggerToast(`✅ WhatsApp Alert Dispatched (${selectedVillage.name})!`);
    } catch (error) {
      triggerToast(`❌ Alert Failed: ${error.message}`);
      console.error("[Twilio Alert Error]:", error);
    } finally {
      setIsDispatchingAlert(false);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setVerificationFile(file);
      setVerificationImagePreview(URL.createObjectURL(file));
      setVerificationResult(null);
    }
  };

  const handleAnalyzeImage = async () => {
    if (!verificationFile) return;
    setIsAnalyzingVisual(true);
    setVerificationResult(null);
    triggerToast("📷 Analyzing visual sample...");

    const formData = new FormData();
    formData.append("file", verificationFile);

    try {
      const response = await fetch("http://localhost:8000/api/vision/analyze", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Failed to analyze image");
      }

      const result = await response.json();
      setVerificationResult(result);
      triggerToast("✅ Visual Analysis Complete");
    } catch (error) {
      console.error(error);
      triggerToast("❌ Unable to analyze this image. Please upload a clear photo.");
    } finally {
      setIsAnalyzingVisual(false);
    }
  };

  const handleRemoveImage = () => {
    setVerificationFile(null);
    setVerificationImagePreview(null);
    setVerificationResult(null);
  };

  const handleRequestFurtherVerification = async (reason) => {
    setIsRequestingVerification(true);
    triggerToast("⏳ Dispatching request via WhatsApp...");

    try {
      const response = await fetch("http://localhost:8000/api/alerts/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          village: selectedVillage.name,
          turbidity: selectedVillage.turbidity,
          tds: selectedVillage.tds,
          ph: selectedVillage.ph,
          status: selectedVillage.status,
          is_visual_verification: true,
          visual_class: verificationResult.visual_class,
          verification_reason: reason
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to dispatch alert");
      }

      triggerToast("✅ Further verification requested via WhatsApp.");
    } catch (error) {
      console.error("Alert Error:", error);
      triggerToast("❌ Failed to request verification. Ensure Twilio is configured in the backend.");
    } finally {
      setIsRequestingVerification(false);
    }
  };

  // --- Data Source Abstraction ---
  const getTurbidity = (villageId) => {
    const v = villages.find(v => v.id === villageId) || villages[0];
    return v.turbidity;
  };

  const getVillageByName = (query) => {
    const q = query.toLowerCase();
    if (q.includes('village a') || q.includes('khed')) return villages[0];
    if (q.includes('village b') || q.includes('shirur')) return villages[1];
    if (q.includes('village c') || q.includes('haveli')) return villages[2];
    if (q.includes('village d') || q.includes('mulshi')) return villages[3];
    if (q.includes('village e') || q.includes('junnar')) return villages[4];
    return selectedVillage;
  };

  const processVoiceIntent = (transcript, lang) => {
    setVoiceTranscript(`"${transcript}"`);
    setIsVoiceProcessing(true);
    setVoiceError(null);
    setVoiceResponse("Analyzing intent...");
    
    setTimeout(() => {
      setIsVoiceProcessing(false);
      let answer = "";
      const text = transcript.toLowerCase();
      const targetVillage = getVillageByName(text);
      
      // Simple intent matching
      if (lang === 'en-IN') {
        if (text.includes("turbidity")) {
          answer = `The turbidity in ${targetVillage.name} is ${getTurbidity(targetVillage.id)} NTU.`;
        } else if (text.includes("ph")) {
          answer = `The pH level in ${targetVillage.name} is ${targetVillage.ph}.`;
        } else if (text.includes("tds")) {
          answer = `The TDS in ${targetVillage.name} is ${targetVillage.tds} ppm.`;
        } else if (text.includes("water quality") && text.includes("safe")) {
          answer = `The water quality status for ${targetVillage.name} is ${targetVillage.status}.`;
        } else if (text.includes("water quality") || text.includes("status")) {
          answer = `The water quality in ${targetVillage.name} is currently ${targetVillage.status}.`;
        } else if (text.includes("alert")) {
          const unsafe = villages.filter(v => v.status === "UNSAFE").map(v => v.name).join(", ");
          answer = unsafe ? `Yes, there are alerts for ${unsafe}.` : "No, there are no alerts currently.";
        } else {
          answer = "I'm sorry, I couldn't understand the query. Please ask about turbidity, pH, TDS, or water quality.";
        }
      } else if (lang === 'hi-IN') {
        if (text.includes("टर्बिडिटी")) {
          answer = `${targetVillage.name} में पानी की टर्बिडिटी ${getTurbidity(targetVillage.id)} NTU है।`;
        } else if (text.includes("पीएच")) {
          answer = `${targetVillage.name} का पीएच ${targetVillage.ph} है।`;
        } else if (text.includes("टीडीएस")) {
          answer = `${targetVillage.name} का टीडीएस ${targetVillage.tds} ppm है।`;
        } else if (text.includes("गुणवत्ता") || text.includes("कैसी")) {
          answer = `${targetVillage.name} के पानी की गुणवत्ता ${targetVillage.status} है।`;
        } else {
          answer = "क्षमा करें, मैं समझ नहीं पाया। कृपया टर्बिडिटी, पीएच या गुणवत्ता के बारे में पूछें।";
        }
      } else if (lang === 'mr-IN') {
        if (text.includes("टर्बिडिटी")) {
          answer = `${targetVillage.name} मधील पाण्याची टर्बिडिटी ${getTurbidity(targetVillage.id)} NTU आहे.`;
        } else if (text.includes("पीएच")) {
          answer = `${targetVillage.name} चा पीएच ${targetVillage.ph} आहे.`;
        } else if (text.includes("टीडीएस")) {
          answer = `${targetVillage.name} चा टीडीएस ${targetVillage.tds} ppm आहे.`;
        } else if (text.includes("गुणवत्ता") || text.includes("कशी")) {
          answer = `या ${targetVillage.name} मधील पाण्याची गुणवत्ता ${targetVillage.status} आहे.`;
        } else {
          answer = "क्षमस्व, मला समजले नाही. कृपया टर्बिडिटी, पीएच किंवा गुणवत्तेबद्दल विचारा.";
        }
      }
      
      setVoiceResponse(answer);
      
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(answer);
        utterance.lang = lang;
        window.speechSynthesis.speak(utterance);
      }
    }, 800);
  };

  const startListening = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      setVoiceError("Your browser does not support the Web Speech API.");
      return;
    }
    
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = voiceLang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    
    recognition.onstart = () => {
      setIsListening(true);
      setVoiceError(null);
      setVoiceTranscript("Listening...");
      setVoiceResponse("");
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
    
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      processVoiceIntent(transcript, voiceLang);
    };
    
    recognition.onerror = (event) => {
      setVoiceError(`Error occurred in recognition: ${event.error}`);
      setIsListening(false);
    };
    
    recognition.onend = () => {
      setIsListening(false);
    };
    
    recognition.start();
  };
  
  const stopSpeech = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const filteredVillages = villages.filter(v => {
    const matchesSearch = v.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          v.location.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = statusFilter === "ALL" || v.status === statusFilter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="min-h-screen text-slate-800 pb-12">

      <header className="bg-slate-900 text-white border-b-4 border-cyan-600 sticky top-0 z-40 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 min-h-[5rem] flex items-center justify-between gap-4">
          
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-cyan-600 to-teal-500 p-0.5 shadow-md flex items-center justify-center text-white font-extrabold text-2xl">
              💧
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-xl tracking-tight text-white">
                  {t('app_title')}
                </h1>
                <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">
                  {t('badge_national')}
                </span>
              </div>
              <p className="text-xs text-slate-300">{t('app_subtitle')}</p>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-800/80 text-emerald-400 border border-emerald-900/50 flex items-center gap-1 shadow-sm">
                  {t('badge_live_hw')}
                </span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-800/80 text-amber-400 border border-amber-900/50 flex items-center gap-1 shadow-sm">
                  {t('badge_demo_hw')}
                </span>
              </div>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-4">
            <div className="flex items-center gap-4 bg-slate-800/80 px-4 py-2 rounded-xl border border-slate-700">
              <div className="text-center px-2">
                <div className="text-[10px] uppercase font-bold text-slate-400">{t('stat_total_nodes')}</div>
                <div className="text-base font-extrabold text-white">{totalCount}</div>
              </div>
              <div className="w-px h-7 bg-slate-700"></div>
              <div className="text-center px-2">
                <div className="text-[10px] uppercase font-bold text-emerald-400">{t('stat_safe')}</div>
                <div className="text-base font-extrabold text-emerald-400">{safeCount}</div>
              </div>
              <div className="w-px h-7 bg-slate-700"></div>
              <div className="text-center px-2">
                <div className="text-[10px] uppercase font-bold text-amber-400">{t('stat_caution')}</div>
                <div className="text-base font-extrabold text-amber-400">{cautionCount}</div>
              </div>
              <div className="w-px h-7 bg-slate-700"></div>
              <div className="text-center px-2">
                <div className="text-[10px] uppercase font-bold text-rose-400">{t('stat_unsafe')}</div>
                <div className="text-base font-extrabold text-rose-400">{unsafeCount}</div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isClusterActive && (
              <button 
                onClick={() => setCurrentTab('spatial')}
                className="px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-300 animate-pulse flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <span className="w-2 h-2 rounded-full bg-rose-600"></span> 🚨 GIS Cluster Alert ({unsafeCount} Unsafe)
              </button>
            )}

            <button 
              onClick={() => setTelemetryActive(!telemetryActive)} 
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 shadow-sm transition ${telemetryActive ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-slate-200 text-slate-700 border-slate-300'}`}
            >
              <span className={`pulse-dot ${telemetryActive ? 'safe' : ''}`}></span> {telemetryActive ? 'Telemetry Live' : 'Telemetry Paused'}
            </button>

            <select 
              value={currentScenario}
              onChange={(e) => handleScenarioChange(e.target.value)} 
              className="bg-slate-800 text-slate-100 text-xs font-semibold px-3 py-2 rounded-lg border border-slate-700 focus:outline-none focus:border-cyan-500 cursor-pointer"
            >
              <option value="industrial">Scenario: Industrial Spill (Default)</option>
              <option value="normal">Scenario: Normal Operations</option>
              <option value="monsoon">Scenario: Monsoon High Turbidity</option>
            </select>
          </div>

        </div>

        <div className="bg-slate-950 border-t border-slate-800 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-8 overflow-x-auto">
              <button onClick={() => setCurrentTab('overview')} className={`nav-tab-btn py-3 px-1 flex items-center gap-2 text-sm ${currentTab === 'overview' ? 'active' : ''}`}>
                <span>📊</span> {t('tab_overview')}
              </button>
              <button onClick={() => setCurrentTab('spatial')} className={`nav-tab-btn py-3 px-1 flex items-center gap-2 text-sm ${currentTab === 'spatial' ? 'active' : ''}`}>
                <span>🗺️</span> {t('tab_spatial')}
              </button>
              <button onClick={() => setCurrentTab('trends')} className={`nav-tab-btn py-3 px-1 flex items-center gap-2 text-sm ${currentTab === 'trends' ? 'active' : ''}`}>
                <span>📈</span> {t('tab_analytics')}
              </button>
              <button onClick={() => setCurrentTab('whatsapp')} className={`nav-tab-btn py-3 px-1 flex items-center gap-2 text-sm ${currentTab === 'whatsapp' ? 'active' : ''}`}>
                <span>🚨</span> {t('tab_alerts')}
              </button>
              <button onClick={() => setCurrentTab('voice')} className={`nav-tab-btn py-3 px-1 flex items-center gap-2 text-sm ${currentTab === 'voice' ? 'active' : ''}`}>
                <span>🎙️</span> {t('tab_voice')}
              </button>
            </div>

            {/* Language Selector (Moved to Tab bar for cleaner UI) */}
            <div className="hidden lg:flex items-center bg-slate-900 rounded-full border border-slate-700 p-0.5 shadow-inner">
              {[
                { code: 'en', label: 'EN' }, 
                { code: 'hi', label: 'HI' }, 
                { code: 'mr', label: 'MR' }
              ].map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => setCurrentLang(lang.code)}
                  className={`px-3 py-1 text-[10px] font-bold rounded-full transition-all ${currentLang === lang.code ? 'bg-cyan-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">

        {isClusterActive && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 shadow-md cluster-alert-active mb-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="text-3xl">🚨</span>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-extrabold text-rose-800 text-xs tracking-wide uppercase">Multi-Village Contamination Cluster Warning</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">Spatial Correlation 96%</span>
                  </div>
                  <p className="text-xs text-rose-900 leading-relaxed">
                    Correlated contamination detected across <b>Shirur & Mulshi</b>. Both nodes exhibit simultaneous chemical spikes along the Mula river basin. High likelihood of an <b>upstream industrial effluent discharge</b> or shared aquifer contamination.
                  </p>
                </div>
              </div>
              <button onClick={() => setCurrentTab('spatial')} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700 shadow-sm">
                View GIS Live Map →
              </button>
            </div>
          </div>
        )}

        {currentTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

              <div className="lg:col-span-4 space-y-4">
                <div className="glass-panel p-4 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                      <span>🏘️ Village Nodes</span>
                      <span className="text-xs text-slate-500 font-normal">(Select to inspect)</span>
                    </h2>
                    <span className="text-[10px] font-mono text-cyan-800 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200">
                      LoRaWAN Mesh
                    </span>
                  </div>

                  <div className="relative">
                    <input 
                      type="text" 
                      placeholder="Search village or sub-district..." 
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-cyan-600 pl-8 shadow-sm" 
                    />
                    <span className="absolute left-2.5 top-2.5 text-xs text-slate-400">🔍</span>
                  </div>

                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
                    {["ALL", "SAFE", "CAUTION", "UNSAFE"].map(s => (
                      <button 
                        key={s}
                        onClick={() => setStatusFilter(s)}
                        className={`px-2.5 py-1 rounded-md text-xs ${statusFilter === s ? 'font-bold bg-cyan-700 text-white' : 'font-medium text-slate-600 hover:text-slate-900'}`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                    {filteredVillages.map(v => {
                      const isSelected = v.id === selectedVillageId;
                      let badgeClass = "badge-safe";
                      if (v.status === "CAUTION") badgeClass = "badge-caution";
                      if (v.status === "UNSAFE") badgeClass = "badge-unsafe";

                      let dotClass = "safe";
                      if (v.status === "CAUTION") dotClass = "caution";
                      if (v.status === "UNSAFE") dotClass = "unsafe";

                      return (
                        <div 
                          key={v.id}
                          onClick={() => setSelectedVillageId(v.id)} 
                          className={`village-item p-3.5 rounded-xl glass-panel ${isSelected ? 'active' : ''}`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <div className="flex items-center gap-2">
                              <span className={`pulse-dot ${dotClass}`}></span>
                              <span className="font-bold text-sm text-slate-800">{formatName(v.name)}</span>
                            </div>
                            <span className={`px-2 py-0.5 rounded-md text-xs font-semibold ${badgeClass}`}>{v.status}</span>
                          </div>
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span>📍 {v.location}</span>
                            <span className="font-mono text-cyan-700 font-semibold">TDS: {v.tds} ppm</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-6">

                <div className="glass-panel p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-xl font-extrabold text-slate-900">{formatName(selectedVillage.name)}</h2>
                      <p className="text-xs text-slate-500">{selectedVillage.location} • ID: {selectedVillage.id} • GPS: {selectedVillage.coords.lat}, {selectedVillage.coords.lng} • Pop: {selectedVillage.population.toLocaleString()}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500 font-mono bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
                        Updated {selectedVillage.lastUpdated}
                      </span>
                    </div>
                  </div>

                  <div className={`p-4.5 rounded-2xl bg-gradient-to-r border flex flex-wrap items-center justify-between gap-4 ${
                    selectedVillage.status === 'SAFE' 
                      ? 'from-emerald-500/10 to-teal-500/10 border-emerald-300 text-emerald-800' 
                      : (selectedVillage.status === 'CAUTION'
                          ? 'from-amber-500/10 to-yellow-500/10 border-amber-300 text-amber-800'
                          : 'from-rose-500/10 to-red-500/10 border-rose-300 text-rose-800')
                  }`}>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-2xl">{selectedVillage.status === 'SAFE' ? '✅' : (selectedVillage.status === 'CAUTION' ? '⚠️' : '🚫')}</span>
                        <span className="text-xl font-extrabold tracking-wide uppercase">{selectedVillage.status} DRINKING WATER</span>
                        <span className="ml-2 px-2.5 py-0.5 rounded-full text-xs font-bold bg-white/80 text-cyan-800 border border-cyan-300">
                          🤖 {selectedVillage.confidence}% AI Confidence
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-700">
                        {selectedVillage.status === 'SAFE' && 'Water quality meets WHO & IS 10500 drinking standards.'}
                        {selectedVillage.status === 'CAUTION' && 'Moderate parameter deviation. Filtration recommended before consumption.'}
                        {selectedVillage.status === 'UNSAFE' && 'CRITICAL CONTAMINATION: Unfit for human or livestock consumption.'}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold mb-0.5">Forecast Trajectory</div>
                      <div className="text-sm font-bold text-slate-800 flex items-center gap-1 justify-end">
                        ⏳ <span>{selectedVillage.daysToUnsafe}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

                  <div className="glass-panel p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-bold text-slate-700">TDS (Solids)</span>
                      <span className="font-mono">ppm</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-extrabold text-slate-900">{selectedVillage.tds}</span>
                      <span className="text-xs text-slate-500">ppm</span>
                    </div>
                    <div className={`text-[11px] font-bold ${selectedVillage.tdsStatus === 'ZERO_FLOOR_OR_IN_AIR' || selectedVillage.tdsStatus === 'OUT_OF_RANGE' ? 'text-amber-600' : (selectedVillage.tds > 1000 ? 'text-rose-600' : (selectedVillage.tds > 500 ? 'text-amber-600' : 'text-emerald-600'))}`}>
                      {selectedVillage.tdsStatus === 'ZERO_FLOOR_OR_IN_AIR'
                        ? 'Uncertain (Zero-Input Floor / In Air)'
                        : (selectedVillage.tdsStatus === 'OUT_OF_RANGE'
                            ? 'Out of Sensor Range (> 1000 ppm)'
                            : (selectedVillage.tds > 1000 ? 'UNSAFE (> 1000 ppm)' : (selectedVillage.tds > 500 ? 'Caution (500-1000)' : 'Safe (< 500 ppm)')))}
                    </div>
                    <div className="gauge-track">
                      <div className={`gauge-fill ${selectedVillage.tds > 1000 ? 'bg-rose-500' : (selectedVillage.tds > 500 ? 'bg-amber-500' : 'bg-emerald-500')}`} style={{ width: `${Math.min(100, (selectedVillage.tds / 1500) * 100)}%` }}></div>
                    </div>
                    <div className="text-[10px] text-slate-400 flex justify-between font-mono">
                      <span>0</span>
                      <span>500 (Ideal)</span>
                      <span>1500</span>
                    </div>
                  </div>

                  <div className="glass-panel p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-bold text-slate-700">pH Level</span>
                      <span className="font-mono">pH</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-extrabold text-slate-900">{selectedVillage.ph}</span>
                      <span className="text-xs text-slate-500">pH</span>
                    </div>
                    <div className={`text-[11px] font-bold ${selectedVillage.ph < 6.5 || selectedVillage.ph > 8.5 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {selectedVillage.ph < 6.5 ? 'Acidic (< 6.5)' : (selectedVillage.ph > 8.5 ? 'Alkaline (> 8.5)' : 'Optimal (6.5 - 8.5)')}
                    </div>
                    <div className="ph-bar">
                      <div className="ph-pointer" style={{ left: `${Math.min(100, Math.max(0, (selectedVillage.ph / 14) * 100))}%` }}></div>
                    </div>
                    <div className="text-[10px] text-slate-400 flex justify-between font-mono">
                      <span>Acidic</span>
                      <span>7.0 (Safe)</span>
                      <span>Alkaline</span>
                    </div>
                  </div>

                  <div className="glass-panel p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-bold text-slate-700">Turbidity</span>
                      <span className="font-mono">{selectedVillage.turbidityUnit === 'V_uncalibrated' ? 'V (Optical)' : 'NTU'}</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-extrabold text-slate-900">{selectedVillage.turbidity}</span>
                      <span className="text-xs text-slate-500">{selectedVillage.turbidityUnit === 'V_uncalibrated' ? 'V (Uncalibrated)' : 'NTU'}</span>
                    </div>
                    <div className={`text-[11px] font-bold ${selectedVillage.turbidityUnit === 'V_uncalibrated' ? 'text-slate-600' : (selectedVillage.turbidity > 10 ? 'text-rose-600' : (selectedVillage.turbidity > 5 ? 'text-amber-600' : 'text-emerald-600'))}`}>
                      {selectedVillage.turbidityUnit === 'V_uncalibrated'
                        ? `Uncalibrated Optical Signal (${selectedVillage.turbidityStatus || 'RAW_V'})`
                        : (selectedVillage.turbidity > 10 ? 'High Silt (> 10 NTU)' : (selectedVillage.turbidity > 5 ? 'Moderate (5-10 NTU)' : 'Clear (< 5 NTU)'))}
                    </div>
                    <div className="gauge-track">
                      <div className={`gauge-fill ${selectedVillage.turbidity > 10 ? 'bg-rose-500' : (selectedVillage.turbidity > 5 ? 'bg-amber-500' : 'bg-emerald-500')}`} style={{ width: `${Math.min(100, (selectedVillage.turbidity / 25) * 100)}%` }}></div>
                    </div>
                    <div className="text-[10px] text-slate-400 flex justify-between font-mono">
                      <span>0 NTU</span>
                      <span>5 NTU (Limit)</span>
                      <span>25 NTU</span>
                    </div>
                  </div>

                  <div className="glass-panel p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-bold text-slate-700">Aux Telemetry</span>
                      <span className="font-mono">EC / Temp</span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500">Temperature:</span>
                        <span className="font-bold text-cyan-700">{selectedVillage.temp} °C</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500">Conductivity:</span>
                        <span className="font-bold text-cyan-700">{selectedVillage.ec} µS/cm</span>
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-600 bg-slate-100 p-1.5 rounded border border-slate-200">
                      ⚡ High EC confirms ion concentration.
                    </div>
                  </div>

                </div>

                <div className="glass-panel p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                        🧠 Why this result? (SHAP Explainability Panel)
                      </h3>
                      <p className="text-xs text-slate-500">Feature contribution analysis explaining risk rating</p>
                    </div>
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-cyan-100 text-cyan-800 border border-cyan-300">
                      SHAP Kernel
                    </span>
                  </div>

                  <div className="space-y-3">
                    {selectedVillage.shap.map((item, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800">{item.param}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-500 font-mono text-[11px]">{item.impact}</span>
                            <span className="font-bold text-cyan-700 font-mono">{item.pct}% Risk Weight</span>
                          </div>
                        </div>
                        <div className="shap-bar-bg">
                          <div className={`shap-bar-fill ${item.direction === 'negative' ? (selectedVillage.status === 'UNSAFE' ? 'bg-rose-500' : 'bg-amber-500') : 'bg-emerald-500'}`} style={{ width: `${item.pct}%` }}></div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="text-xs text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200 leading-relaxed font-medium">
                    💡 <b>AI SHAP Diagnostic:</b> <b>{selectedVillage.shap[0].param}</b> is the primary risk driver ({selectedVillage.shap[0].pct}% contribution), heavily influencing the neural classifier output.
                  </div>
                </div>

                <div className="glass-panel p-5 space-y-4">
                  <div className="border-b border-slate-100 pb-3">
                    <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                      📷 Secondary Visual Verification
                    </h3>
                    <p className="text-xs text-slate-500">
                      Verify the water sample visually using a photo.
                    </p>
                  </div>

                  {!verificationImagePreview ? (
                    <label className="border-2 border-dashed border-slate-300 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 hover:border-cyan-400 transition">
                      <span className="text-3xl mb-2">📸</span>
                      <span className="text-sm font-bold text-slate-700">Upload / Capture Photo</span>
                      <span className="text-[10px] text-slate-500 mt-1">JPG, PNG, WEBP</span>
                      <input 
                        type="file" 
                        accept="image/*" 
                        capture="environment" 
                        className="hidden" 
                        onChange={handleImageChange}
                      />
                    </label>
                  ) : (
                    <div className="space-y-4">
                      <div className="relative">
                        <img 
                          src={verificationImagePreview} 
                          alt="Water Sample Preview" 
                          className="w-full h-48 object-cover rounded-xl border border-slate-200"
                        />
                        <button 
                          onClick={handleRemoveImage}
                          className="absolute top-2 right-2 bg-rose-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold hover:bg-rose-600 shadow-sm"
                        >
                          ✕
                        </button>
                      </div>

                      {!verificationResult ? (
                        <button 
                          onClick={handleAnalyzeImage}
                          disabled={isAnalyzingVisual}
                          className={`w-full py-2.5 rounded-xl text-xs font-bold text-white shadow-sm flex items-center justify-center gap-2 ${isAnalyzingVisual ? 'bg-cyan-400 cursor-not-allowed' : 'bg-cyan-600 hover:bg-cyan-700'}`}
                        >
                          {isAnalyzingVisual ? '⏳ Processing OpenCV Heuristics...' : '🔍 Analyze Image'}
                        </button>
                      ) : (
                        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3">
                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div>
                              <div className="text-slate-500 mb-0.5">Visual Observation</div>
                              <div className="font-bold text-slate-800">{verificationResult.visual_class}</div>
                            </div>
                            <div>
                              <div className="text-slate-500 mb-0.5">Visual Confidence</div>
                              <div className="font-bold text-slate-800">{verificationResult.confidence}%</div>
                            </div>
                            <div className="col-span-2 mt-1">
                              <div className="text-slate-500 mb-0.5">Description</div>
                              <div className="text-xs text-slate-700">{verificationResult.description}</div>
                            </div>
                          </div>
                          
                          <div className="pt-3 border-t border-slate-200 space-y-3">
                            {(() => {
                              const status = selectedVillage.status;
                              const vc = verificationResult.visual_class;
                              
                              let discrepancyTitle = "";
                              let discrepancyDesc = "";
                              let discrepancyAction = "";

                              if (status === "CAUTION" && (vc === "Clear" || vc === "Slightly Cloudy")) {
                                discrepancyTitle = "⚠️ Visual Discrepancy Detected";
                                discrepancyDesc = "The water appears visually clear, but the sensor-based assessment indicates caution.";
                                discrepancyAction = "Recommended Action: Perform further verification of the water sample.";
                              } else if (status === "SAFE" && (vc === "Cloudy" || vc === "Highly Cloudy")) {
                                discrepancyTitle = "⚠️ Visual Discrepancy Detected";
                                discrepancyDesc = "The sample appears visibly cloudy/discolored, while the sensor-based assessment indicates safe.";
                                discrepancyAction = "Recommended Action: Perform further verification.";
                              } else if (status === "UNSAFE" && (vc === "Clear" || vc === "Slightly Cloudy")) {
                                discrepancyTitle = "⚠️ Visual Discrepancy Detected";
                                discrepancyDesc = "Although the sample appears visually clear, the sensor-based assessment indicates unsafe conditions. Do not treat the visual result as overriding the sensor assessment.";
                                discrepancyAction = "Further verification is recommended.";
                              } else if (status === "SAFE" && (vc === "Clear" || vc === "Slightly Cloudy")) {
                                discrepancyTitle = "✓ No visual discrepancy detected.";
                              } else if ((status === "UNSAFE" || status === "CAUTION") && (vc === "Cloudy" || vc === "Highly Cloudy")) {
                                discrepancyTitle = "⚠️ Both sensor and visual assessment indicate concern.";
                                discrepancyAction = "Further verification is recommended.";
                              } else {
                                discrepancyTitle = "⚠ Visual Discrepancy Detected";
                                discrepancyAction = "Further verification is recommended.";
                              }
                              
                              return (
                                <div className="space-y-3">
                                  <div className={`p-3 rounded-lg border text-xs leading-relaxed ${discrepancyTitle.includes('⚠') ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
                                    <div className="font-bold mb-1">{discrepancyTitle}</div>
                                    {discrepancyDesc && <div className="mb-1">{discrepancyDesc}</div>}
                                    {discrepancyAction && <div className="font-semibold">{discrepancyAction}</div>}
                                  </div>
                                  
                                  {discrepancyAction && (
                                    <button 
                                      onClick={() => handleRequestFurtherVerification(discrepancyDesc ? `${discrepancyDesc} ${discrepancyAction}` : discrepancyAction)}
                                      disabled={isRequestingVerification}
                                      className={`w-full py-2 rounded-lg text-xs font-bold text-white shadow-sm flex items-center justify-center gap-2 ${isRequestingVerification ? 'bg-amber-400 cursor-not-allowed' : 'bg-amber-600 hover:bg-amber-700'}`}
                                    >
                                      {isRequestingVerification ? '⏳ Requesting...' : '🔍 Request Further Verification'}
                                    </button>
                                  )}
                                </div>
                              );
                            })()}
                          </div>

                          <div className="bg-cyan-50 text-cyan-800 text-[10px] p-2 rounded-lg leading-relaxed flex items-start gap-1.5 border border-cyan-100 mt-2">
                            <span className="text-xs">ℹ</span>
                            <span>Visual observation and sensor reading are shown together for secondary verification. Visual verification estimates water appearance from the photograph and does not replace sensor-based or laboratory water-quality measurements.</span>
                          </div>

                        </div>
                      )}
                    </div>
                  )}
                </div>

              </div>
            </div>
          </div>
        )}

        {currentTab === 'spatial' && (
          <div className="space-y-6">
            <div className="glass-panel p-6 space-y-5">
              <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-extrabold text-lg text-slate-900 flex items-center gap-2">
                    🗺️ GIS Live OpenStreetMap Surveillance (Pune District)
                  </h3>
                  <p className="text-xs text-slate-500">Real-time GPS mapping of all 5 monitored rural village nodes & river basin contamination vector</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-300 flex items-center gap-1">
                    <span className="pulse-dot unsafe"></span> Contamination Cluster Active
                  </span>
                </div>
              </div>

              <div ref={mapContainerRef} className="h-[460px] w-full rounded-2xl border border-slate-300 shadow-md overflow-hidden relative z-0"></div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs space-y-1">
                  <div className="font-bold text-slate-800 flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-emerald-600 inline-block"></span> 🟢 Safe Nodes (2)
                  </div>
                  <p className="text-slate-500 text-[11px]">Khed Borewell 1 & Junnar School Tank (Normal parameters)</p>
                </div>
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs space-y-1">
                  <div className="font-bold text-slate-800 flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-amber-600 inline-block"></span> 🟡 Caution Nodes (1)
                  </div>
                  <p className="text-slate-500 text-[11px]">Haveli Community Well 3 (Gradual mineral accumulation)</p>
                </div>
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs space-y-1">
                  <div className="font-bold text-slate-800 flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-rose-600 inline-block animate-pulse"></span> 🔴 Unsafe Cluster (2)
                  </div>
                  <p className="text-slate-500 text-[11px]">Shirur Hand Pump 2 & Mulshi River Intake 1 (Shared Mula river contamination)</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {currentTab === 'trends' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

              <div className="lg:col-span-8 glass-panel p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-1.5">
                      📈 14-Day Telemetry Trend & 5-Day AI Forecast ({formatName(selectedVillage.name)})
                    </h3>
                    <p className="text-xs text-slate-500">Historical TDS levels with projected drift trajectory</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                      <span className="w-3 h-0.5 bg-rose-600 inline-block"></span> Historical TDS
                    </span>
                    <span className="flex items-center gap-1.5 text-cyan-700 font-medium">
                      <span className="w-3 h-0.5 bg-cyan-600 border-b border-dashed border-cyan-600 inline-block"></span> 5-Day Forecast
                    </span>
                  </div>
                </div>

                <div className="h-80 w-full">
                  <canvas ref={chartCanvasRef}></canvas>
                </div>
              </div>

              <div className="lg:col-span-4 glass-panel p-5 space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="border-b border-slate-100 pb-3">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-extrabold text-sm text-slate-900">
                        Autoencoder Anomaly Detector
                      </h3>
                      <span className={`px-3 py-1 rounded-full text-xs font-extrabold border ${
                        selectedVillage.anomalyType.includes("Spike") 
                          ? 'bg-rose-100 text-rose-700 border-rose-300' 
                          : (selectedVillage.anomalyType.includes("Drift") 
                              ? 'bg-amber-100 text-amber-700 border-amber-300' 
                              : 'bg-emerald-100 text-emerald-700 border-emerald-300')
                      }`}>
                        {selectedVillage.anomalyType}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">Neural Network Reconstruction Error Analysis</p>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200 font-medium">
                    {selectedVillage.anomalyType.includes("Spike") && "Neural autoencoder reconstruction error exceeded threshold (0.91/1.00). Indicates abrupt contamination event (e.g., chemical dump or sewer seepage)."}
                    {selectedVillage.anomalyType.includes("Drift") && "LSTM baseline forecasting detected a steady upward drift of +22 ppm TDS/day over 14 days. Likely aquifer mineral depletion or agricultural run-off."}
                    {selectedVillage.anomalyType.includes("Baseline") && "Telemetry signals strictly align with trained neural autoencoder baseline. No sensor anomalies or contamination spikes detected."}
                  </p>
                </div>

                <div className="space-y-1.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 font-semibold">Anomaly Severity Index</span>
                    <span className="font-bold text-rose-600 font-mono">{selectedVillage.anomalyScore} / 1.00</span>
                  </div>
                  <div className="gauge-track">
                    <div className="gauge-fill bg-rose-500" style={{ width: `${selectedVillage.anomalyScore * 100}%` }}></div>
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

        {currentTab === 'whatsapp' && (
          <div className="space-y-6 max-w-4xl mx-auto">
            <div className="glass-panel p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between border-b border-slate-200 pb-4 gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-600 flex items-center justify-center text-white text-lg font-bold shadow-md">
                    💬
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-extrabold text-base text-slate-900">WhatsApp Emergency Broadcast Network</h3>
                      {recentAlerts.length > 0 && (
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide uppercase border shadow-sm ${
                          recentAlerts[0].status === "Resolved"
                            ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                            : recentAlerts[0].status === "Acknowledged"
                            ? "bg-blue-100 text-blue-800 border-blue-300"
                            : recentAlerts[0].status === "Escalated"
                            ? "bg-rose-100 text-rose-800 border-rose-400 animate-pulse"
                            : "bg-amber-100 text-amber-800 border-amber-300 animate-pulse"
                        }`}>
                          Action Status: {recentAlerts[0].status}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-emerald-700 font-bold">Active Sarpanch & ASHA Worker Dispatch Feed {recentAlerts.length > 0 ? `(Latest Alert: ${recentAlerts[0].village} - ${recentAlerts[0].status})` : ""}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-300">
                  {["en", "mr", "hi"].map(l => (
                    <button 
                      key={l}
                      onClick={() => setCurrentLang(l)}
                      className={`px-3 py-1 rounded-md text-xs font-bold ${currentLang === l ? 'bg-cyan-700 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      {l === 'en' ? 'English' : (l === 'mr' ? 'मराठी' : 'हिंदी')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="whatsapp-chat-box p-4 space-y-3.5 h-80 overflow-y-auto">
                {(whatsappLogs[currentLang] || whatsappLogs.en).map((msg, idx) => (
                  <div key={idx} className={`flex ${idx === 1 ? 'justify-start' : 'justify-end'}`}>
                    <div className={`${idx === 1 ? 'whatsapp-message-in' : 'whatsapp-message'} max-w-[88%] p-3 text-xs leading-relaxed`}>
                      <div className={`font-bold ${idx === 1 ? 'text-cyan-800' : 'text-emerald-900'} mb-1 flex items-center justify-between gap-4`}>
                        <span>{msg.sender}</span>
                        <span className="text-[10px] text-slate-500 font-normal">{msg.time}</span>
                      </div>
                      <p className="whitespace-pre-line text-slate-800 font-medium">{msg.text}</p>
                      <div className="text-[9px] text-right mt-1 text-slate-500 font-mono">
                        {idx !== 1 && '✓✓ Delivered to Village Sarpanch'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button 
                onClick={handleSendWhatsAppAlert}
                disabled={isDispatchingAlert}
                className={`w-full py-3 rounded-xl text-xs font-extrabold shadow-md transition flex items-center justify-center gap-2 ${isDispatchingAlert ? 'bg-slate-300 text-slate-500 cursor-not-allowed' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}
              >
                <span>{isDispatchingAlert ? '⏳' : '📲'}</span> {isDispatchingAlert ? 'Sending WhatsApp Alert...' : 'Dispatch Live Twilio WhatsApp Alert'}
              </button>
            </div>
          </div>
        )}

        {currentTab === 'voice' && (
          <div className="space-y-6 max-w-3xl mx-auto">
            <div className="glass-panel p-6 space-y-5 relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">🎙️</span>
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900">Awaaz AI - Multilingual Voice Assistant</h3>
                    <p className="text-xs text-cyan-800 font-semibold">Rural Audio Query & Text-To-Speech Synthesis Engine</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <select 
                    value={voiceLang}
                    onChange={(e) => setVoiceLang(e.target.value)}
                    className="text-xs font-bold px-2 py-1.5 rounded-md bg-slate-100 text-slate-800 border border-slate-300 cursor-pointer outline-none focus:border-cyan-500 shadow-sm"
                  >
                    <option value="en-IN">🌐 English</option>
                    <option value="hi-IN">🌐 Hindi (हिंदी)</option>
                    <option value="mr-IN">🌐 Marathi (मराठी)</option>
                  </select>
                </div>
              </div>
              
              {voiceError && (
                <div className="px-4 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  ⚠️ {voiceError}
                </div>
              )}

              <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 space-y-4 shadow-lg relative">
                <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">User Speech Input:</div>
                <div className="text-sm font-bold text-cyan-300 italic">{voiceTranscript}</div>

                {isListening && (
                  <div className="absolute top-4 right-4 flex items-center gap-2 text-xs font-bold text-rose-400 animate-pulse">
                    <div className="w-2 h-2 rounded-full bg-rose-500"></div> Listening...
                  </div>
                )}

                {isVoiceProcessing && (
                  <div className="flex items-center justify-center gap-1.5 py-3">
                    <div className="wave-bar"></div>
                    <div className="wave-bar"></div>
                    <div className="wave-bar"></div>
                    <div className="wave-bar"></div>
                    <div className="wave-bar"></div>
                  </div>
                )}

                <div className="text-xs text-slate-400 font-bold uppercase tracking-wider pt-3 border-t border-slate-800">AI Speech Response:</div>
                <div className="text-xs text-slate-200 leading-relaxed font-medium">
                  {voiceResponse}
                </div>
              </div>

              <div className="flex items-center justify-center gap-4 pt-2">
                <button 
                  onClick={startListening} 
                  disabled={isListening}
                  className={`flex-1 py-3.5 rounded-xl text-sm font-extrabold shadow-md flex items-center justify-center gap-2 transition ${isListening ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-cyan-600 hover:bg-cyan-700 text-white'}`}
                >
                  🎙️ {isListening ? 'Listening...' : 'Ask Assistant'}
                </button>
                <button 
                  onClick={stopSpeech}
                  className="px-6 py-3.5 rounded-xl text-sm font-bold bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 transition shadow-sm"
                >
                  ⏹️ Stop Audio
                </button>
              </div>
            </div>
          </div>
        )}

      </main>

      {toastMessage && (
        <div className="fixed bottom-6 right-6 px-4 py-3 rounded-xl bg-slate-900 text-white border border-slate-700 shadow-2xl text-xs font-bold z-50 animate-bounce">
          {toastMessage}
        </div>
      )}

    </div>
  );
}
