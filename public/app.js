// ======================================================
// SOCKET.IO
// ======================================================

const socket = io();


// ======================================================
// MAP
// ======================================================

const map =
    L.map("map").setView(
        [12.9710, 77.5900],
        14
    );


L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        maxZoom: 19,

        attribution:
            "&copy; OpenStreetMap contributors"
    }
).addTo(map);


// ======================================================
// AMBULANCE ICON
// ======================================================

const ambulanceIcon =
    L.divIcon({

        className:
            "ambulance-marker",

        html:
            `<div style="
                font-size: 35px;
                background: white;
                border-radius: 50%;
                width: 48px;
                height: 48px;
                display: flex;
                align-items: center;
                justify-content: center;
                border: 3px solid red;
                box-shadow: 0 3px 10px rgba(0,0,0,.3);
            ">🚑</div>`,

        iconSize:
            [48, 48],

        iconAnchor:
            [24, 24]
    });


// ======================================================
// MAP OBJECTS
// ======================================================

let ambulanceMarker = null;

let detectionCircle = null;

let signalMarkers = {};


// ======================================================
// CONNECTION
// ======================================================

const connectionStatus =
    document.getElementById(
        "connectionStatus"
    );


socket.on(
    "connect",
    () => {

        connectionStatus.textContent =
            "● Connected";

        connectionStatus.className =
            "connection online";

        addLog(
            "Connected to Node.js server."
        );
    }
);


socket.on(
    "disconnect",
    () => {

        connectionStatus.textContent =
            "● Disconnected";

        connectionStatus.className =
            "connection offline";

        addLog(
            "Connection to server lost."
        );
    }
);


// ======================================================
// EMERGENCY ALERT - WebSocket
// ======================================================

socket.on(
    "emergencyAlert",
    (data) => {

        addLog(
            `🚨 EMERGENCY ALERT: ${data.emergency.patientName} - ${data.emergency.emergencyType}`
        );

        // Reload emergencies to show new case
        loadEmergencies();

        // Update ambulance to emergency location
        if (ambulanceMarker) {

            ambulanceMarker.setLatLng([
                data.emergency.location.latitude,
                data.emergency.location.longitude
            ]);
        }
    }
);


// ======================================================
// EMERGENCY STATUS UPDATE - WebSocket
// ======================================================

socket.on(
    "emergencyStatusUpdate",
    (data) => {

        addLog(
            `📍 Emergency ${data.emergencyId}: ${data.status}`
        );

        loadEmergencies();
    }
);


// ======================================================
// HOSPITAL ALERT - WebSocket
// ======================================================

socket.on(
    "hospitalAlert",
    (data) => {

        addLog(
            `🏥 Hospital Alert: ${data.hospital.name} notified of emergency`
        );
    }
);


// ======================================================
// DRIVER ALERT - WebSocket
// ======================================================

socket.on(
    "driverAlert",
    (data) => {

        addLog(
            `📱 Ambulance driver alerted: Emergency call assigned`
        );
    }
);


// ======================================================
// SYSTEM UPDATE
// ======================================================

socket.on(
    "systemUpdate",
    data => {

        updateAmbulance(
            data.ambulance,
            data.detectionRadiusKm
        );

        updateSignals(
            data.signals
        );

        updateDashboard(
            data
        );
    }
);


// ======================================================
// UPDATE AMBULANCE
// ======================================================

function updateAmbulance(
    ambulance,
    radiusKm
) {

    const position = [
        ambulance.latitude,
        ambulance.longitude
    ];


    // -------------------------------
    // Ambulance marker
    // -------------------------------

    if (!ambulanceMarker) {

        ambulanceMarker =
            L.marker(
                position,
                {
                    icon:
                        ambulanceIcon
                }
            )
            .addTo(map)
            .bindPopup(
                "<b>🚑 Ambulance</b><br>AMB-001"
            );

    } else {

        ambulanceMarker.setLatLng(
            position
        );
    }


    // -------------------------------
    // 1.5 KM detection circle
    // -------------------------------

    const radiusMeters =
        radiusKm * 1000;


    if (!detectionCircle) {

        detectionCircle =
            L.circle(
                position,
                {
                    radius:
                        radiusMeters,

                    color:
                        "#2563eb",

                    fillColor:
                        "#60a5fa",

                    fillOpacity:
                        0.12,

                    weight:
                        3
                }
            ).addTo(map);

    } else {

        detectionCircle.setLatLng(
            position
        );

        detectionCircle.setRadius(
            radiusMeters
        );
    }


    // -------------------------------
    // Move map
    // -------------------------------

    map.setView(
        position,
        map.getZoom(),
        {
            animate:
                true
        }
    );
}


