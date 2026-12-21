import {useState} from 'react'
import {THEMES,loadTheme,saveTheme} from './themes.js'

// Each option carries its own data-theme, so it is drawn in the colors it offers.
export default function ThemePicker({onClose}){
 const [current,setCurrent]=useState(()=>loadTheme())
 const choose=id=>{saveTheme(id);setCurrent(id)}
 return <div className="overlay"><section className="modal theme-picker" role="dialog" aria-modal="true" aria-labelledby="theme-title">
  <div className="modal-header"><h2 id="theme-title">外观主题</h2><button className="close" onClick={onClose} aria-label="关闭外观主题">✕</button></div>
  <p className="import-help">点击即可切换，选择只保存在这个浏览器里。每个主题下面写了它的配色思路。</p>
  <div className="theme-options" role="radiogroup" aria-label="外观主题">
   {THEMES.map(theme=><button type="button" key={theme.id} role="radio" aria-checked={current===theme.id}
    className="theme-option" data-theme={theme.id} onClick={()=>choose(theme.id)}>
    <span className="theme-preview" aria-hidden="true"><span className="theme-preview-side"/><span className="theme-preview-card"><i/><i/><b/></span></span>
    <span className="theme-option-text">
     <strong>{theme.name}<small>{theme.scheme==='light'?'浅色':'深色'}</small></strong>
     <span>{theme.note}</span>
    </span>
   </button>)}
  </div>
 </section></div>
}
