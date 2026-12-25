// Removes Romanian (and other) diacritics, e.g. "\u0219" -> "s"
export function stripDiacritics(value) {
  return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Lowercase, no diacritics, single spaces - used for searching street names
export function searchKey(value) {
  return stripDiacritics(value).toLowerCase().replace(/\s+/g, " ").trim();
}
