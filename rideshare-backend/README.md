Rideshare Backend
Backend for a ridesharing application inspired by Uber/Lyft, built with Express, Firebase, and GeoFirestore.
Setup

Install Node.js and Firebase CLI:
npm install -g firebase-tools
npm install


Configure Environment Variables:

Copy .env.example to .env and fill in values.
Download Firebase service account key from Firebase Console and save as serviceAccountKey.json.
Add Google Maps API key to .env.


Run the Server:
npm start

Or, for development with auto-restart:
npm run dev


Deploy Firestore Rules:
firebase deploy --only firestore:rules



API Endpoints

GET /: Health check.
Response: { ok: true, timestamp: number }


POST /signup: Create a new user.
Body: { email: string, password: string }
Response: { ok: true, uid: string }


PUT /profile: Update user profile.
Body: { name?: string, phone?: string, isDriver?: boolean, vehicle?: { make: string, model: string, licensePlate: string } }
Headers: Authorization: Bearer <idToken>
Response: { ok: true }


POST /rides: Create a ride (drivers only).
Body: { pickup: { lat: number, lng: number }, drop: { lat: number, lng: number }, pickupAddress?: string, dropAddress?: string, time: string, availableSeats: number, notes?: string }
Headers: Authorization: Bearer <idToken>
Response: { rideId: string }


GET /rides/search: Search for rides near a location.
Query: lat=number&lng=number&radiusKm=number&minSeats=number
Headers: Authorization: Bearer <idToken>
Response: { count: number, results: array }


POST /rides/:rideId/request: Request to join a ride.
Body: { seatsRequested?: number, message?: string }
Headers: Authorization: Bearer <idToken>
Response: { requestId: string }


POST /rides/:rideId/requests/:requestId/respond: Accept/reject a ride request (drivers only).
Body: { action: "accept" | "reject" }
Headers: Authorization: Bearer <idToken>
Response: { ok: true, action: string }


GET /rides/:rideId/requests: Get all requests for a ride (drivers only).
Headers: Authorization: Bearer <idToken>
Response: { count: number, results: array }


POST /location/update: Update user’s current location.
Body: { lat: number, lng: number }
Headers: Authorization: Bearer <idToken>
Response: { ok: true }



Deployment

Deploy to Google Cloud Run, Heroku, or Firebase Functions.
Deploy Firestore rules using Firebase CLI.
Ensure .env and serviceAccountKey.json are securely configured in production.

Next Steps

Implement Firebase Cloud Messaging for notifications.
Add full ride lifecycle (started, completed, canceled).
Integrate with frontend for maps and real-time updates.

License
MIT