import React from "react";
import { createRoot } from "react-dom/client";
import StudyAssistant from "./components/StudyAssistant";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <StudyAssistant />
  </React.StrictMode>
);
