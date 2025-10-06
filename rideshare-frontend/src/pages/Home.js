import React from 'react';
import { Link } from 'react-router-dom';

function Home({ user }) {
  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-4">Welcome to Rideshare</h1>
      {user ? (
        <p>
          Hello, {user.email}!{' '}
          <Link to="/search-rides" className="text-blue-600">Find a ride</Link> or{' '}
          <Link to="/create-ride" className="text-blue-600">offer a ride</Link>.
        </p>
      ) : (
        <p>
          Please <Link to="/login" className="text-blue-600">log in</Link> or{' '}
          <Link to="/signup" className="text-blue-600">sign up</Link> to get started.
        </p>
      )}
    </div>
  );
}

export default Home;
