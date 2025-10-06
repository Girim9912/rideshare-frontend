const express = require('express');
const cors = require('cors');
const admin = require('firebase-admin');
const { GeoCollectionReference, GeoFirestore } = require('geofirestore');
const axios = require('axios');
const Joi = require('joi');
const OpenAI = require('openai');
const stripe = require('stripe');

require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 8080;

// Initialize Firebase
const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
if (!serviceAccountPath) {
  console.error('FIREBASE_SERVICE_ACCOUNT_PATH not set in .env');
  process.exit(1);
}
const serviceAccount = require(serviceAccountPath);

// Check for Firebase Database URL
if (!process.env.FIREBASE_DATABASE_URL) {
  console.error('FIREBASE_DATABASE_URL not set in .env');
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert({
    type: process.env.FIREBASE_TYPE,
    project_id: process.env.FIREBASE_PROJECT_ID,
    private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    client_email: process.env.FIREBASE_CLIENT_EMAIL,
    client_id: process.env.FIREBASE_CLIENT_ID,
    auth_uri: process.env.FIREBASE_AUTH_URI,
    token_uri: process.env.FIREBASE_TOKEN_URI,
    auth_provider_x509_cert_url: process.env.FIREBASE_AUTH_PROVIDER_X509_CERT_URL,
    client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL,
  }),
  databaseURL: process.env.FIREBASE_DATABASE_URL // Added to fix Realtime Database URL error
});

const firestore = admin.firestore();
const geoFirestore = new GeoFirestore(firestore);
const realtimeDb = admin.database();

// Collections
const ridesCollection = geoFirestore.collection('rides');
const usersCollection = firestore.collection('users');
const rideRequestsCollection = firestore.collection('rideRequests');

const GOOGLE_MAPS_KEY = process.env.GOOGLE_MAPS_API_KEY;
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const stripeInstance = stripe(process.env.STRIPE_SECRET_KEY);

// Middleware: Verify Firebase ID token
async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer (.*)$/);
  if (!match) return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  const idToken = match[1];
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    req.user = decoded;
    next();
  } catch (err) {
    console.error('Auth verify failed:', err.message);
    return res.status(401).json({ error: 'Invalid ID token' });
  }
}

// Helper: Validate coordinates
const coordSchema = Joi.object({
  lat: Joi.number().min(-90).max(90).required(),
  lng: Joi.number().min(-180).max(180).required()
});

// Helper: Get Google Maps route info
async function getRouteInfo(origin, destination) {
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
    console.error('Google Maps request failed:', err.message);
    return null;
  }
}

// Routes

// Health check
app.get('/', (req, res) => res.json({ ok: true, timestamp: Date.now() }));

