// EXPLORE
import React, { useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import * as ImagePicker from "expo-image-picker";
import Ionicons from "@expo/vector-icons/Ionicons";

type MemoryPin = {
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

type ListOption = {
  name: string;
  color: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const INITIAL_LISTS: ListOption[] = [
  { name: "Clover Leaf", color: "#22a055", icon: "flower" },
  { name: "Date nights", color: "#e11d48", icon: "heart" },
  { name: "Want to go", color: "#1a73e8", icon: "flag" },
];

const INITIAL_PINS: MemoryPin[] = [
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
    id: "pin-clover-2",
    lat: 14.5975,
    lng: 120.9825,
    address: "Central Avenue",
    title: "Bookshop nook",
    date: "Dec 8, 2026",
    list: "Clover Leaf",
    description: "Found an old paperback and grabbed a snack nearby.",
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
  {
    id: "pin-date-2",
    lat: 14.5979,
    lng: 120.9874,
    address: "East Promenade",
    title: "Evening dessert walk",
    date: "Dec 7, 2026",
    list: "Date nights",
    description: "Shared warm pastries and talked until late.",
    imageUri: null,
  },
];

function formatNiceDate(dateObj: Date) {
  return dateObj.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function buildMapHtml(initialPins: MemoryPin[], listColors: Record<string, string>) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const map = L.map('map', { zoomControl: false }).setView([14.5995, 120.9842], 15);

    const standardLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap'
    });

    const topoLayer = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
      maxZoom: 17,
      attribution: '© OpenStreetMap, © OpenTopoMap'
    });

    standardLayer.addTo(map);
    let isTopo = false;

    const markersById = {};
    let draftMarker = null;
    let listColors = ${JSON.stringify(listColors)};

    const redDraftIcon = L.divIcon({
      className: '',
      html: '<svg width="36" height="46" viewBox="0 0 36 46" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M18 0C8.059 0 0 8.059 0 18C0 31.5 18 46 18 46C18 46 36 31.5 36 18C36 8.059 27.941 0 18 0Z" fill="#EA4335"/><circle cx="18" cy="17.5" r="6.5" fill="white"/></svg>',
      iconSize: [36, 46],
      iconAnchor: [18, 46],
    });

    function innerSymbolSvg(listName, color) {
      const lower = (listName || '').toLowerCase();
      if (lower.includes('date') || lower.includes('heart') || lower.includes('fav')) {
        return '<path d="M21 25.4L15.6 20.5C13.6 18.7 13.6 15.6 15.6 13.8C17.2 12.3 19.7 12.4 21 14.1C22.3 12.4 24.8 12.3 26.4 13.8C28.4 15.6 28.4 18.7 26.4 20.5L21 25.4Z" fill="' + color + '"/>';
      }
      if (lower.includes('clover')) {
        return (
          '<circle cx="21" cy="15.8" r="3.4" fill="' + color + '"/>' +
          '<circle cx="21" cy="23.4" r="3.4" fill="' + color + '"/>' +
          '<circle cx="17.2" cy="19.6" r="3.4" fill="' + color + '"/>' +
          '<circle cx="24.8" cy="19.6" r="3.4" fill="' + color + '"/>'
        );
      }
      return '<circle cx="21" cy="19.6" r="5" fill="' + color + '"/>';
    }

    function createSavedPinIcon(listName) {
      const color = listColors[listName] || '#22a055';
      const svg =
        '<svg width="42" height="52" viewBox="0 0 42 52" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<path d="M21 0C9.402 0 0 9.402 0 21C0 36.75 21 52 21 52C21 52 42 36.75 42 21C42 9.402 32.598 0 21 0Z" fill="' + color + '"/>' +
          '<circle cx="21" cy="19.6" r="11" fill="white"/>' +
          innerSymbolSvg(listName, color) +
        '</svg>';
      return L.divIcon({
        className: '',
        html: svg,
        iconSize: [42, 52],
        iconAnchor: [21, 52],
      });
    }

    function sendToRN(payload) {
      const msg = JSON.stringify(payload);
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(msg);
      } else if (window.parent && window.parent !== window) {
        window.parent.postMessage(msg, '*');
      }
    }

    function addOrUpdatePin(pin) {
      if (markersById[pin.id]) {
        map.removeLayer(markersById[pin.id]);
      }
      const marker = L.marker([pin.lat, pin.lng], {
        icon: createSavedPinIcon(pin.list)
      }).addTo(map);

      marker.on('click', function(e) {
        L.DomEvent.stopPropagation(e);
        sendToRN({ type: 'SELECT_PIN', id: pin.id });
      });
      markersById[pin.id] = marker;
    }

    function removePin(id) {
      if (markersById[id]) {
        map.removeLayer(markersById[id]);
        delete markersById[id];
      }
    }

    const seedPins = ${JSON.stringify(initialPins)};
    seedPins.forEach(addOrUpdatePin);

    map.on('click', function(e) {
      if (draftMarker) {
        map.removeLayer(draftMarker);
      }
      draftMarker = L.marker([e.latlng.lat, e.latlng.lng], { icon: redDraftIcon }).addTo(map);
      const targetPoint = map.project(e.latlng, map.getZoom()).add([0, 140]);
      map.panTo(map.unproject(targetPoint, map.getZoom()), { animate: true });

      sendToRN({
        type: 'MAP_CLICK',
        lat: e.latlng.lat,
        lng: e.latlng.lng
      });
    });

    function handleIncoming(raw) {
      try {
        const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (!data) return;
        if (data.type === 'UPSERT_PIN' && data.pin) {
          if (draftMarker) {
            map.removeLayer(draftMarker);
            draftMarker = null;
          }
          addOrUpdatePin(data.pin);
          if (data.focus) {
            const targetPoint = map.project([data.pin.lat, data.pin.lng], map.getZoom()).add([0, 150]);
            map.panTo(map.unproject(targetPoint, map.getZoom()), { animate: true });
          }
        } else if (data.type === 'DELETE_PIN' && data.id) {
          removePin(data.id);
        } else if (data.type === 'CLEAR_DRAFT') {
          if (draftMarker) {
            map.removeLayer(draftMarker);
            draftMarker = null;
          }
        } else if (data.type === 'SET_VISIBLE_IDS' && Array.isArray(data.ids)) {
          const visibleSet = new Set(data.ids);
          Object.keys(markersById).forEach(function(id) {
            const m = markersById[id];
            if (visibleSet.has(id)) {
              if (!map.hasLayer(m)) m.addTo(map);
            } else {
              if (map.hasLayer(m)) map.removeLayer(m);
            }
          });
        } else if (data.type === 'TOGGLE_LAYER') {
          if (!isTopo) {
            map.removeLayer(standardLayer);
            topoLayer.addTo(map);
            isTopo = true;
          } else {
            map.removeLayer(topoLayer);
            standardLayer.addTo(map);
            isTopo = false;
          }
        } else if (data.type === 'RECENTER') {
          map.setView([14.5995, 120.9842], 15, { animate: true });
        } else if (data.type === 'DROP_AT_CENTER') {
          const c = map.getCenter();
          if (draftMarker) {
            map.removeLayer(draftMarker);
          }
          draftMarker = L.marker([c.lat, c.lng], { icon: redDraftIcon }).addTo(map);
          sendToRN({ type: 'MAP_CLICK', lat: c.lat, lng: c.lng });
        }
      } catch (_) {}
    }

    document.addEventListener('message', function(e) { handleIncoming(e.data); });
    window.addEventListener('message', function(e) { handleIncoming(e.data); });
  </script>
