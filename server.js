require("dotenv").config();
const twilio = require("twilio");

const twilioClient = twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
);
const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");
const fs = require("fs");
const path = require("path");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: "*"
    }
});



const PORT = 3000;



// ======================================================
// CONFIGURATION
// ======================================================

const DETECTION_RADIUS_KM = 2 ;

// Automatic Emergency Parameters
const AUTO_EMERGENCY_ENABLED = true;
const EMERGENCY_TYPES = [
    "Heart Attack",
    "Accident",
    "Stroke",
    "Fracture",
    "Burn",
    "Poisoning",
    "Drowning",
    "Asthma",
    "Appendicitis",
    "Food Poisoning"
];

// Indian Cities with GPS coordinates
const INDIAN_CITIES = [
    { name: "New Delhi", lat: 28.7041, lon: 77.1025, hospitals: ["HOSP-DELHI-001", "HOSP-DELHI-002", "HOSP-DELHI-003", "HOSP-DELHI-004"] },
    { name: "Mumbai", lat: 19.0760, lon: 72.8777, hospitals: ["HOSP-MUMBAI-001", "HOSP-MUMBAI-002", "HOSP-MUMBAI-003", "HOSP-MUMBAI-004"] },
    { name: "Bangalore", lat: 12.9716, lon: 77.5946, hospitals: ["HOSP-BANGALORE-001", "HOSP-BANGALORE-002", "HOSP-BANGALORE-003", "HOSP-BANGALORE-004"] },
    { name: "Hyderabad", lat: 17.3850, lon: 78.4867, hospitals: ["HOSP-HYDERABAD-001", "HOSP-HYDERABAD-002", "HOSP-HYDERABAD-003"] },
    { name: "Kolkata", lat: 22.5726, lon: 88.3639, hospitals: ["HOSP-KOLKATA-001", "HOSP-KOLKATA-002", "HOSP-KOLKATA-003"] },
    { name: "Chennai", lat: 13.0827, lon: 80.2105, hospitals: ["HOSP-CHENNAI-001", "HOSP-CHENNAI-002"] },
    { name: "Pune", lat: 18.5204, lon: 73.8567, hospitals: ["HOSP-PUNE-001", "HOSP-PUNE-002"] },
    { name: "Ahmedabad", lat: 23.0225, lon: 72.5714, hospitals: ["HOSP-AHMEDABAD-001", "HOSP-AHMEDABAD-002"] },
    { name: "Jaipur", lat: 26.9124, lon: 75.7873, hospitals: ["HOSP-JAIPUR-001", "HOSP-JAIPUR-002"] },
    { name: "Lucknow", lat: 26.8467, lon: 80.9462, hospitals: ["HOSP-LUCKNOW-001", "HOSP-LUCKNOW-002"] },
    { name: "Surat", lat: 21.1458, lon: 72.8321, hospitals: ["HOSP-SURAT-001"] },
    { name: "Indore", lat: 22.7196, lon: 75.8577, hospitals: ["HOSP-INDORE-001"] },
    { name: "Bhopal", lat: 23.1815, lon: 77.4140, hospitals: ["HOSP-BHOPAL-001"] },
    { name: "Gurgaon", lat: 28.4595, lon: 77.0266, hospitals: ["HOSP-GURGAON-001"] },
    { name: "Noida", lat: 28.5355, lon: 77.3910, hospitals: ["HOSP-NOIDA-001"] },
    { name: "Kochi", lat: 9.9312, lon: 76.2673, hospitals: ["HOSP-KOCHI-001", "HOSP-KOCHI-002"] },
    { name: "Coimbatore", lat: 11.0081, lon: 76.9560, hospitals: ["HOSP-COIMBATORE-001"] }
];

// ======================================================
// MIDDLEWARE
// ======================================================

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));


// ======================================================
// TRAFFIC SIGNAL DATA
// ======================================================

const signalsFile = path.join(
    __dirname,
    "data",
    "signals.json"
);

let signals = JSON.parse(
    fs.readFileSync(signalsFile, "utf8")
);

// ======================================================
// HOSPITALS DATA
// ======================================================

const hospitalsFile = path.join(
    __dirname,
    "data",
    "hospitals.json"
);

let hospitals = JSON.parse(
    fs.readFileSync(hospitalsFile, "utf8")
);

// ======================================================
// EMERGENCIES DATA
// ======================================================

const emergenciesFile = path.join(
    __dirname,
    "data",
    "emergencies.json"
);

let emergencies = [];

