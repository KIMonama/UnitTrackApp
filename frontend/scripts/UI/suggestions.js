const SUGGESTIONS_BY_CATEGORY = {
  Plumbing: [
    "Leaking tap or faucet",
    "No hot water",
    "Toilet not flushing",
    "Blocked drain or sink",
    "Pipe leak under sink",
  ],
  Electrical: [
    "Lights not working",
    "Power outlet not working",
    "Circuit breaker keeps tripping",
    "Outdoor light flickering",
  ],
  "Structural/Doors": [
    "Door lock or latch broken",
    "Door will not close properly",
    "Window cracked or stuck",
    "Wall or ceiling damp patch",
  ],
  Appliances: [
    "Stove or oven fault",
    "Geyser / water heater issue",
    "Extractor fan not running",
    "Intercom handset not working",
  ],
  "Security/Gate": [
    "Main gate motor not responding",
    "Perimeter fence or latch issue",
    "Security light out",
    "Access keypad / remote issue",
  ],
  Other: [
    "Common area cleaning needed",
    "Refuse / bin area issue",
    "Parking / yard maintenance",
  ],
};

export const renderCategorySuggestions = (category, descriptionInput) => {
  const container = document.getElementById("descriptionSuggestions");
  if (!container) return;

  container.innerHTML = "";
  const items = SUGGESTIONS_BY_CATEGORY[category] || [];
  if (items.length === 0) {
    container.classList.add("d-none");
    return;
  }

  container.classList.remove("d-none");

  const label = document.createElement("div");
  label.className = "small text-muted fw-semibold mb-1";
  label.textContent = "Quick fill suggestions:";
  container.appendChild(label);

  const strip = document.createElement("div");
  strip.className = "ut-suggestions-strip";

  items.forEach((text) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ut-suggestion-chip";
    btn.textContent = text;
    btn.addEventListener("click", () => {
      if (!descriptionInput) return;
      const existing = descriptionInput.value.trim();
      descriptionInput.value = existing ? `${existing} — ${text}` : text;
      descriptionInput.focus();
    });
    strip.appendChild(btn);
  });

  container.appendChild(strip);
};
