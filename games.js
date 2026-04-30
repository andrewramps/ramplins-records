console.log("Games hub loaded");
const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "login.html";
}