// Load existing emergencies
try {
    emergencies = JSON.parse(
        fs.readFileSync(emergenciesFile, "utf8")
    );
} catch (error) {
    emergencies = [];
}

// ======================================================
// AMBULANCE DATA
// ======================================================

let ambulance = {
    id: "AMB-001",

    latitude: 12.9710,

    longitude: 77.5900,

    speed: 45,

    direction: "North",

    emergency: true,

    sensorDetected: false,

    status: "ACTIVE",

    lastUpdate: new Date().toISOString(),

    // Patient information
    patientLocation: {
        latitude: 12.9710,
        longitude: 77.5900,
        address: "Emergency Location"
    },

    // Destination hospital
    destinationHospital: "HOSP-001",

    // Route information
    route: {
        from: {
            latitude: 12.9710,
            longitude: 77.5900
        },
        to: {
            latitude: 12.9750,
            longitude: 77.6000
        },
        distanceKm: 0,
        estimatedTimeMinutes: 0
    }
};

// ======================================================
// HAVERSINE DISTANCE
// Calculates distance between two GPS coordinates
// ======================================================

function calculateDistance(
    lat1,
    lon1,
    lat2,
    lon2
) {

    const EARTH_RADIUS_KM = 6371;

    const dLat =
        (lat2 - lat1) *
        Math.PI /
        180;

    const dLon =
        (lon2 - lon1) *
        Math.PI /
        180;

    const a =
        Math.sin(dLat / 2) *
        Math.sin(dLat / 2) +

        Math.cos(lat1 * Math.PI / 180) *
        Math.cos(lat2 * Math.PI / 180) *

        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c =
        2 *
        Math.atan2(
            Math.sqrt(a),
            Math.sqrt(1 - a)
        );

    return EARTH_RADIUS_KM * c;
}

// ======================================================
// FIND NEARBY SIGNALS
// ======================================================

function getSignalsWithDistance() {

    return signals.map(signal => {

        const distance =
            calculateDistance(
                ambulance.latitude,
                ambulance.longitude,
                signal.latitude,
                signal.longitude
            );

        return {
            ...signal,

            distanceKm:
                Number(
                    distance.toFixed(3)
                ),

            detected:
                distance <= DETECTION_RADIUS_KM
        };
    });
}

// ======================================================
// FIND SIGNALS ALONG ROUTE
// Detects signals between patient location and hospital
// ======================================================

function getSignalsAlongRoute() {

    const {
        from,
        to
    } = ambulance.route;

    const ROUTE_DETECTION_RADIUS = 0.5; // km on either side of route

    // Calculate midpoint between start and end
    const midLat = (from.latitude + to.latitude) / 2;
    const midLon = (from.longitude + to.longitude) / 2;

    // Calculate total route distance
    const routeDistance = calculateDistance(
        from.latitude,
        from.longitude,
        to.latitude,
        to.longitude
    );

    return signals.map(signal => {

        // Distance from signal to route midpoint
        const distanceToMidpoint =
            calculateDistance(
                midLat,
                midLon,
                signal.latitude,
                signal.longitude
            );

        // Signal is relevant if it's near the route
        const isAlongRoute =
            distanceToMidpoint <= (routeDistance / 2 + ROUTE_DETECTION_RADIUS);

        // Also calculate distance from current ambulance position
        const distanceFromAmbulance =
            calculateDistance(
                ambulance.latitude,
                ambulance.longitude,
                signal.latitude,
                signal.longitude
            );

        return {
            ...signal,

            distanceKm:
                Number(
                    distanceFromAmbulance.toFixed(3)
                ),

            distanceToRoute:
                Number(
                    distanceToMidpoint.toFixed(3)
                ),

            detected:
                distanceFromAmbulance <= DETECTION_RADIUS_KM,

            alongRoute:
                isAlongRoute,

            routeRelevance:
                isAlongRoute ? "HIGH" : "LOW"
        };
    });
}

// ======================================================
// FIND NEAREST HOSPITAL
// ======================================================

function findNearestHospital(latitude, longitude) {

    if (hospitals.length === 0) {
        return null;
    }

    let nearest = null;
    let minDistance = Infinity;

    hospitals.forEach(hospital => {

        const distance = calculateDistance(
            latitude,
            longitude,
            hospital.latitude,
            hospital.longitude
        );

        if (distance < minDistance) {

            minDistance = distance;
            nearest = {
                ...hospital,
                distanceKm: Number(distance.toFixed(2))
            };
        }
    });

    return nearest;
}

// ======================================================
// FIND NEAREST AMBULANCE
// ======================================================