// ======================================================
// UPDATE DASHBOARD
// ======================================================

function updateDashboard(
    data
) {

    const ambulance =
        data.ambulance;


    document.getElementById(
        "ambulanceId"
    ).textContent =
        ambulance.id;


    document.getElementById(
        "ambulanceStatus"
    ).textContent =
        ambulance.status;


    document.getElementById(
        "ambulanceSpeed"
    ).textContent =
        ambulance.speed;


    document.getElementById(
        "ambulanceDirection"
    ).textContent =
        ambulance.direction;


    document.getElementById(
        "latitude"
    ).textContent =
        ambulance.latitude.toFixed(6);


    document.getElementById(
        "longitude"
    ).textContent =
        ambulance.longitude.toFixed(6);


    document.getElementById(
        "priorityCount"
    ).textContent =
        data.prioritySignal
            ? "1"
            : "0";


    document.getElementById(
        "sensorStatus"
    ).textContent =
        ambulance.sensorDetected
            ? "DETECTED"
            : "WAITING";


    // Emergency badge

    const badge =
        document.getElementById(
            "emergencyBadge"
        );


    if (ambulance.emergency) {

        badge.textContent =
            "EMERGENCY ACTIVE";

        badge.className =
            "badge emergency";

    } else {

        badge.textContent =
            "NORMAL MODE";

        badge.className =
            "badge normal";
    }


    // Button

    const button =
        document.getElementById(
            "emergencyButton"
        );


    if (ambulance.emergency) {

        button.textContent =
            "🚨 Disable Emergency";

    } else {

        button.textContent =
            "🚑 Enable Emergency";
    }
}


// ======================================================
// UPDATE TRAFFIC SIGNALS
// ======================================================

function updateSignals(
    signals
) {

    const container =
        document.getElementById(
            "signalContainer"
        );


    container.innerHTML = "";


    signals.forEach(
        signal => {

            const card =
                document.createElement(
                    "div"
                );


            card.className =
                signal.priority
                    ? "signal-card priority"
                    : "signal-card";


            let lightClass =
                "normal";


            if (
                signal.trafficStatus ===
                "GREEN"
            ) {

                lightClass =
                    "green";

            } else if (
                signal.normalStatus ===
                "RED"
            ) {

                lightClass =
                    "red";
            }


            let label = "";


            if (
                signal.priority
            ) {

                label = `
                    <div class="priority-label">
                        🚑 AMBULANCE PRIORITY
                    </div>
                `;

            } else if (
                signal.detected
            ) {

                label = `
                    <div class="detected-label">
                        📡 WITHIN 1.5 KM
                    </div>
                `;

            } else {

                label = `
                    <div class="detected-label">
                        NORMAL
                    </div>
                `;
            }


            card.innerHTML = `

                <div class="signal-title">

                    <h3>
                        ${signal.name}
                    </h3>

                    <span class="signal-id">
                        ${signal.id}
                    </span>

                </div>


                <div
                    class="signal-light ${lightClass}"
                >
                </div>


                <p>
                    Traffic Status:
                    <strong>
                        ${
                            signal.priority
                                ? "GREEN PRIORITY"
                                : "NORMAL"
                        }
                    </strong>
                </p>


                <div class="signal-distance">

                    📏
                    ${signal.distanceKm}
                    KM

                </div>


                ${label}

            `;


            container.appendChild(
                card
            );


            updateSignalMarker(
                signal
            );
        }
    );
}


// ======================================================
// MAP TRAFFIC SIGNAL MARKERS
// ======================================================

function updateSignalMarker(
    signal
) {

    const position = [
        signal.latitude,
        signal.longitude
    ];


    const color =
        signal.priority
            ? "green"
            : signal.detected
                ? "blue"
                : "red";


    const icon =
        L.divIcon({

            className:
                "signal-marker",

            html:
                `<div style="
                    background: ${color};
                    width: 28px;
                    height: 28px;
                    border-radius: 50%;
                    border: 3px solid white;
                    box-shadow: 0 2px 8px rgba(0,0,0,.4);
                "></div>`,

            iconSize:
                [28, 28],

            iconAnchor:
                [14, 14]
        });


    if (
        signalMarkers[signal.id]
    ) {

        signalMarkers[
            signal.id
        ].setLatLng(
            position
        );

        signalMarkers[
            signal.id
        ].setIcon(
            icon
        );

    } else {

        signalMarkers[
            signal.id
        ] =
            L.marker(
                position,
                {
                    icon
                }
            )
            .addTo(map)
            .bindPopup(
                `<b>🚦 ${signal.name}</b>
                 <br>
                 Distance: ${signal.distanceKm} KM`
            );
    }
}