// Signup
app.post('/signup', async (req, res) => {
  const schema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required()
  });
  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  try {
    const user = await admin.auth().createUser({
      email: value.email,
      password: value.password
    });
    await usersCollection.doc(user.uid).set({
      email: value.email,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    res.json({ ok: true, uid: user.uid });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// Get profile
app.get('/profile', authenticate, async (req, res) => {
  try {
    const userId = req.user.uid;
    const userDoc = await usersCollection.doc(userId).get();
    if (!userDoc.exists) return res.status(404).json({ error: 'Profile not found' });
    res.json(userDoc.data());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Profile update
app.put('/profile', authenticate, async (req, res) => {
  const schema = Joi.object({
    name: Joi.string().min(1).optional(),
    phone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).optional(),
    isDriver: Joi.boolean().optional(),
    vehicle: Joi.when('isDriver', {
      is: true,
      then: Joi.object({
        make: Joi.string().required(),
        model: Joi.string().required(),
        licensePlate: Joi.string().required()
      }).optional()
    }),
    fcmToken: Joi.string().optional()  // For notifications
  });
  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  try {
    const userId = req.user.uid;
    await usersCollection.doc(userId).set(
      {
        ...value,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      },
      { merge: true }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a ride (driver)
app.post('/rides', authenticate, async (req, res) => {
  const schema = Joi.object({
    pickup: coordSchema.required(),
    drop: coordSchema.required(),
    pickupAddress: Joi.string().allow('').optional(),
    dropAddress: Joi.string().allow('').optional(),
    time: Joi.string().isoDate().required(),
    availableSeats: Joi.number().integer().min(1).required(),
    notes: Joi.string().allow('').optional()
  });
  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  try {
    const userId = req.user.uid;
    const { pickup, drop, pickupAddress, dropAddress, time, availableSeats, notes } = value;

    // Verify user is a driver
    const userDoc = await usersCollection.doc(userId).get();
    if (!userDoc.exists || !userDoc.data().isDriver) {
      return res.status(403).json({ error: 'Only drivers can create rides' });
    }

    const routeInfo = await getRouteInfo(pickup, drop);
    const docRef = await ridesCollection.add({
      driverId: userId,
      pickupAddress: pickupAddress || '',
      dropAddress: dropAddress || '',
      time,
      availableSeats,
      notes,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      routeInfo: routeInfo || null,
      coordinates: new admin.firestore.GeoPoint(pickup.lat, pickup.lng),
      pickupLat: pickup.lat,
      pickupLng: pickup.lng,
      dropLat: drop.lat,
      dropLng: drop.lng,
      riders: [],
      status: 'pending'
    });

    return res.json({ rideId: docRef.id });
  } catch (err) {
    console.error('Create ride error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Search rides
app.get('/rides/search', authenticate, async (req, res) => {
  const schema = Joi.object({
    lat: Joi.number().min(-90).max(90).required(),
    lng: Joi.number().min(-180).max(180).required(),
    radiusKm: Joi.number().min(1).default(10),
    minSeats: Joi.number().integer().min(1).default(1)
  });
  const { error, value } = schema.validate(req.query);
  if (error) return res.status(400).json({ error: error.details[0].message });

  try {
    const { lat, lng, radiusKm, minSeats } = value;
    const center = new admin.firestore.GeoPoint(parseFloat(lat), parseFloat(lng));
    let query = ridesCollection.near({ center, radius: radiusKm });
    query = query.where('availableSeats', '>=', minSeats).where('status', '==', 'pending');
    const snapshot = await query.get();
    const results = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return res.json({ count: results.length, results });
  } catch (err) {
    console.error('Search error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Natural language search for rides (using LLM)
app.post('/rides/natural-search', authenticate, async (req, res) => {
  try {
    const { query } = req.body;  // e.g., "rides from NYC to Boston tomorrow"
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'system', content: 'Parse ride query to JSON: { lat: num, lng: num, radiusKm: num, minSeats: num, time: ISO string }' },
                   { role: 'user', content: query }]
    });
    const params = JSON.parse(completion.choices[0].message.content);
    // Call /rides/search internally
    const searchRes = await axios.get(`http://localhost:${PORT}/rides/search`, { params });  // Internal call
    res.json(searchRes.data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Request to join a ride (rider)
app.post('/rides/:rideId/request', authenticate, async (req, res) => {
  const schema = Joi.object({
    seatsRequested: Joi.number().integer().min(1).default(1),
    message: Joi.string().allow('').optional()
  });
  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  try {
    const userId = req.user.uid;
    const { rideId } = req.params;
    const { seatsRequested, message } = value;

    const rideDoc = await ridesCollection.doc(rideId).get();
    if (!rideDoc.exists) return res.status(404).json({ error: 'Ride not found' });
    if (rideDoc.data().status !== 'pending') return res.status(400).json({ error: 'Ride is not accepting requests' });
    if (rideDoc.data().availableSeats < seatsRequested) {
      return res.status(400).json({ error: 'Not enough available seats' });
    }

    const requestDoc = await rideRequestsCollection.add({
      rideId,
      riderId: userId,
      seatsRequested,
      message,
      status: 'pending',
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    realtimeDb.ref(`rides/${rideId}/requests`).push({ riderId: userId, status: 'pending' });

    // Send FCM notification to driver
    const messaging = admin.messaging();
    const driverDoc = await usersCollection.doc(rideDoc.data().driverId).get();
    if (driverDoc.data().fcmToken) {
      await messaging.send({ token: driverDoc.data().fcmToken, notification: { title: 'New Request', body: 'A rider requested your ride!' } });
    }

    return res.json({ requestId: requestDoc.id });
  } catch (err) {
    console.error('Request ride error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Get all requests for a ride (driver)
app.get('/rides/:rideId/requests', authenticate, async (req, res) => {
  try {
    const userId = req.user.uid;
    const { rideId } = req.params;
    const rideDoc = await ridesCollection.doc(rideId).get();
    if (!rideDoc.exists) return res.status(404).json({ error: 'Ride not found' });
    if (rideDoc.data().driverId !== userId) {
      return res.status(403).json({ error: 'Only the driver can view requests' });
    }
    const snapshot = await rideRequestsCollection.where('rideId', '==', rideId).get();
    const results = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json({ count: results.length, results });
  } catch (err) {
    console.error('Get requests error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Driver responds to a request
app.post('/rides/:rideId/requests/:requestId/respond', authenticate, async (req, res) => {
  const schema = Joi.object({
    action: Joi.string().valid('accept', 'reject').required()
  });
  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  try {
    const userId = req.user.uid;
    const { rideId, requestId } = req.params;
    const { action } = value;

    const rideDocRef = ridesCollection.doc(rideId);
    const rideDoc = await rideDocRef.get();
    if (!rideDoc.exists) return res.status(404).json({ error: 'Ride not found' });
    if (rideDoc.data().driverId !== userId) return res.status(403).json({ error: 'Only driver can respond' });

    const reqRef = rideRequestsCollection.doc(requestId);
    const reqDoc = await reqRef.get();
    if (!reqDoc.exists) return res.status(404).json({ error: 'Request not found' });

    const updates = {
      status: action === 'accept' ? 'accepted' : 'rejected',
      respondedAt: admin.firestore.FieldValue.serverTimestamp()
    };
    await reqRef.update(updates);

    realtimeDb.ref(`rides/${rideId}/requests/${requestId}`).update({ status: updates.status });

    if (action === 'accept') {
      await rideDocRef.update({
        riders: admin.firestore.FieldValue.arrayUnion(reqDoc.data().riderId),
        availableSeats: admin.firestore.FieldValue.increment(-reqDoc.data().seatsRequested)
      });
      // Send FCM notification to rider
      const messaging = admin.messaging();
      const riderDoc = await usersCollection.doc(reqDoc.data().riderId).get();
      if (riderDoc.data().fcmToken) {
        await messaging.send({ token: riderDoc.data().fcmToken, notification: { title: 'Request Accepted', body: 'Your ride request was accepted!' } });
      }
    }

    return res.json({ ok: true, action });
  } catch (err) {
    console.error('Respond error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Pay for ride
app.post('/rides/:rideId/pay', authenticate, async (req, res) => {
  try {
    const { rideId } = req.params;
    const paymentIntent = await stripeInstance.paymentIntents.create({
      amount: 1000,  // $10 (adjust based on routeInfo.distance)
      currency: 'usd',
      metadata: { rideId }
    });
    res.json({ clientSecret: paymentIntent.client_secret });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update user location
app.post('/location/update', authenticate, async (req, res) => {
  const schema = coordSchema;
  const { error, value } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  try {
    const userId = req.user.uid;
    await usersCollection.doc(userId).update({
      currentLocation: new admin.firestore.GeoPoint(value.lat, value.lng),
      lastUpdated: admin.firestore.FieldValue.serverTimestamp()
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('Location update error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`RideShare backend listening on ${PORT}`);
});