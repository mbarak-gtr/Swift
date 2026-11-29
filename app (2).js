(() => {
const $ = id => document.getElementById(id);
const config = window.SWIFT_CONFIG || {};
const hasSupabase = !!(config.SUPABASE_URL && config.SUPABASE_ANON_KEY && window.supabase);
const db = hasSupabase ? window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY) : null;
let authMode="login", selectedRole="passenger", user=null, profile=null, demo=false, map=null, pickupMarker=null, destinationMarker=null;
let pickupPoint=null, destinationPoint=null, choosing=null, online=false, routeKm=null;
const KITUI=[-1.3667,38.0106];
const money=n=>"KSh "+Math.round(n).toLocaleString("en-KE");
// KSh 50 covers the first 2.3 km; each additional started kilometre costs KSh 27.
const calculateFareKsh=km=>50+(Math.ceil(Math.max(0,km-2.3))*27);
const escapeHtml=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const localKey="swift_demo_rides_v1";
const getLocal=()=>JSON.parse(localStorage.getItem(localKey)||"[]");
const saveLocal=r=>localStorage.setItem(localKey,JSON.stringify(r));
function msg(id,text,error=false){$(id).textContent=text;$(id).classList.toggle("error",error)}
function showAuth(){ $("authView").classList.remove("hidden");$("appView").classList.add("hidden");$("logoutBtn").classList.add("hidden"); }
function showApp(){ $("authView").classList.add("hidden");$("appView").classList.remove("hidden");$("logoutBtn").classList.remove("hidden"); }
function setAuthMode(mode){
 authMode=mode;document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.auth===mode));
 $("nameLabel").classList.toggle("hidden",mode==="login");
 $("authSubmit").textContent=mode==="login"?`Sign in as ${selectedRole[0].toUpperCase()+selectedRole.slice(1)}`:"Create account";
 $("password").autocomplete=mode==="login"?"current-password":"new-password";
 document.querySelectorAll("[data-portal]").forEach(b=>b.disabled=mode==="signup"&&b.dataset.portal==="admin");
 $("demoBtn").textContent=`Preview ${selectedRole[0].toUpperCase()+selectedRole.slice(1)} portal`;
 msg("authMessage","");
}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>setAuthMode(b.dataset.auth)));
document.querySelectorAll("[data-portal]").forEach(b=>b.addEventListener("click",()=>{
 selectedRole=b.dataset.portal;document.querySelectorAll("[data-portal]").forEach(x=>x.classList.toggle("active",x===b));setAuthMode(authMode);
}));
$("authForm").addEventListener("submit",async e=>{
 e.preventDefault(); const email=$("email").value.trim(),password=$("password").value,fullName=$("fullName").value.trim(),role=selectedRole;
 try{
  if(authMode==="signup"&&role==="admin")throw Error("Admin accounts can only be created by the SWIFT platform owner.");
  if(db){
   if(authMode==="signup"){
    const {data,error}=await db.auth.signUp({email,password,options:{data:{full_name:fullName,role}}});if(error)throw error;
    if(!data.session){msg("authMessage","Account created. Check your email to confirm, then sign in to the selected portal.");return;}
    user=data.user;profile={full_name:fullName,role};
   }else{
    const {data,error}=await db.auth.signInWithPassword({email,password});if(error)throw error;
    user=data.user;const actualRole=data.user.app_metadata?.role||data.user.user_metadata?.role||"passenger";
    if(actualRole!==role)throw Error(`This account is not registered for the ${role} portal. Choose the correct portal or contact SWIFT support.`);
    if(role==="admin"&&data.user.app_metadata?.role!=="admin")throw Error("Admin access has not been securely assigned to this account.");
    profile={full_name:data.user.user_metadata?.full_name||email,role};
   }
  }else{
   if(authMode==="signup"&&!fullName)throw Error("Please enter your name.");
   user={id:"demo-"+role+"-"+email,email};profile={full_name:fullName||email.split("@")[0],role};demo=true;
  }
  await enterApp();
 }catch(err){msg("authMessage",err.message||"Could not sign in.",true);}
});
$("demoBtn").addEventListener("click",()=>{demo=true;user={id:"demo-"+selectedRole,email:`${selectedRole}@swift.local`};profile={full_name:`Demo ${selectedRole}`,role:selectedRole};enterApp();});
$("logoutBtn").addEventListener("click",async()=>{if(db&&!demo)await db.auth.signOut();user=null;profile=null;demo=false;showAuth();setAuthMode("login");});
async function enterApp(){
 showApp();const role=profile?.role||"passenger";$("welcomeTitle").textContent="Hello, "+(profile?.full_name||"there")+"."; $("welcomeSubtitle").textContent=role==="driver"?"Ready to earn with SWIFT?":role==="admin"?"Here's your ride activity.":"Where would you like to go?";$("roleChip").textContent=role.toUpperCase();
 ["passengerView","driverView","adminView"].forEach(id=>$(id).classList.add("hidden"));
 $(role==="driver"?"driverView":role==="admin"?"adminView":"passengerView").classList.remove("hidden");
 if(role==="passenger")initMap();
 await refreshRides();
}
function initMap(){
 if(map){setTimeout(()=>map.invalidateSize(),100);return;}
 map=L.map("map").setView(KITUI,14);
 L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
 map.on("click",e=>{if(!choosing)return;setPoint(choosing,[e.latlng.lat,e.latlng.lng],choosing==="pickup"?"Pickup":"Destination");choosing=null;});
 setTimeout(()=>map.invalidateSize(),200);
}
function setPoint(type,coords,label){
 if(type==="pickup"){pickupPoint=coords;if(pickupMarker)map.removeLayer(pickupMarker);pickupMarker=L.marker(coords).addTo(map).bindPopup(label).openPopup();$("pickup").value=label;}
 else{destinationPoint=coords;if(destinationMarker)map.removeLayer(destinationMarker);destinationMarker=L.marker(coords).addTo(map).bindPopup(label).openPopup();$("destination").value=label;}
 if(pickupPoint&&destinationPoint){map.fitBounds([pickupPoint,destinationPoint],{padding:[35,35]});calculateFare();}
}
$("pickPickupBtn").onclick=()=>{choosing="pickup";msg("bookingMessage","Tap the map to set your pickup point.");};
$("pickDestinationBtn").onclick=()=>{choosing="destination";msg("bookingMessage","Tap the map to set your destination.");};
$("locateBtn").onclick=()=>{
 if(!navigator.geolocation){msg("bookingMessage","Location is not supported by this browser.",true);return;}
 msg("bookingMessage","Finding your location…");
 navigator.geolocation.getCurrentPosition(pos=>{const c=[pos.coords.latitude,pos.coords.longitude];setPoint("pickup",c,"My current location");map.setView(c,16);msg("bookingMessage","Pickup location set.");},err=>msg("bookingMessage","Could not get location. Check browser location permission.",true),{enableHighAccuracy:true,timeout:12000});
};
function haversine(a,b){const rad=x=>x*Math.PI/180,R=6371,dLat=rad(b[0]-a[0]),dLon=rad(b[1]-a[1]),x=Math.sin(dLat/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dLon/2)**2;return 2*R*Math.asin(Math.sqrt(x));}
function calculateFare(){routeKm=haversine(pickupPoint,destinationPoint);const estimated=calculateFareKsh(routeKm);$("distance").textContent=routeKm.toFixed(1)+" km (straight-line)";$("fare").textContent=money(estimated);$("requestRideBtn").disabled=false;}
$("requestRideBtn").onclick=async()=>{
 if(!pickupPoint||!destinationPoint)return;
 const ride={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),passenger_id:user.id,passenger_name:profile.full_name,pickup:$("pickup").value,destination:$("destination").value,pickup_lat:pickupPoint[0],pickup_lng:pickupPoint[1],destination_lat:destinationPoint[0],destination_lng:destinationPoint[1],distance_km:Number(routeKm.toFixed(2)),fare_ksh:calculateFareKsh(routeKm),payment_method:$("payment").value,status:"requested",created_at:new Date().toISOString()};
 if(ride.payment_method==="mpesa"){msg("bookingMessage","M-Pesa is not connected yet. Choose cash for this prototype.",true);return;}
 try{if(db&&!demo){const {error}=await db.from("rides").insert(ride);if(error)throw error;}else{const rides=getLocal();rides.unshift(ride);saveLocal(rides);}msg("bookingMessage","Ride request created! This is a prototype request, not yet sent to a real driver.");await refreshRides();}catch(e){msg("bookingMessage",e.message,true);}
};
async function allRides(){
 if(db&&!demo){const {data,error}=await db.from("rides").select("*").order("created_at",{ascending:false});if(error)throw error;return data||[];}
 return getLocal();
}
async function updateRide(id,updates){
 if(db&&!demo){const {error}=await db.from("rides").update(updates).eq("id",id);if(error)throw error;}else{saveLocal(getLocal().map(r=>r.id===id?{...r,...updates}:r));}
 await refreshRides();
}
function rideCard(r,actions=""){
 return `<article class="ride-card"><strong>${escapeHtml(r.pickup)} → ${escapeHtml(r.destination)}</strong><p>${money(r.fare_ksh)} • ${Number(r.distance_km).toFixed(1)} km • ${escapeHtml(r.payment_method)} • ${escapeHtml(r.status)}</p><p>Passenger: ${escapeHtml(r.passenger_name||"Passenger")}</p>${actions}</article>`;
}
async function refreshRides(){
 try{
 const rides=await allRides(),role=profile?.role;
 if(role==="passenger"){$("passengerRides").innerHTML=rides.filter(r=>r.passenger_id===user.id).map(r=>rideCard(r)).join("")||'<p class="muted small">No rides yet. Book your first SWIFT ride.</p>';}
 if(role==="driver"){
 const available=rides.filter(r=>r.status==="requested");
 $("driverRides").innerHTML=available.map(r=>rideCard(r,`<div class="ride-actions"><button class="primary" data-accept="${escapeHtml(r.id)}">Accept ride</button></div>`)).join("")||'<p class="muted small">No open requests right now.</p>';
 const mine=rides.filter(r=>r.driver_id===user.id);
 $("driverTrips").innerHTML=mine.map(r=>rideCard(r,`<div class="ride-actions">${r.status==="accepted"?`<button class="secondary" data-complete="${escapeHtml(r.id)}">Mark completed</button>`:""}</div>`)).join("")||'<p class="muted small">No trips yet.</p>';
 }
 if(role==="admin"){
 $("totalRides").textContent=rides.length;$("pendingRides").textContent=rides.filter(r=>r.status==="requested").length;$("completedRides").textContent=rides.filter(r=>r.status==="completed").length;
 $("adminRides").innerHTML=rides.map(r=>rideCard(r)).join("")||'<p class="muted small">No rides yet.</p>';
 }
 document.querySelectorAll("[data-accept]").forEach(b=>b.onclick=()=>updateRide(b.dataset.accept,{driver_id:user.id,status:"accepted"}).catch(e=>msg("driverMessage",e.message,true)));
 document.querySelectorAll("[data-complete]").forEach(b=>b.onclick=()=>updateRide(b.dataset.complete,{status:"completed"}).catch(e=>msg("driverMessage",e.message,true)));
 }catch(e){console.error(e);}
}
$("availabilityBtn").onclick=()=>{online=!online;$("availabilityBtn").textContent=online?"Go offline":"Go online";$("availabilityBtn").classList.toggle("primary",online);msg("driverMessage",online?"You are online in this demo.":"You are offline.");};
$("year").textContent=new Date().getFullYear();
setAuthMode("login");
if(db){db.auth.getSession().then(async({data})=>{if(data.session){user=data.session.user;profile={full_name:user.user_metadata?.full_name||user.email,role:user.app_metadata?.role||user.user_metadata?.role||"passenger"};await enterApp();}});}
})();