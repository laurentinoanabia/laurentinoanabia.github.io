// Aplica o tema salvo antes da primeira pintura, para não piscar claro no modo escuro.
(function () {
  try {
    var t = localStorage.getItem("anaos.tema") || "sistema";
    var escuro = t === "escuro" || (t === "sistema" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", escuro);
  } catch (e) {}
})();
