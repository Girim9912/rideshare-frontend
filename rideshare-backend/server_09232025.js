// server.js
const express = require('express');
const cors = require('cors');
const admin = require('firebase-admin');
const { GeoCollectionReference, GeoFirestore } = require('geofirestore');
const axios = require('axios');
const bodyParser = require("body-parser");


require('dotenv').config();
console.log('Firebase Project ID:', process.env.FIREBASE_PROJECT_ID);
console.log('Firebase Client Email:', process.env.FIREBASE_CLIENT_EMAIL);
console.log('Private Key length:', process.env.FIREBASE_PRIVATE_KEY?.length);


const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 8080;

// Option A: Using service account key file
const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
if (!serviceAccountPath) {
  console.error('FIREBASE_SERVICE_ACCOUNT_PATH not set in .env');
  process.exit(1);
}
const serviceAccount = require(serviceAccountPath);

admin.initializeApp({
  credential: admin.credential.cert({
    type: process.env.FIREBASE_TYPE,
    project_id: process.env.FIREBASE_PROJECT_ID,
    private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
    private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    client_email: process.env.FIREBASE_CLIENT_EMAIL,
    client_id: process.env.FIREBASE_CLIENT_ID,
    auth_uri: process.env.FIREBASE_AUTH_URI,
    token_uri: process.env.FIREBASE_TOKEN_URI,
    auth_provider_x509_cert_url: process.env.FIREBASE_AUTH_PROVIDER_X509_CERT_URL,
    client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL,
  }),
});

const firestore = admin.firestore();
const geoFirestore = new GeoFirestore(firestore);

// Collections
const ridesCollection = geoFirestore.collection('rides'); // geospatial
const usersCollection = firestore.collection('users');
const rideRequestsCollection = firestore.collection('rideRequests');

const GOOGLE_MAPS_KEY = process.env.GOOGLE_MAPS_API_KEY;

// ---------- Middleware: verify Firebase ID token ----------
async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  // Expect "Bearer <idToken>"
  const match = authHeader.match(/^Bearer (.*)$/);
  if (!match) return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  const idToken = match[1];
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    req.user = decoded; // contains uid, email, etc.
    next();
  } catch (err) {
    console.error('Auth verify failed', err);
    return res.status(401).json({ error: 'Invalid ID token' });
  }
}

// ---------- Helpers: Google Maps (distance & ETA) ----------
async function getRouteInfo(origin, destination) {
  // origin & destination: { lat, lng }
  if (!GOOGLE_MAPS_KEY) return null;
  const baseUrl = 'https://maps.googleapis.com/maps/api/directions/json';
  const params = {
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
    key: GOOGLE_MAPS_KEY,
    mode: 'driving'
  };
  try {
    const res = await axios.get(baseUrl, { params });
    const data = res.data;
    if (data.routes && data.routes.length) {
      const route = data.routes[0].legs[0];
      return {
        distanceText: route.distance.text,
        distanceMeters: route.distance.value,
        durationText: route.duration.text,
        durationSeconds: route.duration.value
      };
    }
    return null;
  } catch (err) {
    console.error('Google Maps request failed', err.message);
    return null;
  }
}

// ---------- Routes ----------

// Health
app.get('/', (req, res) => res.json({ ok: true, timestamp: Date.now() }));

