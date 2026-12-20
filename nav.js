// Builds the side navigation on every page. Edit PAGES to add or reorder pages.
(function () {
  "use strict";
  const PAGES = [
    { href: "index.html", title: "Home" },
    { group: "Drawing graphs", color: "--t0" },
    { href: "graphs.html", title: "Overview" },
    { href: "graphs-lines.html", title: "Points and lines", num: "1" },
    { href: "graphs-curves.html", title: "Curves", num: "2" },
    { href: "graphs-circles.html", title: "Circles", num: "3" },
    { href: "graphs-3d.html", title: "3D graphs", num: "4" },
    { group: "First Steps in Calculus" },
    { href: "calculus.html", title: "Overview", color: "--t1" },
    { href: "limits.html", title: "Limits", num: "1", color: "--t1" },
    { href: "derivatives.html", title: "Derivatives", num: "2", color: "--t2" },
    { href: "integrals.html", title: "Integrals", num: "3", color: "--t3" },
    { href: "connection.html", title: "The Big Connection", num: "4", color: "--t4" }
  ];
  const here = location.pathname.split("/").pop() || "index.html";
  let groupColor = null, groupName = "", current = "Home";

  const nav = document.createElement("nav");
  nav.className = "side";
  nav.id = "side-nav";
  nav.setAttribute("aria-label", "All pages");
  let html = '<a class="brand" href="index.html">Math for Kids</a>';
  let open = false;
  PAGES.forEach(p => {
    if (p.group) {
      if (open) html += "</ul>";
      html += `<p class="side-group">${p.group}</p><ul>`;
      open = true;
      groupColor = p.color || null;
      groupName = p.group;
      return;
    }
    const color = p.color || groupColor || "--accent";
    const isHere = p.href === here;
    if (isHere) current = p.title === "Overview" ? groupName : p.title;
    const item = `<a class="item" href="${p.href}" style="--tc: var(${color})"${isHere ? ' aria-current="page"' : ""}>` +
      (p.num ? `<span class="num">${p.num}</span>` : "") + `<span>${p.title}</span></a>`;
    html += open ? `<li>${item}</li>` : item;
  });
  if (open) html += "</ul>";
  nav.innerHTML = html;

  const bar = document.createElement("div");
  bar.className = "menubar";
  bar.innerHTML = '<button type="button" class="menu-btn" aria-controls="side-nav" aria-expanded="false"><span class="bars" aria-hidden="true"></span>Menu</button>' +
    `<span class="menubar-title">${current}</span>`;
  const scrim = document.createElement("div");
  scrim.className = "scrim";

  document.body.classList.add("has-side");
  document.body.prepend(bar, nav, scrim);

  const btn = bar.querySelector("button");
  function setOpen(on) {
    document.body.classList.toggle("nav-open", on);
    btn.setAttribute("aria-expanded", String(on));
    if (on) { const a = nav.querySelector("a"); if (a) a.focus(); }
  }
  btn.addEventListener("click", () => setOpen(!document.body.classList.contains("nav-open")));
  scrim.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && document.body.classList.contains("nav-open")) { setOpen(false); btn.focus(); }
  });
})();
