import fs from "node:fs";
const f = "src/components/layout/ImmersiveLayer.tsx";
let s = fs.readFileSync(f, "utf8");
if (s.includes("gp-header-scrolled")) {
  console.log("I14B already patched");
  process.exit(0);
}
const anchor = "    if (!reduce.matches) {";
if (!s.includes(anchor)) {
  console.error("I14B anchor not found");
  process.exit(1);
}
const add = `    const header = document.querySelector("header");
    if (header) {
      const onScrollHeader = () => {
        header.classList.toggle("gp-header-scrolled", window.scrollY > 8);
      };
      onScrollHeader();
      window.addEventListener("scroll", onScrollHeader, { passive: true });
      cleanups.push(() => {
        window.removeEventListener("scroll", onScrollHeader);
        header.classList.remove("gp-header-scrolled");
      });
    }
    const stripSlash = (v: string) => (v.endsWith("/") && v !== "/" ? v.slice(0, -1) : v);
    const navLinks = Array.from(
      document.querySelectorAll<HTMLAnchorElement>('header a[href^="/"], nav a[href^="/"]')
    );
    const current = stripSlash(pathname || "/") || "/";
    navLinks.forEach(a => {
      a.classList.remove("gp-nav-active");
      const href = stripSlash(a.getAttribute("href") || "") || "/";
      if (href === current || (href !== "/" && current.startsWith(href))) {
        a.classList.add("gp-nav-active");
      }
    });
`;
s = s.replace(anchor, () => add + anchor);
fs.writeFileSync(f, s, "utf8");
console.log("I14B patched ImmersiveLayer");