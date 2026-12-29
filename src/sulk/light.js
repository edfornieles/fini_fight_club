// The light in the sky right now. Everything that is lit looks here.
import * as THREE from "three";
export const mood = { sun: 0, time: 0, flash: 0, rainbow: 0, blast: 0 };
export const light = { rim: new THREE.Color(), key: new THREE.Color(), amb: new THREE.Color(), mist: new THREE.Color() };