function findNearestAmbulance(latitude, longitude) {

    // For now, return the current ambulance if it exists
    // In a multi-ambulance system, this would search through all ambulances
    
    const distance = calculateDistance(
        latitude,
        longitude,
        ambulance.latitude,
        ambulance.longitude
    );

    return {
        ...ambulance,
        distanceKm: Number(distance.toFixed(2)),
        eta: Math.round((distance / ambulance.speed) * 60) // minutes
    };
}

// ======================================================
// AUTOMATIC EMERGENCY CALL GENERATION
// ======================================================

function generateRandomEmergency() {

    // Select random city
    const city = INDIAN_CITIES[
        Math.floor(Math.random() * INDIAN_CITIES.length)
    ];

    // Add random offset to city coordinates (within ~2km)
    const latOffset = (Math.random() - 0.5) * 0.02;
    const lonOffset = (Math.random() - 0.5) * 0.02;

    const latitude = city.lat + latOffset;
    const longitude = city.lon + lonOffset;

    // Random emergency details
    const emergencyType = EMERGENCY_TYPES[
        Math.floor(Math.random() * EMERGENCY_TYPES.length)
    ];

    const patientNames = [
        "Rajesh Kumar",
        "Priya Singh",
        "Amit Patel",
        "Neha Sharma",
        "Vikram Reddy",
        "Anjali Mishra",
        "Suresh Verma",
        "Deepika Nair",
        "Arjun Desai",
        "Sakshi Gupta"
    ];

    return {
        patientName: patientNames[
            Math.floor(Math.random() * patientNames.length)
        ],
        patientPhone: `+91-${Math.floor(Math.random() * 9000000000 + 1000000000)}`,
        latitude,
        longitude,
        address: `${city.name}, India`,
        emergency_type: emergencyType,
        description: `Auto-detected emergency: ${emergencyType}`
    };
}

// ======================================================
// PROCESS AUTOMATIC EMERGENCY
// ======================================================

async function processAutoEmergency() {

    if (!AUTO_EMERGENCY_ENABLED) {
        return;
    }

    const emergencyData = generateRandomEmergency();

    // Call the emergency endpoint logic
    const {
        patientName,
        patientPhone,
        latitude,
        longitude,
        address,
        emergency_type,
        description
    } = emergencyData;

    // Validate coordinates
    if (
        typeof latitude !== "number" ||
        typeof longitude !== "number"
    ) {
        return;
    }

    // Create emergency case
    const emergencyId = `EMRG-${Date.now()}`;

    const emergencyCase = {
        id: emergencyId,
        patientName,
        patientPhone,
        location: {
            latitude,
            longitude,
            address
        },
        emergencyType: emergency_type,
        description,
        status: "RECEIVED",
        createdAt: new Date().toISOString(),
        nearestHospital: null,
        nearestAmbulance: null,
        assignedAmbulance: null,
        notificationSent: false,
        isAutomatic: true
    };

    // Find nearest hospital
    const nearestHospital = findNearestHospital(
        latitude,
        longitude
    );

    emergencyCase.nearestHospital = nearestHospital;

    // Find nearest ambulance
    const nearestAmbulance = findNearestAmbulance(
        latitude,
        longitude
    );

    emergencyCase.nearestAmbulance = nearestAmbulance;

    // Store emergency
    emergencies.push(emergencyCase);

    // Save to file
    fs.writeFileSync(
        emergenciesFile,
        JSON.stringify(emergencies, null, 2)
    );

    // Assign ambulance
    ambulance.emergency = true;
    ambulance.status = "ACTIVE";
    ambulance.patientLocation = emergencyCase.location;
    ambulance.destinationHospital = 
        nearestHospital ? nearestHospital.id : "HOSP-DELHI-001";

    emergencyCase.assignedAmbulance = ambulance.id;

    updateRoute();

    // Broadcast emergency alert
    io.emit(
        "emergencyAlert",
        {
            emergency: emergencyCase,
            ambulance,
            hospital: nearestHospital
        }
    );

    console.log(
        `🚨 AUTO-EMERGENCY: ${emergencyId} - ${patientName} at ${address}`
    );

    broadcastSystemState();
}

// ======================================================
// TRAFFIC CONTROL ALGORITHM
// Uses both proximity and route-based detection
// ======================================================

