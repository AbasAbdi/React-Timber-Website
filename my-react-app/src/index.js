import React from 'react';
import ReactDOM from 'react-dom';
import './index.css';
import App from './App';
import axios from 'axios';

// Send the HttpOnly demo session only to the local API, using the same
// loopback hostname as the UI so the SameSite cookie can be used.
axios.interceptors.request.use(config => {
  if (config.url.startsWith('http://localhost:8080/')) {
    config.withCredentials = true;
    if (window.location.hostname === '127.0.0.1') {
      config.url = config.url.replace('localhost', '127.0.0.1');
    }
  }
  return config;
});

ReactDOM.render(<App />, document.getElementById('root'));
