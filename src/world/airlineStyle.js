export function flightStyle(){
 const style=document.createElement('style')
 style.textContent=`
 #flightBoard [hidden]{display:none!important}
 #flightBoard header label{display:flex;align-items:center;gap:12px;color:#f9afba}
 #flightBoard #quickOrigin{width:auto;color:#fff;border-color:#ffacc448;background:#241c31}
 #flightBoard .airActions{display:flex;gap:6px}
 #flightBoard .airActions button{flex:1;min-height:36px;font-size:14px;padding:8px 2px;font-weight:800;white-space:nowrap}
 #flightBoard #quickBoard{background:#ff7499;color:#291528}
 #flightBoard #quickBoard:disabled{opacity:.6}
 #flightBoard #dutyText{min-height:36px}
 #flightBoard article{min-width:0}
 #flightBoard footer{font-size:14px}
 #airService #quickArrive{background:#ff7899}
 #airService #skipApproach{background:#bee6f8}
 #airService span{overflow:hidden;text-overflow:ellipsis}
 #airService{max-width:90%;box-sizing:border-box}
 #airTransfer{margin:auto;background:#151324;color:white;padding:18px 24px;border:none;border-left:4px solid #ff729b;font:700 15px system-ui}
 #airTransfer::backdrop{background:#111021cc}
 @media(max-height:575px),(max-width:700px){
 #flightBoard .airActions button{font-size:12px;padding:5px 2px;min-height:32px}
 #flightBoard #dutyText{min-height:0}
 #flightBoard header{gap:8px}
 #flightBoard header label{gap:5px}
 #flightBoard header small{display:none}
 #flightBoard #airRows{max-height:calc(94dvh - 82px)}
 #airService{white-space:nowrap}
 #airService button{min-height:30px}
 body.cockpit #airService{top:auto;bottom:17px;max-width:49%}
 }
 @media(max-width:560px) and (orientation:portrait){
 #flightBoard #airRows{max-height:32dvh}
 }
 html[data-sideways] body.cockpit #airService{top:auto;bottom:17px;max-width:49%}
 html[data-sideways] #flightBoard,html[data-sideways] #airTransfer{position:fixed;inset:50% auto auto 50%;margin:0;transform:translate(-50%,-50%) rotate(90deg)}
 html[data-sideways] #flightBoard{width:min(850px,95dvh);max-width:95dvh;max-height:94dvw}
 html[data-sideways] #flightBoard main{display:flex}
 html[data-sideways] #flightBoard article{width:42%}
 html[data-sideways] #flightBoard #airRows{max-height:calc(94dvw - 82px)}
 html[data-sideways] #flightBoard #dutyText{font-size:10px;line-height:1.2}
 `
 document.head.append(style)
}