function calculateTrafficPriority() {

    let signalData =
        getSignalsAlongRoute();

    // Find signals detected by proximity (1.5 km)
    const nearbySignals =
        signalData.filter(
            signal => signal.detected
        );

    // Find signals along the planned route
    const routeSignals =
        signalData.filter(
            signal => signal.alongRoute
        );

    // Default: no priority signal
    let prioritySignal = null;

    // Activate emergency traffic control when:
    // 1. Ambulance in emergency mode AND active status
    // 2. AND there are signals nearby OR along route
    if (
        ambulance.emergency &&
        ambulance.status === "ACTIVE" &&
        (nearbySignals.length > 0 || routeSignals.length > 0)
    ) {

        // Prioritize nearby signals, then route signals
        const allPrioritySignals = [
            ...nearbySignals,
            ...routeSignals
        ];

        // Select nearest signal
        prioritySignal =
            allPrioritySignals.reduce(
                (nearest, current) => {

                    if (!nearest) {
                        return current;
                    }

                    return current.distanceKm <
                        nearest.distanceKm
                        ? current
                        : nearest;

                },
                null
            );
    }

    signalData =
        signalData.map(signal => {

            const isPriority =
                prioritySignal &&
                signal.id === prioritySignal.id;

            return {

                ...signal,

                priority:
                    Boolean(isPriority),

                trafficStatus:
                    isPriority
                        ? "GREEN"
                        : "NORMAL"
            };
        });

    // Sensor is considered active when
    // ambulance is inside detection range
    ambulance.sensorDetected =
        nearbySignals.length > 0;

    return {
        signals: signalData,

        prioritySignal:
            prioritySignal
                ? prioritySignal.id
                : null,

        nearbyCount:
            nearbySignals.length,

        routeCount:
            routeSignals.length,

        totalDetected:
            nearbySignals.length + routeSignals.length
    };
}

// ======================================================
// BROADCAST SYSTEM STATE
// ======================================================

function broadcastSystemState() {

    const traffic =
        calculateTrafficPriority();

    ambulance.lastUpdate =
        new Date().toISOString();

    io.emit(
        "systemUpdate",
        {
            ambulance,
            ...traffic,

            detectionRadiusKm:
                DETECTION_RADIUS_KM,

            serverTime:
                new Date().toISOString()
        }
    );
}

// ======================================================
// GET COMPLETE SYSTEM STATUS
// ======================================================

app.get(
    "/api/status",
    (req, res) => {

        const traffic =
            calculateTrafficPriority();

        res.json({

            success: true,

            ambulance,

            ...traffic,

            detectionRadiusKm:
                DETECTION_RADIUS_KM
        });
    }
);

// ======================================================
// GET AMBULANCE
// ======================================================

app.get(
    "/api/ambulance",
    (req, res) => {

        res.json(ambulance);
    }
);

// ======================================================
// GET TRAFFIC SIGNALS
// ======================================================

app.get(
    "/api/signals",
    (req, res) => {

        const traffic =
            calculateTrafficPriority();

        res.json(traffic);
    }
);

// ======================================================
// UPDATE AMBULANCE GPS
// ======================================================

app.post(
    "/api/ambulance/location",
    (req, res) => {

        const {
            latitude,
            longitude,
            speed,
            direction
        } = req.body;

        if (
            typeof latitude !== "number" ||
            typeof longitude !== "number"
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Latitude and longitude must be numbers."
            });
        }

        if (
            latitude < -90 ||
            latitude > 90
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Invalid latitude."
            });
        }

        if (
            longitude < -180 ||
            longitude > 180
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Invalid longitude."
            });
        }

        ambulance.latitude =
            latitude;

        ambulance.longitude =
            longitude;

        if (
            typeof speed === "number"
        ) {

            ambulance.speed =
                Math.max(0, speed);
        }

        if (
            typeof direction === "string"
        ) {

            ambulance.direction =
                direction;
        }

        broadcastSystemState();

        res.json({

            success: true,

            message:
                "Ambulance location updated.",

            ambulance,

            traffic:
                calculateTrafficPriority()
        });
    }
);

// ======================================================
// SENSOR ENDPOINT
// ======================================================

app.post(
    "/api/sensor",
    (req, res) => {

        const {
            sensorId,
            detected,
            latitude,
            longitude
        } = req.body;

        if (
            typeof detected !== "boolean"
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Sensor detected value must be true or false."
            });
        }

        if (
            typeof latitude === "number" &&
            typeof longitude === "number"
        ) {

            ambulance.latitude =
                latitude;

            ambulance.longitude =
                longitude;
        }

        ambulance.sensorDetected =
            detected;

        broadcastSystemState();

        res.json({

            success: true,

            sensorId:
                sensorId || "SENSOR-001",

            detected,

            ambulance
        });
    }
);

