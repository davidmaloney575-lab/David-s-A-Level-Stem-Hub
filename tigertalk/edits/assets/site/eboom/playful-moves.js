import {dances} from './classroom-dances.js';
// Author rotations in classroom coordinates, then convert each joint's swing to its parent space.
export function makePlayfulMoves(rig, exampleClip, rotationTrack) {
  rig.updateMatrixWorld(true);
  const bones = new Map();
  rig.traverse(node => {
    if (node.isBone) bones.set((node.userData.name || node.name).replace(/^mixamorig:?/, ''), node);
  });
  const swing = Math.sin, turn = 2 * Math.PI;
  const moves = {
    'Step touch'(p) {
      const sway=swing(p), beat=swing(2*p), lift=Math.cos(p);
      return {Hips:[0,6*sway,5*sway], Spine2:[3*beat,5*sway,4*sway],Head:[-5*beat,-7*sway,-6*sway],
       LeftArm:[-8,0,25+27*lift],RightArm:[-8,0,-25+27*lift],
       LeftForeArm:[-8,0,16+17*lift],RightForeArm:[-8,0,-16+17*lift],
       LeftUpLeg:[12*Math.max(0,sway),0,-5*sway],RightUpLeg:[12*Math.max(0,-sway),0,-5*sway]};
    },
    'Robot locks'(p) {
      const lock=Math.tanh(5*swing(p)),beat=Math.tanh(4*swing(2*p));
      return {Spine2:[3,9*lock,4*beat],Head:[-3*beat,11*lock,-5*beat],
       LeftArm:[-9,0,31+14*lock],RightArm:[-9,0,-31+14*lock],
       LeftForeArm:[-3,0,36*beat],RightForeArm:[-3,0,36*beat]};
    },
    'High five'(p) {
      const up = (1 - Math.cos(p)) / 2;
      return {RightArm:[0, -12*up, -67*up], RightForeArm:[-12*up, 8*up, -22*up], RightHand:[4*up, -17*up, 5*up], Head:[0, -5*up, 0]};
    },
    'Penguin waddle'(p) {
      const sway = swing(p);
      return {Hips:[0, 3*sway, 7*sway], Head:[0,0,-4*sway], LeftUpLeg:[12*sway,0,0], RightUpLeg:[-12*sway,0,0],
        LeftArm:[0,0,13+6*sway], RightArm:[0,0,-13+6*sway], LeftHand:[0,8,0], RightHand:[0,-8,0]};
    },
    'Flap wings'(p) {
      const lift = (1-Math.cos(p))/2;
      return {LeftArm:[0, 3, 12+35*lift], RightArm:[0,-3,-12-35*lift], LeftForeArm:[0,0,9*lift], RightForeArm:[0,0,-9*lift], Spine2:[3*lift,0,0]};
    },
    'Star jump'(p) {
      const up=(1-Math.cos(p))/2;
      return {Hips:[0,0,0],Spine2:[-3*up,0,0],Head:[3*up,0,0],LeftArm:[0,0,70*up],RightArm:[0,0,-70*up],LeftForeArm:[0,0,8*up],RightForeArm:[0,0,-8*up],LeftUpLeg:[0,0,20*up],RightUpLeg:[0,0,-20*up]};
    },
    'Shoulder shimmy'(p) {
      const beat=Math.sin(2*p);
      return {Spine2:[0,10*beat,5*Math.sin(p)],Head:[0,-8*beat,-3*Math.sin(p)],LeftShoulder:[0,0,12*beat],RightShoulder:[0,0,12*beat],LeftArm:[-9,0,14+8*beat],RightArm:[-9,0,-14+8*beat],LeftForeArm:[0,0,14],RightForeArm:[0,0,-14]};
    },
    'Run in place'(p) {const a=Math.sin(p);return {Hips:[0,0,0],Spine2:[4,0,0],LeftUpLeg:[28*a,0,0],RightUpLeg:[-28*a,0,0],LeftLeg:[24*Math.max(0,-a),0,0],RightLeg:[24*Math.max(0,a),0,0],LeftArm:[-22*a,0,6],RightArm:[22*a,0,-6],LeftForeArm:[-25,0,0],RightForeArm:[-25,0,0]};},
    'Drumroll'(p) {
      const beat = swing(p);
      return {LeftArm:[-20,-15,3],RightArm:[-20,15,-3],LeftForeArm:[-24-18*beat,-7,4],RightForeArm:[-24+18*beat,7,-4],
        LeftHand:[-10*beat,0,0],RightHand:[10*beat,0,0],Head:[2.5*Math.cos(2*p),0,0]};
    }
  };
  const periods = [2.4,1.8,2.2,1.55,1.4,1.6,1.8,.633,0.8];
  const positionTrack = exampleClip.tracks.find(track => track.name.endsWith('.position'));
  const choreography = dances.map(({name, duration, frames, tracks}) => {
    const animation = Object.entries(tracks).map(([target, [samples, values]]) => {
      const [role, property] = target.split('.');
      const joint = bones.get(role);
      const Track = (property === 'position' ? positionTrack : rotationTrack).constructor;
      return new Track(joint.name + '.' + property, samples.map(frame => duration * frame / frames), values);
    });
    return new exampleClip.constructor('David ' + name, duration, animation);
  });
  const playful = Object.entries(moves).map(([name, pose], index) => {
    const duration = periods[index], steps = 24, times = Array.from({length:steps+1}, (_,i) => i*duration/steps);
    const tracks = Object.keys(pose(0)).map(role => {
      const joint = bones.get(role), parent = joint.parent.getWorldQuaternion(joint.quaternion.clone()), inverse = parent.clone().invert();
      const angles = joint.rotation.clone(), values = [];
      for (let i=0;i<=steps;i++) {
        const [x,y,z] = pose(turn*i/steps)[role].map(v => v*Math.PI/180);
        const delta = joint.quaternion.clone().setFromEuler(angles.set(x,y,z,'XYZ'));
        const local = inverse.clone().multiply(delta).multiply(parent).multiply(joint.quaternion).normalize();
        values.push(local.x,local.y,local.z,local.w);
      }
      return new rotationTrack.constructor(joint.name+'.quaternion', times, values);
    });
    return new exampleClip.constructor('David '+name, duration, tracks);
  });
  return [...choreography.filter(c=>!playful.some(p=>p.name===c.name)), ...playful];
}
