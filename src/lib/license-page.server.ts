import licenseHeading from "../assets/license-heading.png.asset.json";
import telegramIcon from "../assets/license-telegram.png.asset.json";

export function renderLicenseBlockPage(host: string): string {
  const safeHost = host.replace(/[<>&"']/g, "");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Domain License Required | License Support</title>
<meta name="description" content="This domain requires an active software license. Contact the license owner through Telegram." />
<meta property="og:title" content="Domain License Required | License Support" />
<meta property="og:description" content="Contact the license owner to activate this domain." />
<meta property="og:type" content="website" />
<meta name="twitter:card" content="summary" />
<meta name="robots" content="noindex, nofollow" />
<style>
  :root{--license-bg:#02050c;--license-panel:#080e1c;--license-text:#f4f7ff;--license-muted:#bbc9df;--license-gold:#ffe348;--license-cyan:#00d9ff;--license-blue:#006dff;--license-red:#ff253b;--license-edge:#31476b;--license-glow:0 0 18px #00d9ff55;--license-alert:0 0 16px #ff253b66}
  *{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;background:var(--license-bg);color:var(--license-text);font-family:Arial,sans-serif;padding:24px 12px;letter-spacing:0}
  main{width:100%;max-width:660px;text-align:center} .heading{display:block;width:100%;height:auto}h1{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  .notice{position:relative;margin:0 5px;border:2px solid var(--license-cyan);border-bottom-color:var(--license-red);border-radius:8px;padding:22px 14px;background:var(--license-panel);box-shadow:var(--license-glow),inset 0 0 20px var(--license-bg)}
  p{margin:0;font-size:18px;line-height:1.55}strong{color:var(--license-gold)}.domain{display:block;margin:14px auto 8px;padding:9px 14px;width:fit-content;max-width:100%;border:2px solid var(--license-red);border-radius:28px;color:var(--license-gold);box-shadow:var(--license-alert);font:700 19px/1.4 Arial,sans-serif;overflow-wrap:anywhere}
  .divider{margin:18px 0 14px;height:1px;background:var(--license-red);box-shadow:var(--license-alert)}.contact{font-size:17px}
  .activation{margin-top:18px;display:grid;gap:12px;text-align:left}.activation label{color:var(--license-gold);font-weight:700}.activation input,.activation button{width:100%;min-height:48px;border:2px solid var(--license-cyan);border-radius:8px;padding:12px;font:16px Arial,sans-serif}.activation input{background:var(--license-bg);color:var(--license-text)}.activation button{background:var(--license-blue);color:var(--license-text);font-weight:700;cursor:pointer}.activation button:disabled{opacity:.6;cursor:wait}.activation :focus-visible{outline:3px solid var(--license-gold);outline-offset:3px}.activation p{font-size:14px;color:var(--license-muted)}
  .telegram{margin:20px auto 0;max-width:540px;display:flex;align-items:center;justify-content:center;gap:14px;padding:10px 16px;text-decoration:none;color:var(--license-text);border:2px solid var(--license-cyan);border-radius:8px;background:var(--license-panel);box-shadow:var(--license-glow),inset 0 0 18px var(--license-blue)}
  .telegram img{width:88px;height:92px;object-fit:contain}.telegram-copy{text-align:left;border-left:2px solid var(--license-muted);padding-left:18px}.telegram-copy span{display:block;font-size:20px;font-weight:700;font-style:italic}.telegram-copy strong{display:block;color:var(--license-cyan);font-size:34px;font-style:italic;line-height:1.1}.telegram-copy small{display:block;margin-top:7px;font-size:14px;color:var(--license-muted)}.arrow{font-size:30px}
  .channel{display:inline-flex;align-items:center;gap:8px;margin-top:18px;padding:10px 14px;color:var(--license-cyan);text-underline-offset:4px;font-size:15px}.channel span{color:var(--license-muted)}a:focus-visible{outline:3px solid var(--license-gold);outline-offset:5px}a:hover{filter:brightness(1.15)}
  @media(max-width:420px){body{padding:20px 10px}p{font-size:16px}.notice{padding:18px 12px}.domain{font-size:16px}.contact{font-size:15px}.telegram{gap:8px;padding:8px 10px}.telegram img{width:68px;height:76px}.telegram-copy{padding-left:12px}.telegram-copy span{font-size:17px}.telegram-copy strong{font-size:28px}.arrow{font-size:24px}}
</style>
</head>
<body>
  <main>
    <h1>Unlicensed Domain</h1>
    <img class="heading" src="${licenseHeading.url}" alt="Gold security shield and Unlicensed Domain warning" width="768" height="349" fetchpriority="high" />
    <section class="notice" aria-label="Domain license status">
      <p>⚠️ This software is licensed to <strong>specific domains</strong> only.</p>
      <code class="domain">${safeHost}</code>
      <p>is not covered by the license.</p>
      <div class="divider"></div>
      <p class="contact">Contact the license owner to activate this domain.</p>
      <form class="activation" id="license-activation">
        <label for="license-key">License Key</label>
        <input id="license-key" name="licenseKey" type="password" autocomplete="off" required maxlength="256" placeholder="Enter your license key" />
        <button type="submit">Activate Site</button>
        <p id="activation-message" role="status" aria-live="polite">Your key is verified securely with the License Hub for this domain.</p>
      </form>
    </section>
    <a class="telegram" data-contact="aHR0cHM6Ly90Lm1lL2RlbW9zZWxsXzc4Ng==" href="#" target="_blank" rel="noopener noreferrer" aria-label="Buy license via Telegram: demosell_786">
      <img src="${telegramIcon.url}" alt="" width="88" height="92" />
      <div class="telegram-copy"><span>Buy License via</span><strong>Telegram</strong><small>@demosell_786</small></div><span class="arrow" aria-hidden="true">➜</span>
    </a>
    <a class="channel" data-contact="aHR0cHM6Ly90Lm1lL2RldmxvcGVyQXJ5YW4=" href="#" target="_blank" rel="noopener noreferrer"><span>Telegram Channel</span> @devloperAryan ↗</a>
    <noscript><p>Contact @demosell_786 on Telegram.</p></noscript>
  </main>
  <script>document.querySelectorAll('[data-contact]').forEach(function(link){link.href=atob(link.getAttribute('data-contact'));});</script>
  <script>
    document.getElementById('license-activation').addEventListener('submit', async function(event){
      event.preventDefault();
      const form=event.currentTarget, button=form.querySelector('button'), input=document.getElementById('license-key'), message=document.getElementById('activation-message');
      button.disabled=true;message.textContent='Verifying license…';
      try{
        const response=await fetch('/api/license/activate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({licenseKey:input.value.trim()})});
        const result=await response.json();
        input.value='';message.textContent=result.message || 'Activation failed. Try again.';
        if(response.ok && result.activated===true){window.location.reload();return;}
      }catch{input.value='';message.textContent='Could not reach the website. Please try again.';}
      button.disabled=false;
    });
  </script>
</body>
</html>`;
}
