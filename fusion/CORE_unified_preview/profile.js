/* CORE Profile: actual session identity + persisted manual theme */
(function(){
  const themeKey="core-theme-v1";
  const themeButton=document.getElementById("profile-theme-toggle");
  const themeLabel=document.getElementById("profile-theme-label");
  const themeIcon=document.getElementById("profile-theme-icon");
  const profileName=document.getElementById("profile-name");
  const profileEmail=document.getElementById("profile-email");
  const profileAvatar=document.getElementById("profile-avatar");
  const accountStatus=document.getElementById("profile-account-status");
  const connectionStatus=document.getElementById("profile-supabase-status");

  function setTheme(theme,save){
    const normalized=theme==="light"?"light":"dark";
    document.body.dataset.theme=normalized;
    if(save){try{localStorage.setItem(themeKey,normalized);}catch(error){}}
    const light=normalized==="light";
    if(themeLabel)themeLabel.textContent=light?"Clair":"Sombre";
    if(themeIcon)themeIcon.textContent=light?"☼":"☾";
    if(themeButton){themeButton.textContent=light?"Passer au sombre":"Passer au clair";themeButton.setAttribute("aria-pressed",String(light));themeButton.setAttribute("aria-label",light?"Passer au thème sombre":"Passer au thème clair");}
    document.querySelectorAll('meta[name="theme-color"]').forEach(meta=>meta.setAttribute("content",light?"#f4f6fa":"#080b10"));
  }
  let saved="dark";
  try{saved=localStorage.getItem(themeKey)||"dark";}catch(error){}
  setTheme(saved,false);
  themeButton?.addEventListener("click",()=>setTheme(document.body.dataset.theme==="light"?"dark":"light",true));

  function syncProfile(session){
    const user=session&&session.user;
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
    const display=name.trim()||email.split("@")[0]||"Compte CORE";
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
    const card=document.getElementById("profile-theme-card");card?.scrollIntoView({behavior:"smooth",block:"center"});themeButton?.focus({preventScroll:true});
  });
  if(typeof supabaseClient!=="undefined"){
    supabaseClient.auth.getSession().then(({data})=>syncProfile(data.session)).catch(()=>syncProfile(null));
    supabaseClient.auth.onAuthStateChange((_event,session)=>syncProfile(session));
  }
  document.querySelectorAll("[data-view-link]").forEach(button=>button.addEventListener("click",()=>{
    if(button.dataset.viewLink==="profile")syncProfile(typeof currentSession!=="undefined"?currentSession:null);
  }));
})();
