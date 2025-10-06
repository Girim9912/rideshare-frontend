import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { auth } from '../../firebase';
import { getDatabase, ref, onValue } from 'firebase/database';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';

const stripePromise = loadStripe('pk_test_...');  // Replace with your Stripe public key

function RideRequest({ rideId }) {
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState(null);
  const [clientSecret, setClientSecret] = useState(null);

  useEffect(() => {
    const fetchRequests = async () => {
      try {
        const idToken = await auth.currentUser.getIdToken();
        const response = await axios.get(`https://rideshare-backend-lusf.onrender.com/rides/${rideId}/requests`, {
          headers: { Authorization: `Bearer ${idToken}` }
        });
        setRequests(response.data.results || []);
      } catch (err) {
        setError(err.response?.data?.error || err.message);
      }
    };
    fetchRequests();

    // Real-time updates
    const db = getDatabase();
    const rideRef = ref(db, `rides/${rideId}`);
    onValue(rideRef, (snapshot) => {
      const data = snapshot.val();
      console.log('Real-time update:', data);
      // Update requests state if needed
    });
  }, [rideId]);

  const handleRespond = async (requestId, action) => {
    try {
      const idToken = await auth.currentUser.getIdToken();
      await axios.post(
        `https://rideshare-backend-lusf.onrender.com/rides/${rideId}/requests/${requestId}/respond`,
        { action },
        { headers: { Authorization: `Bearer ${idToken}` } }
      );
      setRequests(requests.filter((req) => req.id !== requestId));
      if (action === 'accept') {
        // Fetch clientSecret for payment
        const payRes = await axios.post(`https://rideshare-backend-lusf.onrender.com/rides/${rideId}/pay`, {}, {
          headers: { Authorization: `Bearer ${idToken}` }
        });
        setClientSecret(payRes.data.clientSecret);
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handlePay = async () => {
    const stripe = useStripe();
    const elements = useElements();
    try {
      await stripe.confirmCardPayment(clientSecret, {
        payment_method: { card: elements.getElement(CardElement) }
      });
      alert('Payment successful!');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Elements stripe={stripePromise}>
      <div className="bg-white p-4 rounded shadow">
        {error && <p className="text-red-500">{error}</p>}
        {requests.map((req) => (
          <div key={req.id} className="mb-2">
            <p>Rider: {req.riderId}</p>
            <p>Seats Requested: {req.seatsRequested}</p>
            <p>Message: {req.message}</p>
            <button
              onClick={() => handleRespond(req.id, 'accept')}
              className="bg-green-500 text-white px-3 py-1 rounded mr-2"
            >
              Accept
            </button>
            <button
              onClick={() => handleRespond(req.id, 'reject')}
              className="bg-red-500 text-white px-3 py-1 rounded"
            >
              Reject
            </button>
          </div>
        ))}
        {clientSecret && (
          <div>
            <CardElement />
            <button onClick={handlePay} className="bg-blue-500 text-white px-3 py-1 rounded">
              Pay
            </button>
          </div>
        )}
      </div>
    </Elements>
  );
}

export default RideRequest;