// ======================================================
// UPDATE GPS LOCATION
// ======================================================

async function updateLocation() {

    const latitude =
        Number(
            document.getElementById(
                "simLatitude"
            ).value
        );


    const longitude =
        Number(
            document.getElementById(
                "simLongitude"
            ).value
        );


    const speed =
        Number(
            document.getElementById(
                "simSpeed"
            ).value
        );


    const direction =
        document.getElementById(
            "simDirection"
        ).value;


    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
    ) {

        alert(
            "Please enter valid GPS coordinates."
        );

        return;
    }


    try {

        const response =
            await fetch(
                "/api/ambulance/location",
                {

                    method:
                        "POST",

                    headers:
                        {
                            "Content-Type":
                                "application/json"
                        },

                    body:
                        JSON.stringify({

                            latitude,

                            longitude,

                            speed:
                                Number.isFinite(
                                    speed
                                )
                                    ? speed
                                    : 0,

                            direction
                        })
                }
            );


        const result =
            await response.json();


        if (
            result.success
        ) {

            addLog(
                `GPS updated: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
            );

        } else {

            addLog(
                "GPS update failed."
            );
        }

    } catch (error) {

        console.error(
            error
        );

        addLog(
            "Could not send GPS data."
        );
    }
}


// ======================================================
// EMERGENCY TOGGLE
// ======================================================

async function toggleEmergency() {

    const status =
        document.getElementById(
            "emergencyBadge"
        );


    const enable =
        !status.textContent.includes(
            "ACTIVE"
        );


    try {

        await fetch(
            "/api/emergency",
            {

                method:
                    "POST",

                headers:
                    {
                        "Content-Type":
                            "application/json"
                    },

                body:
                    JSON.stringify({
                        emergency:
                            enable
                    })
            }
        );


        addLog(
            enable
                ? "🚨 Emergency mode activated."
                : "Emergency mode disabled."
        );

    } catch (error) {

        console.error(
            error
        );

        addLog(
            "Emergency update failed."
        );
    }
}


// ======================================================
// SYSTEM LOG
// ======================================================

function addLog(
    message
) {

    const log =
        document.getElementById(
            "systemLog"
        );


    const item =
        document.createElement(
            "div"
        );


    item.className =
        "log-item";


    const time =
        new Date().toLocaleTimeString();


    item.innerHTML = `

        <span class="log-time">
            [${time}]
        </span>

        ${message}

    `;


    log.prepend(
        item
    );


    while (
        log.children.length > 20
    ) {

        log.removeChild(
            log.lastChild
        );
    }
}


// ======================================================
// INITIAL DATA
// ======================================================

// Store hospitals for later use
let hospitals = [];

// Hospital markers on map
let hospitalMarkers = {};

// Patient location marker
let patientMarker = null;

// Route line on map
let routeLine = null;

function getHospitalTypeCategory(hospital) {
    const type = (hospital.type || "Government").toLowerCase();

    if (type.includes("multi")) {
        return "multi-specialty";
    }

    return "local";
}

function populateHospitalSelect(selectedType = "all") {
    const select = document.getElementById("hospitalSelect");

    if (!select) {
        return;
    }

    select.innerHTML = '<option value="">Select a hospital...</option>';

    const filteredHospitals = selectedType === "all"
        ? hospitals
        : hospitals.filter(hospital => getHospitalTypeCategory(hospital) === selectedType);

    filteredHospitals.forEach(hospital => {
        const option = document.createElement("option");
        option.value = hospital.id;
        option.textContent = `${hospital.name} (${hospital.type || "Government"}) - ${hospital.city}`;
        select.appendChild(option);
    });

    if (filteredHospitals.length > 0) {
        select.value = filteredHospitals[0].id;
    }
}

// ======================================================
// LOAD HOSPITALS
// ======================================================

async function loadHospitals() {

    try {

        const response =
            await fetch(
                "/api/hospitals"
            );


        const data =
            await response.json();


        hospitals = data.hospitals;

        const typeSelect = document.getElementById("hospitalTypeSelect");

        if (typeSelect) {
            typeSelect.onchange = () => {
                populateHospitalSelect(typeSelect.value);
            };
        }

        populateHospitalSelect("all");

        hospitals.forEach(
            hospital => {

                // Add hospital marker to map
                addHospitalMarker(
                    hospital
                );
            }
        );


        addLog(
            `Loaded ${hospitals.length} hospitals.`
        );

    } catch (error) {

        console.error(
            error
        );

        addLog(
            "Failed to load hospitals."
        );
    }
}


// ======================================================
// LOAD EMERGENCIES
// ======================================================

async function loadEmergencies() {

    try {

        const response =
            await fetch(
                "/api/emergencies"
            );


        const data =
            await response.json();


        updateEmergenciesList(
            data.emergencies
        );


        document.getElementById(
            "activeEmergencyCount"
        ).textContent =
            `${data.active} Active`;


        addLog(
            `Loaded ${data.emergencies.length} emergency cases.`
        );

    } catch (error) {

        console.error(
            error
        );

        addLog(
            "Failed to load emergencies."
        );
    }
}


// ======================================================
// UPDATE EMERGENCIES LIST
// ======================================================

function updateEmergenciesList(
    emergenciesList
) {

    const container =
        document.getElementById(
            "emergenciesContainer"
        );


    if (!container) {
        return;
    }


    container.innerHTML = "";


    emergenciesList.forEach(
        emergency => {

            const card =
                document.createElement(
                    "div"
                );


            card.className =
                "emergency-card";


            const statusClass =
                emergency.status
                    .toLowerCase()
                    .replace("_", "_");


            const statusLabel =
                emergency.status
                    .replace(/_/g, " ");


            card.innerHTML = `

                <div class="emergency-card-header">

                    <div>

                        <div class="emergency-card-title">
                            🚨 ${emergency.patientName}
                        </div>

                        <div class="emergency-card-id">
                            ${emergency.id}
                        </div>

                    </div>

                </div>


                <div class="emergency-status ${statusClass}">
                    ${statusLabel}
                </div>


                <div class="emergency-card-info">

                    <p>
                        <strong>Type:</strong>
                        ${emergency.emergencyType}
                    </p>

                    <p>
                        <strong>Location:</strong>
                        ${emergency.location.address}
                    </p>

                    <p>
                        <strong>Hospital:</strong>
                        ${emergency.nearestHospital.name}
                    </p>

                    <p>
                        <strong>Ambulance:</strong>
                        ${emergency.assignedAmbulance || "Pending"}
                    </p>

                    <p>
                        <strong>ETA:</strong>
                        ${emergency.nearestAmbulance.eta} min
                    </p>

                </div>

            `;


            container.appendChild(
                card
            );
        }
    );
}


// ======================================================
// RECEIVE EMERGENCY CALL
// ======================================================

async function receiveEmergencyCall() {

    const patientName =
        document.getElementById(
            "emergencyPatientName"
        ).value.trim();


    const patientPhone =
        document.getElementById(
            "emergencyPatientPhone"
        ).value.trim();


    const latitude =
        Number(
            document.getElementById(
                "emergencyLatitude"
            ).value
        );


    const longitude =
        Number(
            document.getElementById(
                "emergencyLongitude"
            ).value
        );


    const address =
        document.getElementById(
            "emergencyAddress"
        ).value.trim();


    const emergencyType =
        document.getElementById(
            "emergencyType"
        ).value;


    // Validation
    if (!patientName) {

        alert(
            "Please enter patient name."
        );

        return;
    }

    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
    ) {

        alert(
            "Please enter valid GPS coordinates."
        );

        return;
    }

    if (!emergencyType) {

        alert(
            "Please select emergency type."
        );

        return;
    }


    try {

        const response =
            await fetch(
                "/api/emergency/call",
                {

                    method:
                        "POST",

                    headers:
                        {
                            "Content-Type":
                                "application/json"
                        },

                    body:
                        JSON.stringify({

                            patientName,

                            patientPhone,

                            latitude,

                            longitude,

                            address,

                            emergency_type:
                                emergencyType
                        })
                }
            );


        const result =
            await response.json();


        if (
            result.success
        ) {

            addLog(
                `🚨 EMERGENCY CALL RECEIVED: ${patientName} at ${address}`
            );

            // Display emergency info
            const emergencyInfo =
                document.getElementById(
                    "emergencyInfo"
                );


            emergencyInfo.style.display =
                "block";


            document.getElementById(
                "emergencyNearestHospital"
            ).textContent =
                `${result.hospital.name} (${result.hospital.distanceKm} km)`;


            document.getElementById(
                "emergencyNearestAmbulance"
            ).textContent =
                result.assignedAmbulance.id;


            document.getElementById(
                "emergencyETA"
            ).textContent =
                `${result.nearestAmbulance.eta} minutes`;


            // Clear form
            document.getElementById(
                "emergencyPatientName"
            ).value = "";

            document.getElementById(
                "emergencyPatientPhone"
            ).value = "";

            document.getElementById(
                "emergencyLatitude"
            ).value = "";

            document.getElementById(
                "emergencyLongitude"
            ).value = "";

            document.getElementById(
                "emergencyAddress"
            ).value = "";

            document.getElementById(
                "emergencyType"
            ).value = "";


            // Reload emergencies list
            loadEmergencies();

        } else {

            addLog(
                "Failed to process emergency call."
            );
        }

    } catch (error) {

        console.error(
            error
        );

        addLog(
            "Could not send emergency call."
        );
    }
}


// ======================================================
// AUTO EMERGENCY - TRIGGER ONCE
// ======================================================

async function triggerAutoEmergency() {

    try {

        const response =
            await fetch(
                "/api/emergency/auto-trigger",
                {

                    method: "POST",

                    headers:
                        {
                            "Content-Type":
                                "application/json"
                        }
                }
            );


        const result =
            await response.json();


        if (result.success) {

            addLog(
                "🤖 Automatic emergency call generated and processed."
            );

            loadEmergencies();

        } else {

            addLog(
                "Failed to generate automatic emergency."
            );
        }

    } catch (error) {

        console.error(error);

        addLog(
            "Could not trigger automatic emergency."
        );
    }
}


// ======================================================
// AUTO EMERGENCY - START CONTINUOUS
// ======================================================

async function startAutoEmergencies() {

    try {

        const response =
            await fetch(
                "/api/emergency/auto-start",
                {

                    method: "POST",

                    headers:
                        {
                            "Content-Type":
                                "application/json"
                        },

                    body:
                        JSON.stringify({
                            interval: 30000
                        })
                }
            );


        const result =
            await response.json();


        if (result.success) {

            addLog(
                "▶️ Automatic emergency calls started (every 30 seconds)."
            );

        } else {

            addLog(
                "Failed to start automatic emergencies."
            );
        }

    } catch (error) {

        console.error(error);

        addLog(
            "Could not start automatic emergencies."
        );
    }
}


// ======================================================
// AUTO EMERGENCY - STOP
// ======================================================

async function stopAutoEmergencies() {

    try {

        const response =
            await fetch(
                "/api/emergency/auto-stop",
                {

                    method: "POST",

                    headers:
                        {
                            "Content-Type":
                                "application/json"
                        }
                }
            );


        const result =
            await response.json();


        if (result.success) {

            addLog(
                "⏹️ Automatic emergency calls stopped."
            );

        } else {

            addLog(
                "Failed to stop automatic emergencies."
            );
        }

    } catch (error) {

        console.error(error);

        addLog(
            "Could not stop automatic emergencies."
        );
    }
}


// ======================================================
// ADD HOSPITAL MARKER TO MAP
// ======================================================

function addHospitalMarker(
    hospital
) {

    const position = [
        hospital.latitude,
        hospital.longitude
    ];


    const icon =
        L.divIcon({

            className:
                "hospital-marker",

            html:
                `<div style="
                    font-size: 28px;
                    background: white;
                    border-radius: 50%;
                    width: 42px;
                    height: 42px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 3px solid #16a34a;
                    box-shadow: 0 3px 10px rgba(0,0,0,.3);
                ">🏥</div>`,

            iconSize:
                [42, 42],

            iconAnchor:
                [21, 21]
        });


    hospitalMarkers[
        hospital.id
    ] =
        L.marker(
            position,
            {
                icon
            }
        )
        .addTo(map)
        .bindPopup(
            `<b>🏥 ${hospital.name}</b>
             <br>
             Beds: ${hospital.beds}
             <br>
             Emergency: Yes`
        );
}


