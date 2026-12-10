/* CORE Profile: identity and settings integrated with the current CORE shell */
(function(){
  const themeButton=document.getElementById("profile-theme-toggle");
  const themeLabel=document.getElementById("profile-theme-label");
  const themeIcon=document.getElementById("profile-theme-icon");
  const profileName=document.getElementById("profile-name");
  const profileEmail=document.getElementById("profile-email");
  const profileAvatar=document.getElementById("profile-avatar");
  const accountStatus=document.getElementById("profile-account-status");
  const connectionStatus=document.getElementById("profile-supabase-status");

  function syncTheme(){
    const light=document.documentElement.dataset.coreTheme==="light";
    if(themeLabel)themeLabel.textContent=light?"Clair":"Sombre";
    if(themeIcon)themeIcon.textContent=light?"☼":"☾";
    if(themeButton){
      themeButton.textContent=light?"Passer au sombre":"Passer au clair";
      themeButton.setAttribute("aria-pressed",String(light));
      themeButton.setAttribute("aria-label",light?"Passer au thème sombre":"Passer au thème clair");
    }
  }
  themeButton?.addEventListener("click",()=>document.getElementById("theme-toggle")?.click());
  window.addEventListener("core-theme-change",syncTheme);
  syncTheme();

  const loginActions=document.getElementById("profile-login-actions");
  const connectButton=document.getElementById("profile-connect-button");
  function goToLogin(){
    setTimeout(()=>{
      document.getElementById("auth-card")?.scrollIntoView({behavior:"smooth",block:"center"});
      document.getElementById("auth-email")?.focus({preventScroll:true});
    },120);
  }
  document.getElementById("profile-login-button")?.addEventListener("click",goToLogin);
  connectButton?.addEventListener("click",goToLogin);

  function syncProfile(session){
    const user=session&&session.user;
    if(loginActions)loginActions.hidden=!!user;
    if(connectButton)connectButton.hidden=!!user;
    if(!user){
      if(profileName)profileName.textContent="Compte CORE";
      if(profileEmail)profileEmail.textContent="Connecte-toi pour afficher ton compte";
      if(profileAvatar)profileAvatar.textContent="C";
      if(accountStatus)accountStatus.textContent="Session non connectée";
      if(connectionStatus)connectionStatus.textContent="Session requise";
      return;
    }
    const meta=user.user_metadata||{};
    const name=meta.full_name||meta.name||meta.display_name||meta.first_name||"";
    const email=user.email||"Adresse non disponible";
    const display=String(name).trim()||email.split("@")[0]||"Compte CORE";
    if(profileName)profileName.textContent=display;
    if(profileEmail)profileEmail.textContent=email;
    if(profileAvatar)profileAvatar.textContent=(display.trim()[0]||"C").toLocaleUpperCase("fr-FR");
    if(accountStatus)accountStatus.textContent="Compte connecté";
    if(connectionStatus)connectionStatus.textContent="Connecté";
  }

  document.getElementById("profile-logout")?.addEventListener("click",async()=>{
    if(typeof supabaseClient==="undefined")return;
    const button=document.getElementById("profile-logout");
    button.disabled=true;button.textContent="Déconnexion…";
    const {error}=await supabaseClient.auth.signOut();
    if(error){button.disabled=false;button.textContent="Se déconnecter";if(accountStatus)accountStatus.textContent="Erreur de déconnexion";}
  });
  document.getElementById("profile-open-theme")?.addEventListener("click",()=>{
    document.getElementById("profile-theme-card")?.scrollIntoView({behavior:"smooth",block:"center"});
    themeButton?.focus({preventScroll:true});
  });
  if(typeof supabaseClient!=="undefined"){
    syncProfile(typeof currentSession!=="undefined"?currentSession:null);
    supabaseClient.auth.getSession().then(({data})=>syncProfile(data.session)).catch(()=>syncProfile(null));
    supabaseClient.auth.onAuthStateChange((_event,session)=>syncProfile(session));
  }else syncProfile(null);
})();
