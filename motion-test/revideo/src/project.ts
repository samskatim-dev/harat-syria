import {makeProject} from '@revideo/core';
import intro from './scenes/intro?scene';
import '../global.css';

export default makeProject({
  name: 'motion-test',
  scenes: [intro],
  settings: {
    shared: {background: '#0b0504', range: [0, 5.2], size: {x: 1080, y: 1920}},
    preview: {fps: 30, resolutionScale: 1},
    rendering: {
      exporter: {name: '@revideo/core/wasm'},
      fps: 30, resolutionScale: 1, colorSpace: 'srgb'
    }
  }
});
