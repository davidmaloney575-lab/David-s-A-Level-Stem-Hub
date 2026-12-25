// Blend from the last visible pose, including when a gesture is interrupted.
// Quintic easing gives zero velocity at both ends instead of a snap to rest.
export function createPoseTransition() {
 const bones=[];let age=1,duration=0;
 return {
  bind(root){bones.length=0;root.traverse(node=>{if(node.isBone)bones.push({node,q:node.quaternion.clone(),p:node.position.clone(),target:node.quaternion.clone()});});},
  capture(seconds){for(const b of bones){b.q.copy(b.node.quaternion);b.p.copy(b.node.position);}age=0;duration=seconds;},
  apply(dt){if(age>=duration)return;age=Math.min(duration,age+Math.max(0,dt));const t=duration?age/duration:1;const w=t*t*t*(10+t*(-15+6*t));for(const b of bones){b.target.copy(b.node.quaternion);b.node.quaternion.copy(b.q).slerp(b.target,w);b.node.position.lerpVectors(b.p,b.node.position,w);}},
  clear(){bones.length=0;age=1;duration=0;}
 };
}
