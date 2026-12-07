// THE SONG — node song.js -> out/music.wav (the shared series soundtrack, timed by score.js)
require('./songlib')(require('./score'), require('path').join(__dirname, 'out'));
