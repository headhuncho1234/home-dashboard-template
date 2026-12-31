import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource-variable/fraunces/opsz-italic.css";
import "@fontsource-variable/manrope/index.css";
import "@fontsource/great-vibes/400.css";
import "./globals.css";
import { cookies } from "next/headers";
import { config, pickTheme, themeColor } from "@/lib/config";
import TzSync from "@/components/TzSync";

// The theme is DASH_THEME, unless this screen picked another with ?theme= (saved in a cookie).
async function theme() {
  const c = (await cookies()).get("dash_theme")?.value;
  return c ? pickTheme(c) : config.theme;
}

export const metadata: Metadata = {
  title: "Home",
  robots: { index: false, follow: false },
  icons: { icon: [{ url: "/icons/favicon-32.png", sizes: "32x32" }, { url: "/icon.svg", type: "image/svg+xml" }], apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Dashboard", statusBarStyle: "default" },
  manifest: "/manifest.webmanifest",
};
export async function generateViewport(): Promise<Viewport> {
  return { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: themeColor[await theme()] };
}

// Lays the stage out at a design size shaped like the screen (Echo Show 15, iPad, phone:
// phones get their own layout at true size; ?phonew=390 previews a narrower phone),
// then shrinks it to fit with a transform. A transform scales text and boxes together on
// every browser; CSS zoom did not scale text in iPad Safari, which clipped the cards.
// Safe-area insets (status bar, home indicator) are taken off first. In portrait the page
// scrolls, so the body is sized to the stage's scaled height.
const fit = `(function(){
var pr=document.createElement('div');
pr.style.cssText='position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
var d=document.documentElement,S=1,T=0,B=0,ro;
function body(){var st=document.querySelector('.stage');if(!st)return;d.style.setProperty('--fh',(st.offsetHeight*S+T+B)+'px')}
function f(){
 if(!pr.parentNode)d.appendChild(pr);
 var c=getComputedStyle(pr);T=parseFloat(c.paddingTop)||0;var r=parseFloat(c.paddingRight)||0;B=parseFloat(c.paddingBottom)||0;var l=parseFloat(c.paddingLeft)||0;
 var w=innerWidth-l-r,h=innerHeight-T-B,p=h>w,W,H;
 var ph=p&&w<600;
 var q=+(new URLSearchParams(location.search).get('phonew')||0);
 if(ph&&q&&q<w){d.style.zoom=w/q;h=h*q/w;w=q}else d.style.zoom='';
 if(ph){W=Math.max(320,w);H=W*h/w}else if(p){W=Math.min(1180,Math.max(900,w/0.85));H=W*h/w}else{W=Math.min(1920,Math.max(1440,w/0.74));H=W*h/w;if(H<1120){H=1120;W=H*w/h}}
 S=w/W;
 d.style.setProperty('--sw',W+'px');d.style.setProperty('--sh',H+'px');d.style.setProperty('--scale',S);d.classList.toggle('portrait',p);d.classList.toggle('phone',ph);
 body();
}
f();addEventListener('resize',f);addEventListener('orientationchange',function(){setTimeout(f,300)});
document.addEventListener('DOMContentLoaded',function(){f();var st=document.querySelector('.stage');if(st&&window.ResizeObserver){ro=new ResizeObserver(body);ro.observe(st)}});
})();`;

// [left %, top %, size px, twinkle seconds, delay seconds]: fixed, so every screen sees the same sky.
const glints: [number, number, number, number, number][] = [
  [4, 12, 14, 4.2, 0.3], [13, 52, 9, 3.6, 1.8], [21, 86, 12, 5, 2.6], [29, 6, 10, 4.6, 1.1], [37, 41, 16, 5.4, 3.2],
  [46, 92, 9, 3.8, 0.7], [52, 18, 12, 4.4, 2.2], [61, 64, 10, 5.2, 1.4], [68, 4, 15, 4, 3.6], [76, 38, 9, 3.4, 0.5],
  [83, 80, 13, 4.8, 2.9], [91, 22, 10, 4.1, 1.6], [96, 58, 14, 5.6, 0.9], [8, 72, 11, 4.3, 3.9], [57, 47, 8, 3.9, 2.4],
  [88, 95, 9, 4.7, 1.2], [33, 68, 8, 3.7, 3.4], [72, 90, 12, 5.1, 0.2],
];

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme={await theme()} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: fit }} />
      </head>
      <body>
        {/* Soft glossy shapes behind the glass, so the frosting has something to blur. */}
        <div className="orbs" aria-hidden="true"><i className="o1" /><i className="o2" /><i className="o3" /><i className="o4" /><i className="o5" /></div>
        {/* Twinkling glints behind the glass. */}
        <div className="sparkles" aria-hidden="true">
          {glints.map((g, i) => <i key={i} style={{ left: `${g[0]}%`, top: `${g[1]}%`, ["--s" as string]: `${g[2]}px`, ["--d" as string]: `${g[3]}s`, ["--w" as string]: `-${g[4]}s` }} />)}
        </div>
        <TzSync />
        {children}
      </body>
    </html>
  );
}
