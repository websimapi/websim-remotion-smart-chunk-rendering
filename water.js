import * as THREE from "three";

export const createWaterSystem = (scene) => {
  const particleCount = 2000;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);
  const sizes = new Float32Array(particleCount);
  
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

  const texture = getWaterTexture();

  const material = new THREE.PointsMaterial({
    color: 0xaaddff,
    size: 0.1,
    map: texture,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: false
  });

  const particles = new THREE.Points(geometry, material);
  scene.add(particles);

  // Splash system (simple planes at bottom)
  const splashCount = 5;
  const splashes = [];
  const splashGeo = new THREE.RingGeometry(0.05, 0.15, 16);
  const splashMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide
  });

  for(let i=0; i<splashCount; i++) {
    const mesh = new THREE.Mesh(splashGeo, splashMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    scene.add(mesh);
    splashes.push(mesh);
  }

  return {
    update: (frame, fps, sourcePos) => {
      if (!sourcePos) return;

      const positions = particles.geometry.attributes.position.array;
      const time = frame / fps;
      
      // Constants
      const gravity = 9.8;
      const initialSpeed = 2.0; // Initial push out of faucet
      const spread = 0.04; // Nozzle width spread
      
      // Faucet direction (approximate based on rotation)
      // The faucet is rotated Y=PI/5, Head is angled down. 
      // We'll approximate the exit vector based on the source orientation if possible,
      // but for now, we'll assume it shoots mostly down and slightly forward/right relative to faucet base.
      // Based on scene: Faucet at (0,0,-1.4), Swivel 36 deg right.
      
      // Calculate flow direction vector (local Z of the tip)
      const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(sourcePos.quaternion).normalize();
      
      // Sink collision plane
      const floorY = -0.75; 

      for (let i = 0; i < particleCount; i++) {
        // Deterministic properties based on index
        const seed = i * 123.45;
        const offsetTime = (seed % 1000) / 1000; // 0 to 1
        
        // Cycle duration for this particle
        const lifetime = 0.8; // seconds to fall
        const spawnTime = time - (time % lifetime) + offsetTime * lifetime;
        let t = time - spawnTime;
        if (t < 0) t += lifetime; // Wrap around for continuous flow

        // Random jitter (deterministic)
        const randX = (Math.sin(seed * 1.1) * 0.5) * spread;
        const randZ = (Math.cos(seed * 1.3) * 0.5) * spread;
        const speedVar = 1.0 + Math.sin(seed * 2.2) * 0.1;

        // Physics: P = P0 + V0*t + 0.5*a*t^2
        const x = sourcePos.position.x + randX + (dir.x * initialSpeed * speedVar * t);
        const y = sourcePos.position.y + (dir.y * initialSpeed * speedVar * t) - (0.5 * gravity * t * t);
        const z = sourcePos.position.z + randZ + (dir.z * initialSpeed * speedVar * t);

        // Collision logic
        if (y < floorY) {
          // Splash behavior
          const bounceTime = t - (sourcePos.position.y - floorY) / (gravity * 0.5); // very rough approx
          
          // Flatten at bottom
          positions[i * 3] = x + Math.sin(t * 50) * 0.1;
          positions[i * 3 + 1] = floorY + Math.abs(Math.sin(t * 30) * 0.05);
          positions[i * 3 + 2] = z + Math.cos(t * 50) * 0.1;
          
          // Fade out splash particles quickly?
          // For this simple demo, we'll just clump them at the bottom to look like foam
        } else {
          positions[i * 3] = x;
          positions[i * 3 + 1] = y;
          positions[i * 3 + 2] = z;
        }
      }

      particles.geometry.attributes.position.needsUpdate = true;

      // Update Ripple/Splash meshes
      const rippleT = time * 2;
      splashes.forEach((splash, i) => {
        const offset = i / splashCount;
        let t = (rippleT + offset) % 1;
        
        splash.scale.setScalar(0.5 + t * 1.5);
        splash.material.opacity = 0.4 * (1 - t);
        
        // Position at roughly where stream hits. 
        // We can estimate this analytically or just pick a spot in the right sink basin.
        // Right basin is roughly X=0.8
        splash.position.set(0.85, floorY + 0.02, 0.4);
        splash.visible = true;
      });
    }
  };
};

// Helper to generate a soft blurry dot texture
const getWaterTexture = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const context = canvas.getContext('2d');
  
  const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.4, 'rgba(200,240,255,0.8)');
  gradient.addColorStop(1, 'rgba(0,0,100,0)');
  
  context.fillStyle = gradient;
  context.fillRect(0, 0, 32, 32);
  
  const texture = new THREE.CanvasTexture(canvas);
  return texture;
};

