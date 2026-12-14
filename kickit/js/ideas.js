// KICKIT ideas data. Add new ideas here; see README.md ("Adding ideas").
// Works as a plain <script> in the browser and via require() in Node tests.
(function (scope) {
  // Tags shown as filter chips (in this order). Every idea's tag must be one of these.
  scope.TAGS = ['Food', 'Outdoors', 'Games', 'Creative', 'Chill', 'Active', 'Family'];

  // Group-size labels. Keys are the values an idea's groupSize may take.
  scope.GROUP_SIZES = {
    solo: 'Solo',
    pair: 'Pair',
    group: 'Group',
    family: 'Family',
  };

  scope.IDEAS = [
    { id: 'pizza-showdown', emoji: '🍕', title: 'Pizza showdown', description: 'Everyone makes their own mini pizza. Vote on the best one. Loser does dishes.', tag: 'Food', groupSize: 'group' },
    { id: 'taco-crawl', emoji: '🌮', title: 'Taco crawl', description: 'Hit three taco spots in one afternoon and rate each one out of 10.', tag: 'Food', groupSize: 'group' },
    { id: 'dessert-dinner', emoji: '🍰', title: 'Dessert-only dinner', description: 'Skip the mains. Split a few different desserts and call it dinner.', tag: 'Food', groupSize: 'pair' },

    { id: 'park-picnic', emoji: '🧺', title: 'Park picnic', description: 'Snacks, a blanket, and zero plans. Bring one thing to share.', tag: 'Outdoors', groupSize: 'pair' },
    { id: 'sunset-hike', emoji: '🌅', title: 'Sunset hike', description: 'Pick a trail that ends at a view. Bring snacks and a light for the walk back.', tag: 'Outdoors', groupSize: 'group' },
    { id: 'plant-walk', emoji: '🌿', title: 'Plant-spotting walk', description: 'Pick a garden or trail and see how many plants you can ID. Snap pics as you go.', tag: 'Outdoors', groupSize: 'solo' },
    { id: 'beach-day', emoji: '🏖️', title: 'Beach day', description: 'Sunscreen, a cooler, and a loose plan to swim. Frisbee is mandatory.', tag: 'Outdoors', groupSize: 'family' },

    { id: 'board-game-marathon', emoji: '🎲', title: 'Board game marathon', description: 'Pick three games and rotate. Winner gets first pick of snacks.', tag: 'Games', groupSize: 'group' },
    { id: 'co-op-night', emoji: '🎮', title: 'Co-op game night', description: 'Pick a co-op game and do not log off until the level is beaten.', tag: 'Games', groupSize: 'pair' },
    { id: 'trivia-battle', emoji: '🧠', title: 'Trivia battle', description: 'Teams of two. Rounds on pop culture and random facts. Losers pick the next song.', tag: 'Games', groupSize: 'group' },

    { id: 'paint-night', emoji: '🎨', title: 'Paint night', description: 'Grab canvases and paint. Make the worst masterpiece on purpose.', tag: 'Creative', groupSize: 'group' },
    { id: 'photo-walk', emoji: '📸', title: 'Photo walk', description: 'Pick a theme like "red things" and shoot it around town. Share your best five.', tag: 'Creative', groupSize: 'pair' },
    { id: 'shared-playlist', emoji: '🎧', title: 'Co-make a playlist', description: 'Everyone adds three songs. Play it on the drive or in the living room.', tag: 'Creative', groupSize: 'group' },

    { id: 'movie-marathon', emoji: '🍿', title: 'Movie marathon', description: 'Pick a movie series, pajamas on, lights low. Pause only for snacks.', tag: 'Chill', groupSize: 'group' },
    { id: 'face-mask-night', emoji: '🧖', title: 'Face mask and chill', description: 'Masks, music, and the group chat on mute for one night.', tag: 'Chill', groupSize: 'pair' },
    { id: 'stargazing', emoji: '✨', title: 'Stargazing', description: 'Blankets, hot cocoa, and a sky-map app. Count the shooting stars.', tag: 'Chill', groupSize: 'pair' },

    { id: 'bowling', emoji: '🎳', title: 'Bowling night', description: 'Keep score on the big screen. Loser buys the next round of fries.', tag: 'Active', groupSize: 'group' },
    { id: 'roller-rink', emoji: '🛼', title: 'Roller rink', description: 'Lace up and wobble around. No experience needed.', tag: 'Active', groupSize: 'group' },
    { id: 'snack-bike-ride', emoji: '🚴', title: 'Bike ride to a snack', description: 'Ride somewhere and reward yourselves with a treat at the end.', tag: 'Active', groupSize: 'pair' },

    { id: 'family-cook-off', emoji: '🥘', title: 'Family cook-off', description: 'Everyone cooks one dish. Judges score on taste and presentation.', tag: 'Family', groupSize: 'family' },
    { id: 'scavenger-hunt', emoji: '🔍', title: 'Scavenger hunt', description: 'Hide clues around the house or yard. First team to finish picks dessert.', tag: 'Family', groupSize: 'family' },
    { id: 'family-karaoke', emoji: '🎤', title: 'Family karaoke', description: 'Songs from every decade. Nobody is allowed to sit out the duet.', tag: 'Family', groupSize: 'family' },
  ];

  // Node (tests) gets module.exports; the browser gets window.KICKIT.
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.KICKIT = window.KICKIT || {}));
