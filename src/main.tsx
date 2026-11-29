import { createRoot } from "react-dom/client";
import "./index.css";
import { initTheme } from "./lib/theme";
import { suppressNativeContextMenu } from "./lib/contextMenu";
import { App } from "./app/App";
import { ErrorBoundary } from "./app/ErrorBoundary";

initTheme();
suppressNativeContextMenu();
// Без StrictMode: двойной вызов эффектов повторял бы сетевые запросы Load-обработчиков.
createRoot(document.getElementById("root")!).render(<ErrorBoundary><App /></ErrorBoundary>);
