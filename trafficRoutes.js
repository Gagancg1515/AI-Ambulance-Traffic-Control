const express = require("express");
const router = express.Router();

const fs = require("fs");
const path = require("path");

// ============================================================
// FILE LOCATION
// ============================================================

const signalsFile = path.join(
    __dirname,
    "..",
    "signals.json"
);


// ============================================================
// LOAD SIGNALS
// ============================================================

function loadSignals() {
    try {

        if (!fs.existsSync(signalsFile)) {
            return [];
        }

        const data = fs.readFileSync(
            signalsFile,
            "utf8"
        );

        return JSON.parse(data);

    } catch (error) {

        console.error(
            "Error reading signals.json:",
            error.message
        );

        return [];
    }
}


// ============================================================
// SAVE SIGNALS
// ============================================================

function saveSignals(signals) {

    try {

        fs.writeFileSync(
            signalsFile,
            JSON.stringify(
                signals,
                null,
                2
            ),
            "utf8"
        );

        return true;

    } catch (error) {

        console.error(
            "Error saving signals.json:",
            error.message
        );

        return false;
    }
}


// ============================================================
// HAVERSINE DISTANCE
// ============================================================

function calculateDistance(
    lat1,
    lon1,
    lat2,
    lon2
) {

    const earthRadius = 6371;

    const dLat =
        (lat2 - lat1) *
        Math.PI / 180;

    const dLon =
        (lon2 - lon1) *
        Math.PI / 180;

    const a =
        Math.sin(dLat / 2) ** 2 +

        Math.cos(
            lat1 * Math.PI / 180
        ) *

        Math.cos(
            lat2 * Math.PI / 180
        ) *

        Math.sin(dLon / 2) ** 2;

    const c =
        2 *
        Math.atan2(
            Math.sqrt(a),
            Math.sqrt(1 - a)
        );

    return earthRadius * c;
}


// ============================================================
// GET ALL SIGNALS
// ============================================================

router.get(
    "/signals",
    (req, res) => {

        const signals =
            loadSignals();

        res.json({

            success: true,

            count:
                signals.length,

            detectionRadiusKm:
                2,

            signals

        });

    }
);


// ============================================================
// GET TRAFFIC STATUS
// ============================================================

router.get(
    "/status",
    (req, res) => {

        const signals =
            loadSignals();

        const status = {

            totalSignals:
                signals.length,

            red:
                signals.filter(
                    s =>
                        s.currentState?.phase ===
                        "RED"
                ).length,

            yellow:
                signals.filter(
                    s =>
                        s.currentState?.phase ===
                        "YELLOW"
                ).length,

            green:
                signals.filter(
                    s =>
                        s.currentState?.phase ===
                        "GREEN"
                ).length,

            emergencyGreen:
                signals.filter(
                    s =>
                        s.currentState?.phase ===
                        "EMERGENCY_GREEN"
                ).length,

            emergencyPriority:
                signals.filter(
                    s =>
                        s.emergencyPriority === true
                ).length

        };


        res.json({

            success: true,

            detectionRadiusKm:
                2,

            status,

            updatedAt:
                new Date().toISOString()

        });

    }
);


// ============================================================
// HEALTH CHECK
// ============================================================

router.get(
    "/health",
    (req, res) => {

        const signals =
            loadSignals();

        res.json({

            success: true,

            system:
                "Advanced Traffic Monitoring System",

            status:
                "ONLINE",

            totalSignals:
                signals.length,

            ambulanceDetectionRadiusKm:
                2,

            timestamp:
                new Date().toISOString()

        });

    }
);


// ============================================================
// FIND SIGNALS WITHIN 2 KM
// ============================================================

router.get(
    "/nearby",
    (req, res) => {

        const latitude =
            Number(req.query.latitude);

        const longitude =
            Number(req.query.longitude);


        if (
            Number.isNaN(latitude) ||
            Number.isNaN(longitude)
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Valid latitude and longitude are required"

            });

        }


        const signals =
            loadSignals();


        const nearbySignals =
            signals
                .map(signal => {

                    const distance =
                        calculateDistance(
                            latitude,
                            longitude,
                            Number(signal.latitude),
                            Number(signal.longitude)
                        );

                    return {

                        ...signal,

                        distanceFromAmbulanceKm:
                            Number(
                                distance.toFixed(3)
                            )

                    };

                })

                .filter(
                    signal =>
                        signal.distanceFromAmbulanceKm <= 2
                )

                .sort(
                    (a, b) =>
                        a.distanceFromAmbulanceKm -
                        b.distanceFromAmbulanceKm
                );


        res.json({

            success: true,

            ambulanceLocation: {

                latitude,

                longitude

            },

            detectionRadiusKm:
                2,

            count:
                nearbySignals.length,

            signals:
                nearbySignals

        });

    }
);


// ============================================================
// GET BEST SIGNAL FOR AMBULANCE
// ============================================================

