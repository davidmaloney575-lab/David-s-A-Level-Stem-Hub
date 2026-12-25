// Close the narrow recessed groove between the nose and upper lip. Work only
// on the outer muzzle; inner mouth UVs, lip morphs and nose remain untouched.
export function smoothMuzzle(mesh) {
 const g=mesh.geometry,p=g?.attributes?.position,n=g?.attributes?.normal,c=g?.attributes?.color,uv=g?.attributes?.uv;
 if(!p||!n||!uv||!mesh.morphTargetDictionary||g.userData.muzzleSmoothed)return;
 const centre=-.0092, candidates=[];
 for(let i=0;i<p.count;i++){
  const x=Math.abs(p.getX(i)-centre),y=p.getY(i);
  if(x>=.014&&x<.034&&y>1.068&&y<1.116&&p.getZ(i)>.455&&uv.getY(i)<.94)candidates.push(i);
 }
 if(!candidates.length)return;
 for(let i=0;i<p.count;i++){
  const x=Math.abs(p.getX(i)-centre),y=p.getY(i);
  if(x>=.014||y<=1.074||y>=1.110||p.getZ(i)<.45||uv.getY(i)>=.94)continue;
  let total=0,z=0,nx=0,ny=0,nz=0,red=0,green=0,blue=0;
  for(const k of candidates){const dy=p.getY(k)-y;if(Math.abs(dy)>.013)continue;const w=1/(.00001+dy*dy);total+=w;z+=p.getZ(k)*w;nx+=n.getX(k)*w;ny+=n.getY(k)*w;nz+=n.getZ(k)*w;if(c){red+=c.getX(k)*w;green+=c.getY(k)*w;blue+=c.getZ(k)*w;}}
  if(!total)continue;
  const edge=Math.min(1,(y-1.074)/.007,(1.110-y)/.007),blend=(1-x/.014)*edge;
  p.setZ(i,p.getZ(i)+(Math.max(p.getZ(i),z/total)-p.getZ(i))*blend);
  nx=n.getX(i)*(1-blend)+nx/total*blend;ny=n.getY(i)*(1-blend)+ny/total*blend;nz=n.getZ(i)*(1-blend)+nz/total*blend;
  const length=Math.hypot(nx,ny,nz)||1;n.setXYZ(i,nx/length,ny/length,nz/length);
  if(c)c.setXYZ(i,c.getX(i)*(1-blend)+red/total*blend,c.getY(i)*(1-blend)+green/total*blend,c.getZ(i)*(1-blend)+blue/total*blend);
 }
 p.needsUpdate=n.needsUpdate=true;if(c)c.needsUpdate=true;g.userData.muzzleSmoothed=true;
}
