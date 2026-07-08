const presets = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
};

export function rangeToDays(range) {
  return presets[range] ?? 30;
}