router.get(
    "/priority-signal",
    (req, res) => {

        const latitude =
            Number(req.query.latitude);

        const longitude =
            Number(req.query.longitude);


        if (
            Number.isNaN(latitude) ||
            Number.isNaN(longitude)
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Valid latitude and longitude are required"

            });

        }


        const signals =
            loadSignals();


        const nearby =
            signals
                .map(signal => {

                    const distance =
                        calculateDistance(
                            latitude,
                            longitude,
                            Number(signal.latitude),
                            Number(signal.longitude)
                        );

                    return {

                        ...signal,

                        distanceFromAmbulanceKm:
                            Number(
                                distance.toFixed(3)
                            )

                    };

                })

                .filter(
                    signal =>
                        signal.distanceFromAmbulanceKm <= 2
                )

                .sort(
                    (a, b) =>
                        a.distanceFromAmbulanceKm -
                        b.distanceFromAmbulanceKm
                );


        if (nearby.length === 0) {

            return res.json({

                success: true,

                priorityRequired:
                    false,

                message:
                    "No traffic signal detected within 2 KM",

                signal:
                    null

            });

        }


        res.json({

            success: true,

            priorityRequired:
                true,

            detectionRadiusKm:
                2,

            signal:
                nearby[0],

            message:
                "Nearest traffic signal detected"

        });

    }
);


// ============================================================
// ACTIVATE EMERGENCY GREEN
// ============================================================

router.post(
    "/emergency-priority",
    (req, res) => {

        const {
            signalId,
            ambulanceId
        } = req.body;


        if (!signalId) {

            return res.status(400).json({

                success: false,

                message:
                    "signalId is required"

            });

        }


        const signals =
            loadSignals();


        const index =
            signals.findIndex(
                signal =>
                    signal.id === signalId
            );


        if (index === -1) {

            return res.status(404).json({

                success: false,

                message:
                    "Traffic signal not found"

            });

        }


        signals[index].emergencyPriority =
            true;


        signals[index].currentState = {

            phase:
                "EMERGENCY_GREEN",

            remainingSeconds:
                30

        };


        signals[index].emergency = {

            active:
                true,

            ambulanceId:
                ambulanceId || null,

            activatedAt:
                new Date().toISOString()

        };


        signals[index].lastUpdated =
            new Date().toISOString();


        saveSignals(
            signals
        );


        res.json({

            success: true,

            message:
                "Emergency GREEN activated",

            signal:
                signals[index]

        });

    }
);


// ============================================================
// CANCEL EMERGENCY PRIORITY
// ============================================================

router.post(
    "/emergency-priority/cancel",
    (req, res) => {

        const {
            signalId
        } = req.body;


        if (!signalId) {

            return res.status(400).json({

                success: false,

                message:
                    "signalId is required"

            });

        }


        const signals =
            loadSignals();


        const index =
            signals.findIndex(
                signal =>
                    signal.id === signalId
            );


        if (index === -1) {

            return res.status(404).json({

                success: false,

                message:
                    "Traffic signal not found"

            });

        }


        signals[index].emergencyPriority =
            false;


        signals[index].currentState = {

            phase:
                "RED",

            remainingSeconds:
                40

        };


        signals[index].emergency = {

            active:
                false,

            ambulanceId:
                null,

            cancelledAt:
                new Date().toISOString()

        };


        signals[index].lastUpdated =
            new Date().toISOString();


        saveSignals(
            signals
        );


        res.json({

            success: true,

            message:
                "Emergency priority cancelled",

            signal:
                signals[index]

        });

    }
);


// ============================================================
// UPDATE TRAFFIC
// ============================================================

router.post(
    "/signals/:id/traffic",
    (req, res) => {

        const {
            vehicleCount,
            averageSpeedKmph,
            density
        } = req.body;


        const signals =
            loadSignals();


        const index =
            signals.findIndex(
                signal =>
                    signal.id === req.params.id
            );


        if (index === -1) {

            return res.status(404).json({

                success: false,

                message:
                    "Signal not found"

            });

        }


        if (
            vehicleCount !== undefined
        ) {

            signals[index].traffic =
                signals[index].traffic || {};

            signals[index].traffic.vehicleCount =
                Number(vehicleCount);

        }


        if (
            averageSpeedKmph !== undefined
        ) {

            signals[index].traffic =
                signals[index].traffic || {};

            signals[index].traffic.averageSpeedKmph =
                Number(averageSpeedKmph);

        }


        if (density) {

            signals[index].traffic =
                signals[index].traffic || {};

            signals[index].traffic.density =
                density;

        }


        signals[index].lastUpdated =
            new Date().toISOString();


        saveSignals(
            signals
        );


        res.json({

            success: true,

            message:
                "Traffic information updated",

            signal:
                signals[index]

        });

    }
);


// ============================================================
// UPDATE SIGNAL PHASE
// ============================================================

router.post(
    "/signals/:id/phase",
    (req, res) => {

        const {
            phase,
            remainingSeconds
        } = req.body;


        const allowedPhases = [

            "RED",

            "YELLOW",

            "GREEN",

            "EMERGENCY_GREEN"

        ];


        if (
            !allowedPhases.includes(
                phase
            )
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Invalid traffic signal phase"

            });

        }


        const signals =
            loadSignals();


        const index =
            signals.findIndex(
                signal =>
                    signal.id === req.params.id
            );


        if (index === -1) {

            return res.status(404).json({

                success: false,

                message:
                    "Signal not found"

            });

        }


        signals[index].currentState = {

            phase,

            remainingSeconds:
                Number(
                    remainingSeconds || 0
                )

        };


        signals[index].emergencyPriority =
            phase === "EMERGENCY_GREEN";


        signals[index].lastUpdated =
            new Date().toISOString();


        saveSignals(
            signals
        );


        res.json({

            success: true,

            message:
                "Signal phase updated",

            signal:
                signals[index]

        });

    }
);


// ============================================================
// EXPORT
// ============================================================

module.exports = router;