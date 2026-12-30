const compiled = /^xnya-[a-f0-9]{12}-([a-z][a-z0-9-]{0,31})$/;

export function controlMotion(target, name) {
  if (!(target instanceof Element)) throw new TypeError('Expected an authored motion element.');
  function active() {
    return target.getAnimations().filter(animation=>{
      const match=compiled.exec(animation.animationName ?? '');
      return match && (name===undefined || match[1]===name);
    });
  }
  return {
    count:()=>active().length,
    pause:()=>active().forEach(animation=>animation.pause()),
    play:()=>active().forEach(animation=>animation.play()),
    seek(fraction) {
      if (!Number.isFinite(fraction) || fraction<0 || fraction>1) throw new RangeError('Motion position must be between zero and one.');
      active().forEach(animation=>{
        const duration=animation.effect?.getTiming().duration;
        if (typeof duration==='number') animation.currentTime=duration*fraction;
      });
    },
    rate(value) {
      if (!Number.isFinite(value) || value<.1 || value>8) throw new RangeError('Motion rate must be between 0.1 and 8.');
      active().forEach(animation=>animation.updatePlaybackRate(value));
    }
  };
}
