import { Platform } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

export type MemoryPin = {
  id: string;
  lat: number;
  lng: number;
  address: string;
  title: string;
  date: string;
  list: string;
  description: string;
  imageUri: string | null;
};

export type ListOption = {
  name: string;
  color: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const STORAGE_PINS_KEY = "wherewemet_pins_v1";
const STORAGE_LISTS_KEY = "wherewemet_lists_v1";

export const INITIAL_LISTS: ListOption[] = [
  { name: "Clover Leaf", color: "#22a055", icon: "flower" },
  { name: "Date nights", color: "#e11d48", icon: "heart" },
  { name: "Want to go", color: "#1a73e8", icon: "flag" },
];

export const INITIAL_PINS: MemoryPin[] = [
  {
    id: "pin-clover-1",
    lat: 14.6022,
    lng: 120.9815,
    address: "West Side",
    title: "Morning coffee corner",
    date: "Dec 9, 2026",
    list: "Clover Leaf",
    description: "Quiet spot to read and journal before class.",
    imageUri: null,
  },
  {
    id: "pin-date-1",
    lat: 14.6004,
    lng: 120.9862,
    address: "Riverside Park",
    title: "The bench by the river",
    date: "Dec 9, 2026",
    list: "Date nights",
    description:
      "We sat here until the lights came on along the water. Worth coming back to every year.",
    imageUri: null,
  },
];

export function formatNiceDate(dateObj: Date) {
  return dateObj.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function loadSavedPins(): MemoryPin[] {
  if (Platform.OS !== "web" || typeof window === "undefined") return INITIAL_PINS;
  try {
    const raw = window.localStorage.getItem(STORAGE_PINS_KEY);

    // First time ever opening the app: nothing saved yet
    if (raw === null) {
      savePinsToStorage(INITIAL_PINS);
      return INITIAL_PINS;
    }

    // Opened before: use whatever was saved, even if it's empty
    return JSON.parse(raw);
  } catch (_) {
    return INITIAL_PINS;
  }
}

export function savePinsToStorage(pins: MemoryPin[]) {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_PINS_KEY, JSON.stringify(pins));
  } catch (_) {}
}

export function loadSavedLists(): ListOption[] {
  if (Platform.OS !== "web" || typeof window === "undefined") return INITIAL_LISTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_LISTS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_LISTS;
  } catch (_) {
    return INITIAL_LISTS;
  }
}

export function saveListsToStorage(lists: ListOption[]) {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_LISTS_KEY, JSON.stringify(lists));
  } catch (_) {}
}