// ======================================================
// UPDATE PATIENT LOCATION
// ======================================================

async function updatePatientLocation() {

    const latitude =
        Number(
            document.getElementById(
                "patientLatitude"
            ).value
        );


    const longitude =
        Number(
            document.getElementById(
                "patientLongitude"
            ).value
        );


    const address =
        document.getElementById(
            "patientAddress"
        ).value;


    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
    ) {

        alert(
            "Please enter valid GPS coordinates for patient location."
        );

        return;
    }


    try {

        const response =
            await fetch(
                "/api/patient/location",
                {

                    method:
                        "POST",

                    headers:
                        {
                            "Content-Type":
                                "application/json"
                        },

                    body:
                        JSON.stringify({

                            latitude,

                            longitude,

                            address
                        })
                }
            );


        const result =
            await response.json();


        if (
            result.success
        ) {

            updateRouteDisplay(
                result.route
            );

            addLog(
                `Patient location updated: ${address}`
            );

            addPatientMarker(
                latitude,
                longitude,
                address
            );

        } else {

            addLog(
                "Failed to update patient location."
            );
        }

    } catch (error) {

        console.error(
            error
        );

        addLog(
            "Could not update patient location."
        );
    }
}


// ======================================================
// CHANGE DESTINATION HOSPITAL
// ======================================================

