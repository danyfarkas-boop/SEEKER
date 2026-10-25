import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

// This tiny derivative of the existing storybook illustration is embedded in
// the gate HTML; it is never exposed through a pre-authentication asset route.
const zapiImage = `data:image/jpeg;base64,${readFileSync(join(dirname(fileURLToPath(import.meta.url)), "beta-zapi-fairy.jpg")).toString("base64")}`;
export const betaZapiScript = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "beta-zapi-controller.js"), "utf8");
export const betaZapiScriptHash = createHash("sha256").update(betaZapiScript).digest("base64");

export const betaZapiMarkup = `
<div class="beta-zapi-rest" aria-hidden="true"></div>
<div class="beta-zapi-flight" aria-hidden="true">
<svg class="beta-zapi-art" viewBox="0 0 1000 1050" xmlns="http://www.w3.org/2000/svg" focusable="false">
<defs>
  <mask id="betaZapiBody" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1050">
    <rect width="1000" height="1050" fill="black"/>
    <g fill="white">
      <ellipse cx="548" cy="148" rx="115" ry="84"/><ellipse cx="535" cy="225" rx="140" ry="92"/>
      <ellipse cx="522" cy="342" rx="130" ry="148"/><ellipse cx="508" cy="485" rx="64" ry="46"/>
      <path d="M370 516 C408 482 625 480 695 528 C680 618 625 688 595 720 L412 720 C392 685 374 605 370 516Z"/>
      <path d="M412 690 L595 690 C685 755 765 865 795 995 C650 1030 360 1030 215 995 C245 865 325 755 412 690Z"/>
      <path d="M209 296 L228 328 L267 324 L241 354 L261 390 L225 374 L198 402 L199 365 L166 344 L200 333Z"/>
      <path d="M225 372 L258 525 M275 588 L295 684" fill="none" stroke="white" stroke-width="13" stroke-linecap="round"/>
      <circle cx="295" cy="684" r="9"/>
      <path d="M256 519 C270 516 284 522 294 542 C302 558 318 580 336 584 C350 586 362 556 372 518 L412 535 L406 646 C380 654 354 656 334 650 C306 642 282 614 267 592 C252 580 245 562 246 542 C247 528 251 521 256 519Z"/>
    </g>
  </mask>
  <linearGradient id="betaZapiWing" x1="0" y1="0" x2="1" y2="1">
    <stop stop-color="#d9f4ff"/><stop offset=".42" stop-color="#38bdf8"/>
    <stop offset=".76" stop-color="#34d399"/><stop offset="1" stop-color="#fde047"/>
  </linearGradient>
  <clipPath id="betaEyeLeft"><ellipse cx="474" cy="383" rx="35" ry="20"/></clipPath>
  <clipPath id="betaEyeRight"><ellipse cx="573" cy="383" rx="35" ry="20"/></clipPath>
</defs>
<g fill="url(#betaZapiWing)" stroke="#fef08a" stroke-width="8" stroke-linejoin="round">
  <path d="M415 535 C275 385 70 250 30 340 C0 410 105 560 250 610 C330 635 390 590 415 535Z"/>
  <path d="M595 535 C735 385 940 250 980 340 C1010 410 905 560 760 610 C680 635 620 590 595 535Z"/>
  <path d="M425 610 C290 635 150 725 190 825 C230 905 350 815 425 645Z" stroke="#a7f3d0" stroke-width="6"/>
  <path d="M585 610 C720 635 860 725 820 825 C780 905 660 815 585 645Z" stroke="#a7f3d0" stroke-width="6"/>
</g>
<g fill="none" stroke="#fef08a" stroke-width="5" stroke-linecap="round" opacity=".9">
  <path d="M400 525 C280 420 150 345 80 355 M600 525 C720 420 850 345 920 355"/>
  <path d="M410 620 C320 680 250 750 220 795 M590 620 C680 680 750 750 780 795"/>
</g>
<image href="${zapiImage}" x="0" y="0" width="1000" height="1000" preserveAspectRatio="xMidYMid slice" mask="url(#betaZapiBody)"/>
<!-- Opaque eye beds replace (rather than duplicate) the raster eyes. -->
<g stroke="#b97552" stroke-width="5">
  <ellipse cx="474" cy="383" rx="42" ry="29" fill="#f5cfaa"/>
  <ellipse cx="573" cy="383" rx="42" ry="29" fill="#f5cfaa"/>
  <ellipse cx="474" cy="383" rx="35" ry="20" fill="#fff8ed"/>
  <ellipse cx="573" cy="383" rx="35" ry="20" fill="#fff8ed"/>
</g>
<g fill="#27776d">
  <g clip-path="url(#betaEyeLeft)"><g class="beta-zapi-pupil"><ellipse cx="474" cy="383" rx="13" ry="17"/><ellipse cx="474" cy="383" rx="7" ry="13" fill="#102b36"/><circle cx="469" cy="378" r="4" fill="white"/></g></g>
  <g clip-path="url(#betaEyeRight)"><g class="beta-zapi-pupil"><ellipse cx="573" cy="383" rx="13" ry="17"/><ellipse cx="573" cy="383" rx="7" ry="13" fill="#102b36"/><circle cx="568" cy="378" r="4" fill="white"/></g></g>
</g>
<circle class="beta-wand-point" cx="222" cy="348" r="1" opacity="0"/>
</svg>
</div>`;