</body>
</html>
`;
}

export default function Index() {
  const webViewRef = useRef<WebView>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [lists, setLists] = useState<ListOption[]>(INITIAL_LISTS);
  const listColorMap = Object.fromEntries(lists.map((l) => [l.name, l.color]));
  const mapHtmlRef = useRef(buildMapHtml(INITIAL_PINS, listColorMap));

  const [pins, setPins] = useState<MemoryPin[]>(INITIAL_PINS);
  const [selectedFilter, setSelectedFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // New list modal state
  const [newListModalVisible, setNewListModalVisible] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [newListColor, setNewListColor] = useState("#1a73e8");

  // Add / Edit pin modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [editingPinId, setEditingPinId] = useState<string | null>(null);
  const [pendingCoord, setPendingCoord] = useState<{ lat: number; lng: number } | null>(null);
  const [addressLabel, setAddressLabel] = useState("Dropped pin · address appears here");
  const [activePin, setActivePin] = useState<MemoryPin | null>(null);
  const [moveMenuOpen, setMoveMenuOpen] = useState(false);

  // Pin form fields
  const [title, setTitle] = useState("");
  const [titleFocused, setTitleFocused] = useState(false);
  const [date, setDate] = useState(formatNiceDate(new Date()));
  const [selectedList, setSelectedList] = useState<ListOption>(INITIAL_LISTS[0]);
  const [listDropdownOpen, setListDropdownOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [imageUri, setImageUri] = useState<string | null>(null);

  const getListOption = (listName: string): ListOption =>
    lists.find((item) => item.name === listName) || lists[0];

  const postToMap = (payloadObj: Record<string, unknown>) => {
    const payload = JSON.stringify(payloadObj);
    if (Platform.OS === "web") {
      iframeRef.current?.contentWindow?.postMessage(payload, "*");
    } else {
      webViewRef.current?.postMessage(payload);
    }
  };

  // Sync visible pins whenever filter or search changes
  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    const visibleIds = pins
      .filter((p) => {
        const matchesFilter = selectedFilter === "All" || p.list === selectedFilter;
        const matchesSearch =
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.list.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q);
        return matchesFilter && matchesSearch;
      })
      .map((p) => p.id);

    postToMap({ type: "SET_VISIBLE_IDS", ids: visibleIds });
  }, [pins, selectedFilter, searchQuery]);

  const fetchAddress = async (lat: number, lng: number) => {
    setAddressLabel(`Dropped pin · ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
        { headers: { "Accept-Language": "en" } }
      );
      const data = await res.json();
      if (data?.display_name) {
        const shortAddr = data.display_name.split(",").slice(0, 2).join(",").trim();
        setAddressLabel(`Dropped pin · ${shortAddr}`);
      }
    } catch (_) {}
  };

  const handleMapMessage = (rawData: unknown) => {
    try {
      const data = typeof rawData === "string" ? JSON.parse(rawData) : rawData;
      if (!data || typeof data !== "object") return;

      if (
        data.type === "MAP_CLICK" &&
        typeof data.lat === "number" &&
        typeof data.lng === "number"
      ) {
        setActivePin(null);
        setMoveMenuOpen(false);
        setEditingPinId(null);
        setPendingCoord({ lat: data.lat, lng: data.lng });
        setTitle("");
        setDate(formatNiceDate(new Date()));
        setSelectedList(
          selectedFilter !== "All" ? getListOption(selectedFilter) : lists[0]
        );
        setListDropdownOpen(false);
        setDescription("");
        setImageUri(null);
        setModalVisible(true);
        fetchAddress(data.lat, data.lng);
      } else if (data.type === "SELECT_PIN" && typeof data.id === "string") {
        setPins((current) => {
          const found = current.find((p) => p.id === data.id) ?? null;
          setActivePin(found);
          setMoveMenuOpen(false);
          return current;
        });
      }
    } catch (_) {}
  };

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onMessage = (event: MessageEvent) => handleMapMessage(event.data);
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [lists, selectedFilter]);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.75,
      base64: Platform.OS === "web",
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      if (Platform.OS === "web" && asset.base64) {
        const mime = asset.mimeType || "image/jpeg";
        setImageUri(`data:${mime};base64,${asset.base64}`);
      } else {
        setImageUri(asset.uri);
      }
    }
  };

  const handleCancel = () => {
    setModalVisible(false);
    setPendingCoord(null);
    setEditingPinId(null);
    setListDropdownOpen(false);
    postToMap({ type: "CLEAR_DRAFT" });
  };

  const handleSavePin = () => {
    const coord =
      pendingCoord ||
      (editingPinId
        ? (() => {
            const existing = pins.find((p) => p.id === editingPinId);
            return existing ? { lat: existing.lat, lng: existing.lng } : null;
          })()
        : null);

    if (!coord) return;

    const existingPin = editingPinId
      ? pins.find((p) => p.id === editingPinId)
      : null;

    const savedPin: MemoryPin = {
      id: existingPin ? existingPin.id : Date.now().toString(),
      lat: coord.lat,
      lng: coord.lng,
      address: existingPin
        ? existingPin.address
        : addressLabel.replace(/^Dropped pin ·\s*/, ""),
      title: title.trim() || "Untitled memory",
      date: date.trim() || formatNiceDate(new Date()),
      list: selectedList.name,
      description: description.trim(),
      imageUri,
    };

    setPins((prev) =>
      existingPin
        ? prev.map((p) => (p.id === existingPin.id ? savedPin : p))
        : [...prev, savedPin]
    );

    postToMap({ type: "UPSERT_PIN", pin: savedPin, focus: true });
    setModalVisible(false);
    setPendingCoord(null);
    setEditingPinId(null);
    setListDropdownOpen(false);
    setActivePin(savedPin);
  };

  const handleCreateList = () => {
    const trimmed = newListName.trim();
    if (!trimmed) return;
    if (!lists.some((l) => l.name.toLowerCase() === trimmed.toLowerCase())) {
      const created: ListOption = {
        name: trimmed,
        color: newListColor,
        icon: "bookmark",
      };
      setLists((prev) => [...prev, created]);
      setSelectedFilter(trimmed);
    }
    setNewListName("");
    setNewListModalVisible(false);
  };

  const handleEditActivePin = () => {
    if (!activePin) return;
    setEditingPinId(activePin.id);
    setPendingCoord({ lat: activePin.lat, lng: activePin.lng });
    setAddressLabel(activePin.address || "Saved pin");
    setTitle(activePin.title);
    setDate(activePin.date);
    setSelectedList(getListOption(activePin.list));
    setListDropdownOpen(false);
    setDescription(activePin.description);
    setImageUri(activePin.imageUri);
    setMoveMenuOpen(false);
    setActivePin(null);
    setModalVisible(true);
  };

  const handleMovePinToList = (targetList: ListOption) => {
    if (!activePin) return;
    const updated: MemoryPin = { ...activePin, list: targetList.name };
    setPins((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setActivePin(updated);
    setMoveMenuOpen(false);
    postToMap({ type: "UPSERT_PIN", pin: updated, focus: false });
  };

  const handleSharePin = async () => {
    if (!activePin) return;
    const message = `${activePin.title} (${activePin.list} · ${activePin.date})${
      activePin.description ? `\n${activePin.description}` : ""
    }`;
    try {
      await Share.share({ message });
    } catch (_) {}
  };

  const handleDeletePin = () => {
    if (!activePin) return;
    const idToDelete = activePin.id;
    setPins((prev) => prev.filter((p) => p.id !== idToDelete));
    postToMap({ type: "DELETE_PIN", id: idToDelete });
    setActivePin(null);
    setMoveMenuOpen(false);
  };

  const activeListOption = activePin ? getListOption(activePin.list) : lists[0];

  return (
    <View style={styles.container}>
      {Platform.OS === "web" ? (
        <iframe
          ref={iframeRef}
          srcDoc={mapHtmlRef.current}
          style={{ border: "none", width: "100%", height: "100%" }}
          title="Interactive Map"
        />
      ) : (
        <WebView
          ref={webViewRef}
          originWhitelist={["*"]}
          source={{ html: mapHtmlRef.current }}
          style={styles.map}
          javaScriptEnabled
          domStorageEnabled
          onMessage={(event) => handleMapMessage(event.nativeEvent.data)}
        />
      )}

      {/* Top floating search bar + filter chips + layers button */}
      {!activePin && (
        <View style={styles.topChrome} pointerEvents="box-none">
          <View style={styles.searchPill}>
            <Ionicons name="search" size={20} color="#5f6368" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search your memories"
              placeholderTextColor="#5f6368"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery("")}>
                <Ionicons name="close-circle" size={18} color="#9aa0a6" />
              </Pressable>
            )}
            <View style={styles.profileBadge}>
              <Ionicons name="person" size={18} color="#ffffff" />
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
            keyboardShouldPersistTaps="handled"
          >
            <Pressable
              style={[
                styles.chip,
                selectedFilter === "All" && styles.chipActiveAll,
              ]}
              onPress={() => setSelectedFilter("All")}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedFilter === "All" && styles.chipTextActiveAll,
                ]}
              >
                All
              </Text>
            </Pressable>

            {lists.map((item) => {
              const active = selectedFilter === item.name;
              return (
                <Pressable
                  key={item.name}
                  style={[styles.chip, active && styles.chipSelected]}
                  onPress={() =>
                    setSelectedFilter(active ? "All" : item.name)
                  }
                >
                  <Ionicons name={item.icon} size={15} color={item.color} />
                  <Text style={styles.chipText}>{item.name}</Text>
                </Pressable>
              );
            })}

            <Pressable
              style={styles.chip}
              onPress={() => setNewListModalVisible(true)}
            >
              <Text style={styles.newChipText}>+ New</Text>
            </Pressable>
          </ScrollView>

          <View style={styles.layersRow} pointerEvents="box-none">
            <Pressable
              style={styles.circleControl}
              onPress={() => postToMap({ type: "TOGGLE_LAYER" })}
            >
              <Ionicons name="layers-outline" size={20} color="#3c4043" />
            </Pressable>
          </View>
        </View>
      )}

      {/* Bottom-left hint pill + bottom-right recenter & '+' buttons */}
      {!activePin && (
        <>
          <View style={styles.bottomLeftPill} pointerEvents="none">
            <Text style={styles.bottomLeftText}>Tap the map to drop a pin</Text>
          </View>

          <View style={styles.bottomRightStack} pointerEvents="box-none">
            <Pressable
              style={styles.circleControl}
              onPress={() => postToMap({ type: "RECENTER" })}
            >
              <Ionicons name="locate" size={22} color="#3c4043" />
            </Pressable>

            <Pressable
              style={styles.fabPlus}
              onPress={() => postToMap({ type: "DROP_AT_CENTER" })}
            >
              <Ionicons name="add" size={28} color="#ffffff" />
            </Pressable>
          </View>
        </>
      )}

      {/* Top-left floating back button when viewing a saved memory */}
      {activePin && !modalVisible && (
        <Pressable
          style={styles.backButton}
          onPress={() => {
            setActivePin(null);
            setMoveMenuOpen(false);
          }}
        >
          <Ionicons name="chevron-back" size={22} color="#1f2937" />
        </Pressable>
      )}

      {/* Saved memory bottom sheet */}
      {activePin && !modalVisible && (
        <View style={styles.savedSheet}>
          <View style={styles.handle} />

          <ScrollView
            contentContainerStyle={styles.savedBody}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.savedTitle}>{activePin.title}</Text>

            <View style={styles.savedMetaRow}>
              <Ionicons
                name={activeListOption.icon}
                size={15}
                color={activeListOption.color}
              />
              <Text style={styles.savedMetaText}>
                {activePin.list} · {activePin.date}
              </Text>
            </View>

            <View style={styles.actionRow}>
              <Pressable style={styles.actionChip} onPress={handleEditActivePin}>
                <Ionicons name="pencil" size={15} color="#1a73e8" />
                <Text style={[styles.actionChipText, { color: "#1a73e8" }]}>
                  Edit
                </Text>
              </Pressable>

              <Pressable
                style={styles.actionChip}
                onPress={() => setMoveMenuOpen((prev) => !prev)}
              >
                <Ionicons name="bookmark-outline" size={15} color="#1a73e8" />
                <Text style={[styles.actionChipText, { color: "#1a73e8" }]}>
                  Move
                </Text>
              </Pressable>

              <Pressable style={styles.actionChip} onPress={handleSharePin}>
                <Ionicons name="share-social-outline" size={15} color="#1a73e8" />
                <Text style={[styles.actionChipText, { color: "#1a73e8" }]}>
                  Share
                </Text>
              </Pressable>

              <Pressable style={styles.actionChip} onPress={handleDeletePin}>
                <Ionicons name="trash-outline" size={15} color="#dc2626" />
                <Text style={[styles.actionChipText, { color: "#dc2626" }]}>
                  Delete
                </Text>
              </Pressable>
            </View>

            {moveMenuOpen && (
              <View style={styles.moveMenu}>
                {lists.map((item) => (
                  <Pressable
                    key={item.name}
                    style={styles.moveOption}
                    onPress={() => handleMovePinToList(item)}
                  >
                    <View
                      style={[styles.smallBadge, { backgroundColor: item.color }]}
                    >
                      <Ionicons name={item.icon} size={13} color="#ffffff" />
                    </View>
                    <Text style={styles.moveOptionText}>{item.name}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            <View style={styles.divider} />

            <View style={styles.polaroidCard}>
              <View style={styles.polaroidImageBox}>
                {activePin.imageUri ? (
                  <Image
                    source={{ uri: activePin.imageUri }}
                    style={styles.polaroidImage}
                  />
                ) : (
                  <Ionicons name="image-outline" size={44} color="#6b7280" />
                )}
              </View>
              <Text style={styles.polaroidDate}>{activePin.date}</Text>
            </View>

            {!!activePin.description && (
              <Text style={styles.savedDescription}>{activePin.description}</Text>
            )}
          </ScrollView>
        </View>
      )}

      {/* New List modal */}
      <Modal
        visible={newListModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setNewListModalVisible(false)}
      >
        <View style={styles.centerBackdrop}>
          <View style={styles.newListCard}>
            <Text style={styles.newListTitle}>New list</Text>
            <TextInput
              style={styles.input}
              placeholder="List name (e.g. Food spots)"
              placeholderTextColor="#9ca3af"
              value={newListName}
              onChangeText={setNewListName}
            />
            <View style={styles.colorRow}>
              {["#22a055", "#e11d48", "#1a73e8", "#eab308", "#8b5cf6"].map(
                (hex) => (
                  <Pressable
                    key={hex}
                    style={[
                      styles.colorDot,
                      { backgroundColor: hex },
                      newListColor === hex && styles.colorDotSelected,
                    ]}
                    onPress={() => setNewListColor(hex)}
                  />
                )
              )}
            </View>
            <View style={styles.actions}>
              <Pressable
                style={styles.cancelBtn}
                onPress={() => setNewListModalVisible(false)}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.saveBtn} onPress={handleCreateList}>
                <Text style={styles.saveText}>Add</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add / Edit memory modal sheet */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={handleCancel}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.topDismissArea} onPress={handleCancel} />

          <View style={styles.sheet}>
            <View style={styles.handle} />

            <ScrollView
              contentContainerStyle={styles.formBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.sheetTitle}>
                {editingPinId ? "Edit memory" : "Add memory"}
              </Text>
              <Text style={styles.sheetSubtitle} numberOfLines={1}>
                {addressLabel}
              </Text>

              <Text style={[styles.label, titleFocused && styles.labelFocused]}>
                Title
              </Text>
              <TextInput
                style={[styles.input, titleFocused && styles.inputFocused]}
                placeholder="The bench by the river"
                placeholderTextColor="#9ca3af"
                value={title}
                onChangeText={setTitle}
                onFocus={() => setTitleFocused(true)}
                onBlur={() => setTitleFocused(false)}
              />

              <Text style={styles.label}>Date</Text>
              <TextInput
                style={styles.input}
                placeholder="Dec 9, 2026"
                placeholderTextColor="#9ca3af"
                value={date}
                onChangeText={setDate}
              />

              <Text style={styles.label}>List</Text>
              <Pressable
                style={styles.selectBox}
                onPress={() => setListDropdownOpen((prev) => !prev)}
              >
                <View style={styles.selectLeft}>
                  <View
                    style={[
                      styles.listBadge,
                      { backgroundColor: selectedList.color },
                    ]}
                  >
                    <Ionicons name={selectedList.icon} size={16} color="#ffffff" />
                  </View>
                  <Text style={styles.selectText}>{selectedList.name}</Text>
                </View>
                <Ionicons
                  name={listDropdownOpen ? "chevron-up" : "chevron-down"}
                  size={18}
                  color="#4b5563"
                />
              </Pressable>

              {listDropdownOpen && (
                <View style={styles.dropdownMenu}>
                  {lists.map((item) => (
                    <Pressable
                      key={item.name}
                      style={[
                        styles.dropdownItem,
                        item.name === selectedList.name &&
                          styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setSelectedList(item);
                        setListDropdownOpen(false);
                      }}
                    >
                      <View
                        style={[styles.listBadge, { backgroundColor: item.color }]}
                      >
                        <Ionicons name={item.icon} size={15} color="#ffffff" />
                      </View>
                      <Text style={styles.selectText}>{item.name}</Text>
                    </Pressable>
                  ))}
                </View>
              )}

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="What made this place matter?"
                placeholderTextColor="#9ca3af"
                value={description}
                onChangeText={setDescription}
                multiline
              />

              <Text style={styles.label}>Photo</Text>
              <View style={styles.photoRow}>
                <View style={styles.photoPreviewBox}>
                  {imageUri ? (
                    <Image source={{ uri: imageUri }} style={styles.photoSquare} />
                  ) : (
                    <Ionicons name="image-outline" size={28} color="#6b7280" />
                  )}
                </View>

                <Pressable style={styles.addPhotoBox} onPress={pickImage}>
                  <Ionicons name="add" size={22} color="#1a73e8" />
                  <Text style={styles.addPhotoText}>
                    {imageUri ? "Change" : "Add photo"}
                  </Text>
                </Pressable>

                <Text style={styles.photoHelperText}>
                  Cropped to a square and saved on this phone
                </Text>
              </View>

              <View style={styles.actions}>
                <Pressable style={styles.cancelBtn} onPress={handleCancel}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.saveBtn} onPress={handleSavePin}>
                  <Text style={styles.saveText}>Save</Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fbfbfb",
  },
  map: {
    flex: 1,
  },
  topChrome: {
    position: "absolute",
    top: 14,
    left: 14,
    right: 14,
    zIndex: 10,
  },
  searchPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 999,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 7,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 5,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: "#202124",
    paddingVertical: 2,
  },
  profileBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#1a73e8",
    alignItems: "center",
    justifyContent: "center",
  },
  chipsRow: {
    paddingTop: 10,
    paddingBottom: 4,
    gap: 8,
    alignItems: "center",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ffffff",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  chipActiveAll: {
    backgroundColor: "#d3e3fd",
  },
  chipSelected: {
    borderWidth: 1.5,
    borderColor: "#1a73e8",
  },
  chipText: {
    fontSize: 13.5,
    fontWeight: "500",
    color: "#202124",
  },
  chipTextActiveAll: {
    color: "#041e49",
    fontWeight: "600",
  },
  newChipText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#1a73e8",
  },
  layersRow: {
    alignItems: "flex-end",
    marginTop: 8,
  },
  circleControl: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 5,
  },
  bottomLeftPill: {
    position: "absolute",
    bottom: 16,
    left: 16,
    backgroundColor: "rgba(33, 37, 41, 0.88)",
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
    zIndex: 10,
  },
  bottomLeftText: {
    color: "#ffffff",
    fontSize: 13.5,
    fontWeight: "500",
  },
  bottomRightStack: {
    position: "absolute",
    bottom: 16,
    right: 16,
    alignItems: "center",
    gap: 12,
    zIndex: 10,
  },
  fabPlus: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: "#1a73e8",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  backButton: {
    position: "absolute",
    top: 16,
    left: 16,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 6,
    zIndex: 10,
  },
  savedSheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "62%",
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 16,
  },
  savedBody: {
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  savedTitle: {
    fontSize: 22,
    fontWeight: "600",
    color: "#1f2937",
  },
  savedMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
    marginBottom: 14,
  },
  savedMetaText: {
    fontSize: 13,
    color: "#4b5563",
    fontWeight: "500",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  actionChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#d1d5db",
    backgroundColor: "#ffffff",
  },
  actionChipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  moveMenu: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    backgroundColor: "#f9fafb",
    padding: 6,
    gap: 4,
  },
  moveOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  smallBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  moveOptionText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#1f2937",
  },
  divider: {
    height: 1,
    backgroundColor: "#e5e7eb",
    marginVertical: 16,
  },
  polaroidCard: {
    alignSelf: "center",
    width: 215,
    backgroundColor: "#ffffff",
    padding: 12,
    paddingBottom: 14,
    borderRadius: 4,
    transform: [{ rotate: "-1.5deg" }],
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 5,
    borderWidth: 1,
    borderColor: "#f3f4f6",
  },
  polaroidImageBox: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: "#e5e7eb",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  polaroidImage: {
    width: "100%",
    height: "100%",
  },
  polaroidDate: {
    marginTop: 10,
    textAlign: "center",
    fontSize: 12,
    color: "#4b5563",
    fontWeight: "500",
  },
  savedDescription: {
    marginTop: 18,
    fontSize: 13.5,
    lineHeight: 20,
    color: "#374151",
  },
  centerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    padding: 20,
  },
  newListCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 20,
  },
  newListTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 12,
  },
  colorRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 14,
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  colorDotSelected: {
    borderWidth: 3,
    borderColor: "#111827",
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.08)",
  },
  topDismissArea: {
    flex: 1,
  },
  sheet: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "78%",
    paddingTop: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 16,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#d1d5db",
    alignSelf: "center",
    marginBottom: 12,
  },
  formBody: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: "600",
    color: "#1f2937",
  },
  sheetSubtitle: {
    fontSize: 13,
    color: "#6b7280",
    marginTop: 2,
    marginBottom: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: "#4b5563",
    marginTop: 12,
    marginBottom: 6,
  },
  labelFocused: {
    color: "#1a73e8",
  },
  input: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: "#111827",
    backgroundColor: "#ffffff",
  },
  inputFocused: {
    borderWidth: 1.5,
    borderColor: "#1a73e8",
  },
  textArea: {
    minHeight: 76,
    textAlignVertical: "top",
  },
  selectBox: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#ffffff",
  },
  selectLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  listBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  selectText: {
    fontSize: 15,
    color: "#1f2937",
    fontWeight: "500",
  },
  dropdownMenu: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    backgroundColor: "#ffffff",
    overflow: "hidden",
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownItemActive: {
    backgroundColor: "#f3f4f6",
  },
  photoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  photoPreviewBox: {
    width: 78,
    height: 78,
    borderRadius: 12,
    backgroundColor: "#e5e7eb",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  photoSquare: {
    width: "100%",
    height: "100%",
  },
  addPhotoBox: {
    width: 78,
    height: 78,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#93c5fd",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
  },
  addPhotoText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1a73e8",
    marginTop: 2,
  },
  photoHelperText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: "#4b5563",
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 12,
    marginTop: 22,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1a73e8",
  },
  saveBtn: {
    backgroundColor: "#1a73e8",
    paddingHorizontal: 26,
    paddingVertical: 12,
    borderRadius: 999,
  },
  saveText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#ffffff",
  },
});