// ======================================================
// EMERGENCY MODE
// ======================================================

app.post(
    "/api/emergency",
    (req, res) => {

        const {
            emergency
        } = req.body;

        if (
            typeof emergency !== "boolean"
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Emergency must be true or false."
            });
        }

        ambulance.emergency =
            emergency;

        ambulance.status =
            emergency
                ? "ACTIVE"
                : "NORMAL";

        broadcastSystemState();

        res.json({

            success: true,

            emergency,

            ambulance
        });
    }
);

// ======================================================
// GET HOSPITALS LIST
// ======================================================

app.get(
    "/api/hospitals",
    (req, res) => {

        res.json({

            success: true,

            hospitals: hospitals,

            count: hospitals.length
        });
    }
);

// ======================================================
// UPDATE PATIENT LOCATION
// ======================================================

app.post(
    "/api/patient/location",
    (req, res) => {

        const {
            latitude,
            longitude,
            address
        } = req.body;

        if (
            typeof latitude !== "number" ||
            typeof longitude !== "number"
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Latitude and longitude must be numbers."
            });
        }

        if (
            latitude < -90 ||
            latitude > 90
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Invalid latitude."
            });
        }

        if (
            longitude < -180 ||
            longitude > 180
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Invalid longitude."
            });
        }

        // Update patient location
        ambulance.patientLocation = {
            latitude,
            longitude,
            address: address || "Patient Location"
        };

        // Update ambulance position to patient location
        ambulance.latitude = latitude;
        ambulance.longitude = longitude;

        // Calculate new route
        updateRoute();

        broadcastSystemState();

        res.json({

            success: true,

            message:
                "Patient location updated.",

            patientLocation:
                ambulance.patientLocation,

            route:
                ambulance.route,

            detectedSignals:
                calculateTrafficPriority()
        });
    }
);

// ======================================================
// CHANGE DESTINATION HOSPITAL
// ======================================================

app.post(
    "/api/hospital/change",
    (req, res) => {

        const {
            hospitalId,
            hospitalType
        } = req.body;

        let hospital = null;

        if (hospitalId) {
            hospital = hospitals.find(
                h => h.id === hospitalId
            );
        } else if (hospitalType) {
            const targetType = hospitalType === "multi-specialty"
                ? "Multi-specialty"
                : "Government";

            const candidates = hospitals.filter(
                h => (h.type || "Government") === targetType
            );

            if (candidates.length > 0) {
                hospital = candidates.reduce((nearest, current) => {
                    const currentDistance = calculateDistance(
                        ambulance.patientLocation.latitude,
                        ambulance.patientLocation.longitude,
                        current.latitude,
                        current.longitude
                    );

                    const nearestDistance = calculateDistance(
                        ambulance.patientLocation.latitude,
                        ambulance.patientLocation.longitude,
                        nearest.latitude,
                        nearest.longitude
                    );

                    return currentDistance < nearestDistance ? current : nearest;
                });
            }
        }

        if (!hospital) {

            return res.status(400).json({

                success: false,

                message:
                    "Hospital not found or type not available."
            });
        }

        // Update destination and hospital type
        ambulance.destinationHospital = hospital.id;
        ambulance.hospitalType = hospital.type || "Government";

        // Calculate new route
        updateRoute();

        broadcastSystemState();

        res.json({

            success: true,

            message:
                `Hospital changed to ${hospital.name}`,

            hospital,

            route:
                ambulance.route,

            detectedSignals:
                calculateTrafficPriority()
        });
    }
);

// ======================================================
// CALCULATE AND UPDATE ROUTE
// ======================================================

function updateRoute() {

    // Get destination hospital
    const hospital = hospitals.find(
        h => h.id === ambulance.destinationHospital
    );

    if (!hospital) {
        return;
    }

    const from = {
        latitude: ambulance.patientLocation.latitude,
        longitude: ambulance.patientLocation.longitude
    };

    const to = {
        latitude: hospital.latitude,
        longitude: hospital.longitude
    };

    // Calculate distance
    const distance = calculateDistance(
        from.latitude,
        from.longitude,
        to.latitude,
        to.longitude
    );

    // Estimate time (assuming 40 km/h average speed)
    const estimatedTimeMinutes =
        Math.round((distance / 40) * 60);

    ambulance.route = {
        from,
        to,
        distanceKm: Number(distance.toFixed(2)),
        estimatedTimeMinutes,
        hospital: hospital.name
    };
}

// ======================================================
// GET CURRENT ROUTE AND SIGNALS
// ======================================================

