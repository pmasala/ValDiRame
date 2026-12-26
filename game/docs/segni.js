// Small, hand-drawn game controls. All text is rendered separately.
const cream='#fff4d3',gold='#ffc567',sky='#a2e3e1',red='#ff846b',green='#96d9a2',ink='#213c36';
const art={
 upSteps:`<path fill="${gold}" d="M4 35h10v-9h10v-9h10V8h10v35H4Z"/><path stroke="${green}" stroke-width="5" d="M7 22 21 8M9 8h12v12"/>`,
 downSteps:`<path fill="${gold}" d="M4 35h10v-9h10v-9h10V8h10v35H4Z"/><path stroke="${green}" stroke-width="5" d="M7 22 21 8M7 10v12h12"/>`,
 exit:`<path fill="${cream}" d="M6 4h26v40H6z"/><path fill="#ba6e37" d="m6 4 16 6v29L6 44z"/><path fill="${green}" d="M24 19h11v-7l11 12-11 12v-7H24Z"/>`,
 bridge:`<path fill="${sky}" d="M3 36q5-4 10 0t10 0 10 0 11 0v7H3z"/><path stroke="${gold}" stroke-width="5" d="M4 27Q24 6 44 27M6 12v18m18-25v14m18-7v18"/><path stroke="${cream}" stroke-width="3" d="M5 15Q24 2 43 15"/>`,
 boots:`<g transform="rotate(-18,14,21)"><path fill="${gold}" d="M6 22C2 4 20 1 19 18l-1 6H7Z"/><path fill="${gold}" d="M7 28h11v3a5 5 0 0 1-11 0Z"/></g><g transform="rotate(18,33,26)"><path fill="${cream}" d="M27 29C22 11 42 9 40 25l-1 6H28Z"/><path fill="${cream}" d="M28 35h11v3a5 5 0 0 1-11 0Z"/></g>`,
 ball:`<circle cx="24" cy="24" r="19" fill="${red}"/><path fill="${cream}" d="M6 17Q23 19 29 6l6 3Q27 26 5 24Zm9 23Q31 34 40 14l3 9Q38 36 23 43Z"/><ellipse cx="16" cy="11" rx="5" ry="2.6" fill="white" opacity=".8" stroke="none"/>`,
 stick:`<path fill="#dc944d" d="M4 35 23 21l2-12 5 1-1 7 11-9 5 6-16 13 10-1v6l-17 1-12 9z"/><ellipse fill="${gold}" cx="7" cy="38" rx="3" ry="4" transform="rotate(-33 7 38)"/>`,
 disc:`<g transform="rotate(-24 24 24)"><ellipse fill="#4993b1" cx="24" cy="26" rx="21" ry="10"/><ellipse fill="${sky}" cx="24" cy="22" rx="21" ry="9"/><ellipse fill="#46b9c9" cx="24" cy="22" rx="14" ry="5"/><path stroke="${cream}" d="M11 20Q23 15 34 20"/></g>`,
 bear:`<g fill="#e2a264"><circle cx="11" cy="10" r="7"/><circle cx="37" cy="10" r="7"/><ellipse cx="24" cy="20" rx="17" ry="15"/><ellipse fill="${cream}" cx="24" cy="25" rx="9" ry="7"/><path fill="${red}" d="M24 37Q8 26 13 44l11-5 11 5q5-18-11-7z"/></g><path stroke-width="4" d="M16 17v1m16-1v1m-10 5h4"/>`,
 heart:`<path fill="${red}" d="M24 42C16 36 3 28 3 16 3 4 18 2 24 13 31 2 45 4 45 16 45 27 32 37 24 42Z"/><path stroke="${cream}" stroke-width="3" d="M10 17q0-5 6-6"/>`,
 whistle:`<path fill="${sky}" d="M4 17h27a13 13 0 1 1-13 13L4 25z"/><circle fill="#36878d" cx="31" cy="30" r="6"/><path stroke="${gold}" stroke-width="3" d="M22 10 20 4m9 7 3-6m3 10 6-3"/>`,
 pause:`<g fill="${cream}"><rect x="10" y="7" width="10" height="34" rx="4"/><rect x="28" y="7" width="10" height="34" rx="4"/></g>`,
 stop:`<rect x="8" y="8" width="32" height="32" rx="7" fill="${red}"/>`,
 play:`<path fill="${green}" d="M12 5 42 24 12 43Z"/>`,
 map:`<path fill="${green}" d="m3 11 14-6 14 6 14-6v32l-14 6-14-6-14 6z"/><path fill="${cream}" d="M17 5v32l14 6V11Z"/><path stroke="#398b99" stroke-width="4" d="M5 33q11 0 12-8t12 0l14 6"/><path fill="${red}" d="M32 22C17 8 28 2 32 2s15 6 0 20z"/><circle cx="32" cy="10" r="2" fill="${cream}"/>`,
 door:`<path fill="#c77642" d="M6 43V7h36v36Z"/><path fill="#253738" d="M12 43V12h24v31Z"/><path fill="${gold}" d="M12 43V12l17-6v31Z"/><circle cx="23" cy="25" r="2" fill="${cream}"/>`,
 window:`<rect x="4" y="5" width="40" height="38" rx="3" fill="${gold}"/><path fill="${sky}" d="M9 10h30v28H9z"/><path stroke="#77482f" stroke-width="4" d="M9 23h30M24 10v28"/>`,
 person:`<path fill="#8a4936" d="M6 44Q6 26 24 26t18 18Z"/><circle cx="24" cy="20" r="12" fill="#ffcc94"/><path fill="#be743b" d="M11 15Q13 1 24 4q12-1 13 11l8 3H3z"/><path stroke-width="3" d="M19 22v1m10-1v1"/><path stroke="${gold}" stroke-width="4" d="M13 31Q23 36 35 31"/>`,
 sit:`<path fill="${cream}" d="M17 40 7 25q-2-8 5-6l4 4V8q3-5 6 0v12V5q3-5 6 0v15V8q3-5 6 0v14-9q6-5 6 2v13l-6 12z"/>`,
 flower:`<path stroke="${green}" stroke-width="5" d="M24 20v24M10 31l14 9 14-9"/>${[0,72,144,216,288].map(a=>`<ellipse cx="24" cy="9" rx="7" ry="8" transform="rotate(${a} 24 19)" fill="#c1abff"/>`).join('')}<circle fill="${gold}" cx="24" cy="19" r="7"/>`,
 sun:`<circle cx="24" cy="24" r="13" fill="${gold}"/><path stroke="${gold}" stroke-width="4" d="M24 2v5m0 34v5M2 24h5m34 0h5M8 8l4 4m24 24 4 4M8 40l4-4m24-24 4-4"/>`,
 rain:`<path fill="${cream}" d="M11 30a8 8 0 0 1-1-16c1-13 22-16 25-2 14 0 13 18 2 18Z"/><path stroke="${sky}" stroke-width="4" d="m14 35-3 5m14-5-4 8m15-8-3 5"/>`,
 wind:`<path stroke="${sky}" stroke-width="4" d="M7 16h19a6 6 0 1 0-5-8M3 24h34a6 6 0 1 0-1-12M10 32h19a6 6 0 1 1-5 8"/>`,
 clock:`<circle fill="${cream}" cx="24" cy="24" r="19"/><path stroke-width="4" d="M24 12v13l9 5"/>`,
 fast:`<path fill="${gold}" d="M4 10 23 24 4 38ZM24 10 43 24 24 38Z"/>`,
 camera:`<path fill="${gold}" d="M3 14h10l4-6h14l4 6h10v26H3z"/><circle fill="#3c858a" cx="24" cy="26" r="10"/><circle fill="${sky}" cx="21" cy="23" r="4"/>`,
 home:`<path fill="${cream}" d="M9 23h30v19H9z"/><path fill="${red}" d="M2 24 24 4l22 20Z"/><path fill="#985839" d="M19 42V29h10v13Z"/>`,
 eye:`<path fill="${cream}" d="M2 24Q22-6 46 24 22 54 2 24Z"/><circle fill="${sky}" cx="24" cy="24" r="9"/><circle fill="${ink}" cx="24" cy="24" r="4"/>`,
 help:`<circle cx="24" cy="24" r="21" fill="${gold}"/><path stroke-width="5" d="M17 18c0-11 17-11 15-1-1 6-8 5-8 11m0 7v.1"/>`,
 plus:`<path stroke="${cream}" stroke-width="5" d="M24 8v32M8 24h32"/>`,
 minus:`<path stroke="${cream}" stroke-width="5" d="M8 24h32"/>`,
 left:`<g fill="${gold}"><path d="M40 11H25c-8 0-11 5-11 12v3H5l14 15 14-15h-9v-1c0-4 1-4 5-4h11Z"/></g>`,
};
export function sign(name){
 const base={paw:'paw',sound:'sound',mute:'mute',full:'full',close:'close',moon:'night'}[name];
 const body=base?`<svg x="4" y="4" width="40" height="40" viewBox="0 0 24 24" stroke="${cream}"><use href="#${base}"/></svg>`:name==='right'?`<g transform="translate(48) scale(-1 1)">${art.left}</g>`:art[name];
 return `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}
