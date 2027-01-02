"use strict";
// The one list of pages on the site.
(() => {
  const pages=[["index.html","Stations"],["outlook.html","Outlook"],["scorecard.html","Scorecard"],["home_climate.html","Home"]];
  const here=location.pathname.split("/").pop()||"index.html";
  const nav=document.querySelector("nav.site");
  if(nav) nav.innerHTML=pages.map(([f,l])=>`<a href="${f}"${f===here?' aria-current="page"':""}>${l}</a>`).join("");
})();