export const betaZapiStyles = `
.beta-gate form{display:contents}
.beta-gate{grid-template-areas:"rest" "brand" "subtitle" "language-label" "language-target" "apply" "instructions" "error" "password-label" "password-target" "enter" "note"}
.beta-gate .beta-brand{grid-area:brand}
.beta-gate .beta-subtitle{grid-area:subtitle}
.beta-gate .beta-language-label{grid-area:language-label}
.beta-gate .beta-language-target{grid-area:language-target}
.beta-gate .beta-apply{grid-area:apply}
.beta-gate .beta-instructions{grid-area:instructions;margin-top:10px}
.beta-gate .beta-error{grid-area:error}
.beta-gate .beta-password-label{grid-area:password-label}
.beta-gate .beta-password-target{grid-area:password-target}
.beta-gate .beta-enter{grid-area:enter}
.beta-gate .beta-note{grid-area:note}
.beta-gate .beta-target{display:block;position:relative}
.beta-gate .beta-target select,.beta-gate .beta-target input{display:block}
.beta-gate .beta-target::after{content:"";position:absolute;inset:-2px;border:2px solid #fff;border-radius:12px;box-shadow:0 0 14px #ffffff70,inset 0 0 8px #ffffff24;opacity:0;pointer-events:none;z-index:2}
.beta-gate .beta-language-target select,.beta-gate .beta-password-target input{height:52px}
.beta-gate .beta-zapi-rest{grid-area:rest;height:110px}
.beta-gate .beta-zapi-flight{position:fixed;inset:0;z-index:4;pointer-events:none;overflow:hidden}
.beta-gate .beta-zapi-art{position:fixed;top:12px;right:12px;width:100px;height:105px;overflow:visible;pointer-events:none;opacity:1;filter:drop-shadow(0 3px 9px rgba(255,221,120,.32));transform:scaleX(-1)}
.beta-gate[dir="rtl"] .beta-zapi-art{right:auto;left:12px;transform:none}
.beta-gate .beta-target.beta-contact::after{opacity:1}
.beta-zapi-dust{position:fixed;width:9px;height:9px;background:#fff3a5;clip-path:polygon(50% 0,62% 36%,100% 50%,62% 64%,50% 100%,38% 64%,0 50%,38% 36%);filter:drop-shadow(0 0 5px #fce68b);pointer-events:none}
@media(prefers-reduced-motion:reduce){
  .beta-gate .beta-target.beta-contact::after{opacity:0}
  .beta-zapi-dust{display:none}
}
`;