app.get(
    "/api/route",
    (req, res) => {

        const signalData = getSignalsAlongRoute();

        const routeSignals = signalData.filter(
            s => s.alongRoute || s.detected
        );

        res.json({

            success: true,

            route: ambulance.route,

            patientLocation: ambulance.patientLocation,

            destinationHospital: ambulance.destinationHospital,

            signalsAlongRoute: routeSignals,

            detectedCount: routeSignals.filter(s => s.detected).length,

            routeCount: routeSignals.length
        });
    }
);

// ======================================================
// EMERGENCY CALL - RECEIVE PATIENT LOCATION
// ======================================================

app.post(
    "/api/emergency/call",
    async (req, res) => {

        const {
            patientName,
            patientPhone,
            latitude,
            longitude,
            address,
            emergency_type,
            description
        } = req.body;

        // Validate coordinates
        if (
            typeof latitude !== "number" ||
            typeof longitude !== "number"
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Valid latitude and longitude are required."
            });
        }

        // Create emergency case
        const emergencyId = `EMRG-${Date.now()}`;

        const emergencyCase = {

            id: emergencyId,

            patientName: patientName || "Unknown",

            patientPhone: patientPhone || "Not provided",

            location: {
                latitude,
                longitude,
                address: address || "Emergency Location"
            },

            emergencyType: emergency_type || "General",

            description: description || "",

            status: "RECEIVED",

            createdAt: new Date().toISOString(),

            nearestHospital: null,

            nearestAmbulance: null,

            assignedAmbulance: null,

            notificationSent: false
        };

        // Find nearest hospital
        const nearestHospital = findNearestHospital(
            latitude,
            longitude
        );

        emergencyCase.nearestHospital = nearestHospital;

        // Find nearest ambulance
        const nearestAmbulance = findNearestAmbulance(
            latitude,
            longitude
        );

        emergencyCase.nearestAmbulance = nearestAmbulance;

        // Store emergency
        emergencies.push(emergencyCase);

        // Save to file
        fs.writeFileSync(
            emergenciesFile,
            JSON.stringify(emergencies, null, 2)
        );

        // Assign ambulance to this emergency
        ambulance.emergency = true;
        ambulance.status = "ACTIVE";
        ambulance.patientLocation = emergencyCase.location;
        ambulance.destinationHospital = 
            nearestHospital ? nearestHospital.id : "HOSP-001";

        emergencyCase.assignedAmbulance = ambulance.id;

        updateRoute();

        // Broadcast emergency alert
        io.emit(
            "emergencyAlert",
            {
                emergency: emergencyCase,
                ambulance,
                hospital: nearestHospital
            }
        );

        console.log(
            `🚨 EMERGENCY RECEIVED: ${emergencyId} - ${patientName} at ${address}`
        );

        broadcastSystemState();

        res.json({

            success: true,

            message:
                "Emergency call received and ambulance assigned.",

            emergency: emergencyCase,

            assignedAmbulance: ambulance,

            hospital: nearestHospital
        });
    }
);

// ======================================================
// GET ALL EMERGENCIES
// ======================================================

app.get(
    "/api/emergencies",
    (req, res) => {

        res.json({

            success: true,

            emergencies: emergencies,

            count: emergencies.length,

            active: emergencies.filter(
                e => e.status === "ACTIVE" ||
                     e.status === "RECEIVED"
            ).length
        });
    }
);

// ======================================================
// GET EMERGENCY BY ID
// ======================================================

app.get(
    "/api/emergencies/:id",
    (req, res) => {

        const emergency = emergencies.find(
            e => e.id === req.params.id
        );

        if (!emergency) {

            return res.status(404).json({

                success: false,

                message:
                    "Emergency case not found."
            });
        }

        res.json({

            success: true,

            emergency
        });
    }
);

// ======================================================
// UPDATE EMERGENCY STATUS
// ======================================================

app.post(
    "/api/emergencies/:id/status",
    (req, res) => {

        const { status } = req.body;

        const validStatuses = [
            "RECEIVED",
            "ACKNOWLEDGED",
            "EN_ROUTE",
            "ON_SCENE",
            "TRANSPORTED",
            "COMPLETED"
        ];

        if (!validStatuses.includes(status)) {

            return res.status(400).json({

                success: false,

                message:
                    `Invalid status. Must be one of: ${validStatuses.join(", ")}`
            });
        }

        const emergency = emergencies.find(
            e => e.id === req.params.id
        );

        if (!emergency) {

            return res.status(404).json({

                success: false,

                message:
                    "Emergency case not found."
            });
        }

        emergency.status = status;
        emergency.lastUpdate = new Date().toISOString();

        // Save to file
        fs.writeFileSync(
            emergenciesFile,
            JSON.stringify(emergencies, null, 2)
        );

        // Broadcast status update
        io.emit(
            "emergencyStatusUpdate",
            {
                emergencyId: emergency.id,
                status: emergency.status,
                timestamp: emergency.lastUpdate
            }
        );

        console.log(
            `📍 Emergency ${req.params.id} status: ${status}`
        );

        res.json({

            success: true,

            message:
                `Emergency status updated to ${status}`,

            emergency
        });
    }
);

