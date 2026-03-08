const fs = require('fs');
const top = fs.readFileSync('three_top.js', 'utf8');
const bottom = fs.readFileSync('three_bottom.js', 'utf8');
const original = fs.readFileSync('game.js', 'utf8');
const lines = original.split('\n');
const logic = lines.slice(375, 866).join('\n');
fs.writeFileSync('game.js', top + '\n' + logic + '\n' + bottom);
console.log('Successfully rebuilt game.js in 3D');
