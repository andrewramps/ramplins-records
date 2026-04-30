import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";

const supabase = createClient(supabaseUrl, supabaseKey);
const { data: { user }, error: userError } = await supabase.auth.getUser();

const authForm = document.getElementById("authForm");
const signupBtn = document.getElementById("signupBtn");
const authMessage = document.getElementById("authMessage");

const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

function showMessage(message, type = "normal") {
  authMessage.textContent = message;
  authMessage.className = `auth-message ${type}`;
}

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  showMessage("Logging in...");

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    showMessage(error.message, "error");
    return;
  }

  showMessage("Login successful.", "success");
  window.location.href = "index.html";
});

signupBtn.addEventListener("click", async () => {
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showMessage("Enter an email and password first.", "error");
    return;
  }

  showMessage("Creating account...");

  const { error } = await supabase.auth.signUp({
    email,
    password
  });

  if (error) {
    showMessage(error.message, "error");
    return;
  }

  showMessage("Account created. Check your email if confirmation is enabled.", "success");
});

const logoutBtn = document.getElementById("logoutBtn");

logoutBtn.addEventListener("click", async () => {
  await supabase.auth.signOut();
  showMessage("Logged out successfully.", "success");
});