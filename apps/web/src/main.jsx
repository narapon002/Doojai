import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppProvider, apiError } from "./AppContext.jsx";
import App from "./App.jsx";
import "./styles.css";

const root = createRoot(document.getElementById("root"));
if (apiError) {
  root.render(<div className="app"><div className="panel" style={{ marginTop: 40 }}><h2>ตั้งค่าเว็บยังไม่ครบ</h2><p className="muted">{apiError}</p></div></div>);
} else {
  root.render(<StrictMode><AppProvider><App /></AppProvider></StrictMode>);
}
