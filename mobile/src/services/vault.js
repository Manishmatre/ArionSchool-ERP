// Expo web keeps credentials in memory for the current tab only.
const data = new Map();
export default {
  get: async key => data.get(key),
  set: async (key, value) => { data.set(key, value); },
  remove: async key => { data.delete(key); },
};
