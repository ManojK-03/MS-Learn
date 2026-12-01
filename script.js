/* CONFIGURATION: keep the deployed Google Apps Script URL here. */
const CONFIG = {
  apiUrl: "https://script.google.com/macros/s/AKfycbxShpsmckf7IIeD320llAvyY5xWUBhfJZ9znLMCU8OuH1O6iANgxhVOdoH5xJfpzbjG8w/exec",
  capacity: 40,
  communityUrl: "https://chat.whatsapp.com/Dzw7nPPaoK12gB8tPlP4Ul"
};
const $ = (id) => document.getElementById(id);
const root = document.documentElement;

// Theme preference persists on this device.
const savedTheme = localStorage.getItem("mslc-theme");
if (savedTheme === "light" || savedTheme === "dark") root.dataset.theme = savedTheme;
function updateThemeButton(){ $("themeToggle").textContent = root.dataset.theme === "dark" ? "☼" : "☾"; }
updateThemeButton();
$("themeToggle").addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("mslc-theme", root.dataset.theme);
  updateThemeButton();
});
$("menuToggle").addEventListener("click", () => $("navlinks").classList.toggle("open"));
document.querySelectorAll("#navlinks a").forEach(a => a.addEventListener("click", () => $("navlinks").classList.remove("open")));
$("communityLink").href = CONFIG.communityUrl;
$("footerCommunity").href = CONFIG.communityUrl;

const observer = new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) { entry.target.classList.add("visible"); observer.unobserve(entry.target); }
}), {threshold:.08});
document.querySelectorAll(".reveal").forEach(el => observer.observe(el));

let currentCount = null;
function setCount(count){
  const safe = Math.max(0, Math.min(CONFIG.capacity, Number(count) || 0));
  currentCount = safe;
  const remaining = Math.max(0, CONFIG.capacity - safe);
  const percent = safe / CONFIG.capacity * 100;
  $("heroCount").textContent = safe;
  $("heroRemaining").textContent = remaining;
  $("heroFill").style.width = percent + "%";
  $("heroStatus").textContent = remaining ? "Applications open" : "Cohort full";
  $("registered").textContent = safe;
  $("remaining").textContent = remaining;
  $("status").textContent = remaining ? "OPEN" : "FULL";
  $("status").className = remaining ? "status-open" : "status-full";
  $("progressFill").style.width = percent + "%";
  $("submitBtn").disabled = remaining === 0;
}
async function refreshCount(){
  if(!CONFIG.apiUrl){ $("heroCount").textContent = "—"; return; }
  try {
    const response = await fetch(CONFIG.apiUrl, {cache:"no-store"});
    if(!response.ok) throw new Error("Count request failed");
    const result = await response.json();
    if(typeof result.count === "number") setCount(result.count);
  } catch(error) {
    $("heroCount").textContent = "—";
    $("heroStatus").textContent = "Availability unavailable";
  }
}
refreshCount();
setInterval(refreshCount, 45000);

function showMessage(type, text){
  const box = $("formMessage");
  box.className = "message show " + type;
  box.textContent = text;
}
function validateForm(form){
  const values = Object.fromEntries(new FormData(form).entries());
  const rules = {
    name: values.name.trim().length >= 2,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()),
    college: values.college.trim().length >= 2,
    year: values.year.trim().length >= 1,
    branch: values.branch.trim().length >= 2,
    interests: values.interests.trim().length >= 2
  };
  const messages = {
    name:"Enter your full name.", email:"Enter a valid email address.",
    college:"Enter your college name.", year:"Enter your year of study.",
    branch:"Enter your branch.", interests:"Tell us your technical interests."
  };
  Object.entries(rules).forEach(([key, valid]) => {
    document.querySelector(`[data-error="${key}"]`).textContent = valid ? "" : messages[key];
  });
  return Object.values(rules).every(Boolean) ? values : null;
}
$("registrationForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = validateForm(form);
  if(!values) return;
  if(!CONFIG.apiUrl){ showMessage("bad","Registration service is not configured yet."); return; }
  if(currentCount !== null && currentCount >= CONFIG.capacity){ showMessage("bad","All 40 seats have been filled."); return; }

  const payload = {};
  Object.keys(values).forEach(key => payload[key] = String(values[key]).trim());
  const button = $("submitBtn");
  button.disabled = true;
  button.textContent = "Submitting…";
  showMessage("ok","Submitting your registration securely…");
  try {
    const response = await fetch(CONFIG.apiUrl, {
      method:"POST",
      // Apps Script web apps accept this simple request without a preflight.
      headers:{"Content-Type":"text/plain;charset=utf-8"},
      body:JSON.stringify(payload)
    });
    const result = await response.json();
    if(result.ok){
      if(typeof result.count === "number") setCount(result.count);
      showMessage("ok",`You're registered, ${payload.name.split(" ")[0]}! Join the community using the link on this page.`);
      form.reset();
    } else {
      if(typeof result.count === "number") setCount(result.count);
      const messages = {
        full:"Sorry, all 40 seats have been taken.",
        duplicate:"This email address is already registered.",
        invalid:"Please check your details and try again."
      };
      showMessage("bad",messages[result.error] || "Registration could not be completed. Please try again.");
    }
  } catch(error) {
    showMessage("bad","Could not connect to the registration server. Please check your connection and try again.");
  } finally {
    button.textContent = "Submit registration ↗";
    button.disabled = currentCount !== null && currentCount >= CONFIG.capacity;
  }
});
