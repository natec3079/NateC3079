// Pure helpers for choosing which ideas show in the feed.
(function (scope) {
  // Chip value that means "no tag filter".
  scope.ALL_TAG = 'All';

  // Returns a new array of ideas matching `tag`. Never mutates the input.
  scope.filterIdeas = function filterIdeas(ideas, tag) {
    if (!tag || tag === scope.ALL_TAG) return ideas.slice();
    return ideas.filter((idea) => idea.tag === tag);
  };

  // Finds one idea by id, or null if it does not exist.
  scope.findIdea = function findIdea(ideas, id) {
    return ideas.find((idea) => idea.id === id) || null;
  };
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.KICKIT = window.KICKIT || {}));
