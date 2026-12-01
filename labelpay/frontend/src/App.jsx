import React, { useEffect, useMemo, useState } from "react";
import { useWizardConnect, WizardConnectQRDialog } from "@wizardconnect/react";
import { publicKeyToP2pkhCashAddress } from "@bitauth/libauth";
import { ElectrumNetworkProvider } from "cashscript";
import { buildCovenant } from "./covenant.js";
import { fundCovenant } from "./fundCovenant.js";
import { scoreSubmission, GOLD_STANDARD } from "./oracle.js";

const C = {
  bg: "#050505",
  panel: "#0D0D0E",
  panel2: "#131314",
  silver: "#F4F4F4",
  muted2: "#7A7A82",
  white: "#F5F5F7",
  muted: "#8E8E96",
  green: "#FFFFFF",
  border: "rgba(255,255,255,.08)"
};

const css = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap');
*{box-sizing:border-box}
body{margin:0;background:${C.bg};color:${C.white};font-family:Inter,Arial,sans-serif}
button,input,textarea,select{font:inherit}
button{cursor:pointer}
.lp{min-height:100vh;background:${C.bg};color:${C.white};position:relative}
.lp::before{content:"";position:fixed;inset:0;pointer-events:none;z-index:0;opacity:.04;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
.nav{height:80px;border-bottom:1px solid ${C.border};display:flex;align-items:center;justify-content:space-between;padding:0 6%;position:sticky;top:0;background:rgba(5,5,5,.85);backdrop-filter:blur(18px);z-index:10}
.brand{display:flex;align-items:center;gap:10px;font-family:'Space Grotesk',sans-serif;font-size:20px;font-weight:700;letter-spacing:-.3px}
.brandmark{color:${C.white};font-size:18px;display:grid;place-items:center}
.brand span:last-child{color:${C.white}}
.navlinks{display:flex;gap:4px;align-items:center;background:rgba(255,255,255,.03);border:1px solid ${C.border};border-radius:999px;padding:5px}
.navlinks button{background:none;border:0;color:${C.muted2};font-size:13px;letter-spacing:.1px;padding:9px 16px;border-radius:999px;display:flex;align-items:center;gap:7px}
.navlinks button:hover{color:${C.white}}
.navlinks button.active{color:${C.bg};background:${C.silver}}
.btn{border:0;border-radius:999px;padding:13px 22px;font-weight:600;font-size:13.5px;background:linear-gradient(135deg,#fff,#E7DAB8);color:#14110A;transition:.25s;display:inline-flex;align-items:center;gap:8px}
.btn:hover{transform:translateY(-1px);box-shadow:0 0 30px rgba(231,201,160,.22)}
.btn.secondary{background:transparent;border:1px solid ${C.border};color:${C.white}}
.btn:disabled{opacity:.35;cursor:not-allowed;transform:none;box-shadow:none}
.container{max-width:1180px;margin:auto;padding:80px 28px;position:relative;z-index:1}
.hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:26px;padding-bottom:20px}
.eyebrow{font-size:11px;letter-spacing:2.5px;color:${C.muted2};font-weight:600;text-transform:uppercase;display:flex;align-items:center;gap:9px}
.dot{height:6px;width:6px;border-radius:50%;background:${C.green};display:inline-block;box-shadow:0 0 8px ${C.green}}
h1{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:clamp(46px,7vw,92px);line-height:1.02;letter-spacing:-2px;margin:10px 0}
.gradient{background:linear-gradient(100deg,#fff 10%,#E7D6A6 55%,#B99A5E);-webkit-background-clip:text;background-clip:text;color:transparent}
.hero p,.sub{color:${C.muted};line-height:1.8;font-size:15.5px;max-width:520px;font-weight:400;margin-left:auto;margin-right:auto}
.actions{display:flex;gap:14px;margin-top:6px;flex-wrap:wrap;justify-content:center}
.visual{width:100%;min-height:380px;display:flex;align-items:center;justify-content:center;position:relative;margin-top:30px}
.visual.inline{min-height:260px;margin-top:0}
.moonwrap{position:relative;width:320px;height:320px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 30px 60px rgba(0,0,0,.6))}
.moonwrap.sm{width:200px;height:200px}
.crescent{position:absolute;width:88%;height:88%;border-radius:50%;background:radial-gradient(circle at 30% 30%,#fafaf8,#d4d4d8 32%,#7a7a82 58%,#2a2a2e 80%,#0a0a0b 96%);box-shadow:inset -22px -14px 40px rgba(0,0,0,.6),0 0 90px rgba(255,255,255,.07)}
.crescent::after{content:"";position:absolute;inset:0;border-radius:50%;background:${C.bg};transform:translate(30%,-16%) scale(1.06)}
.bmark{position:absolute;color:${C.white};z-index:2;filter:drop-shadow(0 4px 14px rgba(0,0,0,.5))}
.floatcard{position:absolute;background:${C.panel2};border:1px solid ${C.border};padding:13px 16px;border-radius:12px;font-size:12px;box-shadow:0 12px 35px #0008;color:${C.muted}}
.fc1{top:10px;left:0}.fc2{bottom:10px;right:0}
.sectiontitle{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:38px;letter-spacing:-1px;margin-bottom:10px}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:17px;margin-top:30px}
.card{background:${C.panel};border:1px solid ${C.border};border-radius:16px;padding:26px;position:relative}
.card h3{font-size:17px;margin:14px 0 8px;font-weight:700;font-family:'Space Grotesk',sans-serif}
.card p{font-size:13px;line-height:1.7;color:${C.muted};margin:0 0 16px}
.card .stepnumtag{font-size:11px;color:${C.muted2};letter-spacing:1px}
.card .cardicon{position:absolute;top:22px;right:22px;width:34px;height:34px;border-radius:999px;border:1px solid ${C.border};display:grid;place-items:center;color:${C.silver};font-size:15px}
.steplink{font-size:11.5px;color:${C.muted2};letter-spacing:.5px;text-transform:uppercase;display:inline-flex;align-items:center;gap:6px}
.explorelink{display:block;text-align:center;margin:46px 0 0;font-size:12px;letter-spacing:2px;color:${C.muted2};text-transform:uppercase;text-decoration:none}
.explorelink:hover{color:${C.white}}
.ctapanel{margin-top:90px;background:linear-gradient(160deg,${C.panel},${C.bg});border:1px solid ${C.border};border-radius:28px;padding:70px 60px;display:grid;grid-template-columns:1.1fr .9fr;gap:40px;align-items:center}
.ctapanel h2{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:clamp(28px,3.6vw,42px);letter-spacing:-1px;line-height:1.1;margin:14px 0 18px}
.iconbox{width:42px;height:42px;border-radius:11px;background:rgba(255,255,255,.05);color:${C.silver};display:grid;place-items:center;font-size:19px;border:1px solid ${C.border}}
.magentaIcon{background:rgba(255,255,255,.05);color:${C.silver}}
.footer{border-top:1px solid ${C.border};padding:27px 6%;display:flex;justify-content:space-between;color:${C.muted2};font-size:12px;position:relative;z-index:1}
.pagehead{margin-bottom:34px}
.pagehead h1{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:44px;letter-spacing:-1px;margin:14px 0}
.layout{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.formgroup{margin:18px 0}
label{display:block;font-size:12px;color:${C.muted2};margin-bottom:9px;letter-spacing:.2px}
.field{width:100%;padding:14px;background:#0A0A0B;border:1px solid ${C.border};border-radius:10px;color:${C.white};outline:none}
.field:focus{border-color:${C.silver}}
textarea.field{min-height:120px;resize:vertical}
.fieldrow{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.full{width:100%}
.pill{display:inline-flex;align-items:center;gap:7px;border:1px solid ${C.border};border-radius:30px;padding:7px 12px;font-size:11px;color:${C.muted}}
.status{color:${C.green}}
.steps{display:flex;flex-direction:column;gap:20px;margin-top:25px}
.step{display:flex;gap:15px;align-items:flex-start}
.stepnum{width:30px;height:30px;border-radius:50%;border:1px solid ${C.border};display:grid;place-items:center;color:${C.muted};flex-shrink:0;font-size:13px}
.step.done .stepnum{background:${C.silver};color:#0A0A0B;border-color:${C.silver}}
.step h3{font-size:14px;margin:3px 0 5px;font-weight:600}
.step p{font-size:12px;color:${C.muted};margin:0;line-height:1.6}
.hash{font-size:11px;overflow-wrap:anywhere;color:${C.silver};background:#0A0A0B;padding:13px;border-radius:8px;font-family:'SF Mono',Menlo,monospace}
.empty{text-align:center;padding:45px 15px;color:${C.muted}}
.emptyIcon{font-size:42px;color:${C.silver};margin-bottom:15px;font-weight:300}
.upload{border:1px dashed #38383c;border-radius:12px;padding:35px;text-align:center;cursor:pointer}
.upload:hover{border-color:${C.silver}}
.notice{padding:14px;border:1px solid ${C.border};background:rgba(255,255,255,.03);border-radius:10px;color:${C.muted};font-size:12px;line-height:1.7;margin:18px 0}
/* LabelPay monochrome visual refresh */

/* Use the user's exact uploaded Bitcoin photograph in the hero */

/* Full-width monochrome wallpaper hero — landscape editorial layout */

/* Final hero layout correction: true viewport width, safe gutters, legible wallpaper */
.home-container{width:100%;max-width:none;margin:0;padding:0 0 34px;overflow:hidden;box-sizing:border-box}
.hero.hero-grid{
  position:relative;left:50%;transform:translateX(-50%);
  width:100vw;max-width:100vw;min-height:min(74vh,780px);
  margin:0;padding:clamp(76px,9vh,118px) clamp(28px,8vw,156px);
  box-sizing:border-box;display:grid;grid-template-columns:minmax(0,720px);
  align-items:center;justify-content:start;gap:0;text-align:left;overflow:hidden;
}
.hero.hero-grid:before{
  background-size:cover;background-position:center center;
  filter:grayscale(1) brightness(.92) contrast(1.12);
  transform:none;
}
.hero.hero-grid:after{
  background:linear-gradient(90deg,rgba(0,0,0,.78) 0%,rgba(0,0,0,.61) 34%,rgba(0,0,0,.24) 66%,rgba(0,0,0,.08) 100%),
             linear-gradient(0deg,rgba(0,0,0,.34),transparent 28%,transparent 76%,rgba(0,0,0,.2));
}
.hero-copy{width:100%;max-width:680px;min-width:0}
.hero.hero-grid h1{max-width:720px;font-size:clamp(52px,6vw,92px);line-height:.98;letter-spacing:-.055em}
.hero.hero-grid p{max-width:520px;color:#e4e4e4}
@media(max-width:900px){
 .hero.hero-grid{width:100vw;max-width:100vw;min-height:680px;padding:76px 7vw;grid-template-columns:minmax(0,1fr)}
 .hero.hero-grid:before{background-position:58% center}
 .hero.hero-grid:after{background:linear-gradient(90deg,rgba(0,0,0,.82),rgba(0,0,0,.38)),linear-gradient(0deg,rgba(0,0,0,.34),transparent)}
}
@media(max-width:760px){
 .hero.hero-grid{min-height:650px;padding:64px 24px}
 .hero.hero-grid h1{font-size:clamp(46px,11vw,66px);letter-spacing:-.055em}
}

.home-container{width:100%;max-width:none;padding:0 0 34px;margin:0}
.hero.hero-grid{
  position:relative;isolation:isolate;width:100vw;max-width:none;min-height:min(76vh,790px);
  margin-left:calc(50% - 50vw);padding:clamp(72px,9vw,132px) 7vw;
  display:grid;grid-template-columns:minmax(360px,.82fr) minmax(0,1.18fr);
  align-items:center;gap:3%;text-align:left;overflow:hidden;background:#050505
}
.hero.hero-grid:before{
  content:"";position:absolute;inset:0;z-index:-2;
  background-image:url("https://d2ol7oe51mr4n9.cloudfront.net/user_3LJPUcCOjD94v6FKpSxo6oamdJj/d24761ce-dc15-48d4-93f8-144f10683abd.jpg");
  background-size:cover;background-position:center 52%;background-repeat:no-repeat;
  filter:grayscale(1) brightness(.78) contrast(1.14);transform:scale(1.015)
}
.hero.hero-grid:after{
  content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;
  background:linear-gradient(90deg,rgba(0,0,0,.88) 0%,rgba(0,0,0,.76) 28%,rgba(0,0,0,.42) 52%,rgba(0,0,0,.08) 100%),
             linear-gradient(0deg,rgba(0,0,0,.38),transparent 30%,transparent 75%,rgba(0,0,0,.24))
}
.hero-copy{max-width:650px;position:relative;z-index:1}
.hero-eyebrow{background:rgba(8,8,8,.68);border-color:rgba(255,255,255,.24);backdrop-filter:blur(12px);font-family:Inter,sans-serif;font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase}
.hero.hero-grid h1{font-family:'Space Grotesk',Inter,sans-serif;font-size:clamp(54px,6.2vw,94px);font-weight:700;line-height:.94;letter-spacing:-.065em;text-wrap:balance;margin:22px 0 26px;text-shadow:0 2px 28px rgba(0,0,0,.55)}
.hero.hero-grid p{font-family:Inter,sans-serif;font-size:clamp(15px,1.2vw,18px);line-height:1.75;max-width:510px;color:#dedede;text-shadow:0 2px 16px #000}
.hero.hero-grid .actions{justify-content:flex-start;margin-top:34px}
.hero.hero-grid .btn{font-family:Inter,sans-serif;font-weight:650;letter-spacing:-.02em}
.feature-strip{max-width:1320px;margin:0 auto;padding:32px 28px 16px}
@media(min-width:1500px){.hero.hero-grid{min-height: min(78vh,860px);padding-left:max(7vw,calc((100vw - 1500px)/2));padding-right:max(7vw,calc((100vw - 1500px)/2))}}
@media(max-width:900px){
 .hero.hero-grid{grid-template-columns:minmax(0,1fr);min-height:690px;padding:80px 7vw}
 .hero.hero-grid:before{background-position:56% center}
 .hero.hero-grid:after{background:linear-gradient(90deg,rgba(0,0,0,.82),rgba(0,0,0,.42)),linear-gradient(0deg,rgba(0,0,0,.3),transparent)}
 .hero-copy{max-width:620px}
}
@media(max-width:760px){
 .hero.hero-grid{min-height:680px;padding:76px 22px 66px}
 .hero.hero-grid:before{background-position:54% center}
 .hero.hero-grid h1{font-size:clamp(48px,12vw,68px);letter-spacing:-.06em}
 .hero.hero-grid p{font-size:15px}
 .hero.hero-grid .actions{flex-wrap:wrap;gap:12px}
 .feature-strip{padding:18px 22px 8px}
}

.hero-coin-scene{height:auto;aspect-ratio:734 / 416;min-height:0;background:#000;overflow:hidden;box-shadow:none}
.hero-reference-image{display:block;width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.08);border:0}
@media(max-width:900px){.hero-coin-scene{height:auto;aspect-ratio:734 / 416}}
@media(max-width:760px){.hero-coin-scene{height:auto;aspect-ratio:734 / 416;margin-bottom:22px}}

.home-container{padding-top:62px}
.hero.hero-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;text-align:left;gap:3%;padding:24px 0 58px;min-height:570px}
.hero-copy{position:relative;z-index:2}.hero-eyebrow{display:inline-flex;align-items:center;gap:10px;letter-spacing:0;font-size:13px;text-transform:none;color:#fff;background:#171717;border:1px solid #292929;border-radius:999px;padding:10px 15px;margin-bottom:12px}
.hero.hero-grid h1{font-size:clamp(48px,5.5vw,84px);line-height:.99;letter-spacing:-3.5px;margin:12px 0 24px}
.hero.hero-grid p{font-size:17px;line-height:1.65;max-width:540px;margin:0;color:#aaa}.hero.hero-grid .actions{justify-content:flex-start;margin-top:32px}
.hero-coin-scene{height:500px;min-height:0;margin:0;background:radial-gradient(ellipse at 50% 45%,#1b1b1b 0%,#080808 48%,#000 78%);overflow:hidden}
.hero-coin-scene .moonwrap{width:min(30vw,350px);height:min(30vw,350px)}.hero-coin-scene .crescent{background:radial-gradient(circle at 34% 26%,#f5f5f5 0%,#bcbcbc 10%,#555 30%,#151515 65%,#050505 80%);box-shadow:inset 0 0 0 8px #111,inset 0 0 0 10px #888,0 25px 65px #000}
.hero-coin-scene .crescent:after{inset:8%;transform:none;background:transparent;border:1px solid #999;box-shadow:inset 0 0 0 6px #171717,inset 0 0 0 7px #666}
.feature-strip{display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid #292929;padding:28px 1.5% 8px}.feature{display:flex;align-items:center;gap:18px;padding:0 24px;min-height:76px}.feature+.feature{border-left:1px solid #454545}.feature-icon{width:52px;height:52px;flex:0 0 52px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 35% 25%,#292929,#080808);border:1px solid #292929;color:#fff;font-size:24px}.feature h3{font:600 16px 'Space Grotesk',sans-serif;margin:0 0 7px;color:#fff}.feature p{font-size:13px;color:#999;margin:0;line-height:1.5}
@media(max-width:900px){.hero.hero-grid{grid-template-columns:1fr;gap:18px}.hero-coin-scene{height:360px;order:-1}.hero-coin-scene .moonwrap{width:250px;height:250px}}
@media(max-width:760px){.home-container{padding:40px 18px 28px}.hero.hero-grid{min-height:0;padding:12px 0 32px;gap:0}.hero-coin-scene{height:270px;margin-bottom:22px}.hero-coin-scene .moonwrap{width:210px;height:210px}.hero.hero-grid h1{font-size:clamp(45px,10vw,66px);letter-spacing:-2px}.hero.hero-grid p{font-size:15px}.hero.hero-grid .actions{margin-top:24px}.feature-strip{grid-template-columns:1fr;padding:12px 0}.feature{padding:17px 3px;min-height:0}.feature+.feature{border-left:0;border-top:1px solid #333}}
.nav{height:94px;padding:0 4.5%;background:rgba(0,0,0,.9);border-bottom:1px solid #252525}
.brand{font-size:23px;gap:13px}.navlinks{background:transparent;border:0;border-radius:0;padding:0;gap:34px}
.navlinks button{position:relative;padding:34px 2px;color:#999;border-radius:0}.navlinks button.active{background:transparent;color:#fff}.navlinks button.active:after{content:'';position:absolute;left:0;right:0;bottom:0;height:2px;background:#fff}
.btn{background:#fff;color:#080808;border:1px solid #fff;border-radius:999px;box-shadow:none}.btn:hover{box-shadow:0 8px 28px #ffffff18}.btn.secondary{background:transparent;border:1px solid #777;color:#fff}
.container{max-width:1600px;padding:68px 4.5% 36px}.hero{display:grid;grid-template-columns:1fr 1fr;align-items:center;text-align:left;gap:3%;padding:24px 0 58px;min-height:570px}
.hero h1{font-size:clamp(48px,5.6vw,86px);line-height:.99;letter-spacing:-3.5px;margin:12px 0 26px}.gradient{background:none;color:#fff;-webkit-text-fill-color:#fff}
.hero p{font-size:17px;line-height:1.65;max-width:540px;margin:0;color:#aaa}.actions{justify-content:flex-start;margin-top:34px}
.visual{height:510px;min-height:0;margin:0;background:radial-gradient(ellipse at center,#1b1b1b 0%,#080808 48%,#000 78%);overflow:hidden}
.moonwrap{width:340px;height:340px}.crescent{background:radial-gradient(circle at 34% 26%,#f5f5f5 0%,#bcbcbc 10%,#555 30%,#151515 65%,#050505 80%);box-shadow:inset 0 0 0 8px #111,inset 0 0 0 10px #888,0 25px 65px #000}
.crescent:after{inset:8%;transform:none;background:transparent;border:1px solid #999;box-shadow:inset 0 0 0 6px #171717,inset 0 0 0 7px #666}
.cards{gap:0;border-top:1px solid #292929;padding-top:26px}.card{background:#080808;border-color:#292929;border-radius:14px}.card+.card{border-left:1px solid #454545}
.card .cardicon{background:#171717;color:#fff;border-color:#333}.card p,.sub{color:#999}.footer{padding:25px 4.5%;background:#030303}
.field{background:#050505;border-color:#303030}.field:focus{border-color:#fff}.status{color:#fff}.pill{border-color:#4a4a4a;color:#ddd}.notice{border-color:#292929;background:#101010}
@media(max-width:900px){.hero{grid-template-columns:1fr;gap:20px}.visual{height:360px}.cards{grid-template-columns:1fr}.card+.card{border-left:0;border-top:1px solid #454545}}
@media(max-width:760px){.nav{height:72px;padding:0 18px}.container{padding:42px 18px 28px}.hero{min-height:0;padding:12px 0 36px;gap:0}.visual{height:280px;margin-bottom:24px}.moonwrap{width:220px;height:220px}.hero h1{letter-spacing:-2px}.hero p{font-size:15px}.actions{margin-top:26px}.footer{padding:22px 18px}}
@media(max-width:760px){
.nav{padding:0 18px;height:70px}.navlinks{display:none}
.container{padding:50px 18px}
.moonwrap{width:220px;height:220px}
.cards{grid-template-columns:1fr}
.layout{grid-template-columns:1fr}
.pagehead h1{font-size:34px}
.ctapanel{grid-template-columns:1fr;padding:40px 26px;text-align:center}
.ctapanel .moonwrap{margin:30px auto 0}
.footer{gap:12px;flex-direction:column}
}

/* HARD FIX: keep the hero content inside the viewport */
.home-container{
  display:block!important;width:100%!important;max-width:none!important;
  margin:0!important;padding:0 0 34px!important;overflow:hidden!important;
  box-sizing:border-box!important;position:relative!important;
}
.home-container > .hero.hero-grid{
  display:flex!important;position:relative!important;
  left:auto!important;right:auto!important;transform:none!important;
  width:100%!important;max-width:none!important;min-height:74vh!important;
  margin:0!important;padding:clamp(76px,9vh,118px) clamp(28px,8vw,156px)!important;
  box-sizing:border-box!important;align-items:center!important;
  justify-content:flex-start!important;overflow:hidden!important;
}
.home-container > .hero.hero-grid .hero-copy{
  display:block!important;position:relative!important;left:auto!important;
  width:min(100%,680px)!important;max-width:680px!important;margin:0!important;
}
.home-container > .hero.hero-grid:before{
  inset:0!important;background-size:cover!important;background-position:center center!important;transform:none!important;
}
.home-container > .hero.hero-grid:after{inset:0!important}
@media(max-width:900px){
 .home-container > .hero.hero-grid{width:100%!important;min-height:680px!important;padding:76px 7vw!important}
}
@media(max-width:760px){
 .home-container > .hero.hero-grid{min-height:650px!important;padding:64px 24px!important}
}


/* Match supplied LabelPay reference: black editorial hero and monochrome BCH wallpaper */
body{background:#030303;color:#f7f7f7}.lp{background:#030303}
.nav{height:94px;padding:0 4.1%;display:grid;grid-template-columns:1fr auto 1fr;border-bottom:1px solid rgba(255,255,255,.11);background:rgba(0,0,0,.94);backdrop-filter:blur(14px)}
.brand{gap:14px;font-size:27px;font-weight:600;letter-spacing:-1.1px}.brandmark{width:48px;height:48px}
.navlinks{gap:38px;padding:0;border:0;border-radius:0;background:transparent}
.navlinks button{padding:35px 0 29px;border-radius:0;background:none!important;color:#bcbcc1;font-size:16px;font-weight:500}
.navlinks button:hover,.navlinks button.active{color:#fff}.navlinks button.active{border-bottom:2px solid #fff}
.btn{background:#f7f7f7;color:#090909;border:1px solid #f7f7f7;border-radius:999px;padding:16px 31px;font-size:16px;font-weight:600;box-shadow:none;transition:background .2s,transform .2s}
.btn:hover{background:#dedede;box-shadow:none;transform:translateY(-1px)}
.btn.secondary{background:rgba(0,0,0,.2);border:1px solid rgba(255,255,255,.8);color:#fff}
.btn.secondary:hover{background:rgba(255,255,255,.1)}
.nav .nav-wallet{justify-self:end;background:transparent;color:#fff;border:1px solid rgba(255,255,255,.9);padding:12px 22px;font-size:15px;gap:10px}
.wallet-glyph{font-size:17px}
.container.home-container{width:100%;max-width:none;margin:0;padding:0;overflow:visible}
.home-container>.hero.hero-grid{position:relative;left:auto;right:auto;transform:none;isolation:isolate;width:100%;max-width:none;min-height:clamp(610px,72vh,760px);margin:0;padding:70px 4.5% 68px;display:flex;align-items:center;justify-content:flex-start;text-align:left;overflow:hidden;box-sizing:border-box}
.home-container>.hero.hero-grid:before{content:"";position:absolute;inset:0;z-index:-2;background-image:url("https://d2ol7oe51mr4n9.cloudfront.net/user_3LJPUcCOjD94v6FKpSxo6oamdJj/d24761ce-dc15-48d4-93f8-144f10683abd.jpg");background-repeat:no-repeat;background-size:cover;background-position:center 51%;filter:grayscale(1) brightness(.92) contrast(1.12);transform:none}
.home-container>.hero.hero-grid:after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(90deg,rgba(0,0,0,.78) 0%,rgba(0,0,0,.65) 34%,rgba(0,0,0,.2) 58%,rgba(0,0,0,.03) 100%),linear-gradient(0deg,rgba(0,0,0,.35),transparent 24%,transparent 78%,rgba(0,0,0,.2))}
.home-container .hero-copy{position:relative;z-index:1;width:min(47%,700px);max-width:700px;margin:0}
.home-container .hero-eyebrow{display:inline-flex;background:rgba(28,28,30,.9);border:1px solid rgba(255,255,255,.08);border-radius:999px;padding:11px 17px;color:#fff;font-size:15px;font-weight:600;letter-spacing:0;text-transform:none;gap:9px}
.home-container .hero-eyebrow svg{width:25px;height:25px}
.home-container .hero-grid h1{max-width:760px;margin:24px 0 25px;font-family:'Space Grotesk',Inter,sans-serif;font-size:clamp(56px,5.55vw,91px);font-weight:700;line-height:.99;letter-spacing:-.065em;text-wrap:balance}
.home-container .hero-grid p{max-width:590px;margin:0;color:#bdbdc2;font-size:clamp(16px,1.42vw,22px);line-height:1.42;font-weight:400}
.home-container .hero-grid .actions{justify-content:flex-start;gap:22px;margin-top:42px}
.home-container .hero-grid .actions .btn{min-width:200px;justify-content:center}.home-container .hero-grid .actions .btn.secondary{min-width:180px}
.feature-strip{position:relative;z-index:2;width:100%;max-width:none;margin:0;padding:30px 6.7% 34px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-top:1px solid rgba(255,255,255,.13);background:#030303;gap:0}
.feature{display:flex;align-items:center;gap:25px;padding:0 34px;min-height:90px}.feature+.feature{border-left:1px solid rgba(255,255,255,.35)}.feature:first-child{padding-left:0}.feature:last-child{padding-right:0}
.feature-icon{flex:0 0 72px;width:72px;height:72px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 35% 25%,#303034,#09090a 75%);border:1px solid rgba(255,255,255,.08);color:#fff;font-size:32px;font-weight:700}
.feature h3{font-family:Inter,sans-serif;font-size:20px;font-weight:600;letter-spacing:-.5px;margin:0 0 7px;color:#f5f5f5}.feature p{font-size:16px;color:#aaa;margin:0;line-height:1.4}
.footer{background:#050505}
@media(max-width:1050px){.nav{padding:0 3%;grid-template-columns:auto 1fr auto}.navlinks{justify-content:center;gap:18px}.navlinks button{font-size:14px}.home-container .hero-copy{width:min(58%,650px)}.home-container .hero-grid h1{font-size:clamp(50px,6vw,72px)}.feature-strip{padding-left:4%;padding-right:4%}.feature{padding:0 20px;gap:16px}.feature-icon{flex-basis:58px;width:58px;height:58px}.feature h3{font-size:17px}}
@media(max-width:760px){.nav{height:76px;display:flex;padding:0 18px}.brand{font-size:22px}.brandmark{width:36px;height:36px}.navlinks{display:none}.nav .nav-wallet{font-size:12px;padding:10px 13px}.home-container>.hero.hero-grid{min-height:690px;padding:64px 24px 58px;align-items:flex-end}.home-container>.hero.hero-grid:before{background-size:auto 100%;background-position:57% center}.home-container>.hero.hero-grid:after{background:linear-gradient(0deg,rgba(0,0,0,.94) 0%,rgba(0,0,0,.75) 48%,rgba(0,0,0,.12) 100%)}.home-container .hero-copy{width:100%;max-width:600px}.home-container .hero-grid h1{font-size:clamp(46px,11.4vw,66px);line-height:1.01;margin:20px 0}.home-container .hero-grid p{font-size:16px;max-width:440px}.home-container .hero-grid .actions{gap:12px;margin-top:28px}.home-container .hero-grid .actions .btn{min-width:0;padding:14px 20px;font-size:14px}.feature-strip{grid-template-columns:1fr;padding:14px 24px}.feature,.feature:first-child,.feature:last-child{padding:18px 0;min-height:0}.feature+.feature{border-left:0;border-top:1px solid rgba(255,255,255,.2)}.feature-icon{flex-basis:54px;width:54px;height:54px;font-size:25px}.feature h3{font-size:16px}.feature p{font-size:14px}}

`;

function BCHLogo({size=28}) {
  return <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Bitcoin Cash logo">
    <circle cx="50" cy="50" r="49" fill="#FFFFFF"/>
    <path d="M61 19c12 3 17 10 14 20-1 5-5 8-10 10 9 3 13 10 10 19-4 12-15 16-30 14l-4 12-10-3 4-11-8-3-4 11-10-3 4-12-10-3 4-10 9 3 15-43-9-3 4-10 10 3 4-11 10 3-4 11zm-15 8-6 18 14 4c7 2 11 0 13-5 2-6-1-10-8-12zm-9 27-7 20 16 5c8 2 13 0 15-6 2-7-1-12-9-14z" fill="#050505"/>
  </svg>;
}

function BitcoinMark({size=120}) {
  // Real Unicode Bitcoin currency symbol (U+20BF) — guaranteed correct shape,
  // no hand-drawn path to get wrong.
  return (
    <div
      className="bmark"
      style={{
        fontSize: size,
        fontWeight: 800,
        lineHeight: 1,
        fontFamily: "'Arial Unicode MS', Inter, Arial, sans-serif",
        color: "#fff",
      }}
    >
      ₿
    </div>
  );
}

function MoonCoin({ size = "lg" }) {
  const bmSize = size === "lg" ? 150 : 96;
  return (
    <div className={`moonwrap ${size === "sm" ? "sm" : ""}`}>
      <div className="crescent" />
      <BCHLogo size={bmSize} />
    </div>
  );
}

function Brand() {
  return <div className="brand">
    <span className="brandmark"><svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M20 3 3 34h17l-4-7H14L21 14l9 20h7L20 3Z" fill="white"/></svg></span>
    <span>LabelPay</span>
  </div>;
}

function App() {
  const wc = useWizardConnect({ dappName: "LabelPay" });
  const [page, setPage] = useState("home");
  const [description, setDescription] = useState("");
  const [reward, setReward] = useState("0.042");
  const [threshold, setThreshold] = useState("90");
  const [deadline, setDeadline] = useState("24");
  const [file, setFile] = useState(null);
  const [task, setTask] = useState(null);
  const [notice, setNotice] = useState("");
  const [posting, setPosting] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [chainStatus, setChainStatus] = useState(null);
  const [releaseTxid, setReleaseTxid] = useState("");

  const connected = wc.state === "connected";

  const go = p => { setPage(p); setNotice(""); window.scrollTo(0, 0); };
  const message = t => setNotice(t);

  function connectWallet() {
    wc.connect();
  }

  useEffect(() => { setRetryTick(0); }, [wc.manager]);

  const covenantPreview = useMemo(() => {
    if (!connected || !wc.manager) return null;
    const requesterPubkey = wc.manager.getPubkey(0, 0n);
    if (!requesterPubkey) return null;
    const label = description.trim() || "untitled-task";
    const deadlineUnix = Math.floor(Date.now() / 1000) + Number(deadline || 24) * 60 * 60;
    try {
      return buildCovenant({
        requesterPubkey,
        taskLabel: label,
        threshold: Number(threshold || 90),
        deadlineUnix,
      });
    } catch (err) {
      console.error("[debug] buildCovenant threw:", err);
      return null;
    }
  }, [connected, wc.manager, description, threshold, deadline, retryTick]);

  useEffect(() => {
    if (connected && !covenantPreview && retryTick < 5) {
      const t = setTimeout(() => setRetryTick(n => n + 1), 500);
      return () => clearTimeout(t);
    }
  }, [connected, covenantPreview, retryTick]);

  async function postTask(e) {
    e.preventDefault();
    if (!description.trim()) return message("Please enter a task description.");
    if (Number(reward) <= 0) return message("Enter a valid reward amount.");
    if (!connected) return message("Connect your wallet first — the covenant address is derived from it.");
    if (!covenantPreview) return message("Covenant isn't ready yet — give it a second and try again.");

    setPosting(true);
    try {
      const amountSats = BigInt(Math.round(Number(reward) * 1e8));
      const pubkey = wc.manager.getPubkey(0, 0n);
      const requesterAddress = publicKeyToP2pkhCashAddress({ publicKey: pubkey }).address;

      const result = await fundCovenant({
        manager: wc.manager,
        requesterAddress,
        covenantAddress: covenantPreview.contract.address,
        amountSats,
      });

      setTask({
        description,
        reward,
        threshold,
        deadline,
        covenantAddress: covenantPreview.contract.address,
        fundTx: result,
        status: "Locked on-chain — awaiting worker submission",
      });
      message(`BCH locked. Funding response: ${JSON.stringify(result)}`);
      go("worker");
    } catch (err) {
      console.error(err);
      message(`Lock failed: ${err.message || err}`);
    } finally {
      setPosting(false);
    }
  }

  async function submitWork(e) {
    e.preventDefault();
    if (!file) return message("Please select a submission file.");
    if (!task) return message("No task loaded to submit against.");

    try {
      const text = await file.text();
      const submission = JSON.parse(text);
      const { score, matches, total } = scoreSubmission(GOLD_STANDARD, submission);
      setTask(t => ({ ...t, score, status: score >= Number(t.threshold) ? "Scored — passed threshold" : "Scored — below threshold" }));
      message(
        score >= Number(task.threshold)
          ? `Scored ${score}% (${matches}/${total}) — clears the ${task.threshold}% threshold. An oracle attestation + release is the next step (run via the signing script, not this page).`
          : `Scored ${score}% (${matches}/${total}) — below the ${task.threshold}% threshold. The covenant's release path would reject this on-chain even with a signed attestation.`
      );
    } catch (err) {
      message(`Couldn't read that file as JSON [{id, category}, ...]: ${err.message}`);
    }
  }

  async function checkChainStatus() {
    if (!task?.covenantAddress) return;
    setChainStatus({ checking: true });
    try {
      const provider = new ElectrumNetworkProvider("mainnet");
      const utxos = await provider.getUtxos(task.covenantAddress);
      const sats = utxos.reduce((s, u) => s + u.satoshis, 0n);
      setChainStatus({ sats, checking: false });
    } catch (err) {
      setChainStatus({ error: err.message || String(err), checking: false });
    }
  }

  const navItems = [["home","Home"],["post","Post Task"],["worker","For Workers"],["about","About"]];

  const walletLabel = wc.state === "connecting" ? "Connecting…" : connected ? (wc.walletName || "Connected") : "Connect Wallet";

  return <div className="lp">
    <style>{css}</style>

    {wc.uri && wc.qrUri && (
      <WizardConnectQRDialog
        show={wc.state === "connecting"}
        onClose={() => wc.disconnect()}
        uri={wc.uri}
        qrUri={wc.qrUri}
        title="LabelPay"
        subtitle="Scan to connect your wallet"
      />
    )}

    <header className="nav">
      <div onClick={()=>go("home")} style={{cursor:"pointer"}}><Brand/></div>
      <div className="navlinks">
        {navItems.map(([id,name])=><button key={id} className={page===id?"active":""}
          onClick={()=>id==="about" ? document.getElementById("labelpay-features")?.scrollIntoView({behavior:"smooth"}) : go(id)}>{name}</button>)}
      </div>
      <button className="btn nav-wallet" onClick={connectWallet} disabled={wc.state === "connecting"}>
        <span className="wallet-glyph">▣</span>{walletLabel}
      </button>
    </header>

    {page==="home" && <>
      <main className="container home-container">
        <section className="hero hero-grid">
          <div className="hero-copy">
            <div className="eyebrow hero-eyebrow"><BCHLogo size={20}/> BUILT ON BITCOIN CASH</div>
            <h1>Get paid the<br/>moment your<br/>work is verified</h1>
            <p>LabelPay is a Web3 payment platform that connects task creators and workers using Bitcoin Cash.</p>
            <div className="actions">
              <button className="btn" onClick={()=>go("worker")}>Start Earning <span>→</span></button>
              <button className="btn secondary" onClick={()=>document.getElementById("labelpay-features")?.scrollIntoView({behavior:"smooth"})}>Learn More <span>▷</span></button>
            </div>
          </div>
        </section>
        <section className="feature-strip" id="labelpay-features">
          <article className="feature"><span className="feature-icon">ϟ</span><div><h3>No Platform Custody</h3><p>You stay in control.</p></div></article>
          <article className="feature"><span className="feature-icon">⬡</span><div><h3>AI-Verified in Minutes</h3><p>Fast and secure.</p></div></article>
          <article className="feature"><span className="feature-icon">▰</span><div><h3>Mainnet. Low Fees</h3><p>Built on Bitcoin Cash.</p></div></article>
        </section>
      </main>
    </>}

    {page==="post" && <main className="container">
      <div className="pagehead">
        <div className="eyebrow">REQUESTER WORKSPACE</div>
        <h1>Post a <span className="gradient">labeling task.</span></h1>
        <p className="sub">Define your work requirements and payment conditions.</p>
      </div>
      <div className="layout">
        <form className="card" onSubmit={postTask}>
          <div className="formgroup">
            <label>Task description</label>
            <textarea className="field" value={description} onChange={e=>setDescription(e.target.value)} placeholder="Describe the labeling task, dataset and expected output..."/>
          </div>
          <div className="fieldrow">
            <div className="formgroup">
              <label>Worker reward (BCH)</label>
              <input className="field" type="number" min="0.00000001" step="0.00000001" value={reward} onChange={e=>setReward(e.target.value)}/>
            </div>
            <div className="formgroup">
              <label>Score threshold (%)</label>
              <input className="field" type="number" min="1" max="100" value={threshold} onChange={e=>setThreshold(e.target.value)}/>
            </div>
          </div>
          <div className="formgroup">
            <label>Deadline</label>
            <select className="field" value={deadline} onChange={e=>setDeadline(e.target.value)}>
              <option value="6">6 hours</option>
              <option value="12">12 hours</option>
              <option value="24">24 hours</option>
              <option value="48">48 hours</option>
              <option value="72">72 hours</option>
            </select>
          </div>
          {!connected && (
            <div className="notice">Connect your wallet to derive a real covenant address and lock BCH.</div>
          )}
          {connected && covenantPreview && (
            <div className="notice">
              Live covenant address: <span className="hash" style={{display:"block",marginTop:8}}>{covenantPreview.contract.address}</span>
            </div>
          )}
          <button className="btn full" disabled={!connected || posting}>
            {posting ? "Locking BCH…" : connected ? "Lock BCH & Post Task →" : "Connect wallet to post →"}
          </button>
        </form>
        <div className="card">
          <div className="eyebrow">PAYMENT OVERVIEW</div>
          <h2 style={{fontSize:37,margin:"25px 0 5px"}}>{reward} <span style={{color:C.silver}}>BCH</span></h2>
          <p className="sub">Worker reward</p>
          <div style={{borderTop:`1px solid ${C.border}`,marginTop:25,paddingTop:20}}>
            <p style={{fontSize:13,color:C.muted}}>Required score</p>
            <h3>{threshold}%</h3>
            <p style={{fontSize:13,color:C.muted}}>Submission deadline</p>
            <h3>{deadline} hours</h3>
          </div>
          <div className="notice">Reward is converted to satoshis and locked via a real funding transaction, signed by your connected wallet.</div>
        </div>
      </div>
    </main>}

    {page==="worker" && <main className="container">
      <div className="pagehead">
        <div className="eyebrow">WORKER WORKSPACE</div>
        <h1>Task <span className="gradient">submission.</span></h1>
        <p className="sub">Review the task and submit your completed labeling batch.</p>
      </div>
      <div className="layout">
        <div className="card">
          <div className="eyebrow">TASK DETAILS</div>
          {task ? <>
            <h2 style={{fontSize:22}}>{task.description}</h2>
            <h2 style={{color:C.silver,fontSize:32}}>{task.reward} BCH</h2>
            <p className="sub">Required score: {task.threshold}%</p>
            <p className="sub">Deadline: {task.deadline} hours</p>
            {task.covenantAddress && <p className="hash">{task.covenantAddress}</p>}
            <span className="pill">{task.status}</span>
          </> : <div className="empty"><div className="emptyIcon">◈</div><h3>No task loaded</h3><p>Post a task first to see it here.</p><button className="btn" onClick={()=>go("post")}>Create task</button></div>}
        </div>
        <form className="card" onSubmit={submitWork}>
          <div className="eyebrow">SUBMIT COMPLETED WORK</div>
          <h2 style={{fontSize:21}}>Upload your batch</h2>
          <label className="upload">
            <div style={{fontSize:30,color:C.silver}}>↑</div>
            <p>{file ? file.name : "Choose a JSON file to upload"}</p>
            <span style={{fontSize:11,color:C.muted}}>Format: [{"{"}"id","category"{"}"}, ...]</span>
            <input type="file" accept="application/json" hidden onChange={e=>setFile(e.target.files?.[0]||null)}/>
          </label>
          <div className="notice">Scoring runs for real, right here in the browser. Signing the oracle attestation and broadcasting the release happens via the secure signing script — that key never touches this page.</div>
          <button className="btn full" disabled={!file || !task}>Submit for AI scoring →</button>
        </form>
      </div>
    </main>}

    {page==="verify" && <main className="container">
      <div className="pagehead">
        <div className="eyebrow">VERIFICATION WORKSPACE</div>
        <h1>Verify & <span className="gradient">release.</span></h1>
        <p className="sub">Track the stages required for conditional BCH payment.</p>
      </div>
      <div className="layout">
        <div className="card">
          <div className="eyebrow">TASK SUMMARY</div>
          {task ? <>
            <h2>{task.description}</h2>
            <h2 style={{color:C.silver}}>{task.reward} BCH</h2>
            <p className="sub">Required threshold: {task.threshold}%</p>
            {typeof task.score === "number" && <p className="sub">Submission scored: {task.score}%</p>}
          </> : <div className="empty">No task loaded.</div>}
        </div>
        <div className="card">
          <div className="eyebrow">EXECUTION STATUS</div>
          <div className="steps">
            <div className={`step ${task ? "done" : ""}`}>
              <div className="stepnum">1</div>
              <div><h3>Batch submitted</h3><p>{task ? "Task posted and locked on-chain." : "Worker submission must be received."}</p></div>
            </div>
            <div className={`step ${typeof task?.score === "number" ? "done" : ""}`}>
              <div className="stepnum">2</div>
              <div><h3>AI scorer attests</h3><p>{typeof task?.score === "number" ? `Scored ${task.score}% (client-side, real).` : "Scoring service evaluates the batch."}</p></div>
            </div>
            <div className="step">
              <div className="stepnum">3</div>
              <div><h3>Covenant releases BCH</h3><p>Broadcast via the signing script once the oracle attests on-chain.</p></div>
            </div>
          </div>
          {task?.covenantAddress && (
            <>
              <button className="btn secondary full" onClick={checkChainStatus}>
                {chainStatus?.checking ? "Checking…" : "Check live covenant balance"}
              </button>
              {chainStatus && !chainStatus.checking && !chainStatus.error && (
                <div className="notice">Covenant currently holds {chainStatus.sats.toString()} sats.</div>
              )}
              {chainStatus?.error && <div className="notice">Check failed: {chainStatus.error}</div>}
            </>
          )}
        </div>
      </div>
    </main>}

    {page==="payout" && <main className="container" style={{maxWidth:760}}>
      <div className="card" style={{textAlign:"center",padding:"55px 28px"}}>
        <div style={{width:75,height:75,borderRadius:"50%",background:"rgba(255,255,255,.08)",color:C.silver,display:"grid",placeItems:"center",fontSize:38,margin:"0 auto 25px"}}>₿</div>
        <div className="eyebrow" style={{justifyContent:"center"}}>PAYOUT STATUS</div>
        <h1 style={{fontSize:42,letterSpacing:-2}}>Payment <span className="gradient">tracking.</span></h1>
        <p className="sub" style={{margin:"auto"}}>Paste the release transaction ID once it's been broadcast via the signing script.</p>
        <div style={{textAlign:"left",marginTop:35}}>
          <label>Transaction ID</label>
          <input className="field" placeholder="Paste the release txid here" value={releaseTxid} onChange={e=>setReleaseTxid(e.target.value)} />
          {releaseTxid && (
            <div className="hash" style={{marginTop:14}}>
              <a href={`https://explorer.bitcoinunlimited.info/tx/${releaseTxid}`} target="_blank" rel="noreferrer" style={{color:C.silver}}>
                View on block explorer ↗
              </a>
            </div>
          )}
        </div>
        <div className="notice">The release transaction is produced by the oracle signing script, since broadcasting it requires a key this page intentionally never holds.</div>
        <button className="btn secondary" onClick={()=>go("home")}>Back to dashboard</button>
      </div>
    </main>}

    {notice && <div role="status" style={{position:"fixed",bottom:22,left:"50%",transform:"translateX(-50%)",background:C.panel2,border:`1px solid ${C.silver}`,padding:"14px 20px",borderRadius:10,zIndex:30,width:"min(90%,550px)",fontSize:12,boxShadow:"0 10px 35px #0009"}}>{notice}<button onClick={()=>setNotice("")} style={{float:"right",background:"none",border:0,color:C.silver}}>✕</button></div>}

    <footer className="footer">
      <Brand/>
      <span>Built on Bitcoin Cash · LabelPay</span>
      <span>Conditional payments. Verified work.</span>
    </footer>
  </div>;
}

export default App;


/* Precision pass: align all hero copy to the left like the supplied reference */
.home-container>.hero.hero-grid{
  display:flex!important;
  align-items:center!important;
  justify-content:flex-start!important;
  text-align:left!important;
  padding-left:4.5%!important;
  padding-right:4.5%!important;
}
.home-container>.hero.hero-grid .hero-copy{
  width:min(44%,720px)!important;
  max-width:720px!important;
  min-width:0!important;
  margin:0!important;
  text-align:left!important;
  align-self:center!important;
}
.home-container>.hero.hero-grid .hero-eyebrow{
  margin-left:0!important;
  margin-right:0!important;
  align-self:flex-start!important;
  justify-content:flex-start!important;
}
.home-container>.hero.hero-grid h1{
  text-align:left!important;
  margin-left:0!important;
  margin-right:0!important;
  max-width:760px!important;
}
.home-container>.hero.hero-grid p{
  text-align:left!important;
  margin-left:0!important;
  margin-right:0!important;
  max-width:590px!important;
}
.home-container>.hero.hero-grid .actions{
  justify-content:flex-start!important;
  align-items:center!important;
  margin-left:0!important;
}
.home-container>.hero.hero-grid:before{
  background-size:cover!important;
  background-position:58% center!important;
  filter:grayscale(1) brightness(1.18) contrast(1.24)!important;
  image-rendering:auto;
  transform:scale(1.01)!important;
}
.home-container>.hero.hero-grid:after{
  background:
    linear-gradient(90deg,rgba(0,0,0,.76) 0%,rgba(0,0,0,.57) 31%,rgba(0,0,0,.18) 57%,rgba(0,0,0,.02) 100%),
    linear-gradient(0deg,rgba(0,0,0,.22),transparent 25%,transparent 78%,rgba(0,0,0,.14))!important;
}
@media(max-width:1050px){
  .home-container>.hero.hero-grid .hero-copy{width:min(58%,680px)!important}
}
@media(max-width:760px){
  .home-container>.hero.hero-grid{padding-left:24px!important;padding-right:24px!important}
  .home-container>.hero.hero-grid .hero-copy{width:100%!important;max-width:600px!important}
}

