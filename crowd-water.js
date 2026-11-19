// Continuous local deformation for the instanced presentation. Only shader
// vertices move; Rust positions, ecological rules and instance counts stay intact.
export function enableCrowdWater(material, kind) {
  const time = { value: 0 };
  const deform =
    kind === 'body'
      ? `
    float free = smoothstep(-.94, -.52, p.z);
    float wave = sin(p.z*5.+p.y*3.-t*1.18)
      + .42*sin(p.x*4.-p.y*3.+t*.79) + .22*sin(p.z*8.+p.x*3.-t*1.93);
    float stretch = sin(t*.63)*.035;
    return p * (vec3(1.) + free * vec3(wave*.065-stretch*.45,
      wave*.09+stretch, wave*.047-stretch*.45))
      + vec3(0.,free*.032*sin(p.z*4.-t*.87),0.);
  `
      : kind === 'wing'
        ? `
    float free = pow(clamp(p.x/.56,0.,1.),1.5);
    p.y += free*(.105*sin(t*.94-p.x*8.+p.z*4.)
      *(1.+.16*sin(t*.37))+.012*sin(t*1.53-p.x*13.));
    p.z += free*.045*sin(t*.69-p.x*6.+p.z*4.);
    return p;
  `
        : kind === 'ear'
          ? `
    float free = pow(clamp((p.y+1.)*.5,0.,1.),2.);
    p.x += free*.35*sin(t*1.3-p.y*1.6);
    p.z += free*.25*sin(t*1.04-p.y*1.25);
    p.y *= 1.+free*.12*sin(t*.93);
    return p;
  `
          : `
    float free = pow(clamp(.5-p.y,0.,1.),2.);
    p.x += free*2.2*sin(t*1.5-p.y*4.);
    p.z += free*1.5*sin(t*1.12-p.y*3.);
    return p;
  `;
  material.onBeforeCompile = (program) => {
    program.uniforms.crowdWaterTime = time;
    program.vertexShader =
      `uniform float crowdWaterTime;
      attribute vec2 crowdMotion;
      attribute vec4 crowdEmotion;
      varying vec4 vCrowdEmotion;
      vec3 crowdDeform(vec3 p, float t) { ${deform} }
      ` + program.vertexShader;
    const clock = `float ct = crowdWaterTime * crowdMotion.y + crowdMotion.x; vCrowdEmotion=crowdEmotion;`;
    program.vertexShader = program.vertexShader
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        ${clock}
        vec3 cp = crowdDeform(position,ct);
        vec3 tangent = normalize(cross(objectNormal,abs(objectNormal.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.)));
        vec3 bitangent = cross(objectNormal,tangent);
        objectNormal = normalize(cross(crowdDeform(position+tangent*.0005,ct)-cp,
          crowdDeform(position+bitangent*.0005,ct)-cp));`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = crowdDeform(position,ct);');
    program.fragmentShader = 'varying vec4 vCrowdEmotion;\n' + program.fragmentShader;
    program.fragmentShader = program.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vCrowdEmotion.rgb * vCrowdEmotion.a * ' +
        (kind === 'body' ? '0.85' : '0.35') +
        ';',
    );
  };
  material.customProgramCacheKey = () => `crowd-water-v3-${kind}`;
  return time;
}
