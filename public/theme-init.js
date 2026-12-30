(function () {
  try {
    var saved = localStorage.getItem("estadistik.theme");
    var light =
      saved === "light" ||
      (!saved && window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches);
    var theme = light ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", light ? "#F6F7F2" : "#0B0C0E");
  } catch {
    // ignorar si localStorage no está disponible
  }
})();
