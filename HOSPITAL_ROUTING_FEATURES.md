# Hospital Routing & Traffic Signal Detection Features

## ✅ Implemented Features

This document outlines the new features that enable patients to change hospitals with automatic route and traffic signal detection.

---

## 1. **Hospital Management**

### New File: `data/hospitals.json`
- Contains a list of 4 hospitals with:
  - Hospital ID, name, GPS coordinates
  - Number of beds, emergency capability
  - Address information

### API Endpoints:
```
GET /api/hospitals
- Returns all available hospitals
- Response includes hospital list with all details
```

---

## 2. **Patient Location Management**

### API Endpoint:
```
POST /api/patient/location
- Update patient's current location
- Parameters: latitude, longitude, address
- Automatically calculates new route to destination
- Detects signals along the route
```

---

## 3. **Hospital Destination Change**

### API Endpoint:
```
POST /api/hospital/change
- Change the ambulance's destination hospital
- Parameter: hospitalId
- Automatically recalculates the entire route
- Updates traffic signal detection for new route
```

---

## 4. **Intelligent Route-Based Traffic Control**

### New Function: `getSignalsAlongRoute()`
- Detects traffic signals along the planned route (not just nearby)
- Calculates signal relevance based on route geometry
- Differentiates between:
  - **Nearby signals** (within 1.5 km detection radius)
  - **Route signals** (along the planned path)

### Updated Traffic Algorithm:
- Prioritizes signals that are both in range AND on the route
- Activates GREEN lights for the nearest signal on the route
- Supports multiple detection methods:
  - Proximity-based (1.5 km circle)
  - Route-based (along planned path)

---

## 5. **Route Information & Display**

### Data Structure: `ambulance.route`
```javascript
{
  from: { latitude, longitude },
  to: { latitude, longitude },
  distanceKm: number,
  estimatedTimeMinutes: number,
  hospital: string
}
```

### Route Display:
- Shows distance to destination
- Displays estimated travel time
- Lists number of traffic signals along route
- Visual route line on map (blue dashed line)

---

## 6. **Frontend User Interface**

### New Hospital & Patient Location Panel
- **Patient Location Input:**
  - Latitude and Longitude fields
  - Patient address field
  - "Update Patient Location" button

- **Hospital Selection:**
  - Dropdown list of all available hospitals
  - Display beds and emergency capability
  - "Change Destination Hospital" button

- **Route Information Display:**
  - Distance to destination
  - Estimated time of arrival
  - Number of signals along route

### Map Features:
- 🚑 Ambulance marker (red circle)
- 👤 Patient location marker (red circle with person)
- 🏥 Hospital markers (green circles)
- 📍 Detection radius circle (1.5 km)
- Route line (blue dashed line between patient and hospital)

---

## 7. **Automatic Signal Detection**

When patient location or hospital is changed:
1. **Automatic Route Calculation** - New route is calculated
2. **Signal Detection** - All signals along the route are identified
3. **Traffic Priority** - Nearest signal on route gets priority
4. **Live Update** - Changes broadcast to dashboard via WebSocket

---

## 8. **System Flow**

```
Patient Location Changed
    ↓
Route Recalculated
    ↓
Signals Detected Along Route
    ↓
Traffic Signals Updated
    ↓
Dashboard Broadcast via WebSocket
    ↓
UI Updated (Map + Info Display)
```

---

## 9. **API Endpoints Summary**

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/hospitals` | List all hospitals |
| POST | `/api/patient/location` | Update patient location |
| POST | `/api/hospital/change` | Change destination hospital |
| GET | `/api/route` | Get current route and signals |
| GET | `/api/status` | Get complete system status |
| GET | `/api/ambulance` | Get ambulance data |
| GET | `/api/signals` | Get traffic signals |
| POST | `/api/ambulance/location` | Update ambulance GPS |
| POST | `/api/emergency` | Toggle emergency mode |

---

## 10. **Technology Stack**

- **Backend:** Node.js + Express.js
- **Real-time Communication:** Socket.IO
- **GPS Calculation:** Haversine formula
- **Mapping:** Leaflet.js + OpenStreetMap
- **Frontend:** HTML5 + CSS3 + Vanilla JavaScript

---

## 11. **Key Features**

✅ Multiple hospital selection  
✅ Patient location input  
✅ Automatic route calculation  
✅ Distance & time estimation  
✅ Route-based traffic signal detection  
✅ Real-time map visualization  
✅ Traffic priority automation  
✅ System activity logging  
✅ Emergency mode toggle  
✅ GPS sensor simulation

---

## 12. **Running the System**

```bash
# Install dependencies
npm install

# Start the server
npm start

# Access the web interface
http://localhost:3000
```

The server runs on **port 3000** and provides real-time ambulance tracking with intelligent traffic signal management.

---

## 13. **Future Enhancements**

- Real-time traffic data integration
- Multiple ambulance tracking
- SMS notifications to hospitals
- Emergency contact alerts
- Route optimization algorithm
- Historical data analytics
