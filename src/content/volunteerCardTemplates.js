const blueNodeFrontHtml = `<style>
  html,body{width:100%;height:100%;margin:0;overflow:hidden;font-family:Arial,Helvetica,sans-serif}
  .card{height:100%;display:grid;grid-template-rows:12% 48% 22% 18%;overflow:hidden;background:linear-gradient(145deg,var(--primary,#1652bd),#092d75);color:#fff}
  .brand{display:flex;align-items:center;gap:8px;padding:0 7%;min-width:0}
  .brand img{width:30px;height:30px;object-fit:contain;border-radius:50%;background:#fff;padding:2px}
  .brand-copy{min-width:0;font-size:10px;font-weight:800;letter-spacing:.04em;line-height:1.15}
  .brand-copy small{display:block;margin-top:3px;color:#c9ddff;font-size:6px;letter-spacing:.14em}
  .active{margin-left:auto;padding:4px 6px;border-radius:20px;background:#e7f7ee;color:#177548;font-size:6px;font-weight:800;white-space:nowrap}
  .photo-wrap{display:grid;place-items:center;padding:2% 9% 0}
  .photo-wrap img{width:100%;height:100%;min-height:0;object-fit:cover;border:3px solid #fff;border-radius:13px;background:#e9f1ff}
  .identity{display:grid;align-content:center;justify-items:center;min-width:0;padding:2% 7%;text-align:center}
  .identity h1{max-width:100%;margin:0;color:#fff;font-size:clamp(17px,8vw,26px);font-weight:900;line-height:1.02;text-transform:uppercase;overflow-wrap:anywhere}
  .identity i{width:58%;height:3px;margin:7px 0 6px;border-radius:9px;background:var(--accent,#ef7628)}
  .identity p{max-width:100%;margin:0;color:#dbe8ff;font-size:clamp(9px,3.8vw,13px);font-weight:700;letter-spacing:.12em;line-height:1.15;text-transform:uppercase;overflow-wrap:anywhere}
  .id-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5% 8%;background:#f4f8ff;color:var(--primary,#092d75)}
  .id-copy{display:grid;gap:4px;min-width:0}.id-copy small{font-size:7px;font-weight:800;letter-spacing:.12em}.id-copy strong{font-size:clamp(10px,4vw,14px);overflow-wrap:anywhere}
  .qr{width:39px;height:39px;padding:3px;border:1px solid var(--accent,#ef7628);border-radius:5px;background:#fff;object-fit:contain}
</style>
<main class="card" style="--primary:{{primaryColor}};--accent:{{accentColor}}">
  <header class="brand"><img src="/assets/images/logo.PNG" alt=""><span class="brand-copy">BLUE NODE FOUNDATION<small>VOLUNTEER IDENTITY</small></span><span class="active">ACTIVE</span></header>
  <div class="photo-wrap"><img src="{{photoUrl}}" alt="{{name}}"></div>
  <section class="identity"><h1>{{name}}</h1><i></i><p>{{position}}</p></section>
  <footer class="id-row"><span class="id-copy"><small>VOLUNTEER ID</small><strong>{{volunteerId}}</strong></span><img class="qr" src="{{qrCodeUrl}}" alt="QR code to volunteer profile"></footer>
</main>`;

const blueNodeBackHtml = `<style>
  html,body{width:100%;height:100%;margin:0;overflow:hidden;font-family:Arial,Helvetica,sans-serif}
  .card{position:relative;height:100%;display:grid;grid-template-rows:14% 12% 32% 28% 14%;overflow:hidden;background:#f5f8ff;color:#092d75}
  .top{display:flex;align-items:center;justify-content:center;gap:8px;padding:4%;background:var(--primary,#092d75);color:white}
  .top img{width:34px;height:34px;object-fit:contain;border-radius:50%;background:white;padding:2px}
  .brand{font-size:10px;font-weight:900;letter-spacing:.04em}.brand small{display:block;margin-top:3px;color:#d4e6ff;font-size:6px;letter-spacing:.12em}
  .tagline{align-self:center;margin:0;padding:2% 9%;color:#45618d;font-size:8px;font-weight:700;line-height:1.35;text-align:center}
  .qr-wrap{display:grid;align-content:center;justify-items:center;gap:5px}.qr{width:75px;height:75px;padding:5px;border:2px solid var(--primary,#092d75);border-radius:9px;background:#fff;object-fit:contain}.qr-label{font-size:7px;font-weight:900;letter-spacing:.13em}
  .return{display:grid;align-content:center;justify-items:center;gap:4px;margin:0 7%;padding:4%;border-radius:9px;background:white;text-align:center}.return small{font-size:7px;font-weight:800;letter-spacing:.1em}.return strong{font-size:12px}.return a,.return span{color:#45618d;font-size:8px;overflow-wrap:anywhere}.return .signature-wrap{display:grid;justify-items:center;gap:2px}.return .signature-image{max-width:88px;height:18px;object-fit:contain}.return .signature-image[src=""]{display:none}.return .signature{color:var(--primary,#092d75);font-family:cursive;font-size:10px;font-style:italic;font-weight:700}
  .notice{align-self:center;margin:0;padding:3% 9%;color:#506482;font-size:7px;line-height:1.35;text-align:center}
  .stripe{position:absolute;right:0;bottom:0;left:0;height:5px;background:var(--accent,#ef7628)}
</style>
<main class="card" style="--primary:{{primaryColor}};--accent:{{accentColor}}">
  <header class="top"><img src="/assets/images/logo.PNG" alt=""><span class="brand">BLUE NODE FOUNDATION<small>EMPOWERING PEOPLE, CREATING IMPACT</small></span></header>
  <p class="tagline">{{tagline}}</p>
  <div class="qr-wrap"><img class="qr" src="{{qrCodeUrl}}" alt="QR code to verify this volunteer profile"><span class="qr-label">SCAN TO VERIFY PROFILE</span></div>
  <section class="return"><small>IF FOUND, PLEASE RETURN TO</small><strong>BLUE NODE FOUNDATION</strong><a href="mailto:{{contactEmail}}">{{contactEmail}}</a><span>bluenodefoundation.org</span><span class="signature-wrap"><img class="signature-image" src="{{founderSignatureUrl}}" alt="Founder signature"><span class="signature">{{founderName}} · {{founderTitle}}</span></span></section>
  <p class="notice">This card remains the property of Blue Node Foundation. It is valid only while this volunteer profile is active and is not a government-issued identity document. Return it when the volunteer role ends.</p>
  <i class="stripe"></i>
</main>`;

export const defaultVolunteerCardTemplates = [
  {
    id: "classic",
    name: "Blue Node Classic",
    primaryColor: "#1652bd",
    accentColor: "#ef7628",
    tagline: "Empowering people, strengthening communities and creating lasting impact.",
    founderName: "Ayorinde Jolaosho",
    founderTitle: "Founder",
    contactEmail: "bluenodefoundation@gmail.com",
    founderSignatureUrl: "",
    frontHtml: blueNodeFrontHtml,
    backHtml: blueNodeBackHtml
  },
  {
    id: "modern",
    name: "Blue Node Modern",
    primaryColor: "#092d75",
    accentColor: "#ef7628",
    tagline: "Empowering people, strengthening communities and creating lasting impact.",
    founderName: "Ayorinde Jolaosho",
    founderTitle: "Founder",
    contactEmail: "bluenodefoundation@gmail.com",
    founderSignatureUrl: "",
    frontHtml: blueNodeFrontHtml,
    backHtml: blueNodeBackHtml
  }
];
