# Emergency Call & Location Detection System

## 🚨 Overview

This system enables emergency patients' locations to be received directly from emergency calls and automatically assigned to the nearest hospital and ambulance driver. The system includes automatic detection, notification, and traffic signal optimization for emergency response.

---

## ✅ Implemented Features

### 1. **Emergency Call Reception**

#### API Endpoint:
```
POST /api/emergency/call
```

**Request Body:**
```json
{
  "patientName": "John Doe",
  "patientPhone": "+1-555-0101",
  "latitude": 12.9720,
  "longitude": 77.5920,
  "address": "Main Street, City Center",
  "emergency_type": "Heart Attack",
  "description": "Patient experiencing chest pain"
}
```

**Response:**
- Automatically detects nearest hospital
- Finds nearest ambulance
- Creates emergency case with unique ID
- Broadcasts emergency alert via WebSocket
- Assigns ambulance to emergency
- Calculates ambulance ETA

---

### 2. **Automatic Hospital Detection**

**Function:** `findNearestHospital(latitude, longitude)`

- Calculates distance from patient location to all hospitals
- Returns nearest hospital with distance
- Used for emergency case assignment
- Hospital data includes:
  - Hospital ID, name, location
  - Number of beds
  - Emergency capability
  - Distance from patient

---

### 3. **Automatic Ambulance Assignment**

**Function:** `findNearestAmbulance(latitude, longitude)`

- Finds nearest ambulance to emergency location
- Calculates distance and ETA (based on ambulance speed)
- In multi-ambulance system, searches all available ambulances
- Assigns ambulance to emergency case

---

### 4. **Emergency Case Management**

### Emergency Case Structure:
```javascript
{
  id: "EMRG-1234567890",           // Unique emergency ID
  patientName: "John Doe",          // Patient name
  patientPhone: "+1-555-0101",      // Contact number
  location: {
    latitude: 12.9720,
    longitude: 77.5920,
    address: "Main Street"
  },
  emergencyType: "Heart Attack",    // Type of emergency
  description: "Chest pain",        // Additional details
  status: "RECEIVED",               // Current status
  createdAt: "2026-08-30T10:15Z",   // Creation timestamp
  nearestHospital: {...},           // Assigned hospital
  nearestAmbulance: {...},          // Assigned ambulance
  assignedAmbulance: "AMB-001",     // Ambulance ID
  notificationSent: true            // SMS notification status
}
```

### Emergency Status Flow:
```
RECEIVED → ACKNOWLEDGED → EN_ROUTE → ON_SCENE → TRANSPORTED → COMPLETED
```

---

### 5. **Emergency API Endpoints**

#### Get All Emergencies
```
GET /api/emergencies
Response includes:
- List of all emergency cases
- Count of total emergencies
- Count of active emergencies (RECEIVED or ACTIVE status)
```

#### Get Emergency by ID
```
GET /api/emergencies/:id
Response includes:
- Specific emergency case details
- Hospital information
- Ambulance information
- Status updates
```

#### Update Emergency Status
```
POST /api/emergencies/:id/status
Body: { "status": "EN_ROUTE" }

Valid statuses:
- RECEIVED: Initial call received
- ACKNOWLEDGED: Ambulance acknowledged
- EN_ROUTE: Ambulance traveling to patient
- ON_SCENE: Ambulance at patient location
- TRANSPORTED: Patient being transported to hospital
- COMPLETED: Emergency case closed
```

#### Notify Hospital
```
POST /api/emergency/notify-hospital
Body: {
  "emergencyId": "EMRG-123",
  "hospitalId": "HOSP-001",
  "message": "Custom message (optional)"
}
Sends alert to hospital via WebSocket
```

#### Notify Ambulance Driver
```
POST /api/emergency/notify-driver
Body: {
  "emergencyId": "EMRG-123",
  "driverPhone": "+1-555-0100",
  "message": "Custom message (optional)"
}
Sends SMS to driver with:
- Patient name and emergency type
- Patient location and coordinates
- Assigned hospital
- Distance to patient
```

---

### 6. **WebSocket Events (Real-time Notifications)**

#### Emergency Alert
```javascript
socket.on('emergencyAlert', (data) => {
  // data.emergency: Emergency case details
  // data.ambulance: Assigned ambulance
  // data.hospital: Nearest hospital
});
```

#### Emergency Status Update
```javascript
socket.on('emergencyStatusUpdate', (data) => {
  // data.emergencyId: Emergency ID
  // data.status: New status
  // data.timestamp: Update time
});
```

#### Hospital Alert
```javascript
socket.on('hospitalAlert', (data) => {
  // data.hospital: Hospital details
  // data.emergency: Emergency case
  // data.ambulance: Ambulance info
  // data.message: Notification message
});
```

#### Driver Alert
```javascript
socket.on('driverAlert', (data) => {
  // data.ambulance: Ambulance details
  // data.emergency: Emergency case
  // data.message: Alert message
});
```

---

### 7. **Frontend Emergency Interface**

#### Emergency Call Receiver Panel
- **Patient Name:** Text input for patient name
- **Patient Phone:** Phone number field
- **Emergency Type:** Dropdown with predefined types:
  - 🫀 Heart Attack
  - 🚗 Accident
  - 🧠 Stroke
  - 🦴 Fracture
  - 🔥 Burn
  - ☠️ Poisoning
  - 💧 Drowning
  - 🏥 General Emergency
- **Patient Latitude/Longitude:** GPS coordinates
- **Location Address:** Emergency location address
- **Submit Button:** "📞 Receive Emergency Call"

#### Emergency Information Display
After call received, shows:
- Nearest hospital name and distance
- Assigned ambulance ID
- ETA to patient location