// ======================================================
// SEND EMERGENCY ALERT TO HOSPITAL
// ======================================================

app.post(
    "/api/emergency/notify-hospital",
    async (req, res) => {

        const { emergencyId, hospitalId, message } = req.body;

        const emergency = emergencies.find(
            e => e.id === emergencyId
        );

        const hospital = hospitals.find(
            h => h.id === hospitalId
        );

        if (!emergency) {

            return res.status(404).json({

                success: false,

                message:
                    "Emergency case not found."
            });
        }

        if (!hospital) {

            return res.status(404).json({

                success: false,

                message:
                    "Hospital not found."
            });
        }

        // Send SMS to hospital (if phone available)
        const notificationMessage = message ||
            `🚨 EMERGENCY ALERT\n` +
            `Patient: ${emergency.patientName}\n` +
            `Type: ${emergency.emergencyType}\n` +
            `Location: ${emergency.location.address}\n` +
            `ETA: ${emergency.nearestAmbulance.eta} minutes`;

        // Emit WebSocket notification to hospital dashboard
        io.emit(
            "hospitalAlert",
            {
                hospital,
                emergency,
                ambulance: emergency.nearestAmbulance,
                message: notificationMessage
            }
        );

        console.log(
            `📢 Hospital alert sent to ${hospital.name} for emergency ${emergencyId}`
        );

        res.json({

            success: true,

            message:
                `Emergency alert sent to ${hospital.name}`,

            hospital,

            emergency
        });
    }
);

// ======================================================
// SEND EMERGENCY ALERT TO AMBULANCE DRIVER
// ======================================================

app.post(
    "/api/emergency/notify-driver",
    async (req, res) => {

        const { emergencyId, driverPhone, message } = req.body;

        const emergency = emergencies.find(
            e => e.id === emergencyId
        );

        if (!emergency) {

            return res.status(404).json({

                success: false,

                message:
                    "Emergency case not found."
            });
        }

        // Create driver notification message
        const notificationMessage = message ||
            `🚑 EMERGENCY CALL ASSIGNED\n` +
            `Patient: ${emergency.patientName}\n` +
            `Type: ${emergency.emergencyType}\n` +
            `Location: ${emergency.location.address}\n` +
            `Coordinates: ${emergency.location.latitude}, ${emergency.location.longitude}\n` +
            `Hospital: ${emergency.nearestHospital.name}\n` +
            `Distance: ${emergency.nearestAmbulance.distanceKm} km`;

        try {

            // Send SMS to ambulance driver
            const result = await twilioClient.messages.create({

                body: notificationMessage,

                from: process.env.TWILIO_SMS_FROM,

                to: driverPhone || process.env.AMBULANCE_DRIVER_PHONE
            });

            // Emit WebSocket alert
            io.emit(
                "driverAlert",
                {
                    ambulance: emergency.nearestAmbulance,
                    emergency,
                    message: notificationMessage
                }
            );

            emergency.notificationSent = true;

            // Save updated emergency
            fs.writeFileSync(
                emergenciesFile,
                JSON.stringify(emergencies, null, 2)
            );

            console.log(
                `📱 SMS sent to ambulance driver for emergency ${emergencyId}`
            );

            res.json({

                success: true,

                channel: "SMS",

                messageSid: result.sid,

                message:
                    "Ambulance driver notified successfully.",

                emergency
            });

        } catch (error) {

            console.error(
                "SMS ERROR:",
                error.message
            );

            res.status(500).json({

                success: false,

                channel: "SMS",

                message: error.message
            });
        }
    }
);

// ======================================================
// AUTO EMERGENCY CALL - TRIGGER
// ======================================================

app.post(
    "/api/emergency/auto-trigger",
    async (req, res) => {

        try {

            await processAutoEmergency();

            res.json({

                success: true,

                message:
                    "Automatic emergency call generated and processed."
            });

        } catch (error) {

            console.error(
                "AUTO EMERGENCY ERROR:",
                error.message
            );

            res.status(500).json({

                success: false,

                message: error.message
            });
        }
    }
);

