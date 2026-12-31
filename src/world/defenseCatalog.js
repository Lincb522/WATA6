// All profile numbers and loadouts below are for WATA6's arcade simulation.
// Names index the visual inspiration, not a live inventory or engineering spec.
export const branches={mesa:'陆军',alps:'空军',reef:'海军'}
export const weapons={
 shell:['主炮',1,1.45,96,1,'炮弹'],burst:['机关炮',22,.105,24,1.8,'曳光弹'],
 auto:['遥控机枪',40,.062,12,1.3,'曳光弹'],rocket:['火箭巢',8,.27,49,3.2,'火箭'],
 guided:['制导弹',4,.46,78,3.4,'追踪弹'],deck:['舰炮',5,.47,64,2.5,'炮弹'],
 salvo:['垂直发射',6,.34,71,3.1,'追踪弹'],torpedo:['声导鱼雷',3,.76,112,3.7,'水下弹'],
 bomb:['滑翔弹',2,.84,121,2.9,'追踪弹'],flak:['双联速射炮',30,.09,21,2,'曳光弹']
}
const types={
 tank:['mesa','主战坦克','pickup','shell','auto'],ifv:['mesa','履带战车','pickup','burst','guided'],
 apc:['mesa','轮式装甲车','rally','burst','auto'],gun:['mesa','自行火炮','semi','shell','burst'],
 mlrs:['mesa','火箭炮车','semi','rocket','auto'],aa:['mesa','防空车','pickup','flak','guided'],
 scout:['mesa','侦察车','rally','auto','guided'],
 stealth:['alps','隐身战机','j35','guided','burst'],vtol:['alps','短距战机','f35','guided','burst'],
 fighter:['alps','多用途战机','jet','burst','guided'],delta:['alps','三角翼战机','canard','guided','bomb'],
 wing:['alps','飞翼轰炸机','flyingwing','bomb','guided'],heli:['alps','武装直升机','heli','rocket','burst'],
 warbird:['alps','经典螺旋桨战机','plane','burst','bomb'],
 tilt:['alps','倾转旋翼机','tiltrotor','auto','rocket'],
 ship:['reef','驱逐舰','destroyer','salvo','deck'],frigate:['reef','护卫舰','destroyer','deck','torpedo'],
 carrier:['reef','航空母舰','carrier','flak','salvo'],sub:['reef','潜艇','sub','torpedo','salvo'],
 patrol:['reef','巡逻艇','speedboat','burst','rocket']
}
// Colour family, silhouette profile, arcade agility. Shared chassis use the
// same collision / boarding / cockpit paths as the original vehicle library.
const rows=`中国|99a|ZTZ-99A|tank|0|6|52
中国|15|ZTQ-15|tank|3|6|66
中国|04a|ZBD-04A|ifv|0|6|61
中国|08|ZBL-08|apc|0|4|74
中国|plz|PLZ-05|gun|0|6|42
中国|phl|PHL-03|mlrs|0|4|46
中国|j20|歼-20|stealth|4|3|92
中国|j35|歼-35|stealth|5|2|88
中国|j10|歼-10C|delta|4|1|86
中国|z10|直-10|heli|0|1|59
中国|055|055 型|ship|5|3|42
中国|054|054A 型|frigate|5|1|49
中国|003|福建舰|carrier|5|2|33
中国|039|039 型|sub|6|1|39
美国|abrams|M1A2 Abrams|tank|1|7|56
美国|bradley|M2 Bradley|ifv|1|6|64
美国|stryker|Stryker|apc|2|4|76
美国|humvee|HMMWV|scout|1|2|88
美国|m109|M109 Paladin|gun|2|7|44
美国|himars|M142 HIMARS|mlrs|1|3|67
美国|f22|F-22 Raptor|stealth|4|1|96
美国|f35|F-35B|vtol|6|1|83
美国|f16|F-16 Falcon|fighter|4|1|90
美国|b2|B-2 Spirit|wing|6|2|65
美国|apache|AH-64 Apache|heli|2|2|61
美国|v22|V-22 Osprey|tilt|4|1|69
美国|burke|Arleigh Burke|ship|4|2|45
美国|ford|Gerald R. Ford|carrier|4|3|36
美国|virginia|Virginia|sub|6|3|51
俄罗斯|t90|T-90M|tank|2|6|54
俄罗斯|bmp3|BMP-3|ifv|2|6|66
俄罗斯|btr|BTR-82A|apc|2|4|73
俄罗斯|grad|BM-21 Grad|mlrs|2|3|56
俄罗斯|tunguska|2S6 Tunguska|aa|2|6|53
俄罗斯|su57|Su-57|stealth|7|3|91
俄罗斯|su35|Su-35|fighter|7|2|89
俄罗斯|ka52|Ka-52|heli|7|3|62
俄罗斯|borei|Borei|sub|6|2|43
德国|leo|Leopard 2A7|tank|2|7|58
德国|puma|Puma|ifv|2|6|63
德国|pzh|PzH 2000|gun|2|7|45
德国|gep|Gepard|aa|2|7|53
英国|challenger|Challenger 2|tank|2|6|50
英国|typhoon|Typhoon|delta|4|2|93
英国|queen|Queen Elizabeth|carrier|5|1|35
英国|type45|Type 45|ship|4|3|47
法国|leclerc|Leclerc|tank|3|6|58
法国|caesar|CAESAR|gun|1|3|60
法国|rafale|Rafale|delta|5|1|88
法国|horizon|Forbin|ship|5|2|45
日本|type10|10 式|tank|3|5|65
日本|type16|16 式|apc|3|4|81
日本|f2|F-2|fighter|7|1|83
日本|maya|摩耶级|ship|4|2|45
韩国|k2|K2 黑豹|tank|3|6|61
韩国|k9|K9 雷霆|gun|3|6|46
韩国|sejong|世宗大王级|ship|5|3|43
瑞典|cv90|CV90|ifv|0|7|68
瑞典|gripen|JAS 39 Gripen|delta|4|1|89
瑞典|cb90|CB90|patrol|0|1|90
意大利|ariete|Ariete|tank|2|7|56
意大利|centauro|Centauro|apc|1|4|82
印度|arjun|Arjun|tank|1|7|53
印度|tejas|Tejas|delta|4|1|81
印度|vikrant|Vikrant|carrier|5|2|34
土耳其|altay|Altay|tank|1|7|56
土耳其|cobra|Cobra II|scout|1|2|84
以色列|merkava|Merkava Mk.4|tank|1|6|51
以色列|namer|Namer|ifv|1|6|55
巴西|guarani|Guarani|apc|0|3|77
巴西|tucano|A-29 Super Tucano|fighter|0|1|66
波兰|krab|AHS Krab|gun|2|6|45
波兰|rosomak|Rosomak|apc|3|4|77
南非|rooikat|Rooikat|apc|1|4|83
南非|g6|G6 Rhino|gun|1|3|49
芬兰|patria|Patria AMV|apc|0|4|74
西班牙|alvaro|Álvaro de Bazán|frigate|4|2|49
挪威|skjold|Skjold|patrol|5|2|91
荷兰|walrus|Walrus|sub|6|1|42
澳大利亚|hobart|Hobart|ship|5|2|46
加拿大|lav|LAV 6.0|apc|2|4|80
乌克兰|oplot|BM Oplot|tank|0|6|56
乌克兰|btr4|BTR-4|apc|3|4|74
新加坡|terrex|Terrex|apc|0|4|77
印度尼西亚|anoa|Anoa|apc|2|3|74
巴基斯坦|khalid|Al-Khalid|tank|1|6|53
泰国|chaiprakarn|Chaiseri First Win|scout|2|2|82
阿联酋|nimr|NIMR Ajban|scout|1|2|86
瑞士|piranha|Piranha|apc|2|4|81
奥地利|pandur|Pandur|apc|0|3|76
捷克|dana|DANA|gun|0|4|56
伊朗|zulfiqar|Zulfiqar|tank|1|6|52
塞尔维亚|lazar|Lazar 3|apc|0|4|75
美国|eagle|F-15C Eagle|fighter|5|4|94
美国|hornet|F/A-18E Super Hornet|fighter|4|4|86
法国|mirage|Mirage 2000C|delta|7|4|91
苏联|mig29|MiG-29|fighter|4|4|92
美国|p51|P-51D Mustang|warbird|5|4|77
英国|spit9|Spitfire Mk IX|warbird|0|4|80
美国|corsair|F4U-1D Corsair|warbird|6|4|74`
export const arsenal=rows.split('\n').map((s,i)=>{
 const [country,code,name,type,p,n,m]=s.split('|')
 const [region,label,base,main,secondary]=types[type]
 const id=code==='tucano'?'plane':base
 return {country,code,name,region,id,type,label,palette:+p,variant:+n,mobility:+m,
   number:String(i+1).padStart(3,'0'),guns:[main,secondary],armor:Math.round((type==='tank'?120:type==='carrier'?160:type==='sub'?95:82)-m*.39)}
})
export const unitByCode=code=>arsenal.find(v=>v.code===code)
export const schemes=[
 [0x65735b,0x404e39,0x293234,0x938e69],[0xb89c72,0x917955,0x6d624c,0xceba90],
 [0x626652,0x414b3d,0x303334,0x81725a],[0x646642,0x4b4f3b,0x332f27,0x827758],
 [0x788797,0x515e71,0x373e4c,0x98a6b2],[0x9ba9b5,0x6a7b88,0x455360,0xb6c5d0],
 [0x404655,0x2c3141,0x222631,0x6e7589],[0x718b9a,0x3d586b,0x394356,0xb4bfc6]
]
