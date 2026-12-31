import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
const all=readdirSync('textures').filter(f=>f.endsWith('.jpg'));
let text=all.map(f=>JSON.stringify(f.split('.')[0])+':"data:image/jpeg;base64,'+readFileSync('textures/'+f).toString('base64')+'"').join(',\n');
writeFileSync('src/embedded.js','export default {\n'+text+'\n};\n');