async function changeHospital() {

    const hospitalType =
        document.getElementById(
            "hospitalTypeSelect"
        )?.value || "all";

    const hospitalId =
        document.getElementById(
            "hospitalSelect"
        ).value;


    if (!hospitalId) {

        alert(
            "Please select a hospital."
        );

        return;
    }


    try {

        const response =
            await fetch(
                "/api/hospital/change",
                {

                    method:
                        "POST",

                    headers:
                        {
                            "Content-Type":
                                "application/json"
                        },

                    body:
                        JSON.stringify({

                            hospitalId,
                            hospitalType
                        })
                }
            );


        const result =
            await response.json();


        if (
            result.success
        ) {

            updateRouteDisplay(
                result.route
            );

            addLog(
                `✅ Destination changed to ${result.hospital.name}`
            );

        } else {

            addLog(
                "Failed to change hospital."
            );
        }

    } catch (error) {

        console.error(
            error
        );

        addLog(
            "Could not change hospital."
        );
    }
}


// ======================================================
// ADD PATIENT MARKER
// ======================================================

function addPatientMarker(
    latitude,
    longitude,
    address
) {

    const position = [
        latitude,
        longitude
    ];


    const icon =
        L.divIcon({

            className:
                "patient-marker",

            html:
                `<div style="
                    font-size: 24px;
                    background: white;
                    border-radius: 50%;
                    width: 40px;
                    height: 40px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 3px solid #dc2626;
                    box-shadow: 0 3px 10px rgba(0,0,0,.3);
                ">👤</div>`,

            iconSize:
                [40, 40],

            iconAnchor:
                [20, 20]
        });


    if (patientMarker) {

        patientMarker.setLatLng(
            position
        );

    } else {

        patientMarker =
            L.marker(
                position,
                {
                    icon
                }
            )
            .addTo(map)
            .bindPopup(
                `<b>👤 Patient Location</b>
                 <br>
                 ${address}`
            );
    }
}