// Create a ride (driver)
app.post('/rides', authenticate, async (req, res) => {
  /*
    body:
    {
      "pickup": { "lat": 12.34, "lng": 56.78 },
      "pickupAddress": "123 Main St",
      "drop": { "lat": 12.99, "lng": 56.66 },
      "dropAddress": "456 Elm St",
      "time": "2025-09-30T15:00:00Z",
      "availableSeats": 3,
      "notes": "No luggage please"
    }
  */
  try {
    const userId = req.user.uid;
    const { pickup, drop, pickupAddress, dropAddress, time, availableSeats = 1, notes = '' } = req.body;
    if (!pickup || !drop) return res.status(400).json({ error: 'pickup and drop required' });

    // Optionally compute route distance/duration
    const routeInfo = await getRouteInfo(pickup, drop);

    // Use geofirestore to set geolocation for pickup (for geo queries)
    const docRef = await ridesCollection.add({
      driverId: userId,
      pickupAddress: pickupAddress || '',
      dropAddress: dropAddress || '',
      time: time || new Date().toISOString(),
      availableSeats,
      notes,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      routeInfo: routeInfo || null,
      // geofirestore expects location in field "g"
      coordinates: new admin.firestore.GeoPoint(pickup.lat, pickup.lng),
      // we'll attach the geofirestore required field (GeoFirestore handles this)
      // but also store lat/lng for convenience
      pickupLat: pickup.lat,
      pickupLng: pickup.lng,
      dropLat: drop.lat,
      dropLng: drop.lng,
      riders: [] // accepted rider uids
    });

    return res.json({ rideId: docRef.id, docRef: docRef.path });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Search rides near a coordinate
app.get('/rides/search', authenticate, async (req, res) => {
  /*
    query params:
      lat, lng (required)
      radiusKm (optional, default 10)
  */
  try {
    const { lat, lng, radiusKm = 10 } = req.query;
    if (!lat || !lng) return res.status(400).json({ error: 'lat and lng required' });

    const center = new admin.firestore.GeoPoint(parseFloat(lat), parseFloat(lng));
    const radius = Number(radiusKm);

    // geofirestore query
    const geoColRef = ridesCollection; // GeoCollectionReference
    const query = geoColRef.near({ center, radius }); // radius in km
    const snapshot = await query.get();

    const results = [];
    snapshot.docs.forEach(doc => {
      results.push({ id: doc.id, ...doc.data() });
    });

    return res.json({ count: results.length, results });
  } catch (err) {
    console.error('Search error', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Request to join a ride (rider)
app.post('/rides/:rideId/request', authenticate, async (req, res) => {
  /*
    body:
      { seatsRequested: 1, message: 'Can I join?' }
  */
  try {
    const userId = req.user.uid;
    const { rideId } = req.params;
    const { seatsRequested = 1, message = '' } = req.body;

    // verify ride exists
    const rideDoc = await firestore.collection('rides').doc(rideId).get();
    if (!rideDoc.exists) return res.status(404).json({ error: 'Ride not found' });

    const requestDoc = await rideRequestsCollection.add({
      rideId,
      riderId: userId,
      seatsRequested,
      message,
      status: 'pending',
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // TODO: send notification to driver via FCM (driver token saved in users collection)
    return res.json({ requestId: requestDoc.id });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Driver accepts/rejects a request
app.post('/rides/:rideId/requests/:requestId/respond', authenticate, async (req, res) => {
  /*
    body: { action: 'accept' | 'reject' }
    only driver who owns the ride can accept/reject
  */
  try {
    const userId = req.user.uid;
    const { rideId, requestId } = req.params;
    const { action } = req.body;
    if (!['accept', 'reject'].includes(action)) return res.status(400).json({ error: 'Invalid action' });

    const rideDocRef = firestore.collection('rides').doc(rideId);
    const rideDoc = await rideDocRef.get();
    if (!rideDoc.exists) return res.status(404).json({ error: 'Ride not found' });

    if (rideDoc.data().driverId !== userId) return res.status(403).json({ error: 'Only driver can respond' });

    const reqRef = rideRequestsCollection.doc(requestId);
    const reqDoc = await reqRef.get();
    if (!reqDoc.exists) return res.status(404).json({ error: 'Request not found' });

    const updates = { status: action === 'accept' ? 'accepted' : 'rejected', respondedAt: admin.firestore.FieldValue.serverTimestamp() };
    await reqRef.update(updates);

    if (action === 'accept') {
      // add rider to ride's riders array and decrement available seats
      await rideDocRef.update({
        riders: admin.firestore.FieldValue.arrayUnion(reqDoc.data().riderId),
        availableSeats: admin.firestore.FieldValue.increment(-reqDoc.data().seatsRequested)
      });
      // TODO: push notification to rider
    }

    return res.json({ ok: true, action });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

app.listen(PORT, () => {
  console.log(`RideShare backend listening on ${PORT}`);
});

app.use(bodyParser.json());

// ✅ Signup (create user)
app.post("/signup", async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await admin.auth().createUser({ email, password });
    res.json({ ok: true, uid: user.uid });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// ✅ Login (generate custom token)
app.post("/login", async (req, res) => {
  const { uid } = req.body; // in real apps, you’d use Firebase client SDK
  try {
    const token = await admin.auth().createCustomToken(uid);
    res.json({ ok: true, token });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});


const db = admin.firestore();

// ✅ Request a ride
app.post("/ride/request", async (req, res) => {
  const { userId, pickup, dropoff } = req.body;
  try {
    const newRide = await db.collection("rides").add({
      userId,
      pickup,
      dropoff,
      status: "pending",
      createdAt: Date.now()
    });
    res.json({ ok: true, rideId: newRide.id });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// ✅ Accept a ride (driver)
app.post("/ride/accept", async (req, res) => {
  const { rideId, driverId } = req.body;
  try {
    await db.collection("rides").doc(rideId).update({
      driverId,
      status: "accepted"
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// ✅ Get ride status
app.get("/ride/status/:id", async (req, res) => {
  try {
    const rideDoc = await db.collection("rides").doc(req.params.id).get();
    if (!rideDoc.exists) {
      return res.status(404).json({ ok: false, error: "Ride not found" });
    }
    res.json({ ok: true, data: rideDoc.data() });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// Simple test endpoint without geofirestore
app.post('/rides-simple', async (req, res) => {
  try {
    console.log('Request body:', req.body);
    const { pickup, drop, pickupAddress, dropAddress, time, availableSeats = 1, notes = '' } = req.body;
    
    if (!pickup || !drop) {
      return res.status(400).json({ error: 'pickup and drop required' });
    }

    // Use regular Firestore instead of geofirestore for testing
    const docRef = await firestore.collection('rides').add({
      driverId: 'test-user-123',
      pickupAddress: pickupAddress || '',
      dropAddress: dropAddress || '',
      time: time || new Date().toISOString(),
      availableSeats,
      notes,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      pickupLat: pickup.lat,
      pickupLng: pickup.lng,
      dropLat: drop.lat,
      dropLng: drop.lng,
      riders: []
    });

    console.log('Document created:', docRef.id);
    return res.json({ rideId: docRef.id, success: true });
  } catch (err) {
    console.error('Error details:', err.message);
    console.error('Stack:', err.stack);
    return res.status(500).json({ error: 'Server error', details: err.message });
  }
});

// Add this test endpoint to your server.js
app.get('/test-firestore', async (req, res) => {
  try {
    // Try to write a simple test document
    const testDoc = await firestore.collection('test').add({
      message: 'Hello Firestore',
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
    
    console.log('Test document created:', testDoc.id);
    
    // Try to read it back
    const doc = await testDoc.get();
    const data = doc.data();
    
    res.json({ 
      success: true, 
      documentId: testDoc.id, 
      data: data,
      message: 'Firestore is working!' 
    });
  } catch (error) {
    console.error('Firestore test failed:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message, 
      code: error.code 
    });
  }
});