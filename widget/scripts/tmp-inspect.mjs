import { readFileSync } from "node:fs";
for (const id of process.argv.slice(2)) { const b=readFileSync(`widget/.models/${id}.glb`),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n));
 console.log("GLB",id,JSON.stringify({m:j.materials,meshes:j.meshes.map(m=>[m.name,m.primitives.map(p=>p.material)]),img:j.images?.map(i=>[i.name,i.mimeType]),tex:j.textures})); }
