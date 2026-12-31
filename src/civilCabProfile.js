// Flight-deck uses a family + equipment-generation profile, never just the
// single airliner vehicle ID. Dimensions are visual proportions in pilot space.
// The 96 aircraft codes remain tied to the same list as check-in and boarding.
import {airframes} from './world/airlineData.js'
const decks=new Map()
const colours={comac:[0x42494e,0x24292f,0xc2b7a3],airbus:[0x566978,0x303d4e,0xaabac0],
 boeing:[0x525659,0x2c3337,0xb1a692],warm:[0x755f4e,0x463d36,0xc3b599],jet:[0x454a52,0x272d37,0xbcb8b0],
 regional:[0x556064,0x323b40,0xc2beb4],prop:[0x706e68,0x353c40,0xc9c4ae],classic:[0x5b6767,0x364042,0xd2caba]}
function register(codes,family,palette,control,layout,pitch,pillar,post,roof=.585){
 const profile={family,palette,control,layout,pitch,pillar,post,roof,paint:colours[palette]}
 for(const code of codes.split(' ')){
   if(decks.has(code))throw Error('Duplicate civil deck '+code)
   decks.set(code,profile)
 }
}
// Left-seat half spacing, outer pillar x, post slope and roof height.
// Family variants share tooling; sticks, panels, screens and engine strips
// change with the flight deck. Specific operator retrofits are not modelled.
register('C919','C919','comac','side','wide5',.515,.662,.117,.611)
register('AJ27','C909','jet','yoke','five',.473,.568,.171,.548)
register('BCS1 BCS3','A220','jet','side','wide5',.51,.665,.096,.609)
register('A306 A310','A300 / 310','airbus','yoke','hybrid',.558,.68,.152,.64)
register('A318 A319 A19N A320 A20N A321 A21N','A320','airbus','side','six',.516,.643,.116,.604)
register('A332 A333 A338 A339','A330','airbus','side','six',.563,.681,.152,.65)
register('A342 A343 A345 A346','A340','airbus','side','six',.563,.681,.152,.65)
register('A359 A35K','A350','jet','side','wide6',.584,.749,.088,.652)
register('A388','A380','airbus','side','eight',.59,.762,.123,.661)
register('B712','717','jet','yoke','six',.478,.568,.163,.562)
register('B732','737-200','classic','yoke','round',.485,.582,.187,.56)
register('B733 B734 B735','737 CLASSIC','boeing','yoke','hybrid',.485,.582,.187,.56)
register('B736 B737 B738 B739','737 NG','boeing','yoke','six',.485,.591,.172,.565)
register('B38M B39M','737 MAX','boeing','yoke','wide4',.485,.591,.172,.565)
register('B744 B748','747','warm','yoke','six',.578,.727,.206,.628)
register('B752 B753','757','warm','yoke','hybrid',.548,.673,.172,.591)
register('B762 B763','767','warm','yoke','hybrid',.561,.697,.181,.597)
register('B764','767-400','warm','yoke','six',.561,.697,.181,.597)
register('B772 B77L B773 B77W','777','warm','yoke','six',.577,.73,.188,.65)
register('B788 B789 B78X','787','jet','yoke','wide5',.583,.735,.123,.65)
register('E110 E120','EMB','classic','yoke','round',.423,.541,.146,.531)
register('E135 E145','ERJ','regional','horn','five',.442,.56,.143,.549)
register('E170 E75L E190 E195','E-JET','jet','horn','five',.473,.613,.163,.592)
register('E290 E295','E2','jet','horn','wide4',.486,.614,.163,.594)
register('CRJ1 CRJ2 CRJ7 CRJ9 CRJX','CRJ','regional','yoke','six',.446,.57,.141,.546)
register('DH8A DH8B DH8C','DASH 8','classic','yoke','hybrid',.439,.567,.145,.571)
register('DH8D','Q400','regional','yoke','five',.47,.587,.145,.571)
register('DHC6','TWIN OTTER','prop','column','round',.412,.509,.104,.519)
register('DHC7','DASH 7','prop','yoke','round',.455,.548,.147,.555)
register('AT43 AT45 AT72 AT75','ATR','classic','yoke','hybrid',.448,.559,.135,.561)
register('AT46 AT76','ATR -600','regional','yoke','five',.448,.559,.135,.561)
register('B190','BEECH','prop','yoke','round',.411,.507,.135,.539)
register('C208','CARAVAN','prop','yoke','garmin',.415,.489,.104,.52)
register('PC12','PC-12','jet','yoke','wide4',.416,.525,.128,.521)
register('SF34','SAAB 340','classic','yoke','hybrid',.42,.518,.15,.552)
register('SB20','SAAB 2000','regional','yoke','six',.426,.531,.15,.559)
register('SU95','SSJ','jet','side','five',.499,.622,.144,.59)
register('RJ85 RJ1H','AVRO RJ','regional','yoke','hybrid',.455,.567,.151,.55)
register('B462','BAe 146','classic','yoke','round',.455,.567,.151,.55)
register('D328 J328','DORNIER','regional','yoke','five',.438,.567,.162,.56)
register('JS31 JS41','JETSTREAM','prop','yoke','round',.414,.521,.127,.515)
register('MD82 MD83 MD88','MD-80','classic','yoke','hybrid',.47,.584,.183,.552)
register('F70 F100','FOKKER','classic','yoke','six',.476,.598,.167,.57)
register('MA60','MA60','regional','yoke','hybrid',.448,.582,.139,.56)
register('L410','L-410','classic','yoke','round',.429,.532,.113,.527)
register('R720','RIVIERA 720','jet','yoke','six',.511,.627,.167,.585)
const shapes=new Map()
for(const [code,name,make,,,,,engines,style] of [...airframes,['R720','Riviera 720','WATA',0,0,0,0,2,'jet']]){
 const spec=decks.get(code)
 if(!spec)throw Error('Missing flight deck for '+code)
 const key=spec.family+'/'+engines
 const model={...spec,code,name,make,engines,style,key}
 if(!shapes.has(key))shapes.set(key,model)
 decks.set(code,model)
}
export function civilProfile(code='R720'){
 const deck=decks.get(code)??shapes.get(code)
 if(!deck)throw RangeError('Unknown flight deck '+code)
 return deck
}
export const civilKey=m=>m?.code?'civil/'+civilProfile(m.code).key:'airliner'
