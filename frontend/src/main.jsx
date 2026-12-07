import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { stopTrackingOpening, waitForOpeningContent } from './utils/openingReadiness.js';
import './styles/global.css';

const loader = document.getElementById('opening-loader');
const root = ReactDOM.createRoot(document.getElementById('root'));
const showOpening = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  && !/\/admin(?:-login)?\/?$/.test(window.location.pathname);

function OpeningReadiness() {
  React.useEffect(() => {
    if (!showOpening) return;

    let active = true;
    let removalTimer;
    const deadline = window.setTimeout(finishOpening, 1500);

    function finishOpening() {
      if (!active) return;
      active = false;
      window.clearTimeout(deadline);
      stopTrackingOpening();
      loader.classList.add('is-leaving');
      removalTimer = window.setTimeout(() => loader.remove(), 750);
    }

    waitForOpeningContent().then(finishOpening);

    return () => {
      active = false;
      window.clearTimeout(deadline);
      window.clearTimeout(removalTimer);
    };
  }, []);

  return null;
}

if (!showOpening) {
  stopTrackingOpening();
  loader.remove();
}

root.render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
      <OpeningReadiness />
    </BrowserRouter>
  </React.StrictMode>
);
