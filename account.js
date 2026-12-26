<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="connect-src 'self' https://tlxljqhdtphpunzeyiqf.supabase.co; object-src 'none'; base-uri 'self'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SΞVG — My account</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Rajdhani:wght@700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="auth.css">
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script src="auth.js"></script>
<script src="pw.js"></script>
</head>
<body>
<main class="card wide">
<h2>Player profile</h2>
<div class="tiles"><div><small>Name</small><b id="name"></b></div><div><small>Email</small><b id="mail"></b></div><div><small>Member since</small><b id="since"></b></div></div>
<button class="btn" type="button" id="back">Back to my page</button>
</main>
<main class="card wide">
<h2>Change password</h2>
<form id="f">
<label>Current password<input id="old" type="password" required autocomplete="current-password"></label>
<label>New password<input id="p" type="password" required maxlength="64" autocomplete="new-password"></label>
<label>Confirm new password<input id="p2" type="password" required autocomplete="new-password"></label>
<button class="btn main">Save password</button>
</form>
<p id="m" class="msg" role="status"></p>
</main>
<script>
const $ = id => document.getElementById(id), say = t => $('m').textContent = t;
meter($('p'));
(async () => {
  const me = await requireRole(); if (!me) return;
  const { data: { user } } = await sb.auth.getUser();
  $('name').textContent = me.gamer_tag;
  $('mail').textContent = user.email;
  $('since').textContent = new Date(user.created_at).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
  $('back').onclick = () => location.href = pageFor(me.role);
  $('f').onsubmit = async e => {
    e.preventDefault();
    if (!strong($('p').value)) return say('Your new password does not meet all four rules.');
    if ($('p').value !== $('p2').value) return say('The new passwords do not match.');
    const check = await sb.auth.signInWithPassword({ email: user.email, password: $('old').value });
    if (check.error) return say('Your current password is not correct.');
    const { error } = await sb.auth.updateUser({ password: $('p').value });
    say(error ? error.message : 'Password changed.');
    if (!error) e.target.reset();
  };
})();
</script>
</body>
</html>