// ======================================================
// UPDATE ROUTE DISPLAY
// ======================================================

function updateRouteDisplay(
    route
) {

    if (!route) {
        return;
    }


    // Update route info
    document.getElementById(
        "routeDistance"
    ).textContent =
        `${route.distanceKm} km`;


    document.getElementById(
        "routeTime"
    ).textContent =
        `${route.estimatedTimeMinutes} minutes`;


    // Draw route line on map
    const coords = [
        [route.from.latitude, route.from.longitude],
        [route.to.latitude, route.to.longitude]
    ];


    if (routeLine) {

        routeLine.setLatLngs(
            coords
        );

    } else {

        routeLine =
            L.polyline(
                coords,
                {

                    color:
                        "#2563eb",

                    weight:
                        4,

                    opacity:
                        0.7,

                    dashArray:
                        "5, 10"
                }
            )
            .addTo(map);
    }


    // Fit map to route bounds
    const bounds =
        L.latLngBounds(
            coords
        );


    map.fitBounds(
        bounds,
        {
            padding:
                [50, 50]
        }
    );
}


// ======================================================
// INITIAL DATA
// ======================================================

async function loadInitialData() {

    try {

        const response =
            await fetch(
                "/api/status"
            );


        const data =
            await response.json();


        updateAmbulance(
            data.ambulance,
            data.detectionRadiusKm
        );


        updateSignals(
            data.signals
        );


        updateDashboard(
            data
        );


        addLog(
            "System initialized successfully."
        );

    } catch (error) {

        console.error(
            error
        );

        addLog(
            "Unable to load initial system data."
        );
    }
}


loadHospitals();
loadInitialData();
loadEmergencies();