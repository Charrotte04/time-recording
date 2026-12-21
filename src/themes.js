// Theme definitions. scripts/build-themes.mjs turns each one into a block of
// CSS variables in themes.css; the app only switches the data-theme attribute.
//
// Every theme is derived from the original (midnight) palette in OKLCH:
//  scheme   'dark' keeps each color's lightness; 'light' maps dark surfaces to
//           light ones and light text to dark text.
//  neutral  the blue-gray family: surfaces, borders and text.
//           hue = target hue in degrees, chroma = multiplier (0 is pure gray).
//  accent   the violet family: buttons, highlights and tinted backgrounds.
//           hue = target hue in degrees, chroma = multiplier.
//  curve    optional [original lightness, new lightness] points.
// Other hues (greens, reds, ambers used for status) keep their hue.
export const THEMES=[
 {id:'midnight',name:'午夜',scheme:'dark',
  note:'深蓝底色配紫色强调。冷色的暗底让彩色分类更醒目，是原始风格。'},
 {id:'graphite',name:'石墨',scheme:'dark',
  note:'去掉底色里的蓝，只留中性灰，再用一种暖色做强调。极简工具类应用常见的做法。',
  neutral:{hue:260,chroma:0.12},accent:{hue:58,chroma:0.85},
  curve:[[0,0],[0.174,0.15],[0.235,0.212],[0.321,0.305],[0.5,0.5],[1,1]]},
 {id:'pine',name:'松林',scheme:'dark',
  note:'底色偏墨绿，强调色用沙金。相邻的冷色底配一个暖色点缀，氛围更自然、沉静。',
  neutral:{hue:172,chroma:0.75},accent:{hue:84,chroma:0.7}},
 {id:'paper',name:'纸页',scheme:'light',
  note:'暖白的纸张底色、墨色文字，强调色用赭石。偏阅读和手账的编辑排版风。',
  neutral:{hue:78,chroma:0.55},accent:{hue:38,chroma:0.8}},
 {id:'daylight',name:'晴空',scheme:'light',
  note:'浅灰页面上放白色卡片，强调色用蓝。最常见的清爽应用风格，信息层次靠留白和细边框。',
  neutral:{hue:252,chroma:0.5},accent:{hue:257,chroma:0.95}},
]

export const DEFAULT_THEME=THEMES[0].id
export const THEME_KEY='time-recording-theme-v1'

const known=id=>THEMES.some(theme=>theme.id===id)

// The theme is a per-browser preference; it is not part of the synced journal.
export function loadTheme(storage=globalThis.localStorage){
 try{
  const saved=storage?.getItem(THEME_KEY)
  return known(saved)?saved:DEFAULT_THEME
 }catch{return DEFAULT_THEME}
}

export function applyTheme(id,root=document.documentElement){
 root.dataset.theme=known(id)?id:DEFAULT_THEME
}

export function saveTheme(id,storage=globalThis.localStorage){
 applyTheme(id)
 try{storage?.setItem(THEME_KEY,id)}catch{/* The theme still applies for this visit. */}
}
