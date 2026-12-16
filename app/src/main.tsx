import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { ProvedorSessao } from "./lib/sessao";
import "./estilo.css";

if (__PREVIA__) (await import("./previa")).semear();

createRoot(document.getElementById("raiz")!).render(
  <StrictMode><ProvedorSessao><App /></ProvedorSessao></StrictMode>,
);
