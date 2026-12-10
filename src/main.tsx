import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { installBrowserShims } from "./shims/crypto";
import "./styles.css";

installBrowserShims();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
