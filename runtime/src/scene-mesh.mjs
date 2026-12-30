const unit = vector => {
  const size=Math.hypot(...vector);
  return vector.map(value=>value/size);
};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((value,index)=>value-b[index]);

export function sceneMesh(shape) {
  const triangles=[];
  function face(a,b,c) {
    const normal=unit(cross(sub(b,a),sub(c,a)));
    triangles.push([a,b,c].map(point=>({point,normal})));
  }
  if (shape === 'torus') {
    const point=(i,j)=>{
      const u=i/36*Math.PI*2, v=j/14*Math.PI*2;
      const radius=.91+.36*Math.cos(v);
      return {point:[Math.cos(u)*radius,.36*Math.sin(v),Math.sin(u)*radius],
        normal:[Math.cos(u)*Math.cos(v),Math.sin(v),Math.sin(u)*Math.cos(v)]};
    };
    for(let i=0;i<36;i++) for(let j=0;j<14;j++) {
      const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
      triangles.push([a,b,c],[a,c,d]);
    }
  } else if (shape === 'cube') {
    const points=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
    for (const [a,b,c,d] of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]]) {
      face(points[a],points[b],points[c]);
      face(points[a],points[c],points[d]);
    }
  } else {
    const rim=Array.from({length:6},(_,index)=>{
      const angle=Math.PI*index/3;
      return [1.13*Math.cos(angle),0,1.13*Math.sin(angle)];
    });
    rim.forEach((point,index)=>{
      const next=rim[(index+1)%rim.length];
      face([0,1.47,0],next,point);
      face([0,-1.23,0],point,next);
    });
  }
  return triangles;
}

export function rotateScene([x,y,z], ax, ay) {
  const cy=Math.cos(ay),sy=Math.sin(ay),cx=Math.cos(ax),sx=Math.sin(ax);
  const a=cy*x+sy*z,b=-sy*x+cy*z;
  return [a,cx*y-sx*b,sx*y+cx*b];
}