#### Active Emergencies List
Displays all emergency cases with:
- Patient name and emergency ID
- Emergency type
- Current status (color-coded)
- Patient location address
- Assigned hospital
- Assigned ambulance
- ETA information

---

### 8. **Emergency Data Files**

#### emergencies.json
Location: `data/emergencies.json`

Stores all emergency cases with:
- Complete emergency information
- Status history
- Hospital and ambulance assignments
- Timestamps

Initial sample data includes 2 emergency cases with different statuses.

---

### 9. **Automatic Actions on Emergency Call**

When emergency call is received:

1. ✅ **Location Received** - Patient GPS coordinates extracted
2. ✅ **Nearest Hospital Detected** - Closest hospital calculated
3. ✅ **Ambulance Assigned** - Nearest ambulance assigned automatically
4. ✅ **Route Calculated** - Route from patient to hospital determined
5. ✅ **Traffic Signals Optimized** - Traffic control activated for route
6. ✅ **Notifications Sent** - Hospital and driver alerted
7. ✅ **Real-time Updates** - WebSocket broadcasts to all clients
8. ✅ **Status Tracking** - Case stored with timestamps

---

### 10. **System Flow Diagram**

```
Emergency Call Received
    ↓
Patient Location Extracted
    ↓
Nearest Hospital Found
    ↓
Nearest Ambulance Found
    ↓
Emergency Case Created (RECEIVED status)
    ↓
Ambulance Assigned & Routed
    ↓
Traffic Signals Optimized for Route
    ↓
WebSocket Alert Broadcast
    ↓
Hospital Notified (WebSocket + SMS)
    ↓
Driver Notified (SMS with coordinates)
    ↓
Dashboard Updated with Emergency Case
    ↓
Real-time Status Tracking Begins
```

---

### 11. **Emergency Types Supported**

| Type | Icon | Description |
|------|------|-------------|
| Heart Attack | 🫀 | Cardiac emergency |
| Accident | 🚗 | Vehicle/collision incident |
| Stroke | 🧠 | Cerebral emergency |
| Fracture | 🦴 | Bone injury |
| Burn | 🔥 | Thermal injury |
| Poisoning | ☠️ | Toxic ingestion |
| Drowning | 💧 | Water-related incident |
| General | 🏥 | Other emergencies |

---

### 12. **Emergency Status Indicators**

| Status | Color | Meaning |
|--------|-------|---------|
| RECEIVED | Blue | Call received, processing |
| ACKNOWLEDGED | Yellow | Ambulance confirmed |
| EN_ROUTE | Green | Ambulance traveling to patient |
| ON_SCENE | Pink | Ambulance at location |
| TRANSPORTED | Purple | Patient in ambulance |
| COMPLETED | Gray | Emergency case closed |

---

### 13. **Integration with Existing Features**

✅ **Hospital Routing:** Emergency uses nearest hospital for destination
✅ **Traffic Control:** Route-based traffic signals activated
✅ **GPS Tracking:** Ambulance position tracked on map
✅ **Patient Markers:** Emergency location shown on map
✅ **Route Visualization:** Emergency route displayed with blue line
✅ **System Logging:** All actions logged in activity feed

---

### 14. **SMS Notifications**

#### To Hospital:
- Emergency alert with patient details
- Emergency type and severity
- Patient location coordinates
- Assigned ambulance ETA

#### To Ambulance Driver:
- Patient name and phone
- Emergency type
- Exact location coordinates
- Destination hospital
- Distance to patient

---

### 15. **Usage Example**

```bash
# 1. Receive emergency call via frontend or API
POST http://localhost:3000/api/emergency/call
{
  "patientName": "Jane Smith",
  "patientPhone": "+1-555-0102",
  "latitude": 12.9600,
  "longitude": 77.5800,
  "address": "Central Mall",
  "emergency_type": "Accident",
  "description": "Vehicle collision"
}

# 2. Response automatically includes:
# - Emergency case created with unique ID
# - Nearest hospital: Metro Medical Center (0.2 km)
# - Nearest ambulance: AMB-001 (1.5 km, 3 min ETA)
# - Status: RECEIVED
# - WebSocket alerts sent

# 3. Update emergency status
POST http://localhost:3000/api/emergencies/EMRG-123/status
{ "status": "EN_ROUTE" }

# 4. Get all emergencies
GET http://localhost:3000/api/emergencies
# Returns list of all cases and active count
```

---

### 16. **Key Advantages**

✅ **Automatic Assignment** - No manual dispatch needed
✅ **Fastest Route** - Always uses nearest hospital
✅ **Optimal ETA** - Based on current ambulance location
✅ **Real-time Alerts** - Instant notifications to all parties
✅ **Traffic Priority** - Green lights for emergency route
✅ **GPS Precision** - Direct coordinates from emergency call
✅ **Complete Tracking** - From call to hospital delivery
✅ **Scalable** - Supports multiple emergencies simultaneously
✅ **SMS Integration** - Twilio for critical notifications
✅ **Status History** - Full audit trail of emergency case

---

## Running the System

```bash
# Start server
npm start

# Access web interface
http://localhost:3000

# System ready for:
- Emergency calls
- Real-time tracking
- Traffic signal control
- SMS notifications
- Status updates
```

---

## Architecture Summary

- **Backend:** Node.js + Express (Emergency API endpoints)
- **Real-time:** Socket.IO (WebSocket broadcasts)
- **Storage:** JSON files (emergencies.json)
- **Notifications:** Twilio SMS integration
- **Frontend:** HTML5 + CSS3 + Vanilla JavaScript
- **Mapping:** Leaflet.js + OpenStreetMap
