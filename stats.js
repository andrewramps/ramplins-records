document.querySelectorAll(".stats-hub-card").forEach((card) => {
  card.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;

    const href = card.getAttribute("href");
    if (!href || href === "#") return;

    event.preventDefault();
    window.location.href = href;
  });
});