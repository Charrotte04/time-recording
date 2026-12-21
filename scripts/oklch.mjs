// sRGB hex <-> OKLCH, after Björn Ottosson's OKLab. No dependencies.
const toLinear=v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4
const toGamma=v=>v<=0.0031308?v*12.92:1.055*v**(1/2.4)-0.055

export function hexToOklch(hex){
 const [r,g,b]=[0,2,4].map(i=>toLinear(parseInt(hex.slice(i,i+2),16)/255))
 const l=Math.cbrt(0.4122214708*r+0.5363325363*g+0.0514459929*b)
 const m=Math.cbrt(0.2119034982*r+0.6806995451*g+0.1073969566*b)
 const s=Math.cbrt(0.0883024619*r+0.2817188376*g+0.6299787005*b)
 const L=0.2104542553*l+0.7936177850*m-0.0040720468*s
 const A=1.9779984951*l-2.4285922050*m+0.4505937099*s
 const B=0.0259040371*l+0.7827717662*m-0.8086757660*s
 return {L,C:Math.hypot(A,B),h:(Math.atan2(B,A)*180/Math.PI+360)%360}
}

function oklchToLinear({L,C,h}){
 const A=C*Math.cos(h*Math.PI/180),B=C*Math.sin(h*Math.PI/180)
 const l=(L+0.3963377774*A+0.2158037573*B)**3
 const m=(L-0.1055613458*A-0.0638541728*B)**3
 const s=(L-0.0894841775*A-1.2914855480*B)**3
 return [4.0767416621*l-3.3077115913*m+0.2309699292*s,
  -1.2684380046*l+2.6097574011*m-0.3413193965*s,
  -0.0041960863*l-0.7034186147*m+1.7076147010*s]
}

// A color outside sRGB keeps its lightness and hue and gives up chroma until it fits.
export function oklchToHex(color){
 const fits=rgb=>rgb.every(v=>v>=-0.0005&&v<=1.0005)
 let rgb=oklchToLinear(color)
 if(!fits(rgb)){
  let low=0,high=color.C
  for(let i=0;i<24;i++){
   const C=(low+high)/2
   if(fits(oklchToLinear({...color,C})))low=C
   else high=C
  }
  rgb=oklchToLinear({...color,C:low})
 }
 return rgb.map(v=>Math.round(Math.min(1,Math.max(0,toGamma(v)))*255).toString(16).padStart(2,'0')).join('')
}