// ======================================================
// AUTO EMERGENCY - START CONTINUOUS
// ======================================================

app.post(
    "/api/emergency/auto-start",
    (req, res) => {

        const { interval } = req.body;

        const emergencyInterval = interval || 30000; // 30 seconds default

        // Store interval ID for stopping later
        global.autoEmergencyInterval = setInterval(
            () => {
                processAutoEmergency();
            },
            emergencyInterval
        );

        res.json({

            success: true,

            message:
                `Automatic emergency calls started every ${emergencyInterval / 1000} seconds`
        });
    }
);

// ======================================================
// AUTO EMERGENCY - STOP
// ======================================================

app.post(
    "/api/emergency/auto-stop",
    (req, res) => {

        if (global.autoEmergencyInterval) {

            clearInterval(
                global.autoEmergencyInterval
            );

            global.autoEmergencyInterval = null;
        }

        res.json({

            success: true,

            message:
                "Automatic emergency calls stopped."
        });
    }
);

// ======================================================

// ============================================================
// PATIENT NOTIFICATION - SMS
// ============================================================

app.post("/api/notify/sms", async (req, res) => {
    try {
        const { to, message } = req.body;

        if (!to || !message) {
            return res.status(400).json({
                success: false,
                message: "Phone number and message are required."
            });
        }

        const result = await twilioClient.messages.create({
            body: message,
            from: process.env.TWILIO_SMS_FROM,
            to: to
        });

        res.json({
            success: true,
            channel: "SMS",
            messageSid: result.sid,
            message: "SMS sent successfully."
        });

    } catch (error) {
        console.error("SMS ERROR:", error.message);

        res.status(500).json({
            success: false,
            channel: "SMS",
            message: error.message
        });
    }
});


// ============================================================
// PATIENT NOTIFICATION - WHATSAPP
// ============================================================

app.post("/api/notify/whatsapp", async (req, res) => {
    try {
        const { to, message } = req.body;

        if (!to || !message) {
            return res.status(400).json({
                success: false,
                message: "WhatsApp number and message are required."
            });
        }

        const whatsappTo = to.startsWith("whatsapp:")
            ? to
            : "whatsapp:" + to;

        const result = await twilioClient.messages.create({
            body: message,
            from: process.env.TWILIO_WHATSAPP_FROM,
            to: whatsappTo
        });

        res.json({
            success: true,
            channel: "WhatsApp",
            messageSid: result.sid,
            message: "WhatsApp message sent successfully."
        });

    } catch (error) {
        console.error("WHATSAPP ERROR:", error.message);

        res.status(500).json({
            success: false,
            channel: "WhatsApp",
            message: error.message
        });
    }
});

// SOCKET.IO
// ======================================================

io.on(
    "connection",
    socket => {

        console.log(
            `Dashboard connected: ${socket.id}`
        );

        const traffic =
            calculateTrafficPriority();

        socket.emit(
            "systemUpdate",
            {

                ambulance,

                ...traffic,

                detectionRadiusKm:
                    DETECTION_RADIUS_KM
            }
        );

        socket.on(
            "disconnect",
            () => {

                console.log(
                    `Dashboard disconnected: ${socket.id}`
                );
            }
        );
    }
);

// ======================================================
// AUTOMATIC SYSTEM UPDATE
// ======================================================

setInterval(
    () => {

        broadcastSystemState();

    },
    2000
);

// ======================================================
// START SERVER
// ======================================================
console.log("TEST: Reached server.listen()");

server.listen(
    PORT,
    () => {
    console.log("==========================================");
console.log("SERVER STARTED SUCCESSFULLY");
console.log("PORT:", PORT);
console.log("OPEN: http://localhost:" + PORT);
console.log("==========================================");
    
    

        console.log("");
        console.log(
            "=========================================="
        );

        console.log(
            "ðŸš‘ AMBULANCE TRAFFIC CONTROL SYSTEM"
        );

        console.log(
            "=========================================="
        );

        console.log(
            `ðŸŒ Website: http://localhost:${PORT}`
        );

        console.log(
            `ðŸ“¡ Detection Radius: ${DETECTION_RADIUS_KM} KM`
        );

        console.log(
            "ðŸš¦ Smart Traffic Priority: ENABLED"
        );

        console.log(
            "ðŸ“ GPS Tracking: ENABLED"
        );

        console.log(
            "=========================================="
        );

        console.log("");
    }
);

